'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../game/js/logic.js');
const LEVEL_DATA = require('../game/js/levels.js');

function bar(y, colors) {
  return {
    type: 'bar',
    x: 360,
    y,
    w: 240,
    h: 80,
    rot: 0,
    radius: 40,
    tint: 0,
    screws: colors.map((color, index) => ({
      x: 40 + index * 80,
      y: 40,
      color
    }))
  };
}

function makeLevel(boxQueue, colorBars, options) {
  const plates = colorBars.map((colors, index) => {
    const plate = bar(220 + index * 130, colors);
    plate.tint = index % L.PLATE_TINTS.length;
    return plate;
  });
  const colors = [...new Set(colorBars.flat())];
  return {
    id: 1,
    name: 'Test level',
    colors,
    boxQueue,
    plates,
    ...(options || {})
  };
}

function makeOcclusionLevel() {
  return {
    id: 1,
    name: 'Occlusion test',
    colors: ['coral', 'amber', 'teal'],
    boxQueue: ['amber', 'coral'],
    plates: [
      {
        x: 300, y: 400, w: 220, h: 70, rot: 0, radius: 35, tint: 0,
        screws: [
          { x: 40, y: 35, color: 'coral' },
          { x: 110, y: 35, color: 'amber' },
          { x: 180, y: 35, color: 'teal' }
        ]
      },
      {
        x: 300, y: 400, w: 180, h: 70, rot: 0, radius: 35, tint: 1,
        screws: [
          { x: 40, y: 35, color: 'amber' },
          { x: 140, y: 35, color: 'coral' }
        ]
      }
    ]
  };
}

test('buildLevel flattens bolts and records which higher plates cover each bolt', () => {
  const ctx = L.buildLevel(makeOcclusionLevel());
  assert.equal(ctx.screws.length, 5);
  assert.deepEqual(ctx.covers[0], [1]);
  assert.deepEqual(ctx.covers[1], [1]);
  assert.deepEqual(ctx.covers[2], [1]);
  assert.deepEqual(ctx.covers[3], []);
  assert.deepEqual(ctx.covers[4], []);
});

test('exposure follows the glass stack and a cleared plate drops', () => {
  const ctx = L.buildLevel(makeOcclusionLevel());
  let state = L.freshState(ctx);
  const topIndices = ctx.plateScrewIndices[1];
  assert.equal(L.isExposed(ctx, topIndices[0], state.removed), true);
  assert.equal(L.isExposed(ctx, 0, state.removed), false);

  const first = L.applyMove(ctx, state, topIndices[0]);
  assert.ok(first);
  assert.equal(first.destination, 'box');
  assert.equal(L.isExposed(ctx, 0, first.state.removed), false);

  const second = L.applyMove(ctx, first.state, topIndices[1]);
  assert.ok(second);
  assert.deepEqual(second.droppedPlates, [1]);
  assert.equal(L.plateIsCleared(ctx, 1, second.state.removed), true);
  assert.equal(L.isExposed(ctx, 0, second.state.removed), true);
});

test('two toolboxes are open at once and the queue order is respected', () => {
  const ctx = L.buildLevel(makeLevel(
    ['coral', 'lime', 'coral', 'teal'],
    [['coral', 'coral', 'coral'], ['lime', 'lime', 'lime'], ['coral', 'coral', 'coral'], ['teal', 'teal', 'teal']]
  ));
  const state = L.freshState(ctx);
  const active = L.activeBoxes(ctx, state);
  assert.equal(active.length, 2);
  assert.deepEqual(active.map((box) => box.color), ['coral', 'lime']);
  assert.deepEqual(L.nextBoxIndices(ctx, state, 3).map((i) => ctx.boxQueue[i]), ['coral', 'teal']);
});

test('non-matching bolts wait in the dock and jump into a matching new toolbox', () => {
  const ctx = L.buildLevel(makeLevel(
    ['coral', 'lime', 'teal'],
    [['coral', 'coral', 'coral'], ['lime', 'lime', 'lime'], ['teal', 'teal', 'teal']]
  ));
  let state = L.freshState(ctx);
  const tealIndex = ctx.screws.findIndex((s) => s.color === 'teal');
  let result = L.applyMove(ctx, state, tealIndex);
  assert.equal(result.destination, 'dock');
  assert.deepEqual(result.state.dock, ['teal']);
  assert.equal(result.state.boxCounts[2], 0);
  state = result.state;

  const coralIndices = ctx.screws
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.color === 'coral')
    .map(({ i }) => i);
  for (const index of coralIndices.slice(0, 3)) {
    result = L.applyMove(ctx, state, index);
    assert.ok(result);
    assert.equal(result.destination, 'box');
    state = result.state;
  }
  // Coral's box completed, so teal's box is now open and the docked teal jumped in.
  assert.equal(state.boxCounts[0], 3);
  assert.equal(state.boxCounts[2], 1);
  assert.deepEqual(state.dock, []);
  assert.ok(result.completedBoxes.includes(0));
});

