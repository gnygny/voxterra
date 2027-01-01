import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Code2,
  Dices,
  Download,
  Moon,
  Piano,
  Sparkles,
  Sun,
} from 'lucide-react';
import type {
  AiPatchResponse,
  ChannelState,
  ChoirMultiplierConfig,
  DualNationPairing,
  LoadedSampleMeta,
  MidiDeviceSummary,
  ReverbSpace,
  SelfVoiceEmotionConfig,
  StudioPatch,
  TriVoxConfig,
  VisualizerShape,
} from './types/audio';
import { INITIAL_PATCH, PRESETS } from './data/presets';
import { getVoiceById, REGION_MAP, REGIONS, REVERB_SPACES, VOICES } from './data/voices';
import { getCountryPhrases } from './data/countryContent';
import { midiToName } from './data/scales';
import { randomizePatch, type DiceScope } from './utils/dspMath';
import { vocalEngine, type EngineMeterSnapshot } from './audio/vocalEngine';
import { getChannelDefaultsForVoice } from './audio/vocalSynth';
import { midiService } from './audio/midiService';
import { WorldVocalsDualStudio } from './components/WorldVocalsDualStudio';
import { Stage3D } from './components/Stage3D';
import { VocalStripView } from './components/VocalStripView';
import { ChoirHarmonyView } from './components/ChoirHarmonyView';
import { LibraryPresetsView } from './components/LibraryPresetsView';
import { PlayableKeyboard } from './components/PlayableKeyboard';
import {
  AiStudioModal,
  ExportStemsModal,
  MidiModal,
  NativeBlueprintModal,
  TutorialModal,
} from './components/ModalsAndDrawers';

type ActiveTab = 'instrument' | 'stage' | 'mixer' | 'choir' | 'library';

const KEYBOARD_MAP: Record<string, number> = {
  a: 0,
  w: 1,
  s: 2,
  e: 3,
  d: 4,
  f: 5,
  t: 6,
  g: 7,
  y: 8,
  h: 9,
  u: 10,
  j: 11,
  k: 12,
  o: 13,
  l: 14,
};

