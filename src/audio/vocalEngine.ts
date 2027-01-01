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
}

interface ActiveVoiceHandle {
  stop: (releaseOverride?: number) => void;
  channelId: number;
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
  const duration = Math.max(0.5, Math.min(8, decaySeconds || meta.decay));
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
      // Soft natural pre-delay swell so reverb never muddies initial breath transient
      const swell = Math.min(1, i / (ctx.sampleRate * 0.025));
      const env = swell * Math.pow(1 - t, damping);

      let early = 0;
      if (space === 'canyon' && i > ctx.sampleRate * 0.16 && i % Math.floor(ctx.sampleRate * 0.21) < 28) {
        early = 0.22 * (1 - t);
      } else if ((space === 'chamber' || space === 'vault' || space === 'monastery') && i < ctx.sampleRate * 0.07 && i % 277 < 5) {
        early = 0.14;
      } else if (space === 'velvet_echo' && i > ctx.sampleRate * 0.12 && i % Math.floor(ctx.sampleRate * 0.17) < 22) {
        early = 0.18 * (1 - t);
      }

      const white = Math.random() * 2 - 1;
      const smooth = space === 'cave' || space === 'tape_hall' || space === 'vault' ? 0.72 : space === 'fjord' || space === 'astral' ? 0.26 : 0.48;
      lp = lp * smooth + white * (1 - smooth);

