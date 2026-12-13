/**
 * Shared Constants, Contract Definitions & Crisp SVG Icons for AquaTactics Water Polo Playbook.
 *
 * Normalized Pool Coordinate System (0..100):
 * - x: 0 (Left sideline) to 100 (Right sideline) across the 20m width of the pool
 *      when facing the Top/Attacking goal.
 * - y: 0 (Top Attacking Goal Line) to 100 (Bottom Defending Goal Line) along the 30m length.
 *   Key World Aquatics distance landmarks in normalized Y (% of 30m pool):
 *     - Top Goal Line:     y = 0
 *     - Top 2m Line:       y = 6.67
 *     - Top 5m Penalty:    y = 16.67
 *     - Top 6m Free Throw: y = 20.0
 *     - Halfway (15m):     y = 50.0
 *     - Bottom 6m Line:    y = 80.0
 *     - Bottom 5m Line:    y = 83.33
 *     - Bottom 2m Line:    y = 93.33
 *     - Bottom Goal Line:  y = 100.0
 */

export const POOL_VIEWS = /** @type {const} */ (['half', 'full']);
export const POOL_ORIENTATIONS = /** @type {const} */ (['horizontal', 'vertical']);
export const TOKEN_LABEL_MODES = /** @type {const} */ (['positional', 'cap_roster', 'ox']);
export const NUMBERING_SYSTEMS = /** @type {const} */ (['european', 'american']);
export const NUMBERING_LAYOUTS = /** @type {const} */ (['6v6', '6v5']);
export const APP_MODES = /** @type {const} */ (['poolside', 'classroom']);
export const THEME_MODES = /** @type {const} */ (['dark', 'daylight']);

export const DRAWING_TOOLS = /** @type {const} */ ([
  'select',
  'swim',
  'pass',
  'drive',
  'screen',
  'shot',
  'zone',
  'telestrator',
  'laser',
  'eraser'
]);

export const PLAY_CATEGORIES = /** @type {const} */ ([
  'All',
  '6v6 Offense',
  '6v5 Man-Up',
  '5v6 Man-Down',
  'Press & Zone',
  'Counter-Attack',
  'Drills'
]);

export const DRAWING_COLORS = [
  { hex: '#fbbf24', label: 'Gold (Ball / Pass)' },
  { hex: '#38bdf8', label: 'Cyan (Swim / Cut)' },
  { hex: '#f43f5e', label: 'Crimson (Shot / Danger)' },
  { hex: '#34d399', label: 'Emerald (Zone / Safe)' },
  { hex: '#ffffff', label: 'White (Chalk)' },
  { hex: '#fb923c', label: 'Orange (Telestrator)' }
];

export const TOOL_META = [
  { id: 'select', label: 'Move', hint: 'Drag caps & ball (V)', icon: 'select' },
  { id: 'swim', label: 'Swim', hint: 'Solid movement arrow', icon: 'swim' },
  { id: 'pass', label: 'Pass', hint: 'Dashed ball pass arrow', icon: 'pass' },
  { id: 'drive', label: 'Drive', hint: 'Wavy swim-with-ball arrow', icon: 'drive' },
  { id: 'screen', label: 'Screen', hint: 'Pick / block T-bar', icon: 'screen' },
  { id: 'shot', label: 'Shot', hint: 'Double-line shot arrow', icon: 'shot' },
  { id: 'zone', label: 'Zone', hint: 'Shade tactical coverage', icon: 'zone' },
  { id: 'telestrator', label: 'Marker', hint: 'Live freehand telestrator', icon: 'telestrator' },
  { id: 'laser', label: 'Laser', hint: 'Presenter laser pointer', icon: 'laser' },
  { id: 'eraser', label: 'Erase', hint: 'Click any vector to remove', icon: 'eraser' }
];

export const WORLD_AQUATICS_Y = {
  GOAL_TOP: 0,
  TWO_M_TOP: 6.67,
  FIVE_M_TOP: 16.67,
  SIX_M_TOP: 20,
  HALFWAY: 50,
  SIX_M_BOTTOM: 80,
  FIVE_M_BOTTOM: 83.33,
  TWO_M_BOTTOM: 93.33,
  GOAL_BOTTOM: 100
};

export const POSITIONAL_GUIDE_COORDS = [
  { pos: 1, name: '1 Wing (LW)', x: 11, y: 8.5 },
  { pos: 2, name: '2 Flat (LD)', x: 26, y: 24 },
  { pos: 3, name: '3 Point (CB)', x: 50, y: 28 },
  { pos: 4, name: '4 Flat (RD)', x: 74, y: 24 },
  { pos: 5, name: '5 Wing (RW)', x: 89, y: 8.5 },
  { pos: 6, name: '6 Center (2M)', x: 50, y: 9 }
];

