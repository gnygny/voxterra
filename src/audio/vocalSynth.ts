import type { VocalVoice } from '../types/audio';

export interface SynthesizedVocalBuffer {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  durationSec: number;
  loopStartSec: number;
  loopEndSec: number;
  peakDb: number;
}

/** Deterministic fast PRNG so renders are stable and testable with zero global side effects. */
function createRng(seed: number): () => number {
  let s = (seed | 0) || 1337;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

/** Smooth 2-pole resonant bandpass/lowpass biquad filter (transposed Direct Form II). */
class SmoothBiquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private z1 = 0;
  private z2 = 0;

  public reset() {
    this.z1 = 0;
    this.z2 = 0;
  }

  public setBandpass(freq: number, q: number, sr: number) {
    const f = Math.max(40, Math.min(sr * 0.42, freq));
    const safeQ = Math.max(0.5, Math.min(18, q));
    const w0 = (2 * Math.PI * f) / sr;
    const alpha = Math.sin(w0) / (2 * safeQ);
    const cosw0 = Math.cos(w0);
    const a0 = 1 + alpha;
    this.b0 = alpha / a0;
    this.b1 = 0;
    this.b2 = -alpha / a0;
    this.a1 = (-2 * cosw0) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  public setLowpass(freq: number, q: number, sr: number) {
    const f = Math.max(60, Math.min(sr * 0.44, freq));
    const safeQ = Math.max(0.5, Math.min(10, q));
    const w0 = (2 * Math.PI * f) / sr;
    const alpha = Math.sin(w0) / (2 * safeQ);
    const cosw0 = Math.cos(w0);
    const a0 = 1 + alpha;
    this.b0 = ((1 - cosw0) * 0.5) / a0;
    this.b1 = (1 - cosw0) / a0;
    this.b2 = ((1 - cosw0) * 0.5) / a0;
    this.a1 = (-2 * cosw0) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  public setPeaking(freq: number, q: number, gainDb: number, sr: number) {
    const f = Math.max(40, Math.min(sr * 0.44, freq));
    const safeQ = Math.max(0.5, Math.min(14, q));
    const A = Math.pow(10, Math.max(-18, Math.min(18, gainDb)) / 40);
    const w0 = (2 * Math.PI * f) / sr;
    const alpha = Math.sin(w0) / (2 * safeQ);
    const cosw0 = Math.cos(w0);
    const a0 = 1 + alpha / A;
    this.b0 = (1 + alpha * A) / a0;
    this.b1 = (-2 * cosw0) / a0;
    this.b2 = (1 - alpha * A) / a0;
    this.a1 = (-2 * cosw0) / a0;
    this.a2 = (1 - alpha / A) / a0;
  }

  public process(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    // Guard against denormals or runaway instability
    if (!Number.isFinite(y)) {
      this.reset();
      return 0;
    }
    return y;
  }
}

/** Smooth Rosenberg glottal pulse evaluated analytically with band-limited softness. */
function rosenbergGlottal(phase: number, openQuotient: number, softness: number): number {
  const p = phase - Math.floor(phase);
  const oq = Math.max(0.35, Math.min(0.85, openQuotient));
  const tp = oq * 0.72;
  let val = 0;
  if (p < tp) {
    val = 0.5 * (1 - Math.cos((Math.PI * p) / tp));
  } else if (p < oq) {
    val = Math.cos(((Math.PI * 0.5) * (p - tp)) / (oq - tp));
  } else {
    val = 0;
  }
  // Center around zero and blend with pure sine for creamy, non-buzzy human warmth
  const centered = val * 1.45 - 0.52;
  const sine = Math.sin(2 * Math.PI * p);
  return centered * (1 - softness) + sine * softness;
}

const VOWEL_FORMANTS: Record<string, [number, number, number]> = {
  a: [700, 1180, 2520],
  e: [490, 1780, 2540],
  i: [300, 2120, 2860],
  o: [450, 860, 2400],
  u: [315, 740, 2260],
  y: [340, 1980, 2760],
  m: [255, 960, 2150],
  n: [275, 1380, 2360],
};

function parsePhraseVowels(phrase: string, voice: VocalVoice): Array<[number, number, number]> {
  const tokens = phrase
    .toLowerCase()
    .split(/[\s,\-]+/)
    .map((t) => t.replace(/[^a-z]/g, ''))
    .filter(Boolean)
    .slice(0, 8);

  if (tokens.length === 0) {
    return [
      [voice.formant.f1, voice.formant.f2, voice.formant.f3],
      [voice.secondaryFormant.f1, voice.secondaryFormant.f2, voice.secondaryFormant.f3],
    ];
  }

  return tokens.map((tok, i) => {
    for (const ch of tok) {
      if (VOWEL_FORMANTS[ch]) {
        const v = VOWEL_FORMANTS[ch];
        const base = i % 2 === 0 ? voice.formant : voice.secondaryFormant;
        return [
          v[0] * 0.52 + base.f1 * 0.48,
          v[1] * 0.52 + base.f2 * 0.48,
          v[2] * 0.52 + base.f3 * 0.48,
        ];
      }
    }
    const base = i % 2 === 0 ? voice.formant : voice.secondaryFormant;
    return [base.f1, base.f2, base.f3];
  });
}

/**
 * Pure musical register/gender pitch offset in semitones relative to MIDI 60 (C4).
 * Uses octave-aligned shifts so chords and MIDI playback stay perfectly in tune
 * while making bass/tenor/alto/soprano/mixed performances clearly distinct.
 */
export function getVoiceRegisterOctaveSemis(voice: VocalVoice): number {
  if (voice.register === 'bass') return -12;
  if (voice.gender === 'male' && voice.register === 'tenor') return -12;
  return 0;
}

/**
 * Pure helper mapping a VocalVoice's articulation & register to musical channel
 * envelope defaults so switching Vocal Performance immediately updates how it plays.
 */
export function getChannelDefaultsForVoice(voice: VocalVoice): {
  attack: number;
  release: number;
  rhythmicGate: boolean;
  character: 'natural' | 'silk' | 'dark' | 'edgy';
} {
  switch (voice.articulation) {
    case 'drone':
      return {
        attack: 0.45,
        release: 1.45,
        rhythmicGate: false,
        character: voice.register === 'bass' ? 'dark' : 'natural',
      };
    case 'whisper':
      return {
        attack: 0.34,
        release: 1.15,
        rhythmicGate: false,
        character: 'silk',
      };
    case 'rhythmic':
      return {
        attack: 0.04,
        release: 0.36,
        rhythmicGate: true,
        character: voice.brightness > 0.65 ? 'edgy' : 'natural',
      };
    case 'chant':
      return {
        attack: 0.07,
        release: 0.52,
        rhythmicGate: true,
        character: voice.register === 'bass' ? 'dark' : 'natural',
      };
    case 'shout':
      return {
        attack: 0.05,
        release: 0.65,
        rhythmicGate: false,
        character: 'edgy',
      };
    case 'throat':
      return {
        attack: 0.24,
        release: 1.1,
        rhythmicGate: false,
        character: 'dark',
      };
    case 'melisma':
      return {
        attack: 0.14,
        release: 0.95,
        rhythmicGate: false,
        character: 'silk',
      };
    case 'legato':
    default:
      return {
        attack: 0.2,
        release: 0.98,
        rhythmicGate: false,
        character: voice.brightness < 0.4 ? 'dark' : 'natural',
      };
  }
}

/**
 * Pure TypeScript 48 kHz stereo human vocal synthesizer.
 * Zero Web Audio / DOM / OfflineAudioContext dependency — runs identically on
 * Android WebView, iOS, desktop browsers, and Node.js unit tests in ~20–35 ms.
 * Produces warm, click-free, equal-power crossfaded seamlessly looping buffers.
 */
export function synthesizeHumanVocalBuffer(
  voice: VocalVoice,
  phrase?: string | null,
  sampleRate = 48000,
  durationSec = 3.6,
): SynthesizedVocalBuffer {
  const sr = Math.max(22050, Math.min(96000, Math.round(sampleRate)));
  const totalSec = Math.max(1.8, Math.min(6.0, durationSec));
  const xfadeSec = 0.26; // equal-power loop crossfade length
  const xfadeSamples = Math.floor(xfadeSec * sr);
  const loopFrames = Math.floor(totalSec * sr);
  const renderFrames = loopFrames + xfadeSamples;

  const leftRaw = new Float32Array(renderFrames);
  const rightRaw = new Float32Array(renderFrames);

  const activePhrase = (phrase && phrase.trim()) || voice.samplePhraseHint || 'ah oh oo';
  const vowels = parsePhraseVowels(activePhrase, voice);

  const genderScale = voice.gender === 'female' ? 1.14 : voice.gender === 'male' ? 0.85 : 1.0;
  const regSemis = getVoiceRegisterOctaveSemis(voice);
  const rootMidi = 60 + regSemis;
  const baseFreq = 440 * Math.pow(2, (rootMidi - 69) / 12);

  // Articulation-specific character tuning so every performance sounds genuinely distinct
  const isThroat = voice.articulation === 'throat';
  const isWhisper = voice.articulation === 'whisper';
  const isDrone = voice.articulation === 'drone';
  const isRhythmic = voice.articulation === 'rhythmic' || voice.articulation === 'chant';
  const isShout = voice.articulation === 'shout';
  const isMelisma = voice.articulation === 'melisma';
  const isMixed = voice.gender === 'mixed';

  const openQuotient = isShout ? 0.56 : isThroat ? 0.48 : isWhisper ? 0.78 : isDrone ? 0.64 : 0.62;
  const glottalSoftness = isWhisper ? 0.76 : isDrone ? 0.45 : isThroat ? 0.16 : isShout ? 0.22 : 0.36;

  // Double-tracked stereo singers with distinct human pitch, vibrato, and timing
  const tracks = [
    { panL: 0.78, panR: 0.34, detuneCents: -4.2, vibScale: 0.96, phaseOff: 0.11, seedOffset: 101 },
    { panL: 0.34, panR: 0.78, detuneCents: 4.6, vibScale: 1.05, phaseOff: 0.47, seedOffset: 257 },
  ];

  // Smooth cosine syllable rhythm envelope from voice.rhythmPattern
  const pattern = voice.rhythmPattern.length > 0 ? voice.rhythmPattern : [1, 1, 1, 1];
  const phraseSteps = isRhythmic ? 8 : Math.max(2, vowels.length);

  for (let ti = 0; ti < tracks.length; ti++) {
    const tr = tracks[ti];
    const rng = createRng(hashString(voice.id + ':' + activePhrase) + tr.seedOffset);

    let phase = tr.phaseOff;
    let subPhase = tr.phaseOff * 0.5;
    let octPhase = tr.phaseOff * 1.3;
    let vibPhase = rng() * Math.PI * 2;
    let driftPhase = rng() * Math.PI * 2;

    // Paul Kellet pink noise state for velvety breath aspiration
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    // Warm serial vocal tract filters (gentle Q prevents harsh/nasal peaks!)
    const preLp = new SmoothBiquad();
    const f1Pk = new SmoothBiquad();
    const f2Pk = new SmoothBiquad();
    const f3Pk = new SmoothBiquad();
    const overtoneBp = new SmoothBiquad();
    const breathBp = new SmoothBiquad();
    const bodyLp = new SmoothBiquad();

    let curF1 = Math.max(160, Math.min(1300, vowels[0][0] * genderScale));
    let curF2 = Math.max(420, Math.min(3100, vowels[0][1] * genderScale));
    let curF3 = Math.max(1400, Math.min(4200, vowels[0][2] * genderScale));

    // Gentle musical Q values — lush and woody rather than piercing
    const q1 = isThroat ? 3.2 : 2.1;
    const q2 = isThroat ? 4.4 : 2.5;
    const q3 = 2.8;

    const controlInterval = 32; // update filters & slow modulation every 32 samples (~0.66 ms) for speed & smoothness
    let smoothCoeff = 0;
    const trackGain = 0.5 / tracks.length;
    const invSr = 1 / sr;
    const invLoopFrames = 1 / loopFrames;
    const twoPi = 2 * Math.PI;
    const freqDetune = Math.pow(2, tr.detuneCents / 1200);
    const vibCycles = Math.max(4, Math.round(voice.vibratoRate * tr.vibScale * totalSec));
    const vibPhaseStep = (twoPi * vibCycles * controlInterval) * invLoopFrames;
    const driftPhaseStep = (twoPi * controlInterval) * invLoopFrames;

    // Precompute warmth cutoff & breath frequency once per track
    const warmthCutoff = isWhisper
      ? 5200
      : isDrone
        ? 1450 + voice.brightness * 900
        : isShout
          ? 3600 + voice.brightness * 1800
          : 2100 + voice.brightness * 2200;
    preLp.setLowpass(warmthCutoff, 0.72, sr);
    breathBp.setBandpass(
      voice.gender === 'female' ? 2350 : voice.gender === 'male' ? 1680 : 2000,
      0.95,
      sr,
    );
    bodyLp.setLowpass(voice.gender === 'female' ? 360 : 250, 0.75, sr);
    const subMix = isThroat ? 0.58 : voice.register === 'bass' ? 0.36 : isDrone ? 0.28 : 0.08;
    const octMix = isMixed ? 0.22 : 0.0;
    const bodyMix = voice.gender === 'male' ? 0.34 : 0.22;
    const f1GainDb = isThroat ? 7.5 : 8.5;
    const f2GainDb = isWhisper ? 5.5 : isShout ? 8.5 : 6.8;
    const f3GainDb = 3.0 + voice.overtoneGain * 4.5;
    const overtoneScale = 0.95 + voice.overtoneGain * 1.15;

    // Subtle cultural ornament pitch contours
    const ornamentDepth = isMelisma
      ? (voice.ornamentStyle === 'tahrir' || voice.ornamentStyle === 'kobushi' ? 42 : 34)
      : voice.ornamentStyle === 'maqam' || voice.ornamentStyle === 'meend'
        ? 22
        : isShout
          ? 16
          : isDrone
            ? 3
            : 10;

    let curAmpEnv = 0.85;
    let curInstFreq = baseFreq * freqDetune;
    let curBreathAmt = isWhisper ? 0.95 : Math.max(0.06, voice.breathiness * 0.36);

    for (let i = 0; i < renderFrames; i++) {
      if (smoothCoeff === 0) {
        smoothCoeff = controlInterval;
        const tLoop = (i % loopFrames) * invLoopFrames;

        // Cosine-eased vowel morph smoothly wraps back to vowel[0] at loop boundary
        const vPos = tLoop * vowels.length;
        const vIdx0 = Math.floor(vPos) % vowels.length;
        const vIdx1 = (vIdx0 + 1) % vowels.length;
        const vFrac = vPos - Math.floor(vPos);
        const vEase = 0.5 - 0.5 * Math.cos(Math.PI * vFrac);

        const targetF1 = Math.max(150, Math.min(1350, (vowels[vIdx0][0] * (1 - vEase) + vowels[vIdx1][0] * vEase) * genderScale));
        const targetF2 = Math.max(400, Math.min(3200, (vowels[vIdx0][1] * (1 - vEase) + vowels[vIdx1][1] * vEase) * genderScale));
        const targetF3 = Math.max(1350, Math.min(4300, (vowels[vIdx0][2] * (1 - vEase) + vowels[vIdx1][2] * vEase) * genderScale));

        const glideRate = 0.085;
        curF1 += (targetF1 - curF1) * glideRate;
        curF2 += (targetF2 - curF2) * glideRate;
        curF3 += (targetF3 - curF3) * glideRate;

        f1Pk.setPeaking(curF1, q1, f1GainDb, sr);
        f2Pk.setPeaking(curF2, q2, f2GainDb, sr);
        f3Pk.setPeaking(curF3, q3, f3GainDb, sr);

        if (isThroat) {
          const overtoneHarmonic = 4 + Math.round((0.5 + 0.5 * Math.sin(twoPi * tLoop)) * 4);
          overtoneBp.setBandpass(Math.min(3800, baseFreq * overtoneHarmonic), 9.5, sr);
        }

        // Smooth rhythmic / phrase amplitude envelope at control rate
        const stepPos = tLoop * phraseSteps;
        const s0 = Math.floor(stepPos) % pattern.length;
        const s1 = (s0 + 1) % pattern.length;
        const sFrac = stepPos - Math.floor(stepPos);

        if (isRhythmic) {
          const p0 = pattern[s0] ?? 1;
          const p1 = pattern[s1] ?? 1;
          const pulse = Math.pow(Math.sin(Math.PI * sFrac), 0.72);
          const target = Math.max(0.16, p0 * (1 - sFrac) + p1 * sFrac);
          curAmpEnv = 0.14 + target * (0.28 + 0.72 * pulse);
        } else if (isDrone) {
          curAmpEnv = 0.88 + 0.12 * Math.sin(twoPi * tLoop);
        } else if (isWhisper) {
          curAmpEnv = 0.58 + 0.42 * Math.pow(0.5 - 0.5 * Math.cos(twoPi * tLoop * 2), 0.85);
        } else if (isShout) {
          const swell = 0.72 + 0.28 * Math.sin(Math.PI * sFrac);
          curAmpEnv = Math.max(0.28, (pattern[s0] ?? 1) * swell);
        } else {
          curAmpEnv = 0.76 + 0.24 * Math.sin(twoPi * tLoop - 0.4);
        }

        curBreathAmt = isWhisper
          ? 0.95
          : Math.max(0.06, voice.breathiness * 0.36) * (0.75 + 0.25 * curAmpEnv);

        // Organic vibrato (periodic integer cycle count across loop for seamless looping!)
        vibPhase += vibPhaseStep;
        driftPhase += driftPhaseStep;
        const vibDepthCents = (isDrone ? 4 : isRhythmic ? 5 : voice.vibratoDepth * 0.85) * (0.65 + 0.35 * Math.sin(twoPi * tLoop));
        const ornamentCents =
          ornamentDepth * Math.sin(twoPi * tLoop * (isMelisma ? 3 : 2)) * Math.sin(Math.PI * tLoop);
        const driftCents = 4.2 * Math.sin(driftPhase);
        curInstFreq =
          baseFreq * freqDetune * Math.pow(2, (vibDepthCents * Math.sin(vibPhase) + ornamentCents + driftCents) / 1200);
      }
      smoothCoeff--;

      const dPhase = curInstFreq * invSr;
      phase += dPhase;
      subPhase += dPhase * 0.5;
      octPhase += dPhase * 2.0;

      // Glottal vocal cord source
      const glottal = rosenbergGlottal(phase, openQuotient, glottalSoftness);
      const sub = Math.sin(twoPi * subPhase) * subMix;
      const oct = octMix > 0 ? Math.sin(twoPi * octPhase) * octMix : 0;

      const voicedRaw = (glottal * (isWhisper ? 0.28 : 0.82) + sub + oct) * (isWhisper ? 0.72 : 1.0);

      // Velvety pink breath aspiration
      const white = rng() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.14;
      b6 = white * 0.115926;

      const breath = breathBp.process(pink) * curBreathAmt;

      // Serial warm vocal tract processing (no harsh comb/narrowband peaks)
      const shaped = preLp.process(voicedRaw + breath * 0.45);
      const t1 = f1Pk.process(shaped);
      const t2 = f2Pk.process(t1);
      const t3 = f3Pk.process(t2);
      const body = bodyLp.process(voicedRaw) * bodyMix;

      const overtone = isThroat ? overtoneBp.process(glottal) * overtoneScale : 0;

      const sample = (t3 * 0.56 + body + overtone + breath * 0.72) * curAmpEnv * trackGain;
      // Soft analog saturation keeps dynamics plush & warm with zero digital clipping
      const warm = Math.tanh(sample * 1.25) / 1.1;

      leftRaw[i] += warm * tr.panL;
      rightRaw[i] += warm * tr.panR;
    }
  }

  // Bake a seamless equal-power crossfade so loopEnd -> loopStart has ZERO clicks!
  const left = new Float32Array(loopFrames);
  const right = new Float32Array(loopFrames);
  for (let i = 0; i < loopFrames; i++) {
    left[i] = leftRaw[i];
    right[i] = rightRaw[i];
  }
  for (let i = 0; i < xfadeSamples; i++) {
    const t = i / xfadeSamples;
    const fadeIn = Math.sin(t * Math.PI * 0.5);
    const fadeOut = Math.cos(t * Math.PI * 0.5);
    // Blend the tail continuation right after loopFrames seamlessly into the head
    left[i] = leftRaw[i] * fadeIn + leftRaw[loopFrames + i] * fadeOut;
    right[i] = rightRaw[i] * fadeIn + rightRaw[loopFrames + i] * fadeOut;
  }

  // Normalize peak cleanly to -3 dBFS (0.708) for uniform, click-free headroom
  let peak = 0;
  for (let i = 0; i < loopFrames; i++) {
    const aL = Math.abs(left[i]);
    const aR = Math.abs(right[i]);
    if (aL > peak) peak = aL;
    if (aR > peak) peak = aR;
  }
  const targetPeak = 0.72;
  if (peak > 0.0001) {
    const gain = Math.min(4.0, targetPeak / peak);
    for (let i = 0; i < loopFrames; i++) {
      left[i] = Math.max(-0.96, Math.min(0.96, left[i] * gain));
      right[i] = Math.max(-0.96, Math.min(0.96, right[i] * gain));
    }
    peak = Math.min(0.96, peak * gain);
  }

  const peakDb = peak > 0.0001 ? +(20 * Math.log10(peak)).toFixed(1) : -96;
  return {
    left,
    right,
    sampleRate: sr,
    durationSec: +(loopFrames / sr).toFixed(2),
    loopStartSec: 0,
    loopEndSec: loopFrames / sr,
    peakDb,
  };
}
