# Reader App — Complete Project Specification

---

## 1. Product definition

**What it is:** A beautiful, fast, offline-first book reader for iOS and Android that opens EPUB and PDF files the user already has, and lets them make the reading experience entirely their own.

**Who it's for:** People who download books from the internet and read seriously — students, heavy readers, people who annotate. Not casual buyers (they use Kindle). Your user has 200 files in their Downloads folder and no app that treats them well.

**The promise:** *"Your books, your rules."* Every aspect of how a page looks and behaves is adjustable, and the app never fights the user about it.

**Design principles (use these to settle arguments later):**
1. **The page is the product.** Chrome, menus, and library are servants. Reading surface gets the best engineering.
2. **Never fail to open a book.** Malformed metadata is not a reason to reject a file.
3. **Settings are data, not code.** Anything a user can change should be serializable, exportable, and shareable.
4. **Offline is the default.** Network is an enhancement, never a dependency.
5. **60fps or it's not done.** Smoothness is a feature, not a polish pass.
6. **Locators, not pages.** Nothing in the app hardcodes the idea of a page number.

**Explicit non-goals (v1):** DRM, a bookstore, social features, PDF editing, handwriting/Apple Pencil ink, audiobook sync, MOBI/AZW3, comics (CBZ). Write these down and defend them — scope creep is the only thing that kills a project like this.

---

## 2. Stack

**Chosen: React Native + TypeScript, New Architecture (Fabric + TurboModules).**

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript (strict) | One language for app, EPUB engine, and future backend |
| Framework | React Native, New Architecture | Both platforms, one codebase, JSI means no bridge cost |
| EPUB engine | **Foliate-js** in a WebView | EPUB *is* HTML. One engine, both platforms. |
| PDF engine | **PDFium** via custom TurboModule (Android JNI + iOS) | BSD license, Chrome-grade, full text/annotation access |
| Animation/gesture | Reanimated + Gesture Handler | UI-thread worklets → real 60/120fps page turns |
| Custom drawing | React Native Skia | Highlight overlays, progress scrubber, page-curl if you want it |
| Database | SQLite via `op-sqlite` (JSI) + Drizzle ORM | Synchronous reads, typed schema, real migrations |
| Preferences | MMKV | Instant settings reads, no async on the render path |
| State | Zustand + TanStack Query | Small, predictable, no ceremony |
| Navigation | React Navigation (native stack) | Native transitions matter for perceived quality |
| Files/crypto | Expo File System + streaming SHA-256 | Large-file safe |

**Why this over the alternatives:** the EPUB rendering engine is the hardest shared component, and in React Native it's genuinely *shared* — the same JS runs on both platforms inside the WebView. Native would mean writing it twice. KMP would mean bridging to two different WebViews anyway.

**Flip conditions:**
- You already know **Kotlin/Java** → use Kotlin Multiplatform + Compose Multiplatform instead. Same architecture, same schema, different UI language.
- You already know **Swift and Kotlin both**, and accept 2× work → go fully native with Readium Mobile. Highest ceiling, slowest.
- You know **none of these** → stay with the default. TypeScript is the best first language for this project.

**License register (check before shipping):** PDFium = BSD-3 ✅. **MuPDF = AGPL — do not use in a closed-source app.** Foliate-js = MIT. Fonts: Literata, Source Serif 4, Inter, Atkinson Hyperlegible, OpenDyslexic — all OFL-family, but verify each and ship the license files in an About screen.

---

## 3. System architecture

```
┌──────────────────────────────────────────────────────────┐
│  UI SHELL                                                │
│  Library · Reader chrome · Notes inbox · Settings · Themes│
├──────────────────────────────────────────────────────────┤
│  DOMAIN (pure TypeScript, zero native imports)            │
│  Book · Locator · Progress · Annotation · Theme · Cascade │
├──────────────────────────────────────────────────────────┤
│  READER ENGINE INTERFACE                                  │
│         ┌──────────────┴──────────────┐                  │
│    EpubEngine                   PdfEngine                │
│    (WebView + Foliate-js)       (PDFium TurboModule)     │
├──────────────────────────────────────────────────────────┤
│  SERVICES                                                 │
│  Import · Metadata · Search · TTS · Dictionary · Stats · Sync│
├──────────────────────────────────────────────────────────┤
│  PLATFORM                                                 │
│  SQLite · FileStore(hash) · MMKV · OS integration         │
└──────────────────────────────────────────────────────────┘
```

