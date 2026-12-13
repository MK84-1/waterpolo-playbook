/**
 * Geometry, Coordinate Mapping, Keyframe Interpolation & Tactical Vector SVG Helpers
 * for AquaTactics Water Polo Playbook.
 *
 * Normalized Pool Coordinates:
 * - x: 0 (Left sideline facing top goal) .. 100 (Right sideline) across 20m width
 * - y: 0 (Top Attacking Goal Line) .. 100 (Bottom Defending Goal Line) across 30m length
 */
import { getPositionRoleShort, mapPositionNumber } from '../types/constants.js';

/**
 * Clamps a numeric value between min and max.
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Returns canonical SVG viewport dimensions for a pool view & orientation.
 * @param {'half'|'full'} [view='half']
 * @param {'horizontal'|'vertical'} [orientation='horizontal']
 * @returns {{ width: number, height: number }}
 */
export function getViewportDimensions(view = 'half', orientation = 'horizontal') {
  if (view === 'half') {
    return { width: 960, height: 640 };
  }
  return orientation === 'horizontal'
    ? { width: 1200, height: 640 }
    : { width: 640, height: 1200 };
}

/**
 * Internal layout bounds for affine pool <-> SVG mapping.
 * Ensures goal cage space (y < 0 and y > 100) and sideline cap radii fit cleanly.
 * @param {'half'|'full'} view
 * @param {'horizontal'|'vertical'} orientation
 */
function getPoolProjectionBounds(view = 'half', orientation = 'horizontal') {
  const { width, height } = getViewportDimensions(view, orientation);
  const yMin = -4;
  const yMax = view === 'half' ? 56 : 104;
  const ySpan = yMax - yMin;

  if (orientation === 'vertical') {
    const padX = view === 'half' ? 48 : 34;
    const padY = 16;
    return {
      width,
      height,
      yMin,
      yMax,
      ySpan,
      left: padX,
      right: width - padX,
      top: padY,
      bottom: height - padY
    };
  }

  // Horizontal: y=0 (attacking goal) at RIGHT edge minus padding,
  // x=0 (left wing) at TOP, x=100 (right wing) at BOTTOM.
  const padX = 20;
  const padY = 34;
  return {
    width,
    height,
    yMin,
    yMax,
    ySpan,
    left: padX,
    right: width - padX,
    top: padY,
    bottom: height - padY
  };
}

/**
 * Converts normalized pool coordinates (0..100) to SVG viewport coordinates.
 * @param {number} x
 * @param {number} y
 * @param {'half'|'full'} [view='half']
 * @param {'horizontal'|'vertical'} [orientation='horizontal']
 * @returns {{ svgX: number, svgY: number }}
 */
export function poolToSvg(x, y, view = 'half', orientation = 'horizontal') {
  const b = getPoolProjectionBounds(view, orientation);
  const nx = Number.isFinite(x) ? x : 50;
  const ny = Number.isFinite(y) ? y : 25;

  if (orientation === 'vertical') {
    const svgX = b.left + (nx / 100) * (b.right - b.left);
    const svgY = b.top + ((ny - b.yMin) / b.ySpan) * (b.bottom - b.top);
    return { svgX, svgY };
  }

  const svgX = b.right - ((ny - b.yMin) / b.ySpan) * (b.right - b.left);
  const svgY = b.top + (nx / 100) * (b.bottom - b.top);
  return { svgX, svgY };
}

/**
 * Exact mathematical inverse of poolToSvg, clamped to normalized 0..100 pool bounds.
 * @param {number} svgX
 * @param {number} svgY
 * @param {'half'|'full'} [view='half']
 * @param {'horizontal'|'vertical'} [orientation='horizontal']
 * @returns {{ x: number, y: number }}
 */
export function svgToPool(svgX, svgY, view = 'half', orientation = 'horizontal') {
  const b = getPoolProjectionBounds(view, orientation);
  const sx = Number.isFinite(svgX) ? svgX : b.width / 2;
  const sy = Number.isFinite(svgY) ? svgY : b.height / 2;

  let rawX;
  let rawY;

  if (orientation === 'vertical') {
    rawX = ((sx - b.left) / (b.right - b.left)) * 100;
    rawY = b.yMin + ((sy - b.top) / (b.bottom - b.top)) * b.ySpan;
  } else {
    rawY = b.yMin + ((b.right - sx) / (b.right - b.left)) * b.ySpan;
    rawX = ((sy - b.top) / (b.bottom - b.top)) * 100;
  }

  return {
    x: clamp(rawX, 0, 100),
    y: clamp(rawY, 0, 100)
  };
}

