export type RegionId =
  | 'mideast'
  | 'morocco'
  | 'egypt'
  | 'anatolia'
  | 'persia'
  | 'armenia'
  | 'sephardic'
  | 'africa'
  | 'senegal'
  | 'ethiopia'
  | 'nigeria'
  | 'balkan'
  | 'georgia'
  | 'greece'
  | 'slavic'
  | 'celtic'
  | 'nordic'
  | 'andalusia'
  | 'india'
  | 'mongolia'
  | 'tuva'
  | 'tibet'
  | 'japan'
  | 'cambodia'
  | 'indonesia'
  | 'andes'
  | 'amazon'
  | 'mexico'
  | 'polynesia'
  | 'maori';

export type ChoirCategory = 'ethnic' | 'rhythmic' | 'harmonic' | 'symphonic';
export type VoiceGender = 'male' | 'female' | 'mixed';
export type VoiceRegister = 'soprano' | 'alto' | 'tenor' | 'bass';

export type DspModuleId =
  | 'deploser'
  | 'deesser'
  | 'compander'
  | 'eq'
  | 'silk'
  | 'dereverb'
  | 'rider';

export type ReverbSpace =
  | 'raw_studio'
  | 'chamber'
  | 'cathedral'
  | 'canyon'
  | 'cave'
  | 'monastery'
  | 'silk_cloud'
  | 'fjord'
  | 'bamboo'
  | 'vault'
  | 'tape_hall'
  | 'astral'
  | 'whisper_dome'
  | 'velvet_echo'
  | 'horizon';

export type VisualizerShape = 'sphere' | 'torus' | 'rings' | 'lattice' | 'totem';

export type PresetCategory =
  | 'Ethnic Soloists'
  | 'Tribal Rituals'
  | 'Rhythmic Chants'
  | 'Harmonic Pads'
  | 'Symphonic Choirs'
  | 'Male & Female Duets'
  | 'Cinematic Trailers'
  | 'Ambient Clouds'
  | 'Silk Studio Leads'
  | 'Experimental Morphs';

export type ScaleId =
  | 'chromatic'
  | 'major'
  | 'minor'
  | 'dorian'
  | 'phrygian'
  | 'lydian'
  | 'mixolydian'
  | 'hijaz'
  | 'bayati'
  | 'bhairav'
  | 'pelog'
  | 'slendro'
  | 'pentatonic_maj'
  | 'pentatonic_min'
  | 'harmonic_min'
  | 'melodic_min'
  | 'hungarian_min'
  | 'hirajoshi'
  | 'whole_tone'
  | 'phrygian_dom';

export interface FormantTriple {
  f1: number;
  f2: number;
  f3: number;
  q1: number;
  q2: number;
  q3: number;
}

export interface VocalVoice {
  id: string;
  name: string;
  region: RegionId;
  regionLabel: string;
  country: string;
  continent: string;
  language: string;
  culture: string;
  gender: VoiceGender;
  register: VoiceRegister;
  choirType: ChoirCategory;
  articulation: 'legato' | 'chant' | 'drone' | 'whisper' | 'shout' | 'throat' | 'melisma' | 'rhythmic';
  bpmHint: number;
  defaultScale: ScaleId;
  formant: FormantTriple;
  vibratoRate: number;
  vibratoDepth: number;
  breathiness: number;
  overtoneGain: number;
  brightness: number;
  rhythmPattern: number[];
  secondaryFormant: FormantTriple;
  ornamentStyle: 'maqam' | 'tahrir' | 'meend' | 'kulning' | 'kobushi' | 'cant' | 'throat' | 'legato' | 'call';
  samplePhraseHint: string;
  description: string;
  image: string;
}

export interface LoadedSampleMeta {
  voiceId: string;
  source: 'hires-ai' | 'user-upload' | 'studio-phrase';
  sampleRate: number;
  bitDepth: number;
  channels: number;
  durationSec: number;
  peakDb: number;
  label: string;
}

export type PairingMood =
  | 'Sacred'
  | 'Lament'
  | 'Cinema'
  | 'Ritual'
  | 'Ethereal'
  | 'Folk'
  | 'Rhythmic'
  | 'Dawn';

export interface DualNationPairing {
  id: string;
  title: string;
  subtitle: string;
  voiceAId: string;
  voiceBId: string;
  regionA?: RegionId;
  regionB?: RegionId;
  mood?: PairingMood;
  phraseA?: string;
  phraseB?: string;
  blend: number;
  morph: number;
  cloud: number;
  humanize: number;
  reverbSpace: ReverbSpace;
  scaleId: ScaleId;
  rootNote: number;
  bpm: number;
}

export interface SslVocalstripConfig {
  dePloserAmount: number;
  dePloserFreq: number;
  deEsserAmount: number;
  deEsserFreq: number;
  compThreshold: number;
  compRatio: number;
  compAttack: number;
  compRelease: number;
  compDrive: number;
  expanderThreshold: number;
  hpfFreq: number;
  notchFreq: number;
  notchGain: number;
  airGain: number;
  airFreq: number;
}

