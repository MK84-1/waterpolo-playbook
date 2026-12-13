/**
 * Zero-dependency LocalStorage persistence, JSON Playbook Import/Export,
 * and Print-Ready Storyboard Sheet Generator for AquaTactics Water Polo Playbook.
 */

import { getPositionRoleShort, inferPlayNumberingLayout } from '../types/constants.js';

const STORAGE_KEYS = {
  PLAYS: 'aquatactics.wp.plays.v1',
  ROSTERS: 'aquatactics.wp.rosters.v1',
  PREFS: 'aquatactics.wp.prefs.v1'
};

/**
 * Safely retrieve browser localStorage when available.
 * @returns {Storage|null}
 */
function getStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Deep clone plain JSON-serializable state safely.
 * @template T
 * @param {T} value
 * @returns {T}
 */
function cloneValue(value) {
  return JSON.parse(JSON.stringify(value));
}

/**
 * Clamp normalized coordinate to [0, 100].
 * @param {unknown} val
 * @param {number} [fallback=50]
 * @returns {number}
 */
function clampCoord(val, fallback = 50) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, n));
}

/**
 * Escape HTML special characters for safe template rendering.
 * @param {unknown} input
 * @returns {string}
 */
function escapeHtml(input) {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validate and sanitize a hex/css color string for SVG attributes.
 * @param {unknown} color
 * @param {string} [fallback='#fbbf24']
 * @returns {string}
 */
function safeColor(color, fallback = '#fbbf24') {
  const str = String(color ?? '').trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(str)) return str;
  if (/^[a-zA-Z]{3,20}$/.test(str)) return str;
  return fallback;
}

/**
 * Validate and normalize a RosterPlayer entry.
 * @param {any} player
 * @param {number} index
 * @returns {object}
 */
function sanitizeRosterPlayer(player, index) {
  const pos = Number.isInteger(player?.positionNumber) ? player.positionNumber : index;
  const isGoalie = typeof player?.isGoalie === 'boolean' ? player.isGoalie : pos === 0;
  return {
    positionNumber: pos,
    isGoalie,
    capNumber: Number.isFinite(Number(player?.capNumber))
      ? Math.max(1, Math.min(99, Math.round(Number(player.capNumber))))
      : (isGoalie ? 1 : pos + 1),
    name: String(player?.name ?? (isGoalie ? 'GK' : `Player ${pos}`)).slice(0, 40),
    isLeftHanded: Boolean(player?.isLeftHanded)
  };
}

/**
 * Validate and normalize a TeamRosters object.
 * @param {any} raw
 * @returns {object|null}
 */
function sanitizeRosters(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!Array.isArray(raw.white) || !Array.isArray(raw.blue)) return null;
  if (raw.white.length === 0 || raw.blue.length === 0) return null;

  return {
    whiteName: String(raw.whiteName || 'Home (White)').slice(0, 50),
    blueName: String(raw.blueName || 'Opponent (Blue)').slice(0, 50),
    white: raw.white.map((p, idx) => sanitizeRosterPlayer(p, idx)),
    blue: raw.blue.map((p, idx) => sanitizeRosterPlayer(p, idx))
  };
}

/**
 * Validate and normalize a single PlayPhase object.
 * @param {any} phase
 * @param {number} index
 * @returns {object|null}
 */
