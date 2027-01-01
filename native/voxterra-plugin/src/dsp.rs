//! Real-time, allocation-free vocal DSP graph matching the Voxterra web studio.
//! Includes equal-power dual-country crossfade, Silk dynamic resonance softener,
//! envelope DeReverb suppressor, automatic Vocal Rider, and an 8-voice MIDI
//! dual-formant vocal synth for standalone/instrument playback.

use std::f32::consts::{PI, TAU};

/// Equal-power crossfade gains for Voice A / Voice B (`mix` in `0.0..=1.0`).
#[inline]
pub fn equal_power_crossfade(mix: f32) -> (f32, f32) {
    let clamped = mix.clamp(0.0, 1.0);
    let angle = clamped * (PI * 0.5);
    (angle.cos(), angle.sin())
}

/// Smooth soft limiter preventing harsh digital clipping above 0 dBFS.
#[inline]
pub fn soft_limit(sample: f32) -> f32 {
    if !sample.is_finite() {
        return 0.0;
    }
    (sample * 0.92).tanh() / 0.92_f32.tanh()
}

/// Convert MIDI note number to frequency in Hz (A4 = 440 Hz).
#[inline]
pub fn midi_to_hz(note: u8) -> f32 {
    440.0 * 2.0_f32.powf((note as f32 - 69.0) / 12.0)
}

#[derive(Clone, Copy, Debug, Default)]
pub struct Biquad {
    b0: f32,
    b1: f32,
    b2: f32,
    a1: f32,
    a2: f32,
    z1: f32,
    z2: f32,
}

impl Biquad {
    pub fn reset(&mut self) {
        self.z1 = 0.0;
        self.z2 = 0.0;
    }

    pub fn set_bandpass(&mut self, sr: f32, freq_hz: f32, q: f32) {
        let f = freq_hz.clamp(40.0, sr * 0.45);
        let omega = TAU * f / sr.max(1.0);
        let sin_w = omega.sin();
        let cos_w = omega.cos();
        let alpha = sin_w / (2.0 * q.max(0.1));
        let a0 = 1.0 + alpha;
        self.b0 = alpha / a0;
        self.b1 = 0.0;
        self.b2 = -alpha / a0;
        self.a1 = (-2.0 * cos_w) / a0;
        self.a2 = (1.0 - alpha) / a0;
    }

    pub fn set_peaking(&mut self, sr: f32, freq_hz: f32, q: f32, gain_db: f32) {
        let f = freq_hz.clamp(40.0, sr * 0.45);
        let a = 10.0_f32.powf(gain_db / 40.0);
        let omega = TAU * f / sr.max(1.0);
        let sin_w = omega.sin();
        let cos_w = omega.cos();
        let alpha = sin_w / (2.0 * q.max(0.1));
        let a0 = 1.0 + alpha / a;
        self.b0 = (1.0 + alpha * a) / a0;
        self.b1 = (-2.0 * cos_w) / a0;
        self.b2 = (1.0 - alpha * a) / a0;
        self.a1 = (-2.0 * cos_w) / a0;
        self.a2 = (1.0 - alpha / a) / a0;
    }

    pub fn set_high_shelf(&mut self, sr: f32, freq_hz: f32, gain_db: f32) {
        let f = freq_hz.clamp(1200.0, sr * 0.45);
        let a = 10.0_f32.powf(gain_db / 40.0);
        let omega = TAU * f / sr.max(1.0);
        let sin_w = omega.sin();
        let cos_w = omega.cos();
        let sqrt_a = a.sqrt();
        let alpha = sin_w * 0.5 * 2.0_f32.sqrt();
        let a0 = (a + 1.0) - (a - 1.0) * cos_w + 2.0 * sqrt_a * alpha;
        self.b0 = (a * ((a + 1.0) + (a - 1.0) * cos_w + 2.0 * sqrt_a * alpha)) / a0;
        self.b1 = (-2.0 * a * ((a - 1.0) + (a + 1.0) * cos_w)) / a0;
        self.b2 = (a * ((a + 1.0) + (a - 1.0) * cos_w - 2.0 * sqrt_a * alpha)) / a0;
        self.a1 = (2.0 * ((a - 1.0) - (a + 1.0) * cos_w)) / a0;
        self.a2 = ((a + 1.0) - (a - 1.0) * cos_w - 2.0 * sqrt_a * alpha) / a0;
    }

