import { useMemo, useState } from 'react';
import { Heart, Search, GripVertical } from 'lucide-react';
import type { ChoirCategory, PresetCategory, RegionId, StudioPatch, VoiceGender } from '../types/audio';
import { REGIONS, VOICES } from '../data/voices';
import { PRESET_CATEGORIES } from '../data/presets';
import { filterPresets } from '../utils/dspMath';

interface LibraryPresetsViewProps {
  presets: StudioPatch[];
  activePresetId: string;
  favoriteIds: Set<string>;
  selectedChannel: 0 | 1 | 2 | 3;
  onLoadPreset: (preset: StudioPatch) => void;
  onToggleFavorite: (presetId: string) => void;
  onAssignVoice: (channelId: 0 | 1 | 2 | 3, voiceId: string) => void;
}

export function LibraryPresetsView({
  presets,
  activePresetId,
  favoriteIds,
  selectedChannel,
  onLoadPreset,
  onToggleFavorite,
  onAssignVoice,
}: LibraryPresetsViewProps) {
  const [subTab, setSubTab] = useState<'presets' | 'voices'>('presets');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<PresetCategory | 'all'>('all');
  const [region, setRegion] = useState<RegionId | 'all'>('all');
  const [choirType, setChoirType] = useState<ChoirCategory | 'all'>('all');
  const [gender, setGender] = useState<VoiceGender | 'all'>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const filteredPresets = useMemo(
    () =>
      filterPresets(presets, {
        search,
        category,
        region,
        choirType,
        gender,
        favoritesOnly,
        favoriteIds,
      }),
    [presets, search, category, region, choirType, gender, favoritesOnly, favoriteIds],
  );

  const filteredVoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return VOICES.filter((v) => {
      if (region !== 'all' && v.region !== region) return false;
      if (choirType !== 'all' && v.choirType !== choirType) return false;
      if (gender !== 'all' && v.gender !== gender) return false;
      if (q) {
        const hay = `${v.name} ${v.country} ${v.continent} ${v.language} ${v.culture} ${v.regionLabel} ${v.articulation} ${v.ornamentStyle} ${v.samplePhraseHint} ${v.gender} ${v.register}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [search, region, choirType, gender]);

  return (
    <div className="space-y-5">
      {/* Sub-navigation & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/6 w-fit">
          <button
            type="button"
            onClick={() => setSubTab('presets')}
            className={`px-4 py-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              subTab === 'presets'
                ? 'bg-white dark:bg-[#26221c] text-[#1b1916] dark:text-[#f3efe7] shadow-sm'
                : 'text-[#66635c] dark:text-[#a1998a] hover:text-[#1b1916] dark:hover:text-white'
            }`}
          >
            Presets ({presets.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('voices')}
            className={`px-4 py-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              subTab === 'voices'
                ? 'bg-white dark:bg-[#26221c] text-[#1b1916] dark:text-[#f3efe7] shadow-sm'
                : 'text-[#66635c] dark:text-[#a1998a] hover:text-[#1b1916] dark:hover:text-white'
            }`}
          >
            Global Voices ({VOICES.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex-1 min-w-[200px] sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#8c8980]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={subTab === 'presets' ? `Search ${presets.length} presets...` : `Search ${VOICES.length} voices...`}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#171512] text-[#1b1916] dark:text-[#f3efe7] placeholder:text-[#8c8980]"
            />
          </label>

          {subTab === 'presets' && (
            <button
              type="button"
              onClick={() => setFavoritesOnly((f) => !f)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs border whitespace-nowrap transition-colors ${
                favoritesOnly
                  ? 'border-[#d98c3f] bg-[#d98c3f]/15 text-[#181715] dark:text-[#eceae4]'
                  : 'border-black/12 dark:border-white/15 text-[#66635c] dark:text-[#98958c]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-[#d98c3f] text-[#d98c3f]' : ''}`} />
              <span>Favorites</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {subTab === 'presets' && (
          <select
            aria-label="Filter by preset category"
            value={category}
            onChange={(e) => setCategory(e.target.value as PresetCategory | 'all')}
            className="rounded-md px-2.5 py-1.5 border border-black/12 dark:border-white/15 bg-white dark:bg-[#171512] text-[#1b1916] dark:text-[#f3efe7]"
          >
            <option value="all" className="text-black">All Categories</option>
            {PRESET_CATEGORIES.map((c) => (
              <option key={c} value={c} className="text-black">{c}</option>
            ))}
          </select>
        )}

        <select
          aria-label="Filter by region"
          value={region}
          onChange={(e) => setRegion(e.target.value as RegionId | 'all')}
          className="rounded-md px-2.5 py-1.5 border border-black/12 dark:border-white/15 bg-white dark:bg-[#171512] text-[#1b1916] dark:text-[#f3efe7]"
        >
          <option value="all" className="text-black">All Regions</option>
          {REGIONS.map((r) => (
            <option key={r.id} value={r.id} className="text-black">{r.label}</option>
          ))}
        </select>

        <select
          aria-label="Filter by choir type"
          value={choirType}
          onChange={(e) => setChoirType(e.target.value as ChoirCategory | 'all')}
          className="rounded-md px-2.5 py-1.5 border border-black/12 dark:border-white/15 bg-white dark:bg-[#171512] text-[#1b1916] dark:text-[#f3efe7]"
        >
          <option value="all" className="text-black">All Choir Styles</option>
          <option value="ethnic" className="text-black">Ethnic</option>
          <option value="rhythmic" className="text-black">Rhythmic</option>
          <option value="harmonic" className="text-black">Harmonic</option>
          <option value="symphonic" className="text-black">Symphonic</option>
        </select>

        <select
          aria-label="Filter by voice gender"
          value={gender}
          onChange={(e) => setGender(e.target.value as VoiceGender | 'all')}
          className="rounded-md px-2.5 py-1.5 border border-black/12 dark:border-white/15 bg-white dark:bg-[#171512] text-[#1b1916] dark:text-[#f3efe7]"
        >
          <option value="all" className="text-black">All Voices (M/F/Mix)</option>
          <option value="female" className="text-black">Female</option>
          <option value="male" className="text-black">Male</option>
          <option value="mixed" className="text-black">Mixed Duet/Choir</option>
        </select>

        <span className="ml-auto font-mono tabular-nums text-[#66635c] dark:text-[#8f8c83]">
          {subTab === 'presets' ? `${filteredPresets.length} shown` : `${filteredVoices.length} shown`}
        </span>
      </div>

      {/* Cultural Spotlight Showcase Cards (using generated local photography) */}
      {subTab === 'voices' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            REGIONS.find((r) => r.id === 'morocco') ?? REGIONS[0],
            REGIONS.find((r) => r.id === 'africa') ?? REGIONS[1],
            REGIONS.find((r) => r.id === 'japan') ?? REGIONS[2],
            REGIONS.find((r) => r.id === 'andes') ?? REGIONS[3],
          ].map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRegion(region === r.id ? 'all' : r.id)}
              className={`group relative aspect-[4/3] rounded-xl overflow-hidden text-left border transition-colors ${
                region === r.id ? 'border-[#d98c3f]' : 'border-black/10 dark:border-white/10'
              }`}
            >
              <img
                src={r.image}
                alt={`${r.label} acoustic chamber`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3">
                <div className="font-display text-sm font-semibold text-white">{r.label}</div>
                <div className="text-[11px] text-white/75 line-clamp-1">{r.summary}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Results Grid */}
      {subTab === 'presets' ? (
        filteredPresets.length === 0 ? (
          <div className="rounded-xl border border-black/10 dark:border-white/10 p-10 text-center text-sm text-[#66635c] dark:text-[#8f8c83]">
            No presets match your current filters. Clear the search or switch categories.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[540px] overflow-y-auto studio-scroll pr-1">
            {filteredPresets.map((preset) => {
              const isActive = preset.id === activePresetId;
              const isFav = favoriteIds.has(preset.id);
              return (
                <div
                  key={preset.id}
                  className={`rounded-xl p-3.5 border transition-colors flex flex-col justify-between ${
                    isActive
                      ? 'border-[#c99249] bg-[#c99249]/10 dark:bg-[#c99249]/12'
                      : 'border-black/10 dark:border-white/10 bg-white dark:bg-[#171512] hover:border-black/25 dark:hover:border-white/25'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onLoadPreset(preset)}
                        className="text-left flex-1 min-w-0 focus-visible:outline-2 focus-visible:outline-[#d98c3f] rounded"
                      >
                        <div className="font-display text-sm font-semibold text-[#181715] dark:text-[#eceae4] truncate">
                          {preset.name}
                        </div>
                        <div className="text-[11px] text-[#66635c] dark:text-[#8f8c83] mt-0.5 truncate">
                          {preset.category} · {preset.choirType} · {preset.gender}
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`${isFav ? 'Remove favorite' : 'Favorite'} ${preset.name}`}
                        onClick={() => onToggleFavorite(preset.id)}
                        className="p-1 text-[#8c8980] hover:text-[#d98c3f] shrink-0"
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-[#d98c3f] text-[#d98c3f]' : ''}`} />
                      </button>
                    </div>
                    <p className="text-xs text-[#66635c] dark:text-[#98958c] mt-2 line-clamp-2">
                      {preset.description}
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-black/8 dark:border-white/8 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#66635c] dark:text-[#8f8c83]">
                    <span>{preset.choir.voices}v · {preset.master.bpm} BPM</span>
                    <button
                      type="button"
                      onClick={() => onLoadPreset(preset)}
                      className="font-sans font-medium text-[#d98c3f] hover:underline"
                    >
                      {isActive ? 'Loaded' : 'Load'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto studio-scroll pr-1">
          {filteredVoices.map((voice) => (
            <div
              key={voice.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/voxterra-voice-id', voice.id);
              }}
              className="rounded-xl p-3.5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#171512] flex flex-col justify-between gap-2.5 cursor-grab active:cursor-grabbing hover:border-[#4c9a8d]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <GripVertical className="w-3.5 h-3.5 text-[#8c8980] shrink-0" />
                    <span className="font-display text-sm font-semibold text-[#181715] dark:text-[#eceae4] truncate">
                      {voice.name}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#66635c] dark:text-[#8f8c83] mt-0.5">
                    {voice.regionLabel} · {voice.gender} {voice.register} · {voice.choirType} · {voice.ornamentStyle}
                  </div>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-[#66635c] dark:text-[#8f8c83] shrink-0">
                  {voice.bpmHint} BPM
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/8 dark:border-white/8">
                <span className="text-[11px] text-[#66635c] dark:text-[#8f8c83] truncate">
                  {voice.culture}
                </span>
                <button
                  type="button"
                  onClick={() => onAssignVoice(selectedChannel, voice.id)}
                  className="text-xs font-medium text-[#3ea69a] hover:underline whitespace-nowrap shrink-0"
                >
                  Load to Ch {selectedChannel + 1}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
