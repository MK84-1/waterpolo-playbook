import {
  getPositionalGuides,
  WORLD_AQUATICS_Y
} from '../types/constants.js';
import {
  buildDrawingSvg,
  buildTelestratorStrokeSvg,
  formatTokenLabel,
  getViewportDimensions,
  poolToSvg,
  resolveRosterEntry,
  svgToPool
} from '../utils/geometry.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const BALL_SNAP_DISTANCE_POOL = 4.5;
const LASER_TRAIL_MS = 450;

let idCounter = 1;
function uid(prefix = 'wp') {
  return `${prefix}-${Date.now().toString(36)}-${idCounter++}`;
}

function roundCoord(n) {
  return Math.round(n * 100) / 100;
}

function escAttr(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escText(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) {
      el.setAttribute(k, String(v));
    }
  }
  return el;
}

function distPointToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

/**
 * Builds persistent SVG <defs> for dark & daylight water surfaces, caustics,
 * goal net mesh, ball spherical shading, cap drop shadow, and laser glow.
 */
function buildDefsMarkup() {
  return `
    <linearGradient id="wp-water-dark" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#072b47"/>
      <stop offset="48%" stop-color="#0b466d"/>
      <stop offset="100%" stop-color="#08385c"/>
    </linearGradient>
    <linearGradient id="wp-water-daylight" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#0ea5e9"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
    <radialGradient id="wp-water-sheen-dark" cx="50%" cy="38%" r="65%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0.22"/>
    </radialGradient>
    <radialGradient id="wp-water-sheen-daylight" cx="50%" cy="35%" r="70%">
      <stop offset="0%" stop-color="#bae6fd" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#0369a1" stop-opacity="0.14"/>
    </radialGradient>
    <pattern id="wp-caustics-dark" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M0 16 Q16 6 32 16 T64 16 M0 48 Q16 38 32 48 T64 48" fill="none" stroke="#7dd3fc" stroke-width="1.1" stroke-opacity="0.08"/>
      <path d="M16 0 Q6 16 16 32 T16 64 M48 0 Q38 16 48 32 T48 64" fill="none" stroke="#38bdf8" stroke-width="0.9" stroke-opacity="0.06"/>
    </pattern>
    <pattern id="wp-caustics-daylight" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M0 16 Q16 6 32 16 T64 16 M0 48 Q16 38 32 48 T64 48" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-opacity="0.16"/>
      <path d="M16 0 Q6 16 16 32 T16 64 M48 0 Q38 16 48 32 T48 64" fill="none" stroke="#e0f2fe" stroke-width="1" stroke-opacity="0.12"/>
    </pattern>
    <pattern id="wp-goal-net" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="8" stroke="#ffffff" stroke-width="1" stroke-opacity="0.48"/>
      <line x1="0" y1="0" x2="8" y2="0" stroke="#ffffff" stroke-width="1" stroke-opacity="0.48"/>
    </pattern>
    <radialGradient id="wp-ball-grad" cx="35%" cy="32%" r="68%">
      <stop offset="0%" stop-color="#fef9c3"/>
      <stop offset="40%" stop-color="#facc15"/>
      <stop offset="100%" stop-color="#ca8a04"/>
    </radialGradient>
    <filter id="wp-cap-shadow" x="-35%" y="-35%" width="170%" height="170%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" flood-color="#020617" flood-opacity="0.45"/>
    </filter>
    <filter id="wp-laser-glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="3.2" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  `;
}

/**
 * Generates World Aquatics compliant pool field SVG markup for current view/orientation/theme.
 */