test('a box completing out of order lets the next toolbox open without skipping the first', () => {
  const ctx = L.buildLevel(makeLevel(
    ['coral', 'lime', 'coral', 'teal'],
    [['coral', 'coral', 'coral'], ['lime', 'lime', 'lime'], ['coral', 'coral', 'coral'], ['teal', 'teal', 'teal']]
  ));
  let state = L.freshState(ctx);
  const limeIndices = ctx.screws
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.color === 'lime')
    .map(({ i }) => i);
  for (const index of limeIndices) {
    const result = L.applyMove(ctx, state, index);
    assert.ok(result);
    state = result.state;
  }
  assert.equal(state.boxCounts[1], 3);
  const active = L.activeBoxes(ctx, state);
  assert.deepEqual(active.map((box) => box.index), [0, 2]);
  assert.deepEqual(active.map((box) => box.color), ['coral', 'coral']);
});

test('filling the dock fails the level and a 6th rewarded hole gives one more slot', () => {
  const level = makeLevel(
    ['coral', 'lime'],
    [
      ['teal', 'teal', 'teal', 'teal'],
      ['teal', 'teal', 'teal']
    ]
  );
  const ctx = L.buildLevel(level);
  let state = L.freshState(ctx);
  const tealIndices = ctx.screws.map((s, i) => (s.color === 'teal' ? i : -1)).filter((i) => i >= 0);
  let result = null;
  for (const index of tealIndices.slice(0, 4)) {
    result = L.applyMove(ctx, state, index);
    assert.ok(result);
    state = result.state;
  }
  assert.equal(state.dock.length, 4);
  assert.equal(result.status, 'playing');
  result = L.applyMove(ctx, state, tealIndices[4]);
  assert.equal(result.status, 'failed');
  assert.equal(result.state.dock.length, 5);
  assert.equal(L.applyMove(ctx, result.state, tealIndices[5]), null);

  let spacious = L.freshState(ctx, { capacity: 6 });
  for (const index of tealIndices.slice(0, 5)) {
    result = L.applyMove(ctx, spacious, index);
    assert.ok(result);
    spacious = result.state;
  }
  assert.equal(spacious.dock.length, 5);
  assert.equal(L.statusFor(ctx, spacious), 'playing');
  result = L.applyMove(ctx, spacious, tealIndices[5]);
  assert.equal(result.status, 'failed');
});

test('a move that clears the board wins even when it fills the last dock hole', () => {
  const ctx = L.buildLevel(makeLevel(
    ['coral', 'lime'],
    [
      ['teal', 'teal', 'teal', 'teal'],
      ['teal']
    ]
  ));
  let state = L.freshState(ctx);
  const indices = ctx.screws.map((s, i) => i);
  let result = null;
  for (const index of indices) {
    result = L.applyMove(ctx, state, index);
    assert.ok(result);
    state = result.state;
  }
  assert.equal(L.allScrewsRemoved(state.removed), true);
  assert.equal(state.dock.length, 5);
  assert.equal(L.statusFor(ctx, state), 'won');
  assert.equal(result.status, 'won');
});

test('solver finds a valid no-ad path for every shipped level', () => {
  for (const level of LEVEL_DATA.levels) {
    const ctx = L.buildLevel(level);
    const initial = L.freshState(ctx);
    const solved = L.solve(ctx, initial, {
      nodeLimit: 500000,
      timeLimitMs: 8000
    });
    assert.equal(solved.found, true, `Level ${level.id} (${level.name}) must be solvable`);
    assert.equal(solved.solution.length, ctx.screws.length, `Level ${level.id}: solution should use every bolt`);

    let state = initial;
    for (const screwIndex of solved.solution) {
      const result = L.applyMove(ctx, state, screwIndex);
      assert.ok(result, `Level ${level.id}: solver used a blocked move at bolt ${screwIndex}`);
      state = result.state;
    }
    assert.equal(L.statusFor(ctx, state), 'won', `Level ${level.id}: solution should finish the board`);
  }
});