    #[inline]
    pub fn process(&mut self, x: f32) -> f32 {
        let y = self.b0 * x + self.z1;
        self.z1 = self.b1 * x - self.a1 * y + self.z2;
        self.z2 = self.b2 * x - self.a2 * y;
        y
    }
}

/// Waves Silk-style dynamic harshness softener targeting upper vocal presence.
#[derive(Clone, Copy, Debug, Default)]
pub struct SilkDynamicEq {
    detector: Biquad,
    attenuator: Biquad,
    air_shelf: Biquad,
    env: f32,
    sample_rate: f32,
    update_counter: u32,
}

impl SilkDynamicEq {
    pub fn prepare(&mut self, sr: f32) {
        self.sample_rate = sr.max(8000.0);
        self.detector.set_bandpass(self.sample_rate, 3600.0, 1.4);
        self.attenuator.set_peaking(self.sample_rate, 3600.0, 1.6, 0.0);
        self.air_shelf.set_high_shelf(self.sample_rate, 9500.0, 1.5);
        self.env = 0.0;
        self.update_counter = 0;
    }

    pub fn reset(&mut self) {
        self.detector.reset();
        self.attenuator.reset();
        self.air_shelf.reset();
        self.env = 0.0;
        self.update_counter = 0;
    }

    #[inline]
    pub fn process(&mut self, input: f32, amount: f32) -> f32 {
        let sr = self.sample_rate.max(8000.0);
        let side = self.detector.process(input).abs();
        let coeff = if side > self.env {
            (-1.0 / (0.008 * sr)).exp()
        } else {
            (-1.0 / (0.085 * sr)).exp()
        };
        self.env = coeff * self.env + (1.0 - coeff) * side;

        // Recompute coefficients every 32 samples to stay ultra-lightweight in process()
        if self.update_counter == 0 {
            let excess = (self.env - 0.08).max(0.0);
            let cut_db = -(excess * 38.0 * amount.clamp(0.0, 1.0)).clamp(0.0, 9.0);
            self.attenuator.set_peaking(sr, 3600.0, 1.6, cut_db);
            self.air_shelf.set_high_shelf(sr, 9500.0, amount.clamp(0.0, 1.0) * 2.4);
        }
        self.update_counter = (self.update_counter + 1) & 31;

        let tamed = self.attenuator.process(input);
        self.air_shelf.process(tamed)
    }
}

/// Envelope-based room-tail suppressor inspired by Clarity Vx DeReverb.
#[derive(Clone, Copy, Debug, Default)]
pub struct DeReverbSuppressor {
    fast_env: f32,
    slow_env: f32,
}

impl DeReverbSuppressor {
    pub fn reset(&mut self) {
        self.fast_env = 0.0;
        self.slow_env = 0.0;
    }

    #[inline]
    pub fn process(&mut self, input: f32, sr: f32, amount: f32) -> f32 {
        let sr = sr.max(8000.0);
        let abs_in = input.abs();
        let fast_c = (-1.0 / (0.012 * sr)).exp();
        let slow_c = (-1.0 / (0.160 * sr)).exp();
        self.fast_env = fast_c * self.fast_env + (1.0 - fast_c) * abs_in;
        self.slow_env = slow_c * self.slow_env + (1.0 - slow_c) * abs_in;

        let ratio = if self.slow_env > 1e-5 {
            (self.fast_env / self.slow_env).clamp(0.0, 1.5)
        } else {
            1.0
        };
        let tail_mask = (1.0 - ratio).clamp(0.0, 1.0);
        let gain = 1.0 - tail_mask * amount.clamp(0.0, 1.0) * 0.65;
        input * gain
    }
}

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
        Self {
            current_gain_db: 0.0,
            env_sq: 1e-8,
        }
    }
}