function sanitizePhase(phase, index) {
  if (!phase || typeof phase !== 'object') return null;
  if (!Array.isArray(phase.tokens)) return null;

  const tokens = phase.tokens
    .filter((t) => t && typeof t === 'object' && typeof t.id === 'string')
    .map((t) => ({
      id: t.id,
      team: t.team === 'blue' ? 'blue' : 'white',
      isGoalie: Boolean(t.isGoalie),
      positionNumber: Number.isFinite(Number(t.positionNumber)) ? Number(t.positionNumber) : 0,
      capNumber: Number.isFinite(Number(t.capNumber)) ? Number(t.capNumber) : 1,
      name: String(t.name ?? ''),
      isLeftHanded: Boolean(t.isLeftHanded),
      x: clampCoord(t.x, 50),
      y: clampCoord(t.y, 50),
      isExcluded: Boolean(t.isExcluded)
    }));

  if (tokens.length === 0) return null;

  const ballRaw = phase.ball && typeof phase.ball === 'object' ? phase.ball : {};
  const holderTokenId = typeof ballRaw.holderTokenId === 'string' ? ballRaw.holderTokenId : null;

  const validTypes = new Set(['swim', 'pass', 'drive', 'screen', 'shot', 'zone', 'telestrator']);
  const drawings = Array.isArray(phase.drawings)
    ? phase.drawings
        .filter((d) => d && typeof d === 'object' && Array.isArray(d.points) && d.points.length >= 2)
        .map((d, dIdx) => ({
          id: typeof d.id === 'string' && d.id ? d.id : `draw-${index}-${dIdx}`,
          type: validTypes.has(d.type) ? d.type : 'swim',
          points: d.points.map((pt) => ({
            x: clampCoord(pt?.x, 50),
            y: clampCoord(pt?.y, 50)
          })),
          color: safeColor(d.color, '#fbbf24')
        }))
    : [];

  const movementTimings = {};
  if (phase.movementTimings && typeof phase.movementTimings === 'object') {
    for (const [key, val] of Object.entries(phase.movementTimings)) {
      if (!val || typeof val !== 'object') continue;
      const startRaw = Number(val.startPct);
      const endRaw = Number(val.endPct);
      const startPct = Number.isFinite(startRaw) ? Math.max(0, Math.min(95, Math.round(startRaw))) : 0;
      const endPct = Number.isFinite(endRaw)
        ? Math.max(startPct + 5, Math.min(100, Math.round(endRaw)))
        : 100;
      movementTimings[String(key).slice(0, 48)] = { startPct, endPct };
    }
  }

  return {
    id: typeof phase.id === 'string' && phase.id ? phase.id : `phase-${index + 1}`,
    name: String(phase.name || `Phase ${index + 1}`).slice(0, 80),
    durationMs: Number.isFinite(Number(phase.durationMs))
      ? Math.max(600, Math.min(10000, Math.round(Number(phase.durationMs))))
      : 2200,
    coachingCues: String(phase.coachingCues ?? ''),
    tokens,
    ball: {
      x: clampCoord(ballRaw.x, 50),
      y: clampCoord(ballRaw.y, 25),
      holderTokenId
    },
    drawings,
    movementTimings
  };
}

/**
 * Validate and normalize a Play object.
 * @param {any} play
 * @param {number} index
 * @returns {object|null}
 */
function sanitizePlay(play, index) {
  if (!play || typeof play !== 'object') return null;
  if (!Array.isArray(play.phases) || play.phases.length === 0) return null;

  const phases = play.phases.map((ph, i) => sanitizePhase(ph, i)).filter(Boolean);
  if (phases.length === 0) return null;

  return {
    id: typeof play.id === 'string' && play.id ? play.id : `play-imported-${Date.now()}-${index}`,
    title: String(play.title || `Imported Play ${index + 1}`).slice(0, 120),
    category: String(play.category || '6v6 Offense'),
    situation: String(play.situation || '6v6 Even Strength'),
    numberingLayout:
      play.numberingLayout === '6v5' || play.numberingLayout === '6v6'
        ? play.numberingLayout
        : inferPlayNumberingLayout(play),
    defaultView: play.defaultView === 'full' ? 'full' : 'half',
    defaultOrientation: play.defaultOrientation === 'horizontal' ? 'horizontal' : 'vertical',
    pinnedToQuickDeck: Boolean(play.pinnedToQuickDeck),
    tags: Array.isArray(play.tags) ? play.tags.map((t) => String(t).slice(0, 32)).filter(Boolean) : [],
    summary: String(play.summary ?? ''),
    phases,
    updatedAt: typeof play.updatedAt === 'string' && play.updatedAt ? play.updatedAt : new Date().toISOString()
  };
}

/**
 * Load saved plays from localStorage, falling back cleanly to starter plays.
 * @param {Array<object>} [fallbackPlays=[]]
 * @returns {Array<object>}
 */
export function loadPlays(fallbackPlays = []) {
  const storage = getStorage();
  if (!storage) return cloneValue(fallbackPlays);

  try {
    const raw = storage.getItem(STORAGE_KEYS.PLAYS);
    if (!raw) return cloneValue(fallbackPlays);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return cloneValue(fallbackPlays);
    }
    const sanitized = parsed.map((p, i) => sanitizePlay(p, i)).filter(Boolean);
    return sanitized.length > 0 ? sanitized : cloneValue(fallbackPlays);
  } catch {
    return cloneValue(fallbackPlays);
  }
}

/**
 * Persist plays array to localStorage.
 * @param {Array<object>} plays
 * @returns {boolean}
 */
export function savePlays(plays) {
  if (!Array.isArray(plays)) return false;
  const storage = getStorage();
  if (!storage) return false;

  try {
    storage.setItem(STORAGE_KEYS.PLAYS, JSON.stringify(plays));
    return true;
  } catch {
    return false;
  }
}

/**
 * Load saved team rosters from localStorage, falling back to DEFAULT_ROSTERS.
 * @param {object} fallbackRosters
 * @returns {object}
 */
export function loadRosters(fallbackRosters) {
  const storage = getStorage();
  if (!storage) return cloneValue(fallbackRosters);

  try {
    const raw = storage.getItem(STORAGE_KEYS.ROSTERS);
    if (!raw) return cloneValue(fallbackRosters);
    const parsed = JSON.parse(raw);
    const sanitized = sanitizeRosters(parsed);
    return sanitized || cloneValue(fallbackRosters);
  } catch {
    return cloneValue(fallbackRosters);
  }
}

