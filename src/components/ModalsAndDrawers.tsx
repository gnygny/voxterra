import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Piano,
  Sparkles,
  X,
} from 'lucide-react';
import type { AiPatchResponse, MidiDeviceSummary, StudioPatch } from '../types/audio';
import { NATIVE_BLUEPRINT_FILES } from '../data/nativeBlueprint';
import { VOICES } from '../data/voices';

/* ---------------- AI Voice Generator & Mixage Modal ---------------- */
export function AiStudioModal({
  open,
  patch,
  onClose,
  onApplyAiPatch,
  onApplyMixAdvice,
}: {
  open: boolean;
  patch: StudioPatch;
  onClose: () => void;
  onApplyAiPatch: (data: AiPatchResponse) => void;
  onApplyMixAdvice: (advice: {
    suggestedSilk: number;
    suggestedDeReverb: number;
    suggestedRiderTargetDb: number;
    suggestedAirGain: number;
  }) => void;
}) {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastNotes, setLastNotes] = useState<string | null>(null);
  const [advice, setAdvice] = useState<{
    headline: string;
    recommendations: string[];
    suggestedSilk: number;
    suggestedDeReverb: number;
    suggestedRiderTargetDb: number;
    suggestedAirGain: number;
  } | null>(null);

  if (!open) return null;

  const generatePatch = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setError('Describe the vocal sound, culture, mood, or mix style first.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/ai/generate-patch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          voiceIds: VOICES.map((v) => v.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not generate patch.');
        return;
      }
      onApplyAiPatch(data as AiPatchResponse);
      setLastNotes(data.mixNotes || 'Patch loaded into all 4 channels.');
    } catch {
      setError('Unable to reach the AI vocal studio service.');
    } finally {
      setLoading(false);
    }
  };

  const requestMixAdvice = async () => {
    setError(null);
    setLoading(true);
    try {
      const summary = patch.channels
        .map((c) => `${c.label}: voice=${c.voiceId}, vol=${Math.round(c.volume * 100)}%, silk=${c.silk.silkAmount}%, dereverb=${c.dereverb.amount}%, riderTarget=${c.rider.targetDb}dB`)
        .join('; ');
      const res = await fetch('/api/ai/mix-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: `${patch.name} (${patch.choirType}, ${patch.master.reverbSpace}). ${summary}` }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not analyze current mix.');
        return;
      }
      setAdvice(data);
    } catch {
      setError('Unable to reach the AI mix advisor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true" aria-label="AI Voice and Mixage Studio">
      <div className="w-full max-w-xl rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#13161d] p-6 space-y-5 max-h-[90vh] overflow-y-auto studio-scroll">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#181715] dark:text-[#eceae4]">
              AI Voice & Mixage Studio
            </h2>
            <p className="text-xs text-[#66635c] dark:text-[#98958c] mt-1">
              Describe any ethnic ensemble, choir texture, or studio mix target to generate a playable 4-channel patch.
            </p>
          </div>
          <button type="button" aria-label="Close AI Studio" onClick={onClose} className="p-1.5 rounded-lg hover:bg-black/8 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., Bulgarian female choir blended with Tuvan bass throat drone inside a massive stone canyon, crisp silk lead presence"
            className="w-full rounded-xl p-3 text-sm border border-black/12 dark:border-white/15 bg-transparent text-[#181715] dark:text-[#eceae4] placeholder:text-[#8c8980]"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={generatePatch}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#d98c3f] text-[#0c0d10] hover:opacity-90 disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Generate Vocal Patch</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={requestMixAdvice}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-black/12 dark:border-white/15 text-[#181715] dark:text-[#eceae4] hover:border-[#3ea69a]"
            >
              Analyze Current Mix
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-lg p-3 text-xs border border-[#c95f4a]/40 bg-[#c95f4a]/10 text-[#c95f4a]">
            {error}
          </div>
        )}

        {lastNotes && (
          <div className="rounded-lg p-3 text-xs bg-[#3ea69a]/12 border border-[#3ea69a]/30 text-[#181715] dark:text-[#eceae4]">
            {lastNotes}
          </div>
        )}

        {advice && (
          <div className="rounded-xl p-4 border border-black/10 dark:border-white/10 bg-[#f6f4ef] dark:bg-[#0d0f14] space-y-2.5">
            <div className="font-display text-sm font-semibold text-[#181715] dark:text-[#eceae4]">
              {advice.headline}
            </div>
            <ul className="space-y-1 text-xs text-[#5c5a54] dark:text-[#a6a39b] list-disc pl-4">
              {advice.recommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onApplyMixAdvice(advice)}
              className="mt-2 px-3 py-1.5 rounded-md text-xs font-medium bg-[#3ea69a] text-[#0c0d10]"
            >
              Apply Suggested Settings
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Stem Export WAV Modal ---------------- */
export function ExportStemsModal({
  open,
  patch,
  onClose,
  onExportStem,
}: {
  open: boolean;
  patch: StudioPatch;
  onClose: () => void;
  onExportStem: (stem: 'master' | 'ch0' | 'ch1' | 'ch2' | 'ch3', duration: number) => Promise<void>;
}) {
  const [duration, setDuration] = useState(4);
  const [busyStem, setBusyStem] = useState<string | null>(null);
  const [doneStems, setDoneStems] = useState<string[]>([]);

  if (!open) return null;

  const stems: Array<{ id: 'master' | 'ch0' | 'ch1' | 'ch2' | 'ch3'; label: string }> = [
    { id: 'master', label: 'Master Mix (Stereo WAV)' },
    { id: 'ch0', label: `Stem · ${patch.channels[0].label}` },
    { id: 'ch1', label: `Stem · ${patch.channels[1].label}` },
    { id: 'ch2', label: `Stem · ${patch.channels[2].label}` },
    { id: 'ch3', label: `Stem · ${patch.channels[3].label}` },
  ];

  const run = async (id: 'master' | 'ch0' | 'ch1' | 'ch2' | 'ch3') => {
    setBusyStem(id);
    try {
      await onExportStem(id, duration);
      setDoneStems((prev) => (prev.includes(id) ? prev : [...prev, id]));
    } finally {
      setBusyStem(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true" aria-label="Export Audio Stems">
      <div className="w-full max-w-md rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#13161d] p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#181715] dark:text-[#eceae4]">
              Export WAV Stems
            </h2>
            <p className="text-xs text-[#66635c] dark:text-[#98958c] mt-1">
              Render offline 48 kHz · 16-bit PCM WAV files directly from the current patch chord.
            </p>
          </div>
          <button type="button" aria-label="Close Export modal" onClick={onClose} className="p-1.5 rounded-lg hover:bg-black/8 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-[#5c5a54] dark:text-[#a6a39b]">Render Duration</span>
            <span className="font-mono tabular-nums">{duration}s</span>
          </div>
          <input
            type="range"
            min={2}
            max={10}
            step={1}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="w-full studio-slider"
          />
        </label>

        <div className="space-y-2">
          {stems.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={busyStem !== null}
              onClick={() => run(s.id)}
              className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-black/10 dark:border-white/12 hover:border-[#d98c3f] text-xs font-medium text-[#181715] dark:text-[#eceae4] disabled:opacity-60"
            >
              <span>{s.label}</span>
              {busyStem === s.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#d98c3f]" />
              ) : doneStems.includes(s.id) ? (
                <Check className="w-3.5 h-3.5 text-[#3ea69a]" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#8c8980]" />
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- MIDI Device Drawer Modal ---------------- */
export function MidiModal({
  open,
  devices,
  midiStatus,
  lastMidiNote,
  onConnect,
  onClose,
}: {
  open: boolean;
  devices: MidiDeviceSummary[];
  midiStatus: string;
  lastMidiNote: string | null;
  onConnect: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true" aria-label="MIDI Configuration">
      <div className="w-full max-w-md rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#13161d] p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Piano className="w-5 h-5 text-[#3ea69a]" />
            <h2 className="font-display text-lg font-semibold text-[#181715] dark:text-[#eceae4]">
              MIDI Controller Setup
            </h2>
          </div>
          <button type="button" aria-label="Close MIDI modal" onClick={onClose} className="p-1.5 rounded-lg hover:bg-black/8 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#66635c] dark:text-[#98958c]">{midiStatus}</p>

        {devices.length > 0 ? (
          <ul className="space-y-1.5 text-xs">
            {devices.map((d) => (
              <li key={d.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-black/10 dark:border-white/10">
                <span className="font-medium text-[#181715] dark:text-[#eceae4]">{d.name}</span>
                <span className="text-[#66635c] dark:text-[#8f8c83]">{d.manufacturer}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-lg p-3 text-xs bg-black/4 dark:bg-white/5 text-[#66635c] dark:text-[#98958c]">
            No hardware MIDI devices detected yet. You can also play using your computer keyboard (keys A–K) or the on-screen touch keyboard.
          </div>
        )}

        {lastMidiNote && (
          <div className="text-xs font-mono tabular-nums text-[#3ea69a]">Last note: {lastMidiNote}</div>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onConnect}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-[#3ea69a] text-[#0c0d10]"
          >
            Scan MIDI Devices
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Native Rust/GPUI + VST3 + Android Blueprint Modal ---------------- */
export function NativeBlueprintModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  if (!open) return null;
  const active = NATIVE_BLUEPRINT_FILES[selectedIdx];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(active.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="GitHub Native Builds and Blueprint">
      <div className="w-full max-w-3xl rounded-2xl border border-[#2a251e] dark:border-[#2e2921] bg-[#faf7f1] dark:bg-[#161411] p-6 space-y-4 max-h-[88vh] flex flex-col shadow-2xl">
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1f1c17] dark:text-[#ece6db]">
              GitHub Builds · Standalone, VST3 &amp; Android
            </h2>
            <p className="text-xs text-[#696053] dark:text-[#9c9282] mt-1">
              Ready-to-build Rust <code className="font-mono text-[#c99249]">nih-plug</code> plugin &amp; standalone, offline Android APK, and GitHub Actions workflows for Windows, macOS, and Linux are included in this repo.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Blueprint modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#696053] dark:text-[#9c9282] hover:bg-black/8 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] shrink-0">
          <div className="rounded-lg border border-black/10 dark:border-[#2e2921] bg-[#f4f1ea] dark:bg-[#0e0d0b] px-3 py-2">
            <div className="font-semibold text-[#1f1c17] dark:text-[#ece6db]">Windows x64</div>
            <div className="text-[#696053] dark:text-[#9c9282]">.exe + .vst3</div>
          </div>
          <div className="rounded-lg border border-black/10 dark:border-[#2e2921] bg-[#f4f1ea] dark:bg-[#0e0d0b] px-3 py-2">
            <div className="font-semibold text-[#1f1c17] dark:text-[#ece6db]">macOS arm64</div>
            <div className="text-[#696053] dark:text-[#9c9282]">App + .vst3</div>
          </div>
          <div className="rounded-lg border border-black/10 dark:border-[#2e2921] bg-[#f4f1ea] dark:bg-[#0e0d0b] px-3 py-2">
            <div className="font-semibold text-[#1f1c17] dark:text-[#ece6db]">Linux x64</div>
            <div className="text-[#696053] dark:text-[#9c9282]">Binary + .vst3</div>
          </div>
          <div className="rounded-lg border border-black/10 dark:border-[#2e2921] bg-[#f4f1ea] dark:bg-[#0e0d0b] px-3 py-2">
            <div className="font-semibold text-[#1f1c17] dark:text-[#ece6db]">Android APK</div>
            <div className="text-[#696053] dark:text-[#9c9282]">Debug + Release</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 shrink-0">
          {NATIVE_BLUEPRINT_FILES.map((f, i) => (
            <button
              key={f.path}
              type="button"
              onClick={() => setSelectedIdx(i)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                selectedIdx === i
                  ? 'bg-[#c99249] text-[#14110c]'
                  : 'bg-black/5 dark:bg-[#23201b] text-[#574f44] dark:text-[#b4aa9a] hover:text-[#1f1c17] dark:hover:text-[#ece6db]'
              }`}
            >
              {f.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleCopy}
            className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs border border-black/12 dark:border-[#363026] text-[#1f1c17] dark:text-[#ece6db] hover:border-[#c99249]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#4c9a8d]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <div className="text-[11px] font-mono leading-snug text-[#696053] dark:text-[#9c9282] truncate shrink-0">
          {active.path}
        </div>

        <pre className="min-h-0 flex-1 overflow-auto studio-scroll rounded-xl p-4 text-xs font-mono leading-relaxed bg-[#0e0d0b] text-[#e6dfd2] border border-[#2e2921]">
          <code>{active.content}</code>
        </pre>

        <p className="text-[11px] text-[#696053] dark:text-[#9c9282] shrink-0">
          Push this repo to GitHub to run <code className="font-mono text-[#4c9a8d]">.github/workflows/native-builds.yml</code> automatically. Tag <code className="font-mono text-[#4c9a8d]">v1.0.0</code> to attach all zips and APKs to a GitHub Release.
        </p>
      </div>
    </div>
  );
}

/* ---------------- Interactive Tutorial Guide Modal ---------------- */
const TUTORIAL_STEPS = [
  {
    title: '01. Mix 2 Voices from 2 Different Countries',
    body: 'On the Instrument view, pick any nation for Voice A and any contrasting nation for Voice B across 30 countries, 50 vocal performances per nation (1,500 voices), and 40 customizable singing phrases per country (1,200 total). Browse 300 inspired cross-country pairings or customize every phrase yourself.',
  },
  {
    title: '02. Real 48 kHz / 24-bit Human WAV Samples',
    body: 'Click Generate Human WAV on either deck—or Record Both Human WAVs—to synthesize an intimate, breathing human vocal recording upsampled cleanly to 48 kHz / 24-bit stereo WAV. You can also upload your own WAV/FLAC/MP3 files or download cached WAVs directly.',
  },
  {
    title: '03. Explore the 3D Acoustic Stage',
    body: 'Switch to the Stage tab to orbit around the sound-reactive vocal sculpture. Customize shapes, reflections, and 4 stage spotlights while playing chords on the keyboard or a connected MIDI controller.',
  },
  {
    title: '04. Shape Sound on the 4-Channel Vocal Strip',
    body: 'Drag blocks to reorder the SSL-style signal chain (De-Ploser, De-Esser, Compander, 3-Band EQ, Silk EQ, DeReverb, and Vocal Rider). Use Choir & Harmony to expand up to 32 singers or lock 3 voices to 20 world scales.',
  },
  {
    title: '05. 400 Presets, 15 Spaces, AI Studio & Stem Export',
    body: 'Browse 400 ready-made presets in Library, pick from 15 acoustic transform spaces, press Dice to discover unexpected cross-country duets, or render stereo WAV stems directly for your DAW.',
  },
];

export function TutorialModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  if (!open) return null;

  const current = TUTORIAL_STEPS[step];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true" aria-label="Beginner Tutorial Guide">
      <div className="w-full max-w-lg rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#13161d] p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-mono tabular-nums text-[#d98c3f]">
              Step {step + 1} of {TUTORIAL_STEPS.length}
            </div>
            <h2 className="font-display text-xl font-semibold text-[#181715] dark:text-[#eceae4] mt-1">
              {current.title}
            </h2>
          </div>
          <button type="button" aria-label="Close Tutorial" onClick={onClose} className="p-1.5 rounded-lg hover:bg-black/8 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-[#5c5a54] dark:text-[#b2afa7]">
          {current.body}
        </p>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="px-4 py-2 rounded-lg text-xs border border-black/12 dark:border-white/15 disabled:opacity-35"
          >
            Previous
          </button>
          <div className="flex items-center gap-1.5">
            {TUTORIAL_STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${i === step ? 'w-5 bg-[#d98c3f]' : 'w-1.5 bg-black/15 dark:bg-white/20'}`}
              />
            ))}
          </div>
          {step < TUTORIAL_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#d98c3f] text-[#0c0d10]"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setStep(0);
                onClose();
              }}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#3ea69a] text-[#0c0d10]"
            >
              Start Playing
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
