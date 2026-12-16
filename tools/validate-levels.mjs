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
check(levels.length === 120, `Expected exactly 120 levels, found ${levels.length}`);

const names = new Set();
for (let i = 0; i < levels.length; i += 1) {
  const level = levels[i];
  const label = `Level ${level && level.id}`;
  check(level.id === i + 1, `${label}: ids must be consecutive from 1`);
  check(typeof level.name === 'string' && level.name.length > 0, `${label}: missing name`);
  check(!names.has(level.name), `${label}: duplicate name ${level.name}`);
  names.add(level.name);
  check(Array.isArray(level.colors), `${label}: missing colour list`);
  if (level.id <= 2) {
    check(level.colors.length === 2, `${label}: levels 1-2 should use 2 colours`);
  } else if (level.id <= 4) {
    check(level.colors.length === 3, `${label}: levels 3-4 should use 3 colours`);
  } else if (level.id <= 8) {
    check(level.colors.length === 4, `${label}: levels 5-8 should use 4 colours`);
  } else if (level.id <= 45) {
    check(level.colors.length === 5, `${label}: levels 9-45 should use 5 colours`);
  } else {
    check(level.colors.length === 6, `${label}: levels 46+ should use 6 colours`);
  }

  const difficulty = level.id % 10 === 0 ? 'boss' : level.id % 5 === 0 ? 'hard' : 'normal';
  check(level.difficulty === difficulty, `${label}: difficulty should be ${difficulty}`);
  check(typeof level.difficulty === 'string', `${label}: missing difficulty tag`);

  const validation = L.validateLevelData(level);
  check(validation.ok, `${label}: ${validation.errors.join('; ')}`);
  check(Array.isArray(level.boxQueue) && level.boxQueue.length >= 2, `${label}: needs a toolbox queue`);

  const ctx = L.buildLevel(level);
  const initial = L.freshState(ctx);
  const exposed = L.exposedScrews(ctx, initial);
  check(ctx.screws.length > 0, `${label}: no bolts`);
  check(exposed.length >= 2, `${label}: need at least two visible bolts at start`);
  check(initial.dock.length === 0, `${label}: dock must start empty`);
  check(L.statusFor(ctx, initial) === 'playing', `${label}: must start in a playable state`);

  let iceCount = 0;
  let mysteryCount = 0;
  let lockCount = 0;
  let bombCount = 0;
  for (const screw of ctx.screws) {
    if (screw.ice > 0) iceCount += 1;
    if (screw.mystery) mysteryCount += 1;
    if (screw.lockedBy != null) lockCount += 1;
    if (screw.bombLimit != null) bombCount += 1;
  }
  if (level.id < 6) check(iceCount === 0, `${label}: ice should start at level 6`);
  else check(iceCount >= 1, `${label}: needs at least one ice bolt`);
  if (level.id < 12) check(mysteryCount === 0, `${label}: mystery should start at level 12`);
  else check(mysteryCount >= 1, `${label}: needs at least one mystery bolt`);
  if (level.id < 20) check(lockCount === 0, `${label}: locks should start at level 20`);
  else check(lockCount >= 1, `${label}: needs at least one locked bolt`);
  if (level.id < 30) {
    check(bombCount === 0, `${label}: bombs should start at level 30`);
  } else if (level.id <= 70) {
    if (difficulty === 'normal') check(bombCount === 0, `${label}: normal levels should not have bombs`);
    else check(bombCount >= 1, `${label}: hard/boss levels need at least one bomb`);
  } else {
    check(bombCount >= 1, `${label}: late levels need at least one bomb`);
  }

  for (const plate of ctx.plates) {
    const box = L.plateBounds(plate);
    check(box.left >= 20 && box.right <= 700, `${label}: plate out of horizontal bounds`);
    check(box.top >= 262 && box.bottom <= 952, `${label}: plate out of vertical bounds`);
  }

  const solved = L.solve(ctx, initial, {
    // L65/L96/L107 need up to ~140k nodes; 30s avoids false negatives on a
    // loaded machine while a genuine failure still stops quickly.
    nodeLimit: 1000000,
    timeLimitMs: 30000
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