/**
 * Persist team rosters to localStorage.
 * @param {object} rosters
 * @returns {boolean}
 */
export function saveRosters(rosters) {
  const sanitized = sanitizeRosters(rosters);
  if (!sanitized) return false;
  const storage = getStorage();
  if (!storage) return false;

  try {
    storage.setItem(STORAGE_KEYS.ROSTERS, JSON.stringify(sanitized));
    return true;
  } catch {
    return false;
  }
}

/**
 * Load user coaching UI preferences (such as numberingSystem: 'european' | 'american').
 * @param {object} [fallbackPrefs={ numberingSystem: 'european' }]
 * @returns {object}
 */
export function loadPrefs(fallbackPrefs = { numberingSystem: 'european' }) {
  const storage = getStorage();
  if (!storage) return { ...fallbackPrefs };

  try {
    const raw = storage.getItem(STORAGE_KEYS.PREFS);
    if (!raw) return { ...fallbackPrefs };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...fallbackPrefs };
    return {
      ...fallbackPrefs,
      numberingSystem: parsed.numberingSystem === 'american' ? 'american' : 'european'
    };
  } catch {
    return { ...fallbackPrefs };
  }
}

/**
 * Persist user coaching UI preferences to localStorage.
 * @param {object} prefs
 * @returns {boolean}
 */
