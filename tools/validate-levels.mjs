/*
 * Level-file validation for CI or a quick manual check.
 * Run: node tools/validate-levels.mjs
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../game/js/logic.js');
const data = require('../game/js/levels.js');

let failures = 0;

function check(condition, message) {
  if (!condition) {
    failures += 1;
    console.error(`FAIL: ${message}`);
  }
}

check(data && Array.isArray(data.levels), 'levels.js must export an array of levels');
const levels = data.levels || [];
check(levels.length >= 24, `Expected at least 24 levels, found ${levels.length}`);

const names = new Set();
for (let i = 0; i < levels.length; i += 1) {
  const level = levels[i];
  const label = `Level ${level && level.id}`;
  check(level.id === i + 1, `${label}: ids must be consecutive from 1`);
  check(!names.has(level.name), `${label}: duplicate name ${level.name}`);
  names.add(level.name);
  check(typeof level.name === 'string' && level.name.length > 0, `${label}: missing name`);
  check([3, 4].includes(level.boxSlots), `${label}: boxSlots should be 3 or 4`);
  check(Array.isArray(level.colors) && level.colors.length >= 3, `${label}: needs at least 3 colours`);
  check(level.boxSlots < level.colors.length || level.id <= 4, `${label}: early levels can be warm-ups; later levels should squeeze`);

  const ctx = L.buildLevel(level);
  const initial = L.freshRemoved(ctx);
  const exposed = L.exposedScrews(ctx, initial);
  check(ctx.screws.length > 0, `${label}: no bolts`);
  check(exposed.length >= 2, `${label}: need at least two visible bolts at start`);
  check(L.hasAnyLegalMove(ctx, initial, L.freshBoxes(level.boxSlots)), `${label}: no legal first move`);

  const solved = L.solve(ctx, initial, L.freshBoxes(level.boxSlots), {
    nodeLimit: 300000,
    timeLimitMs: 6000
  });
  check(solved.found, `${label}: solver could not find a solution`);

  let boxes = L.freshBoxes(level.boxSlots);
  let removed = initial;
  for (const index of solved.solution || []) {
    const next = L.nextStateForMove(ctx, removed, boxes, index);
    check(!!next, `${label}: solver used an illegal move at bolt ${index}`);
    if (!next) break;
    removed = next.removed;
    boxes = next.boxes;
  }
  check(L.allScrewsRemoved(removed), `${label}: replayed solution did not finish`);
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log(`OK: ${levels.length} levels validated, each with a solver-checked solution.`);
