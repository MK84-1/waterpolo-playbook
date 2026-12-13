import test from 'node:test';
import assert from 'node:assert/strict';

import {
  APP_MODES,
  DRAWING_TOOLS,
  NUMBERING_SYSTEMS,
  PLAY_CATEGORIES,
  POOL_ORIENTATIONS,
  POOL_VIEWS,
  TOKEN_LABEL_MODES,
  WORLD_AQUATICS_Y,
  getIconSvg,
  getPositionRoleShort,
  getPositionalGuides,
  mapPositionNumber
} from '../src/types/constants.js';
import { DEFAULT_ROSTERS, FORMATION_PRESETS } from '../src/data/formations.js';
import { STARTER_PLAYS } from '../src/data/starterPlays.js';
import {
  buildDrawingSvg,
  extractStepMovements,
  formatTokenLabel,
  getViewportDimensions,
  interpolatePhase,
  poolToSvg,
  svgToPool
} from '../src/utils/geometry.js';
import {
  buildPrintablePlaySheetHtml,
  exportPlaybookJson,
  loadPrefs,
  parsePlaybookJson
} from '../src/utils/storage.js';

test('Constants, numbering mapping, and icon SVG helpers provide valid definitions', () => {
  assert.deepEqual([...POOL_VIEWS], ['half', 'full']);
  assert.deepEqual([...POOL_ORIENTATIONS], ['horizontal', 'vertical']);
  assert.deepEqual([...TOKEN_LABEL_MODES], ['positional', 'cap_roster', 'ox']);
  assert.deepEqual([...NUMBERING_SYSTEMS], ['european', 'american']);
  assert.deepEqual([...APP_MODES], ['poolside', 'classroom']);
  assert.ok(DRAWING_TOOLS.includes('telestrator'));
  assert.ok(DRAWING_TOOLS.includes('laser'));
  assert.ok(PLAY_CATEGORIES.includes('6v5 Man-Up'));
  assert.ok(Math.abs(WORLD_AQUATICS_Y.HALFWAY - 50) < 0.01);
  assert.ok(getIconSvg('play').includes('<svg'));

  // European flips 1<->5 and 2<->4, preserves Point (3), Center (6), and GK (0)
  assert.equal(mapPositionNumber(1, 'european'), 5);
  assert.equal(mapPositionNumber(5, 'european'), 1);
  assert.equal(mapPositionNumber(2, 'european'), 4);
  assert.equal(mapPositionNumber(4, 'european'), 2);
  assert.equal(mapPositionNumber(3, 'european'), 3);
  assert.equal(mapPositionNumber(6, 'european'), 6);
  assert.equal(mapPositionNumber(0, 'european'), 0);
  assert.equal(mapPositionNumber(1, 'american'), 1);
  assert.equal(getPositionRoleShort(1, 'european'), '5 LW');
  assert.equal(getPositionRoleShort(5, 'european'), '1 RW');
  assert.equal(getPositionRoleShort(0, 'european'), 'GK');

  const euGuides = getPositionalGuides('european');
  const usGuides = getPositionalGuides('american');
  assert.ok(euGuides.find((g) => g.pos === 1).x > 50, 'EU #1 should sit on Right Wing');
  assert.ok(euGuides.find((g) => g.pos === 5).x < 50, 'EU #5 should sit on Left Wing');
  assert.ok(usGuides.find((g) => g.pos === 1).x < 50, 'US #1 should sit on Left Wing');
  assert.ok(usGuides.find((g) => g.pos === 5).x > 50, 'US #5 should sit on Right Wing');
});

test('All 6 formation presets create valid Water Polo phases', () => {
  assert.equal(FORMATION_PRESETS.length, 6);
  for (const preset of FORMATION_PRESETS) {
    const phase = preset.createPhase(DEFAULT_ROSTERS);
    assert.ok(phase.id);
    assert.ok(phase.name);
    assert.equal(phase.tokens.length, 14, `${preset.id} should include 7 White + 7 Blue caps`);
    assert.ok(phase.ball && typeof phase.ball.x === 'number' && typeof phase.ball.y === 'number');
    for (const tok of phase.tokens) {
      assert.ok(tok.x >= 0 && tok.x <= 100);
      assert.ok(tok.y >= 0 && tok.y <= 100);
    }
  }
});

