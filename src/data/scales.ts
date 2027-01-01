import type { ScaleId } from '../types/audio';

export interface ScaleDefinition {
  id: ScaleId;
  name: string;
  tradition: string;
  intervals: number[];
}

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export const SCALES: ScaleDefinition[] = [
  { id: 'chromatic', name: 'Chromatic', tradition: 'Universal', intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { id: 'major', name: 'Major (Ionian)', tradition: 'Western', intervals: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'minor', name: 'Natural Minor', tradition: 'Western', intervals: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'dorian', name: 'Dorian', tradition: 'Celtic / Modal', intervals: [0, 2, 3, 5, 7, 9, 10] },
  { id: 'phrygian', name: 'Phrygian', tradition: 'Balkan / Iberian', intervals: [0, 1, 3, 5, 7, 8, 10] },
  { id: 'lydian', name: 'Lydian', tradition: 'Symphonic', intervals: [0, 2, 4, 6, 7, 9, 11] },
  { id: 'mixolydian', name: 'Mixolydian', tradition: 'Nordic / Folk', intervals: [0, 2, 4, 5, 7, 9, 10] },
  { id: 'hijaz', name: 'Maqam Hijaz', tradition: 'Middle East', intervals: [0, 1, 4, 5, 7, 8, 10] },
  { id: 'bayati', name: 'Maqam Bayati', tradition: 'Levantine', intervals: [0, 1, 3, 5, 7, 8, 10] },
  { id: 'bhairav', name: 'Raga Bhairav', tradition: 'North India', intervals: [0, 1, 4, 5, 7, 8, 11] },
  { id: 'pelog', name: 'Pelog', tradition: 'Indonesian', intervals: [0, 1, 3, 7, 8] },
  { id: 'slendro', name: 'Slendro', tradition: 'Javanese', intervals: [0, 2, 5, 7, 9] },
  { id: 'pentatonic_maj', name: 'Major Pentatonic', tradition: 'Global Folk', intervals: [0, 2, 4, 7, 9] },
  { id: 'pentatonic_min', name: 'Minor Pentatonic', tradition: 'African / Andes', intervals: [0, 3, 5, 7, 10] },
  { id: 'harmonic_min', name: 'Harmonic Minor', tradition: 'Slavic / Anatolia', intervals: [0, 2, 3, 5, 7, 8, 11] },
  { id: 'melodic_min', name: 'Melodic Minor', tradition: 'Modern Choral', intervals: [0, 2, 3, 5, 7, 9, 11] },
  { id: 'hungarian_min', name: 'Hungarian Minor', tradition: 'Balkan / Romani', intervals: [0, 2, 3, 6, 7, 8, 11] },
  { id: 'hirajoshi', name: 'Hirajoshi', tradition: 'East Asia', intervals: [0, 2, 3, 7, 8] },
  { id: 'whole_tone', name: 'Whole Tone', tradition: 'Impressionist', intervals: [0, 2, 4, 6, 8, 10] },
  { id: 'phrygian_dom', name: 'Phrygian Dominant', tradition: 'Persia / Anatolia', intervals: [0, 1, 4, 5, 7, 8, 11] },
];

export const SCALE_MAP: Record<ScaleId, ScaleDefinition> = Object.fromEntries(
  SCALES.map((s) => [s.id, s]),
) as Record<ScaleId, ScaleDefinition>;

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToName(midi: number): string {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

export function isNoteInScale(midi: number, rootNote: number, scaleId: ScaleId): boolean {
  const scale = SCALE_MAP[scaleId] ?? SCALES[0];
  const rel = ((midi - rootNote) % 12 + 12) % 12;
  return scale.intervals.includes(rel);
}
