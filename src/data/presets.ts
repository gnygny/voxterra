import type {
  ChannelState,
  ChoirCategory,
  DspModuleId,
  PresetCategory,
  ReverbSpace,
  ScaleId,
  StudioPatch,
  VisualizerShape,
  VoiceGender,
} from '../types/audio';
import { REGIONS, REVERB_SPACES as SPACE_DEFS, VOICES } from './voices';

export const DEFAULT_MODULE_ORDER: DspModuleId[] = [
  'deploser',
  'deesser',
  'compander',
  'eq',
  'silk',
  'dereverb',
  'rider',
];

export const PRESET_CATEGORIES: PresetCategory[] = [
  'Ethnic Soloists',
  'Tribal Rituals',
  'Rhythmic Chants',
  'Harmonic Pads',
  'Symphonic Choirs',
  'Male & Female Duets',
  'Cinematic Trailers',
  'Ambient Clouds',
  'Silk Studio Leads',
  'Experimental Morphs',
];

const ADJECTIVES = [
  'Golden', 'Sacred', 'Obsidian', 'Velvet', 'Crimson', 'Silver', 'Hollow', 'Amber',
  'Ancient', 'Radiant', 'Solstice', 'Nomad', 'Eternal', 'Sunken', 'Misty', 'Ember',
  'Sovereign', 'Whispered', 'Copper', 'Lunar', 'Horizon', 'Bronze', 'Deep', 'Silk',
  'Cedar', 'Highland', 'Monolith', 'Desert', 'Midnight', 'Astral', 'Stone', 'Raw',
  'Echoing', 'Glass', 'Wild', 'Pure', 'Twilight', 'Carved', 'Warm', 'Crystalline',
];

const NOUNS_BY_CATEGORY: Record<PresetCategory, string[]> = {
  'Ethnic Soloists': ['Lament', 'Call', 'Aria', 'Invocation', 'Prayer', 'Line', 'Song', 'Voice'],
  'Tribal Rituals': ['Circle', 'Pulse', 'Drumline', 'Rite', 'Fire', 'Trance', 'Gathering', 'Totem'],
  'Rhythmic Chants': ['Cadence', 'Ostinato', 'March', 'Mantra', 'Step', 'Pattern', 'Engine', 'Breath'],
  'Harmonic Pads': ['Aura', 'Bed', 'Cloud', 'Horizon', 'Veil', 'Swell', 'Mist', 'Wash'],
  'Symphonic Choirs': ['Cathedral', 'Requiem', 'Anthem', 'Vault', 'Nave', 'Mass', 'Overture', 'Crown'],
  'Male & Female Duets': ['Dialogue', 'Union', 'Mirror', 'Counterpoint', 'Twin', 'Embrace', 'Weave', 'Bond'],
  'Cinematic Trailers': ['Titan', 'Apex', 'Dawn', 'Empire', 'Ascent', 'Storm', 'Fall', 'Eclipse'],
  'Ambient Clouds': ['Drift', 'Float', 'Vapor', 'Ether', 'Halo', 'Stillness', 'Rain', 'Calm'],
  'Silk Studio Leads': ['Lead', 'Velour', 'Focus', 'Ribbon', 'Shine', 'Presence', 'Front', 'Take'],
  'Experimental Morphs': ['Fractal', 'Prism', 'Flux', 'Hybrid', 'Shift', 'Lattice', 'Warp', 'Pulse'],
};

const PALETTES: Array<[string, string, string, string]> = [
  ['#d98c3f', '#3ea69a', '#8c6d4e', '#e3b27d'],
  ['#c96f4a', '#e8a258', '#5c8299', '#a64d3f'],
  ['#3ea69a', '#6d8299', '#b5c4d1', '#d98c3f'],
  ['#b88644', '#7a6348', '#4d7c8a', '#e0c088'],
  ['#6d8299', '#3f6d82', '#d98c3f', '#a8b8c8'],
  ['#c97e3f', '#8f4f3f', '#4d9b8f', '#d9b589'],
];

const REVERB_SPACES: ReverbSpace[] = SPACE_DEFS.map((s) => s.id);
const SHAPES: VisualizerShape[] = ['sphere', 'torus', 'rings', 'lattice', 'totem'];