test('every shipped level follows the new level curve and validation rules', () => {
  assert.ok(LEVEL_DATA.levels.length >= 100, 'The release set needs 100+ levels');
  assert.equal(LEVEL_DATA.version, 2);
  const ids = new Set();
  for (const level of LEVEL_DATA.levels) {
    assert.ok(!ids.has(level.id), `Duplicate level id ${level.id}`);
    ids.add(level.id);
    const validation = L.validateLevelData(level);
    assert.equal(validation.ok, true, `Level ${level.id}: ${validation.errors.join('; ')}`);

    const ctx = L.buildLevel(level);
    assert.ok(ctx.screws.length >= 9, `Level ${level.id} should have enough bolts`);
    assert.ok(level.boxQueue.length >= level.colors.length, `Level ${level.id}: need one box per colour`);

    if (level.id <= 3) {
      assert.equal(level.colors.length, 2, `Level ${level.id} should use 2 colours`);
    } else if (level.id <= 10) {
      assert.ok(level.colors.length >= 3 && level.colors.length <= 4, `Level ${level.id} should use 3-4 colours`);
    } else {
      assert.ok(level.colors.length <= 6, `Level ${level.id} should use at most 6 colours`);
    }

    const used = new Set(ctx.screws.map((screw) => screw.color));
    assert.equal(used.size, level.colors.length, `Level ${level.id}: colour list mismatch`);
    for (const color of used) {
      assert.ok(L.COLOR_BY_ID[color], `Level ${level.id}: unknown colour ${color}`);
    }

    for (const plate of ctx.plates) {
      const box = L.plateBounds(plate);
      assert.ok(box.left >= 20 && box.right <= 700, `Level ${level.id}: plate out of horizontal bounds`);
      assert.ok(box.top >= 262 && box.bottom <= 952, `Level ${level.id}: plate out of vertical bounds`);
    }
  }
});

test('every shipped level keeps bolt heads at least 52px apart', () => {
  for (const level of LEVEL_DATA.levels) {
    const ctx = L.buildLevel(level);
    for (let a = 0; a < ctx.screws.length; a += 1) {
      for (let b = a + 1; b < ctx.screws.length; b += 1) {
        const distance = Math.hypot(
          ctx.screws[a].wx - ctx.screws[b].wx,
          ctx.screws[a].wy - ctx.screws[b].wy
        );
        assert.ok(
          distance >= 52 - 1e-6,
          `Level ${level.id}: bolts ${a} and ${b} are only ${distance.toFixed(1)}px apart`
        );
      }
    }
  }
});

test('validateLevelData rejects a queue that does not match the bolt counts', () => {
  const bad = makeLevel(['coral', 'lime'], [
    ['coral', 'coral', 'coral'],
    ['lime', 'lime', 'lime'],
    ['teal', 'teal', 'teal']
  ]);
  assert.equal(L.validateLevelData(bad).ok, false);
  const bad2 = makeLevel(['coral', 'coral'], [
    ['coral', 'coral', 'coral'],
    ['lime', 'lime', 'lime']
  ]);
  assert.equal(L.validateLevelData(bad2).ok, false);
});

test('bolt occlusion uses the full circle, including rim-only overlaps', () => {
  // The lower bolt centre is 25px beyond the upper plate's right edge, so the
  // old point-only test called it exposed. Its 23px head (+3px clearance)
  // touches the plate, so it must stay locked.
  const level = {
    id: 99,
    name: 'Rim overlap',
    colors: ['coral', 'amber'],
    boxQueue: ['coral', 'amber'],
    plates: [
      {
        x: 360, y: 400, w: 200, h: 80, rot: 0, radius: 40, tint: 0,
        screws: [{ x: 165, y: 40, color: 'coral' }]
      },
      {
        x: 300, y: 400, w: 200, h: 80, rot: 0, radius: 40, tint: 1,
        screws: [{ x: 100, y: 40, color: 'amber' }]
      }
    ]
  };
  const ctx = L.buildLevel(level);
  assert.equal(L.BOLT_RADIUS, 23);
  assert.equal(L.BOLT_OCCLUSION_RADIUS, 26);
  assert.equal(L.pointInPlate(ctx.plates[1], 425, 400), false);
  assert.equal(L.circleIntersectsPlate(ctx.plates[1], 425, 400, L.BOLT_OCCLUSION_RADIUS), true);
  assert.equal(L.circleIntersectsPlate(ctx.plates[1], 427, 400, L.BOLT_OCCLUSION_RADIUS), false);
  assert.deepEqual(ctx.covers[0], [1]);
  assert.equal(L.isExposed(ctx, 0, L.freshState(ctx).removed), false);
});

