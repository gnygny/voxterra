import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  GripVertical,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ChannelState, DspModuleId, StudioPatch } from '../types/audio';
import type { EngineMeterSnapshot } from '../audio/vocalEngine';
import { getVoiceById } from '../data/voices';

interface VocalStripViewProps {
  patch: StudioPatch;
  selectedChannel: 0 | 1 | 2 | 3;
  onSelectChannel: (id: 0 | 1 | 2 | 3) => void;
  onUpdateChannel: (id: 0 | 1 | 2 | 3, updater: (ch: ChannelState) => ChannelState) => void;
  onDropVoiceToChannel: (channelId: 0 | 1 | 2 | 3, voiceId: string) => void;
  onDropAudioFile: (channelId: 0 | 1 | 2 | 3, file: File) => void;
  onClearCustomSample: (channelId: 0 | 1 | 2 | 3) => void;
  onGenerateAiSample?: (channelId: 0 | 1 | 2 | 3) => void;
  generatingSampleCh?: number | null;
  meters: EngineMeterSnapshot | null;
}

const MODULE_LABELS: Record<DspModuleId, { title: string; family: string }> = {
  deploser: { title: 'De-Ploser', family: 'SSL Strip' },
  deesser: { title: 'De-Esser', family: 'SSL Strip' },
  compander: { title: 'Compander', family: 'SSL Strip' },
  eq: { title: '3-Band EQ', family: 'SSL Strip' },
  silk: { title: 'Silk EQ', family: 'Smart Tone' },
  dereverb: { title: 'DeReverb', family: 'Room Clean' },
  rider: { title: 'Vocal Rider', family: 'Auto Gain' },
};