function buildPoolFieldMarkup(
  view,
  orientation,
  theme,
  showGuides,
  numberingSystem = 'european',
  numberingLayout = '6v6'
) {
  const isDaylight = theme === 'daylight';
  const yEnd = view === 'half' ? 56 : 100;
  const p = (x, y) => poolToSvg(x, y, view, orientation);

  const tl = p(0, 0);
  const tr = p(100, 0);
  const br = p(100, yEnd);
  const bl = p(0, yEnd);
  const poolRectX = Math.min(tl.svgX, br.svgX);
  const poolRectY = Math.min(tl.svgY, br.svgY);
  const poolRectW = Math.abs(br.svgX - tl.svgX);
  const poolRectH = Math.abs(br.svgY - tl.svgY);

  const parts = [];

  // Pool deck apron + subtle outer shadow
  const deckPad = 10;
  const deckFill = isDaylight ? '#cbd5e1' : '#061526';
  const deckStroke = isDaylight ? '#94a3b8' : '#1e3a5f';
  parts.push(
    `<rect x="${(poolRectX - deckPad).toFixed(1)}" y="${(poolRectY - deckPad).toFixed(1)}" width="${(poolRectW + deckPad * 2).toFixed(1)}" height="${(poolRectH + deckPad * 2).toFixed(1)}" rx="10" fill="${deckFill}" stroke="${deckStroke}" stroke-width="1.5"/>`
  );

  // Water surface + caustics
  const waterGrad = isDaylight ? 'wp-water-daylight' : 'wp-water-dark';
  const sheenGrad = isDaylight ? 'wp-water-sheen-daylight' : 'wp-water-sheen-dark';
  const caustics = isDaylight ? 'wp-caustics-daylight' : 'wp-caustics-dark';

  parts.push(
    `<rect x="${poolRectX.toFixed(1)}" y="${poolRectY.toFixed(1)}" width="${poolRectW.toFixed(1)}" height="${poolRectH.toFixed(1)}" rx="4" fill="url(#${waterGrad})"/>`
  );
  parts.push(
    `<rect x="${poolRectX.toFixed(1)}" y="${poolRectY.toFixed(1)}" width="${poolRectW.toFixed(1)}" height="${poolRectH.toFixed(1)}" rx="4" fill="url(#${sheenGrad})"/>`
  );
  parts.push(
    `<rect x="${poolRectX.toFixed(1)}" y="${poolRectY.toFixed(1)}" width="${poolRectW.toFixed(1)}" height="${poolRectH.toFixed(1)}" rx="4" fill="url(#${caustics})"/>`
  );

  // Submerged tiled pool floor lane lines (subtle depth cue)
  const tileColor = isDaylight ? 'rgba(12, 74, 110, 0.14)' : 'rgba(186, 230, 253, 0.06)';
  for (const laneX of [20, 40, 60, 80]) {
    const a = p(laneX, 2);
    const b = p(laneX, yEnd - 2);
    parts.push(
      `<line x1="${a.svgX.toFixed(1)}" y1="${a.svgY.toFixed(1)}" x2="${b.svgX.toFixed(1)}" y2="${b.svgY.toFixed(1)}" stroke="${tileColor}" stroke-width="3" stroke-linecap="round"/>`
    );
  }

  // Exclusion Re-Entry Boxes: (x=0..8, y=0..6) and (x=92..100, y=94..100)
  parts.push(buildExclusionBox(0, 0, 8, 6, view, orientation, isDaylight));
  if (view === 'full') {
    parts.push(buildExclusionBox(92, 94, 100, 100, view, orientation, isDaylight));
  }

  // Field Markings (Goal line, 2m, 5m, 6m, 15m halfway, plus defending end when full)
  const drawPoolLine = (yNorm, color, width, dash = '', opacity = 0.9) => {
    const a = p(0, yNorm);
    const b = p(100, yNorm);
    const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
    parts.push(
      `<line x1="${a.svgX.toFixed(1)}" y1="${a.svgY.toFixed(1)}" x2="${b.svgX.toFixed(1)}" y2="${b.svgY.toFixed(1)}" stroke="${color}" stroke-width="${width}" stroke-opacity="${opacity}"${dashAttr}/>`
    );
  };

  // Top attacking markings
  drawPoolLine(WORLD_AQUATICS_Y.TWO_M_TOP, '#ef4444', 2.2, '9 6', 0.9);
  drawPoolLine(WORLD_AQUATICS_Y.FIVE_M_TOP, '#facc15', 2.2, '', 0.9);
  drawPoolLine(WORLD_AQUATICS_Y.SIX_M_TOP, '#fde047', 1.6, '5 6', 0.68);
  drawPoolLine(WORLD_AQUATICS_Y.HALFWAY, '#ffffff', 2.4, '', 0.9);

  if (view === 'full') {
    drawPoolLine(WORLD_AQUATICS_Y.SIX_M_BOTTOM, '#fde047', 1.6, '5 6', 0.68);
    drawPoolLine(WORLD_AQUATICS_Y.FIVE_M_BOTTOM, '#facc15', 2.2, '', 0.9);
    drawPoolLine(WORLD_AQUATICS_Y.TWO_M_BOTTOM, '#ef4444', 2.2, '9 6', 0.9);
  }

  // White boundary lines
  const boundaryWidth = 2.6;
  const drawSeg = (x1, y1, x2, y2, color = '#ffffff', sw = boundaryWidth, dash = '') => {
    const a = p(x1, y1);
    const b = p(x2, y2);
    const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
    parts.push(
      `<line x1="${a.svgX.toFixed(1)}" y1="${a.svgY.toFixed(1)}" x2="${b.svgX.toFixed(1)}" y2="${b.svgY.toFixed(1)}" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"${dashAttr}/>`
    );
  };

  drawSeg(0, 0, 100, 0, '#ffffff', 2.8); // Top Goal Line
  drawSeg(0, 0, 0, yEnd, '#ffffff', 2.2); // Left Sideline
  drawSeg(100, 0, 100, yEnd, '#ffffff', 2.2); // Right Sideline
  if (view === 'full') {
    drawSeg(0, 100, 100, 100, '#ffffff', 2.8); // Bottom Goal Line
  } else {
    drawSeg(0, 56, 100, 56, 'rgba(255,255,255,0.35)', 1.6, '6 6');
  }

  // Sideline floating lane ropes (World Aquatics red 0-5m, blue/white 5m-halfway)
  parts.push(buildSidelineLaneRope(0, yEnd, view, orientation));
  parts.push(buildSidelineLaneRope(100, yEnd, view, orientation));

  // Corner & sideline distance cones
  const conePositions = [
    { y: WORLD_AQUATICS_Y.TWO_M_TOP, color: '#ef4444' },
    { y: WORLD_AQUATICS_Y.FIVE_M_TOP, color: '#facc15' },
    { y: WORLD_AQUATICS_Y.HALFWAY, color: '#ffffff' }
  ];
  if (view === 'full') {
    conePositions.push(
      { y: WORLD_AQUATICS_Y.FIVE_M_BOTTOM, color: '#facc15' },
      { y: WORLD_AQUATICS_Y.TWO_M_BOTTOM, color: '#ef4444' }
    );
  }
  for (const cone of conePositions) {
    for (const sideX of [0, 100]) {
      const cPt = p(sideX, cone.y);
      parts.push(
        `<circle cx="${cPt.svgX.toFixed(1)}" cy="${cPt.svgY.toFixed(1)}" r="4.6" fill="${cone.color}" stroke="#0f172a" stroke-width="1.3"/>`
      );
    }
  }

  // 5m Penalty Spots (x=50, y=16.67 and y=83.33)
  const penTop = p(50, WORLD_AQUATICS_Y.FIVE_M_TOP);
  parts.push(
    `<circle cx="${penTop.svgX.toFixed(1)}" cy="${penTop.svgY.toFixed(1)}" r="6" fill="rgba(250, 204, 21, 0.28)" stroke="#facc15" stroke-width="1.8"/>` +
    `<circle cx="${penTop.svgX.toFixed(1)}" cy="${penTop.svgY.toFixed(1)}" r="2.6" fill="#facc15"/>`
  );
  if (view === 'full') {
    const penBot = p(50, WORLD_AQUATICS_Y.FIVE_M_BOTTOM);
    parts.push(
      `<circle cx="${penBot.svgX.toFixed(1)}" cy="${penBot.svgY.toFixed(1)}" r="6" fill="rgba(250, 204, 21, 0.28)" stroke="#facc15" stroke-width="1.8"/>` +
      `<circle cx="${penBot.svgX.toFixed(1)}" cy="${penBot.svgY.toFixed(1)}" r="2.6" fill="#facc15"/>`
    );
  }

  // Center drop circle at 15m halfway line (x=50, y=50)
  const centerPt = p(50, WORLD_AQUATICS_Y.HALFWAY);
  parts.push(
    `<circle cx="${centerPt.svgX.toFixed(1)}" cy="${centerPt.svgY.toFixed(1)}" r="16" fill="rgba(255,255,255,0.06)" stroke="#ffffff" stroke-width="1.8" stroke-opacity="0.82"/>` +
    `<circle cx="${centerPt.svgX.toFixed(1)}" cy="${centerPt.svgY.toFixed(1)}" r="3.5" fill="#ffffff" fill-opacity="0.95"/>`
  );

  // Subtle sideline yardage labels
  const labelColor = isDaylight ? '#1e293b' : '#cbd5e1';
  const yardLabels = [
    { y: WORLD_AQUATICS_Y.TWO_M_TOP, text: '2m', color: '#f87171' },
    { y: WORLD_AQUATICS_Y.FIVE_M_TOP, text: '5m', color: isDaylight ? '#ca8a04' : '#facc15' },
    { y: WORLD_AQUATICS_Y.SIX_M_TOP, text: '6m', color: isDaylight ? '#a16207' : '#fde047' },
    { y: WORLD_AQUATICS_Y.HALFWAY, text: '15m', color: labelColor }
  ];
  if (view === 'full') {
    yardLabels.push(
      { y: WORLD_AQUATICS_Y.SIX_M_BOTTOM, text: '6m', color: isDaylight ? '#a16207' : '#fde047' },
      { y: WORLD_AQUATICS_Y.FIVE_M_BOTTOM, text: '5m', color: isDaylight ? '#ca8a04' : '#facc15' },
      { y: WORLD_AQUATICS_Y.TWO_M_BOTTOM, text: '2m', color: '#f87171' }
    );
  }
  for (const lbl of yardLabels) {
    const pt = p(-2.9, lbl.y);
    parts.push(
      `<text x="${pt.svgX.toFixed(1)}" y="${pt.svgY.toFixed(1)}" fill="${lbl.color}" font-size="10.5" font-weight="700" font-family="system-ui, -apple-system, sans-serif" text-anchor="middle" dominant-baseline="central">${lbl.text}</text>`
    );
  }

  // 3D Floating Goal Cages (3m wide centered at x=42.5..57.5)
  parts.push(buildGoalCageSvg('top', view, orientation, isDaylight));
  if (view === 'full') {
    parts.push(buildGoalCageSvg('bottom', view, orientation, isDaylight));
  }

  // Positional 1-6 Zone Watermarks
  if (showGuides) {
    const guideStroke = isDaylight ? 'rgba(15, 23, 42, 0.42)' : 'rgba(224, 242, 254, 0.35)';
    const guideFill = isDaylight ? 'rgba(255, 255, 255, 0.24)' : 'rgba(14, 165, 233, 0.12)';
    const guideText = isDaylight ? 'rgba(15, 23, 42, 0.65)' : 'rgba(224, 242, 254, 0.62)';

    for (const g of getPositionalGuides(numberingSystem, numberingLayout)) {
      const gp = p(g.x, g.y);
      const shortTag = g.name.replace(/^\d+\s+/, '');
      parts.push(
        `<g pointer-events="none">` +
          `<circle cx="${gp.svgX.toFixed(1)}" cy="${gp.svgY.toFixed(1)}" r="22" fill="${guideFill}" stroke="${guideStroke}" stroke-width="1.5" stroke-dasharray="4 4"/>` +
          `<text x="${gp.svgX.toFixed(1)}" y="${(gp.svgY - 3).toFixed(1)}" fill="${guideText}" font-size="13" font-weight="800" font-family="system-ui, -apple-system, sans-serif" text-anchor="middle" dominant-baseline="central">${g.pos}</text>` +
          `<text x="${gp.svgX.toFixed(1)}" y="${(gp.svgY + 10).toFixed(1)}" fill="${guideText}" font-size="8.5" font-weight="600" font-family="system-ui, -apple-system, sans-serif" text-anchor="middle" dominant-baseline="central">${escText(shortTag)}</text>` +
        `</g>`
      );
    }
  }

  return parts.join('');
}

function buildExclusionBox(x1, y1, x2, y2, view, orientation, isDaylight) {
  const a = poolToSvg(x1, y1, view, orientation);
  const b = poolToSvg(x2, y2, view, orientation);
  const rx = Math.min(a.svgX, b.svgX);
  const ry = Math.min(a.svgY, b.svgY);
  const rw = Math.abs(b.svgX - a.svgX);
  const rh = Math.abs(b.svgY - a.svgY);
  const cx = rx + rw / 2;
  const cy = ry + rh / 2;
  const textColor = isDaylight ? '#991b1b' : '#fecaca';

  return (
    `<g pointer-events="none">` +
      `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="#ef4444" fill-opacity="0.18" stroke="#ef4444" stroke-width="1.8" stroke-dasharray="4 3"/>` +
      `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" fill="${textColor}" fill-opacity="0.88" font-size="8.5" font-weight="800" font-family="system-ui, -apple-system, sans-serif" text-anchor="middle" dominant-baseline="central">EXCL</text>` +
    `</g>`
  );
}

