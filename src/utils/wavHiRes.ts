/**
 * Pure TypeScript Hi-Resolution WAV processor (48 kHz / 24-bit Stereo PCM).
 * Shared safely between server.ts and browser modules + Node unit tests.
 */

export interface ParsedWav {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  mono: Float32Array;
}

export interface HiResWavResult {
  wavBytes: Uint8Array;
  sampleRate: number;
  bitDepth: 24;
  channels: 2;
  durationSec: number;
  peakDb: number;
}

export function parseWavToMono(bytes: Uint8Array): ParsedWav | null {
  if (bytes.byteLength < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  if (riff !== 'RIFF' || wave !== 'WAVE') return null;

  let offset = 12;
  let sampleRate = 24000;
  let channels = 1;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= view.byteLength) {
    const chunkId = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3),
    );
    const chunkSize = view.getUint32(offset + 4, true);
    const bodyStart = offset + 8;

    if (chunkId === 'fmt ' && chunkSize >= 16) {
      channels = view.getUint16(bodyStart + 2, true) || 1;
      sampleRate = view.getUint32(bodyStart + 4, true) || 24000;
      bitsPerSample = view.getUint16(bodyStart + 14, true) || 16;
    } else if (chunkId === 'data') {
      dataOffset = bodyStart;
      dataSize = Math.min(chunkSize, view.byteLength - bodyStart);
      break;
    }
    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || dataSize <= 0) return null;

  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  const frameCount = Math.floor(dataSize / (channels * bytesPerSample));
  const mono = new Float32Array(frameCount);

  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) {
      const pos = dataOffset + (i * channels + c) * bytesPerSample;
      if (bitsPerSample === 16) {
        sum += view.getInt16(pos, true) / 32768;
      } else if (bitsPerSample === 24) {
        let val = view.getUint8(pos) | (view.getUint8(pos + 1) << 8) | (view.getUint8(pos + 2) << 16);
        if (val & 0x800000) val |= 0xff000000;
        sum += val / 8388608;
      } else if (bitsPerSample === 32) {
        sum += view.getFloat32(pos, true);
      } else {
        sum += (view.getUint8(pos) - 128) / 128;
      }
    }
    mono[i] = sum / channels;
  }

  return { sampleRate, channels, bitsPerSample, mono };
}

function cubicHermite(y0: number, y1: number, y2: number, y3: number, mu: number): number {
  const m2 = mu * mu;
  const m3 = m2 * mu;
  const a0 = -0.5 * y0 + 1.5 * y1 - 1.5 * y2 + 0.5 * y3;
  const a1 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
  const a2 = -0.5 * y0 + 0.5 * y2;
  const a3 = y1;
  return a0 * m3 + a1 * m2 + a2 * mu + a3;
}

/**
 * Encodes stereo Float32 arrays into a genuine 24-bit PCM RIFF WAV file.
 */
export function encodeWav24BitStereo(
  left: Float32Array,
  right: Float32Array,
  sampleRate = 48000,
): Uint8Array {
  const numFrames = Math.min(left.length, right.length);
  const numChannels = 2;
  const bytesPerSample = 3;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (pos: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(pos + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 24, true); // 24-bit
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let pos = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < 2; ch++) {
      const sample = Math.max(-1, Math.min(1, ch === 0 ? left[i] : right[i]));
      const intVal = sample < 0 ? Math.round(sample * 8388608) : Math.round(sample * 8388607);
      view.setUint8(pos, intVal & 0xff);
      view.setUint8(pos + 1, (intVal >> 8) & 0xff);
      view.setUint8(pos + 2, (intVal >> 16) & 0xff);
      pos += 3;
    }
  }

  return new Uint8Array(buffer);
}

/**
 * Upsamples mono audio to 48 kHz 24-bit Stereo WAV with:
 * - DC offset removal
 * - Cubic Hermite upsampling
 * - Gentle condenser air low-pass filtering
 * - Subtle stereo room early reflections & acoustic width
 * - Soft peak normalization to -1.0 dBFS
 */