/**
 * Smooth cubic ease-in-out curve for t in [0, 1].
 * @param {number} t
 * @returns {number}
 */
export function easeInOut(t) {
  const u = clamp(t, 0, 1);
  return u < 0.5
    ? 4 * u * u * u
    : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function getLocalEased(t, timing) {
  const start = clamp((timing?.startPct ?? 0) / 100, 0, 0.95);
  const end = clamp((timing?.endPct ?? 100) / 100, start + 0.05, 1);
  const localT = clamp((t - start) / (end - start), 0, 1);
  return easeInOut(localT);
}

/**
 * Smoothly interpolates tokens and ball state between two PlayPhases,
 * respecting optional per-movement timing windows (`phaseB.movementTimings`).
 * @param {object} phaseA
 * @param {object} phaseB
 * @param {number} t - Progress in [0, 1]
 * @returns {{ tokens: Array<object>, ball: { x: number, y: number, holderTokenId: string|null } }}
 */
export function interpolatePhase(phaseA, phaseB, t) {
  const clampedT = clamp(Number.isFinite(t) ? t : 0, 0, 1);

  const tokensA = Array.isArray(phaseA?.tokens) ? phaseA.tokens : [];
  const tokensB = Array.isArray(phaseB?.tokens) ? phaseB.tokens : [];

  if (!phaseB || clampedT <= 0) {
    const tokens = tokensA.map((tok) => ({ ...tok }));
    const ball = resolveStaticBall(phaseA?.ball, tokens);
    return { tokens, ball };
  }

  if (!phaseA || clampedT >= 1) {
    const tokens = tokensB.map((tok) => ({ ...tok }));
    const ball = resolveStaticBall(phaseB?.ball, tokens);
    return { tokens, ball };
  }

  const timings = phaseB?.movementTimings && typeof phaseB.movementTimings === 'object'
    ? phaseB.movementTimings
    : {};

  const mapA = new Map(tokensA.map((tok) => [tok.id, tok]));
  const mapB = new Map(tokensB.map((tok) => [tok.id, tok]));

  const tokens = [];
  for (const tokB of tokensB) {
    const tokA = mapA.get(tokB.id);
    if (tokA) {
      const tokEased = getLocalEased(clampedT, timings[tokB.id]);
      tokens.push({
        ...(tokEased < 0.5 ? tokA : tokB),
        id: tokB.id,
        team: tokB.team,
        isGoalie: tokB.isGoalie,
        positionNumber: tokB.positionNumber,
        capNumber: tokB.capNumber,
        name: tokB.name,
        isLeftHanded: tokB.isLeftHanded,
        isExcluded: tokEased < 0.5 ? Boolean(tokA.isExcluded) : Boolean(tokB.isExcluded),
        x: tokA.x + (tokB.x - tokA.x) * tokEased,
        y: tokA.y + (tokB.y - tokA.y) * tokEased
      });
    } else {
      tokens.push({ ...tokB });
    }
  }

  for (const tokA of tokensA) {
    if (!mapB.has(tokA.id)) {
      tokens.push({ ...tokA });
    }
  }

  const interpTokenMap = new Map(tokens.map((tok) => [tok.id, tok]));
  const ballA = phaseA?.ball || { x: 50, y: 25, holderTokenId: null };
  const ballB = phaseB?.ball || { x: 50, y: 25, holderTokenId: null };
  const ballTiming = timings.ball || null;
  const ballStart = clamp((ballTiming?.startPct ?? 0) / 100, 0, 0.95);
  const ballEnd = clamp((ballTiming?.endPct ?? 100) / 100, ballStart + 0.05, 1);
  const ballEased = getLocalEased(clampedT, ballTiming);

  const holderA = ballA.holderTokenId || null;
  const holderB = ballB.holderTokenId || null;

  let ball;
  if (holderA && holderB && holderA === holderB) {
    const heldTok = interpTokenMap.get(holderA);
    const tokA = mapA.get(holderA);
    const tokB = mapB.get(holderB);
    if (heldTok && tokA && tokB) {
      const offAx = Number.isFinite(ballA.x) ? ballA.x - tokA.x : 0;
      const offAy = Number.isFinite(ballA.y) ? ballA.y - tokA.y : 0;
      const offBx = Number.isFinite(ballB.x) ? ballB.x - tokB.x : 0;
      const offBy = Number.isFinite(ballB.y) ? ballB.y - tokB.y : 0;
      ball = {
        x: heldTok.x + offAx + (offBx - offAx) * ballEased,
        y: heldTok.y + offAy + (offBy - offAy) * ballEased,
        holderTokenId: holderA
      };
    } else if (heldTok) {
      ball = { x: heldTok.x, y: heldTok.y, holderTokenId: holderA };
    } else {
      ball = {
        x: ballA.x + (ballB.x - ballA.x) * ballEased,
        y: ballA.y + (ballB.y - ballA.y) * ballEased,
        holderTokenId: holderA
      };
    }
  } else {
    const startTokA = holderA ? mapA.get(holderA) : null;
    const endTokB = holderB ? mapB.get(holderB) : null;
    const startTokInterp = holderA ? interpTokenMap.get(holderA) : null;
    const endTokInterp = holderB ? interpTokenMap.get(holderB) : null;

    const offAx = startTokA && Number.isFinite(ballA.x) ? ballA.x - startTokA.x : 0;
    const offAy = startTokA && Number.isFinite(ballA.y) ? ballA.y - startTokA.y : 0;
    const offBx = endTokB && Number.isFinite(ballB.x) ? ballB.x - endTokB.x : 0;
    const offBy = endTokB && Number.isFinite(ballB.y) ? ballB.y - endTokB.y : 0;

    const startX = startTokInterp ? startTokInterp.x + offAx : (Number.isFinite(ballA.x) ? ballA.x : 50);
    const startY = startTokInterp ? startTokInterp.y + offAy : (Number.isFinite(ballA.y) ? ballA.y : 25);
    const endX = endTokInterp ? endTokInterp.x + offBx : (Number.isFinite(ballB.x) ? ballB.x : startX);
    const endY = endTokInterp ? endTokInterp.y + offBy : (Number.isFinite(ballB.y) ? ballB.y : startY);

    const activeHolder =
      clampedT >= ballEnd && holderB
        ? holderB
        : clampedT <= ballStart && holderA
          ? holderA
          : null;

    ball = {
      x: startX + (endX - startX) * ballEased,
      y: startY + (endY - startY) * ballEased,
      holderTokenId: activeHolder
    };
  }

  return { tokens, ball };
}

function resolveStaticBall(ball, tokens) {
  const b = ball || { x: 50, y: 25, holderTokenId: null };
  if (b.holderTokenId) {
    const holder = tokens.find((tok) => tok.id === b.holderTokenId);
    if (holder) {
      return {
        x: Number.isFinite(b.x) ? b.x : holder.x,
        y: Number.isFinite(b.y) ? b.y : holder.y,
        holderTokenId: b.holderTokenId
      };
    }
  }
  return {
    x: Number.isFinite(b.x) ? b.x : 50,
    y: Number.isFinite(b.y) ? b.y : 25,
    holderTokenId: b.holderTokenId || null
  };
}

/**
 * Escapes XML attribute characters cleanly.
 * @param {string} val
 * @returns {string}
 */
function escAttr(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function ptX(p) {
  return p && p.svgX !== undefined ? p.svgX : p?.x;
}

function ptY(p) {
  return p && p.svgY !== undefined ? p.svgY : p?.y;
}

function normalizeSvgPoints(points) {
  if (!Array.isArray(points)) return [];
  const out = [];
  for (const p of points) {
    const x = ptX(p);
    const y = ptY(p);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      out.push({ x, y });
    }
  }
  return out;
}

function fmt(n) {
  return Number(n.toFixed(2));
}

function buildArrowheadPolygon(tipX, tipY, ux, uy, length = 13, halfWidth = 5.5, notch = 2.5) {
  const nx = -uy;
  const ny = ux;
  const baseX = tipX - ux * length;
  const baseY = tipY - uy * length;
  const notchX = tipX - ux * (length - notch);
  const notchY = tipY - uy * (length - notch);
  const leftX = baseX + nx * halfWidth;
  const leftY = baseY + ny * halfWidth;
  const rightX = baseX - nx * halfWidth;
  const rightY = baseY - ny * halfWidth;
  return `${fmt(tipX)},${fmt(tipY)} ${fmt(leftX)},${fmt(leftY)} ${fmt(notchX)},${fmt(notchY)} ${fmt(rightX)},${fmt(rightY)}`;
}

function wrapDrawingGroup(id, type, color, isSelected, innerMarkup, hitPath = '') {
  const idAttr = id ? ` data-drawing-id="${escAttr(id)}"` : '';
  const typeAttr = ` data-drawing-type="${escAttr(type)}"`;
  const selAttr = isSelected ? ' data-selected="true"' : '';
  return `<g class="tactical-drawing"${idAttr}${typeAttr}${selAttr} data-color="${escAttr(color)}">${hitPath}${innerMarkup}</g>`;
}

/**
 * Solid swim / movement arrow with clean arrowhead.
 */
export function buildSwimArrowSvg(points, color = '#38bdf8', id = '', isSelected = false) {
  const pts = normalizeSvgPoints(points);
  if (pts.length < 2) return '';

  const end = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const dx = end.x - prev.x;
  const dy = end.y - prev.y;
  const segLen = Math.hypot(dx, dy);
  if (segLen < 2) return '';

  const ux = dx / segLen;
  const uy = dy / segLen;
  const headLen = Math.min(13, Math.max(8, segLen * 0.45));
  const shaftEndX = end.x - ux * (headLen * 0.72);
  const shaftEndY = end.y - uy * (headLen * 0.72);

  let d = `M ${fmt(pts[0].x)} ${fmt(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    d += ` L ${fmt(pts[i].x)} ${fmt(pts[i].y)}`;
  }
  d += ` L ${fmt(shaftEndX)} ${fmt(shaftEndY)}`;

  const fullD = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${fmt(p.x)} ${fmt(p.y)}`).join(' ');
  const poly = buildArrowheadPolygon(end.x, end.y, ux, uy, headLen, headLen * 0.44, 2.2);
  const safeColor = escAttr(color);

  const halo = isSelected
    ? `<path d="${fullD}" fill="none" stroke="${safeColor}" stroke-width="10" stroke-opacity="0.35" stroke-linecap="round" stroke-linejoin="round"/>`
    : '';
  const hitPath = `<path d="${fullD}" fill="none" stroke="transparent" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>`;
  const inner = `${halo}<path d="${d}" fill="none" stroke="${safeColor}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><polygon points="${poly}" fill="${safeColor}"/>`;
  return wrapDrawingGroup(id, 'swim', color, isSelected, inner, hitPath);
}