function buildSidelineLaneRope(xNorm, yEnd, view, orientation) {
  const segments = [];
  const step = 2.8;
  for (let y = 0; y < yEnd - 0.5; y += step) {
    const yNext = Math.min(yEnd, y + step * 0.72);
    const a = poolToSvg(xNorm, y, view, orientation);
    const b = poolToSvg(xNorm, yNext, view, orientation);
    const midY = (y + yNext) / 2;
    const isRedZone = midY <= WORLD_AQUATICS_Y.FIVE_M_TOP || midY >= WORLD_AQUATICS_Y.FIVE_M_BOTTOM;
    const idx = Math.round(y / step);
    const color = isRedZone
      ? (idx % 3 === 0 ? '#ffffff' : '#ef4444')
      : (idx % 2 === 0 ? '#ffffff' : '#0284c7');
    segments.push(
      `<line x1="${a.svgX.toFixed(1)}" y1="${a.svgY.toFixed(1)}" x2="${b.svgX.toFixed(1)}" y2="${b.svgY.toFixed(1)}" stroke="${color}" stroke-width="4.5" stroke-linecap="round" stroke-opacity="0.92"/>`
    );
  }
  return `<g pointer-events="none">${segments.join('')}</g>`;
}

function buildGoalCageSvg(end, view, orientation, isDaylight) {
  const isTop = end === 'top';
  const yFront = isTop ? 0 : 100;
  const yBack = isTop ? -3.3 : 103.3;

  const fl = poolToSvg(42.5, yFront, view, orientation);
  const fr = poolToSvg(57.5, yFront, view, orientation);
  const bl = poolToSvg(43.8, yBack, view, orientation);
  const br = poolToSvg(56.2, yBack, view, orientation);

  const polyPts = `${fl.svgX.toFixed(1)},${fl.svgY.toFixed(1)} ${bl.svgX.toFixed(1)},${bl.svgY.toFixed(1)} ${br.svgX.toFixed(1)},${br.svgY.toFixed(1)} ${fr.svgX.toFixed(1)},${fr.svgY.toFixed(1)}`;
  const postBorder = isDaylight ? '#0f172a' : '#020617';

  return (
    `<g class="goal-cage" pointer-events="none">` +
      `<polygon points="${polyPts}" fill="rgba(2, 6, 23, 0.34)"/>` +
      `<polygon points="${polyPts}" fill="url(#wp-goal-net)" stroke="#e2e8f0" stroke-width="1.6"/>` +
      // Floating side & back pontoons
      `<line x1="${fl.svgX.toFixed(1)}" y1="${fl.svgY.toFixed(1)}" x2="${bl.svgX.toFixed(1)}" y2="${bl.svgY.toFixed(1)}" stroke="#cbd5e1" stroke-width="3.2" stroke-linecap="round"/>` +
      `<line x1="${fr.svgX.toFixed(1)}" y1="${fr.svgY.toFixed(1)}" x2="${br.svgX.toFixed(1)}" y2="${br.svgY.toFixed(1)}" stroke="#cbd5e1" stroke-width="3.2" stroke-linecap="round"/>` +
      `<line x1="${bl.svgX.toFixed(1)}" y1="${bl.svgY.toFixed(1)}" x2="${br.svgX.toFixed(1)}" y2="${br.svgY.toFixed(1)}" stroke="#e2e8f0" stroke-width="3.2" stroke-linecap="round"/>` +
      // Crisp 3D front crossbar & goalposts
      `<line x1="${fl.svgX.toFixed(1)}" y1="${fl.svgY.toFixed(1)}" x2="${fr.svgX.toFixed(1)}" y2="${fr.svgY.toFixed(1)}" stroke="${postBorder}" stroke-width="6.5" stroke-linecap="round" stroke-opacity="0.55"/>` +
      `<line x1="${fl.svgX.toFixed(1)}" y1="${fl.svgY.toFixed(1)}" x2="${fr.svgX.toFixed(1)}" y2="${fr.svgY.toFixed(1)}" stroke="#ffffff" stroke-width="4.2" stroke-linecap="round"/>` +
      `<circle cx="${fl.svgX.toFixed(1)}" cy="${fl.svgY.toFixed(1)}" r="4.2" fill="#ffffff" stroke="${postBorder}" stroke-width="1.4"/>` +
      `<circle cx="${fr.svgX.toFixed(1)}" cy="${fr.svgY.toFixed(1)}" r="4.2" fill="#ffffff" stroke="${postBorder}" stroke-width="1.4"/>` +
    `</g>`
  );
}

function buildGhostTrailsMarkup(
  currentTokens,
  prevTokens,
  view,
  orientation,
  selectedMovementKey = null,
  isolateSelectedMovement = false,
  movementFromPhase = null,
  movementToPhase = null,
  showAllTrails = true
) {
  const parts = [];

  // Render token trails (either all when showAllTrails, or the selected movement trail)
  const fromTokens = movementFromPhase?.tokens || prevTokens;
  const toTokens = movementToPhase?.tokens || currentTokens;

  if (Array.isArray(fromTokens) && fromTokens.length > 0 && Array.isArray(toTokens)) {
    const prevMap = new Map(fromTokens.map((t) => [t.id, t]));
    for (const tok of toTokens) {
      if (view === 'half' && tok.y > 57) continue;
      const isSelected = selectedMovementKey === tok.id;
      if (!showAllTrails && !isSelected) continue;
      const prev = prevMap.get(tok.id);
      if (!prev) continue;
      const dist = Math.hypot(tok.x - prev.x, tok.y - prev.y);
      if (dist < 0.6) continue;

      const p0 = poolToSvg(prev.x, prev.y, view, orientation);
      const p1 = poolToSvg(tok.x, tok.y, view, orientation);
      const color = isSelected ? '#fbbf24' : (tok.team === 'white' ? '#e0f2fe' : '#93c5fd');
      const opacity = isSelected ? '0.96' : (isolateSelectedMovement && selectedMovementKey ? '0.2' : '0.58');
      const sw = isSelected ? '3.4' : '2.2';

      parts.push(
        `<g opacity="${opacity}" pointer-events="none">` +
          `<circle cx="${p0.svgX.toFixed(1)}" cy="${p0.svgY.toFixed(1)}" r="${isSelected ? '11' : '9'}" fill="none" stroke="${color}" stroke-width="${isSelected ? '2.2' : '1.6'}" stroke-dasharray="3 3"/>` +
          `<line x1="${p0.svgX.toFixed(1)}" y1="${p0.svgY.toFixed(1)}" x2="${p1.svgX.toFixed(1)}" y2="${p1.svgY.toFixed(1)}" stroke="${color}" stroke-width="${sw}" stroke-dasharray="${isSelected ? '6 4' : '5 5'}" stroke-linecap="round"/>` +
        `</g>`
      );
    }
  }

  // Render highlighted ball trajectory when 'ball' is selected in the Movement Inspector
  if (selectedMovementKey === 'ball' && movementFromPhase?.ball && movementToPhase?.ball) {
    const b0 = movementFromPhase.ball;
    const b1 = movementToPhase.ball;
    if (!(view === 'half' && (b0.y > 57 || b1.y > 57))) {
      const p0 = poolToSvg(b0.x, b0.y, view, orientation);
      const p1 = poolToSvg(b1.x, b1.y, view, orientation);
      parts.push(
        `<g opacity="0.98" pointer-events="none">` +
          `<circle cx="${p0.svgX.toFixed(1)}" cy="${p0.svgY.toFixed(1)}" r="10" fill="rgba(251, 191, 36, 0.2)" stroke="#fbbf24" stroke-width="2" stroke-dasharray="3 3"/>` +
          `<line x1="${p0.svgX.toFixed(1)}" y1="${p0.svgY.toFixed(1)}" x2="${p1.svgX.toFixed(1)}" y2="${p1.svgY.toFixed(1)}" stroke="#fbbf24" stroke-width="3.6" stroke-dasharray="7 4" stroke-linecap="round"/>` +
          `<circle cx="${p1.svgX.toFixed(1)}" cy="${p1.svgY.toFixed(1)}" r="6" fill="#fbbf24" stroke="#0f172a" stroke-width="1.5"/>` +
        `</g>`
      );
    }
  }

  return parts.join('');
}