impl VocalRiderState {
    pub fn reset(&mut self) {
        self.current_gain_db = 0.0;
        self.env_sq = 1e-8;
    }

    #[inline]
    pub fn process(&mut self, input: f32, sr: f32, params: &VocalRiderParams) -> f32 {
        let sr = sr.max(8000.0);
        let rms_coeff = (-1.0 / (0.045 * sr)).exp();
        self.env_sq = rms_coeff * self.env_sq + (1.0 - rms_coeff) * (input * input);
        let rms_db = 10.0 * self.env_sq.max(1e-8).log10();

        let desired_db = if rms_db < -52.0 {
            0.0
        } else {
            (params.target_db - rms_db).clamp(params.range_min_db, params.range_max_db)
        };

        let glide_ms = if params.speed_fast { 35.0 } else { 140.0 };
        let alpha = 1.0 - (-1.0 / (glide_ms * 0.001 * sr)).exp();
        self.current_gain_db += (desired_db - self.current_gain_db) * alpha;

        input * 10.0_f32.powf(self.current_gain_db * 0.05)
    }
}

/// Simple stereo channel strip combining Silk EQ, DeReverb, and Vocal Rider.
#[derive(Clone, Copy, Debug, Default)]
pub struct ChannelStrip {
    silk: SilkDynamicEq,
    dereverb: DeReverbSuppressor,
    rider: VocalRiderState,
}

impl ChannelStrip {
    pub fn prepare(&mut self, sr: f32) {
        self.silk.prepare(sr);
        self.dereverb.reset();
        self.rider.reset();
    }

    pub fn reset(&mut self) {
        self.silk.reset();
        self.dereverb.reset();
        self.rider.reset();
    }

    #[inline]
    pub fn process(
        &mut self,
        input: f32,
        sr: f32,
        silk_amount: f32,
        dereverb_amount: f32,
        rider_params: &VocalRiderParams,
    ) -> f32 {
        let dry_tail = self.dereverb.process(input, sr, dereverb_amount);
        let silky = self.silk.process(dry_tail, silk_amount);
        self.rider.process(silky, sr, rider_params)
    }
}

const MAX_VOICES: usize = 8;

#[derive(Clone, Copy, Debug, Default)]
struct FormantVoice {
    active: bool,
    releasing: bool,
    note: u8,
    velocity: f32,
    phase: f32,
    vib_phase: f32,
    env: f32,
    formant_a: Biquad,
    formant_b: Biquad,
}

/// Lightweight 8-voice dual-country formant vocal synth driven by MIDI notes.
#[derive(Clone, Copy, Debug)]
pub struct DualVoiceSynth {
    voices: [FormantVoice; MAX_VOICES],
    sample_rate: f32,
}

impl Default for DualVoiceSynth {
    fn default() -> Self {
        Self {
            voices: [FormantVoice::default(); MAX_VOICES],
            sample_rate: 48_000.0,
        }
    }
}

impl DualVoiceSynth {
    pub fn prepare(&mut self, sr: f32) {
        self.sample_rate = sr.max(8000.0);
        self.reset();
    }

    pub fn reset(&mut self) {
        for v in &mut self.voices {
            *v = FormantVoice::default();
        }
    }

    pub fn note_on(&mut self, note: u8, velocity: f32) {
        let idx = self
            .voices
            .iter()
            .position(|v| !v.active)
            .or_else(|| {
                self.voices
                    .iter()
                    .enumerate()
                    .filter(|(_, v)| v.releasing)
                    .min_by(|a, b| a.1.env.total_cmp(&b.1.env))
                    .map(|(i, _)| i)
            })
            .or_else(|| {
                self.voices
                    .iter()
                    .enumerate()
                    .min_by(|a, b| a.1.env.total_cmp(&b.1.env))
                    .map(|(i, _)| i)
            })
            .unwrap_or(0);
        let voice = &mut self.voices[idx];
        voice.active = true;
        voice.releasing = false;
        voice.note = note;
        voice.velocity = velocity.clamp(0.05, 1.0);
        voice.phase = 0.0;
        voice.vib_phase = (note as f32) * 0.73;
        voice.env = 0.0;
        voice.formant_a.set_bandpass(self.sample_rate, 680.0, 4.2);
        voice.formant_b.set_bandpass(self.sample_rate, 1180.0, 4.8);
    }

