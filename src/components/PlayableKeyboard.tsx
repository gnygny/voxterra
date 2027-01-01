import { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Play, Square } from 'lucide-react';
import type { StudioPatch } from '../types/audio';
import { isNoteInScale, midiToName, NOTE_NAMES, SCALES } from '../data/scales';

interface PlayableKeyboardProps {
  patch: StudioPatch;
  activeNotes: Set<number>;
  phrasePlaying: boolean;
  hideExpressionRow?: boolean;
  onNoteOn: (midi: number, velocity?: number) => void;
  onNoteOff: (midi: number) => void;
  onTogglePhrase: () => void;
  onPanic: () => void;
  onUpdateMaster: (u: Partial<StudioPatch['master']>) => void;
}

const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11];
const BLACK_MAP: Record<number, number> = { 0: 1, 2: 3, 5: 6, 7: 8, 9: 10 };

export function PlayableKeyboard({
  patch,
  activeNotes,
  phrasePlaying,
  hideExpressionRow = false,
  onNoteOn,
  onNoteOff,
  onTogglePhrase,
  onPanic,
  onUpdateMaster,
}: PlayableKeyboardProps) {
  const [pointerHeldNote, setPointerHeldNote] = useState<number | null>(null);
  const padRef = useRef<HTMLDivElement | null>(null);
  const padDragging = useRef(false);

  const startMidi = (patch.master.octave + 1) * 12; // e.g., octave 3 => C4 (60)
  const whiteKeys = Array.from({ length: 15 }, (_, i) => {
    const oct = Math.floor(i / 7);
    const semi = WHITE_OFFSETS[i % 7];
    return startMidi + oct * 12 + semi;
  });

  const handlePadPointer = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    onUpdateMaster({ blendX: +x.toFixed(2), blendY: +y.toFixed(2) });
  };

  return (
    <section
      aria-label="Playable keyboard and XY blend pad"
      className="rounded-xl border border-black/10 dark:border-white/10 bg-[#faf7f1] dark:bg-[#161411] p-4 space-y-4"
    >
      {/* Transport & Expression Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePhrase}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              phrasePlaying
                ? 'bg-[#d98c3f] text-[#0c0d10]'
                : 'bg-[#181715] text-white dark:bg-[#eceae4] dark:text-[#0c0d10]'
            }`}
          >
            {phrasePlaying ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
            <span>{phrasePlaying ? 'Stop Phrase' : 'Play Phrase'}</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateMaster({ chordMode: !patch.master.chordMode })}
            className={`px-3 py-2 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
              patch.master.chordMode
                ? 'border-[#3ea69a] bg-[#3ea69a]/15 text-[#181715] dark:text-[#eceae4]'
                : 'border-black/12 dark:border-white/15 text-[#66635c] dark:text-[#98958c]'
            }`}
          >
            Chord {patch.master.chordMode ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => onUpdateMaster({ sustain: !patch.master.sustain })}
            className={`px-3 py-2 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
              patch.master.sustain
                ? 'border-[#d98c3f] bg-[#d98c3f]/15 text-[#181715] dark:text-[#eceae4]'
                : 'border-black/12 dark:border-white/15 text-[#66635c] dark:text-[#98958c]'
            }`}
          >
            Sustain {patch.master.sustain ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={onPanic}
            className="px-3 py-2 rounded-lg text-xs border border-black/12 dark:border-white/15 text-[#66635c] dark:text-[#98958c] hover:text-[#c95f4a] whitespace-nowrap"
          >
            All Notes Off
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1 border border-black/12 dark:border-white/15 rounded-lg px-2 py-1">
            <span className="text-[#66635c] dark:text-[#8f8c83]">Oct</span>
            <button
              type="button"
              aria-label="Octave down"
              onClick={() => onUpdateMaster({ octave: Math.max(2, patch.master.octave - 1) })}
              className="p-0.5 hover:text-[#d98c3f]"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono tabular-nums w-4 text-center">{patch.master.octave}</span>
            <button
              type="button"
              aria-label="Octave up"
              onClick={() => onUpdateMaster({ octave: Math.min(5, patch.master.octave + 1) })}
              className="p-0.5 hover:text-[#d98c3f]"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>

          <label className="flex items-center gap-1.5">
            <span className="text-[#66635c] dark:text-[#8f8c83]">BPM</span>
            <input
              type="number"
              min={60}
              max={180}
              value={patch.master.bpm}
              onChange={(e) => onUpdateMaster({ bpm: Math.max(60, Math.min(180, Number(e.target.value) || 90)) })}
              className="w-14 font-mono tabular-nums rounded-md px-2 py-1 border border-black/12 dark:border-white/15 bg-transparent text-[#181715] dark:text-[#eceae4]"
            />
          </label>

          <span className="hidden sm:inline text-[#66635c] dark:text-[#8f8c83] whitespace-nowrap">
            {NOTE_NAMES[patch.master.rootNote]} {SCALES.find((s) => s.id === patch.master.scaleId)?.name}
          </span>
        </div>
      </div>

      {/* Organic Vocal Expression Row: Morph, Cloud, Humanize */}
      {!hideExpressionRow && (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-2.5 pt-2 border-t border-black/8 dark:border-white/8 text-xs">
        <label className="flex items-center gap-3">
          <span className="text-[#5c5a54] dark:text-[#a6a39b] w-16 shrink-0">Morph</span>
          <input
            type="range"
            aria-label="Spectral formant morph amount"
            min={0}
            max={1}
            step={0.01}
            value={patch.master.morphAmount ?? 0.35}
            onChange={(e) => onUpdateMaster({ morphAmount: parseFloat(e.target.value) })}
            className="flex-1 studio-slider"
          />
          <span className="font-mono tabular-nums w-9 text-right text-[#181715] dark:text-[#eceae4]">
            {Math.round((patch.master.morphAmount ?? 0.35) * 100)}%
          </span>
        </label>

        <label className="flex items-center gap-3">
          <span className="text-[#5c5a54] dark:text-[#a6a39b] w-16 shrink-0">Cloud</span>
          <input
            type="range"
            aria-label="Granular vocal cloud shimmer"
            min={0}
            max={1}
            step={0.01}
            value={patch.master.cloudAmount ?? 0.3}
            onChange={(e) => onUpdateMaster({ cloudAmount: parseFloat(e.target.value) })}
            className="flex-1 studio-slider studio-slider-teal"
          />
          <span className="font-mono tabular-nums w-9 text-right text-[#181715] dark:text-[#eceae4]">
            {Math.round((patch.master.cloudAmount ?? 0.3) * 100)}%
          </span>
        </label>

        <label className="flex items-center gap-3">
          <span className="text-[#5c5a54] dark:text-[#a6a39b] w-16 shrink-0">Humanize</span>
          <input
            type="range"
            aria-label="Natural vocal humanize and breath variation"
            min={0}
            max={1}
            step={0.01}
            value={patch.master.humanize ?? 0.65}
            onChange={(e) => onUpdateMaster({ humanize: parseFloat(e.target.value) })}
            className="flex-1 studio-slider"
          />
          <span className="font-mono tabular-nums w-9 text-right text-[#181715] dark:text-[#eceae4]">
            {Math.round((patch.master.humanize ?? 0.65) * 100)}%
          </span>
        </label>
      </div>
      )}

      {/* Main Play Surface: XY Blend Pad + Touch-and-Slide Polyphonic Keyboard */}
      <div className="grid grid-cols-1 lg:grid-cols-[180px_1fr] gap-4 items-stretch">
        {/* XY Blend & Morph Pad */}
        <div
          ref={padRef}
          role="slider"
          aria-label="4-Channel XY Blend Pad"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(patch.master.blendX * 100)}
          tabIndex={0}
          onPointerDown={(e) => {
            padDragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            handlePadPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (padDragging.current) handlePadPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            padDragging.current = false;
          }}
          className="relative h-28 lg:h-full min-h-[112px] rounded-xl bg-[#f1efe8] dark:bg-[#0e0d0b] border border-black/12 dark:border-white/12 cursor-crosshair touch-none select-none overflow-hidden"
        >
          <div className="absolute inset-x-0 top-1/2 border-t border-black/8 dark:border-white/8" />
          <div className="absolute inset-y-0 left-1/2 border-l border-black/8 dark:border-white/8" />
          <span className="absolute top-1.5 left-2 text-[10px] font-mono text-[#66635c] dark:text-[#a1998a]">Ch 1</span>
          <span className="absolute top-1.5 right-2 text-[10px] font-mono text-[#66635c] dark:text-[#a1998a]">Ch 2</span>
          <span className="absolute bottom-1.5 left-2 text-[10px] font-mono text-[#66635c] dark:text-[#a1998a]">Ch 3</span>
          <span className="absolute bottom-1.5 right-2 text-[10px] font-mono text-[#66635c] dark:text-[#a1998a]">Ch 4</span>
          <div
            className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full bg-[#c99249] border-2 border-white dark:border-[#0e0d0b] shadow-md pointer-events-none"
            style={{
              left: `${patch.master.blendX * 100}%`,
              top: `${patch.master.blendY * 100}%`,
            }}
          />
        </div>

        {/* Touch & Slide Polyphonic Keyboard */}
        <div
          className="relative flex h-28 sm:h-32 select-none touch-none rounded-xl overflow-hidden border border-black/12 dark:border-white/15"
          onPointerLeave={() => {
            if (pointerHeldNote !== null) {
              onNoteOff(pointerHeldNote);
              setPointerHeldNote(null);
            }
          }}
        >
          {whiteKeys.map((midi) => {
            const pc = midi % 12;
            const hasBlack = pc in BLACK_MAP && midi !== whiteKeys[whiteKeys.length - 1];
            const blackMidi = hasBlack ? midi + 1 : null;
            const isActive = activeNotes.has(midi);
            const inScale = isNoteInScale(midi, patch.master.rootNote, patch.master.scaleId);

            return (
              <div key={midi} className="relative flex-1 min-w-0">
                <button
                  type="button"
                  aria-label={`Play note ${midiToName(midi)}`}
                  onPointerDown={() => {
                    setPointerHeldNote(midi);
                    onNoteOn(midi, 0.88);
                  }}
                  onPointerEnter={(e) => {
                    if (e.buttons === 1 && pointerHeldNote !== midi) {
                      if (pointerHeldNote !== null) onNoteOff(pointerHeldNote);
                      setPointerHeldNote(midi);
                      onNoteOn(midi, 0.82);
                    }
                  }}
                  onPointerUp={() => {
                    onNoteOff(midi);
                    setPointerHeldNote(null);
                  }}
                  className={`w-full h-full border-r border-black/12 dark:border-black/40 flex flex-col items-center justify-end pb-2 text-[10px] font-mono transition-colors ${
                    isActive
                      ? 'bg-[#d98c3f] text-[#0c0d10]'
                      : 'bg-[#faf9f6] dark:bg-[#e7e4dc] text-[#5c5a54] hover:bg-[#efeadd]'
                  }`}
                >
                  {inScale && !isActive && <span className="w-1 h-1 rounded-full bg-[#3ea69a] mb-1" />}
                  <span className="hidden sm:inline">{midiToName(midi)}</span>
                </button>

                {blackMidi !== null && (
                  <button
                    type="button"
                    aria-label={`Play note ${midiToName(blackMidi)}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setPointerHeldNote(blackMidi);
                      onNoteOn(blackMidi, 0.88);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      onNoteOff(blackMidi);
                      setPointerHeldNote(null);
                    }}
                    className={`absolute top-0 -right-[30%] w-[60%] h-[60%] z-10 rounded-b-md border border-black/60 transition-colors ${
                      activeNotes.has(blackMidi)
                        ? 'bg-[#3ea69a]'
                        : 'bg-[#1a1c23] hover:bg-[#2a2f3a]'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