export interface SilkVocalConfig {
  silkAmount: number;
  lowBand: number;
  midBand: number;
  highBand: number;
  speed: number;
  precision: number;
  dynamics: number;
  deltaListen: boolean;
}

export interface ClarityDeReverbConfig {
  enabled: boolean;
  amount: number;
  presence: number;
  profile: 'singing' | 'speech';
  stereoMode: 'single' | 'double';
}

export interface VocalRiderConfig {
  enabled: boolean;
  targetDb: number;
  rangeMinDb: number;
  rangeMaxDb: number;
  speed: 'slow' | 'fast';
  musicSensitivity: number;
  writeAutomation: boolean;
}

export interface ChannelState {
  id: 0 | 1 | 2 | 3;
  label: string;
  voiceId: string;
  customPhrase?: string | null;
  customSampleName: string | null;
  volume: number;
  pan: number;
  mute: boolean;
  solo: boolean;
  pitchSemitones: number;
  formantShift: number;
  attack: number;
  release: number;
  rhythmicGate: boolean;
  reverbSend: number;
  delaySend: number;
  character: 'silk' | 'natural' | 'dark' | 'edgy';
  moduleOrder: DspModuleId[];
  ssl: SslVocalstripConfig;
  silk: SilkVocalConfig;
  dereverb: ClarityDeReverbConfig;
  rider: VocalRiderConfig;
}

export interface ChoirMultiplierConfig {
  enabled: boolean;
  voices: 4 | 8 | 16 | 32;
  pitchVariation: number;
  timingVariation: number;
  vibratoVariation: number;
  stereoSpread: number;
  micClose: number;
  micTree: number;
  micAmbient: number;
}

export interface TriVoxConfig {
  enabled: boolean;
  voice1Semis: number;
  voice1Level: number;
  voice2Semis: number;
  voice2Level: number;
  voice3Semis: number;
  voice3Level: number;
  unisonDetune: number;
  unisonSpread: number;
  character: number;
  dryWet: number;
}

export interface SelfVoiceEmotionConfig {
  profile: 'neutral' | 'confidence' | 'calm' | 'devotion' | 'triumph' | 'wonder' | 'resolve';
  intensity: number;
  affirmationText: string;
  warmth: number;
  clarity: number;
}

export interface StageSpotlight {
  id: string;
  label: string;
  color: string;
  intensity: number;
  angle: number;
  height: number;
  orbitSpeed: number;
}

export interface VisualizerConfig {
  shape: VisualizerShape;
  reactivity: number;
  reflectionStrength: number;
  shadowSoftness: number;
  rotationSpeed: number;
  spectrumDensity: number;
  spotlights: StageSpotlight[];
}

export interface MasterState {
  volume: number;
  bpm: number;
  rootNote: number;
  scaleId: ScaleId;
  reverbSpace: ReverbSpace;
  reverbMix: number;
  reverbDecay: number;
  delayTime: number;
  delayFeedback: number;
  blendX: number;
  blendY: number;
  dualBlend: number; // 0 = Country A (Ch1), 0.5 = 50/50 equal-power, 1 = Country B (Ch2)
  morphAmount: number;
  cloudAmount: number;
  humanize: number;
  chordMode: boolean;
  sustain: boolean;
  octave: number;
  limiterCeilingDb: number;
}

export interface StudioPatch {
  id: string;
  name: string;
  category: PresetCategory;
  region: RegionId;
  choirType: ChoirCategory;
  gender: VoiceGender;
  description: string;
  channels: [ChannelState, ChannelState, ChannelState, ChannelState];
  choir: ChoirMultiplierConfig;
  trivox: TriVoxConfig;
  selfVoice: SelfVoiceEmotionConfig;
  master: MasterState;
  visualizer: VisualizerConfig;
}

export interface MidiDeviceSummary {
  id: string;
  name: string;
  manufacturer: string;
  state: string;
}

export interface AiPatchResponse {
  name: string;
  description: string;
  category: PresetCategory;
  region: RegionId;
  choirType: ChoirCategory;
  gender: VoiceGender;
  bpm: number;
  rootNote: number;
  scaleId: ScaleId;
  reverbSpace: ReverbSpace;
  reverbMix: number;
  channelVoiceIds: [string, string, string, string];
  channelVolumes: [number, number, number, number];
  channelPans: [number, number, number, number];
  silkAmount: number;
  dereverbAmount: number;
  riderTargetDb: number;
  choirVoices: 4 | 8 | 16 | 32;
  choirSpread: number;
  triVoxSemis: [number, number, number];
  visualizerShape: VisualizerShape;
  spotlightColors: [string, string, string, string];
  mixNotes: string;
}