/**
 * Dashed ball pass arrow with clean arrowhead.
 */
export function buildPassArrowSvg(points, color = '#fbbf24', id = '', isSelected = false) {
  const pts = normalizeSvgPoints(points);
  if (pts.length < 2) return '';

  const end = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const dx = end.x - prev.x;
  const dy = end.y - prev.y;
  const segLen = Math.hypot(dx, dy);
  if (segLen < 2) return '';

  const ux = dx / segLen;
  const uy = dy / segLen;
  const headLen = Math.min(13, Math.max(8, segLen * 0.45));
  const shaftEndX = end.x - ux * (headLen * 0.72);
  const shaftEndY = end.y - uy * (headLen * 0.72);

  let d = `M ${fmt(pts[0].x)} ${fmt(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    d += ` L ${fmt(pts[i].x)} ${fmt(pts[i].y)}`;
  }
  d += ` L ${fmt(shaftEndX)} ${fmt(shaftEndY)}`;

  const fullD = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${fmt(p.x)} ${fmt(p.y)}`).join(' ');
  const poly = buildArrowheadPolygon(end.x, end.y, ux, uy, headLen, headLen * 0.44, 2.5);
  const safeColor = escAttr(color);

  const halo = isSelected
    ? `<path d="${fullD}" fill="none" stroke="${safeColor}" stroke-width="10" stroke-opacity="0.35" stroke-linecap="round"/>`
    : '';
  const hitPath = `<path d="${fullD}" fill="none" stroke="transparent" stroke-width="18" stroke-linecap="round"/>`;
  const inner = `${halo}<path d="${d}" fill="none" stroke="${safeColor}" stroke-width="3" stroke-dasharray="8 6" stroke-linecap="round" stroke-linejoin="round"/><polygon points="${poly}" fill="${safeColor}"/>`;
  return wrapDrawingGroup(id, 'pass', color, isSelected, inner, hitPath);
}

