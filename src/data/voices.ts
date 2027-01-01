import type {
  ChoirCategory,
  DualNationPairing,
  FormantTriple,
  PairingMood,
  RegionId,
  ReverbSpace,
  ScaleId,
  VocalVoice,
  VoiceGender,
  VoiceRegister,
} from '../types/audio';
import { COUNTRY_PHRASES } from './countryContent';

const IMG_MIDEAST = '/src/assets/images/region_mideast_desert_1798811649689.jpg';
const IMG_AFRICA = '/src/assets/images/region_africa_earth_1798811652512.jpg';
const IMG_EUROPE = '/src/assets/images/region_nordic_balkan_1798811650582.jpg';
const IMG_ASIA = '/src/assets/images/region_asia_monastery_1798811651385.jpg';
const IMG_ANDES = '/src/assets/images/region_andes_mountains_1798818884734.jpg';
const IMG_JAPAN = '/src/assets/images/region_japan_temple_1798818883674.jpg';
const IMG_OCEANIA = '/src/assets/images/region_oceania_lagoon_1798818884966.jpg';

export const REVERB_SPACES: Array<{
  id: ReverbSpace;
  label: string;
  character: string;
  decay: number;
  damping: number;
  shimmer: number;
}> = [
  { id: 'raw_studio', label: 'Raw Studio', character: 'Dry close-mic room', decay: 0.7, damping: 4.0, shimmer: 0.0 },
  { id: 'chamber', label: 'Stone Chamber', character: 'Warm natural reflections', decay: 1.9, damping: 2.8, shimmer: 0.08 },
  { id: 'cathedral', label: 'Grand Cathedral', character: 'Soaring choral tail', decay: 4.8, damping: 1.7, shimmer: 0.16 },
  { id: 'canyon', label: 'Desert Canyon', character: 'Open-air echo slaps', decay: 4.2, damping: 1.5, shimmer: 0.1 },
  { id: 'cave', label: 'Ritual Cave', character: 'Dark earthy bloom', decay: 3.4, damping: 2.5, shimmer: 0.04 },
  { id: 'monastery', label: 'Monastery Hall', character: 'Timber sacred space', decay: 3.1, damping: 2.2, shimmer: 0.12 },
  { id: 'silk_cloud', label: 'Silk Cloud', character: 'Lush ethereal wash', decay: 5.8, damping: 1.6, shimmer: 0.34 },
  { id: 'fjord', label: 'Misty Fjord', character: 'Cold crystalline sweep', decay: 5.2, damping: 1.4, shimmer: 0.28 },
  { id: 'bamboo', label: 'Bamboo Forest', character: 'Soft organic scatter', decay: 2.3, damping: 3.1, shimmer: 0.14 },
  { id: 'vault', label: 'Ancient Vault', character: 'Resonant stone dome', decay: 3.9, damping: 2.0, shimmer: 0.12 },
  { id: 'tape_hall', label: 'Warm Tape Hall', character: 'Soft vintage bloom', decay: 2.6, damping: 2.9, shimmer: 0.08 },
  { id: 'astral', label: 'Astral Bloom', character: 'Cinematic harmonic fog', decay: 6.8, damping: 1.25, shimmer: 0.42 },
  { id: 'whisper_dome', label: 'Whisper Dome', character: 'Intimate curved air', decay: 2.9, damping: 2.4, shimmer: 0.22 },
  { id: 'velvet_echo', label: 'Velvet Echo', character: 'Rhythmic warm repeats', decay: 3.3, damping: 2.3, shimmer: 0.16 },
  { id: 'horizon', label: 'Sacred Horizon', character: 'Wide panoramic drift', decay: 6.2, damping: 1.35, shimmer: 0.32 },
];

export interface RegionMeta {
  id: RegionId;
  label: string;
  country: string;
  continent: string;
  language: string;
  image: string;
  accent: string;
  summary: string;
  defaultScale: ScaleId;
  ornamentStyle: VocalVoice['ornamentStyle'];
  syllableLine: string;
}