export function createDefaultChannel(
  id: 0 | 1 | 2 | 3,
  voiceId: string,
  overrides: Partial<ChannelState> = {},
): ChannelState {
  const labels = ['Ch 1 · Lead', 'Ch 2 · Counter', 'Ch 3 · Body', 'Ch 4 · Texture'];
  return {
    id,
    label: labels[id],
    voiceId,
    customSampleName: null,
    volume: id === 0 ? 0.92 : id === 1 ? 0.72 : id === 2 ? 0.64 : 0.48,
    pan: id === 0 ? -0.12 : id === 1 ? 0.28 : id === 2 ? -0.45 : 0.42,
    mute: false,
    solo: false,
    pitchSemitones: id === 2 ? -12 : id === 3 ? 12 : 0,
    formantShift: 0,
    attack: 0.14 + id * 0.08,
    release: 0.55 + id * 0.22,
    rhythmicGate: false,
    reverbSend: 0.32 + id * 0.08,
    delaySend: id === 1 ? 0.24 : 0.12,
    character: id === 0 ? 'silk' : id === 2 ? 'dark' : 'natural',
    moduleOrder: [...DEFAULT_MODULE_ORDER],
    ssl: {
      dePloserAmount: 28,
      dePloserFreq: 110,
      deEsserAmount: 32,
      deEsserFreq: 6800,
      compThreshold: -18,
      compRatio: 3.2,
      compAttack: 18,
      compRelease: 160,
      compDrive: 14,
      expanderThreshold: -48,
      hpfFreq: 75,
      notchFreq: 420,
      notchGain: -2.2,
      airGain: 2.8,
      airFreq: 10500,
    },
    silk: {
      silkAmount: 38,
      lowBand: 30,
      midBand: 45,
      highBand: 42,
      speed: 55,
      precision: 62,
      dynamics: 35,
      deltaListen: false,
    },
    dereverb: {
      enabled: true,
      amount: 22,
      presence: 42,
      profile: 'singing',
      stereoMode: 'double',
    },
    rider: {
      enabled: true,
      targetDb: -16,
      rangeMinDb: -6,
      rangeMaxDb: 6,
      speed: 'slow',
      musicSensitivity: 40,
      writeAutomation: false,
    },
    ...overrides,
  };
}

