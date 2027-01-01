import type {
  ChannelState,
  DspModuleId,
  LoadedSampleMeta,
  ReverbSpace,
  StudioPatch,
  VocalVoice,
} from '../types/audio';
import { getVoiceById, REVERB_SPACES } from '../data/voices';
import { midiToFreq } from '../data/scales';
import {
  buildChoirVoiceSpread,
  computeTriVoxTargets,
  computeVocalRiderGainDb,
  encodeWav16BitPCM,
} from '../utils/dspMath';
import {
  computeWaveformPeaks,
  equalPowerCrossfade,
  upsampleToHiResStereoWav24Bit,
} from '../utils/wavHiRes';
import {
  getVoiceRegisterOctaveSemis,
  synthesizeHumanVocalBuffer,
} from './vocalSynth';

export interface EngineMeterSnapshot {
  masterRms: number;
  subEnergy: number;
  lowEnergy: number;
  midEnergy: number;
  highEnergy: number;
  formantEnergy: number;
  channelRmsDb: [number, number, number, number];
  riderGainDb: [number, number, number, number];
  riderHistory: [number[], number[], number[], number[]];
  fftBins: Uint8Array;
  activeNotes: number;
}

interface ChannelGraph {
  input: GainNode;
  output: GainNode;
  panner: StereoPannerNode;
  analyser: AnalyserNode;
  reverbSend: GainNode;
  delaySend: GainNode;
  dePloser: BiquadFilterNode;
  deEsser: BiquadFilterNode;
  hpf: BiquadFilterNode;
  notch: BiquadFilterNode;
  air: BiquadFilterNode;
  expanderGain: GainNode;
  compressor: DynamicsCompressorNode;
  drive: WaveShaperNode;
  silkLow: BiquadFilterNode;
  silkMid: BiquadFilterNode;
  silkHigh: BiquadFilterNode;
  dereverbFilter: BiquadFilterNode;
  dereverbPresence: BiquadFilterNode;
  riderGain: GainNode;
  orderKey: string;
  lastDriveAmount: number;
}

interface ActiveVoiceHandle {
  stop: (releaseOverride?: number) => void;
  channelId: number;
}

function isLikelyMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || '');
}

function safeParam(val: number, fallback: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

/**
 * Generates a warm, rounded LF/Rosenberg-style human glottal pulse PeriodicWave.
 * Unlike a harsh metallic sawtooth, real human vocal folds taper naturally in upper harmonics.
 */
function createGlottalWave(ctx: BaseAudioContext, softness = 1.0): PeriodicWave {
  const harmonics = 32;
  const real = new Float32Array(harmonics);
  const imag = new Float32Array(harmonics);
  for (let n = 1; n < harmonics; n++) {
    // Smooth glottal spectral tilt (~-10 to -12 dB/oct) with warm low-mid body
    const tilt = Math.pow(n, -1.28 * softness);
    const formantBump = 1 + 0.25 * Math.exp(-Math.pow((n - 4) / 2.2, 2));
    imag[n] = -tilt * formantBump;
    real[n] = tilt * 0.14 * Math.sin(n * 0.7);
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

function makeDriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = Math.max(0, amount) * 0.32;
  const n = 256;
  const buffer = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    // Soft tube-style saturation for warm vocal body
    curve[i] = k === 0 ? x : Math.tanh(x * (1 + k * 0.35)) / Math.tanh(1 + k * 0.35);
  }
  return curve;
}

function createPinkBreathBuffer(ctx: BaseAudioContext, seconds = 2.5): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  // Paul Kellet's refined pink noise filter for velvety human breath air
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.14;
    b6 = white * 0.115926;
  }
  return buf;
}

function createImpulseResponse(
  ctx: BaseAudioContext,
  space: ReverbSpace,
  decaySeconds: number,
): AudioBuffer {
  const meta = REVERB_SPACES.find((s) => s.id === space) ?? REVERB_SPACES[1];
  // Cap stereo IR length on Android/mobile so WebView's ConvolverNode never starves the audio thread
  const maxDuration = isLikelyMobileDevice() ? 2.2 : 3.8;
  const duration = Math.max(0.45, Math.min(maxDuration, decaySeconds || meta.decay));
  const length = Math.floor(ctx.sampleRate * duration);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  const damping = meta.damping;
  const shimmer = meta.shimmer;

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    let phase = ch * 1.3;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Soft natural pre-delay swell + smooth tail fade to zero (zero truncation click)
      const swell = Math.min(1, i / (ctx.sampleRate * 0.028));
      const tailFade = t > 0.88 ? (1 - t) / 0.12 : 1;
      const env = swell * tailFade * Math.pow(1 - t, damping);

      let early = 0;
      if (space === 'canyon' && i > ctx.sampleRate * 0.16 && i % Math.floor(ctx.sampleRate * 0.21) < 28) {
        early = 0.2 * (1 - t);
      } else if ((space === 'chamber' || space === 'vault' || space === 'monastery') && i < ctx.sampleRate * 0.07 && i % 277 < 5) {
        early = 0.12;
      } else if (space === 'velvet_echo' && i > ctx.sampleRate * 0.12 && i % Math.floor(ctx.sampleRate * 0.17) < 22) {
        early = 0.16 * (1 - t);
      }

      const white = Math.random() * 2 - 1;
      const smooth = space === 'cave' || space === 'tape_hall' || space === 'vault' ? 0.76 : space === 'fjord' || space === 'astral' ? 0.34 : 0.54;
      lp = lp * smooth + white * (1 - smooth);

      phase += 0.0007 + shimmer * 0.0003;
      const bloom = shimmer > 0 ? Math.sin(phase) * shimmer * 0.14 * env : 0;
      data[i] = (lp * env + early + bloom) * 0.44;
    }
  }
  return impulse;
}

/**
 * Generates a smooth, click-free, looping Web Audio buffer representing a
 * voice's rhythmic syllable pattern (runs natively on the audio thread with zero JS jitter).
 */
function createRhythmEnvelopeBuffer(
  ctx: AudioContext,
  pattern: number[],
  bpm: number,
): AudioBuffer {
  const safeBpm = safeParam(bpm, 92, 40, 220);
  const stepSec = 60 / safeBpm / 2;
  const steps = pattern.length > 0 ? pattern : [1, 1, 1, 1];
  const totalFrames = Math.max(256, Math.floor(ctx.sampleRate * stepSec * steps.length));
  const buf = ctx.createBuffer(1, totalFrames, ctx.sampleRate);
  const data = buf.getChannelData(0);

  for (let i = 0; i < totalFrames; i++) {
    const pos = (i / totalFrames) * steps.length;
    const s0 = Math.floor(pos) % steps.length;
    const s1 = (s0 + 1) % steps.length;
    const frac = pos - Math.floor(pos);
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * frac);
    const amp = (steps[s0] ?? 1) * (1 - ease) + (steps[s1] ?? 1) * ease;
    data[i] = Math.max(0.14, Math.min(1.0, amp));
  }
  return buf;
}

/** Ensures uploaded WAVs have gentle fade edges so loop playback stays click-free. */
function smoothBufferForLoop(buf: AudioBuffer): { loopStart: number; loopEnd: number } {
  if (buf.duration <= 0.8) {
    return { loopStart: 0, loopEnd: buf.duration };
  }
  const sr = buf.sampleRate;
  const start = Math.min(0.08, buf.duration * 0.05);
  const end = Math.max(start + 0.25, buf.duration - Math.min(0.08, buf.duration * 0.05));
  const xfade = Math.min(Math.floor(sr * 0.06), Math.floor(((end - start) * sr) * 0.2));
  const startIdx = Math.floor(start * sr);
  const endIdx = Math.floor(end * sr);

  if (xfade > 16 && endIdx + xfade <= buf.length) {
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < xfade; i++) {
        const t = i / xfade;
        const a = Math.sin(t * Math.PI * 0.5);
        const b = Math.cos(t * Math.PI * 0.5);
        data[startIdx + i] = data[startIdx + i] * a + data[endIdx + i] * b;
      }
    }
  }
  return { loopStart: start, loopEnd: end };
}

const MAX_POLYPHONY = 16;

