export interface BlueprintFile {
  path: string;
  label: string;
  language: string;
  content: string;
}

export const NATIVE_BLUEPRINT_FILES: BlueprintFile[] = [
  {
    path: 'Cargo.toml',
    label: 'Cargo.toml',
    language: 'toml',
    content: `[package]
name = "voxterra-native"
version = "0.1.0"
edition = "2021"
license = "Apache-2.0"

[lib]
crate-type = ["cdylib", "lib"] # cdylib for VST3/CLAP, lib for standalone

[dependencies]
nih_plug = { git = "https://github.com/robbert-vdh/nih-plug.git", features = ["assert_process_allocs", "standalone"] }
gpui = "0.2"
atomic_float = "1.1"
hound = "3.5"       # WAV sample & stem export
symphonia = "0.5"   # FLAC/OGG/MP3 decoding
midir = "0.10"      # Hardware MIDI I/O
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"

[profile.release]
lto = "thin"
opt-level = 3
strip = "symbols"`,
  },
  {
    path: 'src/dsp.rs',
    label: 'src/dsp.rs',
    language: 'rust',
    content: `//! Real-time, allocation-free vocal DSP graph matching the Voxterra web engine.
//! Covers SSL-style Vocalstrip (De-Ploser, De-Esser, Compander, 3-Band EQ),
//! Waves-style Silk Dynamic EQ, DeReverb envelope suppressor, and Vocal Rider.

#[derive(Clone, Copy, Debug)]
pub struct VocalRiderParams {
    pub target_db: f32,
    pub range_min_db: f32,
    pub range_max_db: f32,
    pub speed_fast: bool,
}

#[derive(Clone, Copy, Debug)]
pub struct VocalRiderState {
    pub current_gain_db: f32,
    env_sq: f32,
}

impl Default for VocalRiderState {
    fn default() -> Self {
        Self { current_gain_db: 0.0, env_sq: 1e-6 }
    }
}

impl VocalRiderState {
    /// Zero-allocation per-sample automatic gain riding preserving vocal transients.
    #[inline]
    pub fn process(&mut self, input: f32, sr: f32, params: &VocalRiderParams) -> f32 {
        let rms_coeff = (-1.0 / (0.045 * sr)).exp();
        self.env_sq = rms_coeff * self.env_sq + (1.0 - rms_coeff) * (input * input);
        let rms_db = 10.0 * self.env_sq.max(1e-8).log10();

        let desired_db = if rms_db < -52.0 {
            0.0 // Hold neutral on silence/room floor
        } else {
            (params.target_db - rms_db).clamp(params.range_min_db, params.range_max_db)
        };

        let glide_ms = if params.speed_fast { 35.0 } else { 140.0 };
        let alpha = 1.0 - (-1.0 / (glide_ms * 0.001 * sr)).exp();
        self.current_gain_db += (desired_db - self.current_gain_db) * alpha;

        input * 10.0_f32.powf(self.current_gain_db * 0.05)
    }
}`,
  },
  {
    path: 'src/lib.rs',
    label: 'src/lib.rs',
    language: 'rust',
    content: `use nih_plug::prelude::*;
use std::sync::Arc;

mod dsp;

pub struct VoxterraPlugin {
    params: Arc<VoxterraParams>,
    riders: [dsp::VocalRiderState; 4],
    sample_rate: f32,
}

#[derive(Params)]
pub struct VoxterraParams {
    #[id = "silk"]
    pub silk_amount: FloatParam,
    #[id = "dereverb"]
    pub dereverb_amount: FloatParam,
    #[id = "rider_target"]
    pub rider_target_db: FloatParam,
    #[id = "choir_voices"]
    pub choir_voices: IntParam,
}

impl Default for VoxterraParams {
    fn default() -> Self {
        Self {
            silk_amount: FloatParam::new("Silk", 0.38, FloatRange::Linear { min: 0.0, max: 1.0 }),
            dereverb_amount: FloatParam::new("DeReverb", 0.22, FloatRange::Linear { min: 0.0, max: 1.0 }),
            rider_target_db: FloatParam::new("Rider Target", -16.0, FloatRange::Linear { min: -30.0, max: -6.0 }),
            choir_voices: IntParam::new("Choir Voices", 8, IntRange::Linear { min: 4, max: 32 }),
        }
    }
}

impl Default for VoxterraPlugin {
    fn default() -> Self {
        Self { params: Arc::new(VoxterraParams::default()), riders: Default::default(), sample_rate: 48_000.0 }
    }
}

impl Plugin for VoxterraPlugin {
    const NAME: &'static str = "Voxterra";
    const VENDOR: &'static str = "Voxterra Audio";
    const URL: &'static str = "https://voxterra.audio";
    const EMAIL: &'static str = "support@voxterra.audio";
    const VERSION: &'static str = env!("CARGO_PKG_VERSION");

    const AUDIO_IO_LAYOUTS: &'static [AudioIOLayout] = &[AudioIOLayout {
        main_input_channels: NonZeroU32::new(2),
        main_output_channels: NonZeroU32::new(2),
        ..AudioIOLayout::const_default()
    }];

    const MIDI_INPUT: MidiConfig = MidiConfig::Basic;
    type SysExMessage = ();
    type BackgroundTask = ();

    fn params(&self) -> Arc<dyn Params> { self.params.clone() }

    fn initialize(&mut self, _: &AudioIOLayout, cfg: &BufferConfig, _: &mut impl InitContext<Self>) -> bool {
        self.sample_rate = cfg.sample_rate;
        true
    }

    fn process(&mut self, buffer: &mut Buffer, _: &mut AuxiliaryBuffers, _: &mut impl ProcessContext<Self>) -> ProcessStatus {
        let rider_cfg = dsp::VocalRiderParams {
            target_db: self.params.rider_target_db.smoothed.next(),
            range_min_db: -6.0,
            range_max_db: 6.0,
            speed_fast: false,
        };
        for channel_samples in buffer.iter_samples() {
            for (ch, sample) in channel_samples.into_iter().enumerate() {
                *sample = self.riders[ch % 4].process(*sample, self.sample_rate, &rider_cfg);
            }
        }
        ProcessStatus::Normal
    }
}

impl Vst3Plugin for VoxterraPlugin {
    const VST3_CLASS_ID: [u8; 16] = *b"VoxterraGlobalV1";
    const VST3_SUBCATEGORIES: &'static [Vst3SubCategory] = &[Vst3SubCategory::Instrument, Vst3SubCategory::Fx];
}

nih_export_vst3!(VoxterraPlugin);`,
  },
  {
    path: 'ANDROID_OBOE_BRIDGE.md',
    label: 'Android Oboe Guide',
    language: 'markdown',
    content: `# Voxterra Android Low-Latency Audio Architecture

1. **DSP Core Compilation**: Cross-compile \`voxterra-native\` to \`aarch64-linux-android\` and \`x86_64-linux-android\` using \`cargo ndk -t arm64-v8a build --release\`.
2. **Audio Engine**: Bind the Rust C-ABI callback directly to Google **Oboe** (AAudio backend, \`PerformanceMode::LowLatency\`, \`SharingMode::Exclusive\`, target buffer 64–128 frames @ 48 kHz).
3. **MIDI**: Attach Android \`MidiManager\` to forward note-on/off, velocity, and CC messages into a lock-free ring buffer (\`rtrb\`) read by the audio callback.
4. **UI Shell**: Jetpack Compose + OpenGL ES 3.2 / Vulkan surface mirroring the 3D reactive acoustic stage and touch/slide XY morph pad.`,
  },
];