**The dependency rule, enforced by ESLint `no-restricted-imports`:**

> `shell`, `domain`, and `annotations` may **never** import from `epub` or `pdf`. They speak only `ReaderEngine` and `Locator`.

This one rule is what keeps the project from turning into spaghetti at month six. Break it once and you'll break it fifty times.

---

## 4. The reader abstraction

This is the most important code in the app. Get it right in week one.

```ts
// ---------- Locators: format-agnostic position ----------
type EpubLocator = {
  kind: 'epub';
  href: string;          // spine item, e.g. "OEBPS/ch07.xhtml"
  progression: number;   // 0..1 within that item
  cfi?: string;          // canonical fragment identifier
  totalProgression: number; // 0..1 across whole book
};

type PdfLocator = {
  kind: 'pdf';
  page: number;          // 0-indexed
  rect?: Rect;           // optional zoom/pan target
  totalProgression: number; // 0..1 across whole book
};

type Locator = EpubLocator | PdfLocator;

// ---------- The engine contract ----------
interface ReaderEngine {
  open(uri: string, opts: OpenOptions): Promise<DocumentInfo>;
  close(): Promise<void>;

  // Navigation
  goTo(loc: Locator, animated?: boolean): Promise<void>;
  next(): Promise<void>;
  prev(): Promise<void>;
  locatorAt(fraction: number): Promise<Locator>;   // scrubber → position
  currentLocator(): Locator;

  // Content
  tableOfContents(): Promise<TocEntry[]>;
  extractText(loc: Locator): Promise<string>;      // TTS, dictionary, export
  search(query: string, opts?: SearchOpts): AsyncIterable<SearchHit>;

  // Appearance
  applyTheme(theme: ResolvedTheme): Promise<void>;

  // Lifecycle events
  on(event: 'locator-changed', cb: (l: Locator) => void): Unsubscribe;
  on(event: 'selection', cb: (s: SelectionPayload) => void): Unsubscribe;
  on(event: 'tap-zone', cb: (z: ZoneId) => void): Unsubscribe;
  on(event: 'layout-ready', cb: () => void): Unsubscribe;
}

type DocumentInfo = {
  title?: string; author?: string; language?: string;
  coverUri?: string; pageCount?: number;  // PDF only
  parseStatus: 'ok' | 'partial' | 'failed';
  warnings: string[];
};
```

**Progress normalization:** every locator carries `totalProgression ∈ [0,1]`. The scrubber, the library's progress ring, reading stats, and cross-device sync all use this single number. PDF computes it as `(page + 1) / pageCount`. EPUB gets it from spine weights. The user sees "42%" or "Page 142" depending on format — but the app internally only ever thinks in fractions.

---

## 5. EPUB engine design

**An EPUB is a ZIP** containing `META-INF/container.xml` → an OPF manifest (spine order + metadata) → XHTML content documents + CSS + images + a nav/NCX table of contents.

**Rendering approach:** WebView hosts Foliate-js, which handles unzipping, spine traversal, pagination, and CFI generation. React Native communicates over a typed message bridge.

**Pagination strategy:** CSS multi-column layout inside the WebView, one column per screen. This gives crisp text, native font rendering, real text selection, and instant reflow.

**The bridge protocol:**
```ts
type ToWebview =
  | { t: 'open'; data: ArrayBuffer; theme: ResolvedTheme }
  | { t: 'goTo'; locator: EpubLocator }
  | { t: 'theme'; theme: ResolvedTheme }
  | { t: 'search'; q: string; id: string }
  | { t: 'highlight'; anchor: EpubAnchor; color: string };

type FromWebview =
  | { t: 'ready'; toc: TocEntry[]; totalProgression: number }
  | { t: 'relocated'; locator: EpubLocator }
  | { t: 'selected'; anchor: EpubAnchor; text: string; rect: DOMRect }
  | { t: 'tap'; x: number; y: number; w: number; h: number }
  | { t: 'error'; code: string; recoverable: boolean };
```