export class VoxterraAudioEngine {
  private ctx: AudioContext | null = null;
  private patch: StudioPatch | null = null;
  private channels: ChannelGraph[] = [];
  private masterGain: GainNode | null = null;
  private masterWarmth: BiquadFilterNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayFilter: BiquadFilterNode | null = null;
  private delayWet: GainNode | null = null;
  private breathBuffer: AudioBuffer | null = null;
  private glottalSoftWave: PeriodicWave | null = null;
  private glottalRichWave: PeriodicWave | null = null;
  private customBuffers: Array<AudioBuffer | null> = [null, null, null, null];
  private sampleLoops: Array<{ loopStart: number; loopEnd: number } | null> = [null, null, null, null];
  private sampleMetas: Array<LoadedSampleMeta | null> = [null, null, null, null];
  private studioPhraseCache = new Map<string, AudioBuffer>();
  private activeNotes = new Map<number, ActiveVoiceHandle[]>();
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micGain: GainNode | null = null;
  private lastError: string | null = null;

  private lastSpaceKey = '';
  private reverbSwapTimer: number | null = null;
  private riderGainDb: [number, number, number, number] = [0, 0, 0, 0];
  private channelRmsDb: [number, number, number, number] = [-60, -60, -60, -60];
  private riderHistory: [number[], number[], number[], number[]] = [
    new Array(48).fill(0),
    new Array(48).fill(0),
    new Array(48).fill(0),
    new Array(48).fill(0),
  ];
  private fftBins = new Uint8Array(128);
  private chTimeBuf = new Float32Array(256);
  private lastMeterTick = 0;

  private phraseTimer: number | null = null;
  private phraseReleaseTimers: number[] = [];
  private phraseStep = 0;
  private phrasePlaying = false;
  private lifecycleBound = false;
  private lastResumeAttempt = 0;
  private isRecovering = false;

  public getLastError(): string | null {
    return this.lastError;
  }

