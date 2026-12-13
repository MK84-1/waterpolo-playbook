import { DEFAULT_ROSTERS, buildBallForHolder, buildTokensFromLayout } from './formations.js';

const COLOR = {
  GOLD: '#fbbf24',
  CYAN: '#38bdf8',
  CRIMSON: '#f43f5e',
  EMERALD: '#34d399',
  WHITE: '#ffffff',
  ORANGE: '#fb923c'
};

/**
 * Helper to create a drawing vector in normalized 0..100 coordinates.
 * @param {string} id
 * @param {'swim'|'pass'|'drive'|'screen'|'shot'|'zone'} type
 * @param {Array<{x: number, y: number}>} points
 * @param {string} color
 */
function vec(id, type, points, color) {
  return { id, type, points, color };
}

/**
 * 6 Pre-loaded Multi-Phase Animated Water Polo Plays spanning all key coaching categories.
 * Plays 1-4 are pinned to the Timeout Quick-Deck for instant 1-tap recall.
 */
export const STARTER_PLAYS = [
  // 1) 6v5 Man-Up: 4-2 Overload & Backdoor Post Pass (4 phases, pinned)
  (() => {
    const p1Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 12, y: 8.5 },
        2: { x: 31, y: 22.5 },
        3: { x: 38, y: 8.5 },
        4: { x: 69, y: 22.5 },
        5: { x: 88, y: 8.5 },
        6: { x: 62, y: 8.5 }
      },
      {
        0: { x: 47, y: 2.3 },
        1: { x: 34, y: 6.8 },
        2: { x: 35, y: 16 },
        3: { x: 63, y: 16.5 },
        4: { x: 66, y: 6.8 },
        5: { x: 50, y: 12 },
        6: { x: 4, y: 4, isExcluded: true }
      }
    );

    const p2Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 11, y: 7 },
        2: { x: 30, y: 23 },
        3: { x: 40, y: 7.5 },
        4: { x: 70, y: 21.5 },
        5: { x: 88, y: 8 },
        6: { x: 61, y: 8 }
      },
      {
        0: { x: 53, y: 2.3 },
        1: { x: 34, y: 7.2 },
        2: { x: 42, y: 15.5 },
        3: { x: 67, y: 17 },
        4: { x: 67, y: 6.8 },
        5: { x: 55, y: 12 },
        6: { x: 4, y: 4, isExcluded: true }
      }
    );

    const p3Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 11, y: 7.5 },
        2: { x: 31, y: 23.5 },
        3: { x: 38, y: 6.8 },
        4: { x: 72, y: 22.5 },
        5: { x: 88, y: 8 },
        6: { x: 57, y: 7.5 }
      },
      {
        0: { x: 55.5, y: 2.5 },
        1: { x: 25, y: 7.5 },
        2: { x: 46, y: 14.5 },
        3: { x: 71, y: 14.5 },
        4: { x: 77, y: 8 },
        5: { x: 58, y: 10.5 },
        6: { x: 4, y: 4, isExcluded: true }
      }
    );

    const p4Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 12, y: 8 },
        2: { x: 32, y: 24 },
        3: { x: 39, y: 6.2 },
        4: { x: 71, y: 23 },
        5: { x: 87, y: 8.5 },
        6: { x: 56, y: 7 }
      },
      {
        0: { x: 47, y: 2.6 },
        1: { x: 28, y: 7.5 },
        2: { x: 45, y: 13 },
        3: { x: 69, y: 14 },
        4: { x: 75, y: 8 },
        5: { x: 55, y: 9.5 },
        6: { x: 4, y: 4, isExcluded: true }
      }
    );

    return {
      id: 'play-6v5-4-2-backdoor',
      title: '6v5 Man-Up: 4-2 Overload & Backdoor Post Pass',
      category: '6v5 Man-Up',
      situation: '6v5 Power Play',
      numberingLayout: '6v5',
      defaultView: 'half',
      defaultOrientation: 'vertical',
      pinnedToQuickDeck: true,
      tags: ['6v5', '4-2', 'backdoor', 'post', 'skip-pass'],
      summary:
        'Attack the left seam to compress Blue’s 2-3 box, swing quickly to the left-handed right side, and skip cross-cage to the sealing weak-side post.',
      updatedAt: '2026-12-01T09:00:00.000Z',
      phases: [
        {
          id: 'p1-4-2-setup',
          name: '1. Left-Flat Threat & Box Set',
          durationMs: 2200,
          coachingCues:
            'Ball starts at #5 Outside Left (5.5m). Pump-fake toward the left post to freeze the near defenders before snapping a crisp dry pass across the top to LH #6 Outside Right.',
          tokens: p1Tokens,
          ball: buildBallForHolder(p1Tokens, 'white-2'),
          drawings: [
            vec('d-42-1', 'pass', [{ x: 31, y: 22.5 }, { x: 69, y: 22.5 }], COLOR.GOLD),
            vec('d-42-2', 'swim', [{ x: 38, y: 8.5 }, { x: 40, y: 7.5 }], COLOR.CYAN),
            vec('d-42-3', 'zone', [{ x: 33, y: 6 }, { x: 67, y: 17 }], COLOR.EMERALD)
          ]
        },
        {
          id: 'p2-4-2-swing',
          name: '2. Right-Side Swing & Overload',
          durationMs: 2200,
          coachingCues:
            'LH #6 receives ready to shoot, forcing the top blockers to step out and slide across. Immediately feed LH #1 on the right wing while #4 hugs the weak left wing.',
          tokens: p2Tokens,
          ball: buildBallForHolder(p2Tokens, 'white-4'),
          movementTimings: {
            'white-3': { startPct: 0, endPct: 55 },
            'white-1': { startPct: 0, endPct: 60 },
            ball: { startPct: 15, endPct: 75 },
            'blue-2': { startPct: 30, endPct: 95 },
            'blue-3': { startPct: 30, endPct: 95 },
            'blue-5': { startPct: 35, endPct: 100 }
          },
          drawings: [
            vec('d-42-4', 'pass', [{ x: 70, y: 21.5 }, { x: 88, y: 8 }], COLOR.GOLD),
            vec('d-42-5', 'swim', [{ x: 40, y: 7.5 }, { x: 38, y: 6.8 }], COLOR.CYAN),
            vec('d-42-6', 'zone', [{ x: 35, y: 5 }, { x: 44, y: 11 }], COLOR.EMERALD)
          ]
        },
        {
          id: 'p3-4-2-seal',
          name: '3. Wing Overload & Post Seal',
          durationMs: 2200,
          coachingCues:
            'Defenders lunge toward #1 Right Wing and stretch toward #4 Left Wing. #2 Right Post seals inside the 3m lane so #3 Left Post slips untouched into the open backdoor pocket.',
          tokens: p3Tokens,
          ball: buildBallForHolder(p3Tokens, 'white-5'),
          movementTimings: {
            'white-6': { startPct: 0, endPct: 60 },
            'white-3': { startPct: 15, endPct: 75 },
            ball: { startPct: 25, endPct: 85 },
            'blue-4': { startPct: 30, endPct: 100 },
            'blue-1': { startPct: 30, endPct: 100 },
            'blue-0': { startPct: 40, endPct: 100 }
          },
          drawings: [
            vec('d-42-7', 'pass', [{ x: 88, y: 8 }, { x: 39, y: 6.2 }], COLOR.GOLD),
            vec('d-42-8', 'screen', [{ x: 61, y: 8 }, { x: 57, y: 7.5 }], COLOR.WHITE),
            vec('d-42-9', 'swim', [{ x: 38, y: 6.8 }, { x: 39, y: 6.2 }], COLOR.CYAN)
          ]
        },
        {
          id: 'p4-4-2-finish',
          name: '4. Cross-Cage Skip & Finish',
          durationMs: 2400,
          coachingCues:
            'Skip pass lands on the dry hand of #3 Left Post inside the left goalpost. Elevate immediately for a quick wrist-flick finish before the GK finishes sliding across.',
          tokens: p4Tokens,
          ball: buildBallForHolder(p4Tokens, 'white-3'),
          movementTimings: {
            'white-3': { startPct: 0, endPct: 50 },
            ball: { startPct: 20, endPct: 85 },
            'blue-0': { startPct: 45, endPct: 100 }
          },
          drawings: [
            vec('d-42-10', 'shot', [{ x: 39, y: 6.2 }, { x: 44.5, y: 1.2 }], COLOR.CRIMSON),
            vec('d-42-11', 'zone', [{ x: 42, y: 1.5 }, { x: 50, y: 6.5 }], COLOR.CRIMSON)
          ]
        }
      ]
    };
  })(),

  // 2) 6v5 Man-Up: 3-3 Perimeter Rotation to Slot Shot (4 phases, pinned)
  (() => {
    const p1Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 11, y: 8 },
        2: { x: 25, y: 22.5 },
        3: { x: 50, y: 25 },
        4: { x: 75, y: 22.5 },
        5: { x: 89, y: 8 },
        6: { x: 50, y: 8.5 }
      },
      {
        0: { x: 50, y: 2.3 },
        1: { x: 34, y: 7 },
        2: { x: 36, y: 16.5 },
        3: { x: 64, y: 16.5 },
        4: { x: 66, y: 7 },
        5: { x: 50, y: 7.2 },
        6: { x: 4, y: 4, isExcluded: true }
      }
    );

    const p2Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 13, y: 10 },
        2: { x: 28, y: 19.5 },
        3: { x: 42, y: 24 },
        4: { x: 65, y: 22 },
        5: { x: 87, y: 10 },
        6: { x: 48, y: 8 }
      },
      {
        0: { x: 47, y: 2.3 },
        1: { x: 32, y: 7.2 },
        2: { x: 33, y: 15.8 },
        3: { x: 62, y: 16 },
        4: { x: 68, y: 7.5 },
        5: { x: 49, y: 7 },
        6: { x: 4, y: 4, isExcluded: true }
      }
    );

    const p3Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 12, y: 9 },
        2: { x: 25, y: 22 },
        3: { x: 43, y: 24 },
        4: { x: 60, y: 19.2 },
        5: { x: 84, y: 11.5 },
        6: { x: 54, y: 8 }
      },
      {
        0: { x: 52, y: 2.3 },
        1: { x: 34, y: 7.2 },
        2: { x: 37, y: 16.2 },
        3: { x: 69, y: 14 },
        4: { x: 72, y: 8.5 },
        5: { x: 53, y: 7 },
        6: { x: 4, y: 4, isExcluded: true }
      }
    );

    const p4Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 12, y: 9 },
        2: { x: 26, y: 22.5 },
        3: { x: 44, y: 24 },
        4: { x: 59, y: 18 },
        5: { x: 84, y: 11 },
        6: { x: 52, y: 6.8 }
      },
      {
        0: { x: 53, y: 2.3 },
        1: { x: 35, y: 7 },
        2: { x: 41, y: 16 },
        3: { x: 68, y: 13.5 },
        4: { x: 71, y: 8.2 },
        5: { x: 52, y: 6.5 },
        6: { x: 4, y: 4, isExcluded: true }
      }
    );

    return {
      id: 'play-6v5-3-3-slot',
      title: '6v5 Man-Up: 3-3 Perimeter Rotation to Slot Shot',
      category: '6v5 Man-Up',
      situation: '6v5 Power Play',
      numberingLayout: '6v6',
      defaultView: 'half',
      defaultOrientation: 'vertical',
      pinnedToQuickDeck: true,
      tags: ['6v5', '3-3', 'rotation', 'slot-shot', 'left-handed'],
      summary:
        'Stretch Blue’s 3-2 penalty kill horizontally from the 3-3 umbrella, attack the left 5m seam to shift the blockers, and snap back to LH #4 stepping into the open right slot.',
      updatedAt: '2026-12-01T09:10:00.000Z',
      phases: [
        {
          id: 'p1-3-3-align',
          name: '1. Wide 3-3 Alignment',
          durationMs: 2200,
          coachingCues:
            'Establish maximum width with wings at 2.5m and #3 Point centered at 7.5m. #6 Center anchors inside between B1 and B4 to pin B5 deep.',
          tokens: p1Tokens,
          ball: buildBallForHolder(p1Tokens, 'white-3'),
          drawings: [
            vec('d-33-1', 'pass', [{ x: 50, y: 25 }, { x: 25, y: 22.5 }], COLOR.GOLD),
            vec('d-33-2', 'drive', [{ x: 25, y: 22.5 }, { x: 28, y: 19.5 }], COLOR.CYAN),
            vec('d-33-3', 'zone', [{ x: 35, y: 14 }, { x: 65, y: 18 }], COLOR.EMERALD)
          ]
        },
        {
          id: 'p2-3-3-attack-left',
          name: '2. Left-Seam Drive & Wing Elevate',
          durationMs: 2200,
          coachingCues:
            '#2 walks inside to 5.8m threatening the near-post shot, forcing B2 to lunge left. #3 slides left for the quick outlet while LH #4 begins creeping toward the top-right slot.',
          tokens: p2Tokens,
          ball: buildBallForHolder(p2Tokens, 'white-2'),
          movementTimings: {
            ball: { startPct: 0, endPct: 50 },
            'white-2': { startPct: 25, endPct: 85 },
            'white-4': { startPct: 30, endPct: 95 }
          },
          drawings: [
            vec('d-33-4', 'pass', [{ x: 28, y: 19.5 }, { x: 42, y: 24 }], COLOR.GOLD),
            vec('d-33-5', 'swim', [{ x: 65, y: 22 }, { x: 60, y: 19.2 }], COLOR.CYAN),
            vec('d-33-6', 'swim', [{ x: 87, y: 10 }, { x: 84, y: 11.5 }], COLOR.CYAN)
          ]
        },
        {
          id: 'p3-3-3-reversal',
          name: '3. Rapid Reversal to LH Slot',
          durationMs: 2200,
          coachingCues:
            'Ball snaps #2 -> #3 -> LH #4 in two dry touches. #5 climbs slightly toward 3.5m to pull B3 wide, opening a clean 1.5m shooting gap between B2 and B3.',
          tokens: p3Tokens,
          ball: buildBallForHolder(p3Tokens, 'white-4'),
          movementTimings: {
            'white-5': { startPct: 0, endPct: 60 },
            'white-4': { startPct: 10, endPct: 70 },
            ball: { startPct: 25, endPct: 90 }
          },
          drawings: [
            vec('d-33-7', 'pass', [{ x: 43, y: 24 }, { x: 60, y: 19.2 }], COLOR.GOLD),
            vec('d-33-8', 'screen', [{ x: 54, y: 8 }, { x: 53, y: 7 }], COLOR.WHITE),
            vec('d-33-9', 'zone', [{ x: 55, y: 15 }, { x: 64, y: 20 }], COLOR.CRIMSON)
          ]
        },
        {
          id: 'p4-3-3-shot',
          name: '4. 5m Slot Catch & Bar-In Shot',
          durationMs: 2400,
          coachingCues:
            'LH #4 elevates straight out of the reversal pass at 5.4m and shoots cross-corner over B0’s left shoulder. #6 crashes the 2m line for any rebound tip-in.',
          tokens: p4Tokens,
          ball: { x: 46, y: 1.2, holderTokenId: null },
          movementTimings: {
            'white-4': { startPct: 0, endPct: 45 },
            'white-6': { startPct: 15, endPct: 80 },
            ball: { startPct: 40, endPct: 95 }
          },
          drawings: [
            vec('d-33-10', 'shot', [{ x: 59, y: 18 }, { x: 46, y: 1.2 }], COLOR.CRIMSON),
            vec('d-33-11', 'swim', [{ x: 54, y: 8 }, { x: 52, y: 6.8 }], COLOR.CYAN)
          ]
        }
      ]
    };
  })(),

  // 3) 6v6 Offense: Weak-Side Flat Drive & Center Entry (4 phases, pinned)
  (() => {
    const p1Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 11, y: 8.5 },
        2: { x: 26, y: 24 },
        3: { x: 50, y: 28.5 },
        4: { x: 74, y: 24 },
        5: { x: 89, y: 8.5 },
        6: { x: 50, y: 10.5 }
      },
      {
        0: { x: 50, y: 2.3 },
        1: { x: 16, y: 9.5 },
        2: { x: 30, y: 19.8 },
        3: { x: 50, y: 24 },
        4: { x: 70, y: 19.8 },
        5: { x: 84, y: 9.5 },
        6: { x: 50, y: 13.5 }
      }
    );

    const p2Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 11, y: 8 },
        2: { x: 34, y: 16 },
        3: { x: 46, y: 27 },
        4: { x: 72, y: 24.5 },
        5: { x: 89, y: 8.5 },
        6: { x: 56, y: 9.5 }
      },
      {
        0: { x: 52, y: 2.3 },
        1: { x: 17, y: 9 },
        2: { x: 33, y: 18 },
        3: { x: 48, y: 23 },
        4: { x: 71, y: 20 },
        5: { x: 83, y: 9.5 },
        6: { x: 55, y: 12 }
      }
    );

    const p3Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 12, y: 7.5 },
        2: { x: 40, y: 8.5 },
        3: { x: 31, y: 24 },
        4: { x: 56, y: 26.5 },
        5: { x: 88, y: 9 },
        6: { x: 60, y: 9 }
      },
      {
        0: { x: 52, y: 2.3 },
        1: { x: 22, y: 8.8 },
        2: { x: 37, y: 12.8 },
        3: { x: 36, y: 20.5 },
        4: { x: 58, y: 22 },
        5: { x: 82, y: 10 },
        6: { x: 57, y: 11 }
      }
    );

    const p4Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 97 },
        1: { x: 12, y: 6.8 },
        2: { x: 42, y: 7 },
        3: { x: 30, y: 24.5 },
        4: { x: 55, y: 27 },
        5: { x: 87, y: 9.2 },
        6: { x: 60, y: 8.8 }
      },
      {
        0: { x: 47.5, y: 2.4 },
        1: { x: 23, y: 8.5 },
        2: { x: 38, y: 11.5 },
        3: { x: 35, y: 21 },
        4: { x: 57, y: 22.5 },
        5: { x: 82, y: 10 },
        6: { x: 57, y: 10.5 }
      }
    );

    return {
      id: 'play-6v6-flat-drive',
      title: '6v6 Offense: Weak-Side Flat Drive & Center Entry',
      category: '6v6 Offense',
      situation: '6v6 Front-Court',
      numberingLayout: '6v6',
      defaultView: 'half',
      defaultOrientation: 'vertical',
      pinnedToQuickDeck: true,
      tags: ['6v6', 'drive', 'inside-water', 'entry-pass', 'umbrella'],
      summary:
        'Counter Blue’s fronting center defense by swinging the ball to the right wing while the weak-side left flat sprints inside behind the center seal for a 2m entry pass.',
      updatedAt: '2026-12-01T09:20:00.000Z',
      phases: [
        {
          id: 'p1-6v6-umbrella',
          name: '1. Umbrella Set vs Fronting Defense',
          durationMs: 2200,
          coachingCues:
            'Blue fronts #6 Center at 4m (B6 at y=13.5), denying a direct set pass. Swing the ball across the umbrella toward #5 Wing to stretch weak-side vision.',
          tokens: p1Tokens,
          ball: buildBallForHolder(p1Tokens, 'white-2'),
          drawings: [
            vec('d-6v6-1', 'pass', [{ x: 26, y: 24 }, { x: 50, y: 28.5 }], COLOR.GOLD),
            vec('d-6v6-2', 'pass', [{ x: 50, y: 28.5 }, { x: 89, y: 8.5 }], COLOR.GOLD),
            vec('d-6v6-3', 'swim', [{ x: 26, y: 24 }, { x: 38, y: 12 }], COLOR.CYAN)
          ]
        },
        {
          id: 'p2-6v6-drive',
          name: '2. Ball to Wing & Weak-Side Drive',
          durationMs: 2200,
          coachingCues:
            'As the ball reaches #5 Wing, #2 turns hips and sprints hard inside B2’s blind side. #6 clears slightly right to pin B6 and open the left post pocket.',
          tokens: p2Tokens,
          ball: buildBallForHolder(p2Tokens, 'white-5'),
          drawings: [
            vec('d-6v6-4', 'swim', [{ x: 34, y: 16 }, { x: 40, y: 8.5 }], COLOR.CYAN),
            vec('d-6v6-5', 'screen', [{ x: 50, y: 10.5 }, { x: 56, y: 9.5 }], COLOR.WHITE),
            vec('d-6v6-6', 'swim', [{ x: 50, y: 28.5 }, { x: 31, y: 24 }], COLOR.CYAN)
          ]
        },
        {
          id: 'p3-6v6-seal',
          name: '3. Inside Water & Zone Collapse',
          durationMs: 2200,
          coachingCues:
            '#2 wins inside water at 2.5m while #3 and #4 rotate into defensive balance behind the ball. #5 holds high on the water ready to drop an entry pass or skip to #1 if B1 helps.',
          tokens: p3Tokens,
          ball: buildBallForHolder(p3Tokens, 'white-5'),
          drawings: [
            vec('d-6v6-7', 'pass', [{ x: 88, y: 9 }, { x: 42, y: 7 }], COLOR.GOLD),
            vec('d-6v6-8', 'zone', [{ x: 36, y: 6 }, { x: 45, y: 12 }], COLOR.EMERALD)
          ]
        },
        {
          id: 'p4-6v6-entry',
          name: '4. Dry Entry Pass & Turn Finish',
          durationMs: 2400,
          coachingCues:
            '#5 delivers a soft dry-side entry pass ahead of #2’s right shoulder. #2 turns cleanly at 2.1m for a quick near-side finish or earns a 5m penalty if fouled from behind.',
          tokens: p4Tokens,
          ball: buildBallForHolder(p4Tokens, 'white-2'),
          drawings: [
            vec('d-6v6-9', 'shot', [{ x: 42, y: 7 }, { x: 45, y: 1.2 }], COLOR.CRIMSON)
          ]
        }
      ]
    };
  })(),

  // 4) 5v6 Man-Down: 2-3 Shot-Block Shift & Outlet (3 phases, pinned)
  (() => {
    const p1Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 47, y: 2.4 },
        1: { x: 34, y: 6.8 },
        2: { x: 35, y: 16 },
        3: { x: 50, y: 11.5 },
        4: { x: 64, y: 16 },
        5: { x: 66, y: 6.8 },
        6: { x: 4, y: 4, isExcluded: true }
      },
      {
        0: { x: 50, y: 97 },
        1: { x: 12, y: 8.2 },
        2: { x: 31, y: 22.5 },
        3: { x: 38, y: 8.5 },
        4: { x: 69, y: 22.5 },
        5: { x: 88, y: 8.2 },
        6: { x: 62, y: 8.5 }
      }
    );

    const p2Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 53, y: 2.5 },
        1: { x: 35, y: 7 },
        2: { x: 42, y: 15.5 },
        3: { x: 55, y: 11 },
        4: { x: 66.5, y: 17.5 },
        5: { x: 64.5, y: 6.6 },
        6: { x: 12, y: 14, isExcluded: false }
      },
      {
        0: { x: 50, y: 97 },
        1: { x: 11, y: 8 },
        2: { x: 30, y: 23 },
        3: { x: 39, y: 8 },
        4: { x: 69, y: 21.8 },
        5: { x: 88, y: 8.2 },
        6: { x: 62, y: 8.2 }
      }
    );

    const p3Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 52, y: 3 },
        1: { x: 34, y: 16 },
        2: { x: 26, y: 24 },
        3: { x: 52, y: 20 },
        4: { x: 70, y: 22 },
        5: { x: 74, y: 14 },
        6: { x: 16, y: 32, isExcluded: false }
      },
      {
        0: { x: 50, y: 97 },
        1: { x: 16, y: 18 },
        2: { x: 33, y: 27 },
        3: { x: 42, y: 15 },
        4: { x: 68, y: 25 },
        5: { x: 85, y: 16 },
        6: { x: 59, y: 14 }
      }
    );

    return {
      id: 'play-5v6-shot-block-outlet',
      title: '5v6 Man-Down: 2-3 Shot-Block Shift & Outlet',
      category: '5v6 Man-Down',
      situation: '5v6 Penalty Kill',
      numberingLayout: '6v5',
      defaultView: 'half',
      defaultOrientation: 'vertical',
      pinnedToQuickDeck: true,
      tags: ['5v6', 'man-down', 'shot-block', 'outlet', 'exclusion'],
      summary:
        'Execute a synchronized 2-3 man-down slide to contest the cross-cage shot with two high-block hands, control the GK save, and hit the releasing excluded player for an outlet.',
      updatedAt: '2026-12-01T09:30:00.000Z',
      phases: [
        {
          id: 'p1-5v6-shell',
          name: '1. Compact 2-3 Shell on Left Load',
          durationMs: 2200,
          coachingCues:
            'W2 pressures B2’s shooting arm while W1 protects the near post and W3 closes the cross-lane pass. W0 shades slightly toward the strong post.',
          tokens: p1Tokens,
          ball: buildBallForHolder(p1Tokens, 'blue-2'),
          drawings: [
            vec('d-5v6-1', 'zone', [{ x: 32, y: 6 }, { x: 54, y: 17 }], COLOR.EMERALD),
            vec('d-5v6-2', 'pass', [{ x: 31, y: 22.5 }, { x: 69, y: 22.5 }], COLOR.GOLD),
            vec('d-5v6-3', 'swim', [{ x: 64, y: 16 }, { x: 66.5, y: 17.5 }], COLOR.CYAN)
          ]
        },
        {
          id: 'p2-5v6-block',
          name: '2. Perimeter Shift, Shot Block & Re-Entry',
          durationMs: 2200,
          coachingCues:
            'On the pass to B4, W4 explodes up with two-arm shot block taking away the near side so W0 covers cross-cage. W6’s 20s exclusion expires and #6 sprints out of the corner box.',
          tokens: p2Tokens,
          ball: buildBallForHolder(p2Tokens, 'blue-4'),
          drawings: [
            vec('d-5v6-4', 'shot', [{ x: 69, y: 21.8 }, { x: 53, y: 2.5 }], COLOR.CRIMSON),
            vec('d-5v6-5', 'swim', [{ x: 4, y: 4 }, { x: 12, y: 14 }], COLOR.CYAN),
            vec('d-5v6-6', 'zone', [{ x: 52, y: 8 }, { x: 69, y: 19 }], COLOR.EMERALD)
          ]
        },
        {
          id: 'p3-5v6-outlet',
          name: '3. GK Save & Weak-Side Outlet',
          durationMs: 2400,
          coachingCues:
            'W0 controls the deflection and immediately eyes the weak side: #6 clears past 6m along the left lane for a dry outlet pass into an instant 6v5 counter advantage.',
          tokens: p3Tokens,
          ball: buildBallForHolder(p3Tokens, 'white-6'),
          drawings: [
            vec('d-5v6-7', 'pass', [{ x: 52, y: 3 }, { x: 16, y: 32 }], COLOR.GOLD),
            vec('d-5v6-8', 'drive', [{ x: 16, y: 32 }, { x: 16, y: 48 }], COLOR.CYAN)
          ]
        }
      ]
    };
  })(),

  // 5) Press & Zone: M-Drop Trap & Counter Release (3 phases, unpinned)
  (() => {
    const p1Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 2.4 },
        1: { x: 17, y: 9 },
        2: { x: 29, y: 20 },
        3: { x: 50, y: 24 },
        4: { x: 71, y: 20 },
        5: { x: 83, y: 9 },
        6: { x: 50, y: 12.8 }
      },
      {
        0: { x: 50, y: 97 },
        1: { x: 11, y: 8.5 },
        2: { x: 26, y: 24.5 },
        3: { x: 50, y: 28.5 },
        4: { x: 74, y: 24.5 },
        5: { x: 89, y: 8.5 },
        6: { x: 50, y: 10.5 }
      }
    );

    const p2Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 2.4 },
        1: { x: 18, y: 13 },
        2: { x: 40, y: 17 },
        3: { x: 50, y: 14 },
        4: { x: 67, y: 19 },
        5: { x: 82, y: 13 },
        6: { x: 50, y: 8.5 }
      },
      {
        0: { x: 50, y: 97 },
        1: { x: 12, y: 8.5 },
        2: { x: 27, y: 24.5 },
        3: { x: 50, y: 28.5 },
        4: { x: 74, y: 23.5 },
        5: { x: 88, y: 8.5 },
        6: { x: 50, y: 10.5 }
      }
    );

    const p3Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 3 },
        1: { x: 16, y: 35 },
        2: { x: 38, y: 27 },
        3: { x: 48, y: 16.5 },
        4: { x: 64, y: 24 },
        5: { x: 84, y: 33 },
        6: { x: 52, y: 20 }
      },
      {
        0: { x: 50, y: 97 },
        1: { x: 18, y: 19 },
        2: { x: 34, y: 28 },
        3: { x: 52, y: 31 },
        4: { x: 71, y: 26 },
        5: { x: 82, y: 18 },
        6: { x: 50, y: 13 }
      }
    );

    return {
      id: 'play-press-m-drop-counter',
      title: 'Press & Zone: M-Drop Trap & Counter Release',
      category: 'Press & Zone',
      situation: '6v6 Zone Trap',
      numberingLayout: '6v6',
      defaultView: 'half',
      defaultOrientation: 'vertical',
      pinnedToQuickDeck: false,
      tags: ['m-drop', 'zone', 'trap', 'steal', 'counter'],
      summary:
        'Bait Blue’s center entry from an active press by dropping W3 into an M-Zone pocket, intercepting the forced pass into 2m, and launching two wings immediately.',
      updatedAt: '2026-12-01T09:40:00.000Z',
      phases: [
        {
          id: 'p1-mdrop-trigger',
          name: '1. Press Trigger into M-Drop',
          durationMs: 2200,
          coachingCues:
            'Show hard press until Blue swings the ball to B4 on the 4-flat. On ball flight, W3 drops hard to 4.5m while W2 pinches inside to form the M-zone wall.',
          tokens: p1Tokens,
          ball: buildBallForHolder(p1Tokens, 'blue-4'),
          drawings: [
            vec('d-md-1', 'swim', [{ x: 50, y: 24 }, { x: 50, y: 14 }], COLOR.CYAN),
            vec('d-md-2', 'swim', [{ x: 29, y: 20 }, { x: 40, y: 17 }], COLOR.CYAN),
            vec('d-md-3', 'zone', [{ x: 38, y: 8 }, { x: 64, y: 18 }], COLOR.EMERALD)
          ]
        },
        {
          id: 'p2-mdrop-steal',
          name: '2. Bait Entry & Jump Passing Lane',
          durationMs: 2200,
          coachingCues:
            'W4 stunts inside-out to take away the perimeter skip and bait B4 into forcing the entry pass to B6. W3 times the release to intercept cleanly in front of 2m.',
          tokens: p2Tokens,
          ball: buildBallForHolder(p2Tokens, 'blue-4'),
          drawings: [
            vec('d-md-4', 'pass', [{ x: 74, y: 23.5 }, { x: 50, y: 14 }], COLOR.GOLD),
            vec('d-md-5', 'swim', [{ x: 18, y: 13 }, { x: 16, y: 35 }], COLOR.CYAN),
            vec('d-md-6', 'swim', [{ x: 82, y: 13 }, { x: 84, y: 33 }], COLOR.CYAN)
          ]
        },
        {
          id: 'p3-mdrop-counter',
          name: '3. Steal & Simultaneous Wing Release',
          durationMs: 2400,
          coachingCues:
            'Both wings turn hips before the whistle/steal completes. W3 secures possession at 5m and leads W1 down the left wall with a dry pass ahead of recovery.',
          tokens: p3Tokens,
          ball: buildBallForHolder(p3Tokens, 'white-1'),
          drawings: [
            vec('d-md-7', 'pass', [{ x: 48, y: 16.5 }, { x: 16, y: 35 }], COLOR.GOLD),
            vec('d-md-8', 'drive', [{ x: 16, y: 35 }, { x: 16, y: 49 }], COLOR.CYAN)
          ]
        }
      ]
    };
  })(),

  // 6) Drills: 3v2 High-Tempo Counter & Trailer Finish (3 phases, unpinned)
  (() => {
    const p1Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 96 },
        1: { x: 14, y: 58 },
        2: { x: 30, y: 66 },
        3: { x: 50, y: 74 },
        4: { x: 93, y: 88 },
        5: { x: 86, y: 58 },
        6: { x: 93, y: 94 }
      },
      {
        0: { x: 50, y: 2.5 },
        1: { x: 7, y: 82 },
        2: { x: 7, y: 88 },
        3: { x: 48, y: 42 },
        4: { x: 64, y: 46 },
        5: { x: 7, y: 76 },
        6: { x: 7, y: 70 }
      }
    );

    const p2Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 95 },
        1: { x: 14, y: 14 },
        2: { x: 33, y: 26 },
        3: { x: 50, y: 33 },
        4: { x: 93, y: 88 },
        5: { x: 83, y: 14 },
        6: { x: 93, y: 94 }
      },
      {
        0: { x: 48, y: 2.5 },
        1: { x: 7, y: 82 },
        2: { x: 7, y: 88 },
        3: { x: 44, y: 22 },
        4: { x: 68, y: 17 },
        5: { x: 7, y: 76 },
        6: { x: 7, y: 70 }
      }
    );

    const p3Tokens = buildTokensFromLayout(
      DEFAULT_ROSTERS,
      {
        0: { x: 50, y: 95 },
        1: { x: 14, y: 10 },
        2: { x: 34, y: 24 },
        3: { x: 50, y: 17.5 },
        4: { x: 93, y: 88 },
        5: { x: 82, y: 11 },
        6: { x: 93, y: 94 }
      },
      {
        0: { x: 50, y: 2.5 },
        1: { x: 7, y: 82 },
        2: { x: 7, y: 88 },
        3: { x: 39, y: 20 },
        4: { x: 66, y: 14 },
        5: { x: 7, y: 76 },
        6: { x: 7, y: 70 }
      }
    );

    return {
      id: 'play-drill-3v2-counter',
      title: 'Drills: 3v2 High-Tempo Counter & Trailer Finish',
      category: 'Drills',
      situation: '3v2 Transition Drill',
      numberingLayout: '6v6',
      defaultView: 'full',
      defaultOrientation: 'horizontal',
      pinnedToQuickDeck: false,
      tags: ['drill', '3v2', 'counter', 'trailer', 'full-pool'],
      summary:
        'Full-pool wave drill teaching spacing and decision-making in a 3v2 advantage: two wide wing sprinters stretch the defense while the middle trailer attacks the 5m pocket.',
      updatedAt: '2026-12-01T09:50:00.000Z',
      phases: [
        {
          id: 'p1-3v2-outlet',
          name: '1. GK Outlet & 3-Lane Sprint',
          durationMs: 2400,
          coachingCues:
            'W0 fires a crisp outlet to #2 pushing the left-center lane. #1 and #5 sprint wide outside the goalposts while trailer #3 builds speed up the middle pipe (sideline players wait in queue).',
          tokens: p1Tokens,
          ball: buildBallForHolder(p1Tokens, 'white-0'),
          drawings: [
            vec('d-3v2-1', 'pass', [{ x: 50, y: 96 }, { x: 30, y: 66 }], COLOR.GOLD),
            vec('d-3v2-2', 'drive', [{ x: 30, y: 66 }, { x: 33, y: 26 }], COLOR.CYAN),
            vec('d-3v2-3', 'swim', [{ x: 14, y: 58 }, { x: 14, y: 14 }], COLOR.CYAN),
            vec('d-3v2-4', 'swim', [{ x: 86, y: 58 }, { x: 83, y: 14 }], COLOR.CYAN)
          ]
        },
        {
          id: 'p2-3v2-commit',
          name: '2. Attack Top Defender & Draw Commitment',
          durationMs: 2300,
          coachingCues:
            '#2 drives inside the 6m line to force B3 to step up and commit. #1 and LH #5 hold wide at 3.5m to pin B4, leaving the center 5m slot wide open for #3.',
          tokens: p2Tokens,
          ball: buildBallForHolder(p2Tokens, 'white-2'),
          drawings: [
            vec('d-3v2-5', 'swim', [{ x: 50, y: 33 }, { x: 50, y: 17.5 }], COLOR.CYAN),
            vec('d-3v2-6', 'pass', [{ x: 33, y: 26 }, { x: 50, y: 17.5 }], COLOR.GOLD)
          ]
        },
        {
          id: 'p3-3v2-finish',
          name: '3. Trailer Touch Pass & 5m Finish',
          durationMs: 2400,
          coachingCues:
            '#2 pops a dry touch pass into #3 arriving right at 5.2m with momentum forward. Pick up smoothly and finish cross-cage before B4 recovers.',
          tokens: p3Tokens,
          ball: { x: 54.5, y: 1.2, holderTokenId: null },
          drawings: [
            vec('d-3v2-7', 'pass', [{ x: 34, y: 24 }, { x: 50, y: 17.5 }], COLOR.GOLD),
            vec('d-3v2-8', 'shot', [{ x: 50, y: 17.5 }, { x: 54.5, y: 1.2 }], COLOR.CRIMSON)
          ]
        }
      ]
    };
  })()
];
