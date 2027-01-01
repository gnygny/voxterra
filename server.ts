import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { parseWavToMono, upsampleToHiResStereoWav24Bit } from './src/utils/wavHiRes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SAMPLES_CACHE_DIR = path.resolve(__dirname, '.voxterra-samples');
if (!fs.existsSync(SAMPLES_CACHE_DIR)) {
  fs.mkdirSync(SAMPLES_CACHE_DIR, { recursive: true });
}

function sanitizeSampleKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 64) || 'voice';
}

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getAudioGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // List cached real hi-res 48 kHz / 24-bit stereo WAV samples
  app.get('/api/samples/cached', (_req, res) => {
    try {
      const files = fs.readdirSync(SAMPLES_CACHE_DIR).filter((f) => f.endsWith('.json'));
      const items = files.map((f) => {
        try {
          return JSON.parse(fs.readFileSync(path.join(SAMPLES_CACHE_DIR, f), 'utf8'));
        } catch {
          return null;
        }
      }).filter(Boolean);
      res.json({ samples: items });
    } catch {
      res.json({ samples: [] });
    }
  });

  // Download cached real hi-res 48 kHz / 24-bit stereo WAV sample
  app.get('/api/samples/download/:voiceId', (req, res) => {
    const safeId = sanitizeSampleKey(req.params.voiceId || '');
    const wavPath = path.join(SAMPLES_CACHE_DIR, `${safeId}.wav`);
    if (!fs.existsSync(wavPath)) {
      res.status(404).json({ error: 'Hi-res WAV sample not cached yet for this voice.' });
      return;
    }
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Disposition', `attachment; filename="voxterra-${safeId}-48k24b.wav"`);
    res.sendFile(wavPath);
  });

  // Generate real, breathing human vocal Hi-Res 48kHz / 24-bit Stereo WAV sample (gemini-3.8-flash-tts)
  app.post('/api/ai/generate-vocal-sample', async (req, res) => {
    const voiceId = typeof req.body?.voiceId === 'string' ? sanitizeSampleKey(req.body.voiceId) : '';
    const region = typeof req.body?.region === 'string' ? req.body.region.trim() : 'Morocco';
    const country = typeof req.body?.country === 'string' ? req.body.country.trim() : region;
    const language = typeof req.body?.language === 'string' ? req.body.language.trim() : '';
    const voiceName = typeof req.body?.voiceName === 'string' ? req.body.voiceName.trim() : 'Solo Legato';
    const gender = typeof req.body?.gender === 'string' ? req.body.gender : 'female';
    const phrase = typeof req.body?.phrase === 'string' ? req.body.phrase.trim() : '';
    const articulation = typeof req.body?.articulation === 'string' ? req.body.articulation : 'legato';
    const forceRegenerate = Boolean(req.body?.force);

    const hashInput = phrase.toLowerCase().trim();
    let phraseHash = 0;
    for (let i = 0; i < hashInput.length; i++) {
      phraseHash = ((phraseHash << 5) - phraseHash + hashInput.charCodeAt(i)) | 0;
    }
    const cacheKey = voiceId
      ? sanitizeSampleKey(hashInput ? `${voiceId}-${(phraseHash >>> 0).toString(36)}` : voiceId)
      : '';

    // Return cached hi-res 48 kHz / 24-bit WAV if available
    if (cacheKey && !forceRegenerate) {
      const wavPath = path.join(SAMPLES_CACHE_DIR, `${cacheKey}.wav`);
      const metaPath = path.join(SAMPLES_CACHE_DIR, `${cacheKey}.json`);
      if (fs.existsSync(wavPath) && fs.existsSync(metaPath)) {
        try {
          const wavBuf = fs.readFileSync(wavPath);
          const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
          res.json({
            ...meta,
            mimeType: 'audio/wav',
            audioBase64: wavBuf.toString('base64'),
            cached: true,
          });
          return;
        } catch {
          // Fall through and regenerate cleanly
        }
      }
    }

    const audioAi = getAudioGeminiClient();
    if (!audioAi) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add it in Settings > Secrets to generate real human WAV samples, or upload your own WAV file.',
      });
      return;
    }

    const baseLine = phrase || 'Aaah... ohh... ya lay-li... mmmh... naa-ee... ah.';
    const vocalPersona =
      gender === 'male'
        ? articulation === 'throat' || articulation === 'drone'
          ? 'Charon'
          : 'Fenrir'
        : gender === 'female'
          ? 'Kore'
          : 'Zephyr';

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-tts',
        store: false,
        input: [
          {
            type: 'text',
            text: `<breath> ${baseLine}... <breath> ${baseLine.split(',')[0] || 'aah'}...`,
            annotations: [
              {
                type: 'speech_metadata',
                style: `Intimate close-mic acoustic studio recording of an authentic ${country} ${gender} folk singer (${language || region}) performing a slow, haunting, deeply human ${articulation} vocal phrase (${voiceName}). Pure unaccompanied human singing voice, warm wooden chest resonance, gentle organic breath between vowels, subtle natural vibrato, heartfelt melodic phrasing. No speaking, no narrator cadence, no background music.`,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              voice: vocalPersona,
            },
          ],
        },
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'The vocal generator returned no audio data.' });
        return;
      }

      const rawBytes = new Uint8Array(Buffer.from(audio.data, 'base64'));
      const parsed = parseWavToMono(rawBytes);

      let outBase64 = audio.data;
      let sampleRate = 24000;
      let bitDepth = 16;
      let channels = 1;
      let durationSec = 0;
      let peakDb = -1.0;

      if (parsed && parsed.mono.length > 0) {
        const hiRes = upsampleToHiResStereoWav24Bit(parsed.mono, parsed.sampleRate, 48000, 0.24);
        const buf = Buffer.from(hiRes.wavBytes);
        outBase64 = buf.toString('base64');
        sampleRate = hiRes.sampleRate;
        bitDepth = hiRes.bitDepth;
        channels = hiRes.channels;
        durationSec = hiRes.durationSec;
        peakDb = hiRes.peakDb;

        if (cacheKey) {
          const meta = {
            voiceId,
            cacheKey,
            label: `${country} · ${voiceName}`,
            phrase: baseLine,
            sampleRate,
            bitDepth,
            channels,
            durationSec,
            peakDb,
            createdAt: new Date().toISOString(),
          };
          fs.writeFileSync(path.join(SAMPLES_CACHE_DIR, `${cacheKey}.wav`), buf);
          fs.writeFileSync(path.join(SAMPLES_CACHE_DIR, `${cacheKey}.json`), JSON.stringify(meta));
        }
      }

      res.json({
        mimeType: 'audio/wav',
        audioBase64: outBase64,
        sampleRate,
        bitDepth,
        channels,
        durationSec,
        peakDb,
        voiceId,
        label: `${country} · ${voiceName}`,
        cached: false,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate natural vocal sample right now.';
      res.status(500).json({ error: message });
    }
  });

  // AI Voice & Mixage Generator (Gemini Interactions API)
  app.post('/api/ai/generate-patch', async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const availableVoiceIds = Array.isArray(req.body?.voiceIds) ? req.body.voiceIds.slice(0, 300) : [];

    if (!prompt) {
      res.status(400).json({ error: 'Please describe the vocal ensemble or sound you want to generate.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check the Settings > Secrets panel.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are a world-class vocal producer and acoustic sound designer for Voxterra, a global ethnic vocal instrument combining 4-channel smart vocal mixing, choir multiplication, TriVox harmonization, and a 3D acoustic stage. Choose only valid voice IDs from the provided list.',
        input: `Create a playable 4-channel vocal patch and mixing configuration for this brief: "${prompt}". Available voice IDs: ${availableVoiceIds.join(', ')}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              description: { type: 'string' },
              category: {
                type: 'string',
                enum: [
                  'Ethnic Soloists',
                  'Tribal Rituals',
                  'Rhythmic Chants',
                  'Harmonic Pads',
                  'Symphonic Choirs',
                  'Male & Female Duets',
                  'Cinematic Trailers',
                  'Ambient Clouds',
                  'Silk Studio Leads',
                  'Experimental Morphs',
                ],
              },
              region: {
                type: 'string',
                enum: [
                  'mideast', 'morocco', 'egypt', 'anatolia', 'persia', 'armenia', 'sephardic',
                  'africa', 'senegal', 'ethiopia', 'nigeria',
                  'balkan', 'georgia', 'greece', 'slavic', 'celtic', 'nordic', 'andalusia',
                  'india', 'mongolia', 'tuva', 'tibet', 'japan', 'cambodia', 'indonesia',
                  'andes', 'amazon', 'mexico', 'polynesia', 'maori',
                ],
              },
              choirType: { type: 'string', enum: ['ethnic', 'rhythmic', 'harmonic', 'symphonic'] },
              gender: { type: 'string', enum: ['male', 'female', 'mixed'] },
              bpm: { type: 'integer' },
              rootNote: { type: 'integer' },
              scaleId: {
                type: 'string',
                enum: ['chromatic', 'major', 'minor', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'hijaz', 'bayati', 'bhairav', 'pelog', 'slendro', 'pentatonic_maj', 'pentatonic_min', 'harmonic_min', 'melodic_min', 'hungarian_min', 'hirajoshi', 'whole_tone', 'phrygian_dom'],
              },
              reverbSpace: {
                type: 'string',
                enum: ['raw_studio', 'chamber', 'cathedral', 'canyon', 'cave', 'monastery', 'silk_cloud', 'fjord', 'bamboo', 'vault', 'tape_hall', 'astral', 'whisper_dome', 'velvet_echo', 'horizon'],
              },
              reverbMix: { type: 'number' },
              channelVoiceIds: { type: 'array', items: { type: 'string' } },
              channelVolumes: { type: 'array', items: { type: 'number' } },
              channelPans: { type: 'array', items: { type: 'number' } },
              silkAmount: { type: 'integer' },
              dereverbAmount: { type: 'integer' },
              riderTargetDb: { type: 'integer' },
              choirVoices: { type: 'integer', enum: [4, 8, 16, 32] },
              choirSpread: { type: 'integer' },
              triVoxSemis: { type: 'array', items: { type: 'integer' } },
              visualizerShape: { type: 'string', enum: ['sphere', 'torus', 'rings', 'lattice', 'totem'] },
              spotlightColors: { type: 'array', items: { type: 'string' } },
              mixNotes: { type: 'string' },
            },
            required: [
              'name',
              'description',
              'category',
              'region',
              'choirType',
              'gender',
              'bpm',
              'rootNote',
              'scaleId',
              'reverbSpace',
              'reverbMix',
              'channelVoiceIds',
              'channelVolumes',
              'channelPans',
              'silkAmount',
              'dereverbAmount',
              'riderTargetDb',
              'choirVoices',
              'choirSpread',
              'triVoxSemis',
              'visualizerShape',
              'spotlightColors',
              'mixNotes',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'The model returned an empty patch response.' });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate vocal patch right now.';
      res.status(500).json({ error: message });
    }
  });

  // Emotional Self-Voice Lab (inspired by arXiv:2409.11531)
  app.post('/api/ai/emotional-self-voice', async (req, res) => {
    const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim() : '';
    const profile = typeof req.body?.profile === 'string' ? req.body.profile : 'confidence';

    if (!goal) {
      res.status(400).json({ error: 'Please share a vocal intention or goal to shape the affirmation.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check the Settings > Secrets panel.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You design supportive, concise first-person vocal affirmations and matching acoustic vocal-processing profiles inspired by affective voice research (prosody, warmth, clarity, harmonic grounding).',
        input: `Goal: "${goal}". Emotional profile: "${profile}". Return a short first-person affirmation (1 sentence) and calibrated vocal DSP adjustments.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              affirmationText: { type: 'string' },
              warmth: { type: 'integer' },
              clarity: { type: 'integer' },
              intensity: { type: 'integer' },
              formantShift: { type: 'integer' },
              reverbMix: { type: 'number' },
              rationale: { type: 'string' },
            },
            required: ['affirmationText', 'warmth', 'clarity', 'intensity', 'formantShift', 'reverbMix', 'rationale'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Empty response from emotional voice generator.' });
        return;
      }
      res.json(JSON.parse(raw));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate affirmation right now.';
      res.status(500).json({ error: message });
    }
  });

  // Smart Mix Engineer Advice
  app.post('/api/ai/mix-advice', async (req, res) => {
    const summary = typeof req.body?.summary === 'string' ? req.body.summary.trim() : '';
    if (!summary) {
      res.status(400).json({ error: 'Missing mix snapshot.' });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check the Settings > Secrets panel.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are a mixing engineer specializing in SSL Vocalstrip 2, Waves Silk Vocal, Clarity Vx DeReverb, and Vocal Rider. Give crisp, practical advice and numeric targets.',
        input: `Analyze this 4-channel vocal session and suggest concrete polish improvements:\n${summary}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              recommendations: { type: 'array', items: { type: 'string' } },
              suggestedSilk: { type: 'integer' },
              suggestedDeReverb: { type: 'integer' },
              suggestedRiderTargetDb: { type: 'integer' },
              suggestedAirGain: { type: 'number' },
            },
            required: ['headline', 'recommendations', 'suggestedSilk', 'suggestedDeReverb', 'suggestedRiderTargetDb', 'suggestedAirGain'],
          },
        },
      });
      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Empty response from mix advisor.' });
        return;
      }
      res.json(JSON.parse(raw));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to analyze mix right now.';
      res.status(500).json({ error: message });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Voxterra server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
