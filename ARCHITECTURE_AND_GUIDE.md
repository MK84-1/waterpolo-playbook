# AquaTactics — Water Polo Tactical Playbook & Coaching Architecture Blueprint

> **Product & Engineering Specification + Coaching Field Manual**  
> Grounded in `src/types/constants.js`, `manifest.json`, `sw.js`, and `server.js` for **AquaTactics (`waterpolo-playbook`)** — an offline-first Water Polo Tactical Whiteboard, Animated Playbook, and Dual-Environment Coaching Presenter engineered for both **Poolside Tablets** and **Team Classroom Large Screens**.

---

## Table of Contents

1. [Executive Vision & Competitive Benchmark](#1-executive-vision--competitive-benchmark)
2. [Poolside Tablet vs. Classroom Large-Screen UX Architecture](#2-poolside-tablet-vs-classroom-large-screen-ux-architecture)
3. [Technical Architecture (Current PWA & Production Evolution)](#3-technical-architecture-current-pwa--production-evolution)
4. [Coaching Workflow Guide](#4-coaching-workflow-guide)

---

## 1. Executive Vision & Competitive Benchmark

### 1.1 Why Water Polo Needs Purpose-Built Tactical Software

Water polo places harsh physical and temporal constraints on coaching communication that generic whiteboards and dry-erase magnetic boards fail to solve:

- **Ultra-Compressed Timeout Windows (30–60 Seconds)**: A World Aquatics timeout lasts 60 seconds total. Once athletes swim to the bench/lane line, pull caps back to hear, and catch their breath after maximal anaerobic sprints, a coach has **30–40 seconds of effective cognitive bandwidth**. Explaining multi-player 6v5 shifts by manually sliding loose magnets across a wet plastic board wastes precious seconds and loses visual continuity.
- **Wet, High-Glare, Connectivity-Dead Environments**: Pool decks feature harsh outdoor sunlight or overhead natatorium glare, chlorinated water droplets on glass, and thick concrete walls that block Wi-Fi/cellular reception.
- **Dual Operational Contexts**: The same play library must work both **at arm's length on a wet 11" tablet during a timeout** and **at 4 meters across a darkened video room on a 4K TV or projector**.

### 1.2 What *The Waterpolo Playbook* Nails (Balázs Nyéki Benchmark)

*The Waterpolo Playbook* (`thewaterpoloplaybook.com`, envisioned in collaboration with Balázs Nyéki, Champions League–winning head coach of FTC-Telekom Waterpolo) established the gold standard for modern digital water polo boards by proving what elite coaches actually use under live match pressure:

| Core Strength | Why It Wins on the Pool Deck | How AquaTactics Preserves & Extends It |
|---|---|---|
| **30–60s Timeout Recall** | Pulls up saved tactical variations by name in seconds instead of relying on memory or redrawing from scratch. | Persistent **Timeout Quick-Deck** top strip pins priority plays (`pinnedToQuickDeck: true`) for instant **1-tap recall** with zero modal searching. |
| **6v6 & 6v5 Situation Presets** | Eliminates manual token placement at the start of every sequence. | 6 one-tap `FORMATION_PRESETS` (`6v6-umbrella`, `6v5-4-2`, `6v5-3-3`, `5v6-m-drop`, `counter-attack`, `clear-drill`), with excluded defenders visibly staged in the corner re-entry box (`isExcluded: true`). |
| **Rotatable Half / Full Pool** | Switches seamlessly between half-court set offense and full-pool transition/counter-attack views. | Lossless `0..100` normalized coordinate engine supports instant `half` / `full` (`POOL_VIEWS`) and `horizontal` / `vertical` (`POOL_ORIENTATIONS`) transforms. |
| **Cap Numbers & Clear Roles** | Displays cap numbers directly on player tokens so players recognize exact assignments without decoding generic circles. | Three instant `TOKEN_LABEL_MODES`: `positional` (`1–6`, `GK`), `cap_roster` (actual cap number + player surname + `LH` left-handed badge), and `ox` (`O1–O6` / `X1–X6`). |
| **Step-by-Step Movement Playback** | Animates player movements cleanly so athletes watch the whole action loop multiple times during a single timeout. | Keyframed `PlayPhase[]` engine with cubic `easeInOut` interpolation, speed toggle (`0.5x`, `1x`, `2x`), step controls, and continuous looping. |
| **Light & Dark Modes** | Adapts readability between bright pool decks and dim meeting rooms. | Purpose-tuned `THEME_MODES`: `daylight` high-contrast sun-glare polarity and `dark` arena studio palette (`#061325`). |
| **Match & Training Folders** | Organizes variations by opponent, match day, and practice log. | Current `PLAY_CATEGORIES` filtering + search + JSON playbook bundles; production roadmap adds hierarchical **Match Folders**, opponent tags, and training logs. |

### 1.3 Cross-Sport Synthesis: Best-in-Class Features Adapted to Water Polo

While *The Waterpolo Playbook* validated the aquatic core, premier coaching platforms in **Basketball**, **Ice Hockey / Soccer**, and **American / Flag Football** pioneered tactical clarity, film-room telestration, and game-day printout workflows that elevate AquaTactics into a complete coaching operating system.

| Benchmark Product (Sport) | Signature Capability | AquaTactics Adaptation & Exact Implementation |
|---|---|---|
| **FastDraw / The Hoops Geek** (Basketball) | Standardized semantic diagramming grammar, multi-frame step sequencing, printable storyboard PDFs, and zero-login play sharing. | **Semantic Vector Notation** (`DRAWING_TOOLS` in `src/types/constants.js`), phase-by-phase storyboard printouts (`openPrintablePlaySheet`), category tagging (`PLAY_CATEGORIES`), and roadmap QR-code handout links. |
| **TacticalPad** (Ice Hockey / Soccer) | Ghost trails showing prior frame positions, live pause-and-draw broadcast telestration, and presenter spotlight tools. | **Ghost Movement Trails** (`showGhostTrails` dotted lines from `prevPhase`), separate ephemeral **Telestrator** (`telestrator` freehand quadratic stroke) and **Laser Pointer** (`laser` glowing fading dot) layers, plus **Cap & Roster** badges (`LH` left-handed indicators). |
| **Playmaker X** (NFL / Flag Football) | Instant formation templates, condensed wristband/call-sheet exports, and live game-situation modeling. | **1-Tap Formation Presets** (`6v5 4-2`, `6v5 3-3`, `5v6 M-Drop`, etc.), **Timeout Quick-Deck** call-sheet bar, printable poolside card sheets, and live **30s / 20s Shot Clock + 20s Exclusion Countdown** simulation. |

#### Semantic Vector Notation Grammar (`src/types/constants.js`)

Instead of generic single-style arrows, AquaTactics encodes tactical intent visually via `TOOL_META` and `DRAWING_COLORS`:

| Tool ID (`DRAWING_TOOLS`) | Label | Visual Geometry | Tactical Water Polo Meaning | Recommended Color (`DRAWING_COLORS`) |
|---|---|---|---|---|
| `select` | **Move** | Pointer cursor (`V`) | Drag player caps and water polo ball; double-click cap to toggle exclusion state. | — |
| `swim` | **Swim** | Solid vector line + sharp arrowhead | Off-ball swim, weak-side drive, center release, or defensive rotation. | `#38bdf8` Cyan (Swim / Cut) |
| `pass` | **Pass** | Dashed line + arrowhead | Perimeter swing, skip pass, wet-to-wet release, or entry feed to 2m center. | `#fbbf24` Gold (Ball / Pass) |
| `drive` | **Drive** | Sinusoidal wavy line + arrowhead | Swimming *with* the ball (dribble-drive attack across the 6m/5m perimeter). | `#38bdf8` / `#fbbf24` |
| `screen` | **Screen** | Solid line terminating in perpendicular T-bar | Offensive pick, rub screen, or sealing a defender off a post flash. | `#ffffff` White (Chalk) |
| `shot` | **Shot** | Parallel double-line shaft + sharp arrowhead | High-velocity finish, slot catch-and-shoot, or cross-cage skip shot. | `#f43f5e` Crimson (Shot / Danger) |
| `zone` | **Zone** | Translucent filled region with dashed perimeter | M-drop lane, zone coverage pocket, trap trigger area, or 2m dead-zone. | `#34d399` Emerald (Zone / Safe) |
| `telestrator` | **Marker** | Smooth quadratic freehand ink stroke | Ephemeral live coaching chalk (cleared with `C` without altering saved play vectors). | `#fb923c` Orange (Telestrator) |
| `laser` | **Laser** | Glowing radial dot with fading trail | Classroom/TV spotlight pointer that fades automatically without cluttering the pool. | `#f43f5e` / `#fb923c` |
| `eraser` | **Erase** | Hit-test vector removal | Click/tap any persistent tactical vector or ephemeral telestrator stroke to delete it. | — |

---

## 2. Poolside Tablet vs. Classroom Large-Screen UX Architecture

AquaTactics separates **Poolside Mode** (`appMode: 'poolside'`) and **Classroom Presenter Mode** (`appMode: 'classroom'`) as first-class operational profiles (`APP_MODES` in `src/types/constants.js`) rather than merely shrinking desktop menus onto a tablet viewport.

### 2.1 Poolside Mode (Outdoor & Natatorium Tablet Experience)

Engineered for wet hands, bright sun or skylight glare, standing players peering over a coach's shoulder, and zero internet connectivity on the pool deck.

1. **High-Contrast Daylight Polarity (`theme: 'daylight'`)**:
   - Switches the pool surface to a crisp, high-luminance aquatic blue gradient with darkened perimeter framing so red 2m lines, yellow 5m/6m lines, white 15m halfway marks, and dark/gold/crimson tactical vectors stay legible under direct sunlight or 1,500+ lux championship pool lighting.
   - Player caps maintain maximum figure-ground separation: **White Caps** (dark numeral + blue ear-guard accents), **Blue Caps** (white numeral + gold ear-guard accents), **Red `#1` Goalie Caps**, and high-contrast **`LH`** left-handed pills.
2. **Wet-Finger Touch Ergonomics (`>= 48px` Touch Targets)**:
   - Every interactive control in `topBar.js`, `toolDock.js`, and `timelineBar.js` enforces **minimum `48×48px` hit targets** (exceeding WCAG/Apple HIG `44pt` baselines) with comfortable inter-button gutters to eliminate mis-taps with damp fingers.
   - The SVG pool canvas binds unified Pointer Events (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`) with `setPointerCapture` and CSS `touch-action: none` so wet-finger drags never trigger browser pull-to-refresh, rubber-band scrolling, or accidental text selection.
3. **Persistent Timeout Quick-Deck (1-Tap Play Recall)**:
   - Renders directly in the Top Bar as a horizontally scrollable pill strip populated by all plays flagged `pinnedToQuickDeck: true` (e.g., *6v5 4-2 Overload*, *6v5 3-3 Rotation*, *6v6 Weak-Side Drive*, *5v6 2-3 Block*).
   - Coaches switch between critical timeout calls in **1 tap (< 1.5 seconds)** without opening the Playbook Library drawer or typing search queries.
4. **Offline-First Pool-Deck Reliability**:
   - Natatorium basements and metal-roofed aquatic centers frequently block cellular and venue Wi-Fi. Because `sw.js` pre-caches the entire static app shell (`CACHE_NAME = 'aquatactics-wp-v1'`) and all plays/rosters persist in browser storage, the tablet boots cold, animates plays, edits phases, and swaps rosters **100% offline**.

### 2.2 Classroom Presenter Mode (Team Room 4K TV / Projector Experience)

Engineered for pre-match briefings, halftime locker-room reviews, and post-match video/tactical breakdowns in darkened rooms using laptops, external keyboards, or wireless casting.

1. **Dark Arena Studio Palette (`theme: 'dark'`)**:
   - Uses a deep navy/obsidian frame (`#061325`, matching `manifest.json`) paired with rich deep-pool water gradients so projected light doesn't wash out the room and vector lines (`#fbbf24`, `#38bdf8`, `#f43f5e`, `#34d399`) pop cleanly across a 10–15 person meeting room.
2. **Dual-Pane Coaching Cues & Tactical Notes**:
   - Places the animated pool canvas alongside the persistent **Coaching Cues & Tactical Notes** panel (`timelineBar.js`), keeping phase-by-phase verbal triggers visible for athletes while allowing the coach to edit cues live during discussion without losing `<textarea>` focus or cursor position.
   - Coaches can pause animation mid-phase, sketch defensive help rotations with `telestrator`, or guide eye tracking with `laser` without polluting saved playbook diagrams.
3. **Keyboard Shortcuts for Eyes-Up Presenting**:
   - Eliminates mouse hunting while speaking to the squad:

| Key | Action | Tactical Classroom Use Case |
|---|---|---|
| `Space` | Play / Pause animation | Freeze play right at the 6v5 weak-side release moment to quiz players on defender spacing. |
| `←` / `→` | Step Previous / Next Phase | Walk frame-by-frame through *Setup -> Drive -> Pass -> Finish*. |
| `C` | Clear Telestrator overlay | Instantly wipe live chalk ink (`telestratorStrokes`) before replaying the clean sequence. |
| `1` – `6` | Load Formation Presets 1–6 | Jump immediately from `6v6` (`1`) to `6v5 4-2` (`2`), `6v5 3-3` (`3`), `5v6 M-Drop` (`4`), `Counter` (`5`), or `Clear` (`6`). |
| `V` | Switch to Move / Select tool | Quickly reposition a defender cap to demonstrate a "what-if" defensive counter. |

4. **Live Shot Clock (`30s / 20s`) & 20s Exclusion Box Visualization**:
   - The Top Bar embeds an interactive **Shot Clock (`30s` / `20s` toggle & countdown)** alongside a **20s Exclusion Timer**.
   - Visually, excluded players (`isExcluded: true`, toggled via double-click on any cap or preset in `6v5` / `5v6`) render with dimmed/dashed ring styling inside the **red corner exclusion re-entry box** (`x: 0..8, y: 0..6` or `x: 92..100, y: 94..100`), reinforcing spatial awareness of *where* and *when* the 6th defender re-enters during late-clock power plays.
   - *Rule-Cycle Extensibility*: While the current timer defaults to standard `30s / 20s` federation values (`timers.shotMax: 30 | 20`), the architecture supports adding a **World Aquatics 2025/2026 Rule Profile (`28s / 18s` possession and `18s` exclusion)** in settings for international/club compliance.
5. **Dual-Screen Casting Roadmap (AirPlay / Chromecast / Presentation API)**:
   - **Phase 1 (Current)**: Fullscreen responsive browser presentation over HDMI / AirPlay Mirroring / Chromecast tab casting, with Classroom Mode maximizing canvas proportions and displaying the keyboard legend.
   - **Phase 2 (Split Presenter Feed)**: Leverage the Web **Presentation API** (`navigator.presentation`), `BroadcastChannel`, or a lightweight WebRTC peer session so the **External 4K TV / Projector** displays a clean, chrome-free **Audience Pool Feed** (pool canvas, animated tokens/vectors, laser pointer, clock overlay, and optional coaching cues), while the **Coach's iPad / Laptop** retains private Tool Dock controls, Playbook Library search, next-play queue, and confidential opponent scouting notes.

### 2.3 Side-by-Side UX Comparison Matrix

| Dimension | Poolside Mode (`appMode: 'poolside'`) | Classroom Mode (`appMode: 'classroom'`) |
|---|---|---|
| **Default Polarity** | `daylight` (anti-glare high luminance) | `dark` (arena studio `#061325` low-glare backdrop) |
| **Primary Hardware** | 10"–13" iPad / Android tablet, Apple Pencil or wet finger | Laptop / Desktop + 65"–85" 4K TV or Projector |
| **Minimum Hit Targets** | `>= 48×48px` padded touch controls | Compact density with full keyboard shortcut control |
| **Primary Navigation** | Persistent **Timeout Quick-Deck** (1-tap pinned plays) | Playbook Library folders, phase scrubbing, & `1–6` hotkeys |
| **Drawing Emphasis** | Rapid token drag + quick `swim` / `pass` / `telestrator` | Precision `telestrator`, `laser` pointer, & `showGhostTrails` |
| **Notes & Cues** | Compact collapsible cue banner | Persistent dual-pane **Coaching Cues & Tactical Notes** |
| **Casting / Display** | Single-device waterproof/ruggedized case view | Roadmap split: clean TV feed vs. private coach controller |

---

## 3. Technical Architecture (Current PWA & Production Evolution)

### 3.1 System Architecture Flowchart (`flowchart LR`)

```mermaid
flowchart LR
  subgraph INPUT["Coach & Presenter Input"]
    PTR["Touch / Apple Pencil / Mouse (Pointer Events)"]
    KBD["Keyboard Shortcuts (Space, Arrows, C, 1-6, V)"]
  end

  subgraph CORE["PWA State & Geometry Engine"]
    APP["App Controller & Reactive State (src/app.js)"]
    CONST["Shared Contracts & World Aquatics Constants (src/types/constants.js)"]
    GEO["Normalized Coordinate Engine 0..100 & Interpolation (src/utils/geometry.js)"]
    DATA["Formations & Starter Playbooks (src/data/*.js)"]
  end

  subgraph RENDER["Multi-Layer UI & SVG Pool Canvas"]
    TOP["Top Bar: Quick-Deck & Shot/Exclusion Clocks (topBar.js)"]
    DOCK["Tool Dock: Semantic Vectors, Views & Presets (toolDock.js)"]
    TIME["Timeline Bar: Playback & Coaching Cues (timelineBar.js)"]
    DRAWER["Playbook & Roster Modals (playbookDrawer.js)"]
    SVG["Multi-Layer SVG Pool Canvas (poolCanvas.js)"]
  end

  subgraph OFFLINE["Current Offline Storage & Print"]
    SW["Service Worker Cache v1 (sw.js)"]
    LS["LocalStorage & JSON Export/Import (storage.js)"]
    PRINT["Printable SVG Storyboard Sheet (window.open / print)"]
  end

  subgraph PROD["Production Evolution Roadmap"]
    IDB["IndexedDB Playbook & Media Store"]
    SYNC["CRDT + Supabase Team Cloud Sync"]
    QR["Read-Only QR Player Handout Links"]
    CAP["Capacitor Native Wrapper (Palm Rejection + WakeLock)"]
    CAST["Dual-Screen Cast (Clean TV Feed vs Coach Controls)"]
    VIDEO["Offscreen Canvas + MediaRecorder MP4/WebM Export"]
  end

  PTR --> SVG
  PTR --> TOP
  PTR --> DOCK
  KBD --> APP
  APP <--> DATA
  APP --> TOP
  APP --> DOCK
  APP --> TIME
  APP --> DRAWER
  APP --> SVG
  CONST --> GEO
  CONST --> DOCK
  GEO --> SVG
  APP <--> LS
  LS --> PRINT
  SW --> APP
  LS -.-> IDB
  IDB -.-> SYNC
  SYNC -.-> QR
  SVG -.-> CAST
  SVG -.-> VIDEO
  APP -.-> CAP
```

### 3.2 Normalized Coordinate Engine (`0..100` Pool Space)

All player positions, ball coordinates, and tactical vector points are stored in a **device-independent normalized `0..100` coordinate space** defined in `src/types/constants.js` rather than pixels or screen percentages.

#### World Aquatics Spatial Mapping

- **`x` Axis (`0..100`)**: Left sideline (`0`) to Right sideline (`100`) across the **20m pool width** when facing the top attacking goal.
  - Goal cage width (3m) spans `x ∈ [42.5, 57.5]` centered at `x = 50`.
  - Corner exclusion re-entry boxes occupy `x ∈ [0, 8], y ∈ [0, 6]` (top-left) and `x ∈ [92, 100], y ∈ [94, 100]` (bottom-right).
- **`y` Axis (`0..100`)**: Top Attacking Goal Line (`0`) to Bottom Defending Goal Line (`100`) along the **30m field length**.

| Landmark Constant (`WORLD_AQUATICS_Y`) | Physical Distance (30m Pool) | Normalized `Y` | Pool Line Color & Tactical Significance |
|---|---|---|---|
| `GOAL_TOP` | `0.0 m` | `0.00` | **White** — Attacking goal line; 3m floating cage boundary |
| `TWO_M_TOP` | `2.0 m` | `6.67` | **Red** — Attacking 2-meter offside line & corner cones |
| `FIVE_M_TOP` | `5.0 m` | `16.67` | **Yellow** — Penalty throw line & penalty spot (`x=50, y=16.67`) |
| `SIX_M_TOP` | `6.0 m` | `20.00` | **Yellow** — Free-throw / direct-shot boundary |
| `HALFWAY` | `15.0 m` | `50.00` | **White** — Mid-pool line & swim-off center drop circle |
| `SIX_M_BOTTOM` | `24.0 m` | `80.00` | **Yellow** — Defending 6-meter free-throw line |
| `FIVE_M_BOTTOM` | `25.0 m` | `83.33` | **Yellow** — Defending 5-meter penalty line |
| `TWO_M_BOTTOM` | `28.0 m` | `93.33` | **Red** — Defending 2-meter offside line |
| `GOAL_BOTTOM` | `30.0 m` | `100.00` | **White** — Defending goal line |

#### Positional Guide Landmarks (`POSITIONAL_GUIDE_COORDS`)

When `showGuides` is enabled, optional positional watermarks anchor standard 6v6 offense geometry:

| Position | Tactical Role | Normalized `(x, y)` |
|---|---|---|
| `1` | **1 Wing (LW)** | `(11, 8.5)` |
| `2` | **2 Flat (LD)** | `(26, 24)` |
| `3` | **3 Point (CB)** | `(50, 28)` |
| `4` | **4 Flat (RD)** | `(74, 24)` |
| `5` | **5 Wing (RW)** | `(89, 8.5)` |
| `6` | **6 Center (2M)** | `(50, 9)` |

#### Lossless View & Orientation Transforms (`poolToSvg` & `svgToPool`)

Because all canonical data stays in `0..100` pool coordinates, `src/utils/geometry.js` transforms between pool space and SVG viewBox space deterministically and invertibly:

- **`view: 'half'`**: Crops `y ∈ [-4, 56]` (providing extra goal-cage overhang behind `y = 0` and context past the `y = 50` halfway line) into a `960 × 640` SVG viewport for both orientations.
- **`view: 'full'`**: Covers `y ∈ [-4, 104]` across `1200 × 640` (`horizontal`) or `640 × 1200` (`vertical`).
- **Orientation Mapping**:
  - `vertical`: Pool width `x (0..100)` maps Left → Right; pool length `y` maps Top (`0` attacking) → Bottom (`100` defending).
  - `horizontal`: Pool length `y` maps **Left-to-Right into the Attacking Goal on the Right** (`y = 0` near right padding), while pool width `x (0..100)` maps Top (`0` Left Wing) → Bottom (`100` Right Wing).
- **Exact Inverse Guarantee**: `svgToPool(poolToSvg(x, y, view, orientation), view, orientation)` recovers `(x, y)` clamped to `[0, 100]`. Switching mid-edit between Half/Full pool and Horizontal/Vertical orientations preserves every player cap, ball path, and tactical drawing with zero distortion across iPads, laptops, and 4K classroom displays.
- **25m World Aquatics Rule Adaptation Path**: Adding a future `poolLengthMeters: 30 | 25` property to play metadata only adjusts the visual landmark overlay ratios (`2m = 8.0`, `5m = 20.0`, `6m = 24.0`) while leaving all normalized `0..100` tactical geometry valid.

### 3.3 Keyframe Interpolation & Multi-Layer SVG Rendering

#### Keyframe Interpolation Engine (`easeInOut` & `interpolatePhase`)

1. Plays consist of ordered `PlayPhase` keyframes (`id`, `name`, `durationMs` default `2200`, `coachingCues`, `tokens`, `ball`, `drawings`).
2. During playback (`requestAnimationFrame` driven by `playbackSpeed` ∈ `{0.5, 1, 2}`), normalized progress `t ∈ [0, 1]` between `phaseA` and `phaseB` passes through a smooth cubic `easeInOut(t)` curve so players accelerate out of treading position and decelerate smoothly into catches/screens.
3. **Ball Holder Snap Attachment**:
   - When a coach drags the water polo ball within **`4.5` normalized units** of any player cap, `ball.holderTokenId` automatically snaps to that player.
   - During phase interpolation: if `holderTokenId` remains on the same token between `phaseA` and `phaseB`, the ball tracks the carrier's interpolated `(x, y)` plus interpolated hand-offset (`offA -> offB`) seamlessly (simulating swimming with the ball); when `holderTokenId` changes across phases (or un-snaps to water/goal), the ball interpolates along the pass/shot vector from origin to target.

#### Multi-Layer SVG DOM Architecture (`src/components/poolCanvas.js`)

To guarantee 60fps pointer dragging on tablets and zero loss of pointer capture mid-gesture, `poolCanvas.js` maintains **five ordered SVG layers** and updates attributes incrementally rather than wiping `innerHTML` during drags:

| Layer Order (Back → Front) | Layer Responsibility | Lifecycle & Persistence |
|---|---|---|
| **1. Pool Surface & Landmarks** | Adaptive water gradient (`dark` / `daylight`), subtle lane/caustic lines, white bounds, 3m floating cages, red 2m, yellow 5m/6m, white 15m, corner exclusion boxes, optional `1–6` `showGuides`. | Re-renders only on theme, view, orientation, or `showGuides` change. |
| **2. Ghost Movement Trails** | Dotted paths connecting `prevPhase` token coordinates to active phase coordinates when `showGhostTrails: true`. | Recomputed on phase change or token drag. |
| **3. Persistent Tactical Vector Layer** | Saved `phase.drawings` (`swim`, `pass`, `drive`, `screen`, `shot`, `zone`) rendered via `buildDrawingSvg` semantic SVG path builders in `geometry.js`. | Persisted per `PlayPhase` inside `Playbook` storage. |
| **4. Ephemeral Telestrator & Laser Layer** | Live freehand quadratic `telestratorStrokes`, active pointer-drag ghost preview, and glowing fading `laser` pointer trail. | **Ephemeral session layer** — cleared via `C` or "Clear Telestrator" without ever mutating saved `phase.drawings`. |
| **5. Interactive Caps & Ball Layer** | White/Blue/Red Goalie caps, cap/roster/O-X labels, `LH` badges, `isExcluded` dashed/dimmed ring, and textured water polo ball. | Live-updated via DOM attribute/transform mutations during `pointermove` to preserve `setPointerCapture`. |

### 3.4 Offline Storage & Production Sync Path

#### Current Zero-Dependency PWA Stack

- **Static App Shell & Offline Cache (`sw.js`)**:
  - `CACHE_NAME = 'aquatactics-wp-v1'` pre-caches `/`, `/index.html`, `/manifest.json`, `/icon.svg`, `/src/styles.css`, `/src/app.js`, and every module under `src/types/`, `src/data/`, `src/utils/`, and `src/components/`.
  - Uses a **cache-first** `fetch` interceptor with background cache population on `200` basic responses and an offline navigation fallback to `/index.html`.
- **Local Persistence & Portable Interchange (`src/utils/storage.js`)**:
  - `loadPlays` / `savePlays` and `loadRosters` / `saveRosters` persist state synchronously in `localStorage`.
  - `exportPlaybookJson` / `parsePlaybookJson` enable zero-server playbook backup and coach-to-coach file sharing via `.json`.
  - `openPrintablePlaySheet` generates a standalone, print-ready multi-phase SVG storyboard HTML document (`window.open` with graceful popup-block handling).
- **Development & Static Hosting (`server.js`)**:
  - Lightweight zero-dependency Node.js HTTP server (`PORT=5173`, MIME-typed for `.html`, `.js`, `.css`, `.svg`, `.json`, `.webmanifest`) serving the ES-module PWA cleanly with SPA fallback.

#### Production Evolution Roadmap

| Layer | Current PWA (`v1.0`) | Production Target (`v2.0+`) | Architectural Benefit |
|---|---|---|---|
| **Local Database** | `localStorage` (~5 MB synchronous JSON string limit) | **IndexedDB** (`idb` / Dexie schema with versioned migrations: `folders`, `plays`, `rosters`, `assets`, `outbox`) | Stores 1,000+ plays, opponent match folders, training session logs, and cached audio/video clips asynchronously without main-thread jank. |
| **Multi-Device Sync** | Manual JSON file Export / Import | **CRDT (`Yjs`) + Supabase Postgres & Realtime** | Enables Head Coach, Assistant, and Video Analyst to edit rosters and match folders concurrently offline, merging automatically on reconnect with role-based ACLs. |
| **Player Handouts** | Printable HTML/SVG sheet & JSON export | **QR-Code Read-Only Player Handout Links** | Encodes a compressed/signed read-only play snapshot URL as an instant Classroom QR code; athletes scan the TV after a meeting and replay animated phases on their phones with zero account required. |
| **Cache Invalidation** | Single `aquatactics-wp-v1` asset list in `sw.js` | **Content-Hashed Workbox / Build Manifest + Background Sync** | Safe zero-downtime updates when coaches step back onto Wi-Fi after an away tournament. |

### 3.5 Native Tablet Packaging & Hardware Roadmap

1. **iPadOS & Android Capacitor Wrapper**:
   - Because AquaTactics is built with clean vanilla ES modules and zero heavy framework runtime overhead, wrapping `dist/` inside **Capacitor** produces a lightweight native App Store / Play Store binary while keeping a single shared web/tablet codebase.
   - Unlocks native **AirPrint / Android Print Service** (bypassing browser popup blockers on `openPrintablePlaySheet`), **native OS Share Sheets** for `.json` / `.pdf` / `.mp4` playbook distribution, and native filesystem backups.
2. **Apple Pencil & Stylus Palm Rejection**:
   - Standardize input routing in `poolCanvas.js` using `PointerEvent.pointerType`:
     - When `pointerType === 'pen'` is detected, lock the session into **Stylus-First Drawing Mode**: Apple Pencil / active styluses draw precision vectors or freehand `telestrator` ink (modulated by `e.pressure` for stroke width), while wet-palm `pointerType === 'touch'` contacts during an active pen stroke are rejected or constrained strictly to single-finger token dragging / two-finger pan-zoom.
3. **Screen Wake-Lock API (`navigator.wakeLock`)**:
   - Poolside tablets frequently auto-lock after 30–60 seconds of inactivity while sitting on the bench between quarters—the exact moment a timeout is called.
   - Whenever `appMode === 'poolside'` or `isPlaying === true`, acquire `navigator.wakeLock.request('screen')` (and re-acquire automatically on `document` `visibilitychange`) so the board remains instantaneously awake throughout the entire match.
4. **MP4 / WebM Video Clip Export (`MediaRecorder` + Offscreen Canvas)**:
   - Export any animated multi-phase play directly as a watermark-free video clip for WhatsApp/team-chat distribution or social scouting reels:
     - Spin up an offscreen `<canvas>` (or `OffscreenCanvas` in a Web Worker) sized `1920×1080` (Classroom HD) or `1080×1080`.
     - Step deterministically through `interpolatePhase` at 30/60fps, rasterizing each SVG frame + phase title + coaching cue lower-third banner onto the canvas.
     - Capture via `canvas.captureStream(60)` into `MediaRecorder` (`video/webm;codecs=vp9` natively, or WebCodecs MP4 muxing via `mp4-muxer` for native iOS/iMessage/WhatsApp compatibility).

---

## 4. Coaching Workflow Guide

### 4.1 Build a 6v5 Man-Up Play in 30 Seconds

Use this workflow on the pool deck before practice or between games at a tournament:

1. **Load the Man-Up Shell (0–4s)**:
   - Tap **`6v5 4-2`** (or **`6v5 3-3`**) in the **Formation Presets** bar (or press key `2` / `3` in Classroom Mode).
   - AquaTactics automatically sets 6 White attackers + GK, 5 Blue defenders + GK, and stages the 6th excluded Blue defender in the corner re-entry box (`isExcluded: true`).
2. **Set Phase 1 — Setup & Perimeter Trigger (4–12s)**:
   - Verify the ball sits on the starting primary handler (Position `2` Left Flat in `6v5 4-2`, or Position `3` Point in `6v5 3-3`).
   - Select **`Pass`** (dashed arrow) and drag from Position `2` → `4` (or `2` → `1`) to mark the initial perimeter swing; switch to **`Swim`** (solid arrow) and draw the weak-side post (`6`) flashing across toward the cage.
3. **Add Phase 2 — Shift & Finish (12–22s)**:
   - Tap **`+ Phase`** (or **`Clone`**) in the Timeline Bar to advance to *Phase 2* while keeping current positions.
   - Select **`Move`** (`V`) and drag the White attackers into their shifted positions and move Blue defenders (`X2`, `X3`) slightly late in rotation.
   - Drag the ball onto the open finisher (e.g., Position `4` LH Right Flat or Position `6` Post), letting it snap to the shooter, then draw a **`Shot`** (double-line crimson arrow) toward the near or cross-cage corner.
4. **Add Cue & Verify Playback (22–27s)**:
   - Tap the **Coaching Cues** box and write 1 short trigger line (e.g., *"Hold ball high at 2, draw X2, quick skip or drop to backdoor #6"*).
   - Tap **Play** (`Space`) to verify smooth `easeInOut` movement and ball travel.
5. **Save & Pin to Timeout Quick-Deck (27–30s)**:
   - Open **Playbook Library**, fill **Save Current as New Play** under category **`6v5 Man-Up`**, and tap the **Pin** icon so the play stays permanently accessible in the **Timeout Quick-Deck**.

### 4.2 Run Film & Tactical Board Sessions in the Team Room

1. **Stage the Room**:
   - Connect your laptop or tablet to the team-room TV/projector (HDMI, AirPlay, or Chromecast).
   - Toggle **Classroom** mode in the Top Bar (automatically optimizing the **Dark** `#061325` arena studio palette) and switch Cap Labels to **`Cap & Name`** so players visually anchor to their own cap number and left-handed **`LH`** markers.
2. **Present Without Looking Down**:
   - Use **`1–6`** hotkeys or Quick-Deck pills to load the baseline formation.
   - Toggle **Ghost Trails** on so players see both *starting spacing* and *end positioning* simultaneously in Phase 2/3.
   - Press **`Space`** to play/pause at `0.5x` speed and **`←` / `→`** to step through decision checkpoints.
3. **Annotate Live & Drill Clock Urgency**:
   - Freeze on the key defensive read, select **`Marker`** (`telestrator`) to highlight weak-side help lines, or use **`Laser`** to trace open passing corridors.
   - Press **`C`** to wipe temporary marker ink clean before running the next clip.
   - Run live mental-clock drills using the Top Bar **Shot Clock (`30s / 20s`)** and **20s Exclusion Timer** — call out *"7 seconds left on the exclusion!"* while showing where the excluded defender re-enters from the corner box.

### 4.3 Print & Laminate Poolside Play Cards

1. **Generate the Multi-Phase Storyboard**:
   - Load the play (or locate it in **Playbook Library**) and tap **Print Sheet** (`openPrintablePlaySheet`).
   - AquaTactics opens a dedicated print-formatted window rendering every `PlayPhase` side-by-side as crisp vector SVG diagrams alongside phase names, coaching cues, and play summary. *(Ensure browser popups are allowed on the host device.)*
2. **Format for Pool-Deck Durability**:
   - Print **Landscape** on heavy cardstock (`200–250 gsm`) or **synthetic waterproof paper** (e.g., TerraSlate).
   - Seal standard cardstock in **5-mil thermal lamination pouches** with a `5mm` sealed border so chlorinated pool water cannot wick into the paper.
   - Hole-punch the top-left corner and clip **4–6 high-leverage cards** (e.g., *6v5 4-2*, *6v5 3-3*, *5v6 M-Drop*, *Last-10s Counter*) onto a stainless/plastic carabiner ring clipped directly to the bench clipboard or coach's lanyard.

### 4.4 Coach Quick-Reference Card

| Control Group | Options / Values (`src/types/constants.js`) | Poolside Recommendation | Classroom Recommendation |
|---|---|---|---|
| **App Mode** (`APP_MODES`) | `poolside`, `classroom` | `poolside` (48px+ wet-touch layout) | `classroom` (dual-pane notes + hotkeys) |
| **Theme** (`THEME_MODES`) | `daylight`, `dark` | `daylight` for outdoor/bright natatoriums | `dark` for film rooms & TVs |
| **Pool View** (`POOL_VIEWS`) | `half`, `full` | `half` for 6v6 / 6v5 timeouts | `full` for counter-attack & clear drills |
| **Orientation** (`POOL_ORIENTATIONS`) | `horizontal`, `vertical` | Match tablet hold (`vertical` portrait or `horizontal` landscape) | `horizontal` (fills 16:9 widescreen TVs) |
| **Cap Labels** (`TOKEN_LABEL_MODES`) | `positional`, `cap_roster`, `ox` | `cap_roster` or `positional` (`1–6`, `GK`) | `cap_roster` (with surnames & `LH`) |
| **Playback Speed** | `0.5x`, `1x`, `2x` + `Loop` | `1x` + `Loop` during 60s timeout huddle | `0.5x` for teaching reads; `Space` to pause |
| **Clock Widget** | `30s` / `20s` Shot + `20s` Exclusion | Quick timeout simulation | Walk-through urgency & re-entry drills |