export const EUROPEAN_GUIDE_COORDS = [
  { pos: 1, name: '1 Wing (RW)', x: 89, y: 8.5 },
  { pos: 2, name: '2 Flat (RF)', x: 74, y: 24 },
  { pos: 3, name: '3 Point (CB)', x: 50, y: 28 },
  { pos: 4, name: '4 Flat (LF)', x: 26, y: 24 },
  { pos: 5, name: '5 Wing (LW)', x: 11, y: 8.5 },
  { pos: 6, name: '6 Center (2M)', x: 50, y: 9 }
];

export const EUROPEAN_6V5_GUIDE_COORDS = [
  { pos: 1, name: '1 Wing (RW)', x: 88, y: 8.2 },
  { pos: 2, name: '2 Post (RP)', x: 62, y: 8.5 },
  { pos: 3, name: '3 Post (LP)', x: 38, y: 8.5 },
  { pos: 4, name: '4 Wing (LW)', x: 12, y: 8.2 },
  { pos: 5, name: '5 Out (OL)', x: 31, y: 22.5 },
  { pos: 6, name: '6 Out (OR)', x: 69, y: 22.5 }
];

export const AMERICAN_6V5_GUIDE_COORDS = [
  { pos: 1, name: '1 Wing (LW)', x: 12, y: 8.2 },
  { pos: 2, name: '2 Post (LP)', x: 38, y: 8.5 },
  { pos: 3, name: '3 Post (RP)', x: 62, y: 8.5 },
  { pos: 4, name: '4 Wing (RW)', x: 88, y: 8.2 },
  { pos: 5, name: '5 Out (OR)', x: 69, y: 22.5 },
  { pos: 6, name: '6 Out (OL)', x: 31, y: 22.5 }
];

const EU_PERIMETER_MAP = { 1: 5, 2: 4, 3: 3, 4: 2, 5: 1, 6: 6, 0: 0 };
const EU_6V5_MAP = { 1: 4, 2: 5, 3: 3, 4: 6, 5: 1, 6: 2, 0: 0 };
const US_6V5_MAP = { 1: 1, 2: 6, 3: 2, 4: 5, 5: 4, 6: 3, 0: 0 };

/**
 * Maps canonical positionNumber (0=GK, 1=LW, 2=LF/OL, 3=Point/LP, 4=RF/OR, 5=RW, 6=Center/RP)
 * to the display position for the active numbering system (European/American) and layout (6v6/6v5).
 * @param {number} canonicalPos
 * @param {'european'|'american'} [numberingSystem='european']
 * @param {'6v6'|'6v5'} [numberingLayout='6v6']
 * @returns {number}
 */
export function mapPositionNumber(
  canonicalPos,
  numberingSystem = 'european',
  numberingLayout = '6v6'
) {
  const n = Number(canonicalPos);
  if (!Number.isFinite(n)) return 0;
  if (numberingLayout === '6v5') {
    const table = numberingSystem === 'american' ? US_6V5_MAP : EU_6V5_MAP;
    return table[n] ?? n;
  }
  if (numberingSystem === 'american') return n;
  return EU_PERIMETER_MAP[n] ?? n;
}

/**
 * Returns 1-6 positional watermark guide coordinates for the active numbering system and layout.
 * @param {'european'|'american'} [numberingSystem='european']
 * @param {'6v6'|'6v5'} [numberingLayout='6v6']
 */
export function getPositionalGuides(numberingSystem = 'european', numberingLayout = '6v6') {
  if (numberingLayout === '6v5') {
    return numberingSystem === 'american' ? AMERICAN_6V5_GUIDE_COORDS : EUROPEAN_6V5_GUIDE_COORDS;
  }
  return numberingSystem === 'american' ? POSITIONAL_GUIDE_COORDS : EUROPEAN_GUIDE_COORDS;
}

/**
 * Returns concise role descriptor for a canonical position under the active numbering system and layout.
 * @param {number} canonicalPos
 * @param {'european'|'american'} [numberingSystem='european']
 * @param {'6v6'|'6v5'} [numberingLayout='6v6']
 * @returns {string}
 */