test('All 6 starter plays have multi-phase continuity and tactical drawings', () => {
  assert.equal(STARTER_PLAYS.length, 6);
  const pinnedCount = STARTER_PLAYS.filter((p) => p.pinnedToQuickDeck).length;
  assert.ok(pinnedCount >= 4, 'At least 4 plays should be pinned to Timeout Quick-Deck');

  for (const play of STARTER_PLAYS) {
    assert.ok(play.phases.length >= 3, `${play.id} should have >= 3 phases`);
    for (const phase of play.phases) {
      assert.equal(phase.tokens.length, 14);
      assert.ok(Array.isArray(phase.drawings) && phase.drawings.length > 0);
      assert.ok(phase.coachingCues && phase.coachingCues.length > 10);
    }
  }
});

test('Geometry poolToSvg and svgToPool round-trip across all view & orientation combos', () => {
  const samplePoints = [
    { x: 10, y: 8 },
    { x: 50, y: 20 },
    { x: 88, y: 45 },
    { x: 25, y: 50 }
  ];

  for (const view of POOL_VIEWS) {
    for (const orientation of POOL_ORIENTATIONS) {
      const dims = getViewportDimensions(view, orientation);
      assert.ok(dims.width > 0 && dims.height > 0);

      for (const pt of samplePoints) {
        const svg = poolToSvg(pt.x, pt.y, view, orientation);
        const back = svgToPool(svg.svgX, svg.svgY, view, orientation);
        assert.ok(Math.abs(back.x - pt.x) < 1e-6, `x mismatch for ${view}/${orientation}`);
        assert.ok(Math.abs(back.y - pt.y) < 1e-6, `y mismatch for ${view}/${orientation}`);
      }
    }
  }
});

test('Phase interpolation smoothly animates and honors staggered movementTimings', () => {
  const play = STARTER_PLAYS[0];
  const p0 = play.phases[0];
  const p1 = play.phases[1];

  const start = interpolatePhase(p0, p1, 0);
  const mid = interpolatePhase(p0, p1, 0.5);
  const end = interpolatePhase(p0, p1, 1);

  assert.equal(start.tokens.length, 14);
  assert.equal(mid.tokens.length, 14);
  assert.equal(end.tokens.length, 14);
  assert.equal(mid.ball.x !== start.ball.x || mid.ball.y !== start.ball.y || p0.ball.x === p1.ball.x, true);

  const synthA = {
    tokens: [
      { id: 'w1', team: 'white', positionNumber: 1, capNumber: 2, x: 10, y: 20, isGoalie: false },
      { id: 'w5', team: 'white', positionNumber: 5, capNumber: 6, x: 90, y: 20, isGoalie: false }
    ],
    ball: { x: 10, y: 20, holderTokenId: 'w1' }
  };
  const synthB = {
    tokens: [
      { id: 'w1', team: 'white', positionNumber: 1, capNumber: 2, x: 40, y: 20, isGoalie: false },
      { id: 'w5', team: 'white', positionNumber: 5, capNumber: 6, x: 60, y: 20, isGoalie: false }
    ],
    ball: { x: 60, y: 20, holderTokenId: 'w5' },
    movementTimings: {
      w1: { startPct: 0, endPct: 50 },
      w5: { startPct: 50, endPct: 100 },
      ball: { startPct: 25, endPct: 75 }
    }
  };

  const atHalf = interpolatePhase(synthA, synthB, 0.5);
  const w1Half = atHalf.tokens.find((t) => t.id === 'w1');
  const w5Half = atHalf.tokens.find((t) => t.id === 'w5');
  assert.ok(Math.abs(w1Half.x - 40) < 0.01, 'Early movement [0..50%] should finish by t=0.5');
  assert.ok(Math.abs(w5Half.x - 90) < 0.01, 'Late movement [50..100%] should not start before t=0.5');
  assert.ok(Math.abs(atHalf.ball.x - 65) < 0.01, 'Mid-timed ball should be halfway from holder w1(40) to w5(90) at t=0.5');

  const extracted = extractStepMovements(synthA, synthB, DEFAULT_ROSTERS, 'ox', 'european');
  assert.ok(extracted.ballMovement);
  assert.equal(extracted.ballMovement.startPct, 25);
  assert.equal(extracted.ballMovement.endPct, 75);
  assert.equal(extracted.tokenMovements.length, 2);
  const firstMove = extracted.tokenMovements.find((m) => m.key === 'w1');
  assert.equal(firstMove.primaryLabel, 'O');
  assert.equal(firstMove.subscriptLabel, '5');
  assert.equal(firstMove.startPct, 0);
  assert.equal(firstMove.endPct, 50);
});