export const REGIONS: RegionMeta[] = [
  // Middle East & North Africa
  { id: 'morocco', label: 'Morocco', country: 'Morocco', continent: 'North Africa', language: 'Darija / Amazigh', image: IMG_MIDEAST, accent: '#c98842', summary: 'Gnawa hypnotic trance calls, Atlas Amazigh chants, and warm courtyard acoustics.', defaultScale: 'bayati', ornamentStyle: 'maqam', syllableLine: 'La ilaha, ah-ya-na, ooh-la-li, mmmh' },
  { id: 'mideast', label: 'Levant', country: 'Syria & Lebanon', continent: 'Middle East', language: 'Arabic', image: IMG_MIDEAST, accent: '#d98c3f', summary: 'Levantine maqams, desert melismas, and resonant stone chamber chants.', defaultScale: 'hijaz', ornamentStyle: 'maqam', syllableLine: 'Ya layli, ah-oh-na, ya habibi, aah' },
  { id: 'egypt', label: 'Egypt', country: 'Egypt', continent: 'North Africa', language: 'Arabic', image: IMG_MIDEAST, accent: '#b88240', summary: 'Cairo classical tarab vibrato, Nile work calls, and ecstatic vocal glides.', defaultScale: 'hijaz', ornamentStyle: 'maqam', syllableLine: 'Ya aini, aa-ha-le, ya noor, ohh' },
  { id: 'anatolia', label: 'Turkey', country: 'Turkey', continent: 'Middle East', language: 'Turkish', image: IMG_MIDEAST, accent: '#c97e3f', summary: 'Mystic Sufi zikr pulses, soulful uzun hava laments, and warm timbre.', defaultScale: 'bayati', ornamentStyle: 'maqam', syllableLine: 'Hu, al-lah-hu, ya-re-man, ooh' },
  { id: 'persia', label: 'Iran', country: 'Iran', continent: 'Middle East', language: 'Persian', image: IMG_MIDEAST, accent: '#b87d4b', summary: 'Silk-textured tahrir ornaments, intimate court vocals, and yearning minor lines.', defaultScale: 'phrygian_dom', ornamentStyle: 'tahrir', syllableLine: 'Aa-ha-ye, del-bar, oo-na, mmmh' },
  { id: 'armenia', label: 'Armenia', country: 'Armenia', continent: 'Caucasus', language: 'Armenian', image: IMG_EUROPE, accent: '#946a5a', summary: 'Mournful duduk-inspired legato phrasing and sacred stone-monastery sharakan hymns.', defaultScale: 'harmonic_min', ornamentStyle: 'maqam', syllableLine: 'Ha-ye, ov-na, sa-ro-mi, aah' },
  { id: 'sephardic', label: 'Sephardic', country: 'Mediterranean', continent: 'Middle East', language: 'Ladino', image: IMG_MIDEAST, accent: '#b86d52', summary: 'Ladino Mediterranean laments, intimate acoustic phrasing, and glowing warmth.', defaultScale: 'phrygian', ornamentStyle: 'maqam', syllableLine: 'Mo-re-ni-ca, ay-de-mi, a-mor, ohh' },

  // Sub-Saharan Africa
  { id: 'africa', label: 'Mali & Ghana', country: 'Mali', continent: 'Africa', language: 'Bambara / Twi', image: IMG_AFRICA, accent: '#c96f4a', summary: 'Polyrhythmic call-and-response ensembles, warm chest drones, and earth syllables.', defaultScale: 'pentatonic_min', ornamentStyle: 'call', syllableLine: 'Oh-ye, ma-la-ko, hey-ya-na, ooh' },
  { id: 'senegal', label: 'Senegal', country: 'Senegal', continent: 'Africa', language: 'Wolof / Mandinka', image: IMG_AFRICA, accent: '#be6a45', summary: 'Griot storytelling melodies, soaring desert phrasing, and open chest resonance.', defaultScale: 'mixolydian', ornamentStyle: 'call', syllableLine: 'Yo-le, ba-ya-ma, ah-ye-oh, na-na' },
  { id: 'ethiopia', label: 'Ethiopia', country: 'Ethiopia', continent: 'Africa', language: 'Amharic', image: IMG_AFRICA, accent: '#b87e42', summary: 'Haunting tizita pentatonic nostalgia, deep church chants, and luminous vibrato.', defaultScale: 'pentatonic_maj', ornamentStyle: 'meend', syllableLine: 'Ti-zi-ta, aa-ho-ye, me-na-le, mmmh' },
  { id: 'nigeria', label: 'Nigeria', country: 'Nigeria', continent: 'Africa', language: 'Yoruba / Igbo', image: IMG_AFRICA, accent: '#c4623e', summary: 'Vibrant rhythmic chest calls, layered ancestral harmonies, and joyful breaths.', defaultScale: 'pentatonic_min', ornamentStyle: 'call', syllableLine: 'E-le-ya, ko-ko-re, o-lu-wa, aah' },

  // Europe & Caucasus
  { id: 'balkan', label: 'Bulgaria', country: 'Bulgaria', continent: 'Europe', language: 'Bulgarian', image: IMG_EUROPE, accent: '#5a8ea8', summary: 'Open-throat Rhodope polyphony, close harmonic seconds, and highland vibrato.', defaultScale: 'hungarian_min', ornamentStyle: 'call', syllableLine: 'Le-le, ya-no, mo-ri-e, aah' },
  { id: 'georgia', label: 'Georgia', country: 'Georgia', continent: 'Caucasus', language: 'Georgian', image: IMG_EUROPE, accent: '#6b7e91', summary: 'Ancient three-part table polyphony, glowing chest drones, and mountain resonance.', defaultScale: 'dorian', ornamentStyle: 'legato', syllableLine: 'Che-mo, su-li-ko, o-ro-ve, ooh' },
  { id: 'greece', label: 'Greece', country: 'Greece', continent: 'Europe', language: 'Greek', image: IMG_EUROPE, accent: '#5c8a9e', summary: 'Epirus moirologi laments, Aegean sunlit legato, and intimate sea-cliff reverb.', defaultScale: 'phrygian', ornamentStyle: 'maqam', syllableLine: 'A-mo-ni, ka-le-mu, oh-ye, aah' },
  { id: 'slavic', label: 'Ukraine & Slavic', country: 'Ukraine', continent: 'Europe', language: 'Ukrainian', image: IMG_EUROPE, accent: '#6d8299', summary: 'Deep oktavist basses, radiant cathedral sopranos, and Carpathian folk chants.', defaultScale: 'harmonic_min', ornamentStyle: 'legato', syllableLine: 'Oy-u, ga-yu, ve-sni-a, ohh' },
  { id: 'celtic', label: 'Ireland', country: 'Ireland', continent: 'Europe', language: 'Irish Gaelic', image: IMG_EUROPE, accent: '#4d9b8f', summary: 'Unaccompanied sean-nós storytelling, haunting cliff whispers, and lilac air.', defaultScale: 'dorian', ornamentStyle: 'legato', syllableLine: 'Mo-ro, an-na-ve, oo-la-ri, mmmh' },
  { id: 'nordic', label: 'Norway', country: 'Norway', continent: 'Europe', language: 'Norwegian', image: IMG_EUROPE, accent: '#3ea69a', summary: 'Ancient kulning forest calls, fjord-swept whispers, and crystalline air harmonics.', defaultScale: 'dorian', ornamentStyle: 'kulning', syllableLine: 'Ho-i, lo-la-li, so-la-ve, aah' },
  { id: 'andalusia', label: 'Spain', country: 'Spain', continent: 'Europe', language: 'Spanish', image: IMG_MIDEAST, accent: '#c95c3f', summary: 'Passionate flamenco cante jondo chest cries, breathy falls, and warm wood air.', defaultScale: 'phrygian_dom', ornamentStyle: 'cant', syllableLine: 'Ay-ye-le, oh-so-le, a-la-ma, ayy' },

  // Asia
  { id: 'india', label: 'India', country: 'India', continent: 'Asia', language: 'Sanskrit / Hindi', image: IMG_ASIA, accent: '#c48f3d', summary: 'Classical alap glides, sargam articulations, and resonant stone temple air.', defaultScale: 'bhairav', ornamentStyle: 'meend', syllableLine: 'Sa-ri-ga, aa-na, re-ma-ga, om' },
  { id: 'mongolia', label: 'Mongolia', country: 'Mongolia', continent: 'Asia', language: 'Mongolian', image: IMG_ASIA, accent: '#8c7a5c', summary: 'Expansive khöömii steppe overtones, soaring wind whispers, and deep roots.', defaultScale: 'pentatonic_maj', ornamentStyle: 'throat', syllableLine: 'Ho-oo-me, ta-la-ri, mmmh, ooh' },
  { id: 'tuva', label: 'Tuva', country: 'Tuva', continent: 'Asia', language: 'Tuvan', image: IMG_ASIA, accent: '#8f7d64', summary: 'Sub-harmonic kargyraa drones and laser-focused sygyt overtone whistling.', defaultScale: 'pentatonic_maj', ornamentStyle: 'throat', syllableLine: 'Oo-mm, kh-oo-r, ha-ra-oo, mmmh' },
  { id: 'tibet', label: 'Tibet', country: 'Tibet', continent: 'Asia', language: 'Tibetan', image: IMG_ASIA, accent: '#9e6b4f', summary: 'Deep Gyuto multiphonic monastery chants, bronze bowl overtones, and still breath.', defaultScale: 'pentatonic_min', ornamentStyle: 'throat', syllableLine: 'Om-ma-ni, pad-me, hu-uum, ooh' },
  { id: 'japan', label: 'Japan', country: 'Japan', continent: 'Asia', language: 'Japanese', image: IMG_JAPAN, accent: '#7a8a8e', summary: 'Minyo mountain folk calls, delicate kobushi micro-vibrato, and zen pauses.', defaultScale: 'hirajoshi', ornamentStyle: 'kobushi', syllableLine: 'So-re, ha-a-yo, ko-ko-ro, aah' },
  { id: 'cambodia', label: 'Cambodia', country: 'Cambodia', continent: 'Asia', language: 'Khmer', image: IMG_ASIA, accent: '#b8844c', summary: 'Khmer temple legato, silk ornamentation, and delicate floating cadences.', defaultScale: 'pelog', ornamentStyle: 'meend', syllableLine: 'So-ma, ne-a-ri, ah-la-oo, mmmh' },
  { id: 'indonesia', label: 'Indonesia', country: 'Indonesia', continent: 'Asia', language: 'Javanese', image: IMG_JAPAN, accent: '#b07b42', summary: 'Velvet sindhen Javanese lines, gamelan-tuned pelog glides, and warm night air.', defaultScale: 'pelog', ornamentStyle: 'meend', syllableLine: 'Le-lo, se-kar, ma-ni-se, ooh' },

  // Americas
  { id: 'andes', label: 'Peru', country: 'Peru', continent: 'Americas', language: 'Quechua', image: IMG_ANDES, accent: '#a86b52', summary: 'High-altitude breathy invocations, dual-octave calls, and stone terrace echoes.', defaultScale: 'pentatonic_min', ornamentStyle: 'legato', syllableLine: 'A-pu, pa-cha-ma-ma, way-ra, aah' },
  { id: 'amazon', label: 'Brazil', country: 'Brazil', continent: 'Americas', language: 'Indigenous / Portuguese', image: IMG_ANDES, accent: '#6f915b', summary: 'Ceremonial icaro breath chants, nocturnal ritual pulses, and earthy swells.', defaultScale: 'slendro', ornamentStyle: 'call', syllableLine: 'He-ya, na-na-i, o-ma-ya, mmmh' },
  { id: 'mexico', label: 'Mexico', country: 'Mexico', continent: 'Americas', language: 'Nahuatl / Spanish', image: IMG_ANDES, accent: '#ba6c48', summary: 'Oaxaca high-mountain lamentations, dawn invocations, and glowing chest warmth.', defaultScale: 'dorian', ornamentStyle: 'cant', syllableLine: 'A-ma-ne, yo-lo-tl, oh-so-le, aah' },

  // Oceania
  { id: 'polynesia', label: 'Hawaii & Samoa', country: 'Samoa', continent: 'Oceania', language: 'Samoan / Hawaiian', image: IMG_OCEANIA, accent: '#4d8c78', summary: 'Warm island harmonies, resonant haka chest pulses, and oceanic choral air.', defaultScale: 'major', ornamentStyle: 'call', syllableLine: 'Ka-ma, mo-a-na, ha-e-ra, ohh' },
  { id: 'maori', label: 'New Zealand', country: 'New Zealand', continent: 'Oceania', language: 'Te Reo Māori', image: IMG_OCEANIA, accent: '#42857d', summary: 'Deep waiata group resonance, warm breath vibrato, and ancestral harmony.', defaultScale: 'pentatonic_maj', ornamentStyle: 'legato', syllableLine: 'A-ro-ha, ta-nga-ta, mo-a-na, aah' },
];

