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
check(data && data.version === 2, 'levels.js must use the version 2 data format');
const levels = data.levels || [];
check(levels.length >= 100, `Expected at least 100 levels, found ${levels.length}`);

const names = new Set();
for (let i = 0; i < levels.length; i += 1) {
  const level = levels[i];
  const label = `Level ${level && level.id}`;
  check(level.id === i + 1, `${label}: ids must be consecutive from 1`);
  check(typeof level.name === 'string' && level.name.length > 0, `${label}: missing name`);
  check(!names.has(level.name), `${label}: duplicate name ${level.name}`);
  names.add(level.name);
  check(Array.isArray(level.colors), `${label}: missing colour list`);
  check(level.id > 3 || level.colors.length === 2, `${label}: levels 1-3 should use 2 colours`);
  if (level.id > 3 && level.id <= 10) {
    check(level.colors.length >= 3 && level.colors.length <= 4, `${label}: levels 4-10 should use 3-4 colours`);
  }
  if (level.id > 10) {
    check(level.colors.length <= 6, `${label}: levels 11+ must use at most 6 colours`);
  }

  const validation = L.validateLevelData(level);
  check(validation.ok, `${label}: ${validation.errors.join('; ')}`);
  check(Array.isArray(level.boxQueue) && level.boxQueue.length >= 2, `${label}: needs a toolbox queue`);

  const ctx = L.buildLevel(level);
  const initial = L.freshState(ctx);
  const exposed = L.exposedScrews(ctx, initial.removed);
  check(ctx.screws.length > 0, `${label}: no bolts`);
  check(exposed.length >= 2, `${label}: need at least two visible bolts at start`);
  check(initial.dock.length === 0, `${label}: dock must start empty`);
  check(L.statusFor(ctx, initial) === 'playing', `${label}: must start in a playable state`);

  for (const plate of ctx.plates) {
    const box = L.plateBounds(plate);
    check(box.left >= 20 && box.right <= 700, `${label}: plate out of horizontal bounds`);
    check(box.top >= 262 && box.bottom <= 952, `${label}: plate out of vertical bounds`);
  }

  const solved = L.solve(ctx, initial, {
    nodeLimit: 500000,
    timeLimitMs: 8000
  });
  check(solved.found, `${label}: solver could not find a solution`);
  if (!solved.found) continue;
  check(solved.solution.length === ctx.screws.length, `${label}: solver path should use every bolt`);

  let state = initial;
  for (const index of solved.solution) {
    const result = L.applyMove(ctx, state, index);
    check(!!result, `${label}: solver used an illegal move at bolt ${index}`);
    if (!result) break;
    state = result.state;
  }
  check(L.statusFor(ctx, state) === 'won', `${label}: replayed solution did not finish`);
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log(`OK: ${levels.length} levels validated, each with a solver-checked solution.`);
