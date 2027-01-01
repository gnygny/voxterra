# Voxterra

Cross-country world vocal instrument, 4-channel vocal strip, 3D acoustic stage, and native build targets for **Windows**, **macOS**, **Linux**, and **Android**.

## Repository Layout

- `src/` — React + Vite + Express web studio (30 countries, 50 vocal performances per nation, 40 phrases per nation, 300 cross-country pairings, 400 presets, 48 kHz / 24-bit WAV pipeline).
- `native/voxterra-plugin/` — Rust (`nih-plug`) project exporting both:
  - **VST3 plugin** (`Voxterra.vst3`)
  - **Standalone executable** (`voxterra.exe` / `voxterra`)
- `android/` — Kotlin + Gradle Android wrapper bundling the compiled web studio offline via `WebViewAssetLoader` (supports microphone capture, MIDI capability, and touch layout).
- `.github/workflows/native-builds.yml` — Automated GitHub Actions builds for all platforms and tag-based releases.

## GitHub Automated Builds

1. Push this repository to GitHub (on `main` or `master`).
2. Open the **Actions** tab and watch **Build Voxterra (Standalone, VST3 & Android)** run (or trigger it manually with **Run workflow**).
3. Download finished artifacts from the completed workflow run:
   - `Voxterra-VST3-windows-x64.zip` & `Voxterra-Standalone-windows-x64.zip`
   - `Voxterra-VST3-macos-arm64.zip` & `Voxterra-Standalone-macos-arm64.zip`
   - `Voxterra-VST3-linux-x64.zip` & `Voxterra-Standalone-linux-x64.zip`
   - `Voxterra-Android-debug.apk` & `Voxterra-Android-release-unsigned.apk`
4. To publish a versioned GitHub Release automatically, push a tag such as `v1.0.0`:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

## Installing VST3 Plugins

- **Windows**: Extract `Voxterra.vst3` to `C:\Program Files\Common Files\VST3\`
- **macOS**: Extract `Voxterra.vst3` to `~/Library/Audio/Plug-Ins/VST3/` or `/Library/Audio/Plug-Ins/VST3/`
- **Linux**: Extract `Voxterra.vst3` to `~/.vst3/`

## Local Development

```bash
npm install
npm run dev        # Web studio on http://localhost:3000
npm run lint       # TypeScript check
npm run build      # Production web build
npm run android:sync # Copy dist/ into android/app/src/main/assets/www/
```