export function getPositionRoleShort(
  canonicalPos,
  numberingSystem = 'european',
  numberingLayout = '6v6'
) {
  const pos = mapPositionNumber(canonicalPos, numberingSystem, numberingLayout);
  if (pos === 0) return 'GK';
  if (numberingLayout === '6v5') {
    if (numberingSystem === 'american') {
      return { 1: '1 LW', 2: '2 LP', 3: '3 RP', 4: '4 RW', 5: '5 OR', 6: '6 OL' }[pos] || `P${pos}`;
    }
    return { 1: '1 RW', 2: '2 RP', 3: '3 LP', 4: '4 LW', 5: '5 OL', 6: '6 OR' }[pos] || `P${pos}`;
  }
  if (numberingSystem === 'american') {
    return { 1: '1 LW', 2: '2 LF', 3: '3 Pt', 4: '4 RF', 5: '5 RW', 6: '6 2M' }[pos] || `P${pos}`;
  }
  return { 1: '1 RW', 2: '2 RF', 3: '3 Pt', 4: '4 LF', 5: '5 LW', 6: '6 2M' }[pos] || `P${pos}`;
}

/**
 * Resolves whether a play uses the dedicated 6v5 (4-2 man-up) positional numbering or standard 6v6 numbering.
 * @param {object|null|undefined} play
 * @returns {'6v6'|'6v5'}
 */
export function inferPlayNumberingLayout(play) {
  if (play?.numberingLayout === '6v5' || play?.numberingLayout === '6v6') {
    return play.numberingLayout;
  }
  if (play?.id === 'play-6v5-4-2-backdoor' || play?.id === 'play-5v6-shot-block-outlet') {
    return '6v5';
  }
  if (Array.isArray(play?.tags) && play.tags.includes('4-2')) {
    return '6v5';
  }
  if (/4-2/i.test(`${play?.title || ''} ${play?.situation || ''}`)) {
    return '6v5';
  }
  return '6v6';
}

const ICONS = {
  select: '<path d="M5 3l14 7-6 2-2 6-6-15z" fill="currentColor" stroke="none"/>',
  swim: '<path d="M4 18L19 5M19 5h-7M19 5v7"/>',
  pass: '<path d="M4 18L19 5" stroke-dasharray="3 3"/><path d="M12 5h7v7"/>',
  drive: '<path d="M3 16c2-4 4-4 6 0s4 4 6 0 4-4 5-6"/><path d="M16 7h4v4"/>',
  screen: '<path d="M5 18L17 6"/><path d="M13 3l8 8" stroke-width="2.5"/>',
  shot: '<path d="M3 17l13-11M6 20l13-11"/><path d="M13 4h7v7"/>',
  zone: '<ellipse cx="12" cy="12" rx="9" ry="6" fill="currentColor" fill-opacity="0.22" stroke-dasharray="3 2"/>',
  telestrator: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  laser: '<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="7" stroke-opacity="0.55"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',
  eraser: '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
  play: '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4" width="4" height="16" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" fill="currentColor" stroke="none"/>',
  skipBack: '<polygon points="19 20 9 12 19 4 19 20" fill="currentColor" stroke="none"/><line x1="5" y1="19" x2="5" y2="5"/>',
  skipForward: '<polygon points="5 4 15 12 5 20 5 4" fill="currentColor" stroke="none"/><line x1="19" y1="5" x2="19" y2="19"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  loop: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/>',
  halfPool: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16" stroke-dasharray="2 2"/><rect x="3" y="4" width="9" height="16" fill="currentColor" fill-opacity="0.2" stroke="none"/>',
  fullPool: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
  rotate: '<path d="M21 12a9 9 0 1 1-9-9c2.5 0 4.8 1 6.5 2.7L21 8"/><path d="M21 3v5h-5"/>',
  guides: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  ghost: '<path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8Z"/>',
  tag: '<path d="M12 2H2v10l9.3 9.3a1 1 0 0 0 1.4 0l7.6-7.6a1 1 0 0 0 0-1.4L12 2Z"/><circle cx="7.5" cy="7.5" r="1.5" fill="currentColor"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  poolside: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
  classroom: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  pin: '<line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.8a2 2 0 0 0-1.1-1.8l-1.4-.7A2 2 0 0 1 15.4 11V6a1 1 0 0 1 1-1 1 1 0 0 0 1-1V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1 1 1 0 0 1 1 1v5a2 2 0 0 1-1.1 1.7l-1.4.7A2 2 0 0 0 5 15.2V17Z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  chevronRight: '<polyline points="9 18 15 12 9 6"/>',
  keyboard: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>'
};

/**
 * Returns crisp inline SVG string for UI controls.
 * @param {string} name
 * @param {number} [size=18]
 * @returns {string}
 */
export function getIconSvg(name, size = 18) {
  const inner = ICONS[name] || ICONS.sparkles;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}
