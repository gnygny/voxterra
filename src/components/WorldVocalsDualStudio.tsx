import { useMemo, useState } from 'react';
import {
  Dices,
  Download,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ChannelState,
  DualNationPairing,
  LoadedSampleMeta,
  PairingMood,
  RegionId,
  ReverbSpace,
  StudioPatch,
  VocalVoice,
} from '../types/audio';
import {
  DUAL_NATION_PAIRINGS,
  getVoiceById,
  REGION_MAP,
  REGIONS,
  REVERB_SPACES,
  VOICES,
} from '../data/voices';
import { getCountryPhrases } from '../data/countryContent';
import { getSingerPortrait } from '../data/portraits';
import { vocalEngine } from '../audio/vocalEngine';
import { equalPowerCrossfade } from '../utils/wavHiRes';
import { CountryFlag } from './CountryFlag';

interface WorldVocalsDualStudioProps {
  patch: StudioPatch;
  sampleMetas: Array<LoadedSampleMeta | null>;
  generatingSampleCh: number | null;
  generatingBoth: boolean;
  onUpdateChannel: (id: 0 | 1 | 2 | 3, updater: (ch: ChannelState) => ChannelState) => void;
  onUpdateMaster: (u: Partial<StudioPatch['master']>) => void;
  onSelectVoice: (channelId: 0 | 1 | 2 | 3, voiceId: string) => void;
  onGenerateAiSample: (channelId: 0 | 1 | 2 | 3) => void;
  onGenerateBothSamples: () => void;
  onUploadAudioFile: (channelId: 0 | 1 | 2 | 3, file: File) => void;
  onClearCustomSample: (channelId: 0 | 1 | 2 | 3) => void;
  onExportChannelWav: (channelId: 0 | 1 | 2 | 3) => void;
  onAuditionNote: (channelId: 0 | 1 | 2 | 3) => void;
  onApplyPairing: (pairing: DualNationPairing) => void;
  onDiceTwoNations: () => void;
}

const CONTINENTS = Array.from(new Set(REGIONS.map((r) => r.continent)));
const PAIRING_MOODS: PairingMood[] = [
  'Sacred',
  'Lament',
  'Cinema',
  'Ritual',
  'Ethereal',
  'Folk',
  'Rhythmic',
  'Dawn',
];

