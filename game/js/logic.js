/*
 * BoltJam — shared game rules and solver.
 *
 * This file is deliberately DOM-free so the exact same rules can be:
 *   - used by the browser game
 *   - tested in Node.js
 *   - used by the level generator/validator
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.BoltJamLogic = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const BOX_CAPACITY = 3;
  const MAX_BOX_SLOTS = 6;
  const DEFAULT_BOX_SLOTS = 4;

  // A distinct glyph per colour means colour is never the only clue.
  const COLORS = [
    { id: 'coral', name: 'Coral', glyph: '✦', hex: '#ff5b6e', dark: '#b91f3a', light: '#ffadb8' },
    { id: 'amber', name: 'Amber', glyph: '▲', hex: '#ffb02e', dark: '#a95e00', light: '#ffe0a3' },
    { id: 'lime', name: 'Lime', glyph: '■', hex: '#7bd94b', dark: '#2d7817', light: '#c5f2aa' },
    { id: 'teal', name: 'Teal', glyph: '●', hex: '#23cfc2', dark: '#08756f', light: '#95ece6' },
    { id: 'violet', name: 'Violet', glyph: '◆', hex: '#9d7bff', dark: '#5730b8', light: '#d2c1ff' },
    { id: 'pink', name: 'Pink', glyph: '♥', hex: '#ff78c4', dark: '#bb2a80', light: '#ffbde4' }
  ];
  const COLOR_BY_ID = Object.fromEntries(COLORS.map((c) => [c.id, c]));

  const PLATE_TINTS = [
    { id: 'aqua', base: 'rgba(65, 210, 205, 0.16)', edge: 'rgba(153, 255, 249, 0.52)', glow: 'rgba(40, 212, 205, 0.24)' },
    { id: 'violet', base: 'rgba(154, 122, 255, 0.16)', edge: 'rgba(209, 194, 255, 0.50)', glow: 'rgba(139, 103, 255, 0.22)' },
    { id: 'sky', base: 'rgba(84, 156, 255, 0.16)', edge: 'rgba(166, 208, 255, 0.50)', glow: 'rgba(64, 139, 255, 0.22)' },
    { id: 'gold', base: 'rgba(255, 190, 74, 0.14)', edge: 'rgba(255, 224, 156, 0.48)', glow: 'rgba(255, 177, 54, 0.20)' },
    { id: 'rose', base: 'rgba(255, 112, 178, 0.14)', edge: 'rgba(255, 190, 222, 0.48)', glow: 'rgba(255, 102, 170, 0.20)' }
  ];

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function degToRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function makeRng(seed) {
    // Small deterministic PRNG. Good enough for reproducible level generation.
    let state = (seed >>> 0) || 1;
    return function rng() {
      state |= 0;
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function weightedPick(rng, items) {
    let total = 0;
    for (const item of items) total += item[1];
    let roll = rng() * total;
    for (const item of items) {
      roll -= item[1];
      if (roll <= 0) return item[0];
    }
    return items[items.length - 1][0];
  }

  /**
   * Build the runtime form of a level:
   * - world-space screw positions
   * - a list of higher plates that cover each screw
   * - helpers for checking whether a plate is still present
   *
   * Plates are ordered bottom-to-top: the last plate is on top.
   */
  function buildLevel(level) {
    const plates = level.plates.map((source, plateIndex) => {
      const rad = degToRad(source.rot || 0);
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const radius = source.radius == null
        ? Math.min(source.w, source.h) / 2
        : source.radius;
      return {
        ...source,
        index: plateIndex,
        rad,
        cos,
        sin,
        radius,
        screwDefs: source.screws,
        screws: []
      };
    });

    const screws = [];
    for (const plate of plates) {
      for (const source of plate.screwDefs) {
        const dx = source.x - plate.w / 2;
        const dy = source.y - plate.h / 2;
        const wx = plate.x + dx * plate.cos - dy * plate.sin;
        const wy = plate.y + dx * plate.sin + dy * plate.cos;
        const screw = {
          ...source,
          id: `${plate.index}-${plate.screws.length}`,
          index: screws.length,
          plate: plate.index,
          wx,
          wy
        };
        plate.screws.push(screw);
        screws.push(screw);
      }
    }

    const plateScrewIndices = plates.map((plate) => plate.screws.map((s) => s.index));
    const covers = screws.map(() => []);
    for (const screw of screws) {
      for (let p = screw.plate + 1; p < plates.length; p += 1) {
        if (pointInPlate(plates[p], screw.wx, screw.wy)) {
          covers[screw.index].push(p);
        }
      }
    }

    return {
      ...level,
      plates,
      screws,
      plateScrewIndices,
      covers
    };
  }

  function inversePointInPlate(plate, wx, wy) {
    const dx = wx - plate.x;
    const dy = wy - plate.y;
    return {
      x: dx * plate.cos + dy * plate.sin + plate.w / 2,
      y: -dx * plate.sin + dy * plate.cos + plate.h / 2
    };
  }

  /**
   * Point-in-rounded-rectangle test, with the point given in world space.
   * The radius is clamped so it is always valid for the plate's dimensions.
   */
  function pointInPlate(plate, wx, wy) {
    const p = inversePointInPlate(plate, wx, wy);
    if (p.x < 0 || p.x > plate.w || p.y < 0 || p.y > plate.h) return false;
    const r = clamp(plate.radius, 0, Math.min(plate.w, plate.h) / 2);
    const nearestX = clamp(p.x, r, plate.w - r);
    const nearestY = clamp(p.y, r, plate.h - r);
    const dx = p.x - nearestX;
    const dy = p.y - nearestY;
    return dx * dx + dy * dy <= r * r + 1e-6;
  }

  function freshRemoved(ctx) {
    return new Uint8Array(ctx.screws.length);
  }

  function freshBoxes(boxSlots) {
    return new Array(boxSlots).fill(null);
  }

  function plateIsCleared(ctx, plateIndex, removed) {
    const indices = ctx.plateScrewIndices[plateIndex];
    for (const i of indices) {
      if (!removed[i]) return false;
    }
    return true;
  }

  function isExposed(ctx, screwIndex, removed) {
    if (removed[screwIndex]) return false;
    const covers = ctx.covers[screwIndex];
    for (const plateIndex of covers) {
      if (!plateIsCleared(ctx, plateIndex, removed)) return false;
    }
    return true;
  }

  function exposedScrews(ctx, removed) {
    const out = [];
    for (let i = 0; i < ctx.screws.length; i += 1) {
      if (isExposed(ctx, i, removed)) out.push(i);
    }
    return out;
  }

  /**
   * Find the box a colour should go into. Returns the first matching box with
   * room, otherwise the first empty box, otherwise -1.
   *
   * An active box always has a colour and 1 or 2 bolts; a box disappears the
   * instant its third matching bolt is placed.
   */
  function findBoxSlot(boxes, colorId) {
    let firstEmpty = -1;
    for (let i = 0; i < boxes.length; i += 1) {
      const box = boxes[i];
      if (!box) {
        if (firstEmpty === -1) firstEmpty = i;
      } else if (box.color === colorId && box.count < BOX_CAPACITY) {
        return i;
      }
    }
    return firstEmpty;
  }

  function hasAnyLegalMove(ctx, removed, boxes) {
    for (let i = 0; i < ctx.screws.length; i += 1) {
      if (!isExposed(ctx, i, removed)) continue;
      if (findBoxSlot(boxes, ctx.screws[i].color) !== -1) return true;
    }
    return false;
  }

  /**
   * Pure one-step result for an exposed screw.
   * Returns null when the move is not possible (hidden screw or all boxes
   * busy with other colours).
   */
  function nextStateForMove(ctx, removed, boxes, screwIndex) {
    if (!isExposed(ctx, screwIndex, removed)) return null;
    const color = ctx.screws[screwIndex].color;
    const boxIndex = findBoxSlot(boxes, color);
    if (boxIndex === -1) return null;

    const nextRemoved = Uint8Array.from(removed);
    nextRemoved[screwIndex] = 1;
    const nextBoxes = boxes.map((box) => (box ? { ...box } : null));
    const current = nextBoxes[boxIndex];
    let boxCompleted = false;

    if (current) {
      if (current.count === BOX_CAPACITY - 1) {
        nextBoxes[boxIndex] = null;
        boxCompleted = true;
      } else {
        nextBoxes[boxIndex] = { color: current.color, count: current.count + 1 };
      }
    } else {
      nextBoxes[boxIndex] = { color, count: 1 };
    }

    const droppedPlates = [];
    const plateIndex = ctx.screws[screwIndex].plate;
    if (plateIsCleared(ctx, plateIndex, nextRemoved)) droppedPlates.push(plateIndex);

    return {
      removed: nextRemoved,
      boxes: nextBoxes,
      boxIndex,
      boxCompleted,
      droppedPlates
    };
  }

  function makeBoxesKey(boxes) {
    return boxes
      .map((box) => (box ? `${box.color}:${box.count}` : '-'))
      .join('|');
  }

  function makeRemovedKey(removed) {
    let key = '';
    for (let i = 0; i < removed.length; i += 1) key += removed[i] ? '1' : '0';
    return key;
  }

  /**
   * Depth-first solver.
   *
   * A found solution is proof that the level is solvable. A failed search may
   * have hit the node/time limit; generation only accepts levels with a found
   * solution, so every shipped level has a checked path.
   */
  function solve(ctx, initialRemoved, initialBoxes, options) {
    const opts = options || {};
    const boxSlots = initialBoxes.length;
    const nodeLimit = opts.nodeLimit || 250000;
    const timeLimitMs = opts.timeLimitMs || 0;
    const deadline = timeLimitMs > 0 ? Date.now() + timeLimitMs : 0;

    const removed = Uint8Array.from(initialRemoved);
    const boxes = initialBoxes.map((box) => (box ? { ...box } : null));
    const memo = new Set();
    const solution = [];
    let remaining = 0;
    for (let i = 0; i < removed.length; i += 1) if (!removed[i]) remaining += 1;

    let nodes = 0;
    let hitLimit = false;

    function dfs(left) {
      if (left === 0) return true;
      if (nodes >= nodeLimit) {
        hitLimit = true;
        return false;
      }
      if (deadline && nodes > 0 && (nodes & 255) === 0 && Date.now() > deadline) {
        hitLimit = true;
        return false;
      }
      nodes += 1;

      const stateKey = makeRemovedKey(removed) + '#' + makeBoxesKey(boxes);
      if (memo.has(stateKey)) return false;

      const candidates = [];
      for (let i = 0; i < ctx.screws.length; i += 1) {
        if (removed[i]) continue;
        if (!isExposed(ctx, i, removed)) continue;
        const slot = findBoxSlot(boxes, ctx.screws[i].color);
        if (slot === -1) continue;
        const box = boxes[slot];
        candidates.push({
          index: i,
          slot,
          completes: !!box && box.count === BOX_CAPACITY - 1,
          inBox: !!box
        });
      }

      // Prefer moves that finish a box, then moves that continue an existing
      // box. This does not change whether a solution exists; it just makes the
      // search much faster on hand-sized levels.
      candidates.sort((a, b) => {
        if (a.completes !== b.completes) return a.completes ? -1 : 1;
        if (a.inBox !== b.inBox) return a.inBox ? -1 : 1;
        return a.index - b.index;
      });

      for (const candidate of candidates) {
        const { index, slot } = candidate;
        const previousBox = boxes[slot] ? { ...boxes[slot] } : null;
        const color = ctx.screws[index].color;

        removed[index] = 1;
        if (previousBox) {
          if (previousBox.count === BOX_CAPACITY - 1) boxes[slot] = null;
          else boxes[slot] = { color: previousBox.color, count: previousBox.count + 1 };
        } else {
          boxes[slot] = { color, count: 1 };
        }

        solution.push(index);
        if (dfs(left - 1)) return true;
        solution.pop();

        removed[index] = 0;
        boxes[slot] = previousBox;

        if (hitLimit) return false;
      }

      memo.add(stateKey);
      return false;
    }

    const found = dfs(remaining);
    return {
      found,
      solution: found ? solution.slice() : null,
      nodes,
      hitLimit,
      remaining,
      boxSlots
    };
  }

  function starsForHelpers(helpersUsed) {
    return Math.max(1, 3 - Math.min(2, helpersUsed));
  }

  function allScrewsRemoved(removed) {
    for (let i = 0; i < removed.length; i += 1) if (!removed[i]) return false;
    return true;
  }

  function plateBounds(plate) {
    // Axis-aligned bounding box of a rotated rounded rectangle.
    const rad = degToRad(plate.rot || 0);
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const halfW = (plate.w * cos + plate.h * sin) / 2;
    const halfH = (plate.w * sin + plate.h * cos) / 2;
    return {
      left: plate.x - halfW,
      right: plate.x + halfW,
      top: plate.y - halfH,
      bottom: plate.y + halfH
    };
  }

  return {
    BOX_CAPACITY,
    MAX_BOX_SLOTS,
    DEFAULT_BOX_SLOTS,
    COLORS,
    COLOR_BY_ID,
    PLATE_TINTS,
    clamp,
    degToRad,
    makeRng,
    weightedPick,
    buildLevel,
    freshRemoved,
    freshBoxes,
    plateIsCleared,
    isExposed,
    exposedScrews,
    findBoxSlot,
    hasAnyLegalMove,
    nextStateForMove,
    solve,
    starsForHelpers,
    allScrewsRemoved,
    plateBounds,
    makeRemovedKey,
    makeBoxesKey
  };
});
