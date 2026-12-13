/**
 * Geometry, Coordinate Mapping, Keyframe Interpolation & Tactical Vector SVG Helpers
 * for AquaTactics Water Polo Playbook.
 *
 * Normalized Pool Coordinates:
 * - x: 0 (Left sideline facing top goal) .. 100 (Right sideline) across 20m width
 * - y: 0 (Top Attacking Goal Line) .. 100 (Bottom Defending Goal Line) across 30m length
 */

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

/**
 * Smoothly interpolates tokens and ball state between two PlayPhases.
 * @param {object} phaseA
 * @param {object} phaseB
 * @param {number} t - Progress in [0, 1]
 * @returns {{ tokens: Array<object>, ball: { x: number, y: number, holderTokenId: string|null } }}
 */
export function interpolatePhase(phaseA, phaseB, t) {
  const clampedT = clamp(Number.isFinite(t) ? t : 0, 0, 1);
  const eased = easeInOut(clampedT);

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

  const mapA = new Map(tokensA.map((tok) => [tok.id, tok]));
  const mapB = new Map(tokensB.map((tok) => [tok.id, tok]));

  const tokens = [];
  for (const tokB of tokensB) {
    const tokA = mapA.get(tokB.id);
    if (tokA) {
      tokens.push({
        ...(eased < 0.5 ? tokA : tokB),
        id: tokB.id,
        team: tokB.team,
        isGoalie: tokB.isGoalie,
        positionNumber: tokB.positionNumber,
        capNumber: tokB.capNumber,
        name: tokB.name,
        isLeftHanded: tokB.isLeftHanded,
        isExcluded: eased < 0.5 ? Boolean(tokA.isExcluded) : Boolean(tokB.isExcluded),
        x: tokA.x + (tokB.x - tokA.x) * eased,
        y: tokA.y + (tokB.y - tokA.y) * eased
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
        x: heldTok.x + offAx + (offBx - offAx) * eased,
        y: heldTok.y + offAy + (offBy - offAy) * eased,
        holderTokenId: holderA
      };
    } else if (heldTok) {
      ball = { x: heldTok.x, y: heldTok.y, holderTokenId: holderA };
    } else {
      ball = {
        x: ballA.x + (ballB.x - ballA.x) * eased,
        y: ballA.y + (ballB.y - ballA.y) * eased,
        holderTokenId: holderA
      };
    }
  } else {
    const startTok = holderA ? mapA.get(holderA) : null;
    const endTok = holderB ? mapB.get(holderB) : null;

    const startX = Number.isFinite(ballA.x) ? ballA.x : (startTok ? startTok.x : 50);
    const startY = Number.isFinite(ballA.y) ? ballA.y : (startTok ? startTok.y : 25);
    const endX = Number.isFinite(ballB.x) ? ballB.x : (endTok ? endTok.x : startX);
    const endY = Number.isFinite(ballB.y) ? ballB.y : (endTok ? endTok.y : startY);

    ball = {
      x: startX + (endX - startX) * eased,
      y: startY + (endY - startY) * eased,
      holderTokenId: null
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
 * Formats player cap primary & secondary labels for the requested labelMode.
 * @param {object} token
 * @param {'positional'|'cap_roster'|'ox'} [labelMode='positional']
 * @param {object} [rosters]
 * @returns {{ primary: string, secondary: string }}
 */
export function formatTokenLabel(token, labelMode = 'positional', rosters = null) {
  if (!token) return { primary: '', secondary: '' };

  if (labelMode === 'cap_roster') {
    const entry = resolveRosterEntry(token, rosters);
    const capNumber = entry?.capNumber ?? token.capNumber ?? (token.isGoalie ? 1 : token.positionNumber);
    const playerName = entry?.name ?? token.name ?? '';
    return {
      primary: String(capNumber ?? ''),
      secondary: String(playerName || '')
    };
  }

  if (labelMode === 'ox') {
    if (token.isGoalie) {
      return {
        primary: token.team === 'white' ? 'OG' : 'XG',
        secondary: ''
      };
    }
    const prefix = token.team === 'white' ? 'O' : 'X';
    return {
      primary: `${prefix}${token.positionNumber ?? ''}`,
      secondary: ''
    };
  }

  // Default: 'positional'
  return {
    primary: token.isGoalie ? 'GK' : String(token.positionNumber ?? ''),
    secondary: ''
  };
}