    pub fn note_off(&mut self, note: u8) {
        for v in &mut self.voices {
            if v.active && v.note == note {
                v.releasing = true;
            }
        }
    }

    #[inline]
    pub fn next_sample(&mut self, blend_ab: f32, humanize: f32) -> (f32, f32) {
        let sr = self.sample_rate.max(8000.0);
        let (gain_a, gain_b) = equal_power_crossfade(blend_ab);
        let mut left = 0.0_f32;
        let mut right = 0.0_f32;

        let attack_step = 1.0 / (0.045 * sr);
        let release_step = 1.0 / (0.280 * sr);

        for (i, v) in self.voices.iter_mut().enumerate() {
            if !v.active {
                continue;
            }
            if v.releasing {
                v.env -= release_step;
                if v.env <= 0.0 {
                    v.active = false;
                    v.env = 0.0;
                    continue;
                }
            } else {
                v.env = (v.env + attack_step).min(1.0);
            }

            let vib_rate = 4.6 + (i as f32) * 0.17;
            v.vib_phase = (v.vib_phase + vib_rate / sr) % 1.0;
            let vib_depth = 0.004 + humanize.clamp(0.0, 1.0) * 0.011;
            let freq = midi_to_hz(v.note) * (1.0 + (v.vib_phase * TAU).sin() * vib_depth);

            v.phase = (v.phase + freq / sr) % 1.0;
            // Warm glottal saw/sine blend
            let raw = (v.phase * 2.0 - 1.0) * 0.45 + (v.phase * TAU).sin() * 0.55;
            let voice_a = v.formant_a.process(raw) * gain_a;
            let voice_b = v.formant_b.process(raw) * gain_b;

            let amp = v.env * v.velocity * 0.24;
            left += (voice_a * 0.72 + voice_b * 0.28) * amp;
            right += (voice_a * 0.28 + voice_b * 0.72) * amp;
        }

        (left, right)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn crossfade_conserves_energy() {
        for i in 0..=20 {
            let mix = i as f32 / 20.0;
            let (a, b) = equal_power_crossfade(mix);
            let energy = a * a + b * b;
            assert!((energy - 1.0).abs() < 1e-5, "energy drift at {mix}: {energy}");
        }
    }

    #[test]
    fn rider_holds_neutral_on_silence() {
        let mut rider = VocalRiderState::default();
        let params = VocalRiderParams {
            target_db: -16.0,
            range_min_db: -6.0,
            range_max_db: 6.0,
            speed_fast: false,
        };
        for _ in 0..1024 {
            let out = rider.process(0.0, 48_000.0, &params);
            assert!(out.abs() < 1e-6);
        }
        assert!(rider.current_gain_db.abs() < 0.1);
    }

    #[test]
    fn synth_produces_finite_stereo_signal() {
        let mut synth = DualVoiceSynth::default();
        synth.prepare(48_000.0);
        synth.note_on(60, 0.85);
        synth.note_on(67, 0.72);
        let mut peak = 0.0_f32;
        for _ in 0..4800 {
            let (l, r) = synth.next_sample(0.5, 0.4);
            assert!(l.is_finite() && r.is_finite());
            peak = peak.max(l.abs()).max(r.abs());
        }
        assert!(peak > 0.01, "expected audible formant output, got {peak}");
        synth.note_off(60);
        synth.note_off(67);
    }

    #[test]
    fn channel_strip_stays_bounded() {
        let mut strip = ChannelStrip::default();
        strip.prepare(48_000.0);
        let params = VocalRiderParams {
            target_db: -18.0,
            range_min_db: -6.0,
            range_max_db: 6.0,
            speed_fast: true,
        };
        for n in 0..2048 {
            let x = (n as f32 * 0.08).sin() * 0.5;
            let y = soft_limit(strip.process(x, 48_000.0, 0.5, 0.35, &params));
            assert!(y.is_finite() && y.abs() <= 1.2);
        }
    }
}