**Critical performance details:**
- **Layout cache** keyed by `hash(bookId + font + size + lineHeight + margins + viewport)`. Changing font size must not re-lay-out 400 chapters. Cache per-chapter layouts; invalidate lazily.
- **Preload adjacent spine items** so chapter boundaries don't stutter.
- **Font-size changes**: apply to current chapter instantly, repaginate the rest in the background, keep `totalProgression` stable so the user doesn't lose their place. This is the single most common bug in EPUB readers.
- **Images**: lazy-load, cap decode size, respect `max-width: 100%`.
- **Tolerance**: strip broken CSS, ignore missing manifest entries, fall back to spine order if nav is corrupt. Log a warning, never throw.

**Dark mode:** inject a theme stylesheet that overrides `color`/`background` on `body` and forces `img { filter: brightness(.85) }` rather than inverting everything.

---

## 6. PDF engine design

**Rendering:** PDFium behind a TurboModule. Android via JNI, iOS via C++ interop (or PDFKit if you want to start simpler and swap later — the `ReaderEngine` interface makes that swap invisible).

**Do not use Android's built-in `PdfRenderer`.** No text extraction, no search, no annotation support. It's a dead end.

**Tiled rendering pipeline:**
```
Viewport + zoom
   → compute visible tiles (256 or 512 px)
   → check LRU bitmap cache
   → miss? dispatch to render thread pool (2–4 threads)
   → upload to Skia surface / native ImageView
   → prefetch ring: next page + prev page at fit-width scale
```

**Memory math you must respect:** one A4 page at 300 DPI = 2480 × 3508 px × 4 bytes ≈ **35 MB**. Three of those and a mid-range Android kills your app. Hence: tiles, not full pages. Cap the bitmap cache at ~60–80 MB and evict aggressively.

**Zoom:** re-render tiles at the new scale, don't upscale a cached bitmap. Show a low-res placeholder during the render so it feels instant.

**PDF-specific features that make the app feel premium:**
- **Auto-crop white margins** — detect the content bounding box per page (or per document, sampled) and trim. Transforms scanned books on a phone.
- Fit-width / fit-height / fit-page / custom zoom, with double-tap toggle.
- **Dark mode done right:** dim/sepia overlay, or invert only text+vector layers. Never naive full-page inversion — it turns photographs into negatives.
- Two-page spread on tablets in landscape.
- Continuous vertical scroll mode alongside paged mode.

**Scanned PDFs:** no text layer means no search, no TTS, no highlights. Detect this at import (`extractText` on a sample page returns empty), flag the book, and show a subtle "Text layer unavailable — OCR coming later" hint. OCR via Apple Vision / ML Kit is a v2 feature.

---

## 7. Data model — full schema

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ============ BOOKS ============
CREATE TABLE books (
  id              TEXT PRIMARY KEY,      -- uuid v4
  sha256          TEXT NOT NULL UNIQUE,  -- dedupe key
  format          TEXT NOT NULL CHECK(format IN ('epub','pdf')),
  title           TEXT NOT NULL,
  sort_title      TEXT,
  author          TEXT,
  series          TEXT,
  series_index    REAL,
  language        TEXT,
  publisher       TEXT,
  published_year  INTEGER,
  description     TEXT,
  file_path       TEXT NOT NULL,
  file_size       INTEGER NOT NULL,
  cover_path      TEXT,
  page_count      INTEGER,               -- PDF only
  has_text_layer  INTEGER NOT NULL DEFAULT 1,
  parse_status    TEXT NOT NULL DEFAULT 'ok',  -- ok|partial|failed
  parse_warnings  TEXT,                  -- JSON array
  is_missing      INTEGER NOT NULL DEFAULT 0,
  added_at        INTEGER NOT NULL,
  last_opened_at  INTEGER,
  updated_at      INTEGER NOT NULL,
  deleted_at      INTEGER
);
CREATE INDEX idx_books_last_opened ON books(last_opened_at DESC);
CREATE INDEX idx_books_author      ON books(sort_title);

-- ============ READING POSITION ============
CREATE TABLE reading_state (
  book_id         TEXT PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE,
  locator_json    TEXT NOT NULL,
  progress        REAL NOT NULL,         -- 0..1, denormalized for fast library render
  chapter_title   TEXT,
  updated_at      INTEGER NOT NULL,
  device_id       TEXT NOT NULL
);