export const REGION_MAP: Record<RegionId, RegionMeta> = Object.fromEntries(
  REGIONS.map((r) => [r.id, r]),
) as Record<RegionId, RegionMeta>;

// Softer, warmer, rounder human vocal tract formants (less metallic, more breathy & woody)
const FORMANT_BANK: Record<string, FormantTriple> = {
  ah: { f1: 690, f2: 1140, f3: 2480, q1: 3.9, q2: 4.6, q3: 5.8 },
  oh: { f1: 450, f2: 830, f3: 2360, q1: 4.3, q2: 5.2, q3: 6.2 },
  oo: { f1: 300, f2: 710, f3: 2220, q1: 4.8, q2: 5.6, q3: 6.6 },
  ee: { f1: 275, f2: 2040, f3: 2880, q1: 4.2, q2: 5.2, q3: 6.0 },
  eh: { f1: 520, f2: 1710, f3: 2560, q1: 3.8, q2: 4.6, q3: 5.4 },
  throat: { f1: 220, f2: 1320, f3: 2540, q1: 6.4, q2: 9.2, q3: 10.2 },
  open: { f1: 770, f2: 1410, f3: 2660, q1: 3.4, q2: 4.2, q3: 5.0 },
  hum: { f1: 255, f2: 980, f3: 2120, q1: 5.4, q2: 4.1, q3: 4.8 },
  air: { f1: 580, f2: 1580, f3: 3080, q1: 3.2, q2: 3.8, q3: 4.5 },
  nasal: { f1: 420, f2: 1860, f3: 2800, q1: 5.0, q2: 6.4, q3: 7.0 },
};

interface PerformanceTemplate {
  suffix: string;
  articulation: VocalVoice['articulation'];
  formantKey: keyof typeof FORMANT_BANK;
  secondaryKey: keyof typeof FORMANT_BANK;
  gender: VoiceGender;
  register: VoiceRegister;
  choirType: ChoirCategory;
  bpmHint: number;
  vibratoRate: number;
  vibratoDepth: number;
  breathiness: number;
  overtoneGain: number;
  brightness: number;
  rhythmPattern: number[];
}

const P_LEGATO: number[] = [1, 1, 1, 1, 1, 1, 1, 1];
const P_LAMENT: number[] = [1, 0.9, 1, 0.72, 0.9, 1, 0.8, 0.65];
const P_PULSE: number[] = [1, 0.18, 0.72, 0.9, 0.12, 1, 0.45, 0.82];
const P_CHANT: number[] = [1, 0.65, 0.14, 1, 0.82, 0.16, 0.9, 0.52];
const P_CALL: number[] = [1, 0.18, 0.12, 0.88, 0.15, 1, 0.12, 0.68];
const P_SWELL: number[] = [0.6, 0.82, 1, 0.92, 0.74, 0.95, 0.8, 0.55];
const P_STACC: number[] = [1, 0.1, 0.95, 0.1, 0.85, 0.1, 1, 0.12];
const P_HOCKET: number[] = [1, 0.14, 0.88, 0.2, 0.92, 0.15, 0.78, 0.22];

