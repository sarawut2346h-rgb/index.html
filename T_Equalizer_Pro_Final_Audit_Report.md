# T Equalizer Pro — Final source audit

Date: 2026-12-31

## Result

The current source candidate has passed the available static and structural checks. This is a source-level audit, not a release certification. No GitHub push or commit was performed.

## Stereo L/R implementation checked

- The UI maintains independent 31-band left and right Graphic EQ arrays and a LINK/SEPARATE toggle.
- LINK mode mirrors edits to both channels. SEPARATE mode updates only the selected channel.
- Both channel curves and link state are persisted and restored.
- `syncNative()` includes both channel curves in the DSP payload.
- The generated bridge validates, ramps, and forwards both channel arrays.
- Android API 28+ `DynamicsProcessing` applies separate post-EQ curves through `setPostEqByChannelIndex(0, ...)` and `(1, ...)`.
- Legacy Equalizer fallback does not guarantee independent L/R processing; the native status must be treated as partial when DynamicsProcessing is unavailable or fails.
- PEQ remains shared between channels. The in-app Web Audio preview does not yet mirror the independent native L/R Graphic EQ path.

## Static verification

- JavaScript and inline scripts: syntax checks passed.
- HTML: 5 files parsed; 165 IDs, no duplicates.
- CSS: 101 blocks/declaration sets parsed.
- XML: 5 files parsed.
- JSON: 8 files parsed.
- YAML: 5 files parsed.
- GitHub Actions shell blocks: 9 passed `bash -n`.
- Embedded Python heredocs: 3 compiled.
- Generated Java source: 6 heredoc outputs inspected; no Java syntax diagnostics. A full Android compile was not possible because Android SDK/Gradle and the Android/Capacitor dependency classpath are unavailable.
- `git diff --check`: passed.
- 32 source invariants passed, including stereo UI state, payload, bridge ramping, native per-channel EQ, persistence, and two-channel headroom.

## Not verified

- No APK build or GitHub Actions run was performed in this environment.
- No ADB install or physical playback test was performed.
- Independent L/R must be tested on the Samsung Galaxy A56 with left-only and right-only test signals.
- Android audio HAL behavior may vary; API 28+ availability alone does not prove that a particular device accepts and applies the effect.
- Android versions below API 28, or devices falling back to legacy Equalizer, cannot be assumed to support independent L/R.

## Release decision

Treat this archive as the latest source candidate for final build and device testing, not as a verified APK. Do not describe it as fully tested until the Android build and physical-device checks pass.