  private bindLifecycleListeners() {
    if (this.lifecycleBound || typeof document === 'undefined' || typeof window === 'undefined') return;
    this.lifecycleBound = true;
    const wake = () => {
      if (this.ctx) this.tryResume(this.ctx);
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') wake();
    });
    window.addEventListener('voxterra-resume', wake);
    window.addEventListener('pageshow', wake);
    window.addEventListener('focus', wake);
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('touchstart', wake, { passive: true });
    window.addEventListener('keydown', wake, { passive: true });
  }

  private tryResume(ctx: AudioContext) {
    const state = ctx.state as string;
    if (state !== 'suspended' && state !== 'interrupted') return;
    const now = performance.now();
    if (now - this.lastResumeAttempt < 120) return;
    this.lastResumeAttempt = now;
    void ctx.resume().catch(() => {
      // Browser may still require a user gesture; retried on next interaction
    });
  }

  private rebuildContext(): AudioContext | null {
    if (typeof window === 'undefined' || this.isRecovering) return null;
    this.isRecovering = true;
    try {
      const old = this.ctx;
      if (this.reverbSwapTimer !== null) {
        clearTimeout(this.reverbSwapTimer);
        this.reverbSwapTimer = null;
      }
      this.ctx = null;
      this.channels = [];
      this.activeNotes.clear();
      this.riderGainDb = [0, 0, 0, 0];
      this.channelRmsDb = [-60, -60, -60, -60];
      this.lastSpaceKey = '';
      if (old && old.state !== 'closed') {
        void old.close().catch(() => { /* noop */ });
      }

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      // 'playback' latency hint selects a larger, glitch-free hardware buffer across desktop & Android WebView
      const ctx = new AudioCtx({ latencyHint: 'playback' });
      ctx.onstatechange = () => {
        const s = ctx.state as string;
        if (s === 'interrupted' || s === 'suspended') {
          this.tryResume(ctx);
        }
      };
      this.ctx = ctx;
      this.buildGraph(ctx);
      this.bindLifecycleListeners();
      this.tryResume(ctx);
      return ctx;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'Unable to start audio engine';
      return null;
    } finally {
      this.isRecovering = false;
    }
  }

  public ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx || (this.ctx.state as string) === 'closed') {
      return this.rebuildContext();
    }
    this.tryResume(this.ctx);
    return this.ctx;
  }

  private buildGraph(ctx: AudioContext) {
    this.breathBuffer = createPinkBreathBuffer(ctx, 2.5);
    this.glottalSoftWave = createGlottalWave(ctx, 1.15);
    this.glottalRichWave = createGlottalWave(ctx, 0.92);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.68;

    // Gentle analog studio body warmth before limiter
    this.masterWarmth = ctx.createBiquadFilter();
    this.masterWarmth.type = 'lowshelf';
    this.masterWarmth.frequency.value = 210;
    this.masterWarmth.gain.value = 1.6;

    this.masterLimiter = ctx.createDynamicsCompressor();
    this.masterLimiter.threshold.value = -2.0;
    this.masterLimiter.knee.value = 10;
    this.masterLimiter.ratio.value = 10;
    this.masterLimiter.attack.value = 0.008;
    this.masterLimiter.release.value = 0.22;

    this.masterAnalyser = ctx.createAnalyser();
    this.masterAnalyser.fftSize = 256;
    this.masterAnalyser.smoothingTimeConstant = 0.84;
    this.fftBins = new Uint8Array(this.masterAnalyser.frequencyBinCount);

    this.reverbConvolver = ctx.createConvolver();
    this.reverbWetGain = ctx.createGain();
    this.reverbWetGain.gain.value = 0.34;
    this.reverbConvolver.buffer = createImpulseResponse(ctx, 'cathedral', 3.4);
    this.lastSpaceKey = 'cathedral:4.8';
    this.reverbConvolver.connect(this.reverbWetGain);
    this.reverbWetGain.connect(this.masterWarmth);

    this.delayNode = ctx.createDelay(1.4);
    this.delayNode.delayTime.value = 0.38;
    this.delayFilter = ctx.createBiquadFilter();
    this.delayFilter.type = 'lowpass';
    this.delayFilter.frequency.value = 2800; // Tape-warm vocal echoes
    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.value = 0.28;
    this.delayWet = ctx.createGain();
    this.delayWet.gain.value = 0.34;
    this.delayNode.connect(this.delayFilter);
    this.delayFilter.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    this.delayFilter.connect(this.delayWet);
    this.delayWet.connect(this.masterWarmth);

    this.masterGain.connect(this.masterWarmth);
    this.masterWarmth.connect(this.masterLimiter);
    this.masterLimiter.connect(this.masterAnalyser);
    this.masterAnalyser.connect(ctx.destination);

    this.channels = ([0, 1, 2, 3] as const).map(() => {
      const input = ctx.createGain();
      const output = ctx.createGain();
      const panner = ctx.createStereoPanner();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;

      const reverbSend = ctx.createGain();
      const delaySend = ctx.createGain();

      const dePloser = ctx.createBiquadFilter();
      dePloser.type = 'lowshelf';
      dePloser.frequency.value = 110;

      const deEsser = ctx.createBiquadFilter();
      deEsser.type = 'peaking';
      deEsser.frequency.value = 6800;
      deEsser.Q.value = 2.8;

      const hpf = ctx.createBiquadFilter();
      hpf.type = 'highpass';
      hpf.frequency.value = 72;

      const notch = ctx.createBiquadFilter();
      notch.type = 'peaking';
      notch.frequency.value = 420;
      notch.Q.value = 1.8;

      const air = ctx.createBiquadFilter();
      air.type = 'highshelf';
      air.frequency.value = 9800;

      const expanderGain = ctx.createGain();
      const compressor = ctx.createDynamicsCompressor();
      const drive = ctx.createWaveShaper();
      drive.curve = makeDriveCurve(12);
      drive.oversample = 'none';

      const silkLow = ctx.createBiquadFilter();
      silkLow.type = 'peaking';
      silkLow.frequency.value = 190;
      silkLow.Q.value = 1.0;

      const silkMid = ctx.createBiquadFilter();
      silkMid.type = 'peaking';
      silkMid.frequency.value = 1850;
      silkMid.Q.value = 1.3;

      const silkHigh = ctx.createBiquadFilter();
      silkHigh.type = 'peaking';
      silkHigh.frequency.value = 5800;
      silkHigh.Q.value = 1.4;

      const dereverbFilter = ctx.createBiquadFilter();
      dereverbFilter.type = 'lowpass';
      dereverbFilter.frequency.value = 16000;

      const dereverbPresence = ctx.createBiquadFilter();
      dereverbPresence.type = 'peaking';
      dereverbPresence.frequency.value = 3200;
      dereverbPresence.Q.value = 0.9;

      const riderGain = ctx.createGain();

      output.connect(panner);
      panner.connect(analyser);
      analyser.connect(this.masterGain!);
      panner.connect(reverbSend);
      reverbSend.connect(this.reverbConvolver!);
      panner.connect(delaySend);
      delaySend.connect(this.delayNode!);

      const graph: ChannelGraph = {
        input,
        output,
        panner,
        analyser,
        reverbSend,
        delaySend,
        dePloser,
        deEsser,
        hpf,
        notch,
        air,
        expanderGain,
        compressor,
        drive,
        silkLow,
        silkMid,
        silkHigh,
        dereverbFilter,
        dereverbPresence,
        riderGain,
        orderKey: '',
        lastDriveAmount: 12,
      };
      this.wireModuleOrder(graph, ['deploser', 'deesser', 'compander', 'eq', 'silk', 'dereverb', 'rider']);
      return graph;
    });

    if (this.patch) {
      this.applyPatch(this.patch);
    }
  }

  private wireModuleOrder(g: ChannelGraph, order: DspModuleId[]) {
    const key = order.join(',');
    if (g.orderKey === key) return;
    g.orderKey = key;

    const allNodes: AudioNode[] = [
      g.input, g.dePloser, g.deEsser, g.expanderGain, g.compressor, g.drive,
      g.hpf, g.notch, g.air, g.silkLow, g.silkMid, g.silkHigh,
      g.dereverbFilter, g.dereverbPresence, g.riderGain,
    ];
    allNodes.forEach((n) => {
      try { n.disconnect(); } catch { /* noop */ }
    });

    let cursor: AudioNode = g.input;
    const attach = (node: AudioNode) => {
      cursor.connect(node);
      cursor = node;
    };

    for (const mod of order) {
      if (mod === 'deploser') attach(g.dePloser);
      else if (mod === 'deesser') attach(g.deEsser);
      else if (mod === 'compander') {
        attach(g.expanderGain);
        attach(g.compressor);
        attach(g.drive);
      } else if (mod === 'eq') {
        attach(g.hpf);
        attach(g.notch);
        attach(g.air);
      } else if (mod === 'silk') {
        attach(g.silkLow);
        attach(g.silkMid);
        attach(g.silkHigh);
      } else if (mod === 'dereverb') {
        attach(g.dereverbFilter);
        attach(g.dereverbPresence);
      } else if (mod === 'rider') attach(g.riderGain);
    }
    cursor.connect(g.output);
  }

  public applyPatch(patch: StudioPatch) {
    this.patch = patch;
    if (!this.ctx || !this.masterGain || !this.masterLimiter) return;
    const now = this.ctx.currentTime;

    this.masterGain.gain.setTargetAtTime(safeParam(patch.master.volume * 0.86, 0.65, 0, 1.25), now, 0.03);
    this.masterLimiter.threshold.setTargetAtTime(safeParam(patch.master.limiterCeilingDb, -2.0, -24, 0), now, 0.03);

    const cloudBoost = safeParam((patch.master.cloudAmount ?? 0.25) * 0.24, 0.06, 0, 0.35);
    const targetWet = Math.min(0.85, safeParam(patch.master.reverbMix + cloudBoost, 0.3, 0, 0.9));
    if (this.reverbWetGain && this.reverbSwapTimer === null) {
      this.reverbWetGain.gain.setTargetAtTime(targetWet, now, 0.05);
    }
    if (this.delayNode && this.delayFeedback) {
      this.delayNode.delayTime.setTargetAtTime(safeParam(patch.master.delayTime, 0.36, 0.04, 1.2), now, 0.05);
      this.delayFeedback.gain.setTargetAtTime(safeParam(patch.master.delayFeedback + cloudBoost * 0.35, 0.24, 0, 0.72), now, 0.05);
    }

    const spaceMeta = REVERB_SPACES.find((s) => s.id === patch.master.reverbSpace) ?? REVERB_SPACES[1];
    const spaceKey = `${patch.master.reverbSpace}:${spaceMeta.decay.toFixed(1)}`;
    if (this.reverbConvolver && this.reverbWetGain && spaceKey !== this.lastSpaceKey) {
      this.lastSpaceKey = spaceKey;
      // Dip wet gain briefly before swapping ConvolverNode.buffer to eliminate pop/click
      const ctxRef = this.ctx;
      const wetRef = this.reverbWetGain;
      const convRef = this.reverbConvolver;
      if (this.reverbSwapTimer !== null) clearTimeout(this.reverbSwapTimer);
      wetRef.gain.setTargetAtTime(0.0001, ctxRef.currentTime, 0.015);
      this.reverbSwapTimer = window.setTimeout(() => {
        this.reverbSwapTimer = null;
        if (!this.ctx || this.ctx !== ctxRef) return;
        try {
          convRef.buffer = createImpulseResponse(ctxRef, patch.master.reverbSpace, spaceMeta.decay);
        } catch { /* noop */ }
        const restored = this.patch
          ? Math.min(0.85, safeParam(this.patch.master.reverbMix + (this.patch.master.cloudAmount ?? 0.25) * 0.24, 0.3, 0, 0.9))
          : targetWet;
        wetRef.gain.setTargetAtTime(restored, ctxRef.currentTime, 0.06);
      }, 45);
    }

    const anySolo = patch.channels.some((c) => c.solo);
    const { blendX, blendY } = patch.master;
    const blendWeights = [
      (1 - blendX) * (1 - blendY),
      blendX * (1 - blendY),
      (1 - blendX) * blendY,
      blendX * blendY,
    ];
    const scaledWeights = blendWeights.map((w) => Math.min(1, w * 4));
    const { gainA: nationGainA, gainB: nationGainB } = equalPowerCrossfade(safeParam(patch.master.dualBlend ?? 0.5, 0.5, 0, 1));

    patch.channels.forEach((ch, idx) => {
      const g = this.channels[idx];
      if (!g) return;

      this.wireModuleOrder(g, ch.moduleOrder);

      const audible = anySolo ? ch.solo : !ch.mute;
      const nationScale = idx === 0 ? nationGainA * 1.32 : idx === 1 ? nationGainB * 1.32 : 0.92;
      const effectiveVol = audible ? safeParam(ch.volume * scaledWeights[idx] * nationScale, 0.6, 0, 1.35) : 0;
      g.output.gain.setTargetAtTime(effectiveVol, now, 0.03);
      g.panner.pan.setTargetAtTime(safeParam(ch.pan, 0, -1, 1), now, 0.03);
      g.reverbSend.gain.setTargetAtTime(
        safeParam(ch.reverbSend * (ch.dereverb.enabled ? Math.max(0.18, 1 - ch.dereverb.amount / 118) : 1), 0.35, 0, 1.2),
        now,
        0.04,
      );
      g.delaySend.gain.setTargetAtTime(safeParam(ch.delaySend, 0.15, 0, 1), now, 0.04);

      g.dePloser.frequency.setTargetAtTime(safeParam(ch.ssl.dePloserFreq, 110, 40, 400), now, 0.03);
      g.dePloser.gain.setTargetAtTime(safeParam(-(ch.ssl.dePloserAmount / 100) * 8, 0, -18, 0), now, 0.03);
      g.deEsser.frequency.setTargetAtTime(safeParam(ch.ssl.deEsserFreq, 6800, 2500, 12000), now, 0.03);
      g.deEsser.gain.setTargetAtTime(safeParam(-(ch.ssl.deEsserAmount / 100) * 9, 0, -18, 0), now, 0.03);

      g.compressor.threshold.setTargetAtTime(safeParam(ch.ssl.compThreshold, -18, -50, 0), now, 0.03);
      g.compressor.ratio.setTargetAtTime(safeParam(ch.ssl.compRatio, 3, 1, 20), now, 0.03);
      g.compressor.attack.setTargetAtTime(safeParam(ch.ssl.compAttack / 1000, 0.012, 0.001, 0.5), now, 0.03);
      g.compressor.release.setTargetAtTime(safeParam(ch.ssl.compRelease / 1000, 0.16, 0.02, 1.0), now, 0.03);
      // Only rebuild WaveShaper curve when drive actually changes (prevents zipper clicks)
      if (Math.abs(ch.ssl.compDrive - g.lastDriveAmount) > 0.01) {
        g.lastDriveAmount = ch.ssl.compDrive;
        g.drive.curve = makeDriveCurve(ch.ssl.compDrive);
      }

      g.hpf.frequency.setTargetAtTime(safeParam(ch.ssl.hpfFreq, 72, 20, 600), now, 0.03);
      g.notch.frequency.setTargetAtTime(safeParam(ch.ssl.notchFreq, 420, 80, 4000), now, 0.03);
      g.notch.gain.setTargetAtTime(safeParam(ch.ssl.notchGain, 0, -18, 12), now, 0.03);
      g.air.frequency.setTargetAtTime(safeParam(ch.ssl.airFreq, 9800, 3000, 16000), now, 0.03);
      g.air.gain.setTargetAtTime(safeParam(ch.ssl.airGain, 0, -12, 12), now, 0.03);

      const silkDepth = (safeParam(ch.silk.silkAmount, 0, 0, 100) / 100) * (ch.silk.deltaListen ? -11 : -4.2);
      g.silkLow.gain.setTargetAtTime(silkDepth * (safeParam(ch.silk.lowBand, 50, 0, 100) / 100), now, 0.04);
      g.silkMid.gain.setTargetAtTime(silkDepth * (safeParam(ch.silk.midBand, 50, 0, 100) / 100), now, 0.04);
      g.silkHigh.gain.setTargetAtTime(silkDepth * (safeParam(ch.silk.highBand, 50, 0, 100) / 100), now, 0.04);
      const silkQ = 0.75 + (safeParam(ch.silk.precision, 50, 0, 100) / 100) * 3.0;
      g.silkLow.Q.setTargetAtTime(silkQ * 0.7, now, 0.04);
      g.silkMid.Q.setTargetAtTime(silkQ, now, 0.04);
      g.silkHigh.Q.setTargetAtTime(silkQ * 1.1, now, 0.04);

      if (ch.dereverb.enabled) {
        const lpFreq = safeParam(
          18000 - (ch.dereverb.amount / 100) * (ch.dereverb.profile === 'speech' ? 6200 : 3800),
          14000,
          1200,
          20000,
        );
        g.dereverbFilter.frequency.setTargetAtTime(lpFreq, now, 0.04);
        g.dereverbPresence.gain.setTargetAtTime(safeParam((ch.dereverb.presence / 100) * 4.2, 0, -6, 12), now, 0.04);
      } else {
        g.dereverbFilter.frequency.setTargetAtTime(20000, now, 0.04);
        g.dereverbPresence.gain.setTargetAtTime(0, now, 0.04);
      }
    });
  }

  public async loadCustomSample(channelId: 0 | 1 | 2 | 3, file: File): Promise<LoadedSampleMeta | null> {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    try {
      const arrayBuffer = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuffer);
      this.sampleLoops[channelId] = smoothBufferForLoop(decoded);
      this.customBuffers[channelId] = decoded;
      const peakDb = this.measurePeakDb(decoded);
      const voiceId = this.patch?.channels[channelId]?.voiceId ?? `ch-${channelId}`;
      const meta: LoadedSampleMeta = {
        voiceId,
        source: 'user-upload',
        sampleRate: decoded.sampleRate,
        bitDepth: 24,
        channels: decoded.numberOfChannels,
        durationSec: +decoded.duration.toFixed(2),
        peakDb,
        label: file.name,
      };
      this.sampleMetas[channelId] = meta;
      return meta;
    } catch {
      return null;
    }
  }

  public async loadSampleFromBase64(
    channelId: 0 | 1 | 2 | 3,
    base64Audio: string,
    metaHint?: Partial<LoadedSampleMeta>,
  ): Promise<LoadedSampleMeta | null> {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    try {
      const binStr = atob(base64Audio);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      const decoded = await ctx.decodeAudioData(bytes.buffer.slice(0));
      this.sampleLoops[channelId] = smoothBufferForLoop(decoded);
      this.customBuffers[channelId] = decoded;
      const meta: LoadedSampleMeta = {
        voiceId: metaHint?.voiceId ?? this.patch?.channels[channelId]?.voiceId ?? `ch-${channelId}`,
        source: 'hires-ai',
        sampleRate: metaHint?.sampleRate ?? 48000,
        bitDepth: metaHint?.bitDepth ?? 24,
        channels: metaHint?.channels ?? decoded.numberOfChannels,
        durationSec: metaHint?.durationSec ?? +decoded.duration.toFixed(2),
        peakDb: metaHint?.peakDb ?? this.measurePeakDb(decoded),
        label: metaHint?.label ?? 'Hi-Res Human Vocal WAV',
      };
      this.sampleMetas[channelId] = meta;
      return meta;
    } catch {
      return null;
    }
  }

  private measurePeakDb(buffer: AudioBuffer): number {
    let peak = 0;
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < data.length; i += 8) {
        const a = Math.abs(data[i]);
        if (a > peak) peak = a;
      }
    }
    return peak > 0.0001 ? +(20 * Math.log10(peak)).toFixed(1) : -96;
  }

  public getChannelSampleMeta(channelId: 0 | 1 | 2 | 3): LoadedSampleMeta | null {
    return this.sampleMetas[channelId] ?? null;
  }

  public getWaveformPeaks(channelId: 0 | 1 | 2 | 3, voiceId: string, bars = 72): number[] {
    const custom = this.customBuffers[channelId];
    if (custom && custom.length > 0) {
      return computeWaveformPeaks(custom.getChannelData(0), bars);
    }
    const cached = this.studioPhraseCache.get(voiceId);
    if (cached && cached.length > 0) {
      return computeWaveformPeaks(cached.getChannelData(0), bars);
    }
    // Gentle deterministic acoustic contour preview before first audio interaction
    const voice = getVoiceById(voiceId);
    const seed = voice.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return Array.from({ length: bars }, (_, i) => {
      const t = i / bars;
      const env = Math.sin(t * Math.PI);
      const phrase = 0.55 + 0.45 * Math.sin(t * Math.PI * 3.5 + seed * 0.2);
      const breath = 0.78 + 0.22 * Math.sin(i * 1.9 + seed);
      return Math.max(0.08, Math.min(0.95, env * phrase * breath));
    });
  }

  public async exportChannelHiResWav24Bit(channelId: 0 | 1 | 2 | 3, voiceId: string): Promise<Blob> {
    const custom = this.customBuffers[channelId];
    if (custom) {
      const res = upsampleToHiResStereoWav24Bit(custom.getChannelData(0), custom.sampleRate, 48000, 0.22);
      return new Blob([res.wavBytes as Uint8Array<ArrayBuffer>], { type: 'audio/wav' });
    }
    const voice = getVoiceById(voiceId);
    const phrase = this.patch?.channels[channelId]?.customPhrase ?? voice.samplePhraseHint;
    const synth = synthesizeHumanVocalBuffer(voice, phrase, 48000, 3.6);
    const hi = upsampleToHiResStereoWav24Bit(synth.left, synth.sampleRate, 48000, 0.24);
    return new Blob([hi.wavBytes as Uint8Array<ArrayBuffer>], { type: 'audio/wav' });
  }

  /**
   * Built-in offline 48 kHz / 24-bit human vocal generator.
   * Uses our pure TypeScript stereo vocal PCM synthesizer (zero OfflineAudioContext
   * or server dependency) so Android WebView, iOS, and desktop browsers generate
   * warm, click-free, seamlessly looping WAV buffers in ~25 ms every single time.
   */
  public async generateBuiltInHiResSample(
    channelId: 0 | 1 | 2 | 3,
    voiceId: string,
    phrase?: string | null,
    label?: string,
  ): Promise<LoadedSampleMeta | null> {
    const ctx = this.ensureContext();
    if (!ctx) {
      this.lastError = 'Audio engine could not start on this device.';
      return null;
    }
    try {
      const voice = getVoiceById(voiceId);
      const synth = synthesizeHumanVocalBuffer(voice, phrase, 48000, 3.6);
      const buffer = ctx.createBuffer(2, synth.left.length, synth.sampleRate);
      buffer.copyToChannel(synth.left as Float32Array<ArrayBuffer>, 0);
      buffer.copyToChannel(synth.right as Float32Array<ArrayBuffer>, 1);

      this.customBuffers[channelId] = buffer;
      this.sampleLoops[channelId] = {
        loopStart: synth.loopStartSec,
        loopEnd: synth.loopEndSec,
      };
      this.studioPhraseCache.set(voiceId, buffer);
      this.lastError = null;

      const meta: LoadedSampleMeta = {
        voiceId,
        source: 'hires-ai',
        sampleRate: synth.sampleRate,
        bitDepth: 24,
        channels: 2,
        durationSec: synth.durationSec,
        peakDb: synth.peakDb,
        label: label || `${voice.name} (Built-in 48k/24b)`,
      };
      this.sampleMetas[channelId] = meta;
      return meta;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'Built-in vocal render failed.';
      return null;
    }
  }

  public clearCustomSample(channelId: 0 | 1 | 2 | 3) {
    this.customBuffers[channelId] = null;
    this.sampleLoops[channelId] = null;
    this.sampleMetas[channelId] = null;
  }

  public stopChannelVoices(channelId: 0 | 1 | 2 | 3) {
    for (const [midi, handles] of Array.from(this.activeNotes.entries())) {
      const remaining: ActiveVoiceHandle[] = [];
      for (const h of handles) {
        if (h.channelId === channelId) h.stop(0.06);
        else remaining.push(h);
      }
      if (remaining.length === 0) this.activeNotes.delete(midi);
      else this.activeNotes.set(midi, remaining);
    }
  }

  public async toggleMicrophoneInput(enabled: boolean): Promise<{ ok: boolean; error?: string }> {
    if (!enabled) {
      this.micSource?.disconnect();
      this.micStream?.getTracks().forEach((t) => t.stop());
      this.micStream = null;
      this.micSource = null;
      return { ok: true };
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.channels[0]) return { ok: false, error: 'Audio engine unavailable' };
    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.micSource = ctx.createMediaStreamSource(this.micStream);
      this.micGain = ctx.createGain();
      this.micGain.gain.value = 0.85;
      this.micSource.connect(this.micGain);
      this.micGain.connect(this.channels[0].input);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Microphone permission declined or unavailable.' };
    }
  }

  public noteOn(midiNote: number, velocity = 0.85, onlyChannelId?: 0 | 1 | 2 | 3) {
    const ctx = this.ensureContext();
    if (!ctx || !this.patch) return;

    if (this.activeNotes.size >= MAX_POLYPHONY) {
      const oldest = this.activeNotes.keys().next().value;
      if (oldest !== undefined) this.noteOff(oldest, true);
    }

    if (this.activeNotes.has(midiNote)) {
      this.noteOff(midiNote, true);
    }

    const patch = this.patch;
    const handles: ActiveVoiceHandle[] = [];
    const anySolo = patch.channels.some((c) => c.solo);

    patch.channels.forEach((ch, idx) => {
      const graph = this.channels[idx];
      if (!graph) return;
      if (onlyChannelId !== undefined) {
        if (idx !== onlyChannelId) return;
      } else if (anySolo ? !ch.solo : ch.mute) {
        return;
      }

      const voice = getVoiceById(ch.voiceId);
      const partnerVoice = getVoiceById(patch.channels[(idx + 1) % 4].voiceId);
      const customBuf = this.customBuffers[idx];

      const noteList: Array<{ midi: number; gain: number }> = [
        { midi: midiNote + ch.pitchSemitones, gain: 1.0 },
      ];
      if (patch.trivox.enabled && idx <= 1) {
        const [h1, h2, h3] = computeTriVoxTargets(
          midiNote + ch.pitchSemitones,
          [patch.trivox.voice1Semis, patch.trivox.voice2Semis, patch.trivox.voice3Semis],
          patch.master.rootNote,
          patch.master.scaleId,
        );
        const wet = patch.trivox.dryWet / 100;
        if (patch.trivox.voice1Level > 5) noteList.push({ midi: h1, gain: (patch.trivox.voice1Level / 100) * wet * 0.48 });
        if (patch.trivox.voice2Level > 5) noteList.push({ midi: h2, gain: (patch.trivox.voice2Level / 100) * wet * 0.4 });
        if (patch.trivox.voice3Level > 5) noteList.push({ midi: h3, gain: (patch.trivox.voice3Level / 100) * wet * 0.38 });
      }

      const choirActive = patch.choir.enabled;
      const spreadList = choirActive
        ? buildChoirVoiceSpread(
            Math.min(8, patch.choir.voices) as 4 | 8 | 16 | 32,
            patch.choir.pitchVariation,
            patch.choir.timingVariation,
            patch.choir.vibratoVariation,
            patch.choir.stereoSpread,
          )
        : [{ detuneCents: 0, delayMs: 0, pan: 0, vibratoScale: 1 }];

      const activeLayers = customBuf
        ? Math.min(choirActive ? 2 : 1, spreadList.length)
        : Math.min(choirActive ? (patch.choir.voices >= 16 ? 4 : 3) : 1, spreadList.length);

      noteList.forEach(({ midi, gain: noteGainScale }) => {
        if (customBuf) {
          for (let li = 0; li < activeLayers; li++) {
            const offset = spreadList[Math.floor((li / activeLayers) * spreadList.length)];
            handles.push(
              this.spawnSampleVoice(
                ctx,
                graph.input,
                customBuf,
                midi,
                ch,
                velocity * noteGainScale * (1 / Math.sqrt(activeLayers)),
                offset,
              ),
            );
          }
        } else {
          for (let li = 0; li < activeLayers; li++) {
            const offset = spreadList[Math.floor((li / activeLayers) * spreadList.length)];
            handles.push(
              this.spawnNaturalVocalVoice(
                ctx,
                graph.input,
                midi,
                voice,
                partnerVoice,
                ch,
                patch,
                velocity * noteGainScale * (1 / Math.sqrt(activeLayers)),
                offset,
                li === 0,
              ),
            );
          }
        }
      });

      // Subtle World Vocals 5 granular vocal cloud shimmer layer
      if ((patch.master.cloudAmount ?? 0) > 0.25 && !customBuf && idx === 0) {
        handles.push(
          this.spawnCloudGrain(ctx, graph.input, midiNote + 12, voice, patch, velocity),
        );
      }
    });

    this.activeNotes.set(midiNote, handles);
  }

  private spawnSampleVoice(
    ctx: AudioContext,
    dest: AudioNode,
    buffer: AudioBuffer,
    midi: number,
    ch: ChannelState,
    velocity: number,
    offset: { detuneCents: number; delayMs: number; pan: number },
  ): ActiveVoiceHandle {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const loopInfo = this.sampleLoops[ch.id];
    src.loop = buffer.duration > 0.8;
    if (src.loop) {
      if (loopInfo && loopInfo.loopEnd > loopInfo.loopStart + 0.2) {
        src.loopStart = Math.max(0, loopInfo.loopStart);
        src.loopEnd = Math.min(buffer.duration, loopInfo.loopEnd);
      } else {
        src.loopStart = 0;
        src.loopEnd = buffer.duration;
      }
    }
    const rawRate = Math.pow(2, (midi - 60) / 12);
    src.playbackRate.value = safeParam(rawRate, 1.0, 0.25, 4.0);
    src.detune.value = safeParam(offset.detuneCents * 0.45, 0, -100, 100);

    const env = ctx.createGain();
    const pan = ctx.createStereoPanner();
    pan.pan.value = safeParam(offset.pan * 0.55, 0, -1, 1);
    const now = ctx.currentTime + Math.max(0, offset.delayMs) / 1000;
    const atk = safeParam(ch.attack * 0.65, 0.04, 0.025, 0.8);
    const peak = safeParam(velocity * 0.78, 0.5, 0.02, 0.95);
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(peak, now + atk);
    src.connect(env);
    env.connect(pan);
    pan.connect(dest);

    const cleanup = () => {
      try { src.disconnect(); } catch { /* noop */ }
      try { env.disconnect(); } catch { /* noop */ }
      try { pan.disconnect(); } catch { /* noop */ }
    };
    src.onended = cleanup;
    src.start(now);

    let stopped = false;
    return {
      channelId: ch.id,
      stop: (relOverride) => {
        if (stopped) return;
        stopped = true;
        const rel = safeParam(relOverride ?? ch.release, 0.45, 0.04, 2.5);
        const t = ctx.currentTime;
        const curGain = Math.max(0.0001, Math.min(1.0, env.gain.value || peak));
        env.gain.cancelScheduledValues(t);
        env.gain.setValueAtTime(curGain, t);
        env.gain.linearRampToValueAtTime(0, t + rel);
        try { src.stop(t + rel + 0.08); } catch { cleanup(); }
      },
    };
  }

  private spawnCloudGrain(
    ctx: AudioContext,
    dest: AudioNode,
    midi: number,
    voice: VocalVoice,
    patch: StudioPatch,
    velocity: number,
  ): ActiveVoiceHandle {
    const now = ctx.currentTime + 0.18;
    const osc = ctx.createOscillator();
    if (this.glottalSoftWave) osc.setPeriodicWave(this.glottalSoftWave);
    osc.frequency.setValueAtTime(midiToFreq(midi), now);
    osc.detune.value = (Math.random() - 0.5) * 18;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(Math.min(4800, voice.formant.f2 * 1.4), now);
    bp.Q.value = 3.2;

    const env = ctx.createGain();
    const level = (patch.master.cloudAmount ?? 0) * 0.16 * velocity;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(Math.max(0.001, level), now + 0.75);

    osc.connect(bp);
    bp.connect(env);
    env.connect(dest);
    const cleanup = () => {
      try { osc.disconnect(); } catch { /* noop */ }
      try { bp.disconnect(); } catch { /* noop */ }
      try { env.disconnect(); } catch { /* noop */ }
    };
    osc.onended = cleanup;
    osc.start(now);

    let stopped = false;
    return {
      channelId: 0,
      stop: (relOverride) => {
        if (stopped) return;
        stopped = true;
        const rel = Math.max(0.4, relOverride ?? 1.2);
        const t = ctx.currentTime;
        env.gain.cancelScheduledValues(t);
        env.gain.setTargetAtTime(0.0001, t, rel / 3.5);
        try { osc.stop(t + rel + 0.25); } catch { cleanup(); }
      },
    };
  }

  /**
   * Warm, click-free real-time human vocal tract model with:
   * - True register/gender octave placement (bass/tenor/alto/soprano/mixed)
   * - Warm serial peaking vocal tract (eliminates thin/nasal parallel bandpass peaks)
   * - Distinct articulation DNA: throat overtone whistle, whisper velvet breath,
   *   sample-accurate looped rhythmic envelopes (no jittery setInterval!), drone sub-chest
   * - Linear zero-crossing-safe release ramp (zero cutoff clicks)
   */
  private spawnNaturalVocalVoice(
    ctx: AudioContext,
    dest: AudioNode,
    midi: number,
    voice: VocalVoice,
    partnerVoice: VocalVoice,
    ch: ChannelState,
    patch: StudioPatch,
    velocity: number,
    choirOffset: { detuneCents: number; delayMs: number; pan: number; vibratoScale: number },
    withBreathOnset: boolean,
  ): ActiveVoiceHandle {
    const now = ctx.currentTime + Math.max(0, choirOffset.delayMs) / 1000;
    const regSemis = getVoiceRegisterOctaveSemis(voice);
    const freq = midiToFreq(midi + regSemis);
    const humanize = safeParam(patch.master.humanize ?? 0.8, 0.8, 0, 1);
    const morph = safeParam(patch.master.morphAmount ?? 0.25, 0.25, 0, 0.85);

    const isThroat = voice.articulation === 'throat';
    const isWhisper = voice.articulation === 'whisper';
    const isDrone = voice.articulation === 'drone';
    const isShout = voice.articulation === 'shout';
    const isRhythmic = ch.rhythmicGate || voice.articulation === 'rhythmic' || voice.articulation === 'chant';
    const isMixed = voice.gender === 'mixed';

    const emotionShift =
      patch.selfVoice.profile === 'confidence' || patch.selfVoice.profile === 'triumph'
        ? 0.06
        : patch.selfVoice.profile === 'calm' || patch.selfVoice.profile === 'devotion'
          ? -0.05
          : 0;
    const formantMult = Math.pow(2, (ch.formantShift + emotionShift * 5) / 12);
    const genderScale = voice.gender === 'female' ? 1.12 : voice.gender === 'male' ? 0.86 : 1.0;
    const charBright = ch.character === 'edgy' ? 1.16 : ch.character === 'dark' ? 0.82 : ch.character === 'silk' ? 0.94 : 1.0;

    // Warm LF/Rosenberg glottal oscillator
    const oscMain = ctx.createOscillator();
    const wave = ch.character === 'edgy' || isThroat || isShout
      ? this.glottalRichWave
      : this.glottalSoftWave;
    if (wave) oscMain.setPeriodicWave(wave);
    else oscMain.type = 'triangle';

    // Cultural microtonal pitch scoop on attack
    const scoopCents =
      voice.ornamentStyle === 'maqam' || voice.ornamentStyle === 'meend'
        ? -68 * humanize
        : voice.ornamentStyle === 'kulning'
          ? -40 * humanize
          : voice.ornamentStyle === 'tahrir' || voice.ornamentStyle === 'kobushi'
            ? 48 * humanize
            : isDrone
              ? -8 * humanize
              : -22 * humanize;
    const scoopTime = voice.ornamentStyle === 'meend' ? 0.22 : voice.ornamentStyle === 'tahrir' ? 0.14 : 0.16;
    const driftCents = (Math.random() - 0.5) * 7 * humanize;

    oscMain.frequency.setValueAtTime(safeParam(freq, 261.63, 45, 2200), now);
    const startDetune = safeParam(choirOffset.detuneCents + scoopCents + driftCents, 0, -240, 240);
    const endDetune = safeParam(choirOffset.detuneCents + driftCents, 0, -240, 240);
    oscMain.detune.setValueAtTime(startDetune, now);
    oscMain.detune.linearRampToValueAtTime(endDetune, now + scoopTime);

    // Warm chest sub-harmonic (extra lush for bass, throat, drone; octave shimmer for mixed)
    const oscChest = ctx.createOscillator();
    oscChest.type = 'sine';
    const chestRatio = isThroat || voice.register === 'bass' || isDrone ? 0.5 : isMixed ? 2.0 : 1.0;
    oscChest.frequency.setValueAtTime(safeParam(freq * chestRatio, 130.8, 36, 2800), now);
    oscChest.detune.setValueAtTime(safeParam(choirOffset.detuneCents * 0.4, 0, -80, 80), now);

    // Delayed organic vibrato
    const vibOsc = ctx.createOscillator();
    vibOsc.frequency.setValueAtTime(
      safeParam(
        voice.ornamentStyle === 'tahrir' || voice.ornamentStyle === 'kobushi'
          ? voice.vibratoRate * 1.15 * choirOffset.vibratoScale
          : voice.vibratoRate * choirOffset.vibratoScale,
        4.6,
        1.2,
        8.5,
      ),
      now,
    );
    const vibGain = ctx.createGain();
    const vibDepth = isDrone ? 4 : isRhythmic ? 5 : voice.vibratoDepth * (0.62 + humanize * 0.45);
    vibGain.gain.setValueAtTime(0, now);
    vibGain.gain.setValueAtTime(0, now + 0.14);
    vibGain.gain.linearRampToValueAtTime(safeParam(vibDepth, 10, 0, 38), now + 0.68);
    vibOsc.connect(vibGain);
    vibGain.connect(oscMain.detune);
    vibGain.connect(oscChest.detune);

    // Slow organic drift LFO
    const driftOsc = ctx.createOscillator();
    driftOsc.frequency.value = 0.24 + Math.random() * 0.28;
    const driftGain = ctx.createGain();
    driftGain.gain.value = 4.8 * humanize;
    driftOsc.connect(driftGain);
    driftGain.connect(oscMain.detune);

    const sourceBus = ctx.createGain();
    sourceBus.gain.value = isWhisper ? 0.22 : 0.48;
    oscMain.connect(sourceBus);

    const chestGain = ctx.createGain();
    chestGain.gain.value = isThroat ? 0.56 : voice.register === 'bass' ? 0.44 : isDrone ? 0.36 : isMixed ? 0.24 : 0.18;
    oscChest.connect(chestGain);
    chestGain.connect(sourceBus);

    // Velvety pink breath aspiration (whisper voices are predominantly lush breath air)
    let noiseSrc: AudioBufferSourceNode | null = null;
    let breathFilter: BiquadFilterNode | null = null;
    let noiseGain: GainNode | null = null;
    if (this.breathBuffer) {
      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.breathBuffer;
      noiseSrc.loop = true;

      breathFilter = ctx.createBiquadFilter();
      breathFilter.type = 'bandpass';
      breathFilter.frequency.value = voice.gender === 'female' ? 2350 : voice.gender === 'male' ? 1680 : 2000;
      breathFilter.Q.value = 0.95;

      noiseGain = ctx.createGain();
      const sustainBreath = isWhisper
        ? 0.48
        : safeParam(voice.breathiness * 0.22 * humanize, 0.08, 0.03, 0.4);
      const onsetBreath = withBreathOnset ? Math.min(0.62, sustainBreath * 1.65) : sustainBreath;
      noiseGain.gain.setValueAtTime(onsetBreath, now);
      noiseGain.gain.linearRampToValueAtTime(sustainBreath, now + 0.18);

      noiseSrc.connect(breathFilter);
      breathFilter.connect(noiseGain);
      noiseGain.connect(sourceBus);
      noiseSrc.start(now, Math.random() * 1.5);
    }

    // Warm SERIAL vocal tract chain: pre-lowpass -> F1 peaking -> F2 peaking -> F3 peaking
    // (Natural fleshy roundness without harsh parallel high-Q ringing!)
    const mixF = (a: number, b: number, c: number, t: number) =>
      safeParam((a * (1 - t) + c * t) * genderScale * formantMult, 600, 140, 6200);

    const f1Start = mixF(voice.formant.f1, voice.secondaryFormant.f1, partnerVoice.formant.f1, morph);
    const f2Start = safeParam(mixF(voice.formant.f2, voice.secondaryFormant.f2, partnerVoice.formant.f2, morph) * charBright, 1200, 380, 4200);
    const f3Start = safeParam(mixF(voice.formant.f3, voice.secondaryFormant.f3, partnerVoice.formant.f3, morph) * charBright, 2500, 1300, 5400);

    const f1End = mixF(voice.secondaryFormant.f1, voice.formant.f1, partnerVoice.secondaryFormant.f1, morph);
    const f2End = safeParam(mixF(voice.secondaryFormant.f2, voice.formant.f2, partnerVoice.secondaryFormant.f2, morph) * charBright, 1200, 380, 4200);

    const preLp = ctx.createBiquadFilter();
    preLp.type = 'lowpass';
    preLp.frequency.value = safeParam(
      isWhisper ? 5200 : isDrone ? 1500 + voice.brightness * 900 : isShout ? 3800 + voice.brightness * 1800 : 2100 + voice.brightness * 2100,
      2600,
      900,
      6800,
    );
    preLp.Q.value = 0.7;

    const f1 = ctx.createBiquadFilter();
    f1.type = 'peaking';
    f1.frequency.setValueAtTime(f1Start, now);
    f1.frequency.linearRampToValueAtTime(f1End, now + 1.35);
    f1.Q.value = isThroat ? 2.9 : 1.9;
    f1.gain.value = isThroat ? 7.0 : 8.2;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'peaking';
    f2.frequency.setValueAtTime(f2Start, now);
    f2.frequency.linearRampToValueAtTime(f2End, now + 1.35);
    f2.Q.value = isThroat ? 3.8 : 2.3;
    f2.gain.value = isWhisper ? 5.0 : isShout ? 8.0 : 6.4;

    const f3 = ctx.createBiquadFilter();
    f3.type = 'peaking';
    f3.frequency.setValueAtTime(f3Start, now);
    f3.Q.value = 2.6;
    f3.gain.value = 3.0 + voice.overtoneGain * 4.0;

    // Optional resonant harmonic whistle for Tuvan/Mongolian/Tibetan throat singing
    let throatBp: BiquadFilterNode | null = null;
    let throatGain: GainNode | null = null;
    if (isThroat) {
      throatBp = ctx.createBiquadFilter();
      throatBp.type = 'bandpass';
      const baseOvertone = Math.min(3400, freq * 6);
      throatBp.frequency.setValueAtTime(baseOvertone, now);
      throatBp.frequency.linearRampToValueAtTime(Math.min(3600, freq * 8), now + 1.2);
      throatBp.Q.value = 8.5;
      throatGain = ctx.createGain();
      throatGain.gain.value = 0.65 + voice.overtoneGain * 0.55;
      oscMain.connect(throatBp);
      throatBp.connect(throatGain);
    }

    // Audio-thread looped rhythm envelope (ZERO main-thread setInterval clicks/jitter!)
    const gate = ctx.createGain();
    gate.gain.value = isRhythmic ? 0 : 1;
    let rhythmSrc: AudioBufferSourceNode | null = null;
    if (isRhythmic) {
      rhythmSrc = ctx.createBufferSource();
      rhythmSrc.buffer = createRhythmEnvelopeBuffer(ctx, voice.rhythmPattern, patch.master.bpm);
      rhythmSrc.loop = true;
      rhythmSrc.connect(gate.gain);
      rhythmSrc.start(now);
    }

    const env = ctx.createGain();
    const pan = ctx.createStereoPanner();
    pan.pan.value = safeParam(choirOffset.pan * 0.62, 0, -1, 1);

    const peak = safeParam(velocity * 0.72, 0.45, 0.04, 0.92);
    const atk = safeParam(
      ch.attack * (isDrone ? 1.45 : isWhisper ? 1.25 : isRhythmic ? 0.5 : isShout ? 0.5 : 1.0),
      0.12,
      0.03,
      1.1,
    );
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(peak, now + atk);

    sourceBus.connect(preLp);
    preLp.connect(f1);
    f1.connect(f2);
    f2.connect(f3);
    f3.connect(gate);
    if (throatGain) throatGain.connect(gate);
    gate.connect(env);
    env.connect(pan);
    pan.connect(dest);

    const cleanup = () => {
      const nodes: Array<AudioNode | null> = [
        oscMain, oscChest, vibOsc, vibGain, driftOsc, driftGain, chestGain,
        sourceBus, noiseSrc, breathFilter, noiseGain, preLp, f1, f2, f3,
        throatBp, throatGain, rhythmSrc, gate, env, pan,
      ];
      nodes.forEach((n) => {
        if (n) {
          try { n.disconnect(); } catch { /* noop */ }
        }
      });
    };
    oscMain.onended = cleanup;

    oscMain.start(now);
    oscChest.start(now);
    vibOsc.start(now);
    driftOsc.start(now);

    let stopped = false;
    return {
      channelId: ch.id,
      stop: (relOverride) => {
        if (stopped) return;
        stopped = true;
        const rel = safeParam(relOverride ?? ch.release, 0.55, 0.05, 2.5);
        const t = ctx.currentTime;
        const curGain = Math.max(0.0001, Math.min(1.0, env.gain.value || peak));
        env.gain.cancelScheduledValues(t);
        env.gain.setValueAtTime(curGain, t);
        env.gain.linearRampToValueAtTime(0, t + rel);
        const end = t + rel + 0.09;
        try {
          oscMain.stop(end);
          oscChest.stop(end);
          vibOsc.stop(end);
          driftOsc.stop(end);
          noiseSrc?.stop(end);
          rhythmSrc?.stop(end);
        } catch { cleanup(); }
      },
    };
  }

  public noteOff(midiNote: number, immediate = false) {
    const handles = this.activeNotes.get(midiNote);
    if (!handles) return;
    handles.forEach((h) => h.stop(immediate ? 0.05 : undefined));
    this.activeNotes.delete(midiNote);
  }

  public panicAllOff() {
    this.stopPhrase();
    Array.from(this.activeNotes.keys()).forEach((n) => this.noteOff(n, true));
    this.riderGainDb = [0, 0, 0, 0];
    if (this.ctx) {
      this.tryResume(this.ctx);
      const t = this.ctx.currentTime;
      this.channels.forEach((g) => {
        g.riderGain.gain.cancelScheduledValues(t);
        g.riderGain.gain.setTargetAtTime(1.0, t, 0.02);
      });
    }
  }

  public startPhrase(onActiveNote?: (midi: number | null) => void) {
    this.ensureContext();
    if (this.phrasePlaying || !this.patch) return;
    this.phrasePlaying = true;
    this.phraseStep = 0;

    // Expressive modal phrase with natural breathing rests
    const pattern = [0, 3, 5, 7, 5, 3, 1, 0];
    const playStep = () => {
      if (!this.phrasePlaying || !this.patch) return;
      const rootMidi = (this.patch.master.octave + 1) * 12 + this.patch.master.rootNote;
      const offset = pattern[this.phraseStep % pattern.length];
      const midi = rootMidi + offset;
      this.noteOn(midi, 0.78);
      if (this.patch.master.chordMode) {
        this.noteOn(midi + 7, 0.42);
      }
      onActiveNote?.(midi);

      const stepMs = (60 / Math.max(40, Math.min(220, this.patch.master.bpm))) * 1000 * 1.85;
      const relTimer = window.setTimeout(() => {
        this.noteOff(midi);
        this.noteOff(midi + 7);
        this.phraseReleaseTimers = this.phraseReleaseTimers.filter((id) => id !== relTimer);
      }, stepMs * 0.78);
      this.phraseReleaseTimers.push(relTimer);

      this.phraseStep++;
      this.phraseTimer = window.setTimeout(playStep, stepMs);
    };
    playStep();
  }

  public stopPhrase() {
    this.phrasePlaying = false;
    if (this.phraseTimer !== null) {
      clearTimeout(this.phraseTimer);
      this.phraseTimer = null;
    }
    this.phraseReleaseTimers.forEach((id) => clearTimeout(id));
    this.phraseReleaseTimers = [];
  }

  public isPhrasePlaying(): boolean {
    return this.phrasePlaying;
  }

  public sampleMeters(): EngineMeterSnapshot {
    const now = performance.now();
    const dt = this.lastMeterTick > 0 ? Math.min(0.2, (now - this.lastMeterTick) / 1000) : 0.05;
    this.lastMeterTick = now;

    let sub = 0, low = 0, mid = 0, high = 0, formant = 0;

    if (this.masterAnalyser) {
      this.masterAnalyser.getByteFrequencyData(this.fftBins);
      const n = this.fftBins.length;
      for (let i = 0; i < n; i++) {
        const v = this.fftBins[i] / 255;
        if (i < 6) sub += v;
        else if (i < 20) low += v;
        else if (i < 55) mid += v;
        else high += v;
        if (i >= 10 && i < 42) formant += v;
      }
      sub /= 6; low /= 14; mid /= 35; high /= Math.max(1, n - 55); formant /= 32;
    } else {
      this.fftBins.fill(0);
    }

    if (this.ctx && this.patch && this.ctx.state === 'running') {
      try {
        const ctxNow = this.ctx.currentTime;
        this.channels.forEach((g, idx) => {
          g.analyser.getFloatTimeDomainData(this.chTimeBuf);
          let sumSq = 0;
          for (let i = 0; i < this.chTimeBuf.length; i++) {
            const s = this.chTimeBuf[i];
            if (Number.isFinite(s)) sumSq += s * s;
          }
          const rms = Math.sqrt(sumSq / Math.max(1, this.chTimeBuf.length));
          const rmsDb = Number.isFinite(rms) && rms > 0.00001 ? Math.max(-60, Math.min(6, 20 * Math.log10(rms))) : -60;
          this.channelRmsDb[idx] = rmsDb;

          const ch = this.patch!.channels[idx];
          const prevDb = Number.isFinite(this.riderGainDb[idx]) ? this.riderGainDb[idx] : 0;
          const rawNextDb = computeVocalRiderGainDb(rmsDb, ch.rider, prevDb, dt);
          const nextGainDb = Number.isFinite(rawNextDb) ? Math.max(-18, Math.min(12, rawNextDb)) : 0;
          this.riderGainDb[idx] = nextGainDb;
          const linearGain = Math.max(0.12, Math.min(4.0, Math.pow(10, nextGainDb / 20)));
          g.riderGain.gain.setTargetAtTime(linearGain, ctxNow, 0.07);

          const hist = this.riderHistory[idx];
          hist.push(nextGainDb);
          if (hist.length > 48) hist.shift();
        });
      } catch { /* ignore transient analyser errors on mobile WebView */ }
    }

    return {
      masterRms: Math.min(1, sub * 0.35 + low * 0.35 + mid * 0.45 + high * 0.25),
      subEnergy: sub, lowEnergy: low, midEnergy: mid, highEnergy: high, formantEnergy: formant,
      channelRmsDb: [...this.channelRmsDb] as [number, number, number, number],
      riderGainDb: [...this.riderGainDb] as [number, number, number, number],
      riderHistory: [
        [...this.riderHistory[0]], [...this.riderHistory[1]],
        [...this.riderHistory[2]], [...this.riderHistory[3]],
      ],
      fftBins: this.fftBins,
      activeNotes: this.activeNotes.size,
    };
  }

  public async renderStemWav(
    patch: StudioPatch,
    stem: 'master' | 'ch0' | 'ch1' | 'ch2' | 'ch3',
    durationSeconds = 4.0,
    chordMidi = [60, 63, 67],
  ): Promise<Blob> {
    const sampleRate = 48000;
    const frames = Math.floor(sampleRate * durationSeconds);
    const offline = new OfflineAudioContext(2, frames, sampleRate);
    const breathBuf = createPinkBreathBuffer(offline, 1.8);
    const glottalWave = createGlottalWave(offline, 1.12);

    const masterGain = offline.createGain();
    masterGain.gain.value = patch.master.volume * 0.8;
    masterGain.connect(offline.destination);

    const spaceMeta = REVERB_SPACES.find((s) => s.id === patch.master.reverbSpace) ?? REVERB_SPACES[1];
    const reverb = offline.createConvolver();
    reverb.buffer = createImpulseResponse(offline, patch.master.reverbSpace, spaceMeta.decay);
    const reverbWet = offline.createGain();
    reverbWet.gain.value = Math.min(0.85, patch.master.reverbMix + (patch.master.cloudAmount ?? 0) * 0.22);
    reverb.connect(reverbWet);
    reverbWet.connect(masterGain);

    const targetChannels = stem === 'master' ? [0, 1, 2, 3] : [Number(stem.replace('ch', ''))];

    targetChannels.forEach((chIdx) => {
      const ch = patch.channels[chIdx];
      if (!ch || (stem === 'master' && ch.mute)) return;
      const voice = getVoiceById(ch.voiceId);
      const customBuf = this.customBuffers[chIdx];

      const chBus = offline.createGain();
      chBus.gain.value = ch.volume * 0.52;
      const panner = offline.createStereoPanner();
      panner.pan.value = ch.pan;
      chBus.connect(panner);
      panner.connect(masterGain);
      const send = offline.createGain();
      send.gain.value = ch.reverbSend;
      panner.connect(send);
      send.connect(reverb);

      chordMidi.forEach((midi, nIdx) => {
        const start = nIdx * 0.08;
        const end = durationSeconds - 0.55;

        if (customBuf) {
          const src = offline.createBufferSource();
          src.buffer = customBuf;
          src.playbackRate.value = Math.pow(2, (midi + ch.pitchSemitones - 60) / 12);
          const env = offline.createGain();
          env.gain.setValueAtTime(0, start);
          env.gain.linearRampToValueAtTime(0.75, start + 0.08);
          env.gain.setValueAtTime(0.7, end);
          env.gain.linearRampToValueAtTime(0, durationSeconds - 0.04);
          src.connect(env);
          env.connect(chBus);
          src.start(start);
          src.stop(durationSeconds);
          return;
        }

        const osc = offline.createOscillator();
        osc.setPeriodicWave(glottalWave);
        osc.frequency.value = midiToFreq(midi + ch.pitchSemitones + getVoiceRegisterOctaveSemis(voice));

        const noise = offline.createBufferSource();
        noise.buffer = breathBuf;
        noise.loop = true;
        const ng = offline.createGain();
        ng.gain.value = voice.breathiness * 0.14;
        noise.connect(ng);

        const f1 = offline.createBiquadFilter();
        f1.type = 'peaking';
        f1.frequency.setValueAtTime(voice.formant.f1, start);
        f1.frequency.linearRampToValueAtTime(Math.max(140, voice.secondaryFormant.f1), end);
        f1.Q.value = 2.0;
        f1.gain.value = 7.5;

        const f2 = offline.createBiquadFilter();
        f2.type = 'peaking';
        f2.frequency.setValueAtTime(voice.formant.f2, start);
        f2.frequency.linearRampToValueAtTime(Math.max(300, voice.secondaryFormant.f2), end);
        f2.Q.value = 2.4;
        f2.gain.value = 6.0;

        const env = offline.createGain();
        env.gain.setValueAtTime(0, start);
        env.gain.linearRampToValueAtTime(0.68, start + Math.max(0.06, ch.attack));
        env.gain.setValueAtTime(0.64, end);
        env.gain.linearRampToValueAtTime(0, durationSeconds - 0.04);

        osc.connect(f1);
        ng.connect(f1);
        f1.connect(f2);
        f2.connect(env);
        env.connect(chBus);

        osc.start(start);
        noise.start(start);
        osc.stop(durationSeconds);
        noise.stop(durationSeconds);
      });
    });

    const rendered = await offline.startRendering();
    const wav = encodeWav16BitPCM([rendered.getChannelData(0), rendered.getChannelData(1)], sampleRate);
    return new Blob([wav], { type: 'audio/wav' });
  }
}

export const vocalEngine = new VoxterraAudioEngine();