// 50 distinct authentic vocal performances per country (30 × 50 = 1,500 voices)
const ARTICULATION_POOL: PerformanceTemplate[] = [
  { suffix: 'Solo Legato', articulation: 'legato', formantKey: 'ah', secondaryKey: 'oh', gender: 'female', register: 'soprano', choirType: 'ethnic', bpmHint: 86, vibratoRate: 4.9, vibratoDepth: 14, breathiness: 0.42, overtoneGain: 0.12, brightness: 0.62, rhythmPattern: P_LEGATO },
  { suffix: 'Alto Lament', articulation: 'melisma', formantKey: 'eh', secondaryKey: 'ah', gender: 'female', register: 'alto', choirType: 'harmonic', bpmHint: 78, vibratoRate: 5.2, vibratoDepth: 18, breathiness: 0.44, overtoneGain: 0.14, brightness: 0.52, rhythmPattern: P_LAMENT },
  { suffix: 'Tenor Invocation', articulation: 'legato', formantKey: 'oh', secondaryKey: 'ah', gender: 'male', register: 'tenor', choirType: 'ethnic', bpmHint: 90, vibratoRate: 4.5, vibratoDepth: 15, breathiness: 0.34, overtoneGain: 0.18, brightness: 0.46, rhythmPattern: [1, 1, 0.85, 1, 1, 0.9, 1, 0.75] },
  { suffix: 'Bass Drone', articulation: 'drone', formantKey: 'oo', secondaryKey: 'hum', gender: 'male', register: 'bass', choirType: 'harmonic', bpmHint: 68, vibratoRate: 2.9, vibratoDepth: 6, breathiness: 0.28, overtoneGain: 0.26, brightness: 0.32, rhythmPattern: P_LEGATO },
  { suffix: 'Rhythmic Pulse', articulation: 'rhythmic', formantKey: 'open', secondaryKey: 'eh', gender: 'mixed', register: 'tenor', choirType: 'rhythmic', bpmHint: 112, vibratoRate: 4.0, vibratoDepth: 8, breathiness: 0.36, overtoneGain: 0.18, brightness: 0.58, rhythmPattern: P_PULSE },
  { suffix: 'Ritual Chant', articulation: 'chant', formantKey: 'nasal', secondaryKey: 'oh', gender: 'mixed', register: 'alto', choirType: 'rhythmic', bpmHint: 104, vibratoRate: 4.2, vibratoDepth: 10, breathiness: 0.35, overtoneGain: 0.22, brightness: 0.54, rhythmPattern: P_CHANT },
  { suffix: 'Overtone Throat', articulation: 'throat', formantKey: 'throat', secondaryKey: 'oo', gender: 'male', register: 'bass', choirType: 'ethnic', bpmHint: 72, vibratoRate: 2.4, vibratoDepth: 5, breathiness: 0.26, overtoneGain: 0.64, brightness: 0.52, rhythmPattern: P_LEGATO },
  { suffix: 'Sacred Whisper', articulation: 'whisper', formantKey: 'air', secondaryKey: 'oo', gender: 'female', register: 'soprano', choirType: 'harmonic', bpmHint: 76, vibratoRate: 3.4, vibratoDepth: 8, breathiness: 0.86, overtoneGain: 0.06, brightness: 0.76, rhythmPattern: P_SWELL },
  { suffix: 'Highland Call', articulation: 'shout', formantKey: 'open', secondaryKey: 'ah', gender: 'male', register: 'tenor', choirType: 'symphonic', bpmHint: 118, vibratoRate: 5.5, vibratoDepth: 13, breathiness: 0.40, overtoneGain: 0.26, brightness: 0.72, rhythmPattern: P_CALL },
  { suffix: 'Warm Ensemble', articulation: 'legato', formantKey: 'hum', secondaryKey: 'ah', gender: 'mixed', register: 'alto', choirType: 'symphonic', bpmHint: 82, vibratoRate: 4.6, vibratoDepth: 12, breathiness: 0.36, overtoneGain: 0.14, brightness: 0.48, rhythmPattern: P_LEGATO },
  { suffix: 'Soprano Glissando', articulation: 'melisma', formantKey: 'ee', secondaryKey: 'ah', gender: 'female', register: 'soprano', choirType: 'ethnic', bpmHint: 80, vibratoRate: 5.4, vibratoDepth: 20, breathiness: 0.46, overtoneGain: 0.10, brightness: 0.74, rhythmPattern: P_LAMENT },
  { suffix: 'Mezzo Melisma', articulation: 'melisma', formantKey: 'ah', secondaryKey: 'eh', gender: 'female', register: 'alto', choirType: 'ethnic', bpmHint: 84, vibratoRate: 5.0, vibratoDepth: 19, breathiness: 0.40, overtoneGain: 0.14, brightness: 0.58, rhythmPattern: P_SWELL },
  { suffix: 'Baritone Resonance', articulation: 'legato', formantKey: 'oh', secondaryKey: 'hum', gender: 'male', register: 'bass', choirType: 'symphonic', bpmHint: 78, vibratoRate: 4.1, vibratoDepth: 11, breathiness: 0.30, overtoneGain: 0.20, brightness: 0.42, rhythmPattern: P_LEGATO },
  { suffix: 'Countertenor Air', articulation: 'whisper', formantKey: 'air', secondaryKey: 'ee', gender: 'male', register: 'alto', choirType: 'harmonic', bpmHint: 74, vibratoRate: 4.7, vibratoDepth: 10, breathiness: 0.72, overtoneGain: 0.08, brightness: 0.70, rhythmPattern: P_SWELL },
  { suffix: 'Duet Call', articulation: 'shout', formantKey: 'open', secondaryKey: 'oh', gender: 'mixed', register: 'soprano', choirType: 'ethnic', bpmHint: 108, vibratoRate: 4.9, vibratoDepth: 14, breathiness: 0.38, overtoneGain: 0.20, brightness: 0.66, rhythmPattern: P_CALL },
  { suffix: 'Unison Hum', articulation: 'drone', formantKey: 'hum', secondaryKey: 'oo', gender: 'mixed', register: 'alto', choirType: 'harmonic', bpmHint: 66, vibratoRate: 3.1, vibratoDepth: 7, breathiness: 0.42, overtoneGain: 0.16, brightness: 0.34, rhythmPattern: P_LEGATO },
  { suffix: 'Dawn Prayer', articulation: 'legato', formantKey: 'oh', secondaryKey: 'air', gender: 'female', register: 'soprano', choirType: 'harmonic', bpmHint: 70, vibratoRate: 4.4, vibratoDepth: 12, breathiness: 0.58, overtoneGain: 0.10, brightness: 0.60, rhythmPattern: P_SWELL },
  { suffix: 'Dusk Elegy', articulation: 'melisma', formantKey: 'oo', secondaryKey: 'eh', gender: 'female', register: 'alto', choirType: 'ethnic', bpmHint: 72, vibratoRate: 4.8, vibratoDepth: 16, breathiness: 0.48, overtoneGain: 0.12, brightness: 0.44, rhythmPattern: P_LAMENT },
  { suffix: 'Harvest Ostinato', articulation: 'rhythmic', formantKey: 'ah', secondaryKey: 'open', gender: 'female', register: 'alto', choirType: 'rhythmic', bpmHint: 116, vibratoRate: 4.3, vibratoDepth: 9, breathiness: 0.34, overtoneGain: 0.16, brightness: 0.62, rhythmPattern: P_PULSE },
  { suffix: 'Spinning Chant', articulation: 'chant', formantKey: 'eh', secondaryKey: 'nasal', gender: 'male', register: 'tenor', choirType: 'rhythmic', bpmHint: 122, vibratoRate: 3.8, vibratoDepth: 8, breathiness: 0.32, overtoneGain: 0.24, brightness: 0.56, rhythmPattern: P_HOCKET },
  { suffix: 'Cradle Lullaby', articulation: 'whisper', formantKey: 'hum', secondaryKey: 'oh', gender: 'female', register: 'soprano', choirType: 'ethnic', bpmHint: 68, vibratoRate: 4.2, vibratoDepth: 9, breathiness: 0.68, overtoneGain: 0.06, brightness: 0.50, rhythmPattern: P_SWELL },
  { suffix: 'Temple Antiphon', articulation: 'chant', formantKey: 'oh', secondaryKey: 'throat', gender: 'male', register: 'bass', choirType: 'symphonic', bpmHint: 76, vibratoRate: 3.2, vibratoDepth: 8, breathiness: 0.30, overtoneGain: 0.34, brightness: 0.40, rhythmPattern: P_CHANT },
  { suffix: 'Desert Cry', articulation: 'shout', formantKey: 'open', secondaryKey: 'eh', gender: 'female', register: 'soprano', choirType: 'ethnic', bpmHint: 92, vibratoRate: 5.8, vibratoDepth: 22, breathiness: 0.44, overtoneGain: 0.22, brightness: 0.78, rhythmPattern: P_CALL },
  { suffix: 'Sea Glide', articulation: 'legato', formantKey: 'oo', secondaryKey: 'ah', gender: 'male', register: 'tenor', choirType: 'ethnic', bpmHint: 84, vibratoRate: 4.6, vibratoDepth: 13, breathiness: 0.42, overtoneGain: 0.14, brightness: 0.52, rhythmPattern: P_SWELL },
  { suffix: 'Mountain Call', articulation: 'shout', formantKey: 'ee', secondaryKey: 'open', gender: 'female', register: 'soprano', choirType: 'ethnic', bpmHint: 98, vibratoRate: 5.6, vibratoDepth: 17, breathiness: 0.36, overtoneGain: 0.28, brightness: 0.84, rhythmPattern: P_CALL },
  { suffix: 'Breath Percussive', articulation: 'rhythmic', formantKey: 'air', secondaryKey: 'hum', gender: 'mixed', register: 'alto', choirType: 'rhythmic', bpmHint: 120, vibratoRate: 2.2, vibratoDepth: 4, breathiness: 0.90, overtoneGain: 0.08, brightness: 0.68, rhythmPattern: P_STACC },
  { suffix: 'Staccato Syllables', articulation: 'rhythmic', formantKey: 'eh', secondaryKey: 'open', gender: 'female', register: 'soprano', choirType: 'rhythmic', bpmHint: 124, vibratoRate: 3.5, vibratoDepth: 6, breathiness: 0.34, overtoneGain: 0.18, brightness: 0.66, rhythmPattern: P_STACC },
  { suffix: 'Falsetto Float', articulation: 'whisper', formantKey: 'oo', secondaryKey: 'air', gender: 'male', register: 'soprano', choirType: 'harmonic', bpmHint: 74, vibratoRate: 4.9, vibratoDepth: 14, breathiness: 0.74, overtoneGain: 0.08, brightness: 0.72, rhythmPattern: P_SWELL },
  { suffix: 'Chest Projection', articulation: 'shout', formantKey: 'ah', secondaryKey: 'open', gender: 'female', register: 'alto', choirType: 'symphonic', bpmHint: 102, vibratoRate: 5.3, vibratoDepth: 15, breathiness: 0.28, overtoneGain: 0.24, brightness: 0.68, rhythmPattern: P_LEGATO },
  { suffix: 'Sub-Bass Pedal', articulation: 'drone', formantKey: 'throat', secondaryKey: 'hum', gender: 'male', register: 'bass', choirType: 'symphonic', bpmHint: 60, vibratoRate: 2.1, vibratoDepth: 4, breathiness: 0.22, overtoneGain: 0.42, brightness: 0.26, rhythmPattern: P_LEGATO },
  { suffix: 'Microtonal Bend', articulation: 'melisma', formantKey: 'nasal', secondaryKey: 'ah', gender: 'female', register: 'alto', choirType: 'ethnic', bpmHint: 82, vibratoRate: 5.5, vibratoDepth: 23, breathiness: 0.38, overtoneGain: 0.20, brightness: 0.60, rhythmPattern: P_LAMENT },
  { suffix: 'Ornamented Grace', articulation: 'melisma', formantKey: 'ee', secondaryKey: 'oh', gender: 'male', register: 'tenor', choirType: 'ethnic', bpmHint: 88, vibratoRate: 5.1, vibratoDepth: 18, breathiness: 0.34, overtoneGain: 0.16, brightness: 0.64, rhythmPattern: P_LAMENT },
  { suffix: 'Open Fifth Drone', articulation: 'drone', formantKey: 'oh', secondaryKey: 'throat', gender: 'mixed', register: 'bass', choirType: 'harmonic', bpmHint: 70, vibratoRate: 2.7, vibratoDepth: 5, breathiness: 0.30, overtoneGain: 0.36, brightness: 0.38, rhythmPattern: P_LEGATO },
  { suffix: 'Close Second Harmony', articulation: 'legato', formantKey: 'open', secondaryKey: 'nasal', gender: 'female', register: 'alto', choirType: 'symphonic', bpmHint: 86, vibratoRate: 4.8, vibratoDepth: 11, breathiness: 0.30, overtoneGain: 0.26, brightness: 0.70, rhythmPattern: P_LEGATO },
  { suffix: 'Call & Response', articulation: 'chant', formantKey: 'ah', secondaryKey: 'open', gender: 'mixed', register: 'tenor', choirType: 'rhythmic', bpmHint: 110, vibratoRate: 4.2, vibratoDepth: 10, breathiness: 0.38, overtoneGain: 0.18, brightness: 0.58, rhythmPattern: P_CALL },
  { suffix: 'Processional March', articulation: 'chant', formantKey: 'oh', secondaryKey: 'hum', gender: 'male', register: 'bass', choirType: 'symphonic', bpmHint: 96, vibratoRate: 3.4, vibratoDepth: 8, breathiness: 0.28, overtoneGain: 0.22, brightness: 0.44, rhythmPattern: P_CHANT },
  { suffix: 'Meditative Sigh', articulation: 'whisper', formantKey: 'ah', secondaryKey: 'air', gender: 'female', register: 'alto', choirType: 'harmonic', bpmHint: 64, vibratoRate: 3.1, vibratoDepth: 7, breathiness: 0.84, overtoneGain: 0.06, brightness: 0.56, rhythmPattern: P_SWELL },
  { suffix: 'Deep Chest Hum', articulation: 'drone', formantKey: 'hum', secondaryKey: 'throat', gender: 'male', register: 'bass', choirType: 'ethnic', bpmHint: 66, vibratoRate: 2.6, vibratoDepth: 6, breathiness: 0.24, overtoneGain: 0.38, brightness: 0.30, rhythmPattern: P_LEGATO },
  { suffix: 'Sibilant Air Bed', articulation: 'whisper', formantKey: 'air', secondaryKey: 'ee', gender: 'mixed', register: 'soprano', choirType: 'harmonic', bpmHint: 70, vibratoRate: 2.8, vibratoDepth: 6, breathiness: 0.92, overtoneGain: 0.04, brightness: 0.82, rhythmPattern: P_SWELL },
  { suffix: 'Hocket Interlock', articulation: 'rhythmic', formantKey: 'oh', secondaryKey: 'eh', gender: 'mixed', register: 'tenor', choirType: 'rhythmic', bpmHint: 118, vibratoRate: 3.7, vibratoDepth: 7, breathiness: 0.34, overtoneGain: 0.20, brightness: 0.60, rhythmPattern: P_HOCKET },
  { suffix: 'Portamento Arch', articulation: 'legato', formantKey: 'oh', secondaryKey: 'ee', gender: 'female', register: 'soprano', choirType: 'symphonic', bpmHint: 78, vibratoRate: 5.0, vibratoDepth: 16, breathiness: 0.40, overtoneGain: 0.14, brightness: 0.66, rhythmPattern: P_SWELL },
  { suffix: 'Vibrato Bloom', articulation: 'legato', formantKey: 'ah', secondaryKey: 'oo', gender: 'male', register: 'tenor', choirType: 'symphonic', bpmHint: 84, vibratoRate: 5.4, vibratoDepth: 20, breathiness: 0.36, overtoneGain: 0.16, brightness: 0.54, rhythmPattern: P_SWELL },
  { suffix: 'Straight Tone Pure', articulation: 'legato', formantKey: 'ee', secondaryKey: 'oo', gender: 'female', register: 'soprano', choirType: 'harmonic', bpmHint: 80, vibratoRate: 1.6, vibratoDepth: 3, breathiness: 0.32, overtoneGain: 0.12, brightness: 0.72, rhythmPattern: P_LEGATO },
  { suffix: 'Nasal Reed Resonance', articulation: 'melisma', formantKey: 'nasal', secondaryKey: 'eh', gender: 'male', register: 'tenor', choirType: 'ethnic', bpmHint: 92, vibratoRate: 4.8, vibratoDepth: 14, breathiness: 0.28, overtoneGain: 0.32, brightness: 0.68, rhythmPattern: P_LAMENT },
  { suffix: 'Hollow Cave Hum', articulation: 'drone', formantKey: 'oo', secondaryKey: 'throat', gender: 'mixed', register: 'bass', choirType: 'harmonic', bpmHint: 62, vibratoRate: 2.3, vibratoDepth: 5, breathiness: 0.44, overtoneGain: 0.30, brightness: 0.28, rhythmPattern: P_LEGATO },
  { suffix: 'Bright Folk Lead', articulation: 'legato', formantKey: 'open', secondaryKey: 'ee', gender: 'female', register: 'soprano', choirType: 'ethnic', bpmHint: 96, vibratoRate: 4.7, vibratoDepth: 13, breathiness: 0.34, overtoneGain: 0.18, brightness: 0.74, rhythmPattern: P_LAMENT },
  { suffix: 'Intimate Close Mic', articulation: 'whisper', formantKey: 'eh', secondaryKey: 'hum', gender: 'male', register: 'tenor', choirType: 'ethnic', bpmHint: 76, vibratoRate: 3.9, vibratoDepth: 9, breathiness: 0.70, overtoneGain: 0.10, brightness: 0.52, rhythmPattern: P_SWELL },
  { suffix: 'Wide Hall Chorus', articulation: 'legato', formantKey: 'ah', secondaryKey: 'oh', gender: 'mixed', register: 'soprano', choirType: 'symphonic', bpmHint: 82, vibratoRate: 4.5, vibratoDepth: 12, breathiness: 0.38, overtoneGain: 0.16, brightness: 0.58, rhythmPattern: P_LEGATO },
  { suffix: 'Shamanic Pulse', articulation: 'throat', formantKey: 'throat', secondaryKey: 'nasal', gender: 'male', register: 'bass', choirType: 'rhythmic', bpmHint: 106, vibratoRate: 2.9, vibratoDepth: 7, breathiness: 0.38, overtoneGain: 0.56, brightness: 0.48, rhythmPattern: P_CHANT },
  { suffix: 'Ecstatic Cadenza', articulation: 'melisma', formantKey: 'open', secondaryKey: 'ah', gender: 'female', register: 'soprano', choirType: 'symphonic', bpmHint: 94, vibratoRate: 5.7, vibratoDepth: 22, breathiness: 0.42, overtoneGain: 0.20, brightness: 0.76, rhythmPattern: P_LAMENT },
];

