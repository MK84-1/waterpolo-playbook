import { WORLD_AQUATICS_Y } from '../types/constants.js';

/**
 * Default Home (White) and Opponent (Blue) 7-player water polo lineups.
 * Position numbers align with standard 1-6 water polo notation plus 0 for GK.
 * Positions 4 (Right Flat) and 5 (Right Wing) are left-handed shooters (LH).
 */
export const DEFAULT_ROSTERS = {
  whiteName: 'Home (White)',
  blueName: 'Opponent (Blue)',
  white: [
    { positionNumber: 0, isGoalie: true, capNumber: 1, name: 'GK', isLeftHanded: false },
    { positionNumber: 1, isGoalie: false, capNumber: 2, name: 'Kovács', isLeftHanded: false },
    { positionNumber: 2, isGoalie: false, capNumber: 4, name: 'Bowen', isLeftHanded: false },
    { positionNumber: 3, isGoalie: false, capNumber: 6, name: 'Hooper', isLeftHanded: false },
    { positionNumber: 4, isGoalie: false, capNumber: 8, name: 'Zalánki', isLeftHanded: true },
    { positionNumber: 5, isGoalie: false, capNumber: 10, name: 'Irving', isLeftHanded: true },
    { positionNumber: 6, isGoalie: false, capNumber: 9, name: 'Hallock', isLeftHanded: false }
  ],
  blue: [
    { positionNumber: 0, isGoalie: true, capNumber: 1, name: 'GK', isLeftHanded: false },
    { positionNumber: 1, isGoalie: false, capNumber: 2, name: 'Di Fulvio', isLeftHanded: false },
    { positionNumber: 2, isGoalie: false, capNumber: 3, name: 'Granados', isLeftHanded: false },
    { positionNumber: 3, isGoalie: false, capNumber: 5, name: 'Baničević', isLeftHanded: false },
    { positionNumber: 4, isGoalie: false, capNumber: 7, name: 'Sanahuja', isLeftHanded: true },
    { positionNumber: 5, isGoalie: false, capNumber: 11, name: 'Perrone', isLeftHanded: true },
    { positionNumber: 6, isGoalie: false, capNumber: 9, name: 'Vrlić', isLeftHanded: false }
  ]
};

/**
 * Clamp normalized coordinate inside [0, 100].
 * @param {number} value
 * @returns {number}
 */
function clampCoord(value) {
  return Math.max(0, Math.min(100, Math.round(value * 100) / 100));
}

/**
 * Build PlayPhase token objects for both teams from roster metadata + coordinate maps.
 * Keeps deterministic token IDs (`white-0`..`white-6`, `blue-0`..`blue-6`) across phases
 * so keyframe interpolation smoothly animates every cap.
 *
 * @param {typeof DEFAULT_ROSTERS} rosters
 * @param {Record<number, {x: number, y: number, isExcluded?: boolean}>} whiteLayout
 * @param {Record<number, {x: number, y: number, isExcluded?: boolean}>} blueLayout
 * @returns {Array<object>}
 */
export function buildTokensFromLayout(rosters, whiteLayout, blueLayout) {
  const safeRosters = rosters && Array.isArray(rosters.white) && Array.isArray(rosters.blue)
    ? rosters
    : DEFAULT_ROSTERS;

  const buildTeam = (team, layout) => {
    const rosterList = Array.isArray(safeRosters[team]) && safeRosters[team].length > 0
      ? safeRosters[team]
      : DEFAULT_ROSTERS[team];
    const fallbackList = DEFAULT_ROSTERS[team];

    return fallbackList.map((fallbackPlayer) => {
      const player = rosterList.find((p) => p.positionNumber === fallbackPlayer.positionNumber) || fallbackPlayer;
      const spot = layout[player.positionNumber] || { x: 50, y: 50, isExcluded: false };
      return {
        id: `${team}-${player.positionNumber}`,
        team,
        isGoalie: Boolean(player.isGoalie),
        positionNumber: player.positionNumber,
        capNumber: Number(player.capNumber) || (player.isGoalie ? 1 : player.positionNumber + 1),
        name: String(player.name || (player.isGoalie ? 'GK' : `P${player.positionNumber}`)),
        isLeftHanded: Boolean(player.isLeftHanded),
        x: clampCoord(spot.x),
        y: clampCoord(spot.y),
        isExcluded: Boolean(spot.isExcluded)
      };
    });
  };

  return [...buildTeam('white', whiteLayout), ...buildTeam('blue', blueLayout)];
}

/**
 * Resolve ball coordinate aligned with its holder token if present.
 * @param {Array<object>} tokens
 * @param {string|null} holderTokenId
 * @param {number} [fallbackX=50]
 * @param {number} [fallbackY=25]
 * @returns {{ x: number, y: number, holderTokenId: string|null }}
 */
export function buildBallForHolder(tokens, holderTokenId, fallbackX = 50, fallbackY = 25) {
  if (holderTokenId) {
    const holder = tokens.find((t) => t.id === holderTokenId);
    if (holder) {
      return {
        x: holder.x,
        y: holder.y,
        holderTokenId: holder.id
      };
    }
  }
  return {
    x: clampCoord(fallbackX),
    y: clampCoord(fallbackY),
    holderTokenId: null
  };
}

