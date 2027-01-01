import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChoirVoiceSpread,
  computeTriVoxTargets,
  computeVocalRiderGainDb,
  encodeWav16BitPCM,
  filterPresets,
  quantizeToScale,
  randomizePatch,
} from './dspMath';
import { INITIAL_PATCH, PRESETS } from '../data/presets';
import { DUAL_NATION_PAIRINGS, REGIONS, VOICE_MAP, VOICES } from '../data/voices';
import { COUNTRY_PHRASES } from '../data/countryContent';
import {
  computeWaveformPeaks,
  equalPowerCrossfade,
  parseWavToMono,
  upsampleToHiResStereoWav24Bit,
} from './wavHiRes';
import {
  getChannelDefaultsForVoice,
  getVoiceRegisterOctaveSemis,
  synthesizeHumanVocalBuffer,
} from '../audio/vocalSynth';

test('preset library contains 400 presets, 1,500 voices (50/nation), 40 phrases/nation, and 300 pairings', () => {
  assert.equal(PRESETS.length, 400);
  assert.equal(REGIONS.length, 30);
  assert.equal(VOICES.length, 1500);
  for (const r of REGIONS) {
    assert.equal(VOICES.filter((v) => v.region === r.id).length, 50, `Expected 50 voices for ${r.id}`);
    const phrases = COUNTRY_PHRASES[r.id];
    assert.equal(phrases.length, 40, `Expected 40 phrases for ${r.id}`);
    assert.equal(new Set(phrases).size, 40, `Expected 40 unique phrases for ${r.id}`);
  }
  assert.equal(DUAL_NATION_PAIRINGS.length, 300);
  for (const pair of DUAL_NATION_PAIRINGS) {
    const vA = VOICE_MAP[pair.voiceAId];
    const vB = VOICE_MAP[pair.voiceBId];
    assert.ok(vA && vB, `Invalid voice reference in pairing ${pair.id}`);
    assert.notEqual(vA.region, vB.region, `Pairing ${pair.id} should combine two different countries`);
  }
  assert.ok(PRESETS[0].master.humanize >= 0.5 && PRESETS[0].master.humanize <= 1);
  assert.ok(PRESETS[0].master.morphAmount >= 0 && PRESETS[0].master.morphAmount <= 1);
  assert.ok(PRESETS[0].master.cloudAmount >= 0 && PRESETS[0].master.cloudAmount <= 1);
});

test('vocal rider raises quiet signal and lowers loud signal within bounds', () => {
  const cfg = {
    enabled: true,
    targetDb: -16,
    rangeMinDb: -6,
    rangeMaxDb: 6,
    speed: 'fast' as const,
    musicSensitivity: 100,
    writeAutomation: false,
  };

  const boost = computeVocalRiderGainDb(-28, cfg, 0, 0.25);
  assert.ok(boost > 0 && boost <= 6, `Expected positive boost <= 6, got ${boost}`);

  const cut = computeVocalRiderGainDb(-6, cfg, 0, 0.25);
  assert.ok(cut < 0 && cut >= -6, `Expected negative cut >= -6, got ${cut}`);

  // Silence floor should relax toward 0 dB instead of boosting room noise
  const floorHold = computeVocalRiderGainDb(-70, cfg, 4, 0.25);
  assert.ok(floorHold < 4, 'Expected gain to glide back toward 0 on silence');
});

test('scale quantization locks notes cleanly into Maqam Hijaz and Major', () => {
  // Hijaz from C: C(0), Db(1), E(4), F(5), G(7), Ab(8), Bb(10)
  assert.equal(quantizeToScale(60, 0, 'hijaz'), 60);
  assert.equal(quantizeToScale(62, 0, 'hijaz'), 61); // D snaps to Db (or nearest)
  assert.equal(quantizeToScale(64, 0, 'hijaz'), 64);

  const targets = computeTriVoxTargets(60, [3, 7, -12], 0, 'major');
  assert.equal(targets[1], 67);
  assert.equal(targets[2], 48);
});

test('choir multiplier generates exact voice counts with stereo spread', () => {
  for (const count of [4, 8, 16, 32] as const) {
    const spread = buildChoirVoiceSpread(count, 40, 30, 50, 100);
    assert.equal(spread.length, count);
    assert.equal(spread[0].pan, -1);
    assert.equal(spread[count - 1].pan, 1);
  }
});

