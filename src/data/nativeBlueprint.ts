export interface BlueprintFile {
  path: string;
  label: string;
  language: string;
  content: string;
}

export const NATIVE_BLUEPRINT_FILES: BlueprintFile[] = [
  {
    path: '.github/workflows/native-builds.yml',
    label: 'GitHub Actions',
    language: 'yaml',
    content: `# Live workflow committed at .github/workflows/native-builds.yml
# Triggers on push to main/master, v* tags, pull requests, and manual dispatch.

jobs:
  web-check:
    runs-on: ubuntu-latest
    # Runs npm run lint, DSP unit tests (node:test), and vite build

  plugin-and-standalone:
    strategy:
      matrix:
        include:
          - { os: windows-latest, label: windows-x64, binary: voxterra.exe }
          - { os: macos-latest,   label: macos-arm64, binary: voxterra }
          - { os: ubuntu-latest,  label: linux-x64,   binary: voxterra }
    # Runs:
    #   cargo test --lib
    #   cargo xtask bundle voxterra --release   -> Voxterra.vst3
    #   cargo build --release --bin voxterra    -> Standalone executable

  android-apk:
    runs-on: ubuntu-latest
    # Runs:
    #   npm run build && npm run android:sync
    #   gradle -p android assembleDebug assembleRelease
    # Uploads Voxterra-Android-debug.apk & release-unsigned.apk

  release:
    # Automatically attaches all Windows/macOS/Linux/Android artifacts
    # to a GitHub Release whenever you push a v* tag (e.g. git tag v1.0.0).`,
  },
  {
    path: 'native/voxterra-plugin/Cargo.toml',
    label: 'Cargo.toml',
    language: 'toml',
    content: `[workspace]
members = ["xtask"]
resolver = "2"

[package]
name = "voxterra"
version = "1.0.0"
edition = "2021"
license = "Apache-2.0"

[lib]
crate-type = ["cdylib", "lib"]

[[bin]]
name = "voxterra"
path = "src/main.rs"

[dependencies]
nih_plug = { git = "https://github.com/robbert-vdh/nih-plug.git", features = ["assert_process_allocs", "standalone"] }

[profile.release]
lto = "thin"
opt-level = 3
strip = "symbols"`,
  },
  {
    path: 'native/voxterra-plugin/src/dsp.rs',
    label: 'Rust DSP',
    language: 'rust',
    content: `// Committed at native/voxterra-plugin/src/dsp.rs
// Allocation-free real-time stereo vocal DSP:
// - equal_power_crossfade(mix): Dual-country blend preserving energy
// - SilkDynamicEq: Dynamic harshness softener + air shelf
// - DeReverbSuppressor: Fast/slow envelope room-tail reduction
// - VocalRiderState: Smooth automatic level riding (holds on silence)
// - DualVoiceSynth: 8-voice MIDI-driven formant vocal instrument
// - soft_limit(sample): Smooth tanh ceiling preventing clipping
// - #[cfg(test)] unit tests verified automatically on GitHub Actions`,
  },
  {
    path: 'native/voxterra-plugin/src/lib.rs',
    label: 'VST3 & Standalone',
    language: 'rust',
    content: `// Committed at native/voxterra-plugin/src/lib.rs
// Exports both VST3 (nih_export_vst3!) and Standalone (src/main.rs).
//
// Parameters exposed to DAWs:
// - Country Blend A/B (%)
// - Humanize & Vibrato (%)
// - Silk Dynamic EQ (%)
// - DeReverb Focus (%)
// - Vocal Rider Target (dB)
// - Rider Fast Mode (bool)
// - Output Gain (dB)
//
// Run locally:
//   cd native/voxterra-plugin
//   cargo test --lib
//   cargo xtask bundle voxterra --release
//   cargo build --release --bin voxterra`,
  },
  {
    path: 'android/app/src/main/java/audio/voxterra/app/MainActivity.kt',
    label: 'Android APK',
    language: 'kotlin',
    content: `// Committed at android/app/src/main/java/audio/voxterra/app/MainActivity.kt
// Serves the compiled Vite dist/ bundle completely offline via
// AndroidX WebViewAssetLoader at https://appassets.androidplatform.net/index.html
//
// Sync web assets & build locally:
//   npm run build
//   npm run android:sync
//   gradle -p android assembleDebug assembleRelease
//
// Includes RECORD_AUDIO runtime permission bridge, hardware acceleration,
// MIDI feature declaration, and warm ebony (#0e0d0b) launch chrome.`,
  },
];
