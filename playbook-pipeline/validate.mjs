#!/usr/bin/env node
/**
 * Validate AquaTactics play JSON files before the coach imports them.
 *
 * Usage: node playbook-pipeline/validate.mjs <file.json> [more.json ...]
 *
 * Runs the app's own import parser (parsePlaybookJson) and then stricter checks that the
 * parser does not enforce but that a usable play needs.
 */
import { readFileSync } from 'node:fs';
import { parsePlaybookJson } from '../src/utils/storage.js';
import { PLAY_CATEGORIES } from '../src/types/constants.js';

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Usage: node playbook-pipeline/validate.mjs <file.json> [...]');
  process.exit(2);
}

const EXPECTED_IDS = [
  ...[0, 1, 2, 3, 4, 5, 6].map((n) => `white-${n}`),
  ...[0, 1, 2, 3, 4, 5, 6].map((n) => `blue-${n}`)
];
const DRAW_TYPES = new Set(['swim', 'pass', 'drive', 'screen', 'shot', 'zone']);

let failed = false;

for (const file of files) {
  const errors = [];
  const warnings = [];
  let raw;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    console.log(`FAIL ${file}\n  - cannot read/parse: ${err.message}`);
    failed = true;
    continue;
  }

  const res = parsePlaybookJson(JSON.stringify(raw));
  if (!res.ok) {
    console.log(`FAIL ${file}\n  - app import parser rejected it: ${res.error}`);
    failed = true;
    continue;
  }

  const rawPlays = Array.isArray(raw) ? raw : Array.isArray(raw.plays) ? raw.plays : [raw];
  if (rawPlays.length !== res.plays.length) {
    errors.push(`${rawPlays.length - res.plays.length} play(s) were dropped by the import parser`);
  }

  const seenIds = new Set();
  for (const play of rawPlays) {
    const tag = `[${play.id || play.title}]`;
    if (seenIds.has(play.id)) errors.push(`${tag} duplicate play id`);
    seenIds.add(play.id);
    if (!play.id || !/^[a-z0-9-]+$/.test(play.id)) errors.push(`${tag} id must be kebab-case`);
    if (!play.title) errors.push(`${tag} missing title`);
    if (!PLAY_CATEGORIES.includes(play.category) || play.category === 'All') {
      errors.push(`${tag} category "${play.category}" is not one of the app's categories`);
    }
    if (!play.summary) warnings.push(`${tag} no summary`);
    if (!Array.isArray(play.phases) || play.phases.length === 0) {
      errors.push(`${tag} no phases`);
      continue;
    }
    if (play.phases.length > 10) warnings.push(`${tag} ${play.phases.length} phases is a lot`);

    play.phases.forEach((ph, i) => {
      const p = `${tag} phase ${i + 1}`;
      const ids = (ph.tokens || []).map((t) => t.id);
      const missing = EXPECTED_IDS.filter((id) => !ids.includes(id));
      const extra = ids.filter((id) => !EXPECTED_IDS.includes(id));
      if (missing.length) errors.push(`${p} missing tokens: ${missing.join(', ')}`);
      if (extra.length) errors.push(`${p} unexpected tokens: ${extra.join(', ')}`);
      if (new Set(ids).size !== ids.length) errors.push(`${p} duplicate token ids`);

      for (const t of ph.tokens || []) {
        for (const k of ['x', 'y']) {
          if (!Number.isFinite(t[k]) || t[k] < 0 || t[k] > 100) {
            errors.push(`${p} ${t.id}.${k}=${t[k]} out of 0..100`);
          }
        }
        const expectedTeam = t.id?.split('-')[0];
        if (t.team !== expectedTeam) errors.push(`${p} ${t.id} team "${t.team}" mismatch`);
        if (Number(t.id?.split('-')[1]) !== t.positionNumber) {
          errors.push(`${p} ${t.id} positionNumber ${t.positionNumber} does not match id`);
        }
        if ((t.positionNumber === 0) !== Boolean(t.isGoalie)) errors.push(`${p} ${t.id} isGoalie wrong`);
      }

      const holder = ph.ball?.holderTokenId;
      if (holder) {
        const h = (ph.tokens || []).find((t) => t.id === holder);
        if (!h) errors.push(`${p} ball holder ${holder} not on the pool`);
        else if (Math.hypot(h.x - ph.ball.x, h.y - ph.ball.y) > 3) {
          warnings.push(`${p} ball is not at its holder ${holder}`);
        }
      }

      for (const d of ph.drawings || []) {
        if (!DRAW_TYPES.has(d.type)) errors.push(`${p} drawing ${d.id} bad type "${d.type}"`);
        if (!Array.isArray(d.points) || d.points.length < 2) errors.push(`${p} drawing ${d.id} needs >= 2 points`);
      }
      if (!ph.coachingCues) warnings.push(`${p} no coaching cue`);
      if (!ph.drawings?.length && i < play.phases.length - 1) warnings.push(`${p} no drawings`);
    });

    // Excluded players should stay excluded across a man-up/down play.
    const excl = (ph) => (ph.tokens || []).filter((t) => t.isExcluded).map((t) => t.id).sort().join(',');
    const first = excl(play.phases[0]);
    if (play.phases.some((ph) => excl(ph) !== first)) warnings.push(`${tag} excluded players change between phases`);
    if ((play.category === "6v5 Man-Up" || play.category === "5v6 Man-Down") && !first) {
      errors.push(`${tag} man-up/man-down play has no excluded player`);
    }
  }

  if (errors.length) failed = true;
  console.log(`${errors.length ? 'FAIL' : 'PASS'} ${file} (${rawPlays.length} play(s))`);
  errors.forEach((e) => console.log(`  ERROR ${e}`));
  warnings.forEach((w) => console.log(`  warn  ${w}`));
}

process.exit(failed ? 1 : 0);