test('filterPresets narrows by category, region, search, and favorites', () => {
  const soloists = filterPresets(PRESETS, {
    search: '',
    category: 'Ethnic Soloists',
    region: 'all',
    choirType: 'all',
    gender: 'all',
    favoritesOnly: false,
    favoriteIds: new Set(),
  });
  assert.equal(soloists.length, 40);

  const favs = filterPresets(PRESETS, {
    search: '',
    category: 'all',
    region: 'all',
    choirType: 'all',
    gender: 'all',
    favoritesOnly: true,
    favoriteIds: new Set(['preset-001', 'preset-002']),
  });
  assert.equal(favs.length, 2);
});

test('randomizePatch stays within musical bounds deterministically', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const next = randomizePatch(INITIAL_PATCH, 'all', rng);
  assert.notEqual(next.name, INITIAL_PATCH.name);
  assert.ok([4, 8, 16, 32].includes(next.choir.voices));
  for (const ch of next.channels) {
    assert.ok(ch.volume >= 0.4 && ch.volume <= 1.1);
    assert.ok(ch.pan >= -1 && ch.pan <= 1);
  }
});

test('encodeWav16BitPCM writes valid RIFF WAVE header and expected byte length', () => {
  const len = 1024;
  const left = new Float32Array(len).fill(0.25);
  const right = new Float32Array(len).fill(-0.25);
  const wav = encodeWav16BitPCM([left, right], 48000);
  assert.equal(wav.byteLength, 44 + len * 2 * 2);
  const view = new DataView(wav);
  assert.equal(String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3)), 'RIFF');
  assert.equal(String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11)), 'WAVE');
  assert.equal(view.getUint16(22, true), 2);
  assert.equal(view.getUint32(24, true), 48000);
});

test('upsampleToHiResStereoWav24Bit outputs valid 48kHz 24-bit stereo WAV and round-trips via parseWavToMono', () => {
  const srcLen = 2400; // 0.1s @ 24kHz
  const mono = new Float32Array(srcLen);
  for (let i = 0; i < srcLen; i++) {
    mono[i] = Math.sin((2 * Math.PI * 220 * i) / 24000) * 0.5;
  }
  const hi = upsampleToHiResStereoWav24Bit(mono, 24000, 48000, 0.25);
  assert.equal(hi.sampleRate, 48000);
  assert.equal(hi.bitDepth, 24);
  assert.equal(hi.channels, 2);
  assert.equal(hi.wavBytes.byteLength, 44 + srcLen * 2 * 2 * 3);

  const parsed = parseWavToMono(hi.wavBytes);
  assert.ok(parsed !== null);
  assert.equal(parsed.sampleRate, 48000);
  assert.equal(parsed.bitsPerSample, 24);
  assert.equal(parsed.channels, 2);
  assert.equal(parsed.mono.length, srcLen * 2);

  const peaks = computeWaveformPeaks(parsed.mono, 32);
  assert.equal(peaks.length, 32);
  assert.ok(peaks.every((p) => p >= 0.05 && p <= 1));
});

test('equalPowerCrossfade preserves constant energy across blend positions', () => {
  for (const b of [0, 0.25, 0.5, 0.75, 1]) {
    const { gainA, gainB } = equalPowerCrossfade(b);
    const power = gainA * gainA + gainB * gainB;
    assert.ok(Math.abs(power - 1) < 1e-6, `Expected constant power 1, got ${power} at blend ${b}`);
  }
});

function measureZeroCrossRate(buf: Float32Array): number {
  let zc = 0;
  for (let i = 1; i < buf.length; i++) {
    if ((buf[i - 1] >= 0 && buf[i] < 0) || (buf[i - 1] < 0 && buf[i] >= 0)) zc++;
  }
  return zc / buf.length;
}

function measureRmsModulation(buf: Float32Array, windowSize = 4800): number {
  const vals: number[] = [];
  for (let i = 0; i + windowSize <= buf.length; i += windowSize) {
    let s = 0;
    for (let j = 0; j < windowSize; j++) s += buf[i + j] * buf[i + j];
    vals.push(Math.sqrt(s / windowSize));
  }
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  return max > 0 ? (max - min) / max : 0;
}