test('Drawing SVG builders and EU/US token label formatting (including O/X subscripts) work cleanly', () => {
  const pts = [
    { svgX: 100, svgY: 200 },
    { svgX: 300, svgY: 140 }
  ];
  for (const type of ['swim', 'pass', 'drive', 'screen', 'shot', 'zone']) {
    const markup = buildDrawingSvg(type, pts, '#fbbf24', `test-${type}`, false);
    assert.ok(markup.length > 10, `Expected non-empty SVG for ${type}`);
  }

  const sampleTok = { team: 'white', isGoalie: false, positionNumber: 4, capNumber: 8, name: 'Zalánki' };
  const blueWing = { team: 'blue', isGoalie: false, positionNumber: 1, capNumber: 2, name: 'Defender' };
  const whiteGk = { team: 'white', isGoalie: true, positionNumber: 0, capNumber: 1, name: 'Vogel' };

  // Default European system (pos 4 -> 2 Right Flat; pos 1 -> 5 Left Wing)
  assert.deepEqual(formatTokenLabel(sampleTok, 'positional', DEFAULT_ROSTERS), {
    primary: '2',
    subscript: '',
    secondary: ''
  });
  assert.deepEqual(formatTokenLabel(sampleTok, 'cap_roster', DEFAULT_ROSTERS), {
    primary: '8',
    subscript: '',
    secondary: 'Zalánki'
  });
  assert.deepEqual(formatTokenLabel(sampleTok, 'ox', DEFAULT_ROSTERS), {
    primary: 'O',
    subscript: '2',
    secondary: ''
  });
  assert.deepEqual(formatTokenLabel(blueWing, 'ox', DEFAULT_ROSTERS), {
    primary: 'X',
    subscript: '5',
    secondary: ''
  });
  assert.deepEqual(formatTokenLabel(whiteGk, 'ox', DEFAULT_ROSTERS), {
    primary: 'O',
    subscript: 'G',
    secondary: ''
  });

  // Explicit American system
  assert.deepEqual(formatTokenLabel(sampleTok, 'positional', DEFAULT_ROSTERS, 'american'), {
    primary: '4',
    subscript: '',
    secondary: ''
  });
  assert.deepEqual(formatTokenLabel(sampleTok, 'ox', DEFAULT_ROSTERS, 'american'), {
    primary: 'O',
    subscript: '4',
    secondary: ''
  });
});

test('Storage JSON export/import round-trips prefs/timings and printable sheet renders SVG storyboard', () => {
  assert.equal(loadPrefs().numberingSystem, 'european');

  const json = exportPlaybookJson(STARTER_PLAYS, DEFAULT_ROSTERS);
  const parsed = parsePlaybookJson(json);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.plays.length, STARTER_PLAYS.length);
  assert.equal(parsed.rosters.white.length, 7);
  assert.ok(parsed.plays[0].phases[1].movementTimings, 'movementTimings should survive JSON round-trip');

  const htmlEu = buildPrintablePlaySheetHtml(STARTER_PLAYS[0], DEFAULT_ROSTERS, 'european');
  assert.ok(htmlEu.includes('<svg'));
  assert.ok(htmlEu.includes('EU 1–6'));
  assert.ok(htmlEu.includes('6v5 Man-Up: 4-2 Overload &amp; Backdoor Post Pass'));

  const htmlUs = buildPrintablePlaySheetHtml(STARTER_PLAYS[0], DEFAULT_ROSTERS, 'american');
  assert.ok(htmlUs.includes('US 1–6'));
});

