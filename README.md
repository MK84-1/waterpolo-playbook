# AquaTactics — Water Polo Tactical Whiteboard & Playbook PWA

An offline-capable, zero-dependency Progressive Web App (PWA) for water polo coaches — built for **poolside tablets** during 60-second timeouts and **team room / classroom large screens**.

## Key Features
- **World Aquatics Pool Canvas**: Toggleable **Half Pool** / **Full Pool (30m × 20m)** and rotatable **Horizontal** / **Vertical** views with accurate 2m (red), 5m penalty + spot (yellow), 6m free-throw (yellow), 15m halfway line, corner `EXCL` re-entry boxes, 3m floating goal cages, and optional `1–6` positional guides.
- **1-Tap Formation Presets**: `6v6 Umbrella`, `6v5 4-2`, `6v5 3-3`, `5v6 Man-Down`, `Counter-Attack`, and `Press-Break & Clear`.
- **Step-by-Step Keyframe Animation + Ghost Trails**: Build multi-phase plays with smooth cubic `easeInOut` interpolation (`0.5x`, `1x`, `2x`, Loop), magnetic ball-to-cap snapping, and ghost movement vectors.
- **Multi-Sport Tactical Grammar + Live Telestrator**: Semantic vectors for **Swim** (solid), **Pass** (dashed), **Drive** (wavy), **Screen** (T-bar), **Shot** (double-line), and **Zone** shading, plus an ephemeral freehand **Telestrator Marker** and fading **Laser Pointer**.
- **Poolside vs. Classroom Modes**:
  - **Poolside Mode**: High-contrast Daylight/Dark polarity, oversized wet-finger touch controls, and a 1-tap **Timeout Quick-Deck** for pinned match plays.
  - **Classroom Presenter Mode**: Dark studio backdrop, editable per-phase **Coaching Cues**, live **30s/20s Shot Clock & 20s Exclusion Timer**, and keyboard shortcuts (`Space`, `←`/`→`, `C`, `V`, `1`–`6`).
- **Playbook Library, Team Rosters & Print Sheets**: Pre-loaded with 6 animated water polo plays, custom White/Blue cap numbers & `LH` left-handed markers, JSON export/import, and a multi-phase **Printable SVG Storyboard Sheet**.

## Host Online with GitHub Pages (2 Clicks)
Because AquaTactics uses pure ES modules with zero build step, you can publish it directly from this repository:
1. Open your repository **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**, select **`main`** / **`/ (root)`**, and click **Save**.
3. Open the generated `https://<your-username>.github.io/waterpolo-playbook/` link on any classroom TV/laptop, or tap **Share → Add to Home Screen** on an iPad / Android tablet for **100% offline poolside use**.

## Run Locally
Requires Node.js 18+:

```bash
npm start
```

Then open `http://localhost:5173` in Chrome or Safari.

Run unit tests:

```bash
npm test
```

See [ARCHITECTURE_AND_GUIDE.md](./ARCHITECTURE_AND_GUIDE.md) for the full technical architecture and coaching workflow manual.