/**
 * Smooth sinusoidal wavy drive-with-ball arrow + arrowhead.
 */
export function buildDriveWavySvg(points, color = '#38bdf8', id = '', isSelected = false) {
  const pts = normalizeSvgPoints(points);
  if (pts.length < 2) return '';

  const start = pts[0];
  const end = pts[pts.length - 1];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 3) return '';

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const headLen = Math.min(13, Math.max(8, len * 0.4));
  const waveLen = Math.max(0, len - headLen * 0.85);
  const amp = Math.min(5.5, Math.max(2.5, waveLen * 0.12));
  const cycles = Math.max(1, Math.round(waveLen / 22));
  const steps = Math.max(16, Math.ceil(waveLen / 3));

  let d = `M ${fmt(start.x)} ${fmt(start.y)}`;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const dist = u * waveLen;
    const wave = Math.sin(u * cycles * Math.PI * 2) * amp;
    const px = start.x + ux * dist + nx * wave;
    const py = start.y + uy * dist + ny * wave;
    d += ` L ${fmt(px)} ${fmt(py)}`;
  }

  const poly = buildArrowheadPolygon(end.x, end.y, ux, uy, headLen, headLen * 0.45, 2.2);
  const safeColor = escAttr(color);
  const straightD = `M ${fmt(start.x)} ${fmt(start.y)} L ${fmt(end.x)} ${fmt(end.y)}`;

  const halo = isSelected
    ? `<path d="${d}" fill="none" stroke="${safeColor}" stroke-width="10" stroke-opacity="0.35" stroke-linecap="round"/>`
    : '';
  const hitPath = `<path d="${straightD}" fill="none" stroke="transparent" stroke-width="20" stroke-linecap="round"/>`;
  const inner = `${halo}<path d="${d}" fill="none" stroke="${safeColor}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><polygon points="${poly}" fill="${safeColor}"/>`;
  return wrapDrawingGroup(id, 'drive', color, isSelected, inner, hitPath);
}

