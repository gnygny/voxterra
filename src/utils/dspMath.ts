import type {
  ChoirCategory,
  PresetCategory,
  RegionId,
  ScaleId,
  StudioPatch,
  VocalRiderConfig,
  VoiceGender,
} from '../types/audio';
import { SCALE_MAP } from '../data/scales';
import { VOICES } from '../data/voices';

/**
 * Computes the automatic vocal rider gain adjustment in dB to keep RMS locked inside
 * the target window without squashing transients or boosting silence.
 */
export function computeVocalRiderGainDb(
  rmsDb: number,
  config: VocalRiderConfig,
  currentGainDb: number,
  dtSeconds: number,
): number {
  if (!config.enabled) return 0;

  const clampedDt = Math.max(0.001, Math.min(0.25, dtSeconds));
  const noiseFloorDb = -52;

  let desiredDb = 0;
  if (rmsDb > noiseFloorDb) {
    const rawError = config.targetDb - rmsDb;
    // Slight dampening for music sidechain sensitivity
    const effective = rawError * (0.65 + (config.musicSensitivity / 100) * 0.35);
    desiredDb = Math.max(config.rangeMinDb, Math.min(config.rangeMaxDb, effective));
  }

  const timeConstant = config.speed === 'fast' ? 0.06 : 0.24;
  const alpha = 1 - Math.exp(-clampedDt / timeConstant);
  const next = currentGainDb + (desiredDb - currentGainDb) * alpha;

  return Math.max(config.rangeMinDb, Math.min(config.rangeMaxDb, +next.toFixed(3)));
}

/**
 * Quantizes any MIDI note to the nearest pitch inside the chosen musical scale.
 */
export function quantizeToScale(midiNote: number, rootNote: number, scaleId: ScaleId): number {
  const scale = SCALE_MAP[scaleId];
  if (!scale || scale.intervals.length === 12) return midiNote;

  const rel = ((midiNote - rootNote) % 12 + 12) % 12;
  let bestDiff = 12;
  let bestInterval = scale.intervals[0];

  for (const interval of scale.intervals) {
    const diff = interval - rel;
    const wrapped = diff > 6 ? diff - 12 : diff < -6 ? diff + 12 : diff;
    if (Math.abs(wrapped) < Math.abs(bestDiff)) {
      bestDiff = wrapped;
      bestInterval = interval;
    }
  }

  const targetRel = bestInterval;
  let delta = targetRel - rel;
  if (delta > 6) delta -= 12;
  if (delta < -6) delta += 12;
  return midiNote + delta;
}

/**
 * Computes scale-locked harmony note offsets for W.A. Production TriVox style 3-voice harmonizer.
 */
export function computeTriVoxTargets(
  baseMidi: number,
  semitones: [number, number, number],
  rootNote: number,
  scaleId: ScaleId,
): [number, number, number] {
  return [
    quantizeToScale(baseMidi + semitones[0], rootNote, scaleId),
    quantizeToScale(baseMidi + semitones[1], rootNote, scaleId),
    quantizeToScale(baseMidi + semitones[2], rootNote, scaleId),
  ];
}

export interface ChoirVoiceOffset {
  detuneCents: number;
  delayMs: number;
  pan: number;
  vibratoScale: number;
}

/**
 * Generates deterministic micro-variations across 4, 8, 16, or 32 choir voices
 * matching Antares Choir humanization (pitch, timing, vibrato, stereo spread).
 */
export function buildChoirVoiceSpread(
  voiceCount: 4 | 8 | 16 | 32,
  pitchVariation: number,
  timingVariation: number,
  vibratoVariation: number,
  stereoSpread: number,
): ChoirVoiceOffset[] {
  const result: ChoirVoiceOffset[] = [];
  const normPitch = Math.max(0, Math.min(100, pitchVariation)) / 100;
  const normTime = Math.max(0, Math.min(100, timingVariation)) / 100;
  const normVib = Math.max(0, Math.min(100, vibratoVariation)) / 100;
  const normSpread = Math.max(0, Math.min(100, stereoSpread)) / 100;

  for (let i = 0; i < voiceCount; i++) {
    const t = (i / Math.max(1, voiceCount - 1)) * 2 - 1; // -1..1
    const hash = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const pseudo = hash - Math.floor(hash); // 0..1

    result.push({
      detuneCents: +(t * normPitch * 24 + (pseudo - 0.5) * normPitch * 10).toFixed(2),
      delayMs: +(pseudo * normTime * 28).toFixed(2),
      pan: +(Math.max(-1, Math.min(1, t * normSpread))).toFixed(3),
      vibratoScale: +(1 + (pseudo - 0.5) * normVib * 0.9).toFixed(3),
    });
  }
  return result;
}

export interface PresetFilterCriteria {
  search: string;
  category: PresetCategory | 'all';
  region: RegionId | 'all';
  choirType: ChoirCategory | 'all';
  gender: VoiceGender | 'all';
  favoritesOnly: boolean;
  favoriteIds: Set<string>;
}

/**
 * High-speed multi-criteria filtering across the 400+ preset library.
 */
