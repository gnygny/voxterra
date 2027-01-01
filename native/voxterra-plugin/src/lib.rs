use nih_plug::prelude::*;
use std::sync::Arc;

pub mod dsp;

pub struct VoxterraPlugin {
    params: Arc<VoxterraParams>,
    strips: [dsp::ChannelStrip; 2],
    synth: dsp::DualVoiceSynth,
    sample_rate: f32,
}

#[derive(Params)]
pub struct VoxterraParams {
    #[id = "blend_ab"]
    pub blend_ab: FloatParam,

    #[id = "humanize"]
    pub humanize: FloatParam,

    #[id = "silk_amount"]
    pub silk_amount: FloatParam,

    #[id = "dereverb"]
    pub dereverb_amount: FloatParam,

    #[id = "rider_target"]
    pub rider_target_db: FloatParam,

    #[id = "rider_fast"]
    pub rider_fast: BoolParam,

    #[id = "output_gain"]
    pub output_gain: FloatParam,
}

impl Default for VoxterraParams {
    fn default() -> Self {
        Self {
            blend_ab: FloatParam::new(
                "Country Blend A/B",
                0.5,
                FloatRange::Linear { min: 0.0, max: 1.0 },
            )
            .with_unit("%")
            .with_value_to_string(formatters::v2s_f32_percentage(0))
            .with_string_to_value(formatters::s2v_f32_percentage()),

            humanize: FloatParam::new(
                "Humanize & Vibrato",
                0.35,
                FloatRange::Linear { min: 0.0, max: 1.0 },
            )
            .with_unit("%")
            .with_value_to_string(formatters::v2s_f32_percentage(0))
            .with_string_to_value(formatters::s2v_f32_percentage()),

            silk_amount: FloatParam::new(
                "Silk Dynamic EQ",
                0.38,
                FloatRange::Linear { min: 0.0, max: 1.0 },
            )
            .with_unit("%")
            .with_value_to_string(formatters::v2s_f32_percentage(0))
            .with_string_to_value(formatters::s2v_f32_percentage()),

            dereverb_amount: FloatParam::new(
                "DeReverb Focus",
                0.22,
                FloatRange::Linear { min: 0.0, max: 1.0 },
            )
            .with_unit("%")
            .with_value_to_string(formatters::v2s_f32_percentage(0))
            .with_string_to_value(formatters::s2v_f32_percentage()),

            rider_target_db: FloatParam::new(
                "Vocal Rider Target",
                -16.0,
                FloatRange::Linear {
                    min: -30.0,
                    max: -6.0,
                },
            )
            .with_unit(" dB")
            .with_value_to_string(formatters::v2s_f32_rounded(1)),

            rider_fast: BoolParam::new("Rider Fast Mode", false),

            output_gain: FloatParam::new(
                "Output Gain",
                util::db_to_gain(0.0),
                FloatRange::Skewed {
                    min: util::db_to_gain(-24.0),
                    max: util::db_to_gain(12.0),
                    factor: FloatRange::gain_skew_factor(-24.0, 12.0),
                },
            )
            .with_smoother(SmoothingStyle::Logarithmic(25.0))
            .with_unit(" dB")
            .with_value_to_string(formatters::v2s_f32_gain_to_db(1))
            .with_string_to_value(formatters::s2v_f32_gain_to_db()),
        }
    }
}

impl Default for VoxterraPlugin {
    fn default() -> Self {
        Self {
            params: Arc::new(VoxterraParams::default()),
            strips: [dsp::ChannelStrip::default(); 2],
            synth: dsp::DualVoiceSynth::default(),
            sample_rate: 48_000.0,
        }
    }
}

impl Plugin for VoxterraPlugin {
    const NAME: &'static str = "Voxterra";
    const VENDOR: &'static str = "Voxterra Audio";
    const URL: &'static str = "https://github.com";
    const EMAIL: &'static str = "support@voxterra.audio";
    const VERSION: &'static str = env!("CARGO_PKG_VERSION");

    const AUDIO_IO_LAYOUTS: &'static [AudioIOLayout] = &[AudioIOLayout {
        main_input_channels: NonZeroU32::new(2),
        main_output_channels: NonZeroU32::new(2),
        ..AudioIOLayout::const_default()
    }];

    const MIDI_INPUT: MidiConfig = MidiConfig::Basic;
    const SAMPLE_ACCURATE_AUTOMATION: bool = true;

    type SysExMessage = ();
    type BackgroundTask = ();

    fn params(&self) -> Arc<dyn Params> {
        self.params.clone()
    }

    fn initialize(
        &mut self,
        _audio_io_layout: &AudioIOLayout,
        buffer_config: &BufferConfig,
        _context: &mut impl InitContext<Self>,
    ) -> bool {
        self.sample_rate = buffer_config.sample_rate;
        self.strips[0].prepare(self.sample_rate);
        self.strips[1].prepare(self.sample_rate);
        self.synth.prepare(self.sample_rate);
        true
    }

    fn reset(&mut self) {
        self.strips[0].reset();
        self.strips[1].reset();
        self.synth.reset();
    }

    fn process(
        &mut self,
        buffer: &mut Buffer,
        _aux: &mut AuxiliaryBuffers,
        context: &mut impl ProcessContext<Self>,
    ) -> ProcessStatus {
        let mut next_event = context.next_event();
        let rider_fast = self.params.rider_fast.value();

        for (sample_id, mut channel_samples) in buffer.iter_samples().enumerate() {
            while let Some(event) = next_event {
                if event.timing() > sample_id as u32 {
                    break;
                }
                match event {
                    NoteEvent::NoteOn { note, velocity, .. } => {
                        self.synth.note_on(note, velocity);
                    }
                    NoteEvent::NoteOff { note, .. } => {
                        self.synth.note_off(note);
                    }
                    _ => {}
                }
                next_event = context.next_event();
            }

            let blend_ab = self.params.blend_ab.smoothed.next();
            let humanize = self.params.humanize.smoothed.next();
            let silk_amount = self.params.silk_amount.smoothed.next();
            let dereverb_amount = self.params.dereverb_amount.smoothed.next();
            let rider_target_db = self.params.rider_target_db.smoothed.next();
            let out_gain = self.params.output_gain.smoothed.next();

            let rider_cfg = dsp::VocalRiderParams {
                target_db: rider_target_db,
                range_min_db: -6.0,
                range_max_db: 6.0,
                speed_fast: rider_fast,
            };

            let (synth_l, synth_r) = self.synth.next_sample(blend_ab, humanize);

            for (ch_idx, sample) in channel_samples.iter_mut().enumerate() {
                let synth_ch = if ch_idx == 0 { synth_l } else { synth_r };
                let mixed = *sample + synth_ch;
                let processed = self.strips[ch_idx.min(1)].process(
                    mixed,
                    self.sample_rate,
                    silk_amount,
                    dereverb_amount,
                    &rider_cfg,
                );
                *sample = dsp::soft_limit(processed * out_gain);
            }
        }

        ProcessStatus::Normal
    }
}

impl Vst3Plugin for VoxterraPlugin {
    const VST3_CLASS_ID: [u8; 16] = *b"VoxterraGlobalV1";
    const VST3_SUBCATEGORIES: &'static [Vst3SubCategory] = &[
        Vst3SubCategory::Instrument,
        Vst3SubCategory::Fx,
        Vst3SubCategory::Dynamics,
    ];
}

nih_export_vst3!(VoxterraPlugin);