function KnobRow({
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

export function VocalStripView({
  patch,
  selectedChannel,
  onSelectChannel,
  onUpdateChannel,
  onDropVoiceToChannel,
  onDropAudioFile,
  onClearCustomSample,
  onGenerateAiSample,
  generatingSampleCh = null,
  meters,
}: VocalStripViewProps) {
  const [dragModuleIdx, setDragModuleIdx] = useState<number | null>(null);
  const [dropTargetCh, setDropTargetCh] = useState<number | null>(null);
  const ch = patch.channels[selectedChannel];
  const activeVoice = getVoiceById(ch.voiceId);

  const moveModule = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= ch.moduleOrder.length || fromIdx === toIdx) return;
    onUpdateChannel(ch.id, (prev) => {
      const nextOrder = [...prev.moduleOrder];
      const [item] = nextOrder.splice(fromIdx, 1);
      nextOrder.splice(toIdx, 0, item);
      return { ...prev, moduleOrder: nextOrder };
    });
  };

  const handleChannelDrop = (channelId: 0 | 1 | 2 | 3, e: React.DragEvent) => {
    e.preventDefault();
    setDropTargetCh(null);
    const voiceId = e.dataTransfer.getData('text/voxterra-voice-id');
    if (voiceId) {
      onDropVoiceToChannel(channelId, voiceId);
      return;
    }
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('audio/')) {
      onDropAudioFile(channelId, file);
    }
  };

  // Build simple live SVG polyline for the Vocal Rider automation trace
  const riderHist = meters?.riderHistory[ch.id] ?? [];
  const riderPoints = riderHist
    .map((db, i) => {
      const x = (i / Math.max(1, riderHist.length - 1)) * 100;
      const y = 50 - (db / 12) * 42;
      return `${x.toFixed(1)},${Math.max(4, Math.min(96, y)).toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-6">
      {/* 4-Channel Console Mixer */}
      <section aria-label="4-Channel vocal mixer">
        <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-[#181715] dark:text-[#eceae4]">
              4-Channel Vocal Console
            </h2>
            <p className="text-sm text-[#66635c] dark:text-[#98958c]">
              Drop global voices or custom audio files directly onto any channel strip.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {patch.channels.map((channel) => {
            const voice = getVoiceById(channel.voiceId);
            const selected = channel.id === selectedChannel;
            const rmsDb = meters?.channelRmsDb[channel.id] ?? -60;
            const meterPct = Math.max(0, Math.min(100, ((rmsDb + 60) / 60) * 100));
            const riderDb = meters?.riderGainDb[channel.id] ?? 0;

            return (
              <div
                key={channel.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropTargetCh(channel.id);
                }}
                onDragLeave={() => setDropTargetCh(null)}
                onDrop={(e) => handleChannelDrop(channel.id, e)}
                className={`rounded-xl p-4 border transition-colors ${
                  dropTargetCh === channel.id
                    ? 'border-[#3ea69a] bg-[#3ea69a]/10'
                    : selected
                      ? 'border-[#d98c3f] bg-white dark:bg-[#14171f]'
                      : 'border-black/10 dark:border-white/10 bg-[#faf9f6] dark:bg-[#11131a]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => onSelectChannel(channel.id)}
                    className="text-left min-w-0 flex-1 focus-visible:outline-2 focus-visible:outline-[#d98c3f] rounded"
                  >
                    <div className="text-xs text-[#6e6b64] dark:text-[#8f8c83] truncate">
                      {channel.label} · {voice.regionLabel}
                    </div>
                    <div className="font-display text-sm font-semibold text-[#181715] dark:text-[#eceae4] truncate mt-0.5">
                      {channel.customSampleName ? channel.customSampleName : voice.name}
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`${channel.mute ? 'Unmute' : 'Mute'} ${channel.label}`}
                      onClick={() => onUpdateChannel(channel.id, (p) => ({ ...p, mute: !p.mute }))}
                      className={`w-7 h-7 rounded-md text-xs font-medium flex items-center justify-center transition-colors ${
                        channel.mute
                          ? 'bg-[#c95f4a] text-white'
                          : 'bg-black/5 dark:bg-white/8 text-[#5c5a54] dark:text-[#a6a39b] hover:text-[#181715] dark:hover:text-white'
                      }`}
                    >
                      {channel.mute ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      aria-label={`${channel.solo ? 'Unsolo' : 'Solo'} ${channel.label}`}
                      onClick={() => onUpdateChannel(channel.id, (p) => ({ ...p, solo: !p.solo }))}
                      className={`w-7 h-7 rounded-md text-xs font-semibold transition-colors ${
                        channel.solo
                          ? 'bg-[#d98c3f] text-[#0c0d10]'
                          : 'bg-black/5 dark:bg-white/8 text-[#5c5a54] dark:text-[#a6a39b] hover:text-[#181715] dark:hover:text-white'
                      }`}
                    >
                      S
                    </button>
                  </div>
                </div>

                {/* Live level & rider readout */}
                <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden mb-3">
                  <div
                    className="h-full bg-[#3ea69a] transition-[width] duration-75"
                    style={{ width: `${meterPct}%` }}
                  />
                </div>

                <div className="space-y-3">
                  <KnobRow
                    label="Level"
                    value={channel.volume * 100}
                    min={0}
                    max={125}
                    unit="%"
                    onChange={(v) => onUpdateChannel(channel.id, (p) => ({ ...p, volume: v / 100 }))}
                  />
                  <KnobRow
                    label="Pan"
                    value={channel.pan * 100}
                    min={-100}
                    max={100}
                    unit=""
                    teal
                    onChange={(v) => onUpdateChannel(channel.id, (p) => ({ ...p, pan: v / 100 }))}
                  />
                </div>

                <div className="mt-3 pt-3 border-t border-black/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono tabular-nums text-[#66635c] dark:text-[#98958c]">
                    Rider {riderDb >= 0 ? '+' : ''}
                    {riderDb.toFixed(1)} dB
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onUpdateChannel(channel.id, (p) => ({ ...p, rhythmicGate: !p.rhythmicGate }))}
                      className={`text-xs font-medium whitespace-nowrap ${
                        channel.rhythmicGate ? 'text-[#d98c3f]' : 'text-[#6e6b64] dark:text-[#8f8c83]'
                      }`}
                    >
                      {channel.rhythmicGate ? 'Gate On' : 'Gate Off'}
                    </button>
                    {onGenerateAiSample && (
                      <button
                        type="button"
                        disabled={generatingSampleCh !== null}
                        aria-label={`Generate natural AI vocal sample for ${channel.label}`}
                        onClick={() => onGenerateAiSample(channel.id)}
                        className="text-[#d98c3f] hover:underline flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                      >
                        {generatingSampleCh === channel.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        <span>{generatingSampleCh === channel.id ? 'Generating' : 'AI Vocal'}</span>
                      </button>
                    )}
                    <label className="cursor-pointer text-[#3ea69a] hover:underline flex items-center gap-1 whitespace-nowrap">
                      <Upload className="w-3 h-3" />
                      <span>Audio</span>
                      <input
                        type="file"
                        accept="audio/*"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) onDropAudioFile(channel.id, file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                {channel.customSampleName && (
                  <button
                    type="button"
                    onClick={() => onClearCustomSample(channel.id)}
                    className="mt-2 inline-flex items-center gap-1 text-xs text-[#c95f4a] hover:underline"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Revert to {voice.name}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Drag-Reorderable Signal Chain (SSL Vocalstrip 2 architecture) */}
      <section aria-label="Signal chain order" className="border-t border-black/10 dark:border-white/10 pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className="font-display text-base font-semibold text-[#181715] dark:text-[#eceae4]">
            Signal Chain · {ch.label} ({activeVoice.gender} {activeVoice.register})
          </h3>
          <span className="text-xs text-[#66635c] dark:text-[#98958c]">
            Drag blocks or use arrows to reorder processing path
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {ch.moduleOrder.map((modId, idx) => {
            const meta = MODULE_LABELS[modId];
            return (
              <div
                key={modId}
                draggable
                onDragStart={() => setDragModuleIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragModuleIdx !== null) moveModule(dragModuleIdx, idx);
                  setDragModuleIdx(null);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-black/10 dark:border-white/12 bg-white dark:bg-[#14171f] text-xs select-none"
              >
                <GripVertical className="w-3.5 h-3.5 text-[#8c8980] shrink-0" />
                <span className="font-mono tabular-nums text-[#8c8980]">{idx + 1}.</span>
                <span className="font-medium text-[#181715] dark:text-[#eceae4] whitespace-nowrap">{meta.title}</span>
                <span className="text-[#8c8980] hidden 2xl:inline whitespace-nowrap">· {meta.family}</span>
                <div className="flex items-center gap-0.5 ml-1">
                  <button
                    type="button"
                    aria-label={`Move ${meta.title} earlier`}
                    disabled={idx === 0}
                    onClick={() => moveModule(idx, idx - 1)}
                    className="p-0.5 rounded hover:bg-black/8 dark:hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${meta.title} later`}
                    disabled={idx === ch.moduleOrder.length - 1}
                    onClick={() => moveModule(idx, idx + 1)}
                    className="p-0.5 rounded hover:bg-black/8 dark:hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Processors Grid: SSL Strip + Silk Dynamic EQ + DeReverb + Vocal Rider */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* SSL Native Vocalstrip 2 Module */}
        <div className="rounded-xl p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#13161d] space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[#181715] dark:text-[#eceae4]">
                Channel Strip Dynamics & EQ
              </h3>
              <p className="text-xs text-[#66635c] dark:text-[#98958c]">
                De-Ploser · De-Esser · Compander · 3-Band Air EQ
              </p>
            </div>
            <select
              aria-label="Channel character profile"
              value={ch.character}
              onChange={(e) => onUpdateChannel(ch.id, (p) => ({ ...p, character: e.target.value as ChannelState['character'] }))}
              className="text-xs rounded-md px-2 py-1 border border-black/12 dark:border-white/15 bg-transparent text-[#181715] dark:text-[#eceae4]"
            >
              <option value="silk" className="text-black">Silk</option>
              <option value="natural" className="text-black">Natural</option>
              <option value="dark" className="text-black">Dark</option>
              <option value="edgy" className="text-black">Edgy</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
            <KnobRow
              label="De-Ploser Amount"
              value={ch.ssl.dePloserAmount}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, ssl: { ...p.ssl, dePloserAmount: v } }))}
            />
            <KnobRow
              label="De-Esser Amount"
              value={ch.ssl.deEsserAmount}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, ssl: { ...p.ssl, deEsserAmount: v } }))}
            />
            <KnobRow
              label="Comp Threshold"
              value={ch.ssl.compThreshold}
              min={-40}
              max={0}
              unit=" dB"
              teal
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, ssl: { ...p.ssl, compThreshold: v } }))}
            />
            <KnobRow
              label="Comp Ratio"
              value={ch.ssl.compRatio}
              min={1}
              max={10}
              step={0.1}
              unit=":1"
              teal
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, ssl: { ...p.ssl, compRatio: v } }))}
            />
            <KnobRow
              label="Overdrive Warmth"
              value={ch.ssl.compDrive}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, ssl: { ...p.ssl, compDrive: v } }))}
            />
            <KnobRow
              label="High-Pass Filter"
              value={ch.ssl.hpfFreq}
              min={20}
              max={320}
              unit=" Hz"
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, ssl: { ...p.ssl, hpfFreq: v } }))}
            />
            <KnobRow
              label="Boxy Notch Cut"
              value={ch.ssl.notchGain}
              min={-12}
              max={6}
              step={0.5}
              unit=" dB"
              teal
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, ssl: { ...p.ssl, notchGain: v } }))}
            />
            <KnobRow
              label="Air Shelf Sheen"
              value={ch.ssl.airGain}
              min={-6}
              max={12}
              step={0.5}
              unit=" dB"
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, ssl: { ...p.ssl, airGain: v } }))}
            />
          </div>
        </div>

        {/* Silk Smart EQ & Clarity DeReverb */}
        <div className="rounded-xl p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#13161d] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[#181715] dark:text-[#eceae4]">
                Smart EQ & DeReverb
              </h3>
              <p className="text-xs text-[#66635c] dark:text-[#98958c]">
                Dynamic resonance taming with room suppression and presence recovery
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateChannel(ch.id, (p) => ({ ...p, silk: { ...p.silk, deltaListen: !p.silk.deltaListen } }))}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                ch.silk.deltaListen
                  ? 'bg-[#d98c3f] text-[#0c0d10]'
                  : 'border border-black/12 dark:border-white/15 text-[#5c5a54] dark:text-[#a6a39b]'
              }`}
            >
              {ch.silk.deltaListen ? 'Delta Active' : 'Delta Listen'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
            <KnobRow
              label="Silk Amount"
              value={ch.silk.silkAmount}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, silk: { ...p.silk, silkAmount: v } }))}
            />
            <KnobRow
              label="Resonance Precision"
              value={ch.silk.precision}
              min={0}
              max={100}
              unit="%"
              teal
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, silk: { ...p.silk, precision: v } }))}
            />
            <KnobRow
              label="Low Mud Control"
              value={ch.silk.lowBand}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, silk: { ...p.silk, lowBand: v } }))}
            />
            <KnobRow
              label="Mid Harshness"
              value={ch.silk.midBand}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, silk: { ...p.silk, midBand: v } }))}
            />
            <KnobRow
              label="High Sibilance"
              value={ch.silk.highBand}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, silk: { ...p.silk, highBand: v } }))}
            />
            <KnobRow
              label="DeReverb Amount"
              value={ch.dereverb.amount}
              min={0}
              max={100}
              unit="%"
              teal
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, dereverb: { ...p.dereverb, amount: v } }))}
            />
            <KnobRow
              label="Presence Recovery"
              value={ch.dereverb.presence}
              min={0}
              max={100}
              unit="%"
              teal
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, dereverb: { ...p.dereverb, presence: v } }))}
            />
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-[#5c5a54] dark:text-[#a6a39b]">Room Profile</span>
              <div className="flex items-center gap-1 p-0.5 rounded-md bg-black/5 dark:bg-white/8">
                {(['singing', 'speech'] as const).map((prof) => (
                  <button
                    key={prof}
                    type="button"
                    onClick={() => onUpdateChannel(ch.id, (p) => ({ ...p, dereverb: { ...p.dereverb, profile: prof } }))}
                    className={`px-2.5 py-1 rounded text-xs capitalize ${
                      ch.dereverb.profile === prof
                        ? 'bg-white dark:bg-[#232834] text-[#181715] dark:text-white font-medium'
                        : 'text-[#66635c] dark:text-[#8f8c83]'
                    }`}
                  >
                    {prof}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Auto Vocal Rider Panel with live automation trace */}
      <section className="rounded-xl p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#13161d]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#181715] dark:text-[#eceae4]">
              Automatic Vocal Rider
            </h3>
            <p className="text-xs text-[#66635c] dark:text-[#98958c]">
              Zero-latency gain riding keeps vocals inside your target window while preserving full dynamics.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdateChannel(ch.id, (p) => ({ ...p, rider: { ...p.rider, speed: p.rider.speed === 'fast' ? 'slow' : 'fast' } }))}
              className="px-3 py-1.5 rounded-md text-xs border border-black/12 dark:border-white/15 text-[#181715] dark:text-[#eceae4]"
            >
              Response: {ch.rider.speed === 'fast' ? 'Fast' : 'Smooth'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateChannel(ch.id, (p) => ({ ...p, rider: { ...p.rider, enabled: !p.rider.enabled } }))}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                ch.rider.enabled
                  ? 'bg-[#3ea69a] text-[#0c0d10]'
                  : 'border border-black/12 dark:border-white/15 text-[#66635c] dark:text-[#98958c]'
              }`}
            >
              {ch.rider.enabled ? 'Rider On' : 'Bypassed'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
          <div className="lg:col-span-2 h-28 rounded-lg bg-[#f2f0ea] dark:bg-[#0d0f14] border border-black/8 dark:border-white/8 p-3 relative overflow-hidden">
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#3ea69a]/40" />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
              {riderPoints && (
                <polyline
                  fill="none"
                  stroke="#d98c3f"
                  strokeWidth="2.2"
                  points={riderPoints}
                />
              )}
            </svg>
            <div className="absolute top-2 left-3 text-[11px] font-mono tabular-nums text-[#66635c] dark:text-[#8f8c83]">
              +{ch.rider.rangeMaxDb} dB
            </div>
            <div className="absolute bottom-2 left-3 text-[11px] font-mono tabular-nums text-[#66635c] dark:text-[#8f8c83]">
              {ch.rider.rangeMinDb} dB
            </div>
            <div className="absolute top-2 right-3 text-xs font-mono tabular-nums text-[#181715] dark:text-[#eceae4]">
              Current: {(meters?.riderGainDb[ch.id] ?? 0) >= 0 ? '+' : ''}
              {(meters?.riderGainDb[ch.id] ?? 0).toFixed(1)} dB
            </div>
          </div>

          <div className="space-y-3">
            <KnobRow
              label="Target Level"
              value={ch.rider.targetDb}
              min={-30}
              max={-6}
              unit=" dB"
              teal
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, rider: { ...p.rider, targetDb: v } }))}
            />
            <KnobRow
              label="Music Sensitivity"
              value={ch.rider.musicSensitivity}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, rider: { ...p.rider, musicSensitivity: v } }))}
            />
            <KnobRow
              label="Pitch Shift"
              value={ch.pitchSemitones}
              min={-24}
              max={24}
              unit=" st"
              onChange={(v) => onUpdateChannel(ch.id, (p) => ({ ...p, pitchSemitones: v }))}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