/**
 * Pick / screen tactical line ending in a perpendicular T-bar.
 */
export function buildScreenTBarSvg(points, color = '#fb923c', id = '', isSelected = false) {
  const pts = normalizeSvgPoints(points);
  if (pts.length < 2) return '';

  const start = pts[0];
  const end = pts[pts.length - 1];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 2) return '';

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const barHalf = Math.min(14, Math.max(9, len * 0.35));

  const barX1 = end.x + nx * barHalf;
  const barY1 = end.y + ny * barHalf;
  const barX2 = end.x - nx * barHalf;
  const barY2 = end.y - ny * barHalf;

  const shaftD = `M ${fmt(start.x)} ${fmt(start.y)} L ${fmt(end.x)} ${fmt(end.y)}`;
  const barD = `M ${fmt(barX1)} ${fmt(barY1)} L ${fmt(barX2)} ${fmt(barY2)}`;
  const safeColor = escAttr(color);

  const halo = isSelected
    ? `<path d="${shaftD} ${barD}" fill="none" stroke="${safeColor}" stroke-width="11" stroke-opacity="0.32" stroke-linecap="round"/>`
    : '';
  const hitPath = `<path d="${shaftD} ${barD}" fill="none" stroke="transparent" stroke-width="18" stroke-linecap="round"/>`;
  const inner = `${halo}<path d="${shaftD}" fill="none" stroke="${safeColor}" stroke-width="3.2" stroke-linecap="round"/><path d="${barD}" fill="none" stroke="${safeColor}" stroke-width="5" stroke-linecap="round"/>`;
  return wrapDrawingGroup(id, 'screen', color, isSelected, inner, hitPath);
}

/**
 * Parallel double-shaft shot arrow + sharp arrowhead.
 */
export function buildShotDoubleArrowSvg(points, color = '#f43f5e', id = '', isSelected = false) {
  const pts = normalizeSvgPoints(points);
  if (pts.length < 2) return '';

  const start = pts[0];
  const end = pts[pts.length - 1];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 3) return '';

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const headLen = Math.min(16, Math.max(10, len * 0.45));
  const shaftLen = Math.max(1, len - headLen * 0.65);
  const offset = 3.1;

  const s1x = start.x + nx * offset;
  const s1y = start.y + ny * offset;
  const e1x = start.x + ux * shaftLen + nx * offset;
  const e1y = start.y + uy * shaftLen + ny * offset;

  const s2x = start.x - nx * offset;
  const s2y = start.y - ny * offset;
  const e2x = start.x + ux * shaftLen - nx * offset;
  const e2y = start.y + uy * shaftLen - ny * offset;

  const d1 = `M ${fmt(s1x)} ${fmt(s1y)} L ${fmt(e1x)} ${fmt(e1y)}`;
  const d2 = `M ${fmt(s2x)} ${fmt(s2y)} L ${fmt(e2x)} ${fmt(e2y)}`;
  const centerD = `M ${fmt(start.x)} ${fmt(start.y)} L ${fmt(end.x)} ${fmt(end.y)}`;
  const poly = buildArrowheadPolygon(end.x, end.y, ux, uy, headLen, headLen * 0.5, 3);
  const safeColor = escAttr(color);

  const halo = isSelected
    ? `<path d="${centerD}" fill="none" stroke="${safeColor}" stroke-width="14" stroke-opacity="0.32" stroke-linecap="round"/>`
    : '';
  const hitPath = `<path d="${centerD}" fill="none" stroke="transparent" stroke-width="20" stroke-linecap="round"/>`;
  const inner = `${halo}<path d="${d1}" fill="none" stroke="${safeColor}" stroke-width="2.5" stroke-linecap="round"/><path d="${d2}" fill="none" stroke="${safeColor}" stroke-width="2.5" stroke-linecap="round"/><polygon points="${poly}" fill="${safeColor}"/>`;
  return wrapDrawingGroup(id, 'shot', color, isSelected, inner, hitPath);
}