const REGION_VOICE_PREFIXES: Record<RegionId, string[]> = {
  morocco: ['Atlas', 'Gnawa', 'Marrakesh', 'Fez', 'Berber', 'Rif', 'Essaouira', 'Sahara', 'Oud', 'Zellige'],
  mideast: ['Al-Noor', 'Petra', 'Damascus', 'Bedouin', 'Sinai', 'Sands', 'Qanun', 'Palmyra', 'Levant', 'Cedar'],
  egypt: ['Cairo', 'Nile', 'Luxor', 'Tarab', 'Fayoum', 'Aswan', 'Siwa', 'Alexandria', 'Delta', 'Dusk'],
  anatolia: ['Konya', 'Zikr', 'Cappadocia', 'Uzun Hava', 'Dervish', 'Bosphorus', 'Saz', 'Anatolian', 'Mevlana', 'Ephesus'],
  persia: ['Isfahan', 'Shiraz', 'Tahrir', 'Zar', 'Ney', 'Saffron', 'Dastgah', 'Tabriz', 'Cypress', 'Qajar'],
  armenia: ['Ararat', 'Yerevan', 'Sharakan', 'Duduk', 'Garni', 'Sevan', 'Dilijan', 'Lori', 'Saghmos', 'Apricot'],
  sephardic: ['Ladino', 'Cordoba', 'Toledo', 'Romansa', 'Sefarad', 'Salonica', 'Olive', 'Harbor', 'Lumen', 'Canto'],
  africa: ['Sahel', 'Kora', 'Bambara', 'Mande', 'Akan', 'Kalahari', 'Savannah', 'Ashanti', 'Timbuktu', 'Bamako'],
  senegal: ['Griot', 'Dakar', 'Wolof', 'Casamance', 'Baobab', 'Teranga', 'Sabar', 'Sine', 'Saloum', 'Goree'],
  ethiopia: ['Tizita', 'Addis', 'Lalibela', 'Gondar', 'Simien', 'Axum', 'Abay', 'Tezeta', 'Bati', 'Dawn'],
  nigeria: ['Yoruba', 'Igbo', 'Lagos', 'Osun', 'Benin', 'Ifa', 'Ogun', 'Zaria', 'Dundun', 'Awka'],
  balkan: ['Rhodope', 'Sofia', 'Balkan', 'Thrace', 'Danube', 'Kukeri', 'Pirin', 'Gajda', 'Vardar', 'Mora'],
  georgia: ['Tbilisi', 'Svaneti', 'Kakheti', 'Chakrulo', 'Suliko', 'Kazbegi', 'Mtskheta', 'Imereti', 'Ushguli', 'Batumi'],
  greece: ['Epirus', 'Moirologi', 'Aegean', 'Crete', 'Thessaly', 'Delphi', 'Santorini', 'Lyra', 'Thrace', 'Naxos'],
  slavic: ['Carpathian', 'Kiev', 'Lviv', 'Steppe', 'Dnipro', 'Vesna', 'Borealis', 'Birch', 'Vesper', 'Polissya'],
  celtic: ['Tara', 'Hebrides', 'Eire', 'Sean-nós', 'Cliffs', 'Gaelic', 'Donegal', 'Avalon', 'Orkney', 'Clare'],
  nordic: ['Fjord', 'Kulning', 'Bergen', 'Tundra', 'Huldra', 'Valhalla', 'Svalbard', 'Lofoten', 'Nord', 'Mist'],
  andalusia: ['Cante', 'Sevilla', 'Granada', 'Duende', 'Sierra', 'Solea', 'Alhambra', 'Jerez', 'Cala', 'Viento'],
  india: ['Varanasi', 'Raga', 'Sargam', 'Jaipur', 'Kailash', 'Tansen', 'Ganga', 'Carnatic', 'Bhakti', 'Tanpura'],
  mongolia: ['Khöömii', 'Ulaan', 'Gobi', 'Steppe', 'Orkhon', 'Bayar', 'Morin', 'Altai', 'Hovd', 'Cloud'],
  tuva: ['Kargyraa', 'Sygyt', 'Altai', 'Yurt', 'Kyzyl', 'Tengri', 'Borang', 'Ubsunur', 'Ezen', 'Stone'],
  tibet: ['Gyuto', 'Lhasa', 'Potala', 'Kailash', 'Mantra', 'Tashi', 'Dharma', 'Lotus', 'Mustang', 'Bell'],
  japan: ['Minyo', 'Kyoto', 'Kobushi', 'Hakone', 'Yama', 'Sora', 'Nara', 'Koto', 'Bamboo', 'Aoi'],
  cambodia: ['Angkor', 'Khmer', 'Mekong', 'Apsara', 'Pinpeat', 'Tonle', 'Battambang', 'Lotus', 'Bayon', 'Kampot'],
  indonesia: ['Sindhen', 'Java', 'Pelog', 'Bali', 'Ubud', 'Borobudur', 'Gamelan', 'Yogya', 'Merapi', 'Laras'],
  andes: ['Cuzco', 'Altiplano', 'Inti', 'Machu', 'Condor', 'Pachamama', 'Quechua', 'Titicaca', 'Cordillera', 'Aymara'],
  amazon: ['Icaro', 'Canopy', 'Orinoco', 'Xingu', 'Nocturne', 'Tapajos', 'Solstice', 'Yanomami', 'Mist', 'Veridian'],
  mexico: ['Oaxaca', 'Sierra', 'Zapotec', 'Mixtec', 'Yolox', 'Monte', 'Cenote', 'Sola', 'Alba', 'Copal'],
  polynesia: ['Moana', 'Samoa', 'Haka', 'Tonga', 'Lagoon', 'Aroha', 'Marquesas', 'Vaka', 'Fijian', 'Mana'],
  maori: ['Waiata', 'Aotearoa', 'Karanga', 'Rotorua', 'Tui', 'Aroha', 'Kauri', 'Waitomo', 'Pounamu', 'Mist'],
};