test('freed plates swing from their last pin, then fall and exit', () => {
  const P = require('../game/js/physics.js');
  assert.equal(P.isSupported(), true);
  const level = {
    id: 100,
    name: 'Physics smoke',
    colors: ['coral'],
    boxQueue: ['coral'],
    plates: [
      {
        x: 360, y: 400, w: 240, h: 80, rot: 0, radius: 40, tint: 0,
        screws: [
          { x: 40, y: 40, color: 'coral' },
          { x: 120, y: 40, color: 'coral' },
          { x: 200, y: 40, color: 'coral' }
        ]
      }
    ]
  };
  const ctx = L.buildLevel(level);
  const state = L.freshState(ctx);
  let exited = 0;
  const ready = P.initBoard(ctx, state, {
    autoStart: false,
    onFrame() {},
    onPlateExited(plateIndex) {
      if (plateIndex === 0) exited += 1;
    },
    onCollision() {}
  });
  assert.equal(ready, true);
  assert.equal(P.getDebugState().constraints, 3);

  // Two or more pins: the plate is rigidly held and must not drift.
  for (let i = 0; i < 120; i += 1) P.step(1000 / 60);
  assert.ok(Math.abs(P.getPlateBody(0).angle) < 0.001, 'rigid plate must stay still');

  // Remove two pins. The plate must now hang from the one remaining pin.
  assert.equal(P.removeBolt(1), true);
  assert.equal(P.removeBolt(2), true);
  assert.equal(P.getDebugState().plates[0].pinCount, 1);
  for (let i = 0; i < 150; i += 1) P.step(1000 / 60);
  assert.ok(Math.abs(P.getPlateBody(0).angle) > 0.2, 'one-pin plate must swing');

  // Remove the final pin: gravity takes the plate below the board.
  assert.equal(P.removeBolt(0), true);
  assert.equal(P.getDebugState().plates[0].falling, true);
  for (let i = 0; i < 600 && !exited; i += 1) P.step(1000 / 60);
  assert.equal(exited, 1);
  assert.equal(P.getDebugState().plates[0].exited, true);

  P.destroy();
  assert.equal(P.isActive(), false);
});

test('a falling cleared plate lands on a lower plate instead of passing through', () => {
  const P = require('../game/js/physics.js');
  const makeBar = (y, color) => ({
    x: 360, y, w: 220, h: 70, rot: 0, radius: 35, tint: 0,
    screws: [
      { x: 40, y: 35, color },
      { x: 180, y: 35, color }
    ]
  });
  const level = {
    id: 101,
    name: 'Collision smoke',
    colors: ['coral', 'amber'],
    boxQueue: ['coral', 'amber'],
    plates: [makeBar(300, 'coral'), makeBar(480, 'amber')]
  };
  const ctx = L.buildLevel(level);
  let collisions = 0;
  const exited = [];
  assert.equal(P.initBoard(ctx, L.freshState(ctx), {
    autoStart: false,
    onFrame() {},
    onPlateExited(index) { exited.push(index); },
    onCollision() { collisions += 1; }
  }), true);

  // Release the upper plate and let it run for ten seconds. It must come to
  // rest on the pinned lower plate, not fall through it.
  P.removeBolt(0);
  P.removeBolt(1);
  for (let i = 0; i < 600; i += 1) P.step(1000 / 60);
  const top = P.getPlateBody(0);
  assert.ok(top.position.y > 380 && top.position.y < 470, `top plate ended at y=${top.position.y}`);
  assert.equal(exited.includes(0), false);
  assert.ok(collisions >= 1, 'plate-on-plate collision should fire the callback');

  P.destroy();
});

test('helper counts removed and solver returns a path for a custom state', () => {
  const ctx = L.buildLevel(makeLevel(['coral', 'lime'], [
    ['coral', 'coral', 'coral'],
    ['lime', 'lime', 'lime']
  ]));
  const initial = L.freshState(ctx);
  assert.equal(L.allScrewsRemoved(initial.removed), false);
  assert.equal(L.statusFor(ctx, initial), 'playing');
  assert.ok(L.activeBoxIndices(ctx, initial).length === 2);
  const solved = L.solve(ctx, initial, { nodeLimit: 10000 });
  assert.equal(solved.found, true);
  assert.equal(solved.solution.length, 6);
});