/**
 * Semi-transparent shaded ellipse zone coverage between start & end points with dashed border.
 */
export function buildZoneRegionSvg(points, color = '#34d399', id = '', isSelected = false) {
  const pts = normalizeSvgPoints(points);
  if (pts.length < 2) return '';

  const p1 = pts[0];
  const p2 = pts[pts.length - 1];
  const cx = (p1.x + p2.x) / 2;
  const cy = (p1.y + p2.y) / 2;
  const rx = Math.max(14, Math.abs(p2.x - p1.x) / 2);
  const ry = Math.max(14, Math.abs(p2.y - p1.y) / 2);
  const safeColor = escAttr(color);

  const halo = isSelected
    ? `<ellipse cx="${fmt(cx)}" cy="${fmt(cy)}" rx="${fmt(rx + 4)}" ry="${fmt(ry + 4)}" fill="none" stroke="${safeColor}" stroke-width="3" stroke-opacity="0.45"/>`
    : '';
  const inner = `${halo}<ellipse cx="${fmt(cx)}" cy="${fmt(cy)}" rx="${fmt(rx)}" ry="${fmt(ry)}" fill="${safeColor}" fill-opacity="${isSelected ? '0.28' : '0.20'}" stroke="${safeColor}" stroke-width="2.4" stroke-dasharray="7 5"/>`;
  return wrapDrawingGroup(id, 'zone', color, isSelected, inner);
}

/**
 * Smooth quadratic Bezier freehand telestrator stroke path.
 */
export function buildTelestratorStrokeSvg(points, color = '#fb923c', id = '', isSelected = false) {
  const pts = normalizeSvgPoints(points);
  if (pts.length === 0) return '';

  const safeColor = escAttr(color);
  if (pts.length === 1) {
    const c = pts[0];
    const dot = `<circle cx="${fmt(c.x)}" cy="${fmt(c.y)}" r="2.6" fill="${safeColor}"/>`;
    const hit = `<circle cx="${fmt(c.x)}" cy="${fmt(c.y)}" r="12" fill="transparent"/>`;
    return wrapDrawingGroup(id, 'telestrator', color, isSelected, dot, hit);
  }

  let d = `M ${fmt(pts[0].x)} ${fmt(pts[0].y)}`;
  if (pts.length === 2) {
    d += ` L ${fmt(pts[1].x)} ${fmt(pts[1].y)}`;
  } else {
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      d += ` Q ${fmt(pts[i].x)} ${fmt(pts[i].y)} ${fmt(mx)} ${fmt(my)}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${fmt(last.x)} ${fmt(last.y)}`;
  }

  const halo = isSelected
    ? `<path d="${d}" fill="none" stroke="${safeColor}" stroke-width="11" stroke-opacity="0.35" stroke-linecap="round" stroke-linejoin="round"/>`
    : '';
  const hitPath = `<path d="${d}" fill="none" stroke="transparent" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>`;
  const inner = `${halo}<path d="${d}" fill="none" stroke="${safeColor}" stroke-width="8" stroke-opacity="0.22" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${safeColor}" stroke-width="3.8" stroke-opacity="0.96" stroke-linecap="round" stroke-linejoin="round"/>`;
  return wrapDrawingGroup(id, 'telestrator', color, isSelected, inner, hitPath);
}

/**
 * Dispatches any TacticalDrawing type to its SVG builder.
 */