      // Gentle airy harmonic bloom for cloud/astral/horizon transforms
      phase += 0.0007 + shimmer * 0.0003;
      const bloom = shimmer > 0 ? Math.sin(phase) * shimmer * 0.18 * env : 0;
      data[i] = (lp * env + early + bloom) * 0.5;
    }
  }
  return impulse;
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
  private sampleMetas: Array<LoadedSampleMeta | null> = [null, null, null, null];
  private studioPhraseCache = new Map<string, AudioBuffer>();
  private activeNotes = new Map<number, ActiveVoiceHandle[]>();
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micGain: GainNode | null = null;

  private lastSpaceKey = '';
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

  private bindLifecycleListeners() {
    if (this.lifecycleBound || typeof document === 'undefined') return;
    this.lifecycleBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.ctx) {
        this.tryResume(this.ctx);
      }
    });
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

      // Use 'playback' latency hint for a significantly larger, glitch-free hardware buffer
      // across desktop browsers and Android WebView (prevents underruns and dropouts).
      const ctx = new AudioCtx({ latencyHint: 'playback' });
      ctx.onstatechange = () => {
        const s = ctx.state as string;
        if (s === 'interrupted') {
          this.tryResume(ctx);
        }
      };
      this.ctx = ctx;
      this.buildGraph(ctx);
      this.bindLifecycleListeners();
      this.tryResume(ctx);
      return ctx;
    } catch {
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
    this.masterGain.gain.value = 0.8;

    // Gentle analog studio body warmth before limiter
    this.masterWarmth = ctx.createBiquadFilter();
    this.masterWarmth.type = 'lowshelf';
    this.masterWarmth.frequency.value = 210;
    this.masterWarmth.gain.value = 2.0;

    this.masterLimiter = ctx.createDynamicsCompressor();
    this.masterLimiter.threshold.value = -1.5;
    this.masterLimiter.knee.value = 8;
    this.masterLimiter.ratio.value = 12;
    this.masterLimiter.attack.value = 0.006;
    this.masterLimiter.release.value = 0.18;

    this.masterAnalyser = ctx.createAnalyser();
    this.masterAnalyser.fftSize = 256;
    this.masterAnalyser.smoothingTimeConstant = 0.84;
    this.fftBins = new Uint8Array(this.masterAnalyser.frequencyBinCount);

    this.reverbConvolver = ctx.createConvolver();
    this.reverbWetGain = ctx.createGain();
    this.reverbWetGain.gain.value = 0.36;
    this.reverbConvolver.buffer = createImpulseResponse(ctx, 'cathedral', 4.2);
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

    this.masterGain.gain.setTargetAtTime(patch.master.volume, now, 0.03);
    this.masterLimiter.threshold.setTargetAtTime(patch.master.limiterCeilingDb, now, 0.03);

    const cloudBoost = (patch.master.cloudAmount ?? 0.25) * 0.26;
    if (this.reverbWetGain) {
      this.reverbWetGain.gain.setTargetAtTime(Math.min(0.9, patch.master.reverbMix + cloudBoost), now, 0.05);
    }
    if (this.delayNode && this.delayFeedback) {
      this.delayNode.delayTime.setTargetAtTime(patch.master.delayTime, now, 0.05);
      this.delayFeedback.gain.setTargetAtTime(Math.min(0.75, patch.master.delayFeedback + cloudBoost * 0.4), now, 0.05);
    }

    const spaceMeta = REVERB_SPACES.find((s) => s.id === patch.master.reverbSpace) ?? REVERB_SPACES[1];
    const spaceKey = `${patch.master.reverbSpace}:${spaceMeta.decay.toFixed(1)}`;
    if (this.reverbConvolver && spaceKey !== this.lastSpaceKey) {
      this.lastSpaceKey = spaceKey;
      this.reverbConvolver.buffer = createImpulseResponse(ctxSafe(this.ctx), patch.master.reverbSpace, spaceMeta.decay);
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
    const { gainA: nationGainA, gainB: nationGainB } = equalPowerCrossfade(patch.master.dualBlend ?? 0.5);

    patch.channels.forEach((ch, idx) => {
      const g = this.channels[idx];
      if (!g) return;

      this.wireModuleOrder(g, ch.moduleOrder);

      const audible = anySolo ? ch.solo : !ch.mute;
      const nationScale = idx === 0 ? nationGainA * 1.414 : idx === 1 ? nationGainB * 1.414 : 1.0;
      const effectiveVol = audible ? Math.min(1.5, ch.volume * scaledWeights[idx] * nationScale) : 0;
      g.output.gain.setTargetAtTime(effectiveVol, now, 0.025);
      g.panner.pan.setTargetAtTime(ch.pan, now, 0.025);
      g.reverbSend.gain.setTargetAtTime(
        ch.reverbSend * (ch.dereverb.enabled ? Math.max(0.18, 1 - ch.dereverb.amount / 118) : 1),
        now,
        0.04,
      );
      g.delaySend.gain.setTargetAtTime(ch.delaySend, now, 0.04);

      g.dePloser.frequency.setTargetAtTime(ch.ssl.dePloserFreq, now, 0.03);
      g.dePloser.gain.setTargetAtTime(-(ch.ssl.dePloserAmount / 100) * 8, now, 0.03);
      g.deEsser.frequency.setTargetAtTime(ch.ssl.deEsserFreq, now, 0.03);
      g.deEsser.gain.setTargetAtTime(-(ch.ssl.deEsserAmount / 100) * 9, now, 0.03);

      g.compressor.threshold.setTargetAtTime(ch.ssl.compThreshold, now, 0.03);
      g.compressor.ratio.setTargetAtTime(ch.ssl.compRatio, now, 0.03);
      g.compressor.attack.setTargetAtTime(ch.ssl.compAttack / 1000, now, 0.03);
      g.compressor.release.setTargetAtTime(ch.ssl.compRelease / 1000, now, 0.03);
      g.drive.curve = makeDriveCurve(ch.ssl.compDrive);

      g.hpf.frequency.setTargetAtTime(ch.ssl.hpfFreq, now, 0.03);
      g.notch.frequency.setTargetAtTime(ch.ssl.notchFreq, now, 0.03);
      g.notch.gain.setTargetAtTime(ch.ssl.notchGain, now, 0.03);
      g.air.frequency.setTargetAtTime(ch.ssl.airFreq, now, 0.03);
      g.air.gain.setTargetAtTime(ch.ssl.airGain, now, 0.03);

      const silkDepth = (ch.silk.silkAmount / 100) * (ch.silk.deltaListen ? -13 : -4.8);
      g.silkLow.gain.setTargetAtTime(silkDepth * (ch.silk.lowBand / 100), now, 0.04);
      g.silkMid.gain.setTargetAtTime(silkDepth * (ch.silk.midBand / 100), now, 0.04);
      g.silkHigh.gain.setTargetAtTime(silkDepth * (ch.silk.highBand / 100), now, 0.04);
      const silkQ = 0.75 + (ch.silk.precision / 100) * 3.4;
      g.silkLow.Q.setTargetAtTime(silkQ * 0.7, now, 0.04);
      g.silkMid.Q.setTargetAtTime(silkQ, now, 0.04);
      g.silkHigh.Q.setTargetAtTime(silkQ * 1.1, now, 0.04);

      if (ch.dereverb.enabled) {
        const lpFreq = 18000 - (ch.dereverb.amount / 100) * (ch.dereverb.profile === 'speech' ? 6200 : 3800);
        g.dereverbFilter.frequency.setTargetAtTime(lpFreq, now, 0.04);
        g.dereverbPresence.gain.setTargetAtTime((ch.dereverb.presence / 100) * 4.8, now, 0.04);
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
    const ctx = this.ensureContext();
    const sr = 48000;
    const len = sr * 4;
    const offline = new OfflineAudioContext(2, len, sr);
    const phraseBuf = await this.renderOrganicPhraseBuffer(offline, voice, 60);
    const hi = upsampleToHiResStereoWav24Bit(phraseBuf.getChannelData(0), sr, sr, 0.26);
    if (ctx) this.studioPhraseCache.set(voiceId, phraseBuf);
    return new Blob([hi.wavBytes as Uint8Array<ArrayBuffer>], { type: 'audio/wav' });
  }

  private async renderOrganicPhraseBuffer(
    ctx: BaseAudioContext,
    voice: VocalVoice,
    rootMidi = 60,
  ): Promise<AudioBuffer> {
    const sampleRate = 48000;
    const duration = 3.8;
    const frames = Math.floor(sampleRate * duration);
    const offline = new OfflineAudioContext(2, frames, sampleRate);
    const glottal = createGlottalWave(offline, 1.18);
    const pink = createPinkBreathBuffer(offline, duration);

    const baseFreq = midiToFreq(rootMidi);
    const master = offline.createGain();
    master.gain.value = 0.85;
    master.connect(offline.destination);

    // Double-track 2 slightly different human throats left/right for rich organic stereo width
    [-0.22, 0.22].forEach((panPos, idx) => {
      const osc = offline.createOscillator();
      osc.setPeriodicWave(glottal);
      osc.frequency.value = baseFreq;
      osc.detune.value = idx === 0 ? -4.5 : 4.8;

      const vib = offline.createOscillator();
      vib.frequency.value = voice.vibratoRate * (idx === 0 ? 0.96 : 1.05);
      const vg = offline.createGain();
      vg.gain.setValueAtTime(0.01, 0);
      vg.gain.linearRampToValueAtTime(voice.vibratoDepth * 0.9, 1.1);
      vib.connect(vg);
      vg.connect(osc.detune);

      const noise = offline.createBufferSource();
      noise.buffer = pink;
      const ng = offline.createGain();
      ng.gain.value = voice.breathiness * 0.16;
      noise.connect(ng);

      const f1 = offline.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(voice.formant.f1, 0);
      f1.frequency.exponentialRampToValueAtTime(Math.max(150, voice.secondaryFormant.f1), duration * 0.6);
      f1.frequency.exponentialRampToValueAtTime(Math.max(150, voice.formant.f1), duration);
      f1.Q.value = voice.formant.q1;

      const f2 = offline.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(voice.formant.f2, 0);
      f2.frequency.exponentialRampToValueAtTime(Math.max(300, voice.secondaryFormant.f2), duration * 0.6);
      f2.frequency.exponentialRampToValueAtTime(Math.max(300, voice.formant.f2), duration);
      f2.Q.value = voice.formant.q2;

      const env = offline.createGain();
      env.gain.setValueAtTime(0.0001, 0);
      env.gain.linearRampToValueAtTime(0.68, 0.35);
      env.gain.setValueAtTime(0.62, duration - 0.85);
      env.gain.exponentialRampToValueAtTime(0.0001, duration - 0.04);

      const pan = offline.createStereoPanner();
      pan.pan.value = panPos;

      osc.connect(f1);
      osc.connect(f2);
      ng.connect(f2);
      f1.connect(env);
      f2.connect(env);
      env.connect(pan);
      pan.connect(master);

      osc.start(0);
      vib.start(0);
      noise.start(0);
      osc.stop(duration);
      vib.stop(duration);
      noise.stop(duration);
    });

    void ctx;
    return offline.startRendering();
  }

  /**
   * Built-in offline 48 kHz / 24-bit human vocal generator.
   * Synthesizes a double-tracked, breathy, syllable-morphing stereo phrase directly
   * inside Web Audio (OfflineAudioContext) so Android APKs and offline sessions work
   * instantly with zero server dependency.
   */
  public async generateBuiltInHiResSample(
    channelId: 0 | 1 | 2 | 3,
    voiceId: string,
    phrase?: string | null,
    label?: string,
  ): Promise<LoadedSampleMeta | null> {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    try {
      const voice = getVoiceById(voiceId);
      const sr = 48000;
      const duration = 4.2;
      const frames = Math.floor(sr * duration);
      const offline = new OfflineAudioContext(2, frames, sr);
      const glottal = createGlottalWave(offline, voice.articulation === 'throat' ? 0.92 : 1.18);
      const pink = createPinkBreathBuffer(offline, duration);

      // Parse the cultural/custom phrase into vowel formant steps
      const tokens = (phrase || voice.samplePhraseHint || 'ah-ya-na-oo')
        .toLowerCase()
        .split(/[\s,\-]+/)
        .map((t) => t.replace(/[^a-z]/g, ''))
        .filter(Boolean)
        .slice(0, 8);
      const syllables = tokens.length > 0 ? tokens : ['ah', 'ya', 'oo', 'mmm'];

      const vowelFormants: Record<string, [number, number, number]> = {
        a: [780, 1220, 2650],
        e: [510, 1860, 2580],
        i: [310, 2240, 2960],
        o: [470, 910, 2480],
        u: [330, 760, 2320],
        y: [350, 2050, 2820],
        m: [260, 980, 2200],
        n: [280, 1450, 2400],
      };

      const pickVowel = (tok: string): [number, number, number] => {
        for (const ch of tok) {
          if (vowelFormants[ch]) return vowelFormants[ch];
        }
        return [voice.formant.f1, voice.formant.f2, voice.formant.f3];
      };

      const genderScale = voice.gender === 'female' ? 1.12 : voice.gender === 'male' ? 0.86 : 1.0;
      // Render centered on MIDI 60 so keyboard playback stays perfectly in tune
      const baseFreq = midiToFreq(60);
      const master = offline.createGain();
      master.gain.value = 0.86;
      const warmth = offline.createBiquadFilter();
      warmth.type = 'lowshelf';
      warmth.frequency.value = 220;
      warmth.gain.value = voice.gender === 'male' ? 3.2 : 1.6;
      master.connect(warmth);
      warmth.connect(offline.destination);

      const segDur = (duration - 0.55) / syllables.length;
      const phraseCurve = [0, 2, 0, -1, 0, 3, 2, 0];

      // Double-tracked stereo singers with distinct human timing, vibrato, and throat color
      [-0.28, 0.28].forEach((panPos, idx) => {
        const osc = offline.createOscillator();
        osc.setPeriodicWave(glottal);
        osc.frequency.setValueAtTime(baseFreq, 0);
        osc.detune.setValueAtTime(idx === 0 ? -5.5 : 6.0, 0);

        const chest = offline.createOscillator();
        chest.type = 'sine';
        chest.frequency.setValueAtTime(voice.gender === 'male' ? baseFreq * 0.5 : baseFreq, 0);
        const chestGain = offline.createGain();
        chestGain.gain.value = voice.articulation === 'throat' ? 0.48 : voice.gender === 'male' ? 0.34 : 0.22;

        const vib = offline.createOscillator();
        vib.frequency.value = voice.vibratoRate * (idx === 0 ? 0.96 : 1.05);
        const vg = offline.createGain();
        vg.gain.setValueAtTime(0.01, 0);
        vg.gain.linearRampToValueAtTime(Math.max(4, voice.vibratoDepth * 0.95), 0.85);
        vib.connect(vg);
        vg.connect(osc.detune);
        vg.connect(chest.detune);

        const noise = offline.createBufferSource();
        noise.buffer = pink;
        const breathBp = offline.createBiquadFilter();
        breathBp.type = 'bandpass';
        breathBp.frequency.value = voice.gender === 'female' ? 2350 : 1650;
        breathBp.Q.value = 1.0;
        const ng = offline.createGain();
        ng.gain.setValueAtTime(Math.max(0.04, voice.breathiness * 0.2), 0);
        noise.connect(breathBp);
        breathBp.connect(ng);

        const f1 = offline.createBiquadFilter();
        f1.type = 'bandpass';
        f1.Q.value = Math.max(3.2, voice.formant.q1);

        const f2 = offline.createBiquadFilter();
        f2.type = 'bandpass';
        f2.Q.value = Math.max(3.5, voice.formant.q2);

        const f3 = offline.createBiquadFilter();
        f3.type = 'bandpass';
        f3.Q.value = Math.max(4.0, voice.formant.q3);

        const firstV = pickVowel(syllables[0]);
        f1.frequency.setValueAtTime((firstV[0] * 0.55 + voice.formant.f1 * 0.45) * genderScale, 0);
        f2.frequency.setValueAtTime((firstV[1] * 0.55 + voice.formant.f2 * 0.45) * genderScale, 0);
        f3.frequency.setValueAtTime((firstV[2] * 0.55 + voice.formant.f3 * 0.45) * genderScale, 0);

        const env = offline.createGain();
        env.gain.setValueAtTime(0.0001, 0);
        env.gain.linearRampToValueAtTime(0.68, 0.22);

        syllables.forEach((tok, sIdx) => {
          const t = 0.14 + sIdx * segDur;
          const [vf1, vf2, vf3] = pickVowel(tok);
          const blendF1 = Math.max(180, Math.min(1800, (vf1 * 0.58 + voice.formant.f1 * 0.42) * genderScale));
          const blendF2 = Math.max(420, Math.min(3600, (vf2 * 0.58 + voice.formant.f2 * 0.42) * genderScale));
          const blendF3 = Math.max(1200, Math.min(4800, (vf3 * 0.58 + voice.formant.f3 * 0.42) * genderScale));
          const target = Math.min(duration - 0.3, t + segDur * 0.55);
          f1.frequency.linearRampToValueAtTime(blendF1, target);
          f2.frequency.linearRampToValueAtTime(blendF2, target);
          f3.frequency.linearRampToValueAtTime(blendF3, target);

          // Subtle expressive breath swell & gentle melodic inflection per syllable
          const semi = phraseCurve[sIdx % phraseCurve.length] * 0.35;
          const stepFreq = midiToFreq(60 + semi);
          osc.frequency.linearRampToValueAtTime(stepFreq, Math.min(duration - 0.35, t + segDur * 0.35));
          ng.gain.linearRampToValueAtTime(Math.max(0.06, voice.breathiness * 0.28), Math.min(duration - 0.35, t + 0.04));
          ng.gain.linearRampToValueAtTime(Math.max(0.03, voice.breathiness * 0.14), Math.min(duration - 0.25, t + segDur * 0.45));
        });

        env.gain.setValueAtTime(0.64, duration - 0.72);
        env.gain.linearRampToValueAtTime(0.0001, duration - 0.06);

        const g1 = offline.createGain(); g1.gain.value = 0.92;
        const g2 = offline.createGain(); g2.gain.value = 0.68;
        const g3 = offline.createGain(); g3.gain.value = 0.26 + voice.overtoneGain * 0.35;

        const pan = offline.createStereoPanner();
        pan.pan.value = panPos;

        osc.connect(f1);
        osc.connect(f2);
        osc.connect(f3);
        chest.connect(chestGain);
        chestGain.connect(env);
        ng.connect(f2);
        f1.connect(g1); g1.connect(env);
        f2.connect(g2); g2.connect(env);
        f3.connect(g3); g3.connect(env);
        env.connect(pan);
        pan.connect(master);

        osc.start(0);
        chest.start(0);
        vib.start(0);
        noise.start(0);
        osc.stop(duration);
        chest.stop(duration);
        vib.stop(duration);
        noise.stop(duration);
      });

      const rendered = await offline.startRendering();

      this.customBuffers[channelId] = rendered;
      this.studioPhraseCache.set(voiceId, rendered);
      const meta: LoadedSampleMeta = {
        voiceId,
        source: 'studio-phrase',
        sampleRate: sr,
        bitDepth: 24,
        channels: rendered.numberOfChannels,
        durationSec: +rendered.duration.toFixed(2),
        peakDb: this.measurePeakDb(rendered),
        label: label || `${voice.name} (Built-in 48k/24b)`,
      };
      this.sampleMetas[channelId] = meta;
      return meta;
    } catch {
      return null;
    }
  }

  public clearCustomSample(channelId: 0 | 1 | 2 | 3) {
    this.customBuffers[channelId] = null;
    this.sampleMetas[channelId] = null;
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

  public noteOn(midiNote: number, velocity = 0.85) {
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
      if (anySolo ? !ch.solo : ch.mute) return;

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
    src.loop = buffer.duration > 1.2;
    if (src.loop) {
      const start = Math.min(0.18, buffer.duration * 0.12);
      const end = Math.max(start + 0.35, buffer.duration * 0.88);
      src.loopStart = start;
      src.loopEnd = Math.min(buffer.duration - 0.01, end);
    }
    const rawRate = Math.pow(2, (midi - 60) / 12);
    src.playbackRate.value = Number.isFinite(rawRate) ? Math.max(0.25, Math.min(4.0, rawRate)) : 1.0;
    src.detune.value = Number.isFinite(offset.detuneCents) ? offset.detuneCents * 0.5 : 0;

    const env = ctx.createGain();
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, offset.pan * 0.6));
    const now = ctx.currentTime + Math.max(0, offset.delayMs) / 1000;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(Math.max(0.02, Math.min(1.5, velocity * 0.92)), now + Math.max(0.03, ch.attack * 0.7));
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
        const rel = Math.max(0.05, relOverride ?? ch.release);
        const t = ctx.currentTime;
        env.gain.cancelScheduledValues(t);
        env.gain.setTargetAtTime(0.0001, t, Math.max(0.03, rel / 4));
        try { src.stop(t + rel + 0.2); } catch { cleanup(); }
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
   * Natural human vocal tract model with:
   * - Rosenberg/LF glottal pulse PeriodicWave (warm, woody, fleshy)
   * - Cultural ornament scoops (maqam, tahrir, meend, kulning, kobushi, throat)
   * - Breath-onset noise transient + continuous velvety pink aspiration
   * - 5-band vocal tract (Chest 190Hz + morphing F1/F2/F3 + Singer's Formant F4)
   * - Delayed organic vibrato & micro pitch drift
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
    const now = ctx.currentTime + choirOffset.delayMs / 1000;
    const freq = midiToFreq(midi);
    const humanize = patch.master.humanize ?? 0.8;
    const morph = patch.master.morphAmount ?? 0.25;

    const emotionShift =
      patch.selfVoice.profile === 'confidence' || patch.selfVoice.profile === 'triumph'
        ? 0.06
        : patch.selfVoice.profile === 'calm' || patch.selfVoice.profile === 'devotion'
          ? -0.05
          : 0;
    const formantMult = Math.pow(2, (ch.formantShift + emotionShift * 5) / 12);
    const charBright = ch.character === 'edgy' ? 1.18 : ch.character === 'dark' ? 0.78 : ch.character === 'silk' ? 0.94 : 1.0;

    // Warm LF glottal pulse oscillator (NOT a buzzy sawtooth!)
    const oscMain = ctx.createOscillator();
    const wave = ch.character === 'edgy' || voice.articulation === 'throat'
      ? this.glottalRichWave
      : this.glottalSoftWave;
    if (wave) oscMain.setPeriodicWave(wave);
    else oscMain.type = 'triangle';

    // Cultural microtonal pitch scoop on attack
    const scoopCents =
      voice.ornamentStyle === 'maqam' || voice.ornamentStyle === 'meend'
        ? -75 * humanize
        : voice.ornamentStyle === 'kulning'
          ? -45 * humanize
          : voice.ornamentStyle === 'tahrir' || voice.ornamentStyle === 'kobushi'
            ? 55 * humanize
            : -28 * humanize;
    const scoopTime = voice.ornamentStyle === 'meend' ? 0.24 : voice.ornamentStyle === 'tahrir' ? 0.14 : 0.18;
    const driftCents = (Math.random() - 0.5) * 9 * humanize;

    oscMain.frequency.setValueAtTime(freq, now);
    const startDetune = choirOffset.detuneCents + scoopCents + driftCents;
    const endDetune = choirOffset.detuneCents + driftCents;
    oscMain.detune.setValueAtTime(Number.isFinite(startDetune) ? startDetune : 0, now);
    // Use linear ramp for signed detune (exponentialRamp across zero/sign-change throws or emits NaN)
    oscMain.detune.linearRampToValueAtTime(Number.isFinite(endDetune) ? endDetune : 0, now + scoopTime);

    // Warm chest sub-harmonic layer
    const oscChest = ctx.createOscillator();
    oscChest.type = 'sine';
    oscChest.frequency.setValueAtTime(freq * (voice.articulation === 'throat' ? 0.5 : 1), now);
    oscChest.detune.setValueAtTime(choirOffset.detuneCents * 0.4, now);

    // Delayed organic vibrato (blossoms after ~320ms like a real singer)
    const vibOsc = ctx.createOscillator();
    vibOsc.frequency.setValueAtTime(
      voice.ornamentStyle === 'tahrir' || voice.ornamentStyle === 'kobushi'
        ? voice.vibratoRate * 1.18 * choirOffset.vibratoScale
        : voice.vibratoRate * choirOffset.vibratoScale,
      now,
    );
    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(0.001, now);
    vibGain.gain.setValueAtTime(0.001, now + 0.18);
    vibGain.gain.linearRampToValueAtTime(
      voice.vibratoDepth * (0.65 + humanize * 0.55),
      now + 0.72,
    );
    vibOsc.connect(vibGain);
    vibGain.connect(oscMain.detune);
    vibGain.connect(oscChest.detune);

    // Slow organic drift LFO so held chords breathe naturally
    const driftOsc = ctx.createOscillator();
    driftOsc.frequency.value = 0.25 + Math.random() * 0.35;
    const driftGain = ctx.createGain();
    driftGain.gain.value = 6.5 * humanize;
    driftOsc.connect(driftGain);
    driftGain.connect(oscMain.detune);

    const sourceBus = ctx.createGain();
    sourceBus.gain.value = 0.52;
    oscMain.connect(sourceBus);

    const chestGain = ctx.createGain();
    chestGain.gain.value = voice.articulation === 'throat' ? 0.52 : 0.26;
    oscChest.connect(chestGain);
    chestGain.connect(sourceBus);

    // Close-mic pink breath aspiration + delicate initial breath puff
    let noiseSrc: AudioBufferSourceNode | null = null;
    if (this.breathBuffer) {
      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.breathBuffer;
      noiseSrc.loop = true;

      const breathFilter = ctx.createBiquadFilter();
      breathFilter.type = 'bandpass';
      breathFilter.frequency.value = voice.gender === 'female' ? 2400 : 1650;
      breathFilter.Q.value = 1.1;

      const noiseGain = ctx.createGain();
      const sustainBreath = Math.max(0.04, voice.breathiness * 0.22 * humanize);
      noiseGain.gain.setValueAtTime(withBreathOnset ? sustainBreath * 2.2 : sustainBreath, now);
      noiseGain.gain.exponentialRampToValueAtTime(sustainBreath, now + 0.16);

      noiseSrc.connect(breathFilter);
      breathFilter.connect(noiseGain);
      noiseGain.connect(sourceBus);
      noiseSrc.start(now, Math.random() * 1.8);
    }

    // Morph primary vowel formants with both voice.secondaryFormant & partner culture's vocal DNA
    const mixF = (a: number, b: number, c: number, t: number) =>
      Math.max(120, Math.min(8200, (a * (1 - t) + c * t) * formantMult));
    const tMorph = Math.max(0, Math.min(0.85, morph));

    const f1Start = mixF(voice.formant.f1, voice.secondaryFormant.f1, partnerVoice.formant.f1, tMorph);
    const f2Start = mixF(voice.formant.f2, voice.secondaryFormant.f2, partnerVoice.formant.f2, tMorph) * charBright;
    const f3Start = mixF(voice.formant.f3, voice.secondaryFormant.f3, partnerVoice.formant.f3, tMorph) * charBright;

    const f1End = mixF(voice.secondaryFormant.f1, voice.formant.f1, partnerVoice.secondaryFormant.f1, tMorph);
    const f2End = mixF(voice.secondaryFormant.f2, voice.formant.f2, partnerVoice.secondaryFormant.f2, tMorph) * charBright;

    // 5-stage parallel vocal tract: Chest body + F1 + F2 + F3 + Singer's Formant F4
    const chestLp = ctx.createBiquadFilter();
    chestLp.type = 'lowpass';
    chestLp.frequency.value = voice.gender === 'female' ? 320 : 240;

    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(f1Start, now);
    f1.frequency.exponentialRampToValueAtTime(Math.max(140, f1End), now + 1.45);
    f1.Q.value = voice.formant.q1;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(f2Start, now);
    f2.frequency.exponentialRampToValueAtTime(Math.max(320, f2End), now + 1.45);
    f2.Q.value = voice.formant.q2;

    const f3 = ctx.createBiquadFilter();
    f3.type = 'bandpass';
    f3.frequency.setValueAtTime(f3Start, now);
    f3.Q.value = voice.formant.q3;

    const f4 = ctx.createBiquadFilter();
    f4.type = 'bandpass';
    f4.frequency.value = (voice.gender === 'female' ? 3250 : 2750) * charBright;
    f4.Q.value = 5.5;

    const gChest = ctx.createGain(); gChest.gain.value = 0.42;
    const g1 = ctx.createGain(); g1.gain.value = 0.95;
    const g2 = ctx.createGain(); g2.gain.value = 0.68 * charBright;
    const g3 = ctx.createGain(); g3.gain.value = 0.28 + voice.overtoneGain * 0.42;
    const g4 = ctx.createGain(); g4.gain.value = 0.16 * charBright;

    sourceBus.connect(chestLp);
    sourceBus.connect(f1);
    sourceBus.connect(f2);
    sourceBus.connect(f3);
    sourceBus.connect(f4);
    chestLp.connect(gChest);
    f1.connect(g1);
    f2.connect(g2);
    f3.connect(g3);
    f4.connect(g4);

    // Optional rhythmic syllable pulse gate synced to BPM
    const gate = ctx.createGain();
    gate.gain.value = 1;
    let gateTimer: number | null = null;
    if (ch.rhythmicGate) {
      const stepSec = 60 / patch.master.bpm / 2;
      let stepIdx = 0;
      const tick = () => {
        const amp = voice.rhythmPattern[stepIdx % voice.rhythmPattern.length] ?? 1;
        const t = ctx.currentTime;
        gate.gain.setTargetAtTime(Math.max(0.1, amp), t, 0.03);
        stepIdx++;
      };
      tick();
      gateTimer = window.setInterval(tick, stepSec * 1000);
    }

    const env = ctx.createGain();
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, choirOffset.pan * 0.68));

    const peak = Math.max(0.06, velocity * 0.92);
    const atk = Math.max(0.045, ch.attack * (voice.articulation === 'legato' ? 1.25 : 0.85));
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + atk);

    gChest.connect(gate);
    g1.connect(gate);
    g2.connect(gate);
    g3.connect(gate);
    g4.connect(gate);
    gate.connect(env);
    env.connect(pan);
    pan.connect(dest);

    const cleanup = () => {
      [oscMain, oscChest, vibOsc, vibGain, driftOsc, driftGain, chestGain, sourceBus,
       chestLp, f1, f2, f3, f4, gChest, g1, g2, g3, g4, gate, env, pan].forEach((n) => {
        try { n.disconnect(); } catch { /* noop */ }
      });
      if (noiseSrc) {
        try { noiseSrc.disconnect(); } catch { /* noop */ }
      }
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
        if (gateTimer !== null) {
          clearInterval(gateTimer);
          gateTimer = null;
        }
        const rel = Math.max(0.08, relOverride ?? ch.release);
        const t = ctx.currentTime;
        env.gain.cancelScheduledValues(t);
        env.gain.setTargetAtTime(0.0001, t, Math.max(0.03, rel / 4));
        const end = t + rel + 0.2;
        try {
          oscMain.stop(end);
          oscChest.stop(end);
          vibOsc.stop(end);
          driftOsc.stop(end);
          noiseSrc?.stop(end);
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
        g.riderGain.gain.setTargetAtTime(linearGain, ctxNow, 0.06);

        const hist = this.riderHistory[idx];
        hist.push(nextGainDb);
        if (hist.length > 48) hist.shift();
      });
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
    masterGain.gain.value = patch.master.volume * 0.85;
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
      chBus.gain.value = ch.volume * 0.55;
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
          env.gain.setValueAtTime(0.0001, start);
          env.gain.linearRampToValueAtTime(0.75, start + 0.08);
          env.gain.setValueAtTime(0.7, end);
          env.gain.exponentialRampToValueAtTime(0.0001, durationSeconds - 0.05);
          src.connect(env);
          env.connect(chBus);
          src.start(start);
          src.stop(durationSeconds);
          return;
        }

        const osc = offline.createOscillator();
        osc.setPeriodicWave(glottalWave);
        osc.frequency.value = midiToFreq(midi + ch.pitchSemitones);

        const noise = offline.createBufferSource();
        noise.buffer = breathBuf;
        noise.loop = true;
        const ng = offline.createGain();
        ng.gain.value = voice.breathiness * 0.14;
        noise.connect(ng);

        const f1 = offline.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(voice.formant.f1, start);
        f1.frequency.exponentialRampToValueAtTime(Math.max(140, voice.secondaryFormant.f1), end);
        f1.Q.value = voice.formant.q1;

        const f2 = offline.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(voice.formant.f2, start);
        f2.frequency.exponentialRampToValueAtTime(Math.max(300, voice.secondaryFormant.f2), end);
        f2.Q.value = voice.formant.q2;

        const env = offline.createGain();
        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(0.72, start + Math.max(0.06, ch.attack));
        env.gain.setValueAtTime(0.68, end);
        env.gain.exponentialRampToValueAtTime(0.0001, durationSeconds - 0.05);

        osc.connect(f1);
        osc.connect(f2);
        ng.connect(f2);
        f1.connect(env);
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

function ctxSafe(ctx: AudioContext): AudioContext {
  return ctx;
}

export const vocalEngine = new VoxterraAudioEngine();