-- ============ ANNOTATIONS ============
CREATE TABLE annotations (
  id           TEXT PRIMARY KEY,
  book_id      TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  kind         TEXT NOT NULL CHECK(kind IN ('highlight','underline','note','bookmark')),
  anchor_json  TEXT NOT NULL,            -- see §9
  locator_json TEXT NOT NULL,            -- for jumping back
  progress     REAL NOT NULL,
  color        TEXT,                     -- theme token name, not raw hex
  style        TEXT,                     -- highlight|underline|squiggle
  selected_text TEXT,                    -- the highlighted passage
  note_md      TEXT,                     -- user's written note (Markdown)
  chapter_title TEXT,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  deleted_at   INTEGER,
  device_id    TEXT NOT NULL
);
CREATE INDEX idx_ann_book     ON annotations(book_id, progress);
CREATE INDEX idx_ann_updated  ON annotations(updated_at);
CREATE VIRTUAL TABLE annotations_fts USING fts5(
  selected_text, note_md, content='annotations', content_rowid='rowid'
);

-- ============ TAGS ============
CREATE TABLE tags (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, color TEXT);
CREATE TABLE annotation_tags (
  annotation_id TEXT REFERENCES annotations(id) ON DELETE CASCADE,
  tag_id        TEXT REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (annotation_id, tag_id)
);

-- ============ SETTINGS CASCADE ============
CREATE TABLE settings (
  scope     TEXT NOT NULL CHECK(scope IN ('global','collection','book')),
  scope_id  TEXT NOT NULL DEFAULT '',
  key       TEXT NOT NULL,
  value     TEXT NOT NULL,               -- JSON
  PRIMARY KEY (scope, scope_id, key)
);

-- ============ THEMES ============
CREATE TABLE themes (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  tokens_json TEXT NOT NULL,
  is_builtin  INTEGER NOT NULL DEFAULT 0,
  is_dark     INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);

-- ============ COLLECTIONS ============
CREATE TABLE collections (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, sort_order INTEGER,
  created_at INTEGER NOT NULL
);
CREATE TABLE book_collections (
  book_id TEXT REFERENCES books(id) ON DELETE CASCADE,
  collection_id TEXT REFERENCES collections(id) ON DELETE CASCADE,
  PRIMARY KEY (book_id, collection_id)
);