export function buildDrawingSvg(type, points, color, id = '', isSelected = false) {
  switch (type) {
    case 'swim':
      return buildSwimArrowSvg(points, color, id, isSelected);
    case 'pass':
      return buildPassArrowSvg(points, color, id, isSelected);
    case 'drive':
      return buildDriveWavySvg(points, color, id, isSelected);
    case 'screen':
      return buildScreenTBarSvg(points, color, id, isSelected);
    case 'shot':
      return buildShotDoubleArrowSvg(points, color, id, isSelected);
    case 'zone':
      return buildZoneRegionSvg(points, color, id, isSelected);
    case 'telestrator':
      return buildTelestratorStrokeSvg(points, color, id, isSelected);
    default:
      return '';
  }
}

/**
 * Resolves a token's matching entry in team rosters, if present.
 * @param {object} token
 * @param {object} [rosters]
 * @returns {object|null}
 */
export function resolveRosterEntry(token, rosters) {
  if (!token || !rosters) return null;
  const list = token.team === 'blue' ? rosters.blue : rosters.white;
  if (!Array.isArray(list)) return null;

  if (token.isGoalie) {
    return (
      list.find((p) => Boolean(p.isGoalie)) ||
      list.find((p) => p.positionNumber === token.positionNumber) ||
      null
    );
  }
  return (
    list.find((p) => !p.isGoalie && p.positionNumber === token.positionNumber) ||
    list.find((p) => p.positionNumber === token.positionNumber) ||
    null
  );
}

/**
 * Formats player cap primary, subscript & secondary labels for the requested labelMode, numberingSystem & layout.
 * @param {object} token
 * @param {'positional'|'cap_roster'|'ox'} [labelMode='positional']
 * @param {object} [rosters]
 * @param {'european'|'american'} [numberingSystem='european']
 * @param {'6v6'|'6v5'} [numberingLayout='6v6']
 * @returns {{ primary: string, subscript: string, secondary: string }}
 */
export function formatTokenLabel(
  token,
  labelMode = 'positional',
  rosters = null,
  numberingSystem = 'european',
  numberingLayout = '6v6'
) {
  if (!token) return { primary: '', subscript: '', secondary: '' };

  const displayPos = mapPositionNumber(token.positionNumber, numberingSystem, numberingLayout);

  if (labelMode === 'cap_roster') {
    const entry = resolveRosterEntry(token, rosters);
    const capNumber = entry?.capNumber ?? token.capNumber ?? (token.isGoalie ? 1 : displayPos);
    const playerName = entry?.name ?? token.name ?? '';
    return {
      primary: String(capNumber ?? ''),
      subscript: '',
      secondary: String(playerName || '')
    };
  }

  if (labelMode === 'ox') {
    const prefix = token.team === 'white' ? 'O' : 'X';
    return {
      primary: prefix,
      subscript: token.isGoalie ? 'G' : String(displayPos ?? ''),
      secondary: ''
    };
  }

  // Default: 'positional'
  return {
    primary: token.isGoalie ? 'GK' : String(displayPos ?? ''),
    subscript: '',
    secondary: ''
  };
}

function describeMovementToken(tok, rosters, labelMode, numberingSystem, numberingLayout = '6v6') {
  const lbl = formatTokenLabel(tok, labelMode, rosters, numberingSystem, numberingLayout);
  const roleShort = getPositionRoleShort(tok.positionNumber, numberingSystem, numberingLayout);
  const teamTag = tok.team === 'white' ? 'White' : 'Blue';
  if (labelMode === 'cap_roster') {
    return `${teamTag} #${lbl.primary}${lbl.secondary ? ' ' + lbl.secondary : ''}`;
  }
  if (labelMode === 'ox') {
    return `${lbl.primary}${lbl.subscript} (${roleShort})`;
  }
  return `${teamTag} ${roleShort}`;
}

/**
 * Extracts individual token movements, ball movement, and drawings for a step (`fromPhase -> toPhase`).
 * @param {object|null} fromPhase
 * @param {object|null} toPhase
 * @param {object|null} [rosters]
 * @param {'positional'|'cap_roster'|'ox'} [labelMode='positional']
 * @param {'european'|'american'} [numberingSystem='european']
 * @param {'6v6'|'6v5'} [numberingLayout='6v6']
 * @returns {{ tokenMovements: Array<object>, ballMovement: object|null, drawings: Array<object> }}
 */
