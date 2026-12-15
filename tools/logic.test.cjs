'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../game/js/logic.js');
const LEVEL_DATA = require('../game/js/levels.js');

function makeOcclusionLevel() {
  return {
    id: 1,
    name: 'Occlusion test',
    boxSlots: 4,
    colors: ['coral', 'amber', 'teal'],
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

test('buildLevel flattens screws and records which higher plates cover each bolt', () => {
  const level = makeOcclusionLevel();
  const ctx = L.buildLevel(level);
  assert.equal(ctx.screws.length, 5);
  // Bottom plate is covered by the top plate, all three of its bolts.
  assert.deepEqual(ctx.covers[0], [1]);
  assert.deepEqual(ctx.covers[1], [1]);
  assert.deepEqual(ctx.covers[2], [1]);
  // Nothing covers the top plate.
  assert.deepEqual(ctx.covers[3], []);
  assert.deepEqual(ctx.covers[4], []);
});

test('exposure follows the glass stack', () => {
  const ctx = L.buildLevel(makeOcclusionLevel());
  let removed = L.freshRemoved(ctx);
  assert.equal(L.isExposed(ctx, 3, removed), true);
  assert.equal(L.isExposed(ctx, 0, removed), false);

  // Remove only one of the top plate's two bolts: the top plate is still
  // present, so the bottom plate remains covered.
  const first = L.nextStateForMove(ctx, removed, L.freshBoxes(4), 3);
  assert.ok(first);
  removed = first.removed;
  assert.equal(L.isExposed(ctx, 4, removed), true);
  assert.equal(L.isExposed(ctx, 0, removed), false);

  // The last bolt clears the top plate and drops it.
  const boxSlots = L.freshBoxes(4);
  boxSlots[0] = { color: 'amber', count: 1 };
  const second = L.nextStateForMove(ctx, removed, boxSlots, 4);
  assert.ok(second);
  assert.deepEqual(second.droppedPlates, [1]);
  assert.equal(L.plateIsCleared(ctx, 1, second.removed), true);
  assert.equal(L.isExposed(ctx, 0, second.removed), true);
});

test('box allocation matches colours first, then uses an empty box', () => {
  const boxes = [
    null,
    { color: 'coral', count: 1 },
    null,
    { color: 'amber', count: 2 }
  ];
  assert.equal(L.findBoxSlot(boxes, 'coral'), 1);
  assert.equal(L.findBoxSlot(boxes, 'amber'), 3);
  assert.equal(L.findBoxSlot(boxes, 'teal'), 0);

  const full = [
    { color: 'coral', count: 1 },
    { color: 'amber', count: 2 },
    { color: 'teal', count: 1 },
    { color: 'lime', count: 1 }
  ];
  assert.equal(L.findBoxSlot(full, 'violet'), -1);
});

test('the third matching bolt clears the box and frees its slot', () => {
  const ctx = L.buildLevel({
    id: 2,
    boxSlots: 3,
    colors: ['coral'],
    plates: [
      {
        x: 300, y: 400, w: 180, h: 70, rot: 0, radius: 35, tint: 0,
        screws: [
          { x: 40, y: 35, color: 'coral' },
          { x: 90, y: 35, color: 'coral' }
        ]
      }
    ]
  });
  let boxes = L.freshBoxes(3);
  boxes[1] = { color: 'coral', count: 2 };
  const next = L.nextStateForMove(ctx, L.freshRemoved(ctx), boxes, 0);
  assert.equal(next.boxCompleted, true);
  assert.equal(next.boxes[1], null);
  assert.equal(next.removed[0], 1);
  assert.equal(L.findBoxSlot(next.boxes, 'violet'), 0);
});

test('a box never accepts a fourth bolt of the same colour', () => {
  const ctx = L.buildLevel(makeOcclusionLevel());
  const boxes = L.freshBoxes(4);
  boxes[0] = { color: 'coral', count: 3 };
  // A count-3 box is not a legal state in normal play, but make sure the
  // allocation helper never chooses it for another bolt.
  assert.notEqual(L.findBoxSlot(boxes, 'coral'), 0);
});

test('solver finds a valid path for every shipped level', () => {
  for (const level of LEVEL_DATA.levels) {
    const ctx = L.buildLevel(level);
    const result = L.solve(ctx, L.freshRemoved(ctx), L.freshBoxes(level.boxSlots), {
      nodeLimit: 250000,
      timeLimitMs: 5000
    });
    assert.equal(result.found, true, `Level ${level.id} (${level.name}) must be solvable`);
    assert.equal(result.solution.length, ctx.screws.length, 'Solution should use every bolt');

    let removed = L.freshRemoved(ctx);
    let boxes = L.freshBoxes(level.boxSlots);
    for (const screwIndex of result.solution) {
      assert.equal(
        L.isExposed(ctx, screwIndex, removed),
        true,
        `Level ${level.id}: solver used a covered bolt`
      );
      const next = L.nextStateForMove(ctx, removed, boxes, screwIndex);
      assert.ok(next, `Level ${level.id}: solver used a blocked move`);
      removed = next.removed;
      boxes = next.boxes;
    }
    assert.equal(L.allScrewsRemoved(removed), true);
  }
});

test('helper use maps to stars without ever going below one', () => {
  assert.equal(L.starsForHelpers(0), 3);
  assert.equal(L.starsForHelpers(1), 2);
  assert.equal(L.starsForHelpers(2), 1);
  assert.equal(L.starsForHelpers(5), 1);
});

test('every shipped level starts in a legal, non-empty state', () => {
  assert.equal(LEVEL_DATA.levels.length, 24);
  for (const level of LEVEL_DATA.levels) {
    const ctx = L.buildLevel(level);
    assert.ok(ctx.screws.length >= 8, `Level ${level.id} should have enough bolts`);
    assert.ok([3, 4].includes(level.boxSlots), `Level ${level.id} should start with 3 or 4 boxes`);
    assert.ok(L.hasAnyLegalMove(ctx, L.freshRemoved(ctx), L.freshBoxes(level.boxSlots)));
    const colorsUsed = new Set(ctx.screws.map((screw) => screw.color));
    assert.equal(colorsUsed.size, level.colors.length, `Level ${level.id} colour listing mismatch`);
    for (const color of colorsUsed) {
      assert.ok(L.COLOR_BY_ID[color], `Unknown colour ${color} in level ${level.id}`);
    }
    for (const plate of ctx.plates) {
      const box = L.plateBounds(plate);
      assert.ok(box.left >= 24 && box.right <= 696, `Level ${level.id}: plate out of horizontal bounds`);
      assert.ok(box.top >= 140 && box.bottom <= 980, `Level ${level.id}: plate out of vertical bounds`);
    }
  }
});