function NationDeck({
  slotLabel,
  channel,
  voice,
  sampleMeta,
  accent,
  isGenerating,
  anyGenerating,
  onSelectVoice,
  onUpdateChannel,
  onGenerateAiSample,
  onUploadAudioFile,
  onClearCustomSample,
  onExportChannelWav,
  onAuditionNote,
}: {
  slotLabel: string;
  channel: ChannelState;
  voice: VocalVoice;
  sampleMeta: LoadedSampleMeta | null;
  accent: 'brass' | 'teal';
  isGenerating: boolean;
  anyGenerating: boolean;
  onSelectVoice: (voiceId: string) => void;
  onUpdateChannel: (updater: (ch: ChannelState) => ChannelState) => void;
  onGenerateAiSample: () => void;
  onUploadAudioFile: (file: File) => void;
  onClearCustomSample: () => void;
  onExportChannelWav: () => void;
  onAuditionNote: () => void;
}) {
  const regionMeta = REGION_MAP[voice.region];
  const voicesInCountry = useMemo(
    () => VOICES.filter((v) => v.region === voice.region),
    [voice.region],
  );
  const countryPhrases = useMemo(
    () => getCountryPhrases(voice.region),
    [voice.region],
  );
  const peaks = useMemo(
    () => vocalEngine.getWaveformPeaks(channel.id, voice.id, 68),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [channel.id, voice.id, sampleMeta?.source, sampleMeta?.durationSec, sampleMeta?.peakDb, sampleMeta?.label],
  );

  const portraitSrc = getSingerPortrait(voice.region, voice.gender);
  const activePhrase =
    channel.customPhrase !== undefined && channel.customPhrase !== null
      ? channel.customPhrase
      : voice.samplePhraseHint;
  const isCustomPhrase =
    channel.customPhrase !== undefined &&
    channel.customPhrase !== null &&
    channel.customPhrase !== voice.samplePhraseHint;
  const phrasePresetMatch = countryPhrases.includes(activePhrase) ? activePhrase : '__custom__';

  const barColor = accent === 'brass' ? '#c99249' : '#4c9a8d';
  const accentText = accent === 'brass' ? 'text-[#c99249]' : 'text-[#4c9a8d]';
  const accentBg = accent === 'brass' ? 'bg-[#c99249]' : 'bg-[#4c9a8d]';
  const isHiRes =
    sampleMeta && (sampleMeta.source === 'hires-ai' || sampleMeta.source === 'user-upload');

  const handleCountryChange = (nextRegion: RegionId) => {
    const candidates = VOICES.filter((v) => v.region === nextRegion);
    const sameArticulation = candidates.find((v) => v.articulation === voice.articulation);
    const nextVoice = sameArticulation ?? candidates[0];
    onUpdateChannel((ch) => ({ ...ch, customPhrase: null }));
    onSelectVoice(nextVoice.id);
  };

  return (
    <article className="relative rounded-2xl overflow-hidden border border-black/12 dark:border-white/10 bg-[#171512] text-[#f3efe7] flex flex-col justify-between min-h-[430px]">
      {/* Editorial acoustic backdrop photograph with deep legibility scrim */}
      <img
        src={regionMeta.image}
        alt={`${regionMeta.country} acoustic space`}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-48"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#12100d]/84 via-[#12100d]/86 to-[#100e0b]/97" />

      <div className="relative z-10 p-4 flex-1 flex flex-col justify-between gap-3.5">
        {/* Top Row: Editorial singer portrait + Country flag/title + Audition/Mute */}
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              {/* Woman or Man Portrait matching the selected country & gender */}
              <div className="relative w-[64px] h-[84px] sm:w-[70px] sm:h-[92px] rounded-xl overflow-hidden border border-white/20 bg-gradient-to-br from-[#2a241d] to-[#14110d] shrink-0">
                <img
                  src={portraitSrc}
                  alt={`${regionMeta.country} ${voice.gender === 'male' ? 'man' : 'woman'} vocalist portrait`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>

              <div className="min-w-0 pt-0.5">
                <div className="text-[11px] tracking-wide text-[#cbc4b6] flex items-center gap-1.5">
                  <span className={accentText}>{slotLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{regionMeta.continent}</span>
                </div>

                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <CountryFlag region={voice.region} country={regionMeta.country} size="md" />
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-white truncate">
                    {regionMeta.country}
                  </h2>
                </div>

                <p className="text-xs text-[#cbc4b6] truncate mt-0.5">
                  {regionMeta.language} · {voice.gender} {voice.register} · {voice.ornamentStyle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label={`Audition ${regionMeta.country} voice`}
                onClick={onAuditionNote}
                className="w-8 h-8 rounded-lg border border-white/20 bg-black/40 hover:bg-black/65 flex items-center justify-center text-white"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
              </button>
              <button
                type="button"
                aria-label={`${channel.mute ? 'Unmute' : 'Mute'} ${slotLabel}`}
                onClick={() => onUpdateChannel((ch) => ({ ...ch, mute: !ch.mute }))}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                  channel.mute
                    ? 'border-[#c95f4a] bg-[#c95f4a] text-white'
                    : 'border-white/20 bg-black/40 text-[#ded8cc] hover:text-white'
                }`}
              >
                {channel.mute ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Country & 50 Vocal Performance Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#bdb5a6]">Country / Nation (30)</span>
              <select
                aria-label={`${slotLabel} country`}
                value={voice.region}
                onChange={(e) => handleCountryChange(e.target.value as RegionId)}
                className="w-full px-3 py-2 rounded-lg text-xs border border-white/20 bg-[#1a1713]/92 text-white"
              >
                {CONTINENTS.map((cont) => (
                  <optgroup key={cont} label={cont}>
                    {REGIONS.filter((r) => r.continent === cont).map((r) => (
                      <option key={r.id} value={r.id} className="text-black bg-white">
                        {r.country === r.label ? r.country : `${r.country} — ${r.label}`}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#bdb5a6]">
                Vocal Performance ({voicesInCountry.length})
              </span>
              <select
                aria-label={`${slotLabel} voice performance`}
                value={voice.id}
                onChange={(e) => {
                  onUpdateChannel((ch) => ({ ...ch, customPhrase: null }));
                  onSelectVoice(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-lg text-xs border border-white/20 bg-[#1a1713]/92 text-white"
              >
                {voicesInCountry.map((v) => (
                  <option key={v.id} value={v.id} className="text-black bg-white">
                    {v.name} ({v.gender})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Hi-Res WAV Sample Waveform Display */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#cbc4b6]">
            <span className="truncate font-mono tabular-nums">
              {isHiRes
                ? `${Math.round(sampleMeta.sampleRate / 1000)} kHz · ${sampleMeta.bitDepth}-bit ${sampleMeta.channels === 2 ? 'Stereo' : 'Mono'} WAV · ${sampleMeta.durationSec}s`
                : 'Organic studio phrase · 48 kHz ready'}
            </span>
            {isHiRes && (
              <button
                type="button"
                onClick={onClearCustomSample}
                className="inline-flex items-center gap-1 text-[#e09d8b] hover:underline shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset WAV</span>
              </button>
            )}
          </div>

          <div
            className="h-16 rounded-xl border border-white/12 bg-black/45 px-3 py-2 flex items-center gap-[2px]"
            aria-label={`${regionMeta.country} audio waveform`}
          >
            {peaks.map((amp, i) => (
              <span
                key={i}
                className="flex-1 rounded-full transition-transform duration-150"
                style={{
                  height: `${Math.max(10, Math.round(amp * 100))}%`,
                  backgroundColor: isHiRes ? barColor : 'rgba(232,226,214,0.42)',
                }}
              />
            ))}
          </div>

          {/* Customizable Phrase Editor + 40 Country Phrases Dropdown */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.15fr] gap-2 pt-0.5">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#bdb5a6]">
                {regionMeta.country} Phrases ({countryPhrases.length})
              </span>
              <select
                aria-label={`${slotLabel} suggested phrases`}
                value={phrasePresetMatch}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val !== '__custom__') {
                    onUpdateChannel((ch) => ({ ...ch, customPhrase: val }));
                  }
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-white/18 bg-[#1a1713]/92 text-white"
              >
                {phrasePresetMatch === '__custom__' && (
                  <option value="__custom__" className="text-black bg-white">
                    Custom phrase
                  </option>
                )}
                {countryPhrases.map((p, idx) => (
                  <option key={p} value={p} className="text-black bg-white">
                    {idx + 1}. {p}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#bdb5a6]">
                <span>Custom Phrase</span>
                {isCustomPhrase && (
                  <button
                    type="button"
                    onClick={() => onUpdateChannel((ch) => ({ ...ch, customPhrase: null }))}
                    className="text-[#c99249] hover:underline"
                  >
                    Default
                  </button>
                )}
              </div>
              <input
                type="text"
                aria-label={`${slotLabel} custom singing phrase`}
                value={activePhrase}
                onChange={(e) => onUpdateChannel((ch) => ({ ...ch, customPhrase: e.target.value }))}
                placeholder="Type syllables or lyrics to sing..."
                className="w-full px-2.5 py-1.5 rounded-lg text-xs italic border border-white/18 bg-black/45 text-[#f3efe7] placeholder:text-[#8c8578]"
              />
            </label>
          </div>
        </div>

        {/* Sample Actions: Generate Real Human WAV / Upload / Export */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={anyGenerating}
            onClick={onGenerateAiSample}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-[#11100d] ${accentBg} hover:opacity-90 disabled:opacity-55 whitespace-nowrap`}
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{isGenerating ? 'Recording WAV...' : isHiRes ? 'Re-record Human WAV' : 'Generate Human WAV'}</span>
          </button>

          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs border border-white/20 bg-black/35 hover:border-white/45 text-[#ece6da] whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload WAV</span>
            <input
              type="file"
              accept="audio/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadAudioFile(file);
                e.target.value = '';
              }}
            />
          </label>

          <button
            type="button"
            aria-label={`Download ${regionMeta.country} hi-res 48kHz 24-bit WAV`}
            onClick={onExportChannelWav}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs border border-white/20 bg-black/35 hover:border-white/45 text-[#ece6da] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>WAV</span>
          </button>
        </div>

        {/* Fine Acoustic Shaping Controls */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2.5 border-t border-white/12 text-xs">
          <label className="space-y-1">
            <div className="flex justify-between text-[#cbc4b6]">
              <span>Level</span>
              <span className="font-mono tabular-nums text-white">{Math.round(channel.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={125}
              value={Math.round(channel.volume * 100)}
              onChange={(e) => onUpdateChannel((ch) => ({ ...ch, volume: Number(e.target.value) / 100 }))}
              className={`w-full studio-slider ${accent === 'teal' ? 'studio-slider-teal' : ''}`}
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between text-[#cbc4b6]">
              <span>Pan</span>
              <span className="font-mono tabular-nums text-white">{Math.round(channel.pan * 100)}</span>
            </div>
            <input
              type="range"
              min={-100}
              max={100}
              value={Math.round(channel.pan * 100)}
              onChange={(e) => onUpdateChannel((ch) => ({ ...ch, pan: Number(e.target.value) / 100 }))}
              className={`w-full studio-slider ${accent === 'teal' ? 'studio-slider-teal' : ''}`}
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between text-[#cbc4b6]">
              <span>Pitch</span>
              <span className="font-mono tabular-nums text-white">
                {channel.pitchSemitones >= 0 ? `+${channel.pitchSemitones}` : channel.pitchSemitones} st
              </span>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              value={channel.pitchSemitones}
              onChange={(e) => onUpdateChannel((ch) => ({ ...ch, pitchSemitones: Number(e.target.value) }))}
              className={`w-full studio-slider ${accent === 'teal' ? 'studio-slider-teal' : ''}`}
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between text-[#cbc4b6]">
              <span>Formant</span>
              <span className="font-mono tabular-nums text-white">
                {channel.formantShift >= 0 ? `+${channel.formantShift}` : channel.formantShift}
              </span>
            </div>
            <input
              type="range"
              min={-8}
              max={8}
              value={channel.formantShift}
              onChange={(e) => onUpdateChannel((ch) => ({ ...ch, formantShift: Number(e.target.value) }))}
              className={`w-full studio-slider ${accent === 'teal' ? 'studio-slider-teal' : ''}`}
            />
          </label>
        </div>
      </div>
    </article>
  );
}

export function WorldVocalsDualStudio({
  patch,
  sampleMetas,
  generatingSampleCh,
  generatingBoth,
  onUpdateChannel,
  onUpdateMaster,
  onSelectVoice,
  onGenerateAiSample,
  onGenerateBothSamples,
  onUploadAudioFile,
  onClearCustomSample,
  onExportChannelWav,
  onAuditionNote,
  onApplyPairing,
  onDiceTwoNations,
}: WorldVocalsDualStudioProps) {
  const [pairSearch, setPairSearch] = useState('');
  const [pairCountry, setPairCountry] = useState<RegionId | 'all'>('all');
  const [pairMood, setPairMood] = useState<PairingMood | 'all'>('all');
  const [visibleCount, setVisibleCount] = useState(12);

  const chA = patch.channels[0];
  const chB = patch.channels[1];
  const voiceA = getVoiceById(chA.voiceId);
  const voiceB = getVoiceById(chB.voiceId);
  const metaA = REGION_MAP[voiceA.region];
  const metaB = REGION_MAP[voiceB.region];

  const dualBlend = patch.master.dualBlend ?? 0.5;
  const { gainA, gainB } = equalPowerCrossfade(dualBlend);
  const pctA = Math.round((gainA / (gainA + gainB)) * 100);
  const pctB = 100 - pctA;

  const activeSpace =
    REVERB_SPACES.find((s) => s.id === patch.master.reverbSpace) ?? REVERB_SPACES[1];
  const anyGenerating = generatingBoth || generatingSampleCh !== null;

  const filteredPairings = useMemo(() => {
    const q = pairSearch.trim().toLowerCase();
    return DUAL_NATION_PAIRINGS.filter((pair) => {
      if (pairMood !== 'all' && pair.mood !== pairMood) return false;
      if (pairCountry !== 'all') {
        const regA = pair.regionA ?? getVoiceById(pair.voiceAId).region;
        const regB = pair.regionB ?? getVoiceById(pair.voiceBId).region;
        if (regA !== pairCountry && regB !== pairCountry) return false;
      }
      if (q) {
        const hay = `${pair.title} ${pair.subtitle} ${pair.mood ?? ''} ${pair.reverbSpace}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pairSearch, pairCountry, pairMood]);

  const shownPairings = filteredPairings.slice(0, visibleCount);

  const handleRandomPairing = () => {
    const pool = filteredPairings.length > 0 ? filteredPairings : DUAL_NATION_PAIRINGS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    onApplyPairing(pick);
  };

  return (
    <section aria-label="Dual-nation human vocal instrument" className="space-y-4">
      {/* Calm editorial title strip */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-[#6f695e] dark:text-[#a1998a]">
            Dual-Nation Vocal Instrument · 30 countries · {VOICES.length.toLocaleString()} performances · 1,200 phrases · {DUAL_NATION_PAIRINGS.length} pairings
          </p>
          <div className="flex items-center gap-2.5 flex-wrap">
            <CountryFlag region={voiceA.region} country={metaA.country} size="md" />
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1b1916] dark:text-[#f3efe7]">
              {metaA.country} × {metaB.country}
            </h2>
            <CountryFlag region={voiceB.region} country={metaB.country} size="md" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onDiceTwoNations}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-black/14 dark:border-white/15 hover:border-[#c99249] text-[#1b1916] dark:text-[#f3efe7] whitespace-nowrap"
          >
            <Dices className="w-3.5 h-3.5 text-[#c99249]" />
            <span>Mix 2 Random Countries</span>
          </button>

          <button
            type="button"
            disabled={anyGenerating}
            onClick={onGenerateBothSamples}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#c99249] text-[#11100d] hover:opacity-90 disabled:opacity-55 whitespace-nowrap"
          >
            {generatingBoth ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{generatingBoth ? 'Recording Pair...' : 'Record Both Human WAVs'}</span>
          </button>
        </div>
      </div>

      {/* Main 3-Column Dual-Nation Instrument Deck */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_284px_1fr] gap-4 items-stretch">
        <NationDeck
          slotLabel="Voice A"
          channel={chA}
          voice={voiceA}
          sampleMeta={sampleMetas[0] ?? null}
          accent="brass"
          isGenerating={generatingSampleCh === 0 || generatingBoth}
          anyGenerating={anyGenerating}
          onSelectVoice={(id) => onSelectVoice(0, id)}
          onUpdateChannel={(u) => onUpdateChannel(0, u)}
          onGenerateAiSample={() => onGenerateAiSample(0)}
          onUploadAudioFile={(f) => onUploadAudioFile(0, f)}
          onClearCustomSample={() => onClearCustomSample(0)}
          onExportChannelWav={() => onExportChannelWav(0)}
          onAuditionNote={() => onAuditionNote(0)}
        />

        {/* Center Bridge: Cross-Country Blend, Morph, Cloud, Humanize & 15 Spaces */}
        <div className="rounded-2xl border border-black/12 dark:border-white/10 bg-[#faf7f1] dark:bg-[#161411] p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-base font-semibold text-[#1b1916] dark:text-[#f3efe7]">
                Cross-Country Blend
              </h3>
              <p className="text-xs text-[#6f695e] dark:text-[#9c9485] mt-0.5">
                Equal-power stereo crossfade between both nations.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-[#c99249] truncate max-w-[46%]">{pctA}% {metaA.country}</span>
                <span className="text-[#4c9a8d] truncate max-w-[46%] text-right">{pctB}% {metaB.country}</span>
              </div>
              <input
                type="range"
                aria-label="Blend balance between Country A and Country B"
                min={0}
                max={1}
                step={0.01}
                value={dualBlend}
                onChange={(e) => onUpdateMaster({ dualBlend: parseFloat(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div className="space-y-3 pt-3 border-t border-black/8 dark:border-white/10 text-xs">
              <label className="block space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#5c574d] dark:text-[#aba394]">Spectral Morph</span>
                  <span className="font-mono tabular-nums text-[#1b1916] dark:text-[#f3efe7]">
                    {Math.round((patch.master.morphAmount ?? 0.35) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={patch.master.morphAmount ?? 0.35}
                  onChange={(e) => onUpdateMaster({ morphAmount: parseFloat(e.target.value) })}
                  className="w-full studio-slider"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#5c574d] dark:text-[#aba394]">Breath & Humanize</span>
                  <span className="font-mono tabular-nums text-[#1b1916] dark:text-[#f3efe7]">
                    {Math.round((patch.master.humanize ?? 0.85) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={patch.master.humanize ?? 0.85}
                  onChange={(e) => onUpdateMaster({ humanize: parseFloat(e.target.value) })}
                  className="w-full studio-slider studio-slider-teal"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#5c574d] dark:text-[#aba394]">Cloud Shimmer</span>
                  <span className="font-mono tabular-nums text-[#1b1916] dark:text-[#f3efe7]">
                    {Math.round((patch.master.cloudAmount ?? 0.3) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={patch.master.cloudAmount ?? 0.3}
                  onChange={(e) => onUpdateMaster({ cloudAmount: parseFloat(e.target.value) })}
                  className="w-full studio-slider"
                />
              </label>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-black/8 dark:border-white/10">
            <label className="block space-y-1 text-xs">
              <span className="text-[#5c574d] dark:text-[#aba394]">Acoustic Space Transform</span>
              <select
                aria-label="Center console acoustic transform space"
                value={patch.master.reverbSpace}
                onChange={(e) => onUpdateMaster({ reverbSpace: e.target.value as ReverbSpace })}
                className="w-full px-3 py-2 rounded-lg text-xs border border-black/14 dark:border-white/15 bg-white dark:bg-[#0e0d0b] text-[#1b1916] dark:text-[#f3efe7]"
              >
                {REVERB_SPACES.map((space) => (
                  <option key={space.id} value={space.id} className="text-black bg-white">
                    {space.label}
                  </option>
                ))}
              </select>
              <span className="block text-[11px] text-[#787266] dark:text-[#968e80]">
                {activeSpace.character}
              </span>
            </label>

            <label className="block space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5c574d] dark:text-[#aba394]">Space Mix</span>
                <span className="font-mono tabular-nums text-[#1b1916] dark:text-[#f3efe7]">
                  {Math.round(patch.master.reverbMix * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.9}
                step={0.01}
                value={patch.master.reverbMix}
                onChange={(e) => onUpdateMaster({ reverbMix: parseFloat(e.target.value) })}
                className="w-full studio-slider studio-slider-teal"
              />
            </label>
          </div>
        </div>

        <NationDeck
          slotLabel="Voice B"
          channel={chB}
          voice={voiceB}
          sampleMeta={sampleMetas[1] ?? null}
          accent="teal"
          isGenerating={generatingSampleCh === 1 || generatingBoth}
          anyGenerating={anyGenerating}
          onSelectVoice={(id) => onSelectVoice(1, id)}
          onUpdateChannel={(u) => onUpdateChannel(1, u)}
          onGenerateAiSample={() => onGenerateAiSample(1)}
          onUploadAudioFile={(f) => onUploadAudioFile(1, f)}
          onClearCustomSample={() => onClearCustomSample(1)}
          onExportChannelWav={() => onExportChannelWav(1)}
          onAuditionNote={() => onAuditionNote(1)}
        />
      </div>

      {/* Optional Supporting Layers (Drone & Texture underneath Dual-Nation Duet) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-black/10 dark:border-white/10 bg-[#faf7f1] dark:bg-[#161411] text-xs">
        <span className="text-[#5c574d] dark:text-[#a1998a]">
          Underlying Ensemble Layers (optional drones & textures):
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {([2, 3] as const).map((idx) => {
            const c = patch.channels[idx];
            const v = getVoiceById(c.voiceId);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onUpdateChannel(idx, (prev) => ({ ...prev, mute: !prev.mute }))}
                className={`px-3 py-1.5 rounded-lg border transition-colors whitespace-nowrap ${
                  !c.mute
                    ? 'border-[#c99249] bg-[#c99249]/15 text-[#1b1916] dark:text-[#f3efe7] font-medium'
                    : 'border-black/12 dark:border-white/15 text-[#6f695e] dark:text-[#968e80]'
                }`}
              >
                {idx === 2 ? 'Layer C' : 'Layer D'} · {REGION_MAP[v.region].country} {c.mute ? '(Off)' : '(On)'}
              </button>
            );
          })}
        </div>
      </div>

      {/* 300 Curated Inspired Cross-Country Pairings */}
      <div className="space-y-3 pt-1">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h3 className="font-display text-base font-semibold text-[#1b1916] dark:text-[#f3efe7]">
              Inspired Cross-Country Pairings ({DUAL_NATION_PAIRINGS.length})
            </h3>
            <span className="text-xs font-mono tabular-nums text-[#6f695e] dark:text-[#968e80]">
              {filteredPairings.length} matching
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="relative min-w-[180px] flex-1 sm:flex-none sm:w-52">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8c8578]" />
              <input
                type="text"
                aria-label="Search inspired cross-country pairings"
                value={pairSearch}
                onChange={(e) => {
                  setPairSearch(e.target.value);
                  setVisibleCount(12);
                }}
                placeholder="Search 300 pairings..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#171512] text-[#1b1916] dark:text-[#f3efe7] placeholder:text-[#8c8578]"
              />
            </label>

            <select
              aria-label="Filter pairings by country"
              value={pairCountry}
              onChange={(e) => {
                setPairCountry(e.target.value as RegionId | 'all');
                setVisibleCount(12);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#171512] text-[#1b1916] dark:text-[#f3efe7]"
            >
              <option value="all" className="text-black bg-white">All Countries</option>
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id} className="text-black bg-white">
                  {r.country}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter pairings by mood"
              value={pairMood}
              onChange={(e) => {
                setPairMood(e.target.value as PairingMood | 'all');
                setVisibleCount(12);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#171512] text-[#1b1916] dark:text-[#f3efe7]"
            >
              <option value="all" className="text-black bg-white">All Moods</option>
              {PAIRING_MOODS.map((m) => (
                <option key={m} value={m} className="text-black bg-white">
                  {m}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRandomPairing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-black/12 dark:border-white/15 hover:border-[#c99249] text-[#1b1916] dark:text-[#f3efe7] whitespace-nowrap"
            >
              <Dices className="w-3.5 h-3.5 text-[#c99249]" />
              <span>Random Preset</span>
            </button>
          </div>
        </div>

        {shownPairings.length === 0 ? (
          <div className="rounded-xl border border-black/10 dark:border-white/10 p-6 text-center text-xs text-[#6f695e] dark:text-[#968e80]">
            No pairings match your filters. Try clearing the search or choosing another country.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {shownPairings.map((pair) => {
              const active = chA.voiceId === pair.voiceAId && chB.voiceId === pair.voiceBId;
              const regA = pair.regionA ?? getVoiceById(pair.voiceAId).region;
              const regB = pair.regionB ?? getVoiceById(pair.voiceBId).region;
              return (
                <button
                  key={pair.id}
                  type="button"
                  onClick={() => onApplyPairing(pair)}
                  className={`text-left p-3.5 rounded-xl border transition-colors ${
                    active
                      ? 'border-[#c99249] bg-[#c99249]/12 dark:bg-[#c99249]/15'
                      : 'border-black/10 dark:border-white/10 bg-[#faf7f1] dark:bg-[#161411] hover:border-[#c99249]/60'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CountryFlag region={regA} country={REGION_MAP[regA].country} size="sm" />
                    <span className="font-display text-sm font-semibold text-[#1b1916] dark:text-[#f3efe7] truncate">
                      {pair.title}
                    </span>
                    <CountryFlag region={regB} country={REGION_MAP[regB].country} size="sm" className="ml-auto" />
                  </div>
                  <p className="text-xs text-[#6f695e] dark:text-[#9c9485] mt-1.5 line-clamp-2">
                    {pair.subtitle}
                  </p>
                  <div className="mt-2.5 text-[11px] font-mono tabular-nums text-[#787266] dark:text-[#948c7e] truncate">
                    {pair.mood ? `${pair.mood} · ` : ''}
                    {REVERB_SPACES.find((s) => s.id === pair.reverbSpace)?.label} · {pair.bpm} BPM
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {filteredPairings.length > visibleCount && (
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 24)}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-black/14 dark:border-white/15 hover:border-[#c99249] text-[#1b1916] dark:text-[#f3efe7] whitespace-nowrap"
            >
              Show 24 more ({filteredPairings.length - visibleCount} remaining)
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(filteredPairings.length)}
              className="px-4 py-2 rounded-lg text-xs text-[#6f695e] dark:text-[#a1998a] hover:text-[#1b1916] dark:hover:text-white whitespace-nowrap"
            >
              Show all {filteredPairings.length}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