export function upsampleToHiResStereoWav24Bit(
  monoIn: Float32Array,
  sourceRate: number,
  targetRate = 48000,
  roomWidth = 0.24,
): HiResWavResult {
  const inLen = monoIn.length;
  if (inLen === 0) {
    const empty = new Float32Array(1);
    return {
      wavBytes: encodeWav24BitStereo(empty, empty, targetRate),
      sampleRate: targetRate,
      bitDepth: 24,
      channels: 2,
      durationSec: 0,
      peakDb: -96,
    };
  }

  // 1. Remove DC offset
  let mean = 0;
  for (let i = 0; i < inLen; i++) mean += monoIn[i];
  mean /= inLen;

  const clean = new Float32Array(inLen);
  for (let i = 0; i < inLen; i++) clean[i] = monoIn[i] - mean;

  // 2. Cubic Hermite upsample to targetRate (48 kHz)
  const ratio = sourceRate / targetRate;
  const outLen = Math.max(1, Math.round(inLen / ratio));
  const up = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const mu = srcPos - idx;
    const y0 = clean[Math.max(0, idx - 1)];
    const y1 = clean[Math.min(inLen - 1, idx)];
    const y2 = clean[Math.min(inLen - 1, idx + 1)];
    const y3 = clean[Math.min(inLen - 1, idx + 2)];
    up[i] = cubicHermite(y0, y1, y2, y3, mu);
  }

  // 3. Soft one-pole warmth filter (~11.5 kHz) to eliminate upsample imaging
  const alpha = Math.exp((-2 * Math.PI * 11500) / targetRate);
  let lpState = 0;
  for (let i = 0; i < outLen; i++) {
    lpState = alpha * lpState + (1 - alpha) * up[i];
    up[i] = lpState;
  }

  // 4. Subtle stereo acoustic micro-reflections so vocals feel intimate and three-dimensional
  const left = new Float32Array(outLen);
  const right = new Float32Array(outLen);
  const tapL1 = Math.floor(targetRate * 0.011);
  const tapL2 = Math.floor(targetRate * 0.029);
  const tapR1 = Math.floor(targetRate * 0.015);
  const tapR2 = Math.floor(targetRate * 0.036);
  const width = Math.max(0, Math.min(0.6, roomWidth));

  let peak = 0;
  for (let i = 0; i < outLen; i++) {
    const dry = up[i];
    const erL = (i >= tapL1 ? up[i - tapL1] * 0.24 : 0) + (i >= tapL2 ? up[i - tapL2] * 0.14 : 0);
    const erR = (i >= tapR1 ? up[i - tapR1] * 0.24 : 0) + (i >= tapR2 ? up[i - tapR2] * 0.14 : 0);

    // Gentle fade in/out at clip edges to prevent clicks when looping
    const fadeSamples = Math.min(Math.floor(targetRate * 0.018), Math.floor(outLen * 0.08));
    let edge = 1;
    if (fadeSamples > 0) {
      if (i < fadeSamples) edge = i / fadeSamples;
      else if (i > outLen - fadeSamples) edge = (outLen - i) / fadeSamples;
    }

    const l = (dry + erL * width) * edge;
    const r = (dry + erR * width) * edge;
    left[i] = l;
    right[i] = r;
    const abs = Math.max(Math.abs(l), Math.abs(r));
    if (abs > peak) peak = abs;
  }

  // 5. Peak normalize cleanly to -1.0 dBFS (0.891)
  const targetPeak = 0.891;
  const gain = peak > 0.0005 ? targetPeak / peak : 1;
  let finalPeak = 0;
  for (let i = 0; i < outLen; i++) {
    left[i] = Math.max(-0.99, Math.min(0.99, left[i] * gain));
    right[i] = Math.max(-0.99, Math.min(0.99, right[i] * gain));
    const abs = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (abs > finalPeak) finalPeak = abs;
  }

  const peakDb = finalPeak > 0 ? +(20 * Math.log10(finalPeak)).toFixed(1) : -96;
  const wavBytes = encodeWav24BitStereo(left, right, targetRate);

  return {
    wavBytes,
    sampleRate: targetRate,
    bitDepth: 24,
    channels: 2,
    durationSec: +(outLen / targetRate).toFixed(2),
    peakDb,
  };
}

/**
 * Downsamples an AudioBuffer / Float32Array into normalized bar heights (0.04..1.0)
 * for authentic waveform rendering on Deck A and Deck B.
 */
export function computeWaveformPeaks(samples: Float32Array, bars = 88): number[] {
  if (samples.length === 0 || bars <= 0) return new Array(Math.max(1, bars)).fill(0.08);
  const blockSize = Math.max(1, Math.floor(samples.length / bars));
  const raw: number[] = [];
  let maxVal = 0.001;

  for (let b = 0; b < bars; b++) {
    const start = b * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    let peak = 0;
    for (let i = start; i < end; i++) {
      const a = Math.abs(samples[i]);
      if (a > peak) peak = a;
    }
    raw.push(peak);
    if (peak > maxVal) maxVal = peak;
  }

  return raw.map((v) => Math.max(0.05, Math.min(1, v / maxVal)));
}

/**
 * Equal-power stereo crossfade curve between Country A and Country B (0..1).
 */
export function equalPowerCrossfade(blend: number): { gainA: number; gainB: number } {
  const b = Math.max(0, Math.min(1, blend));
  return {
    gainA: Math.cos(b * Math.PI * 0.5),
    gainB: Math.sin(b * Math.PI * 0.5),
  };
}