export function savePrefs(prefs) {
  if (!prefs || typeof prefs !== 'object') return false;
  const storage = getStorage();
  if (!storage) return false;

  try {
    storage.setItem(
      STORAGE_KEYS.PREFS,
      JSON.stringify({
        numberingSystem: prefs.numberingSystem === 'american' ? 'american' : 'european'
      })
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Serialize playbook plays and rosters into a portable versioned JSON string.
 * @param {Array<object>} plays
 * @param {object} [rosters]
 * @returns {string}
 */
export function exportPlaybookJson(plays, rosters) {
  const payload = {
    app: 'AquaTactics Water Polo Playbook',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    rosters: sanitizeRosters(rosters) || null,
    plays: Array.isArray(plays) ? plays : []
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Parse and validate an imported playbook JSON string.
 * Supports full export bundles (`{ plays, rosters }`), raw play arrays, or a single Play object.
 *
 * @param {string} jsonString
 * @returns {{ ok: boolean, plays?: Array<object>, rosters?: object|null, error?: string, message?: string }}
 */
export function parsePlaybookJson(jsonString) {
  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    const msg = 'Empty JSON input.';
    return { ok: false, error: msg, message: msg };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonString);
  } catch (err) {
    const msg = `Invalid JSON syntax: ${err.message}`;
    return { ok: false, error: msg, message: msg };
  }

  let rawPlays = [];
  let rawRosters = null;

  if (Array.isArray(parsed)) {
    rawPlays = parsed;
  } else if (parsed && typeof parsed === 'object') {
    if (Array.isArray(parsed.plays)) {
      rawPlays = parsed.plays;
      rawRosters = parsed.rosters || null;
    } else if (Array.isArray(parsed.phases)) {
      rawPlays = [parsed];
    }
  }

  const plays = rawPlays.map((p, idx) => sanitizePlay(p, idx)).filter(Boolean);
  if (plays.length === 0) {
    const msg = 'No valid water polo plays with phases were found in the imported file.';
    return { ok: false, error: msg, message: msg };
  }

  const rosters = sanitizeRosters(rawRosters);
  return { ok: true, plays, rosters };
}

/* -------------------------------------------------------------------------- */
/* Standalone Print-Ready SVG Storyboard Generator                            */
/* -------------------------------------------------------------------------- */

/**
 * Compute print SVG viewport and pool->SVG projection helper.
 * Supports half/full and vertical/horizontal orientations cleanly.
 * @param {'half'|'full'} view
 * @param {'vertical'|'horizontal'} orientation
 */
function createPrintProjector(view, orientation) {
  const isFull = view === 'full';
  const isHoriz = orientation === 'horizontal';
  const yMin = -4;
  const yMax = isFull ? 104 : 56;
  const ySpan = yMax - yMin;

  let width;
  let height;
  if (isFull) {
    width = isHoriz ? 460 : 280;
    height = isHoriz ? 280 : 420;
  } else {
    width = 340;
    height = 304;
  }

  const pad = 14;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  const project = (x, y) => {
    const cx = clampCoord(x, 50);
    const cy = Math.max(yMin, Math.min(yMax, Number(y) || 0));
    if (isHoriz) {
      return {
        sx: pad + ((yMax - cy) / ySpan) * innerW,
        sy: pad + (cx / 100) * innerH
      };
    }
    return {
      sx: pad + (cx / 100) * innerW,
      sy: pad + ((cy - yMin) / ySpan) * innerH
    };
  };

  return { width, height, isFull, isHoriz, yMin, yMax, project };
}

/**
 * Adjust bright chalk/gold colors slightly for crisp contrast on printed pool diagrams.
 * @param {string} hex
 * @returns {string}
 */
function getPrintVectorColor(hex) {
  const lower = safeColor(hex).toLowerCase();
  if (lower === '#ffffff' || lower === '#fff') return '#0f172a';
  if (lower === '#fbbf24') return '#d97706';
  if (lower === '#38bdf8') return '#0284c7';
  if (lower === '#34d399') return '#059669';
  if (lower === '#f43f5e') return '#e11d48';
  return lower;
}

/**
 * Build arrowhead polygon points at (x2, y2) pointing along (dx, dy).
 * @param {number} x2
 * @param {number} y2
 * @param {number} ux
 * @param {number} uy
 * @param {number} [len=8]
 * @param {number} [wing=4.2]
 * @returns {string}
 */
function arrowHeadPoints(x2, y2, ux, uy, len = 8, wing = 4.2) {
  const bx = x2 - ux * len;
  const by = y2 - uy * len;
  const px = -uy * wing;
  const py = ux * wing;
  return `${x2.toFixed(1)},${y2.toFixed(1)} ${(bx + px).toFixed(1)},${(by + py).toFixed(1)} ${(bx - px).toFixed(1)},${(by - py).toFixed(1)}`;
}

/**
 * Render one tactical drawing vector to standalone SVG markup.
 * @param {object} drawing
 * @param {Function} project
 * @returns {string}
 */
function renderPrintDrawingSvg(drawing, project) {
  const pts = (drawing.points || []).map((pt) => project(pt.x, pt.y));
  if (pts.length < 2) return '';

  const color = getPrintVectorColor(drawing.color);
  const start = pts[0];
  const end = pts[pts.length - 1];
  const dx = end.sx - start.sx;
  const dy = end.sy - start.sy;
  const dist = Math.hypot(dx, dy);

  if (drawing.type === 'zone') {
    const cx = (start.sx + end.sx) / 2;
    const cy = (start.sy + end.sy) / 2;
    const rx = Math.max(10, Math.abs(dx) / 2);
    const ry = Math.max(8, Math.abs(dy) / 2);
    return `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
  }

  if (drawing.type === 'telestrator') {
    const d = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`)
      .join(' ');
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  if (dist < 1) return '';
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  if (drawing.type === 'screen') {
    const barHalf = 6.5;
    const x1 = end.sx + nx * barHalf;
    const y1 = end.sy + ny * barHalf;
    const x2 = end.sx - nx * barHalf;
    const y2 = end.sy - ny * barHalf;
    return [
      `<line x1="${start.sx.toFixed(1)}" y1="${start.sy.toFixed(1)}" x2="${end.sx.toFixed(1)}" y2="${end.sy.toFixed(1)}" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`,
      `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`
    ].join('');
  }

  if (drawing.type === 'shot') {
    const tipBack = 6;
    const ex = end.sx - ux * tipBack;
    const ey = end.sy - uy * tipBack;
    const off = 2;
    return [
      `<line x1="${(start.sx + nx * off).toFixed(1)}" y1="${(start.sy + ny * off).toFixed(1)}" x2="${(ex + nx * off).toFixed(1)}" y2="${(ey + ny * off).toFixed(1)}" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>`,
      `<line x1="${(start.sx - nx * off).toFixed(1)}" y1="${(start.sy - ny * off).toFixed(1)}" x2="${(ex - nx * off).toFixed(1)}" y2="${(ey - ny * off).toFixed(1)}" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>`,
      `<polygon points="${arrowHeadPoints(end.sx, end.sy, ux, uy, 9, 4.8)}" fill="${color}"/>`
    ].join('');
  }

  if (drawing.type === 'drive') {
    const shaftLen = Math.max(4, dist - 7);
    const waves = Math.max(2, Math.floor(shaftLen / 12));
    const step = shaftLen / waves;
    const amp = 3.2;
    let d = `M ${start.sx.toFixed(1)} ${start.sy.toFixed(1)}`;
    for (let i = 0; i < waves; i++) {
      const tMid = (i + 0.5) * step;
      const tEnd = (i + 1) * step;
      const sign = i % 2 === 0 ? 1 : -1;
      const cx = start.sx + ux * tMid + nx * amp * sign;
      const cy = start.sy + uy * tMid + ny * amp * sign;
      const px = start.sx + ux * tEnd;
      const py = start.sy + uy * tEnd;
      d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)}`;
    }
    return [
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`,
      `<polygon points="${arrowHeadPoints(end.sx, end.sy, ux, uy, 8, 4)}" fill="${color}"/>`
    ].join('');
  }

  // 'swim' (solid) or 'pass' (dashed)
  const dashAttr = drawing.type === 'pass' ? ' stroke-dasharray="5 3.5"' : '';
  const ex = end.sx - ux * 5.5;
  const ey = end.sy - uy * 5.5;
  return [
    `<line x1="${start.sx.toFixed(1)}" y1="${start.sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${color}" stroke-width="2.1" stroke-linecap="round"${dashAttr}/>`,
    `<polygon points="${arrowHeadPoints(end.sx, end.sy, ux, uy, 8, 4)}" fill="${color}"/>`
  ].join('');
}

let printSvgCounter = 0;

/**
 * Render a standalone crisp SVG diagram for a single PlayPhase.
 * @param {object} phase
 * @param {object} play
 * @param {object} rosters
 * @returns {string}
 */
function renderPhasePrintSvg(phase, play, rosters) {
  const gradId = `wpPrintWater-${++printSvgCounter}`;
  const view = play?.defaultView === 'full' ? 'full' : 'half';
  const orientation = play?.defaultOrientation === 'horizontal' ? 'horizontal' : 'vertical';
  const { width, height, isFull, project } = createPrintProjector(view, orientation);

  const tl = project(0, 0);
  const tr = project(100, 0);
  const bl = project(0, isFull ? 100 : 54);
  const br = project(100, isFull ? 100 : 54);

  const poolMinX = Math.min(tl.sx, tr.sx, bl.sx, br.sx);
  const poolMaxX = Math.max(tl.sx, tr.sx, bl.sx, br.sx);
  const poolMinY = Math.min(tl.sy, tr.sy, bl.sy, br.sy);
  const poolMaxY = Math.max(tl.sy, tr.sy, bl.sy, br.sy);

  const lineSegment = (x1, y1, x2, y2, stroke, strokeWidth, dash = '') => {
    const a = project(x1, y1);
    const b = project(x2, y2);
    const dAttr = dash ? ` stroke-dasharray="${dash}"` : '';
    return `<line x1="${a.sx.toFixed(1)}" y1="${a.sy.toFixed(1)}" x2="${b.sx.toFixed(1)}" y2="${b.sy.toFixed(1)}" stroke="${stroke}" stroke-width="${strokeWidth}"${dAttr}/>`;
  };

  // Top goal cage (x=42.5..57.5, y=-3.2..0)
  const gTopA = project(42.5, 0);
  const gTopB = project(57.5, -3.2);
  const topGoalRect = `<rect x="${Math.min(gTopA.sx, gTopB.sx).toFixed(1)}" y="${Math.min(gTopA.sy, gTopB.sy).toFixed(1)}" width="${Math.abs(gTopB.sx - gTopA.sx).toFixed(1)}" height="${Math.abs(gTopB.sy - gTopA.sy).toFixed(1)}" fill="#ffffff" fill-opacity="0.65" stroke="#0f172a" stroke-width="2"/>`;

  // Bottom goal cage if full pool
  let bottomGoalRect = '';
  if (isFull) {
    const gBotA = project(42.5, 100);
    const gBotB = project(57.5, 103.2);
    bottomGoalRect = `<rect x="${Math.min(gBotA.sx, gBotB.sx).toFixed(1)}" y="${Math.min(gBotA.sy, gBotB.sy).toFixed(1)}" width="${Math.abs(gBotB.sx - gBotA.sx).toFixed(1)}" height="${Math.abs(gBotB.sy - gBotA.sy).toFixed(1)}" fill="#ffffff" fill-opacity="0.65" stroke="#0f172a" stroke-width="2"/>`;
  }

  // Exclusion re-entry corner box (x=0..8, y=0..6)
  const exA = project(0, 0);
  const exB = project(8, 6);
  const topExBox = `<rect x="${Math.min(exA.sx, exB.sx).toFixed(1)}" y="${Math.min(exA.sy, exB.sy).toFixed(1)}" width="${Math.abs(exB.sx - exA.sx).toFixed(1)}" height="${Math.abs(exB.sy - exA.sy).toFixed(1)}" fill="#ef4444" fill-opacity="0.14" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3 2"/>`;

  // Halfway circle
  const mid = project(50, 50);
  const penaltyTop = project(50, 16.67);
  const penaltyBot = project(50, 83.33);

  const markings = [
    // Pool water rectangle
    `<rect x="${poolMinX.toFixed(1)}" y="${poolMinY.toFixed(1)}" width="${(poolMaxX - poolMinX).toFixed(1)}" height="${(poolMaxY - poolMinY).toFixed(1)}" rx="4" fill="url(#${gradId})" stroke="#0f172a" stroke-width="2"/>`,
    topExBox,
    // Top 2m, 5m, 6m, Halfway
    lineSegment(0, 6.67, 100, 6.67, '#dc2626', 1.3, '4 3'),
    lineSegment(0, 16.67, 100, 16.67, '#d97706', 1.2, '3 3'),
    lineSegment(0, 20, 100, 20, '#ca8a04', 1.6),
    lineSegment(0, 50, 100, 50, '#ffffff', 1.5),
    `<circle cx="${mid.sx.toFixed(1)}" cy="${mid.sy.toFixed(1)}" r="4.5" fill="none" stroke="#ffffff" stroke-width="1.4"/>`,
    `<circle cx="${penaltyTop.sx.toFixed(1)}" cy="${penaltyTop.sy.toFixed(1)}" r="2.2" fill="#d97706"/>`
  ];

  if (isFull) {
    const exBotA = project(92, 94);
    const exBotB = project(100, 100);
    markings.push(
      `<rect x="${Math.min(exBotA.sx, exBotB.sx).toFixed(1)}" y="${Math.min(exBotA.sy, exBotB.sy).toFixed(1)}" width="${Math.abs(exBotB.sx - exBotA.sx).toFixed(1)}" height="${Math.abs(exBotB.sy - exBotA.sy).toFixed(1)}" fill="#ef4444" fill-opacity="0.14" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3 2"/>`,
      lineSegment(0, 80, 100, 80, '#ca8a04', 1.6),
      lineSegment(0, 83.33, 100, 83.33, '#d97706', 1.2, '3 3'),
      lineSegment(0, 93.33, 100, 93.33, '#dc2626', 1.3, '4 3'),
      `<circle cx="${penaltyBot.sx.toFixed(1)}" cy="${penaltyBot.sy.toFixed(1)}" r="2.2" fill="#d97706"/>`
    );
  }

  markings.push(topGoalRect, bottomGoalRect);

  // Drawings
  const drawingsSvg = (phase.drawings || []).map((d) => renderPrintDrawingSvg(d, project)).join('');

  // Tokens
  const radius = isFull ? 8.5 : 10.5;
  const visibleTokens = (phase.tokens || []).filter((t) => {
    if (isFull) return true;
    // Keep tokens inside or right around the half-pool viewport
    return t.y <= 55.5;
  });

  const tokensSvg = visibleTokens
    .map((t) => {
      const { sx, sy } = project(t.x, t.y);
      const rosterTeam = rosters && Array.isArray(rosters[t.team]) ? rosters[t.team] : null;
      const rosterPlayer = rosterTeam?.find((p) => p.positionNumber === t.positionNumber);
      const cap = rosterPlayer ? rosterPlayer.capNumber : t.capNumber;
      const isLH = rosterPlayer ? rosterPlayer.isLeftHanded : t.isLeftHanded;

      let fill = '#ffffff';
      let stroke = '#0f172a';
      let textColor = '#0f172a';
      if (t.isGoalie) {
        fill = '#dc2626';
        stroke = '#7f1d1d';
        textColor = '#ffffff';
      } else if (t.team === 'blue') {
        fill = '#1d4ed8';
        stroke = '#1e3a8a';
        textColor = '#ffffff';
      }

      const opacity = t.isExcluded ? '0.58' : '1';
      const dash = t.isExcluded ? ' stroke-dasharray="3 2"' : '';
      const label = t.isGoalie ? 'GK' : String(cap);
      const lhBadge = isLH && !t.isGoalie
        ? `<circle cx="${(sx + radius * 0.72).toFixed(1)}" cy="${(sy - radius * 0.72).toFixed(1)}" r="3.8" fill="#f59e0b" stroke="#0f172a" stroke-width="0.8"/><text x="${(sx + radius * 0.72).toFixed(1)}" y="${(sy - radius * 0.72 + 2.2).toFixed(1)}" text-anchor="middle" font-size="5.5" font-weight="800" fill="#0f172a">L</text>`
        : '';

      return `<g opacity="${opacity}">
        <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="1.8"${dash}/>
        <text x="${sx.toFixed(1)}" y="${(sy + 3.4).toFixed(1)}" text-anchor="middle" font-size="${isFull ? 8.5 : 9.5}" font-weight="800" font-family="system-ui, -apple-system, sans-serif" fill="${textColor}">${escapeHtml(label)}</text>
        ${lhBadge}
      </g>`;
    })
    .join('');

  // Ball
  let ballSvg = '';
  if (phase.ball && (isFull || phase.ball.y <= 55.5)) {
    const bp = project(phase.ball.x, phase.ball.y);
    const holderOffset = phase.ball.holderTokenId ? 6.5 : 0;
    const bx = bp.sx + holderOffset;
    const by = bp.sy - holderOffset;
    ballSvg = `<g>
      <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="5.2" fill="#facc15" stroke="#0f172a" stroke-width="1.3"/>
      <path d="M ${(bx - 4).toFixed(1)} ${by.toFixed(1)} Q ${bx.toFixed(1)} ${(by - 3).toFixed(1)} ${(bx + 4).toFixed(1)} ${by.toFixed(1)}" fill="none" stroke="#854d0e" stroke-width="0.9"/>
    </g>`;
  }

  return `<svg viewBox="0 0 ${width} ${height}" width="100%" style="max-width:${width}px;height:auto;display:block;margin:0 auto;" role="img" aria-label="${escapeHtml(phase.name)}">
    <defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#dbeafe"/>
        <stop offset="100%" stop-color="#bae6fd"/>
      </linearGradient>
    </defs>
    ${markings.join('')}
    ${drawingsSvg}
    ${tokensSvg}
    ${ballSvg}
  </svg>`;
}

/**
 * Generate full print-ready HTML document for a Play and TeamRosters.
 * @param {object} play
 * @param {object} rosters
 * @returns {string}
 */
export function buildPrintablePlaySheetHtml(
  play,
  rosters,
  numberingSystem = 'european',
  numberingLayout = null
) {
  const safeRosters = sanitizeRosters(rosters) || {
    whiteName: 'Home (White)',
    blueName: 'Opponent (Blue)',
    white: [],
    blue: []
  };
  const layout =
    numberingLayout === '6v5' || numberingLayout === '6v6'
      ? numberingLayout
      : inferPlayNumberingLayout(play);
  const systemPrefix = numberingSystem === 'american' ? 'US' : 'EU';
  const systemLabel = `${systemPrefix} ${layout === '6v5' ? '6v5 (4-2)' : '6v6'}`;

  const phasesHtml = (play.phases || [])
    .map(
      (phase, idx) => `
      <article class="phase-card">
        <header class="phase-header">
          <span class="phase-num">Phase ${idx + 1}</span>
          <h3>${escapeHtml(phase.name)}</h3>
          <span class="phase-dur">${(Number(phase.durationMs || 2200) / 1000).toFixed(1)}s</span>
        </header>
        <div class="diagram-wrap">
          ${renderPhasePrintSvg(phase, play, safeRosters)}
        </div>
        <div class="cues-box">
          <strong>Coaching Cues:</strong>
          <p>${escapeHtml(phase.coachingCues || 'No coaching notes recorded for this phase.')}</p>
        </div>
      </article>`
    )
    .join('');

  const formatRosterLine = (players) =>
    players
      .map((p) => {
        const role = getPositionRoleShort(p.positionNumber, numberingSystem, layout);
        return `#${escapeHtml(p.capNumber)} ${escapeHtml(p.name)} [${escapeHtml(role)}]${p.isLeftHanded ? ' (LH)' : ''}`;
      })
      .join(' &middot; ');

  const tagsHtml = (play.tags || [])
    .map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`)
    .join('');

  const phaseCols = Math.min(4, Math.max(2, (play.phases || []).length));

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(play.title)} — AquaTactics Play Sheet</title>
  <style>
    @page { size: landscape; margin: 9mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 18px 22px;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #f8fafc;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      margin-bottom: 14px;
      border-radius: 10px;
      background: #0f172a;
      color: #f8fafc;
    }
    .toolbar button {
      border: 0;
      border-radius: 7px;
      padding: 8px 14px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-print { background: #0284c7; color: #ffffff; margin-right: 8px; }
    .btn-close { background: #334155; color: #f8fafc; }
    .sheet-header {
      background: #ffffff;
      border: 1.5px solid #cbd5e1;
      border-radius: 12px;
      padding: 14px 16px;
      margin-bottom: 14px;
    }
    .brand-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 6px;
    }
    .brand {
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #0369a1;
    }
    .badges { display: flex; gap: 6px; flex-wrap: wrap; }
    .badge {
      display: inline-block;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      background: #e0f2fe;
      color: #0c4a6e;
      border: 1px solid #bae6fd;
    }
    h1 { margin: 2px 0 6px; font-size: 20px; line-height: 1.25; }
    .summary { margin: 0 0 8px; font-size: 13px; color: #334155; line-height: 1.45; }
    .tags { display: flex; gap: 6px; flex-wrap: wrap; }
    .tag { font-size: 11px; color: #475569; background: #f1f5f9; padding: 2px 7px; border-radius: 5px; }
    .storyboard {
      display: grid;
      grid-template-columns: repeat(${phaseCols}, minmax(0, 1fr));
      gap: 12px;
      align-items: stretch;
    }
    .phase-card {
      background: #ffffff;
      border: 1.5px solid #cbd5e1;
      border-radius: 12px;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      break-inside: avoid;
    }
    .phase-header {
      display: flex;
      align-items: center;
      gap: 6px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 6px;
    }
    .phase-num {
      background: #0f172a;
      color: #ffffff;
      font-size: 10px;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 5px;
      white-space: nowrap;
    }
    .phase-header h3 {
      margin: 0;
      font-size: 12.5px;
      line-height: 1.25;
      flex: 1;
    }
    .phase-dur { font-size: 11px; color: #64748b; font-weight: 600; }
    .diagram-wrap {
      background: #f8fafc;
      border-radius: 8px;
      padding: 4px;
    }
    .cues-box {
      background: #f1f5f9;
      border-radius: 8px;
      padding: 8px 9px;
      font-size: 11.5px;
      line-height: 1.4;
      color: #1e293b;
      flex: 1;
    }
    .cues-box strong { display: block; margin-bottom: 3px; color: #0f172a; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; }
    .cues-box p { margin: 0; }
    .sheet-footer {
      margin-top: 12px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 9px 12px;
      font-size: 11px;
      color: #334155;
      display: grid;
      gap: 4px;
    }
    .legend { color: #0f172a; font-weight: 600; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .no-print { display: none !important; }
      .storyboard { gap: 9px; }
    }
    @media (max-width: 960px) {
      .storyboard { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <span><strong>AquaTactics Print Preview</strong> — Ready for Laminated Poolside Cards or PDF Export</span>
    <div>
      <button type="button" class="btn-print" onclick="window.print()">Print / Save PDF</button>
      <button type="button" class="btn-close" onclick="window.close()">Close</button>
    </div>
  </div>

  <section class="sheet-header">
    <div class="brand-row">
      <span class="brand">AquaTactics &mdash; Water Polo Tactical Storyboard</span>
      <div class="badges">
        <span class="badge">${escapeHtml(play.category)}</span>
        <span class="badge">${escapeHtml(play.situation)}</span>
        <span class="badge">${play.defaultView === 'full' ? 'Full Pool (30m)' : 'Half Pool (15m)'}</span>
        <span class="badge">${escapeHtml(systemLabel)}</span>
        <span class="badge">${(play.phases || []).length} Phases</span>
      </div>
    </div>
    <h1>${escapeHtml(play.title)}</h1>
    <p class="summary">${escapeHtml(play.summary || 'Tactical progression diagram.')}</p>
    ${tagsHtml ? `<div class="tags">${tagsHtml}</div>` : ''}
  </section>

  <section class="storyboard">
    ${phasesHtml}
  </section>

  <footer class="sheet-footer">
    <div><strong>${escapeHtml(safeRosters.whiteName)} (White Caps):</strong> ${formatRosterLine(safeRosters.white)}</div>
    <div><strong>${escapeHtml(safeRosters.blueName)} (Blue Caps):</strong> ${formatRosterLine(safeRosters.blue)}</div>
    <div class="legend">Symbol Key: Solid &rarr; Swim/Cut &nbsp;|&nbsp; Dashed &#8674; Pass &nbsp;|&nbsp; Wavy &#8767; Ball Drive &nbsp;|&nbsp; T-Bar &perp; Screen &nbsp;|&nbsp; Double &rArr; Shot &nbsp;|&nbsp; Shaded &#9676; Zone &nbsp;|&nbsp; Gold L = Left-Handed Shooter</div>
  </footer>
</body>
</html>`;
}

/**
 * Open a print-ready HTML storyboard window showing all phases of a play side-by-side.
 * Handles blocked popups gracefully without throwing.
 *
 * @param {object} play
 * @param {object} [rosters]
 * @param {'european'|'american'} [numberingSystem='european']
 * @param {'6v6'|'6v5'|null} [numberingLayout=null]
 * @returns {{ ok: boolean, message?: string }}
 */
export function openPrintablePlaySheet(
  play,
  rosters,
  numberingSystem = 'european',
  numberingLayout = null
) {
  if (!play || !Array.isArray(play.phases) || play.phases.length === 0) {
    return { ok: false, message: 'Select a valid play with at least one phase before printing.' };
  }

  if (typeof window === 'undefined' || typeof window.open !== 'function') {
    return { ok: false, message: 'Print view is only available in a browser window.' };
  }

  let printWin;
  try {
    printWin = window.open('', '_blank', 'width=1200,height=840');
  } catch (err) {
    return { ok: false, message: `Unable to open print window: ${err.message}` };
  }

  if (!printWin || printWin.closed || typeof printWin.document === 'undefined') {
    return {
      ok: false,
      message: 'Popup blocked by browser. Allow popups for AquaTactics to print or save the play sheet as PDF.'
    };
  }

  try {
    const html = buildPrintablePlaySheetHtml(play, rosters, numberingSystem, numberingLayout);
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    if (typeof printWin.focus === 'function') {
      printWin.focus();
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, message: `Failed to render printable play sheet: ${err.message}` };
  }
}