export function filterPresets(presets: StudioPatch[], criteria: PresetFilterCriteria): StudioPatch[] {
  const q = criteria.search.trim().toLowerCase();
  return presets.filter((p) => {
    if (criteria.favoritesOnly && !criteria.favoriteIds.has(p.id)) return false;
    if (criteria.category !== 'all' && p.category !== criteria.category) return false;
    if (criteria.region !== 'all' && p.region !== criteria.region) return false;
    if (criteria.choirType !== 'all' && p.choirType !== criteria.choirType) return false;
    if (criteria.gender !== 'all' && p.gender !== criteria.gender) return false;
    if (q) {
      const hay = `${p.name} ${p.category} ${p.region} ${p.choirType} ${p.gender} ${p.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export type DiceScope = 'all' | 'voices' | 'fx' | 'harmony' | 'visuals';

/**
 * Musical Dice Randomizer preserving usable gain staging and valid parameter ranges.
 */
export function randomizePatch(
  patch: StudioPatch,
  scope: DiceScope = 'all',
  rng: () => number = Math.random,
): StudioPatch {
  const next: StudioPatch = JSON.parse(JSON.stringify(patch));

  const pickVoice = () => VOICES[Math.floor(rng() * VOICES.length)].id;

  if (scope === 'all' || scope === 'voices') {
    for (const ch of next.channels) {
      ch.voiceId = pickVoice();
      ch.volume = +(0.45 + rng() * 0.55).toFixed(2);
      ch.pan = +((rng() * 2 - 1) * 0.72).toFixed(2);
      ch.rhythmicGate = rng() > 0.65;
      ch.character = (['silk', 'natural', 'dark', 'edgy'] as const)[Math.floor(rng() * 4)];
    }
    next.name = `Dice Morph ${Math.floor(rng() * 900 + 100)}`;
  }

  if (scope === 'all' || scope === 'fx') {
    for (const ch of next.channels) {
      ch.silk.silkAmount = Math.round(20 + rng() * 70);
      ch.silk.lowBand = Math.round(15 + rng() * 65);
      ch.silk.midBand = Math.round(20 + rng() * 65);
      ch.silk.highBand = Math.round(20 + rng() * 65);
      ch.dereverb.amount = Math.round(rng() * 75);
      ch.rider.targetDb = Math.round(-22 + rng() * 12);
      ch.reverbSend = +(0.15 + rng() * 0.65).toFixed(2);
      ch.delaySend = +(rng() * 0.45).toFixed(2);
    }
    next.master.reverbSpace = (['raw_studio', 'chamber', 'cathedral', 'canyon', 'cave', 'monastery', 'silk_cloud', 'fjord', 'bamboo', 'vault', 'tape_hall', 'astral', 'whisper_dome', 'velvet_echo', 'horizon'] as const)[Math.floor(rng() * 15)];
    next.master.reverbMix = +(0.22 + rng() * 0.5).toFixed(2);
    next.master.reverbDecay = +(1.6 + rng() * 4.4).toFixed(1);
    next.master.morphAmount = +(rng() * 0.85).toFixed(2);
    next.master.cloudAmount = +(rng() * 0.78).toFixed(2);
    next.master.humanize = +(0.55 + rng() * 0.42).toFixed(2);
  }

  if (scope === 'all' || scope === 'harmony') {
    const counts: Array<4 | 8 | 16 | 32> = [4, 8, 16, 32];
    next.choir.voices = counts[Math.floor(rng() * counts.length)];
    next.choir.pitchVariation = Math.round(12 + rng() * 68);
    next.choir.timingVariation = Math.round(10 + rng() * 60);
    next.choir.vibratoVariation = Math.round(15 + rng() * 70);
    next.choir.stereoSpread = Math.round(35 + rng() * 65);

    const harmonyChoices = [-12, -7, -5, 3, 4, 5, 7, 10, 12];
    next.trivox.enabled = true;
    next.trivox.voice1Semis = harmonyChoices[Math.floor(rng() * harmonyChoices.length)];
    next.trivox.voice2Semis = harmonyChoices[Math.floor(rng() * harmonyChoices.length)];
    next.trivox.voice3Semis = -12;
    next.trivox.character = Math.round(rng() * 85);

    const scales: ScaleId[] = ['hijaz', 'dorian', 'bhairav', 'pentatonic_min', 'harmonic_min', 'pelog', 'hungarian_min', 'phrygian_dom'];
    next.master.scaleId = scales[Math.floor(rng() * scales.length)];
  }

  if (scope === 'all' || scope === 'visuals') {
    const shapes = ['sphere', 'torus', 'rings', 'lattice', 'totem'] as const;
    next.visualizer.shape = shapes[Math.floor(rng() * shapes.length)];
    const hues = ['#d98c3f', '#3ea69a', '#c96f4a', '#5a8ea8', '#c48f3d', '#9e6a52', '#6f915b', '#b87d4b'];
    for (const s of next.visualizer.spotlights) {
      s.color = hues[Math.floor(rng() * hues.length)];
      s.intensity = +(1.1 + rng() * 1.6).toFixed(2);
      s.angle = Math.round(rng() * 360);
    }
  }

  return next;
}

/**
 * Encodes multi-channel float32 audio data into a standard 16-bit PCM RIFF WAV ArrayBuffer.
 */
export function encodeWav16BitPCM(
  channels: Float32Array[],
  sampleRate: number,
): ArrayBuffer {
  const numChannels = Math.max(1, channels.length);
  const numFrames = channels[0]?.length ?? 0;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Audio format = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return buffer;
}