function seeded(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// Deterministic generation of exactly 400 rich, musically coherent presets (10 categories x 40)
export const PRESETS: StudioPatch[] = (() => {
  const list: StudioPatch[] = [];
  let idx = 0;

  for (let cIdx = 0; cIdx < PRESET_CATEGORIES.length; cIdx++) {
    const category = PRESET_CATEGORIES[cIdx];
    const nouns = NOUNS_BY_CATEGORY[category];

    for (let i = 0; i < 40; i++) {
      const r1 = seeded(idx * 3.1 + 1);
      const r2 = seeded(idx * 7.3 + 2);
      const r3 = seeded(idx * 11.7 + 3);
      const r4 = seeded(idx * 13.9 + 4);

      const region = REGIONS[(cIdx * 3 + i) % REGIONS.length];
      const altRegion = REGIONS[(cIdx * 3 + i + 4) % REGIONS.length];
      const lowRegion = REGIONS[(cIdx * 3 + i + 8) % REGIONS.length];

      const regionVoices = VOICES.filter((v) => v.region === region.id);
      const altVoices = VOICES.filter((v) => v.region === altRegion.id);
      const lowVoices = VOICES.filter((v) => v.region === lowRegion.id);

      const isDuet = category === 'Male & Female Duets';
      const isRhythmic = category === 'Rhythmic Chants' || category === 'Tribal Rituals';
      const isSymphonic = category === 'Symphonic Choirs' || category === 'Cinematic Trailers';
      const isAmbient = category === 'Ambient Clouds' || category === 'Harmonic Pads';
      const isSilk = category === 'Silk Studio Leads';

      const choirType: ChoirCategory = isRhythmic
        ? 'rhythmic'
        : isSymphonic
          ? 'symphonic'
          : isAmbient
            ? 'harmonic'
            : 'ethnic';

      const gender: VoiceGender = isDuet
        ? 'mixed'
        : i % 3 === 0
          ? 'female'
          : i % 3 === 1
            ? 'male'
            : 'mixed';

      const v0 = isDuet
        ? regionVoices.find((v) => v.gender === 'female') ?? regionVoices[0]
        : regionVoices[i % regionVoices.length];
      const v1 = isDuet
        ? altVoices.find((v) => v.gender === 'male') ?? altVoices[2]
        : altVoices[(i + 1) % altVoices.length];
      const v2 = lowVoices.find((v) => v.register === 'bass') ?? lowVoices[3];
      const v3 = regionVoices.find((v) => v.articulation === 'whisper') ?? regionVoices[7];

      const palette = PALETTES[(cIdx + i) % PALETTES.length];
      const shape = SHAPES[(cIdx + Math.floor(i / 8)) % SHAPES.length];
      const reverbSpace: ReverbSpace = isSymphonic
        ? 'cathedral'
        : isAmbient
          ? 'canyon'
          : isSilk
            ? 'chamber'
            : REVERB_SPACES[(cIdx + i) % REVERB_SPACES.length];

      const scalesForCategory: ScaleId[] = [region.defaultScale, 'dorian', 'hijaz', 'pentatonic_min', 'harmonic_min', 'bhairav'];
      const scaleId: ScaleId = scalesForCategory[(cIdx + i) % scalesForCategory.length];
      const rootNote = (cIdx * 2 + i) % 12;

      const ch0 = createDefaultChannel(0, v0.id, {
        volume: isSilk ? 1.0 : 0.88 + r1 * 0.14,
        pan: isDuet ? -0.32 : -0.1,
        pitchSemitones: 0,
        attack: isAmbient ? 0.65 + r2 * 0.55 : isRhythmic ? 0.04 : 0.14,
        release: isAmbient ? 1.8 + r3 * 1.4 : isRhythmic ? 0.25 : 0.65,
        rhythmicGate: isRhythmic,
        character: isSilk ? 'silk' : isSymphonic ? 'natural' : r4 > 0.65 ? 'dark' : 'edgy',
        silk: {
          silkAmount: isSilk ? 72 : Math.round(28 + r1 * 48),
          lowBand: Math.round(25 + r2 * 45),
          midBand: Math.round(35 + r3 * 45),
          highBand: Math.round(30 + r4 * 50),
          speed: isRhythmic ? 80 : 48,
          precision: isSilk ? 78 : 58,
          dynamics: Math.round(24 + r2 * 40),
          deltaListen: false,
        },
        dereverb: {
          enabled: true,
          amount: isSilk ? 68 : isAmbient ? 10 : Math.round(18 + r3 * 35),
          presence: isSilk ? 72 : 42,
          profile: isSilk ? 'singing' : 'singing',
          stereoMode: 'double',
        },
        rider: {
          enabled: true,
          targetDb: isSilk ? -13 : -16,
          rangeMinDb: -6,
          rangeMaxDb: 6,
          speed: isRhythmic ? 'fast' : 'slow',
          musicSensitivity: 42,
          writeAutomation: false,
        },
      });

      const ch1 = createDefaultChannel(1, v1.id, {
        volume: isDuet ? 0.86 : 0.52 + r2 * 0.34,
        pan: isDuet ? 0.34 : 0.28,
        pitchSemitones: isSymphonic ? 0 : r3 > 0.6 ? 7 : 0,
        attack: isAmbient ? 0.85 : 0.18,
        release: isAmbient ? 2.1 : 0.72,
        rhythmicGate: isRhythmic && i % 2 === 0,
        mute: isSilk && i % 3 === 0,
      });

      const ch2 = createDefaultChannel(2, v2.id, {
        volume: isSymphonic ? 0.78 : isSilk ? 0.28 : 0.52 + r3 * 0.28,
        pan: -0.42,
        pitchSemitones: -12,
        attack: 0.28,
        release: 0.95,
        mute: category === 'Ethnic Soloists' && i % 2 === 1,
      });

      const ch3 = createDefaultChannel(3, v3.id, {
        volume: isAmbient ? 0.68 : 0.35 + r4 * 0.32,
        pan: 0.45,
        pitchSemitones: r2 > 0.5 ? 12 : 0,
        attack: 0.42,
        release: 1.4,
        reverbSend: 0.72,
        mute: isSilk,
      });

      const adj = ADJECTIVES[i % ADJECTIVES.length];
      const noun = nouns[Math.floor(i / 5) % nouns.length];
      const name = `${adj} ${region.label} ${noun}`;

      const reverbSpaceLabel = SPACE_DEFS.find((s) => s.id === reverbSpace)?.label ?? reverbSpace;

      list.push({
        id: `preset-${String(idx + 1).padStart(3, '0')}`,
        name,
        category,
        region: region.id,
        choirType,
        gender,
        description: `${region.label} × ${altRegion.label} ${choirType} blend featuring ${v0.name} and ${v1.name} in ${reverbSpaceLabel} space.`,
        channels: [ch0, ch1, ch2, ch3],
        choir: {
          enabled: !isSilk || i % 2 === 0,
          voices: isSymphonic ? 32 : isAmbient ? 16 : isRhythmic ? 8 : 4,
          pitchVariation: Math.round(18 + r1 * 48),
          timingVariation: Math.round(16 + r2 * 44),
          vibratoVariation: Math.round(22 + r3 * 52),
          stereoSpread: isSymphonic || isAmbient ? Math.round(72 + r4 * 26) : Math.round(38 + r1 * 38),
          micClose: isSilk ? 88 : Math.round(52 + r2 * 35),
          micTree: isSymphonic ? 78 : Math.round(38 + r3 * 36),
          micAmbient: isAmbient || isSymphonic ? 72 : Math.round(22 + r4 * 34),
        },
        trivox: {
          enabled: isSymphonic || category === 'Harmonic Pads' || category === 'Experimental Morphs' || i % 3 === 0,
          voice1Semis: isSymphonic ? 7 : i % 2 === 0 ? 3 : 4,
          voice1Level: Math.round(45 + r1 * 35),
          voice2Semis: isSymphonic ? 12 : 7,
          voice2Level: Math.round(32 + r2 * 32),
          voice3Semis: -12,
          voice3Level: Math.round(26 + r3 * 28),
          unisonDetune: Math.round(12 + r4 * 38),
          unisonSpread: Math.round(48 + r1 * 44),
          character: category === 'Experimental Morphs' ? Math.round(55 + r2 * 40) : Math.round(8 + r3 * 24),
          dryWet: isSilk ? 18 : Math.round(30 + r4 * 36),
        },
        selfVoice: {
          profile: i % 6 === 0 ? 'confidence' : i % 6 === 1 ? 'calm' : i % 6 === 2 ? 'devotion' : i % 6 === 3 ? 'triumph' : i % 6 === 4 ? 'wonder' : 'resolve',
          intensity: 45,
          affirmationText: 'I sing with grounded clarity, presence, and resonant calm.',
          warmth: 58,
          clarity: 64,
        },
        master: {
          volume: 0.78,
          bpm: isRhythmic ? 108 + (i % 28) : isAmbient ? 72 + (i % 16) : 88 + (i % 22),
          rootNote,
          scaleId,
          reverbSpace,
          reverbMix: isAmbient ? 0.62 : isSymphonic ? 0.48 : isSilk ? 0.18 : 0.34,
          reverbDecay: isAmbient ? 5.6 : isSymphonic ? 4.2 : 2.2,
          delayTime: 0.34 + r1 * 0.22,
          delayFeedback: isAmbient ? 0.44 : 0.22,
          blendX: 0.5,
          blendY: 0.5,
          dualBlend: 0.5,
          morphAmount: category === 'Experimental Morphs' ? +(0.55 + r2 * 0.35).toFixed(2) : +(0.18 + r3 * 0.38).toFixed(2),
          cloudAmount: isAmbient || isSymphonic ? +(0.42 + r4 * 0.38).toFixed(2) : isSilk ? 0.14 : +(0.18 + r2 * 0.28).toFixed(2),
          humanize: +(0.68 + r1 * 0.28).toFixed(2),
          chordMode: isAmbient || isSymphonic,
          sustain: false,
          octave: 3,
          limiterCeilingDb: -0.8,
        },
        visualizer: {
          shape,
          reactivity: 1.15,
          reflectionStrength: 0.72,
          shadowSoftness: 0.65,
          rotationSpeed: 0.35 + r2 * 0.35,
          spectrumDensity: 64,
          spotlights: [
            { id: 'spot-1', label: 'Key', color: palette[0], intensity: 2.2, angle: 28, height: 7.5, orbitSpeed: 0.25 },
            { id: 'spot-2', label: 'Fill', color: palette[1], intensity: 1.6, angle: 145, height: 6.2, orbitSpeed: 0.35 },
            { id: 'spot-3', label: 'Rim', color: palette[2], intensity: 1.9, angle: 255, height: 8.4, orbitSpeed: 0.18 },
            { id: 'spot-4', label: 'Accent', color: palette[3], intensity: 1.2, angle: 315, height: 5.4, orbitSpeed: 0.42 },
          ],
        },
      });
      idx++;
    }
  }

  return list;
})();

export const INITIAL_PATCH: StudioPatch = {
  ...PRESETS[0],
  name: 'Morocco × Bulgaria',
  category: 'Male & Female Duets',
  region: 'morocco',
  choirType: 'ethnic',
  gender: 'mixed',
  description: 'Atlas solo lament from Morocco blended with Rhodope open-throat polyphony from Bulgaria.',
  channels: [
    { ...PRESETS[0].channels[0], voiceId: 'morocco-0', volume: 0.96, pan: -0.22, mute: false, pitchSemitones: 0 },
    { ...PRESETS[0].channels[1], voiceId: 'balkan-1', volume: 0.92, pan: 0.24, mute: false, pitchSemitones: 0 },
    { ...PRESETS[0].channels[2], voiceId: 'georgia-3', volume: 0.42, pan: -0.35, mute: true, pitchSemitones: -12 },
    { ...PRESETS[0].channels[3], voiceId: 'japan-7', volume: 0.34, pan: 0.38, mute: true, pitchSemitones: 12 },
  ],
  master: {
    ...PRESETS[0].master,
    reverbSpace: 'chamber',
    reverbMix: 0.34,
    bpm: 84,
    scaleId: 'hijaz',
    rootNote: 2,
    dualBlend: 0.48,
    morphAmount: 0.34,
    cloudAmount: 0.32,
    humanize: 0.88,
  },
};