function buildDrawingsListMarkup(drawings, view, orientation, isTelestrator, isEraser, selectedDrawingId = null) {
  if (!Array.isArray(drawings) || drawings.length === 0) return '';
  const cursorAttr = isEraser ? ' cursor="pointer"' : '';
  return drawings
    .map((d) => {
      if (!d || !Array.isArray(d.points) || d.points.length === 0) return '';
      const svgPts = d.points.map((pt) => poolToSvg(pt.x, pt.y, view, orientation));
      const isSelected = Boolean(selectedDrawingId && d.id === selectedDrawingId);
      const markup = buildDrawingSvg(d.type, svgPts, d.color || '#38bdf8', d.id, isSelected);
      if (!markup) return '';
      return `<g data-drawing-id="${escAttr(d.id)}" data-is-telestrator="${isTelestrator ? '1' : '0'}"${cursorAttr}>${markup}</g>`;
    })
    .join('');
}

function buildTokenInnerMarkup(
  token,
  labelMode,
  rosters,
  capR,
  isSelectedForSnap,
  isDraggingThis,
  numberingSystem = 'european',
  isHighlighted = false,
  numberingLayout = '6v6'
) {
  const { primary, subscript, secondary } = formatTokenLabel(
    token,
    labelMode,
    rosters,
    numberingSystem,
    numberingLayout
  );
  const rosterEntry = resolveRosterEntry(token, rosters);
  const isLeftHanded = Boolean(rosterEntry?.isLeftHanded ?? token.isLeftHanded);

  const isGoalie = Boolean(token.isGoalie);
  const isWhite = token.team !== 'blue';

  let capFill = isWhite ? '#ffffff' : '#1d4ed8';
  let capStroke = isWhite ? '#0f172a' : '#e2e8f0';
  let textColor = isWhite ? '#0f172a' : '#ffffff';
  let earColor = isWhite ? '#2563eb' : '#fbbf24';

  if (isGoalie) {
    capFill = '#dc2626';
    capStroke = isWhite ? '#ffffff' : '#fbbf24';
    textColor = '#ffffff';
    earColor = isWhite ? '#f8fafc' : '#1d4ed8';
  }

  const fontSize = primary.length >= 3 ? Math.round(capR * 0.64) : Math.round(capR * 0.78);
  const earW = 4.2;
  const earH = capR * 0.78;
  const earOffset = capR * 0.88;

  const parts = [];

  // Invisible generous hit area for wet-finger tablet touch
  parts.push(`<circle cx="0" cy="0" r="${capR + 6}" fill="transparent"/>`);

  if (isHighlighted) {
    parts.push(
      `<circle cx="0" cy="0" r="${capR + 7.5}" fill="rgba(251, 191, 36, 0.2)" stroke="#fbbf24" stroke-width="2.8"/>`
    );
  }
  if (isSelectedForSnap) {
    parts.push(
      `<circle cx="0" cy="0" r="${capR + 6}" fill="rgba(250, 204, 21, 0.18)" stroke="#facc15" stroke-width="2.5"/>`
    );
  }
  if (isDraggingThis) {
    parts.push(
      `<circle cx="0" cy="0" r="${capR + 5}" fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-opacity="0.85"/>`
    );
  }
  if (token.isExcluded) {
    parts.push(
      `<circle cx="0" cy="0" r="${capR + 5}" fill="none" stroke="#ef4444" stroke-width="2.2" stroke-dasharray="4 3"/>`
    );
  }

  // Ear guards + cap dome
  parts.push(
    `<g filter="url(#wp-cap-shadow)">` +
      `<rect x="${(-earOffset - earW * 0.5).toFixed(1)}" y="${(-earH / 2).toFixed(1)}" width="${earW}" height="${earH.toFixed(1)}" rx="2" fill="${earColor}" stroke="#0f172a" stroke-width="1.1"/>` +
      `<rect x="${(earOffset - earW * 0.5).toFixed(1)}" y="${(-earH / 2).toFixed(1)}" width="${earW}" height="${earH.toFixed(1)}" rx="2" fill="${earColor}" stroke="#0f172a" stroke-width="1.1"/>` +
      `<circle cx="0" cy="0" r="${capR}" fill="${capFill}" stroke="${capStroke}" stroke-width="2.2"/>` +
    `</g>`
  );

  // Cap number / label (with crisp <tspan> subscript for O/X notation)
  if (subscript) {
    const baseSize = Math.round(capR * 0.8);
    const subSize = Math.round(capR * 0.54);
    const subDy = (capR * 0.24).toFixed(1);
    parts.push(
      `<text x="0" y="-1" fill="${textColor}" font-weight="800" font-family="system-ui, -apple-system, sans-serif" text-anchor="middle" dominant-baseline="central" pointer-events="none">` +
        `<tspan font-size="${baseSize}">${escText(primary)}</tspan>` +
        `<tspan font-size="${subSize}" dy="${subDy}" dx="-0.5">${escText(subscript)}</tspan>` +
      `</text>`
    );
  } else {
    parts.push(
      `<text x="0" y="0.5" fill="${textColor}" font-size="${fontSize}" font-weight="800" font-family="system-ui, -apple-system, sans-serif" text-anchor="middle" dominant-baseline="central" pointer-events="none">${escText(primary)}</text>`
    );
  }

  // Left-Handed 'LH' pill badge
  if (isLeftHanded) {
    const bx = capR * 0.72;
    const by = -capR * 0.78;
    parts.push(
      `<g transform="translate(${bx.toFixed(1)}, ${by.toFixed(1)})" pointer-events="none">` +
        `<rect x="-10" y="-6.5" width="20" height="13" rx="6.5" fill="#fbbf24" stroke="#0f172a" stroke-width="1.2"/>` +
        `<text x="0" y="0.5" fill="#0f172a" font-size="8" font-weight="900" font-family="system-ui, -apple-system, sans-serif" text-anchor="middle" dominant-baseline="central">LH</text>` +
      `</g>`
    );
  }

  // Secondary roster name pill beneath cap
  if (secondary) {
    const pillW = Math.max(36, secondary.length * 6.2 + 12);
    const pillY = capR + 10;
    parts.push(
      `<g transform="translate(0, ${pillY.toFixed(1)})" pointer-events="none">` +
        `<rect x="${(-pillW / 2).toFixed(1)}" y="-7.5" width="${pillW.toFixed(1)}" height="15" rx="7.5" fill="rgba(2, 6, 23, 0.82)" stroke="rgba(255,255,255,0.22)" stroke-width="0.9"/>` +
        `<text x="0" y="0.5" fill="#f8fafc" font-size="9.5" font-weight="700" font-family="system-ui, -apple-system, sans-serif" text-anchor="middle" dominant-baseline="central">${escText(secondary)}</text>` +
      `</g>`
    );
  }

  return parts.join('');
}

function buildBallInnerMarkup(ballR, hasHolder, isDraggingBall) {
  const parts = [];
  parts.push(`<circle cx="0" cy="0" r="${ballR + 11}" fill="transparent"/>`);
  if (hasHolder || isDraggingBall) {
    parts.push(
      `<circle cx="0" cy="0" r="${ballR + 4}" fill="none" stroke="#fef08a" stroke-width="1.8" stroke-opacity="0.75"/>`
    );
  }
  parts.push(
    `<g filter="url(#wp-cap-shadow)">` +
      `<circle cx="0" cy="0" r="${ballR}" fill="url(#wp-ball-grad)" stroke="#0f172a" stroke-width="1.6"/>` +
      `<path d="M ${(-ballR * 0.9).toFixed(1)} 0 Q 0 ${(-ballR * 0.45).toFixed(1)} ${(ballR * 0.9).toFixed(1)} 0" fill="none" stroke="#0f172a" stroke-width="1.15" stroke-opacity="0.8"/>` +
      `<path d="M 0 ${(-ballR * 0.92).toFixed(1)} Q ${(-ballR * 0.42).toFixed(1)} 0 0 ${(ballR * 0.92).toFixed(1)}" fill="none" stroke="#0f172a" stroke-width="1.15" stroke-opacity="0.8"/>` +
      `<path d="M 0 ${(-ballR * 0.92).toFixed(1)} Q ${(ballR * 0.42).toFixed(1)} 0 0 ${(ballR * 0.92).toFixed(1)}" fill="none" stroke="#0f172a" stroke-width="1.15" stroke-opacity="0.8"/>` +
    `</g>`
  );
  return parts.join('');
}