const STORAGE_FAVS = 'voxterra_favorites_v1';
const STORAGE_THEME = 'voxterra_theme_v1';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  const [tab, setTab] = useState<ActiveTab>('instrument');
  const [patch, setPatch] = useState<StudioPatch>(INITIAL_PATCH);
  const [selectedChannel, setSelectedChannel] = useState<0 | 1 | 2 | 3>(0);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FAVS);
      return raw ? new Set(JSON.parse(raw) as string[]) : new Set(['preset-001', 'preset-041']);
    } catch {
      return new Set(['preset-001']);
    }
  });

  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());
  const [phrasePlaying, setPhrasePlaying] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [micActive, setMicActive] = useState(false);
  const [diceScope, setDiceScope] = useState<DiceScope>('all');
  const [generatingSampleCh, setGeneratingSampleCh] = useState<number | null>(null);
  const [generatingBoth, setGeneratingBoth] = useState(false);
  const [sampleMetas, setSampleMetas] = useState<Array<LoadedSampleMeta | null>>([null, null, null, null]);

  // Modals
  const [aiOpen, setAiOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [midiOpen, setMidiOpen] = useState(false);
  const [blueprintOpen, setBlueprintOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  // MIDI state
  const [midiDevices, setMidiDevices] = useState<MidiDeviceSummary[]>([]);
  const [midiStatus, setMidiStatus] = useState(
    midiService.supported
      ? 'Click Scan MIDI Devices to connect hardware keyboards and pads.'
      : 'Web MIDI is not available in this browser; use touch or computer keys.',
  );
  const [lastMidiNote, setLastMidiNote] = useState<string | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  // Meter polling (throttled ~10Hz for React UI; 3D canvas reads ref at 60fps with zero React re-renders)
  const metersRef = useRef<EngineMeterSnapshot | null>(null);
  const [metersUi, setMetersUi] = useState<EngineMeterSnapshot | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      const snap = vocalEngine.sampleMeters();
      metersRef.current = snap;
      if (tab === 'mixer') {
        setMetersUi(snap);
      }
    }, 100);
    return () => clearInterval(id);
  }, [tab]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_THEME, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  // Sync audio engine whenever patch updates
  useEffect(() => {
    vocalEngine.applyPatch(patch);
  }, [patch]);

  // Persist favorites
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FAVS, JSON.stringify(Array.from(favoriteIds)));
    } catch {
      // Ignore storage errors
    }
  }, [favoriteIds]);

  const handleNoteOn = useCallback((midi: number, velocity = 0.85) => {
    vocalEngine.noteOn(midi, velocity);
    setActiveNotes((prev) => {
      const next = new Set(prev);
      next.add(midi);
      return next;
    });
  }, []);

  const handleNoteOff = useCallback((midi: number) => {
    if (!patch.master.sustain) {
      vocalEngine.noteOff(midi);
    }
    setActiveNotes((prev) => {
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
  }, [patch.master.sustain]);

  const handlePanic = useCallback(() => {
    vocalEngine.panicAllOff();
    setPhrasePlaying(false);
    setActiveNotes(new Set());
  }, []);

  // Computer keyboard polyphonic playing (A–L keys)
  useEffect(() => {
    const held = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (k in KEYBOARD_MAP && !held.has(k)) {
        held.add(k);
        const midi = (patch.master.octave + 1) * 12 + KEYBOARD_MAP[k];
        handleNoteOn(midi, 0.86);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k in KEYBOARD_MAP && held.has(k)) {
        held.delete(k);
        const midi = (patch.master.octave + 1) * 12 + KEYBOARD_MAP[k];
        handleNoteOff(midi);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [patch.master.octave, handleNoteOn, handleNoteOff]);

  const updateChannel = useCallback(
    (id: 0 | 1 | 2 | 3, updater: (ch: ChannelState) => ChannelState) => {
      setPatch((prev) => {
        const channels = [...prev.channels] as StudioPatch['channels'];
        channels[id] = updater(channels[id]);
        return { ...prev, channels };
      });
    },
    [],
  );

  const updateMaster = useCallback((u: Partial<StudioPatch['master']>) => {
    setPatch((prev) => ({ ...prev, master: { ...prev.master, ...u } }));
  }, []);

  const updateChoir = useCallback((u: Partial<ChoirMultiplierConfig>) => {
    setPatch((prev) => ({ ...prev, choir: { ...prev.choir, ...u } }));
  }, []);

  const updateTriVox = useCallback((u: Partial<TriVoxConfig>) => {
    setPatch((prev) => ({ ...prev, trivox: { ...prev.trivox, ...u } }));
  }, []);

  const updateSelfVoice = useCallback((u: Partial<SelfVoiceEmotionConfig>) => {
    setPatch((prev) => ({ ...prev, selfVoice: { ...prev.selfVoice, ...u } }));
  }, []);

  const handleTogglePhrase = useCallback(() => {
    if (phrasePlaying) {
      vocalEngine.stopPhrase();
      setPhrasePlaying(false);
    } else {
      setPhrasePlaying(true);
      vocalEngine.startPhrase((midi) => {
        if (midi !== null) {
          setActiveNotes(new Set([midi]));
        }
      });
    }
  }, [phrasePlaying]);

  const handleDice = useCallback(() => {
    const next = randomizePatch(patch, diceScope);
    setPatch(next);
    showToast(`Randomized ${diceScope === 'all' ? 'full patch' : diceScope}`);
  }, [patch, diceScope, showToast]);

  const handleLoadPreset = useCallback(
    (preset: StudioPatch) => {
      setPatch(JSON.parse(JSON.stringify(preset)));
      showToast(`Loaded "${preset.name}"`);
    },
    [showToast],
  );

  const handleToggleFavorite = useCallback((presetId: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(presetId)) next.delete(presetId);
      else next.add(presetId);
      return next;
    });
  }, []);

  const syncMeta = useCallback((channelId: 0 | 1 | 2 | 3, meta: LoadedSampleMeta | null) => {
    setSampleMetas((prev) => {
      const next = [...prev];
      next[channelId] = meta;
      return next;
    });
  }, []);

  const handleAssignVoice = useCallback(
    (channelId: 0 | 1 | 2 | 3, voiceId: string) => {
      const voice = getVoiceById(voiceId);
      const defaults = getChannelDefaultsForVoice(voice);
      vocalEngine.stopChannelVoices(channelId);
      vocalEngine.clearCustomSample(channelId);
      syncMeta(channelId, null);
      updateChannel(channelId, (ch) => ({
        ...ch,
        voiceId: voice.id,
        customSampleName: null,
        mute: false,
        attack: defaults.attack,
        release: defaults.release,
        rhythmicGate: defaults.rhythmicGate,
        character: defaults.character,
      }));
      showToast(`Loaded ${REGION_MAP[voice.region].country} · ${voice.name} to Ch ${channelId + 1}`);
    },
    [updateChannel, syncMeta, showToast],
  );

  const handleDropAudioFile = useCallback(
    async (channelId: 0 | 1 | 2 | 3, file: File) => {
      const meta = await vocalEngine.loadCustomSample(channelId, file);
      if (meta) {
        syncMeta(channelId, meta);
        updateChannel(channelId, (ch) => ({ ...ch, customSampleName: file.name, mute: false }));
        showToast(`Loaded "${file.name}" (${Math.round(meta.sampleRate / 1000)} kHz) into Ch ${channelId + 1}`);
      } else {
        showToast('Could not decode audio file. Try WAV, MP3, FLAC, or OGG.');
      }
    },
    [updateChannel, syncMeta, showToast],
  );

  const handleClearCustomSample = useCallback(
    (channelId: 0 | 1 | 2 | 3) => {
      vocalEngine.clearCustomSample(channelId);
      syncMeta(channelId, null);
      updateChannel(channelId, (ch) => ({ ...ch, customSampleName: null }));
    },
    [updateChannel, syncMeta],
  );

  const fetchHiResSampleForChannel = useCallback(
    async (
      channelId: 0 | 1 | 2 | 3,
      voiceId: string,
      customPhrase?: string | null,
    ): Promise<{ ok: boolean; mode?: 'server' | 'builtin'; error?: string }> => {
      const voice = getVoiceById(voiceId);
      const regionMeta = REGION_MAP[voice.region];
      const activePhrase = (customPhrase && customPhrase.trim()) || voice.samplePhraseHint;

      const isOfflineBundle =
        typeof window !== 'undefined' &&
        (window.location.hostname === 'appassets.androidplatform.net' ||
          window.location.protocol === 'file:' ||
          (typeof navigator !== 'undefined' && navigator.onLine === false));

      const runBuiltIn = async (): Promise<{ ok: boolean; mode?: 'builtin'; error?: string }> => {
        const meta = await vocalEngine.generateBuiltInHiResSample(
          channelId,
          voice.id,
          activePhrase,
          `${regionMeta.country} · ${voice.name}`,
        );
        if (!meta) {
          return {
            ok: false,
            error: vocalEngine.getLastError() || 'Could not render built-in 48 kHz vocal WAV.',
          };
        }
        syncMeta(channelId, meta);
        updateChannel(channelId, (c) => ({
          ...c,
          customSampleName: `${regionMeta.country} · ${voice.name} (Built-in 48k/24b)`,
          mute: false,
        }));
        return { ok: true, mode: 'builtin' };
      };

      if (isOfflineBundle) {
        return runBuiltIn();
      }

      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch('/api/ai/generate-vocal-sample', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            voiceId: voice.id,
            region: regionMeta.label,
            country: regionMeta.country,
            language: regionMeta.language,
            voiceName: voice.name,
            gender: voice.gender,
            articulation: voice.articulation,
            phrase: activePhrase,
          }),
        });
        if (!res.ok) {
          return runBuiltIn();
        }
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          return runBuiltIn();
        }
        const data = await res.json();
        if (!data?.audioBase64) {
          return runBuiltIn();
        }
        const meta = await vocalEngine.loadSampleFromBase64(channelId, data.audioBase64, {
          voiceId: voice.id,
          sampleRate: data.sampleRate ?? 48000,
          bitDepth: data.bitDepth ?? 24,
          channels: data.channels ?? 2,
          durationSec: data.durationSec,
          peakDb: data.peakDb,
          label: `${regionMeta.country} · ${voice.name}`,
        });
        if (!meta) {
          return runBuiltIn();
        }
        syncMeta(channelId, meta);
        updateChannel(channelId, (c) => ({
          ...c,
          customSampleName: `${regionMeta.country} · ${voice.name} (48k/24b)`,
          mute: false,
        }));
        return { ok: true, mode: 'server' };
      } catch {
        return runBuiltIn();
      } finally {
        clearTimeout(timeout);
      }
    },
    [syncMeta, updateChannel],
  );

  const handleGenerateRealSample = useCallback(
    async (channelId: 0 | 1 | 2 | 3) => {
      const ch = patch.channels[channelId];
      setGeneratingSampleCh(channelId);
      const res = await fetchHiResSampleForChannel(channelId, ch.voiceId, ch.customPhrase);
      setGeneratingSampleCh(null);
      if (res.ok) {
        showToast(
          res.mode === 'builtin'
            ? `Generated built-in 48 kHz / 24-bit WAV into Ch ${channelId + 1}`
            : `Loaded 48 kHz / 24-bit human WAV into Ch ${channelId + 1}`,
        );
      } else {
        showToast(res.error || 'Could not generate vocal WAV sample.');
      }
    },
    [patch.channels, fetchHiResSampleForChannel, showToast],
  );

  const handleGenerateBothSamples = useCallback(async () => {
    setGeneratingBoth(true);
    const [resA, resB] = await Promise.all([
      fetchHiResSampleForChannel(0, patch.channels[0].voiceId, patch.channels[0].customPhrase),
      fetchHiResSampleForChannel(1, patch.channels[1].voiceId, patch.channels[1].customPhrase),
    ]);
    setGeneratingBoth(false);
    if (resA.ok && resB.ok) {
      const usedBuiltIn = resA.mode === 'builtin' || resB.mode === 'builtin';
      showToast(
        usedBuiltIn
          ? 'Generated both nations with built-in 48 kHz / 24-bit WAV engine.'
          : 'Recorded both nations as 48 kHz / 24-bit stereo WAVs.',
      );
    } else if (resA.ok || resB.ok) {
      showToast('One nation generated; tap again to retry the other deck.');
    } else {
      showToast(resA.error || resB.error || 'Could not generate vocal WAV pair.');
    }
  }, [patch.channels, fetchHiResSampleForChannel, showToast]);

  const handleExportChannelWav = useCallback(
    async (channelId: 0 | 1 | 2 | 3) => {
      const ch = patch.channels[channelId];
      const voice = getVoiceById(ch.voiceId);
      const blob = await vocalEngine.exportChannelHiResWav24Bit(channelId, ch.voiceId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `voxterra-${voice.region}-${voice.id}-48k24b.wav`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${REGION_MAP[voice.region].country} 48 kHz / 24-bit WAV.`);
    },
    [patch.channels, showToast],
  );

  const handleAuditionNote = useCallback(
    (channelId: 0 | 1 | 2 | 3) => {
      const midi = (patch.master.octave + 1) * 12 + patch.master.rootNote;
      const saved = patch.channels[channelId];
      if (saved.mute) {
        updateChannel(channelId, (c) => ({ ...c, mute: false }));
      }
      vocalEngine.stopChannelVoices(channelId);
      vocalEngine.noteOn(midi, 0.88, channelId);
      setActiveNotes((prev) => new Set(prev).add(midi));
      window.setTimeout(() => {
        vocalEngine.noteOff(midi);
        setActiveNotes((prev) => {
          const next = new Set(prev);
          next.delete(midi);
          return next;
        });
      }, 1500);
    },
    [patch.master.octave, patch.master.rootNote, patch.channels, updateChannel],
  );

  const handleApplyPairing = useCallback(
    (pair: DualNationPairing) => {
      const voiceA = getVoiceById(pair.voiceAId);
      const voiceB = getVoiceById(pair.voiceBId);
      const defA = getChannelDefaultsForVoice(voiceA);
      const defB = getChannelDefaultsForVoice(voiceB);
      vocalEngine.stopChannelVoices(0);
      vocalEngine.stopChannelVoices(1);
      vocalEngine.clearCustomSample(0);
      vocalEngine.clearCustomSample(1);
      setSampleMetas((prev) => [null, null, prev[2], prev[3]]);
      setPatch((prev) => {
        const channels = [...prev.channels] as StudioPatch['channels'];
        channels[0] = {
          ...channels[0],
          voiceId: pair.voiceAId,
          customPhrase: pair.phraseA ?? null,
          customSampleName: null,
          mute: false,
          attack: defA.attack,
          release: defA.release,
          rhythmicGate: defA.rhythmicGate,
          character: defA.character,
        };
        channels[1] = {
          ...channels[1],
          voiceId: pair.voiceBId,
          customPhrase: pair.phraseB ?? null,
          customSampleName: null,
          mute: false,
          attack: defB.attack,
          release: defB.release,
          rhythmicGate: defB.rhythmicGate,
          character: defB.character,
        };
        return {
          ...prev,
          name: pair.title,
          description: pair.subtitle,
          channels,
          master: {
            ...prev.master,
            dualBlend: pair.blend,
            morphAmount: pair.morph,
            cloudAmount: pair.cloud,
            humanize: pair.humanize,
            reverbSpace: pair.reverbSpace,
            scaleId: pair.scaleId,
            rootNote: pair.rootNote,
            bpm: pair.bpm,
          },
        };
      });
      showToast(`Loaded ${pair.title}`);
    },
    [showToast],
  );

  const handleDiceTwoNations = useCallback(() => {
    const idxA = Math.floor(Math.random() * REGIONS.length);
    let idxB = Math.floor(Math.random() * REGIONS.length);
    if (idxB === idxA) idxB = (idxA + 5) % REGIONS.length;
    const regA = REGIONS[idxA];
    const regB = REGIONS[idxB];
    const voicesA = VOICES.filter((v) => v.region === regA.id);
    const voicesB = VOICES.filter((v) => v.region === regB.id);
    const pickA = voicesA[Math.floor(Math.random() * voicesA.length)];
    const pickB = voicesB[Math.floor(Math.random() * voicesB.length)];
    const phrasesA = getCountryPhrases(regA.id);
    const phrasesB = getCountryPhrases(regB.id);
    vocalEngine.clearCustomSample(0);
    vocalEngine.clearCustomSample(1);
    setSampleMetas((prev) => [null, null, prev[2], prev[3]]);
    setPatch((prev) => {
      const channels = [...prev.channels] as StudioPatch['channels'];
      channels[0] = {
        ...channels[0],
        voiceId: pickA.id,
        customPhrase: phrasesA[Math.floor(Math.random() * phrasesA.length)],
        customSampleName: null,
        mute: false,
      };
      channels[1] = {
        ...channels[1],
        voiceId: pickB.id,
        customPhrase: phrasesB[Math.floor(Math.random() * phrasesB.length)],
        customSampleName: null,
        mute: false,
      };
      return {
        ...prev,
        name: `${regA.country} × ${regB.country}`,
        description: `${pickA.name} blended with ${pickB.name}`,
        channels,
        master: {
          ...prev.master,
          dualBlend: +(0.35 + Math.random() * 0.3).toFixed(2),
          morphAmount: +(0.2 + Math.random() * 0.4).toFixed(2),
          humanize: +(0.75 + Math.random() * 0.22).toFixed(2),
          scaleId: regA.defaultScale,
          reverbSpace: REVERB_SPACES[Math.floor(Math.random() * REVERB_SPACES.length)].id,
        },
      };
    });
    showToast(`Mixed ${regA.country} × ${regB.country}`);
  }, [showToast]);

  const handleToggleMic = useCallback(async () => {
    const target = !micActive;
    const res = await vocalEngine.toggleMicrophoneInput(target);
    if (res.ok) {
      setMicActive(target);
      showToast(target ? 'Live microphone routed through Channel 1.' : 'Microphone stopped.');
    } else {
      showToast(res.error || 'Microphone unavailable.');
    }
  }, [micActive, showToast]);

  const handleConnectMidi = useCallback(async () => {
    const res = await midiService.connect({
      onNoteOn: (note, vel) => {
        setLastMidiNote(`${midiToName(note)} (vel ${Math.round(vel * 127)})`);
        handleNoteOn(note, vel);
      },
      onNoteOff: (note) => handleNoteOff(note),
      onCC: (cc, val) => {
        if (cc === 1) updateMaster({ reverbMix: val });
        if (cc === 7) updateMaster({ volume: val });
      },
      onDevicesChange: (devices) => setMidiDevices(devices),
    });
    setMidiDevices(res.devices);
    setMidiStatus(
      res.ok
        ? res.devices.length > 0
          ? `Connected ${res.devices.length} MIDI input device(s).`
          : 'MIDI ready. Plug in a controller to begin.'
        : res.error || 'MIDI connection failed.',
    );
  }, [handleNoteOn, handleNoteOff, updateMaster]);

  const handleExportStem = useCallback(
    async (stem: 'master' | 'ch0' | 'ch1' | 'ch2' | 'ch3', duration: number) => {
      const rootMidi = (patch.master.octave + 1) * 12 + patch.master.rootNote;
      const chord = patch.master.chordMode ? [rootMidi, rootMidi + 3, rootMidi + 7, rootMidi + 12] : [rootMidi];
      const blob = await vocalEngine.renderStemWav(patch, stem, duration, chord);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const slug = patch.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      a.download = `voxterra-${slug}-${stem}.wav`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${stem.toUpperCase()} WAV stem.`);
    },
    [patch, showToast],
  );

  const handleApplyAiPatch = useCallback(
    (ai: AiPatchResponse) => {
      setPatch((prev) => {
        const channels = prev.channels.map((ch, i) => ({
          ...ch,
          voiceId: getVoiceById(ai.channelVoiceIds[i] || ch.voiceId).id,
          volume: Math.max(0.15, Math.min(1.2, ai.channelVolumes[i] ?? ch.volume)),
          pan: Math.max(-1, Math.min(1, ai.channelPans[i] ?? ch.pan)),
          silk: { ...ch.silk, silkAmount: Math.max(0, Math.min(100, ai.silkAmount)) },
          dereverb: { ...ch.dereverb, amount: Math.max(0, Math.min(100, ai.dereverbAmount)) },
          rider: { ...ch.rider, targetDb: Math.max(-30, Math.min(-6, ai.riderTargetDb)) },
        })) as StudioPatch['channels'];

        const spotlights = prev.visualizer.spotlights.map((sp, i) => ({
          ...sp,
          color: ai.spotlightColors[i] || sp.color,
        }));

        return {
          ...prev,
          name: ai.name,
          description: ai.description,
          category: ai.category,
          region: ai.region,
          choirType: ai.choirType,
          gender: ai.gender,
          channels,
          choir: {
            ...prev.choir,
            voices: ([4, 8, 16, 32].includes(ai.choirVoices) ? ai.choirVoices : 8) as 4 | 8 | 16 | 32,
            stereoSpread: Math.max(0, Math.min(100, ai.choirSpread)),
          },
          trivox: {
            ...prev.trivox,
            voice1Semis: Math.max(-12, Math.min(12, ai.triVoxSemis[0] ?? 3)),
            voice2Semis: Math.max(-12, Math.min(12, ai.triVoxSemis[1] ?? 7)),
            voice3Semis: Math.max(-12, Math.min(12, ai.triVoxSemis[2] ?? -12)),
          },
          master: {
            ...prev.master,
            bpm: Math.max(60, Math.min(180, ai.bpm)),
            rootNote: Math.max(0, Math.min(11, ai.rootNote)),
            scaleId: ai.scaleId,
            reverbSpace: ai.reverbSpace,
            reverbMix: Math.max(0, Math.min(1, ai.reverbMix)),
          },
          visualizer: {
            ...prev.visualizer,
            shape: ai.visualizerShape,
            spotlights,
          },
        };
      });
      showToast(`AI patch "${ai.name}" loaded`);
    },
    [showToast],
  );

  const handleApplyMixAdvice = useCallback(
    (advice: {
      suggestedSilk: number;
      suggestedDeReverb: number;
      suggestedRiderTargetDb: number;
      suggestedAirGain: number;
    }) => {
      setPatch((prev) => ({
        ...prev,
        channels: prev.channels.map((c) => ({
          ...c,
          silk: { ...c.silk, silkAmount: advice.suggestedSilk },
          dereverb: { ...c.dereverb, amount: advice.suggestedDeReverb },
          rider: { ...c.rider, targetDb: advice.suggestedRiderTargetDb },
          ssl: { ...c.ssl, airGain: advice.suggestedAirGain },
        })) as StudioPatch['channels'],
      }));
      showToast('Applied mix recommendations across all 4 channels.');
    },
    [showToast],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f1ea] text-[#1b1916] dark:bg-[#0e0d0b] dark:text-[#f3efe7] transition-colors">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8 border-b border-black/10 dark:border-white/10 bg-[#f4f1ea]/95 dark:bg-[#0e0d0b]/95">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setTab('instrument');
          }}
          className="inline-flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight whitespace-nowrap shrink-0"
        >
          <img
            src="/favicon-64.png"
            alt=""
            width={28}
            height={28}
            className="w-7 h-7 rounded-lg ring-1 ring-[#c99249]/35 shrink-0"
          />
          <span>Voxterra</span>
        </a>

        <nav aria-label="Workspace navigation" className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5c574d] dark:text-[#a1998a]">
          {([
            ['instrument', 'Instrument'],
            ['stage', 'Stage'],
            ['mixer', 'Vocal Strip'],
            ['choir', 'Choir'],
            ['library', 'Library'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                tab === id
                  ? 'border-[#c99249] text-[#1b1916] dark:text-white'
                  : 'border-transparent hover:text-[#1b1916] dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#c99249] text-[#11100d] hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Studio</span>
          </button>
        </div>
      </header>

      {/* Mobile Navigation Tabs */}
      <nav aria-label="Mobile workspace tabs" className="md:hidden grid grid-cols-5 gap-1 px-3 py-2 border-b border-black/10 dark:border-white/10">
        {([
          ['instrument', 'Instrument'],
          ['stage', 'Stage'],
          ['mixer', 'Strip'],
          ['choir', 'Choir'],
          ['library', 'Library'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-1.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap text-center ${
              tab === id
                ? 'bg-[#c99249] text-[#11100d]'
                : 'text-[#5c574d] dark:text-[#a1998a]'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Workspace Utility Strip (Active Preset, Dice, Space, MIDI, Export, Blueprint, Theme) */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-black/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight truncate">
              {patch.name}
            </h1>
            <p className="text-[11px] text-[#66635c] dark:text-[#8f8c83] truncate">
              {patch.category} · {patch.choir.voices} voices · {REVERB_SPACES.find((s) => s.id === patch.master.reverbSpace)?.label ?? patch.master.reverbSpace} · {patch.master.bpm} BPM
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-black/12 dark:border-white/15 overflow-hidden">
            <select
              aria-label="Randomizer scope"
              value={diceScope}
              onChange={(e) => setDiceScope(e.target.value as DiceScope)}
              className="text-xs px-2 py-1.5 bg-transparent text-[#5c5a54] dark:text-[#a6a39b] border-r border-black/10 dark:border-white/10"
            >
              <option value="all" className="text-black">All</option>
              <option value="voices" className="text-black">Voices</option>
              <option value="fx" className="text-black">Mix/FX</option>
              <option value="harmony" className="text-black">Harmony</option>
              <option value="visuals" className="text-black">Stage</option>
            </select>
            <button
              type="button"
              onClick={handleDice}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/8 whitespace-nowrap"
            >
              <Dices className="w-3.5 h-3.5 text-[#d98c3f]" />
              <span>Dice</span>
            </button>
          </div>

          <select
            aria-label="Acoustic reverb space"
            value={patch.master.reverbSpace}
            onChange={(e) => updateMaster({ reverbSpace: e.target.value as ReverbSpace })}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-black/12 dark:border-white/15 bg-transparent text-[#181715] dark:text-[#eceae4]"
          >
            {REVERB_SPACES.map((space) => (
              <option key={space.id} value={space.id} className="text-black">
                {space.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setMidiOpen(true)}
            aria-label="Open MIDI setup"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-black/12 dark:border-white/15 hover:border-[#3ea69a] whitespace-nowrap"
          >
            <Piano className="w-3.5 h-3.5 text-[#3ea69a]" />
            <span className="hidden sm:inline">MIDI</span>
          </button>

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            aria-label="Export WAV stems"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-black/12 dark:border-white/15 hover:border-[#d98c3f] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Stems</span>
          </button>

          <button
            type="button"
            onClick={() => setBlueprintOpen(true)}
            aria-label="Open Rust GPUI VST3 Blueprint"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-black/12 dark:border-white/15 hover:border-black/30 dark:hover:border-white/30 whitespace-nowrap"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">VST3 / Rust</span>
          </button>

          <button
            type="button"
            onClick={() => setTutorialOpen(true)}
            aria-label="Guide"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-black/12 dark:border-white/15 hover:border-[#c99249] whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 md:hidden" />
            <span className="hidden md:inline">Guide</span>
          </button>

          <button
            type="button"
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setDarkMode((d) => !d)}
            className="p-1.5 rounded-lg border border-black/12 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/8"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <main id="top" className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        {tab === 'instrument' && (
          <WorldVocalsDualStudio
            patch={patch}
            sampleMetas={sampleMetas}
            generatingSampleCh={generatingSampleCh}
            generatingBoth={generatingBoth}
            onUpdateChannel={updateChannel}
            onUpdateMaster={updateMaster}
            onSelectVoice={handleAssignVoice}
            onGenerateAiSample={handleGenerateRealSample}
            onGenerateBothSamples={handleGenerateBothSamples}
            onUploadAudioFile={handleDropAudioFile}
            onClearCustomSample={handleClearCustomSample}
            onExportChannelWav={handleExportChannelWav}
            onAuditionNote={handleAuditionNote}
            onApplyPairing={handleApplyPairing}
            onDiceTwoNations={handleDiceTwoNations}
          />
        )}

        {tab === 'stage' && (
          <section aria-label="3D acoustic stage" className="space-y-3">
            {/* Unobstructed 3D Viewport */}
            <div className="relative w-full h-[310px] sm:h-[400px] lg:h-[450px] rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 bg-[#0c0e13]">
              <Stage3D config={patch.visualizer} darkMode={darkMode} metersRef={metersRef} />

              <div className="pointer-events-none absolute top-3.5 left-3.5 px-3 py-1.5 rounded-lg bg-black/55 text-[#eceae4] text-xs">
                Drag to orbit · {patch.visualizer.shape.charAt(0).toUpperCase() + patch.visualizer.shape.slice(1)} sculpture
              </div>

              <button
                type="button"
                onClick={() => setDockOpen((o) => !o)}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-medium bg-[#12151ce6] text-[#eceae4] border border-white/15"
              >
                {dockOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                <span>{dockOpen ? 'Hide Controls' : 'Stage Controls'}</span>
              </button>
            </div>

            {/* Clean Stage Control Strip Directly Below Canvas (zero viewport occlusion) */}
            {dockOpen && (
              <div className="w-full px-4 py-3 rounded-xl bg-white dark:bg-[#12151c] border border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
                {/* Shape selector */}
                <div className="flex flex-wrap items-center gap-1">
                  {(['sphere', 'torus', 'rings', 'lattice', 'totem'] as VisualizerShape[]).map((sh) => (
                    <button
                      key={sh}
                      type="button"
                      onClick={() => setPatch((p) => ({ ...p, visualizer: { ...p.visualizer, shape: sh } }))}
                      className={`px-3 py-1.5 rounded-md text-xs capitalize whitespace-nowrap transition-colors ${
                        patch.visualizer.shape === sh
                          ? 'bg-[#d98c3f] text-[#0c0d10] font-medium'
                          : 'text-[#5c5a54] dark:text-[#b5b2a8] hover:text-[#181715] dark:hover:text-white'
                      }`}
                    >
                      {sh}
                    </button>
                  ))}
                </div>

                {/* 4 Customizable Stage Spotlights */}
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-[#66635c] dark:text-[#9c9990]">Spotlights</span>
                  {patch.visualizer.spotlights.map((sp, i) => (
                    <label key={sp.id} className="flex items-center gap-1 cursor-pointer" title={`${sp.label} spotlight color`}>
                      <input
                        type="color"
                        aria-label={`${sp.label} spotlight color`}
                        value={sp.color}
                        onChange={(e) =>
                          setPatch((p) => {
                            const spots = [...p.visualizer.spotlights];
                            spots[i] = { ...spots[i], color: e.target.value };
                            return { ...p, visualizer: { ...p.visualizer, spotlights: spots } };
                          })
                        }
                        className="w-6 h-6 rounded border border-black/15 dark:border-white/20 bg-transparent cursor-pointer"
                      />
                    </label>
                  ))}
                </div>

                {/* Reactivity & Reflection */}
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="flex items-center gap-2">
                    <span className="text-[#66635c] dark:text-[#9c9990]">Reactivity</span>
                    <input
                      type="range"
                      min={0.3}
                      max={2.4}
                      step={0.1}
                      value={patch.visualizer.reactivity}
                      onChange={(e) =>
                        setPatch((p) => ({
                          ...p,
                          visualizer: { ...p.visualizer, reactivity: parseFloat(e.target.value) },
                        }))
                      }
                      className="w-20 studio-slider"
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="text-[#66635c] dark:text-[#9c9990]">Reflection</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={patch.visualizer.reflectionStrength}
                      onChange={(e) =>
                        setPatch((p) => ({
                          ...p,
                          visualizer: { ...p.visualizer, reflectionStrength: parseFloat(e.target.value) },
                        }))
                      }
                      className="w-20 studio-slider studio-slider-teal"
                    />
                  </label>
                </div>
              </div>
            )}
          </section>
        )}

        {tab === 'mixer' && (
          <VocalStripView
            patch={patch}
            selectedChannel={selectedChannel}
            onSelectChannel={setSelectedChannel}
            onUpdateChannel={updateChannel}
            onDropVoiceToChannel={handleAssignVoice}
            onDropAudioFile={handleDropAudioFile}
            onClearCustomSample={handleClearCustomSample}
            onGenerateAiSample={handleGenerateRealSample}
            generatingSampleCh={generatingSampleCh}
            meters={metersUi}
          />
        )}

        {tab === 'choir' && (
          <ChoirHarmonyView
            patch={patch}
            onUpdateChoir={updateChoir}
            onUpdateTriVox={updateTriVox}
            onUpdateSelfVoice={updateSelfVoice}
            onUpdateMaster={updateMaster}
            micActive={micActive}
            onToggleMic={handleToggleMic}
          />
        )}

        {tab === 'library' && (
          <LibraryPresetsView
            presets={PRESETS}
            activePresetId={patch.id}
            favoriteIds={favoriteIds}
            selectedChannel={selectedChannel}
            onLoadPreset={handleLoadPreset}
            onToggleFavorite={handleToggleFavorite}
            onAssignVoice={handleAssignVoice}
          />
        )}

        {/* Persistent Playable Performance Surface */}
        <PlayableKeyboard
          patch={patch}
          activeNotes={activeNotes}
          phrasePlaying={phrasePlaying}
          hideExpressionRow={tab === 'instrument'}
          onNoteOn={handleNoteOn}
          onNoteOff={handleNoteOff}
          onTogglePhrase={handleTogglePhrase}
          onPanic={handlePanic}
          onUpdateMaster={updateMaster}
        />
      </main>

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-xl text-xs font-medium bg-[#181715] text-[#f4f3ef] dark:bg-[#eceae4] dark:text-[#0c0d10] shadow-lg"
        >
          {toast}
        </div>
      )}

      {/* Modals */}
      <AiStudioModal
        open={aiOpen}
        patch={patch}
        onClose={() => setAiOpen(false)}
        onApplyAiPatch={handleApplyAiPatch}
        onApplyMixAdvice={handleApplyMixAdvice}
      />
      <ExportStemsModal
        open={exportOpen}
        patch={patch}
        onClose={() => setExportOpen(false)}
        onExportStem={handleExportStem}
      />
      <MidiModal
        open={midiOpen}
        devices={midiDevices}
        midiStatus={midiStatus}
        lastMidiNote={lastMidiNote}
        onConnect={handleConnectMidi}
        onClose={() => setMidiOpen(false)}
      />
      <NativeBlueprintModal open={blueprintOpen} onClose={() => setBlueprintOpen(false)} />
      <TutorialModal open={tutorialOpen} onClose={() => setTutorialOpen(false)} />
    </div>
  );
}