-- ============ READING STATS ============
CREATE TABLE reading_sessions (
  id TEXT PRIMARY KEY,
  book_id TEXT REFERENCES books(id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  progress_start REAL, progress_end REAL,
  pages_read INTEGER
);

-- ============ SYNC (built now, used later) ============
CREATE TABLE sync_state (
  entity TEXT PRIMARY KEY, last_cursor TEXT, last_pushed_at INTEGER
);
```

**Three decisions baked in that will save you months:**

1. **`updated_at` + `device_id` + `deleted_at` on every syncable row.** Sync becomes a feature you *add*, not a migration you *survive*. Tombstones mean deletes propagate correctly.
2. **Annotations reference anchors, never page numbers.** Repagination can't destroy them.
3. **`color` stores a theme token name** (`"highlight.yellow"`), not a hex value. Switch themes and your highlights recolor harmoniously instead of clashing.

---

## 8. File storage & import

**Storage layout:**
```
<AppSupport>/
  books/<sha256[0:2]>/<sha256>.epub     ← content-addressed
  covers/<bookId>.webp                   ← 400px, generated
  thumbs/<bookId>.webp                   ← 80px, library grid
  exports/
  db/reader.sqlite
```

Content-addressing gives you free deduplication, trivial re-import detection, and a natural sync key.

**Import pipeline:**
```
source → stream to temp → SHA-256 (streaming, never load whole file)
  → dedupe check → copy into store
  → parse metadata (tolerant) → extract/generate cover
  → insert book row → index → done
```

**Cover extraction:** EPUB → manifest cover image, else first image in spine, else render a generated cover (title + author on a gradient derived from the hash). PDF → render page 1 at thumbnail size. **Always produce a cover** — a library full of generic icons looks broken.

**Failure policy:** if metadata parsing fails, import anyway with the filename as title and `parse_status='partial'`. If the file won't open at all, `parse_status='failed'` and show a clear, non-blocking message. **Never silently drop a user's book.**

**Platform integration (this is a headline feature, not a chore):**

| Platform | Mechanism |
|---|---|
| Android | `ACTION_VIEW` intent filters for `application/epub+zip` + `application/pdf`; SAF picker; scoped-storage copy into app dir |
| iOS | Register UTIs for EPUB/PDF; Share Extension (**with App Group** so the extension can write into the shared container); `UIDocumentPickerViewController` |
| Both | In-app URL paste → download → import; bulk folder import; cloud drive picker; OPDS catalog browser |

The "download in Chrome → Open with → reading in 3 seconds" flow is your acquisition loop. Polish it until it's flawless.

---

## 9. Annotations & notes

**Anchor formats:**

```json
// EPUB — survives font, size, width, and orientation changes
{
  "kind": "epub",
  "href": "OEBPS/ch07.xhtml",
  "cfi": "/6/14[ch07]!/4/2/10,/1:42,/1:97",
  "quote": "the exact highlighted passage",
  "prefix": "the ten words immediately before",
  "suffix": "the ten words immediately after",
  "start": 1042, "end": 1097
}

// PDF — geometry is stable, so this is easy
{ "kind": "pdf", "page": 142, "rects": [[x,y,w,h], ...] }
```

**Re-anchoring algorithm (EPUB):**
1. Try CFI → if it resolves, done.
2. Else search the spine item for `quote`. Unique match → use it.
3. Else fuzzy-match with `prefix`/`suffix` context (Levenshtein within a window).
4. Else mark the annotation `orphaned` and surface it in the Notes inbox as "position lost — text preserved." **Never delete it.** The user's words are more valuable than their coordinates.

This mirrors the W3C Web Annotation selector model and is what separates a serious reader from a toy.

**Interaction flow:** select text → floating context bar (Highlight · Underline · Note · Copy · Translate · Define) → tap a color → highlight created instantly, bar dismisses. Long-press an existing highlight → edit/delete/add note. Notes open in a bottom sheet that doesn't cover the passage.

**Notes inbox (the feature that makes people stay):**
- All annotations across all books, newest first
- Filter by book, tag, color, kind
- Full-text search via FTS5
- Tap → jump straight into the book at that locator
- **Export: Markdown, plain text, CSV, and an Obsidian-friendly format.** Per-book or whole-library. This is disproportionately loved and costs you a weekend.

---

## 10. Customization system

Your differentiator. Architect it as a system, not a settings screen.

**Theme = a serializable token object:**
```json
{
  "id": "warm-paper", "name": "Warm Paper", "isDark": false,
  "colors": {
    "bg": "#F7F3E9", "fg": "#2B2A26", "accent": "#B4633A",
    "muted": "#8A8578", "chrome": "#EFE9DA",
    "highlight": { "yellow": "#F2D06B", "green": "#A8C686",
                   "blue": "#8FB8D4", "pink": "#E5A0A0", "purple": "#B9A0D4" }
  },
  "typography": {
    "fontFamily": "Literata", "fontSize": 19, "lineHeight": 1.62,
    "letterSpacing": 0, "paragraphSpacing": 8, "firstLineIndent": 1.2,
    "justify": true, "hyphenate": true, "weight": 400
  },
  "layout": {
    "marginH": 24, "marginV": 20, "maxColumnWidth": 680,
    "mode": "paged", "spread": false
  },
  "behavior": {
    "turnAnimation": "slide", "turnDuration": 220,
    "tapZones": { "left": "prev", "center": "chrome", "right": "next" },
    "volumeKeysTurn": true, "brightnessSwipe": true,
    "keepScreenOn": true, "autoScrollSpeed": 40
  },
  "hud": {
    "header": ["chapterTitle"],
    "footer": ["progressPercent", "timeLeftInChapter", "clock"],
    "showStatusBar": false
  }
}
```

**Cascade resolver:** `built-in defaults → global → collection → per-book`, merged deep, resolved once and memoized. Someone wants 22px serif with generous margins for novels and 14px tight for textbooks — per-book overrides handle it. Build the resolver early; retrofitting it is misery.

```ts
function resolveTheme(bookId: string): ResolvedTheme {
  return deepMerge(
    DEFAULTS,
    activeThemeTokens(),
    settingsFor('global', ''),
    ...collectionsOf(bookId).map(c => settingsFor('collection', c.id)),
    settingsFor('book', bookId)
  );
}
```

**The full customization catalog:**
- **Fonts:** 5 bundled OFL families + **user font import** (.ttf/.otf). Serif/sans/dyslexia-friendly categories.
- **Typography:** size, line height, letter spacing, paragraph spacing, indent, justification, hyphenation, weight.
- **Layout:** margins, max column width, paged vs. scroll, single vs. two-page spread.
- **Page turning:** swipe / tap / volume keys / vertical scroll / auto-scroll with adjustable speed. Animation style and duration.
- **Tap zones:** customizable 3×3 grid, each cell assigned an action. Power users adore this; it's cheap to build.
- **Gestures:** left-edge brightness swipe, pinch zoom (PDF), double-tap fit toggle.
- **PDF-specific:** fit mode, auto-crop margins, dim/sepia, continuous scroll.
- **HUD:** choose what header and footer display — chapter, page, %, time-left-in-chapter, clock, battery.
- **Themes:** light/dark/sepia/true-black OLED, scheduled switching, **import/export/share as JSON**.

**The killer interaction:** the Customize screen is a **live preview** — a real page of the current book behind the controls, updating instantly as you drag a slider. That single screen sells the entire app. Build it in Phase 2 and make it flawless.

---

## 11. Sync (design now, build in Phase 5)

**Sync positions and annotations only. Never book files.** Files are large, legally messy, and the user already has them in their own cloud.

**Protocol:** cursor-based delta sync. Client sends `{entity, cursor}`; server returns changed rows since cursor plus a new cursor. Push local rows where `updated_at > last_pushed_at`. Tombstones (`deleted_at`) propagate deletes.

**Conflict resolution:** last-write-wins per annotation using server timestamps. Reading position uses "furthest progress wins" — that's what users actually expect. Annotations are append-mostly, so conflicts are rare. No CRDTs needed; don't over-engineer this.

**Backend options:** CloudKit (free, iOS-only), a small Postgres + REST service (cross-platform, ~2 endpoints), or user-supplied WebDAV/Dropbox. Start with the tiny backend — it's two tables and two routes.

---

## 12. Supporting services

- **Search:** EPUB → iterate spine items via Foliate-js. PDF → PDFium text extraction. Library-wide full-text index (FTS5) is a later optimization.
- **TTS:** `AVSpeechSynthesizer` / Android `TextToSpeech`. Pipeline: `extractText` → sentence segmentation → speak → highlight active sentence → auto-advance at page boundary. Sleep timer. Media-session integration for lock-screen controls.
- **Dictionary:** iOS `UIReferenceLibraryViewController`, Android system dictionary intent, plus offline Wiktionary later.
- **Stats:** sessions table → daily reading time, books finished, streaks. Keep it quiet and optional — no gamification pressure.
- **OCR (v2):** Apple Vision / ML Kit, on-device, background job with progress.

---

## 13. Performance budget

Treat these as tests, not aspirations. Measure on a **cheap Android**, not your flagship.

| Metric | Target |
|---|---|
| Cold start → library visible | < 1.2 s |
| Book open → first page rendered | < 400 ms |
| Page turn (perceived) | < 100 ms |
| Frame rate during turn/scroll | 60 fps (120 on ProMotion) |
| PDF page render at fit-width | < 80 ms |
| Font-size change → current chapter | < 150 ms |
| Peak memory, typical book | < 250 MB |
| Peak memory, 500 MB scanned PDF | < 350 MB |
| Library scroll, 1000 books | no dropped frames |

---

## 14. Accessibility

Build in from Phase 1; retrofitting is brutal.
- Full VoiceOver / TalkBack support, meaningful labels on every control
- Dynamic Type / system font scale respected in the shell
- Minimum 44×44pt touch targets; tap zones must not swallow a11y gestures
- Atkinson Hyperlegible + OpenDyslexic bundled
- WCAG AA contrast in every built-in theme
- Reduce Motion honored — disable page-turn animation
- TTS as a first-class reading mode, not a bolt-on

---

## 15. Testing strategy

- **Golden corpus:** ~40 real-world EPUBs including deliberately broken ones (bad OPF, missing nav, giant embedded fonts, RTL Arabic, vertical Japanese, fixed-layout EPUB3, 300 MB textbooks) + 20 PDFs (scanned, encrypted, 2000-page, weird page sizes). Run on every commit.
- **Unit tests:** locator math, cascade resolver, re-anchoring algorithm, progress normalization. These are pure functions — test them hard.
- **Screenshot tests:** library, reader in each built-in theme, notes inbox.
- **Perf regression:** automated page-turn timing on a low-end device in CI.
- **Manual device matrix:** one cheap Android, one flagship Android, one older iPhone, one iPad, one Android tablet.

---

## 16. Repository layout

```
apps/mobile/
  src/
    shell/           navigation, screens
    design/          tokens, typography, components
    features/
      import/        pickers, share ext, URL download, OPDS
      library/       grid, list, collections, sort, search
      reader/
        core/        ReaderEngine, Locator, progress
        epub/        Foliate bridge, pagination cache
        pdf/         PDFium TurboModule, tiling, LRU
        chrome/      tap zones, gestures, HUD, overlays
      annotations/   anchoring, highlights, inbox, export
      settings/      cascade, theme editor, live preview
    core/
      db/            schema, migrations, queries
      files/         hash store, covers
      sync/          (Phase 5)
    domain/          pure types + logic, no native imports
  android/  ios/
packages/
  epub-engine/       the Foliate-js bundle + bridge protocol
  theme-schema/      shared token types + validation
tests/
  corpus/  unit/  e2e/  perf/
```

---

## 17. Roadmap — quality gates, not dates

You said you want to take your time. So define "done" by *feel*, not calendar.

| Phase | Deliverable | Gate: you may not proceed until… |
|---|---|---|
| **0 — Reader spike** | One EPUB + one PDF open, turn pages, resume position. No library, no settings. | Page turns hold 60fps on a cheap Android and *feel good to you*. |
| **1 — Shell** | Import from browser on both platforms, library grid with covers, tolerant parser. | 40/40 corpus books import successfully. "Open with" works from Chrome, Files, Telegram. |
| **2 — Customization** | Cascade resolver, theme editor with live preview, font import, tap zones. | You genuinely enjoy fiddling with it. Themes export/import cleanly. |
| **3 — Notes** | Highlight + note in both formats, inbox, tags, Markdown export. | Highlights survive font-size changes, rotation, and app restart. Zero data loss. |
| **4 — Polish** | Accessibility pass, TTS, stats, widgets, tablet layout, search. | VoiceOver/TalkBack can read a whole book. Perf budget green. |
| **5 — Sync** | Positions + annotations across devices. | Airplane-mode → edit → reconnect resolves correctly. |

**The discipline that saves this project:** Phase 0 must feel good before you build anything else. If page turns are janky, no feature fixes it — readers judge in the first ten seconds. Everything after Phase 0 is downhill; Phase 0 is the hill.

---

## 18. Risk register

| Risk | Mitigation |
|---|---|
| **MuPDF's AGPL license** | Use PDFium (BSD). Check every dependency's license before shipping. |
| EPUB repagination stalls on font change | Per-chapter lazy layout + cache keyed on layout params; keep progression stable |
| PDF out-of-memory on mid-range Android | Tiled rendering + capped LRU + background render threads |
| Highlights drift after layout change | Quote + prefix/suffix re-anchoring; orphan rather than delete |
| Malformed internet EPUBs | Tolerant parser, warnings not errors, golden corpus in CI |
| Naive PDF dark mode ruins images | Dim/sepia, or invert text/vector layers only |
| Feature parity drift between platforms | One codebase; native modules only where rendering demands it |
| Scope creep | The non-goals list in §1. Re-read it monthly. |
| Solo burnout | Phase gates give you a shippable, satisfying app at every step |

---

## 19. What to do this week

1. Confirm the stack (tell me your background language and I'll adjust §2 if needed).
2. `npx react-native init` with TypeScript strict + New Architecture.
3. Build the **Phase 0 spike**: one hardcoded EPUB in a WebView with Foliate-js, one PDF via a PDFium module, swipe to turn, save position to SQLite.
4. Put it on the cheapest Android you can find and turn pages for ten minutes.
5. If it feels good — you have a real project. If it doesn't, fix that before writing a single line of library UI.

---

*That's the whole thing: product, stack, architecture, engine contract, full schema, import, annotations, customization, sync, performance, accessibility, testing, layout, roadmap, risks. Treat this as the source of truth — amend it deliberately when reality disagrees, but don't let it drift silently.*