test('synthesizeHumanVocalBuffer produces finite, bounded, seamlessly looping 48kHz stereo buffers', () => {
  const voices = [
    VOICE_MAP['morocco-0'], // Solo Legato (female soprano)
    VOICE_MAP['morocco-3'], // Bass Drone (male bass)
    VOICE_MAP['tuva-6'],    // Overtone Throat (male bass throat)
    VOICE_MAP['nordic-7'],  // Sacred Whisper (female soprano whisper)
    VOICE_MAP['africa-4'],  // Rhythmic Pulse (mixed tenor rhythmic)
  ];

  const stats: Array<{ id: string; zcr: number; mod: number; peak: number }> = [];

  for (const voice of voices) {
    assert.ok(voice, 'Expected test voice to exist');
    const out = synthesizeHumanVocalBuffer(voice, voice.samplePhraseHint, 48000, 2.2);
    assert.equal(out.sampleRate, 48000);
    assert.equal(out.left.length, out.right.length);
    assert.ok(out.left.length >= 48000 * 2.0);

    let peak = 0;
    let sumSq = 0;
    for (let i = 0; i < out.left.length; i++) {
      const l = out.left[i];
      const r = out.right[i];
      assert.ok(Number.isFinite(l) && Number.isFinite(r), `Non-finite sample in ${voice.id}`);
      const al = Math.abs(l);
      const ar = Math.abs(r);
      if (al > peak) peak = al;
      if (ar > peak) peak = ar;
      sumSq += l * l;
    }
    const rms = Math.sqrt(sumSq / out.left.length);
    assert.ok(peak > 0.25 && peak <= 0.96, `Unexpected peak ${peak} for ${voice.id}`);
    assert.ok(rms > 0.04, `Signal too quiet (rms=${rms}) for ${voice.id}`);

    // Seamless crossfaded loop boundary delta must stay small (no click pop!)
    const loopDeltaL = Math.abs(out.left[0] - out.left[out.left.length - 1]);
    const loopDeltaR = Math.abs(out.right[0] - out.right[out.right.length - 1]);
    assert.ok(loopDeltaL < 0.22 && loopDeltaR < 0.22, `Large loop seam jump in ${voice.id}: ${loopDeltaL}/${loopDeltaR}`);

    stats.push({
      id: voice.id,
      zcr: measureZeroCrossRate(out.left),
      mod: measureRmsModulation(out.left),
      peak,
    });
  }

  // Verify performances are genuinely acoustically distinct
  const legato = stats.find((s) => s.id === 'morocco-0')!;
  const bassDrone = stats.find((s) => s.id === 'morocco-3')!;
  const whisper = stats.find((s) => s.id === 'nordic-7')!;
  const rhythmic = stats.find((s) => s.id === 'africa-4')!;

  assert.ok(whisper.zcr > bassDrone.zcr * 1.4, `Expected whisper (${whisper.zcr}) to have higher HF breath ZCR than bass drone (${bassDrone.zcr})`);
  assert.ok(rhythmic.mod > bassDrone.mod, `Expected rhythmic pulse (${rhythmic.mod}) to modulate more than bass drone (${bassDrone.mod})`);
  assert.notEqual(legato.zcr.toFixed(3), bassDrone.zcr.toFixed(3));
});

test('getVoiceRegisterOctaveSemis and getChannelDefaultsForVoice match performance articulation', () => {
  assert.equal(getVoiceRegisterOctaveSemis(VOICE_MAP['morocco-3']), -12); // bass
  assert.equal(getVoiceRegisterOctaveSemis(VOICE_MAP['morocco-2']), -12); // male tenor
  assert.equal(getVoiceRegisterOctaveSemis(VOICE_MAP['morocco-0']), 0);   // female soprano

  assert.equal(getChannelDefaultsForVoice(VOICE_MAP['africa-4']).rhythmicGate, true);
  assert.equal(getChannelDefaultsForVoice(VOICE_MAP['morocco-3']).rhythmicGate, false);
  assert.equal(getChannelDefaultsForVoice(VOICE_MAP['nordic-7']).character, 'silk');
  assert.ok(getChannelDefaultsForVoice(VOICE_MAP['morocco-3']).attack > getChannelDefaultsForVoice(VOICE_MAP['africa-4']).attack);
});
