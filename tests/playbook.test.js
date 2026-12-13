import test from 'node:test';
import assert from 'node:assert/strict';

import {
  APP_MODES,
  DRAWING_TOOLS,
  PLAY_CATEGORIES,
  POOL_ORIENTATIONS,
  POOL_VIEWS,
  TOKEN_LABEL_MODES,
  WORLD_AQUATICS_Y,
  getIconSvg
} from '../src/types/constants.js';
import { DEFAULT_ROSTERS, FORMATION_PRESETS } from '../src/data/formations.js';
import { STARTER_PLAYS } from '../src/data/starterPlays.js';
import {
  buildDrawingSvg,
  formatTokenLabel,
  getViewportDimensions,
  interpolatePhase,
  poolToSvg,
  svgToPool
} from '../src/utils/geometry.js';
import {
  buildPrintablePlaySheetHtml,
  exportPlaybookJson,
  parsePlaybookJson
} from '../src/utils/storage.js';

test('Constants and icon SVG helper provide valid definitions', () => {
  assert.deepEqual([...POOL_VIEWS], ['half', 'full']);
  assert.deepEqual([...POOL_ORIENTATIONS], ['horizontal', 'vertical']);
  assert.deepEqual([...TOKEN_LABEL_MODES], ['positional', 'cap_roster', 'ox']);
  assert.deepEqual([...APP_MODES], ['poolside', 'classroom']);
  assert.ok(DRAWING_TOOLS.includes('telestrator'));
  assert.ok(DRAWING_TOOLS.includes('laser'));
  assert.ok(PLAY_CATEGORIES.includes('6v5 Man-Up'));
  assert.ok(Math.abs(WORLD_AQUATICS_Y.HALFWAY - 50) < 0.01);
  assert.ok(getIconSvg('play').includes('<svg'));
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

test('Phase interpolation smoothly animates tokens and ball', () => {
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
});

test('Drawing SVG builders and token label formatting work cleanly', () => {
  const pts = [
    { svgX: 100, svgY: 200 },
    { svgX: 300, svgY: 140 }
  ];
  for (const type of ['swim', 'pass', 'drive', 'screen', 'shot', 'zone']) {
    const markup = buildDrawingSvg(type, pts, '#fbbf24', `test-${type}`, false);
    assert.ok(markup.length > 10, `Expected non-empty SVG for ${type}`);
  }

  const sampleTok = { team: 'white', isGoalie: false, positionNumber: 4, capNumber: 8, name: 'Zalánki' };
  assert.deepEqual(formatTokenLabel(sampleTok, 'positional', DEFAULT_ROSTERS), { primary: '4', secondary: '' });
  assert.deepEqual(formatTokenLabel(sampleTok, 'cap_roster', DEFAULT_ROSTERS), { primary: '8', secondary: 'Zalánki' });
  assert.deepEqual(formatTokenLabel(sampleTok, 'ox', DEFAULT_ROSTERS), { primary: 'O4', secondary: '' });
});

test('Storage JSON export/import round-trips and printable sheet renders SVG storyboard', () => {
  const json = exportPlaybookJson(STARTER_PLAYS, DEFAULT_ROSTERS);
  const parsed = parsePlaybookJson(json);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.plays.length, STARTER_PLAYS.length);
  assert.equal(parsed.rosters.white.length, 7);

  const html = buildPrintablePlaySheetHtml(STARTER_PLAYS[0], DEFAULT_ROSTERS);
  assert.ok(html.includes('<svg'));
  assert.ok(html.includes('6v5 Man-Up: 4-2 Overload &amp; Backdoor Post Pass'));
});