// Build 1,500 authentic human vocal voices across 30 global nations (50 performances per country)
export const VOICES: VocalVoice[] = REGIONS.flatMap((region, rIdx) => {
  const prefixes = REGION_VOICE_PREFIXES[region.id];
  const phrases = COUNTRY_PHRASES[region.id];
  return ARTICULATION_POOL.map((tpl, vIdx) => {
    const baseFormant = FORMANT_BANK[tpl.formantKey];
    const secondFormant = FORMANT_BANK[tpl.secondaryKey];
    const genderShift = tpl.gender === 'female' ? 1.13 : tpl.gender === 'male' ? 0.87 : 1.0;
    const regionColor = 0.94 + ((rIdx * 7 + vIdx * 3) % 13) * 0.011;
    const prefix = prefixes[vIdx % prefixes.length];
    return {
      id: `${region.id}-${vIdx}`,
      name: `${prefix} ${tpl.suffix}`,
      region: region.id,
      regionLabel: region.label,
      country: region.country,
      continent: region.continent,
      language: region.language,
      culture: `${region.country} · ${region.language}`,
      gender: tpl.gender,
      register: tpl.register,
      choirType: tpl.choirType,
      articulation: tpl.articulation,
      bpmHint: tpl.bpmHint + ((rIdx * 5 + vIdx * 2) % 14) - 6,
      defaultScale: region.defaultScale,
      formant: {
        f1: Math.round(baseFormant.f1 * genderShift * regionColor),
        f2: Math.round(baseFormant.f2 * genderShift * regionColor),
        f3: Math.round(baseFormant.f3 * genderShift),
        q1: baseFormant.q1,
        q2: baseFormant.q2,
        q3: baseFormant.q3,
      },
      secondaryFormant: {
        f1: Math.round(secondFormant.f1 * genderShift * regionColor),
        f2: Math.round(secondFormant.f2 * genderShift * regionColor),
        f3: Math.round(secondFormant.f3 * genderShift),
        q1: secondFormant.q1,
        q2: secondFormant.q2,
        q3: secondFormant.q3,
      },
      ornamentStyle: tpl.articulation === 'throat' ? 'throat' : region.ornamentStyle,
      samplePhraseHint: phrases[vIdx % phrases.length],
      vibratoRate: +(tpl.vibratoRate + ((rIdx + vIdx) % 5) * 0.14).toFixed(2),
      vibratoDepth: Math.round(tpl.vibratoDepth * (0.85 + ((rIdx + vIdx) % 4) * 0.08)),
      breathiness: +Math.min(0.95, Math.max(0.18, tpl.breathiness + ((rIdx % 3) - 1) * 0.04)).toFixed(2),
      overtoneGain: +Math.min(0.92, Math.max(0.06, tpl.overtoneGain + (region.id === 'tuva' || region.id === 'mongolia' ? 0.18 : 0))).toFixed(2),
      brightness: +Math.min(0.92, Math.max(0.22, tpl.brightness + ((rIdx % 4) - 1.5) * 0.04)).toFixed(2),
      rhythmPattern: tpl.rhythmPattern,
      description: `${region.country} (${region.language}) ${tpl.articulation} vocal with organic ${region.ornamentStyle} inflection.`,
      image: region.image,
    };
  });
});