/**
 * Creates the interactive Water Polo Pool SVG Canvas controller.
 * Uses a persistent SVG DOM with layered groups and unified Pointer Events.
 *
 * @param {HTMLElement} containerEl
 * @param {object} callbacks
 * @returns {{ render: (state: object) => void, destroy: () => void }}
 */
export function createPoolCanvas(containerEl, callbacks = {}) {
  containerEl.innerHTML = '';

  const stageEl = document.createElement('div');
  stageEl.className = 'pool-canvas-stage';
  stageEl.style.position = 'relative';
  stageEl.style.width = '100%';
  stageEl.style.height = '100%';
  stageEl.style.display = 'flex';
  stageEl.style.alignItems = 'center';
  stageEl.style.justifyContent = 'center';
  stageEl.style.touchAction = 'none';
  stageEl.style.userSelect = 'none';
  stageEl.style.webkitUserSelect = 'none';

  const svgNode = svgEl('svg', {
    class: 'pool-svg',
    viewBox: '0 0 960 640',
    preserveAspectRatio: 'xMidYMid meet'
  });
  svgNode.style.width = '100%';
  svgNode.style.height = '100%';
  svgNode.style.maxWidth = '100%';
  svgNode.style.maxHeight = '100%';
  svgNode.style.display = 'block';
  svgNode.style.touchAction = 'none';
  svgNode.style.overflow = 'hidden';

  const defsEl = svgEl('defs');
  defsEl.innerHTML = buildDefsMarkup() +
    `<clipPath id="wp-stage-clip"><rect id="wp-stage-clip-rect" x="0" y="0" width="960" height="640"/></clipPath>`;

  const clippedRoot = svgEl('g', { 'clip-path': 'url(#wp-stage-clip)' });
  const poolFieldLayer = svgEl('g', { 'data-layer': 'pool-field' });
  const ghostTrailsLayer = svgEl('g', { 'data-layer': 'ghost-trails' });
  const drawingsLayer = svgEl('g', { 'data-layer': 'drawings' });
  const telestratorLayer = svgEl('g', { 'data-layer': 'telestrator' });
  const previewLayer = svgEl('g', { 'data-layer': 'preview' });
  const tokensLayer = svgEl('g', { 'data-layer': 'tokens' });
  const ballLayer = svgEl('g', { 'data-layer': 'ball' });
  const laserLayer = svgEl('g', { 'data-layer': 'laser', 'pointer-events': 'none' });

  clippedRoot.append(
    poolFieldLayer,
    ghostTrailsLayer,
    drawingsLayer,
    telestratorLayer,
    previewLayer,
    tokensLayer,
    ballLayer,
    laserLayer
  );

  svgNode.append(
    defsEl,
    clippedRoot
  );
  stageEl.appendChild(svgNode);
  containerEl.appendChild(stageEl);

  let currentState = null;
  let lastFieldSignature = '';
  let lastViewportSignature = '';
  let dragState = null;
  let lastTapInfo = { tokenId: null, time: -1000, x: 0, y: 0 };
  let lastToggleExcludedTs = -1000;

  // Persistent DOM node pools so mid-drag updates never wipe nodes out
  const tokenNodePool = new Map();
  let ballNode = null;

  // Laser trail animation state
  let laserTrail = [];
  let laserRafId = null;

  function getRenderContext(state = currentState) {
    const view = state?.view === 'full' ? 'full' : 'half';
    const orientation = state?.orientation === 'vertical' ? 'vertical' : 'horizontal';
    const theme = state?.theme === 'daylight' ? 'daylight' : 'dark';
    const labelMode = state?.labelMode || 'positional';
    const numberingSystem = state?.numberingSystem === 'american' ? 'american' : 'european';
    const numberingLayout = state?.numberingLayout === '6v5' ? '6v5' : '6v6';
    const activeTool = state?.activeTool || 'select';
    const activeColor = state?.activeColor || '#38bdf8';
    const showGuides = Boolean(state?.showGuides);
    const showGhostTrails = Boolean(state?.showGhostTrails);
    const selectedMovementKey = state?.selectedMovementKey || null;
    const isolateSelectedMovement = Boolean(state?.isolateSelectedMovement);
    const selectedDrawingId = state?.selectedDrawingId || null;
    const tokens = Array.isArray(state?.interpolatedTokens)
      ? state.interpolatedTokens
      : Array.isArray(state?.phase?.tokens)
        ? state.phase.tokens
        : [];
    const ball = state?.interpolatedBall || state?.phase?.ball || { x: 50, y: 25, holderTokenId: null };
    return {
      view,
      orientation,
      theme,
      labelMode,
      numberingSystem,
      numberingLayout,
      activeTool,
      activeColor,
      showGuides,
      showGhostTrails,
      selectedMovementKey,
      isolateSelectedMovement,
      selectedDrawingId,
      tokens,
      ball
    };
  }

  function clientToSvg(clientX, clientY) {
    const ctx = getRenderContext();
    const { width, height } = getViewportDimensions(ctx.view, ctx.orientation);
    const ctm = typeof svgNode.getScreenCTM === 'function' ? svgNode.getScreenCTM() : null;
    if (ctm && typeof svgNode.createSVGPoint === 'function') {
      const pt = svgNode.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const transformed = pt.matrixTransform(ctm.inverse());
      return { svgX: transformed.x, svgY: transformed.y };
    }
    const rect = svgNode.getBoundingClientRect();
    const rw = rect.width || width;
    const rh = rect.height || height;
    const scale = Math.min(rw / width, rh / height);
    const offsetX = rect.left + (rw - width * scale) / 2;
    const offsetY = rect.top + (rh - height * scale) / 2;
    return {
      svgX: (clientX - offsetX) / scale,
      svgY: (clientY - offsetY) / scale
    };
  }

  function getRenderedBallPosition(tokens, ball, view, orientation, capR) {
    const isDraggingBall = dragState?.mode === 'ball';
    let bx = ball.x;
    let by = ball.y;
    let holderToken = null;

    if (!isDraggingBall && ball.holderTokenId) {
      holderToken = tokens.find((t) => t.id === ball.holderTokenId) || null;
      if (holderToken && !currentState?.isPlaying) {
        bx = holderToken.x;
        by = holderToken.y;
      }
    }

    const svgPt = poolToSvg(bx, by, view, orientation);
    let svgX = svgPt.svgX;
    let svgY = svgPt.svgY;

    // Slight hand offset when possessed by a cap so the cap number remains unobscured
    if (ball.holderTokenId && holderToken && !isDraggingBall) {
      const holderSvg = poolToSvg(holderToken.x, holderToken.y, view, orientation);
      const distFromHolder = Math.hypot(svgX - holderSvg.svgX, svgY - holderSvg.svgY);
      if (distFromHolder < 6) {
        svgX += capR * 0.72;
        svgY -= capR * 0.56;
      }
    }

    return { svgX, svgY, bx, by, holderToken };
  }

  function updateLaserFrame() {
    laserRafId = null;
    const now = performance.now();
    laserTrail = laserTrail.filter((pt) => now - pt.ts <= LASER_TRAIL_MS);

    if (laserTrail.length === 0) {
      laserLayer.innerHTML = '';
      return;
    }

    const parts = [];
    for (let i = 1; i < laserTrail.length; i++) {
      const a = laserTrail[i - 1];
      const b = laserTrail[i];
      const age = now - b.ts;
      const alpha = Math.max(0, 1 - age / LASER_TRAIL_MS);
      const width = 2 + alpha * 4.5;
      parts.push(
        `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="#ff2a55" stroke-width="${width.toFixed(2)}" stroke-opacity="${(alpha * 0.75).toFixed(2)}" stroke-linecap="round"/>`
      );
    }

    const head = laserTrail[laserTrail.length - 1];
    const headAlpha = Math.max(0, 1 - (now - head.ts) / LASER_TRAIL_MS);
    parts.push(
      `<g filter="url(#wp-laser-glow)" opacity="${headAlpha.toFixed(2)}">` +
        `<circle cx="${head.x.toFixed(1)}" cy="${head.y.toFixed(1)}" r="10" fill="#ff2a55" fill-opacity="0.35"/>` +
        `<circle cx="${head.x.toFixed(1)}" cy="${head.y.toFixed(1)}" r="4.8" fill="#ffffff" stroke="#ff2a55" stroke-width="2.5"/>` +
      `</g>`
    );

    laserLayer.innerHTML = parts.join('');
    laserRafId = requestAnimationFrame(updateLaserFrame);
  }

  function pushLaserPoint(svgX, svgY) {
    laserTrail.push({ x: svgX, y: svgY, ts: performance.now() });
    if (laserTrail.length > 36) {
      laserTrail.shift();
    }
    if (!laserRafId) {
      laserRafId = requestAnimationFrame(updateLaserFrame);
    }
  }

  function updateCursor(activeTool) {
    if (activeTool === 'select') {
      svgNode.style.cursor = dragState ? 'grabbing' : 'default';
    } else if (activeTool === 'eraser') {
      svgNode.style.cursor = 'not-allowed';
    } else if (activeTool === 'laser') {
      svgNode.style.cursor = 'none';
    } else {
      svgNode.style.cursor = 'crosshair';
    }
  }

  let lastTokenOrderSig = '';

  function renderTokens(tokens, ctx, capR) {
    const activeIds = new Set();
    const isSelect = ctx.activeTool === 'select';
    const snapTargetId = dragState?.mode === 'ball' ? dragState.snapTargetId : null;
    const rosterSig = ctx.labelMode === 'cap_roster' ? JSON.stringify(currentState?.rosters || null) : '';

    // Render excluded players underneath active players, and hide far-end players (e.g. own GK at y=97) in half-pool view
    const visibleTokens = ctx.view === 'half'
      ? tokens.filter((t) => t.y <= 57 || (dragState?.mode === 'token' && dragState.tokenId === t.id))
      : tokens;
    const sorted = [...visibleTokens].sort((a, b) => Number(Boolean(b.isExcluded)) - Number(Boolean(a.isExcluded)));
    const orderSig = sorted.map((t) => t.id).join(',');
    const needsReorder = orderSig !== lastTokenOrderSig;
    lastTokenOrderSig = orderSig;

    for (const tok of sorted) {
      activeIds.add(tok.id);
      let g = tokenNodePool.get(tok.id);
      if (!g) {
        g = svgEl('g', {
          class: 'pool-token',
          'data-token-id': tok.id
        });
        tokenNodePool.set(tok.id, g);
      }

      // If currently dragging this token locally, keep its live coords smooth
      let tx = tok.x;
      let ty = tok.y;
      if (dragState?.mode === 'token' && dragState.tokenId === tok.id && dragState.livePool) {
        tx = dragState.livePool.x;
        ty = dragState.livePool.y;
      }

      const isBallEndpoint =
        ctx.selectedMovementKey === 'ball' &&
        (currentState?.movementFromPhase?.ball?.holderTokenId === tok.id ||
          currentState?.movementToPhase?.ball?.holderTokenId === tok.id);
      const isHighlighted = ctx.selectedMovementKey === tok.id || isBallEndpoint;
      const isDimmed =
        ctx.isolateSelectedMovement &&
        Boolean(ctx.selectedMovementKey) &&
        !isHighlighted;

      const pos = poolToSvg(tx, ty, ctx.view, ctx.orientation);
      g.setAttribute('transform', `translate(${pos.svgX.toFixed(2)}, ${pos.svgY.toFixed(2)})`);
      g.setAttribute('opacity', isDimmed ? '0.32' : tok.isExcluded ? '0.52' : '1');
      g.setAttribute('pointer-events', isSelect ? 'all' : 'none');
      g.style.cursor = isSelect ? 'grab' : 'default';

      const isSnapTarget = snapTargetId === tok.id;
      const isDraggingThis = dragState?.mode === 'token' && dragState.tokenId === tok.id;
      const nextSig = `${tok.team}|${tok.isGoalie}|${tok.positionNumber}|${tok.capNumber}|${tok.name}|${tok.isLeftHanded}|${tok.isExcluded}|${ctx.labelMode}|${ctx.numberingSystem}|${ctx.numberingLayout}|${capR}|${isSnapTarget}|${isDraggingThis}|${isHighlighted}|${rosterSig}`;
      if (g.__renderSig !== nextSig) {
        g.__renderSig = nextSig;
        g.innerHTML = buildTokenInnerMarkup(
          tok,
          ctx.labelMode,
          currentState?.rosters,
          capR,
          isSnapTarget,
          isDraggingThis,
          ctx.numberingSystem,
          isHighlighted,
          ctx.numberingLayout
        );
      }

      if (needsReorder || g.parentNode !== tokensLayer) {
        tokensLayer.appendChild(g);
      }
    }

    for (const [id, node] of tokenNodePool.entries()) {
      if (!activeIds.has(id)) {
        node.remove();
        tokenNodePool.delete(id);
      }
    }
  }

  function renderBall(tokens, ball, ctx, capR) {
    const ballR = ctx.view === 'half' ? 10.5 : 9;
    const isSelect = ctx.activeTool === 'select';

    if (!ballNode) {
      ballNode = svgEl('g', {
        class: 'pool-ball',
        'data-ball': 'true'
      });
      ballLayer.appendChild(ballNode);
    }

    let svgX;
    let svgY;
    let hasHolder = Boolean(ball.holderTokenId);
    let hiddenInHalf = false;

    if (dragState?.mode === 'ball' && dragState.liveSvg) {
      svgX = dragState.liveSvg.svgX;
      svgY = dragState.liveSvg.svgY;
      hasHolder = Boolean(dragState.snapTargetId);
    } else {
      const pos = getRenderedBallPosition(tokens, ball, ctx.view, ctx.orientation, capR);
      svgX = pos.svgX;
      svgY = pos.svgY;
      if (ctx.view === 'half' && pos.by > 57) {
        hiddenInHalf = true;
      }
    }

    ballNode.style.display = hiddenInHalf ? 'none' : '';
    ballNode.setAttribute('transform', `translate(${svgX.toFixed(2)}, ${svgY.toFixed(2)})`);
    ballNode.setAttribute('pointer-events', isSelect ? 'all' : 'none');
    ballNode.style.cursor = isSelect ? 'grab' : 'default';

    const ballSig = `${ballR}|${hasHolder}|${dragState?.mode === 'ball'}`;
    if (ballNode.__renderSig !== ballSig) {
      ballNode.__renderSig = ballSig;
      ballNode.innerHTML = buildBallInnerMarkup(ballR, hasHolder, dragState?.mode === 'ball');
    }
  }

  function renderPreview() {
    if (!dragState) {
      previewLayer.innerHTML = '';
      return;
    }

    const ctx = getRenderContext();
    if (dragState.mode === 'draw' && dragState.startSvg && dragState.currSvg) {
      previewLayer.innerHTML = buildDrawingSvg(
        dragState.tool,
        [dragState.startSvg, dragState.currSvg],
        ctx.activeColor,
        'preview-draw',
        false
      );
      return;
    }

    if (dragState.mode === 'telestrator' && Array.isArray(dragState.svgPoints)) {
      previewLayer.innerHTML = buildTelestratorStrokeSvg(
        dragState.svgPoints,
        ctx.activeColor,
        'preview-tele',
        false
      );
      return;
    }

    previewLayer.innerHTML = '';
  }

  function findNearestTokenHit(svgX, svgY, ctx, maxRadius = 26) {
    let best = null;
    let bestDist = maxRadius;
    for (const tok of ctx.tokens) {
      const pt = poolToSvg(tok.x, tok.y, ctx.view, ctx.orientation);
      const d = Math.hypot(svgX - pt.svgX, svgY - pt.svgY);
      if (d <= bestDist) {
        bestDist = d;
        best = tok;
      }
    }
    return best;
  }

  function findNearestBallHit(svgX, svgY, ctx, capR) {
    const pos = getRenderedBallPosition(ctx.tokens, ctx.ball, ctx.view, ctx.orientation, capR);
    return Math.hypot(svgX - pos.svgX, svgY - pos.svgY) <= 22;
  }

  function findDrawingHit(target, svgX, svgY, ctx) {
    const hitGroup = target?.closest?.('[data-drawing-id]');
    if (hitGroup) {
      return {
        id: hitGroup.getAttribute('data-drawing-id'),
        isTelestrator: hitGroup.getAttribute('data-is-telestrator') === '1'
      };
    }

    // Distance-based fallback for touch screens
    const candidates = [
      ...(currentState?.telestratorStrokes || []).map((d) => ({ d, isTelestrator: true })),
      ...(currentState?.phase?.drawings || []).map((d) => ({ d, isTelestrator: false }))
    ];

    let best = null;
    let bestDist = 16;

    for (const item of candidates) {
      const pts = item.d?.points;
      if (!Array.isArray(pts) || pts.length === 0) continue;
      const svgPts = pts.map((pt) => poolToSvg(pt.x, pt.y, ctx.view, ctx.orientation));

      if (item.d.type === 'zone' && svgPts.length >= 2) {
        const p1 = svgPts[0];
        const p2 = svgPts[svgPts.length - 1];
        const cx = (p1.svgX + p2.svgX) / 2;
        const cy = (p1.svgY + p2.svgY) / 2;
        const rx = Math.max(14, Math.abs(p2.svgX - p1.svgX) / 2);
        const ry = Math.max(14, Math.abs(p2.svgY - p1.svgY) / 2);
        const norm = ((svgX - cx) / rx) ** 2 + ((svgY - cy) / ry) ** 2;
        if (norm <= 1.15) {
          return { id: item.d.id, isTelestrator: item.isTelestrator };
        }
      }

      if (svgPts.length === 1) {
        const dist = Math.hypot(svgX - svgPts[0].svgX, svgY - svgPts[0].svgY);
        if (dist < bestDist) {
          bestDist = dist;
          best = { id: item.d.id, isTelestrator: item.isTelestrator };
        }
      } else {
        for (let i = 1; i < svgPts.length; i++) {
          const dist = distPointToSegment(
            svgX,
            svgY,
            svgPts[i - 1].svgX,
            svgPts[i - 1].svgY,
            svgPts[i].svgX,
            svgPts[i].svgY
          );
          if (dist < bestDist) {
            bestDist = dist;
            best = { id: item.d.id, isTelestrator: item.isTelestrator };
          }
        }
      }
    }
    return best;
  }

  function findSnapTarget(poolX, poolY, tokens) {
    let bestTok = null;
    let bestDist = BALL_SNAP_DISTANCE_POOL;
    for (const tok of tokens) {
      if (tok.isExcluded) continue;
      const dist = Math.hypot(tok.x - poolX, tok.y - poolY);
      if (dist <= bestDist) {
        bestDist = dist;
        bestTok = tok;
      }
    }
    return bestTok;
  }

  function handlePointerDown(e) {
    if (!currentState) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const ctx = getRenderContext();
    const capR = ctx.view === 'half' ? 19 : 16;
    const { svgX, svgY } = clientToSvg(e.clientX, e.clientY);
    const poolPt = svgToPool(svgX, svgY, ctx.view, ctx.orientation);

    try {
      svgNode.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable in synthetic test environments
    }

    if (ctx.activeTool === 'laser') {
      dragState = { mode: 'laser', pointerId: e.pointerId };
      pushLaserPoint(svgX, svgY);
      return;
    }

    if (ctx.activeTool === 'eraser') {
      const erasedIds = new Set();
      dragState = { mode: 'erase', pointerId: e.pointerId, erasedIds };
      const hit = findDrawingHit(e.target, svgX, svgY, ctx);
      if (hit && hit.id) {
        erasedIds.add(hit.id);
        callbacks.onRemoveDrawing?.(hit.id, hit.isTelestrator);
      }
      return;
    }

    if (ctx.activeTool === 'select') {
      // Ball takes hit priority so ball next to a player can always be grabbed cleanly
      const ballHit = findNearestBallHit(svgX, svgY, ctx, capR);
      if (ballHit) {
        const snapTok = findSnapTarget(poolPt.x, poolPt.y, ctx.tokens);
        dragState = {
          mode: 'ball',
          pointerId: e.pointerId,
          liveSvg: { svgX, svgY },
          livePool: { x: roundCoord(poolPt.x), y: roundCoord(poolPt.y) },
          snapTargetId: snapTok ? snapTok.id : ctx.ball.holderTokenId || null
        };
        updateCursor(ctx.activeTool);
        renderBall(ctx.tokens, ctx.ball, ctx, capR);
        return;
      }

      const tokenEl = e.target?.closest?.('[data-token-id]');
      const tokenIdFromEl = tokenEl ? tokenEl.getAttribute('data-token-id') : null;
      const hitTok =
        (tokenIdFromEl && ctx.tokens.find((t) => t.id === tokenIdFromEl)) ||
        findNearestTokenHit(svgX, svgY, ctx, capR + 8);

      if (hitTok) {
        const now = performance.now();
        const isDoubleTap =
          lastTapInfo.tokenId === hitTok.id &&
          now - lastTapInfo.time < 320 &&
          Math.hypot(e.clientX - lastTapInfo.x, e.clientY - lastTapInfo.y) < 16;

        if (isDoubleTap) {
          lastTapInfo = { tokenId: null, time: -1000, x: 0, y: 0 };
          lastToggleExcludedTs = now;
          dragState = null;
          callbacks.onToggleExcluded?.(hitTok.id);
          return;
        }

        lastTapInfo = { tokenId: hitTok.id, time: now, x: e.clientX, y: e.clientY };

        const tokSvg = poolToSvg(hitTok.x, hitTok.y, ctx.view, ctx.orientation);
        dragState = {
          mode: 'token',
          pointerId: e.pointerId,
          tokenId: hitTok.id,
          offsetSvgX: tokSvg.svgX - svgX,
          offsetSvgY: tokSvg.svgY - svgY,
          livePool: { x: hitTok.x, y: hitTok.y },
          moved: false
        };
        updateCursor(ctx.activeTool);
        renderTokens(ctx.tokens, ctx, capR);
      }
      return;
    }

    if (ctx.activeTool === 'telestrator') {
      dragState = {
        mode: 'telestrator',
        pointerId: e.pointerId,
        svgPoints: [{ x: svgX, y: svgY }],
        poolPoints: [{ x: roundCoord(poolPt.x), y: roundCoord(poolPt.y) }]
      };
      renderPreview();
      return;
    }

    // Tactical vector drawing tools: swim, pass, drive, screen, shot, zone
    if (['swim', 'pass', 'drive', 'screen', 'shot', 'zone'].includes(ctx.activeTool)) {
      dragState = {
        mode: 'draw',
        tool: ctx.activeTool,
        pointerId: e.pointerId,
        startSvg: { x: svgX, y: svgY },
        currSvg: { x: svgX, y: svgY },
        startPool: { x: roundCoord(poolPt.x), y: roundCoord(poolPt.y) },
        currPool: { x: roundCoord(poolPt.x), y: roundCoord(poolPt.y) }
      };
      renderPreview();
    }
  }

  function handlePointerMove(e) {
    if (!currentState) return;
    const ctx = getRenderContext();
    const capR = ctx.view === 'half' ? 19 : 16;
    const { svgX, svgY } = clientToSvg(e.clientX, e.clientY);

    if (ctx.activeTool === 'laser') {
      if (e.pointerType === 'mouse' || (dragState?.mode === 'laser' && dragState.pointerId === e.pointerId)) {
        pushLaserPoint(svgX, svgY);
      }
      if (!dragState || dragState.pointerId !== e.pointerId) return;
    }

    if (!dragState || dragState.pointerId !== e.pointerId) return;

    if (dragState.mode === 'erase') {
      const hit = findDrawingHit(e.target, svgX, svgY, ctx);
      if (hit && hit.id && !dragState.erasedIds.has(hit.id)) {
        dragState.erasedIds.add(hit.id);
        callbacks.onRemoveDrawing?.(hit.id, hit.isTelestrator);
      }
      return;
    }

    if (dragState.mode === 'token') {
      const adjSvgX = svgX + dragState.offsetSvgX;
      const adjSvgY = svgY + dragState.offsetSvgY;
      const nextPool = svgToPool(adjSvgX, adjSvgY, ctx.view, ctx.orientation);
      const rx = roundCoord(nextPool.x);
      const ry = roundCoord(nextPool.y);
      dragState.livePool = { x: rx, y: ry };
      dragState.moved = true;

      renderTokens(ctx.tokens, ctx, capR);
      if (ctx.ball?.holderTokenId === dragState.tokenId) {
        // Keep held ball moving smoothly right alongside its holder
        const tokCopy = ctx.tokens.map((t) =>
          t.id === dragState.tokenId ? { ...t, x: rx, y: ry } : t
        );
        renderBall(tokCopy, { ...ctx.ball, x: rx, y: ry }, ctx, capR);
      }
      callbacks.onMoveToken?.(dragState.tokenId, rx, ry);
      return;
    }

    if (dragState.mode === 'ball') {
      const nextPool = svgToPool(svgX, svgY, ctx.view, ctx.orientation);
      const snapTok = findSnapTarget(nextPool.x, nextPool.y, ctx.tokens);
      const finalX = snapTok ? roundCoord(snapTok.x) : roundCoord(nextPool.x);
      const finalY = snapTok ? roundCoord(snapTok.y) : roundCoord(nextPool.y);
      const holderId = snapTok ? snapTok.id : null;

      if (snapTok) {
        const snapSvg = poolToSvg(snapTok.x, snapTok.y, ctx.view, ctx.orientation);
        dragState.liveSvg = {
          svgX: snapSvg.svgX + capR * 0.72,
          svgY: snapSvg.svgY - capR * 0.56
        };
      } else {
        dragState.liveSvg = { svgX, svgY };
      }

      dragState.livePool = { x: finalX, y: finalY };
      dragState.snapTargetId = holderId;

      renderTokens(ctx.tokens, ctx, capR);
      renderBall(ctx.tokens, ctx.ball, ctx, capR);
      callbacks.onMoveBall?.(finalX, finalY, holderId);
      return;
    }

    if (dragState.mode === 'telestrator') {
      const lastSvg = dragState.svgPoints[dragState.svgPoints.length - 1];
      if (Math.hypot(svgX - lastSvg.x, svgY - lastSvg.y) >= 3.5) {
        const poolPt = svgToPool(svgX, svgY, ctx.view, ctx.orientation);
        dragState.svgPoints.push({ x: svgX, y: svgY });
        dragState.poolPoints.push({ x: roundCoord(poolPt.x), y: roundCoord(poolPt.y) });
        renderPreview();
      }
      return;
    }

    if (dragState.mode === 'draw') {
      const poolPt = svgToPool(svgX, svgY, ctx.view, ctx.orientation);
      dragState.currSvg = { x: svgX, y: svgY };
      dragState.currPool = { x: roundCoord(poolPt.x), y: roundCoord(poolPt.y) };
      renderPreview();
    }
  }

  function finalizeDrag(e, cancelled = false) {
    if (!dragState || (e && dragState.pointerId !== e.pointerId)) return;

    const ctx = getRenderContext();
    const capR = ctx.view === 'half' ? 19 : 16;
    const finished = dragState;
    dragState = null;

    if (e) {
      try {
        if (svgNode.hasPointerCapture?.(e.pointerId)) {
          svgNode.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
    }

    if (!cancelled) {
      if (finished.mode === 'token' && finished.moved && finished.livePool) {
        callbacks.onMoveToken?.(finished.tokenId, finished.livePool.x, finished.livePool.y);
        if (ctx.ball?.holderTokenId === finished.tokenId) {
          callbacks.onMoveBall?.(finished.livePool.x, finished.livePool.y, finished.tokenId);
        }
      } else if (finished.mode === 'ball' && finished.livePool) {
        callbacks.onMoveBall?.(
          finished.livePool.x,
          finished.livePool.y,
          finished.snapTargetId || null
        );
      } else if (finished.mode === 'telestrator' && finished.poolPoints.length >= 2) {
        callbacks.onAddTelestrator?.({
          id: uid('tele'),
          type: 'telestrator',
          points: finished.poolPoints,
          color: ctx.activeColor
        });
      } else if (finished.mode === 'draw' && finished.startSvg && finished.currSvg) {
        const svgDist = Math.hypot(
          finished.currSvg.x - finished.startSvg.x,
          finished.currSvg.y - finished.startSvg.y
        );
        if (svgDist >= 10) {
          callbacks.onAddDrawing?.({
            id: uid('draw'),
            type: finished.tool,
            points: [finished.startPool, finished.currPool],
            color: ctx.activeColor
          });
        }
      }
    }

    previewLayer.innerHTML = '';
    updateCursor(ctx.activeTool);
    renderTokens(ctx.tokens, ctx, capR);
    renderBall(ctx.tokens, ctx.ball, ctx, capR);
  }

  function handlePointerUp(e) {
    finalizeDrag(e, false);
  }

  function handlePointerCancel(e) {
    finalizeDrag(e, true);
  }

  function handleDblClick(e) {
    if (!currentState) return;
    const ctx = getRenderContext();
    if (ctx.activeTool !== 'select') return;
    const now = performance.now();
    if (now - lastToggleExcludedTs < 400) return;

    const tokenEl = e.target?.closest?.('[data-token-id]');
    let tokenId = tokenEl ? tokenEl.getAttribute('data-token-id') : null;
    if (!tokenId) {
      const { svgX, svgY } = clientToSvg(e.clientX, e.clientY);
      const capR = ctx.view === 'half' ? 19 : 16;
      const hit = findNearestTokenHit(svgX, svgY, ctx, capR + 8);
      tokenId = hit ? hit.id : null;
    }
    if (tokenId) {
      lastToggleExcludedTs = now;
      callbacks.onToggleExcluded?.(tokenId);
    }
  }

  function handlePointerLeave() {
    if (currentState?.activeTool === 'laser' && !dragState) {
      // Existing laser trail fades out naturally via RAF
    }
  }

  svgNode.addEventListener('pointerdown', handlePointerDown);
  svgNode.addEventListener('pointermove', handlePointerMove);
  svgNode.addEventListener('pointerup', handlePointerUp);
  svgNode.addEventListener('pointercancel', handlePointerCancel);
  svgNode.addEventListener('dblclick', handleDblClick);
  svgNode.addEventListener('pointerleave', handlePointerLeave);

  /**
   * Renders / updates the pool SVG layers from current application state.
   * Never replaces the root <svg> element so pointer capture & drags stay unbroken.
   * @param {object} state
   */
  function render(state) {
    currentState = state;
    const ctx = getRenderContext(state);
    const capR = ctx.view === 'half' ? 19 : 16;

    const vpSig = `${ctx.view}|${ctx.orientation}`;
    if (vpSig !== lastViewportSignature) {
      lastViewportSignature = vpSig;
      const { width, height } = getViewportDimensions(ctx.view, ctx.orientation);
      svgNode.setAttribute('viewBox', `0 0 ${width} ${height}`);
      const clipRect = svgNode.querySelector('#wp-stage-clip-rect');
      if (clipRect) {
        clipRect.setAttribute('width', String(width));
        clipRect.setAttribute('height', String(height));
      }
    }

    const fieldSig = `${ctx.view}|${ctx.orientation}|${ctx.theme}|${ctx.showGuides}|${ctx.numberingSystem}|${ctx.numberingLayout}`;
    if (fieldSig !== lastFieldSignature) {
      lastFieldSignature = fieldSig;
      poolFieldLayer.innerHTML = buildPoolFieldMarkup(
        ctx.view,
        ctx.orientation,
        ctx.theme,
        ctx.showGuides,
        ctx.numberingSystem,
        ctx.numberingLayout
      );
    }

    // Ghost movement trails & selected step movement vector
    if (ctx.showGhostTrails || ctx.selectedMovementKey) {
      ghostTrailsLayer.innerHTML = buildGhostTrailsMarkup(
        ctx.tokens,
        state?.prevPhase?.tokens || null,
        ctx.view,
        ctx.orientation,
        ctx.selectedMovementKey,
        ctx.isolateSelectedMovement,
        state?.movementFromPhase || null,
        state?.movementToPhase || null,
        ctx.showGhostTrails
      );
    } else {
      ghostTrailsLayer.innerHTML = '';
    }

    // Persistent phase tactical drawings & ephemeral live telestrator strokes
    const isEraser = ctx.activeTool === 'eraser';
    drawingsLayer.innerHTML = buildDrawingsListMarkup(
      state?.phase?.drawings || [],
      ctx.view,
      ctx.orientation,
      false,
      isEraser,
      ctx.selectedDrawingId
    );
    telestratorLayer.innerHTML = buildDrawingsListMarkup(
      state?.telestratorStrokes || [],
      ctx.view,
      ctx.orientation,
      true,
      isEraser,
      ctx.selectedDrawingId
    );

    renderTokens(ctx.tokens, ctx, capR);
    renderBall(ctx.tokens, ctx.ball, ctx, capR);
    updateCursor(ctx.activeTool);
  }

  function destroy() {
    svgNode.removeEventListener('pointerdown', handlePointerDown);
    svgNode.removeEventListener('pointermove', handlePointerMove);
    svgNode.removeEventListener('pointerup', handlePointerUp);
    svgNode.removeEventListener('pointercancel', handlePointerCancel);
    svgNode.removeEventListener('dblclick', handleDblClick);
    svgNode.removeEventListener('pointerleave', handlePointerLeave);
    if (laserRafId) {
      cancelAnimationFrame(laserRafId);
      laserRafId = null;
    }
    tokenNodePool.clear();
    ballNode = null;
    dragState = null;
    currentState = null;
    containerEl.innerHTML = '';
  }

  return { render, destroy };
}
