# Phase 0 — Reader spike

Goal (SPEC §17): one EPUB + one PDF open, turn pages, resume position. No library, no settings.
Gate: page turns hold 60fps on a cheap Android **and feel good**. Everything else waits.

## Task list

### 1. Project shell
- [ ] `npm install` at the repo root (npm workspaces: `apps/mobile`, `packages/*`).
- [ ] `git submodule update --init` — pulls `packages/epub-engine/foliate-js` (MIT, tracked as a submodule so it can be updated; foliate-js has no releases yet).
- [ ] Generate the RN app shell: from the repo root, `npx @react-native-community/cli@latest init ReaderApp --directory apps.mobile.tmp --skip-install`, then move its `android/`, `ios/`, `App.tsx` entry wiring into `apps/mobile/` and delete the template `App.tsx` / `index.js` in favor of the ones in this repo. Enable New Architecture (`newArchEnabled=true` in `android/gradle.properties`, `RCT_NEW_ARCH_ENABLED=1` for iOS).

### 2. EPUB engine (WebView + foliate-js)
- [ ] Copy `packages/epub-engine/webview/` (index.html, reader.js, foliate-js) into `apps/mobile/android/app/src/main/assets/epub-viewer/` (a Gradle copy task or a prebuild script — keep it scripted, not manual).
- [ ] Place a small test EPUB at `apps/mobile/assets/test-book.epub` and hardcode its path in `apps/mobile/src/shell/App.tsx` for the spike.
- [ ] Verify the open path: app reads the EPUB file, base64s it, sends `{t:'open'}` over the bridge (see `packages/epub-engine/src/protocol.ts`). Replace with a streaming/custom-scheme transport **only if** >50 MB books stall — log it as a known follow-up, do not build it now.
- [ ] Verify `{t:'relocated'}` arrives with a locator carrying `totalProgression`, and that swipe/tap page turns fire `{t:'tap'}` → `engine.next()/prev()`.

### 3. PDF engine (PDFium TurboModule)
- [ ] Build PDFium static libs for Android (arm64-v8a + armeabi-v7a) from the [pdfium build](https://pdfium.googlesource.com/pdfium/) or fetch prebuilt binaries (BSD-3). Drop headers + `.a`/`.so` under `apps/mobile/native/android/pdfium/`.
- [ ] Wire the skeleton in `apps/mobile/native/android/` (`PdfiumModule.kt`, `pdfium/pdfium_jni.cpp`, `CMakeLists.txt`) into the app's Gradle/CMake build; register the package.
- [ ] Codegen the TurboModule spec in `apps/mobile/src/features/reader/pdf/NativePdfium.ts`.
- [ ] Verify `PdfEngine` (`apps/mobile/src/features/reader/pdf/PdfEngine.ts`) opens the test PDF, renders the visible tile, and page turns work. Tile LRU is implemented in `tile-cache.ts` — confirm the 64 MB cap holds with a 500 MB scanned PDF open.
- [ ] iOS: mirror with `apps/mobile/native/ios/Pdfium.{h,mm}` (PDFKit first is acceptable — `ReaderEngine` makes the swap invisible — but keep PDFium as the target).

### 4. Resume position
- [ ] Confirm `reading_state` round-trips: kill the app mid-book, reopen, land on the same locator (`apps/mobile/src/core/db/reading-state.ts`).
- [ ] Verify `totalProgression` is stable across font-size changes (EPUB) and page turns at chapter boundaries.

### 5. Feel the gate
- [ ] `adb shell dumpsys gfxinfo` or the RN perf monitor: no dropped frames during repeated page turns on the cheap Android.
- [ ] Read for ten minutes. If it feels janky, fix that before writing a single line of library UI (SPEC §19).

## Known follow-ups (do NOT build in Phase 0)
- Selection → highlight pipeline (`selected` message is stubbed in the webview reader).
- Layout cache keyed on layout params (SPEC §5) — spike keeps per-section layout only.
- Streaming EPUB transport into the WebView instead of base64.
- Search: `search` messages are typed but unimplemented; foliate-js's `search.js` is the eventual engine.