const FEATURED_PAIRINGS: DualNationPairing[] = [
  {
    id: 'pair-morocco-bulgaria',
    title: 'Morocco × Bulgaria',
    subtitle: 'Atlas solo lament fused with Rhodope open-throat polyphony',
    voiceAId: 'morocco-0',
    voiceBId: 'balkan-1',
    regionA: 'morocco',
    regionB: 'balkan',
    mood: 'Lament',
    phraseA: COUNTRY_PHRASES.morocco[0],
    phraseB: COUNTRY_PHRASES.balkan[0],
    blend: 0.48,
    morph: 0.34,
    cloud: 0.36,
    humanize: 0.86,
    reverbSpace: 'chamber',
    scaleId: 'hijaz',
    rootNote: 2,
    bpm: 84,
  },
  {
    id: 'pair-armenia-japan',
    title: 'Armenia × Japan',
    subtitle: 'Sacred monastery alto blended with Kyoto cedar breath phrasing',
    voiceAId: 'armenia-1',
    voiceBId: 'japan-7',
    regionA: 'armenia',
    regionB: 'japan',
    mood: 'Sacred',
    phraseA: COUNTRY_PHRASES.armenia[0],
    phraseB: COUNTRY_PHRASES.japan[0],
    blend: 0.5,
    morph: 0.42,
    cloud: 0.44,
    humanize: 0.9,
    reverbSpace: 'monastery',
    scaleId: 'hirajoshi',
    rootNote: 4,
    bpm: 74,
  },
  {
    id: 'pair-india-norway',
    title: 'India × Norway',
    subtitle: 'Raga temple glides layered against crystalline fjord kulning',
    voiceAId: 'india-0',
    voiceBId: 'nordic-7',
    regionA: 'india',
    regionB: 'nordic',
    mood: 'Ethereal',
    phraseA: COUNTRY_PHRASES.india[0],
    phraseB: COUNTRY_PHRASES.nordic[0],
    blend: 0.46,
    morph: 0.38,
    cloud: 0.52,
    humanize: 0.84,
    reverbSpace: 'fjord',
    scaleId: 'dorian',
    rootNote: 0,
    bpm: 82,
  },
  {
    id: 'pair-georgia-senegal',
    title: 'Georgia × Senegal',
    subtitle: 'Three-part Caucasian chest drone meets West African griot call',
    voiceAId: 'georgia-3',
    voiceBId: 'senegal-2',
    regionA: 'georgia',
    regionB: 'senegal',
    mood: 'Rhythmic',
    phraseA: COUNTRY_PHRASES.georgia[0],
    phraseB: COUNTRY_PHRASES.senegal[0],
    blend: 0.52,
    morph: 0.25,
    cloud: 0.24,
    humanize: 0.88,
    reverbSpace: 'vault',
    scaleId: 'pentatonic_min',
    rootNote: 7,
    bpm: 96,
  },
  {
    id: 'pair-peru-tibet',
    title: 'Peru × Tibet',
    subtitle: 'High Andean Quechua air above deep Gyuto multiphonic chant',
    voiceAId: 'andes-0',
    voiceBId: 'tibet-6',
    regionA: 'andes',
    regionB: 'tibet',
    mood: 'Sacred',
    phraseA: COUNTRY_PHRASES.andes[0],
    phraseB: COUNTRY_PHRASES.tibet[0],
    blend: 0.5,
    morph: 0.4,
    cloud: 0.48,
    humanize: 0.82,
    reverbSpace: 'canyon',
    scaleId: 'pentatonic_min',
    rootNote: 2,
    bpm: 72,
  },
  {
    id: 'pair-greece-mongolia',
    title: 'Greece × Mongolia',
    subtitle: 'Epirus lament carried on wide steppe overtone harmonics',
    voiceAId: 'greece-1',
    voiceBId: 'mongolia-6',
    regionA: 'greece',
    regionB: 'mongolia',
    mood: 'Cinema',
    phraseA: COUNTRY_PHRASES.greece[0],
    phraseB: COUNTRY_PHRASES.mongolia[0],
    blend: 0.44,
    morph: 0.36,
    cloud: 0.4,
    humanize: 0.85,
    reverbSpace: 'horizon',
    scaleId: 'phrygian',
    rootNote: 4,
    bpm: 80,
  },
  {
    id: 'pair-egypt-ireland',
    title: 'Egypt × Ireland',
    subtitle: 'Cairo tarab vibrato interwoven with Atlantic sean-nós whisper',
    voiceAId: 'egypt-2',
    voiceBId: 'celtic-0',
    regionA: 'egypt',
    regionB: 'celtic',
    mood: 'Dawn',
    phraseA: COUNTRY_PHRASES.egypt[0],
    phraseB: COUNTRY_PHRASES.celtic[0],
    blend: 0.5,
    morph: 0.3,
    cloud: 0.46,
    humanize: 0.92,
    reverbSpace: 'silk_cloud',
    scaleId: 'dorian',
    rootNote: 9,
    bpm: 78,
  },
  {
    id: 'pair-indonesia-spain',
    title: 'Indonesia × Spain',
    subtitle: 'Velvet Javanese sindhen glides paired with Andalusian duende',
    voiceAId: 'indonesia-0',
    voiceBId: 'andalusia-2',
    regionA: 'indonesia',
    regionB: 'andalusia',
    mood: 'Folk',
    phraseA: COUNTRY_PHRASES.indonesia[0],
    phraseB: COUNTRY_PHRASES.andalusia[0],
    blend: 0.52,
    morph: 0.32,
    cloud: 0.34,
    humanize: 0.88,
    reverbSpace: 'bamboo',
    scaleId: 'phrygian_dom',
    rootNote: 4,
    bpm: 92,
  },
];