/**
 * 6 Standard Water Polo Formation Presets ready for 1-tap board reset on poolside tablets.
 */
export const FORMATION_PRESETS = [
  {
    id: '6v6-umbrella',
    name: '6v6 Umbrella (3-3 / Arc)',
    shortLabel: '6v6',
    situation: '6v6 Even Strength',
    numberingLayout: '6v6',
    recommendedView: 'half',
    description:
      'Standard 6v6 front-court umbrella around the 2m center: wings along 2.5m, flats outside 6m, point at 8.5m.',
    createPhase(rosters = DEFAULT_ROSTERS) {
      const whiteLayout = {
        0: { x: 50, y: 97 },
        1: { x: 11, y: 8.5 },
        2: { x: 26, y: 24.5 },
        3: { x: 50, y: 29 },
        4: { x: 74, y: 24.5 },
        5: { x: 89, y: 8.5 },
        6: { x: 50, y: 10.2 }
      };
      const blueLayout = {
        0: { x: 50, y: 2.3 },
        1: { x: 16, y: 9.2 },
        2: { x: 29, y: 20.5 },
        3: { x: 50, y: 24.2 },
        4: { x: 71, y: 20.5 },
        5: { x: 84, y: 9.2 },
        6: { x: 50, y: 7.4 }
      };
      const tokens = buildTokensFromLayout(rosters, whiteLayout, blueLayout);
      return {
        id: 'phase-6v6-umbrella',
        name: '6v6 Umbrella Setup',
        durationMs: 2200,
        coachingCues:
          'Maintain balanced 6m perimeter spacing outside the yellow free-throw arc. Keep ball-side wing available at 2.5m while 2M Center seals inside position.',
        tokens,
        ball: buildBallForHolder(tokens, 'white-3'),
        drawings: []
      };
    }
  },
  {
    id: '6v5-4-2',
    name: '6v5 Man-Up (4-2 Overload)',
    shortLabel: '6v5 4-2',
    situation: '6v5 Power Play',
    numberingLayout: '6v5',
    recommendedView: 'half',
    description:
      'Classic 4-2 extra-man formation with two posts outside the goalposts near 2m, two wide wings, and two 5.5m shooters.',
    createPhase(rosters = DEFAULT_ROSTERS) {
      const whiteLayout = {
        0: { x: 50, y: 97 },
        1: { x: 12, y: 8.2 },
        2: { x: 31, y: 22 },
        3: { x: 38, y: 8.5 },
        4: { x: 69, y: 22 },
        5: { x: 88, y: 8.2 },
        6: { x: 62, y: 8.5 }
      };
      const blueLayout = {
        0: { x: 50, y: 2.3 },
        1: { x: 34, y: WORLD_AQUATICS_Y.TWO_M_TOP },
        2: { x: 36, y: 15.8 },
        3: { x: 64, y: 15.8 },
        4: { x: 66, y: WORLD_AQUATICS_Y.TWO_M_TOP },
        5: { x: 50, y: 11.8 },
        6: { x: 4, y: 4, isExcluded: true }
      };
      const tokens = buildTokensFromLayout(rosters, whiteLayout, blueLayout);
      return {
        id: 'phase-6v5-4-2',
        name: '6v5 4-2 Setup',
        durationMs: 2200,
        coachingCues:
          'Two posts sit 1m outside each goalpost just outside the 2m line. Top shooters attack the 5m–6m seams to force Blue’s 2-3 box to shift before feeding a wing or backdoor post.',
        tokens,
        ball: buildBallForHolder(tokens, 'white-2'),
        drawings: []
      };
    }
  },
  {
    id: '6v5-3-3',
    name: '6v5 Man-Up (3-3 Umbrella)',
    shortLabel: '6v5 3-3',
    situation: '6v5 Power Play',
    numberingLayout: '6v6',
    recommendedView: 'half',
    description:
      'Wide 3-3 extra-man alignment stretching the 5-player defensive shell horizontally for quick perimeter swings and slot finishes.',
    createPhase(rosters = DEFAULT_ROSTERS) {
      const whiteLayout = {
        0: { x: 50, y: 97 },
        1: { x: 11, y: 8 },
        2: { x: 26, y: 22.5 },
        3: { x: 50, y: 24.8 },
        4: { x: 74, y: 22.5 },
        5: { x: 89, y: 8 },
        6: { x: 50, y: 8.5 }
      };
      const blueLayout = {
        0: { x: 50, y: 2.3 },
        1: { x: 34, y: 7 },
        2: { x: 36, y: 16.4 },
        3: { x: 64, y: 16.4 },
        4: { x: 66, y: 7 },
        5: { x: 50, y: 7.2 },
        6: { x: 4, y: 4, isExcluded: true }
      };
      const tokens = buildTokensFromLayout(rosters, whiteLayout, blueLayout);
      return {
        id: 'phase-6v5-3-3',
        name: '6v5 3-3 Setup',
        durationMs: 2200,
        coachingCues:
          'Keep ball high on the 3-perimeter line and snap quick dry passes across the top. Left-handed #4 steps into the right slot whenever the top blockers over-rotate.',
        tokens,
        ball: buildBallForHolder(tokens, 'white-3'),
        drawings: []
      };
    }
  },
  {
    id: '5v6-m-drop',
    name: '5v6 Man-Down (2-3 M-Drop Box)',
    shortLabel: '5v6',
    situation: '5v6 Penalty Kill',
    numberingLayout: '6v5',
    recommendedView: 'half',
    description:
      'Compact 5-player penalty-kill shell protecting the posts and middle slot while funneling low-percentage perimeter shots to the goalkeeper.',
    createPhase(rosters = DEFAULT_ROSTERS) {
      const whiteLayout = {
        0: { x: 50, y: 2.3 },
        1: { x: 34, y: WORLD_AQUATICS_Y.TWO_M_TOP },
        2: { x: 36, y: 16 },
        3: { x: 50, y: 11.5 },
        4: { x: 64, y: 16 },
        5: { x: 66, y: WORLD_AQUATICS_Y.TWO_M_TOP },
        6: { x: 4, y: 4, isExcluded: true }
      };
      const blueLayout = {
        0: { x: 50, y: 97 },
        1: { x: 12, y: 8.2 },
        2: { x: 31, y: 22.5 },
        3: { x: 38, y: 8.5 },
        4: { x: 69, y: 22.5 },
        5: { x: 88, y: 8.2 },
        6: { x: 62, y: 8.5 }
      };
      const tokens = buildTokensFromLayout(rosters, whiteLayout, blueLayout);
      return {
        id: 'phase-5v6-m-drop',
        name: '5v6 Man-Down Box',
        durationMs: 2200,
        coachingCues:
          'Hands up on the ball side with synchronized hip-snap slides on every pass. Protect the weak-side post and never split the middle shot-block lane.',
        tokens,
        ball: buildBallForHolder(tokens, 'blue-2'),
        drawings: []
      };
    }
  },
  {
    id: 'counter-attack',
    name: 'Full-Pool Counter-Attack (3-Lane Break)',
    shortLabel: 'Counter',
    situation: 'Counter-Attack',
    numberingLayout: '6v6',
    recommendedView: 'full',
    description:
      'Full-pool 3-lane transition sprint out of the defensive zone with a middle rim-runner and wide sideline lanes for GK outlet.',
    createPhase(rosters = DEFAULT_ROSTERS) {
      const whiteLayout = {
        0: { x: 50, y: 95.5 },
        1: { x: 15, y: 52 },
        2: { x: 35, y: 66 },
        3: { x: 50, y: 44 },
        4: { x: 66, y: 68 },
        5: { x: 85, y: 54 },
        6: { x: 50, y: 74 }
      };
      const blueLayout = {
        0: { x: 50, y: 2.5 },
        1: { x: 24, y: 58 },
        2: { x: 39, y: 72 },
        3: { x: 52, y: 50 },
        4: { x: 68, y: 75 },
        5: { x: 80, y: 60 },
        6: { x: 48, y: 81 }
      };
      const tokens = buildTokensFromLayout(rosters, whiteLayout, blueLayout);
      return {
        id: 'phase-counter-attack',
        name: '3-Lane Transition Break',
        durationMs: 2200,
        coachingCues:
          'Turn hips immediately on defensive steal: sprint eyes-over-shoulder down three wide lanes. GK delivers dry lead pass ahead of the inside shoulder.',
        tokens,
        ball: buildBallForHolder(tokens, 'white-0'),
        drawings: []
      };
    }
  },
  {
    id: 'clear-drill',
    name: 'Press-Break & GK Clear Drill',
    shortLabel: 'Clear',
    situation: 'Press-Break Drill',
    numberingLayout: '6v6',
    recommendedView: 'full',
    description:
      'Full-pool press-break against high denial: V-cuts at the 6m flats and wall releases give the GK safe outlets past halfway.',
    createPhase(rosters = DEFAULT_ROSTERS) {
      const whiteLayout = {
        0: { x: 50, y: 96 },
        1: { x: 12, y: 78 },
        2: { x: 26, y: 64 },
        3: { x: 50, y: 55 },
        4: { x: 74, y: 64 },
        5: { x: 88, y: 78 },
        6: { x: 50, y: 40 }
      };
      const blueLayout = {
        0: { x: 50, y: 2.5 },
        1: { x: 17, y: 74.5 },
        2: { x: 31, y: 60.5 },
        3: { x: 50, y: 50.5 },
        4: { x: 69, y: 60.5 },
        5: { x: 83, y: 74.5 },
        6: { x: 50, y: 36.5 }
      };
      const tokens = buildTokensFromLayout(rosters, whiteLayout, blueLayout);
      return {
        id: 'phase-clear-drill',
        name: 'Press-Break V-Cut Setup',
        durationMs: 2200,
        coachingCues:
          'Attack the defender’s chest for 2 strokes before popping toward the sideline wall or open 6m lane. Never let the GK hold the ball under pressure.',
        tokens,
        ball: buildBallForHolder(tokens, 'white-0'),
        drawings: []
      };
    }
  }
];