export function extractStepMovements(
  fromPhase,
  toPhase,
  rosters = null,
  labelMode = 'positional',
  numberingSystem = 'european',
  numberingLayout = '6v6'
) {
  const drawings = Array.isArray(toPhase?.drawings) ? toPhase.drawings : [];
  if (!fromPhase || !toPhase || fromPhase === toPhase) {
    return { tokenMovements: [], ballMovement: null, drawings };
  }

  const timings = toPhase.movementTimings && typeof toPhase.movementTimings === 'object'
    ? toPhase.movementTimings
    : {};

  const mapA = new Map((fromPhase.tokens || []).map((t) => [t.id, t]));
  const tokenMovements = [];

  for (const tokB of toPhase.tokens || []) {
    const tokA = mapA.get(tokB.id);
    if (!tokA) continue;
    const dist = Math.hypot(tokB.x - tokA.x, tokB.y - tokA.y);
    const exclChanged = Boolean(tokA.isExcluded) !== Boolean(tokB.isExcluded);
    if (dist < 1.2 && !exclChanged) continue;

    const timing = timings[tokB.id] || { startPct: 0, endPct: 100 };
    const startPct = clamp(Number(timing.startPct ?? 0), 0, 95);
    const endPct = clamp(Number(timing.endPct ?? 100), startPct + 5, 100);

    let actionLabel = 'Swim / Reposition';
    if (exclChanged && tokB.isExcluded) actionLabel = 'Excluded -> Box';
    else if (exclChanged && !tokB.isExcluded) actionLabel = 'Re-enter Pool';
    else if (toPhase.ball?.holderTokenId === tokB.id && fromPhase.ball?.holderTokenId === tokB.id) {
      actionLabel = 'Swim with Ball';
    }

    const lbl = formatTokenLabel(tokB, labelMode, rosters, numberingSystem, numberingLayout);
    tokenMovements.push({
      key: tokB.id,
      kind: 'token',
      tokenId: tokB.id,
      team: tokB.team,
      isGoalie: Boolean(tokB.isGoalie),
      primaryLabel: lbl.primary,
      subscriptLabel: lbl.subscript,
      secondaryLabel: lbl.secondary,
      label: describeMovementToken(tokB, rosters, labelMode, numberingSystem, numberingLayout),
      roleShort: getPositionRoleShort(tokB.positionNumber, numberingSystem, numberingLayout),
      from: { x: tokA.x, y: tokA.y, isExcluded: Boolean(tokA.isExcluded) },
      to: { x: tokB.x, y: tokB.y, isExcluded: Boolean(tokB.isExcluded) },
      distance: Math.round(dist * 10) / 10,
      startPct,
      endPct,
      actionLabel
    });
  }

  let ballMovement = null;
  const ballA = fromPhase.ball || { x: 50, y: 25, holderTokenId: null };
  const ballB = toPhase.ball || { x: 50, y: 25, holderTokenId: null };
  const ballDist = Math.hypot((ballB.x ?? 50) - (ballA.x ?? 50), (ballB.y ?? 25) - (ballA.y ?? 25));
  const holderChanged = (ballA.holderTokenId || null) !== (ballB.holderTokenId || null);

  if (holderChanged || (ballDist >= 1.2 && !ballB.holderTokenId)) {
    const bTiming = timings.ball || { startPct: 0, endPct: 100 };
    const startPct = clamp(Number(bTiming.startPct ?? 0), 0, 95);
    const endPct = clamp(Number(bTiming.endPct ?? 100), startPct + 5, 100);
    const tokFrom = ballA.holderTokenId ? mapA.get(ballA.holderTokenId) : null;
    const tokTo = ballB.holderTokenId
      ? (toPhase.tokens || []).find((t) => t.id === ballB.holderTokenId)
      : null;

    const fromName = tokFrom
      ? describeMovementToken(tokFrom, rosters, labelMode, numberingSystem, numberingLayout)
      : 'Pool';
    const toName = tokTo
      ? describeMovementToken(tokTo, rosters, labelMode, numberingSystem, numberingLayout)
      : (ballB.y <= 3.5 && ballB.x >= 40 && ballB.x <= 60 ? 'Goal Shot' : 'Open Water');

    ballMovement = {
      key: 'ball',
      kind: 'ball',
      label: `Ball: ${fromName} → ${toName}`,
      fromHolderId: ballA.holderTokenId || null,
      toHolderId: ballB.holderTokenId || null,
      from: { x: ballA.x, y: ballA.y },
      to: { x: ballB.x, y: ballB.y },
      distance: Math.round(ballDist * 10) / 10,
      startPct,
      endPct
    };
  }

  return { tokenMovements, ballMovement, drawings };
}
