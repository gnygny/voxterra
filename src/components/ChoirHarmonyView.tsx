import { useState } from 'react';
import { Mic, MicOff, Sparkles, Loader2 } from 'lucide-react';
import type { ChoirMultiplierConfig, SelfVoiceEmotionConfig, StudioPatch, TriVoxConfig } from '../types/audio';
import { NOTE_NAMES, SCALES } from '../data/scales';

interface ChoirHarmonyViewProps {
  patch: StudioPatch;
  onUpdateChoir: (u: Partial<ChoirMultiplierConfig>) => void;
  onUpdateTriVox: (u: Partial<TriVoxConfig>) => void;
  onUpdateSelfVoice: (u: Partial<SelfVoiceEmotionConfig>) => void;
  onUpdateMaster: (u: Partial<StudioPatch['master']>) => void;
  micActive: boolean;
  onToggleMic: () => void;
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  teal = false,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  teal?: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#5c5a54] dark:text-[#a6a39b]">{label}</span>
        <span className="font-mono tabular-nums text-[#181715] dark:text-[#eceae4]">
          {Number.isInteger(step) ? Math.round(value) : value.toFixed(1)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`w-full studio-slider ${teal ? 'studio-slider-teal' : ''}`}
      />
    </label>
  );
}

export function ChoirHarmonyView({
  patch,
  onUpdateChoir,
  onUpdateTriVox,
  onUpdateSelfVoice,
  onUpdateMaster,
  micActive,
  onToggleMic,
}: ChoirHarmonyViewProps) {
  const [goalInput, setGoalInput] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiRationale, setAiRationale] = useState<string | null>(null);

  const handleGenerateAffirmation = async () => {
    const trimmed = goalInput.trim();
    if (!trimmed) {
      setAiError('Describe the intention or feeling you want to shape first.');
      return;
    }
    setAiError(null);
    setLoadingAi(true);
    try {
      const res = await fetch('/api/ai/emotional-self-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal: trimmed, profile: patch.selfVoice.profile }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'Could not generate emotional voice profile.');
        return;
      }
      onUpdateSelfVoice({
        affirmationText: data.affirmationText,
        warmth: data.warmth,
        clarity: data.clarity,
        intensity: data.intensity,
      });
      setAiRationale(data.rationale);
    } catch {
      setAiError('Network error reaching the emotional voice generator.');
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Antares Choir Multiplier & NI Choir Omnia Mic Blend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#13161d] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#181715] dark:text-[#eceae4]">
                Choir Multiplier & Mic Positions
              </h2>
              <p className="text-xs text-[#66635c] dark:text-[#98958c]">
                Multiply any voice into 4, 8, 16, or 32 independent singers with natural variation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateChoir({ enabled: !patch.choir.enabled })}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                patch.choir.enabled
                  ? 'bg-[#d98c3f] text-[#0c0d10]'
                  : 'border border-black/12 dark:border-white/15 text-[#66635c] dark:text-[#98958c]'
              }`}
            >
              {patch.choir.enabled ? 'Active' : 'Bypassed'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-black/5 dark:bg-white/6">
            {([4, 8, 16, 32] as const).map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => onUpdateChoir({ voices: count })}
                className={`flex-1 py-2 rounded-md text-xs font-medium tabular-nums transition-colors ${
                  patch.choir.voices === count
                    ? 'bg-white dark:bg-[#232834] text-[#181715] dark:text-white shadow-sm'
                    : 'text-[#66635c] dark:text-[#8f8c83] hover:text-[#181715] dark:hover:text-white'
                }`}
              >
                {count} Voices
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
            <Slider label="Pitch Variation" value={patch.choir.pitchVariation} min={0} max={100} unit="%" onChange={(v) => onUpdateChoir({ pitchVariation: v })} />
            <Slider label="Timing Variation" value={patch.choir.timingVariation} min={0} max={100} unit="%" onChange={(v) => onUpdateChoir({ timingVariation: v })} />
            <Slider label="Vibrato Variation" value={patch.choir.vibratoVariation} min={0} max={100} unit="%" onChange={(v) => onUpdateChoir({ vibratoVariation: v })} />
            <Slider label="Stereo Spread" value={patch.choir.stereoSpread} min={0} max={100} unit="%" teal onChange={(v) => onUpdateChoir({ stereoSpread: v })} />
          </div>

          <div className="pt-3 border-t border-black/8 dark:border-white/8 grid grid-cols-3 gap-4">
            <Slider label="Close Mic" value={patch.choir.micClose} min={0} max={100} unit="%" onChange={(v) => onUpdateChoir({ micClose: v })} />
            <Slider label="Tree Mic" value={patch.choir.micTree} min={0} max={100} unit="%" teal onChange={(v) => onUpdateChoir({ micTree: v })} />
            <Slider label="Ambient" value={patch.choir.micAmbient} min={0} max={100} unit="%" teal onChange={(v) => onUpdateChoir({ micAmbient: v })} />
          </div>
        </section>

        {/* W.A. Production TriVox 3-Voice Scale-Locked Harmonizer */}
        <section className="rounded-xl p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#13161d] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#181715] dark:text-[#eceae4]">
                3-Voice Scale Harmonizer
              </h2>
              <p className="text-xs text-[#66635c] dark:text-[#98958c]">
                Lock harmony voices to 20 global scales with Super Unison and Organic-to-Synthetic morph.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateTriVox({ enabled: !patch.trivox.enabled })}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                patch.trivox.enabled
                  ? 'bg-[#3ea69a] text-[#0c0d10]'
                  : 'border border-black/12 dark:border-white/15 text-[#66635c] dark:text-[#98958c]'
              }`}
            >
              {patch.trivox.enabled ? 'Active' : 'Bypassed'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-[#5c5a54] dark:text-[#a6a39b]">Root Note</span>
              <select
                value={patch.master.rootNote}
                onChange={(e) => onUpdateMaster({ rootNote: Number(e.target.value) })}
                className="w-full rounded-md px-2.5 py-2 border border-black/12 dark:border-white/15 bg-transparent text-[#181715] dark:text-[#eceae4]"
              >
                {NOTE_NAMES.map((n, idx) => (
                  <option key={n} value={idx} className="text-black">{n}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-[#5c5a54] dark:text-[#a6a39b]">Musical Scale</span>
              <select
                value={patch.master.scaleId}
                onChange={(e) => onUpdateMaster({ scaleId: e.target.value as StudioPatch['master']['scaleId'] })}
                className="w-full rounded-md px-2.5 py-2 border border-black/12 dark:border-white/15 bg-transparent text-[#181715] dark:text-[#eceae4]"
              >
                {SCALES.map((s) => (
                  <option key={s.id} value={s.id} className="text-black">
                    {s.name} ({s.tradition})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2.5">
              <Slider label="Voice 1 Pitch" value={patch.trivox.voice1Semis} min={-12} max={12} unit=" st" onChange={(v) => onUpdateTriVox({ voice1Semis: v })} />
              <Slider label="Voice 1 Level" value={patch.trivox.voice1Level} min={0} max={100} unit="%" teal onChange={(v) => onUpdateTriVox({ voice1Level: v })} />
            </div>
            <div className="space-y-2.5">
              <Slider label="Voice 2 Pitch" value={patch.trivox.voice2Semis} min={-12} max={12} unit=" st" onChange={(v) => onUpdateTriVox({ voice2Semis: v })} />
              <Slider label="Voice 2 Level" value={patch.trivox.voice2Level} min={0} max={100} unit="%" teal onChange={(v) => onUpdateTriVox({ voice2Level: v })} />
            </div>
            <div className="space-y-2.5">
              <Slider label="Voice 3 Pitch" value={patch.trivox.voice3Semis} min={-12} max={12} unit=" st" onChange={(v) => onUpdateTriVox({ voice3Semis: v })} />
              <Slider label="Voice 3 Level" value={patch.trivox.voice3Level} min={0} max={100} unit="%" teal onChange={(v) => onUpdateTriVox({ voice3Level: v })} />
            </div>
          </div>

          <div className="pt-3 border-t border-black/8 dark:border-white/8 grid grid-cols-3 gap-4">
            <Slider label="Unison Detune" value={patch.trivox.unisonDetune} min={0} max={100} unit="%" onChange={(v) => onUpdateTriVox({ unisonDetune: v })} />
            <Slider label="Character" value={patch.trivox.character} min={0} max={100} unit="%" onChange={(v) => onUpdateTriVox({ character: v })} />
            <Slider label="Dry / Wet" value={patch.trivox.dryWet} min={0} max={100} unit="%" teal onChange={(v) => onUpdateTriVox({ dryWet: v })} />
          </div>
        </section>
      </div>

      {/* Emotional Self-Voice Lab (inspired by arXiv:2409.11531) */}
      <section className="rounded-xl p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#13161d] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#181715] dark:text-[#eceae4]">
              Emotional Self-Voice Lab
            </h2>
            <p className="text-xs text-[#66635c] dark:text-[#98958c]">
              Inspired by affective self-voice research (arXiv:2409.11531) — route your microphone through formant emotion shaping and choir warmth.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleMic}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              micActive
                ? 'bg-[#c95f4a] text-white'
                : 'bg-[#181715] text-white dark:bg-[#eceae4] dark:text-[#0c0d10]'
            }`}
          >
            {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span>{micActive ? 'Stop Live Mic' : 'Enable Live Mic'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['neutral', 'confidence', 'calm', 'devotion', 'triumph', 'wonder', 'resolve'] as const).map((prof) => (
            <button
              key={prof}
              type="button"
              onClick={() => onUpdateSelfVoice({ profile: prof })}
              className={`px-3 py-1.5 rounded-md text-xs capitalize transition-colors ${
                patch.selfVoice.profile === prof
                  ? 'bg-[#d98c3f] text-[#0c0d10] font-medium'
                  : 'bg-black/5 dark:bg-white/8 text-[#5c5a54] dark:text-[#a6a39b] hover:text-[#181715] dark:hover:text-white'
              }`}
            >
              {prof}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="md:col-span-2 space-y-3">
            <blockquote className="text-sm leading-relaxed text-[#181715] dark:text-[#eceae4] p-3.5 rounded-lg bg-[#f4f2ec] dark:bg-[#0d0f14] border border-black/8 dark:border-white/8">
              “{patch.selfVoice.affirmationText}”
            </blockquote>
            {aiRationale && (
              <p className="text-xs text-[#66635c] dark:text-[#98958c]">{aiRationale}</p>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                placeholder="Share a goal (e.g., sing with calm authority during live recording)"
                className="flex-1 rounded-lg px-3 py-2 text-sm border border-black/12 dark:border-white/15 bg-transparent text-[#181715] dark:text-[#eceae4] placeholder:text-[#8c8980]"
              />
              <button
                type="button"
                disabled={loadingAi}
                onClick={handleGenerateAffirmation}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#3ea69a] text-[#0c0d10] hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
              >
                {loadingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Shape Voice</span>
              </button>
            </div>
            {aiError && <p className="text-xs text-[#c95f4a]" role="alert">{aiError}</p>}
          </div>

          <div className="space-y-3">
            <Slider label="Emotional Intensity" value={patch.selfVoice.intensity} min={0} max={100} unit="%" onChange={(v) => onUpdateSelfVoice({ intensity: v })} />
            <Slider label="Chest Warmth" value={patch.selfVoice.warmth} min={0} max={100} unit="%" onChange={(v) => onUpdateSelfVoice({ warmth: v })} />
            <Slider label="Prosody Clarity" value={patch.selfVoice.clarity} min={0} max={100} unit="%" teal onChange={(v) => onUpdateSelfVoice({ clarity: v })} />
          </div>
        </div>
      </section>
    </div>
  );
}