const PAIRING_MOODS: PairingMood[] = ['Sacred', 'Lament', 'Cinema', 'Ritual', 'Ethereal', 'Folk', 'Rhythmic', 'Dawn'];

const SUBTITLE_TEMPLATES = [
  (a: string, b: string, sa: string, sb: string) => `${a} ${sa} woven across ${b} ${sb}`,
  (a: string, b: string, sa: string, sb: string) => `Intimate ${a} ${sa} answered by resonant ${b} ${sb}`,
  (a: string, b: string, sa: string, sb: string) => `Warm ${a} ${sa} rising over deep ${b} ${sb}`,
  (a: string, b: string, sa: string, sb: string) => `Breathy ${a} ${sa} fused with expansive ${b} ${sb}`,
  (a: string, b: string, sa: string, sb: string) => `Nocturnal ${a} ${sa} counterpointed against ${b} ${sb}`,
  (a: string, b: string, sa: string, sb: string) => `Acoustic ${a} ${sa} blended into ${b} ${sb}`,
];

function deterministicUnit(seed: number): number {
  const x = Math.sin(seed * 91.345 + 17.13) * 47453.5453;
  return x - Math.floor(x);
}

// Build exactly 300 curated Inspired Cross-Country Pairings (8 flagship + 292 diverse global blends)
export const DUAL_NATION_PAIRINGS: DualNationPairing[] = (() => {
  const list: DualNationPairing[] = [...FEATURED_PAIRINGS];
  const seenKeys = new Set<string>(FEATURED_PAIRINGS.map((p) => `${p.voiceAId}|${p.voiceBId}`));

  let i = 0;
  while (list.length < 300 && i < 2000) {
    const rAIdx = (i * 7 + Math.floor(i / 10)) % REGIONS.length;
    let rBIdx = (i * 11 + 5 + Math.floor(i / 6) * 3) % REGIONS.length;
    if (rBIdx === rAIdx) {
      rBIdx = (rAIdx + 4 + (i % 7)) % REGIONS.length;
    }

    const regA = REGIONS[rAIdx];
    const regB = REGIONS[rBIdx];
    const mood = PAIRING_MOODS[list.length % PAIRING_MOODS.length];

    const vIdxA = (i * 3 + rAIdx * 2) % ARTICULATION_POOL.length;
    let vIdxB = (i * 5 + rBIdx * 3 + 7) % ARTICULATION_POOL.length;
    // Encourage authentic male/female/mixed pairings
    if (ARTICULATION_POOL[vIdxA].gender === ARTICULATION_POOL[vIdxB].gender && i % 3 !== 0) {
      vIdxB = (vIdxB + 2) % ARTICULATION_POOL.length;
    }

    const voiceAId = `${regA.id}-${vIdxA}`;
    const voiceBId = `${regB.id}-${vIdxB}`;
    const dedupeKey = `${voiceAId}|${voiceBId}`;
    i++;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const tplA = ARTICULATION_POOL[vIdxA];
    const tplB = ARTICULATION_POOL[vIdxB];
    const u1 = deterministicUnit(i * 1.7 + 3);
    const u2 = deterministicUnit(i * 2.9 + 7);
    const u3 = deterministicUnit(i * 4.1 + 11);

    const phrasesA = COUNTRY_PHRASES[regA.id];
    const phrasesB = COUNTRY_PHRASES[regB.id];
    const phraseA = phrasesA[(i * 3) % phrasesA.length];
    const phraseB = phrasesB[(i * 5 + 1) % phrasesB.length];

    const space = REVERB_SPACES[(list.length + Math.floor(u1 * REVERB_SPACES.length)) % REVERB_SPACES.length];
    const subFn = SUBTITLE_TEMPLATES[list.length % SUBTITLE_TEMPLATES.length];
    const bpm =
      mood === 'Rhythmic' || mood === 'Ritual'
        ? 94 + Math.round(u2 * 28)
        : mood === 'Dawn' || mood === 'Ethereal'
          ? 66 + Math.round(u2 * 18)
          : 74 + Math.round(u2 * 24);

    list.push({
      id: `pair-${String(list.length + 1).padStart(3, '0')}-${regA.id}-${regB.id}`,
      title: `${regA.country} × ${regB.country}`,
      subtitle: subFn(regA.country, regB.country, tplA.suffix.toLowerCase(), tplB.suffix.toLowerCase()),
      voiceAId,
      voiceBId,
      regionA: regA.id,
      regionB: regB.id,
      mood,
      phraseA,
      phraseB,
      blend: +(0.34 + u1 * 0.32).toFixed(2),
      morph: +(0.2 + u2 * 0.42).toFixed(2),
      cloud: +(mood === 'Ethereal' || mood === 'Cinema' ? 0.38 + u3 * 0.38 : 0.16 + u3 * 0.3).toFixed(2),
      humanize: +(0.78 + u1 * 0.18).toFixed(2),
      reverbSpace: space.id,
      scaleId: list.length % 2 === 0 ? regA.defaultScale : regB.defaultScale,
      rootNote: Math.floor(u3 * 12) % 12,
      bpm,
    });
  }

  return list;
})();

export const VOICE_MAP: Record<string, VocalVoice> = Object.fromEntries(VOICES.map((v) => [v.id, v]));

export function getVoiceById(id: string): VocalVoice {
  return VOICE_MAP[id] ?? VOICES[0];
}
