/*
 * BoltJam — shared game rules and solver.
 *
 * This file is deliberately DOM-free so the exact same rules can be:
 *   - used by the browser game
 *   - tested in Node.js
 *   - used by the level generator/validator
 *
 * Rules (v2.0 difficulty/economy PRD):
 *   - Each level defines an ordered queue of 3-bolt colour toolboxes.
 *   - At most two toolboxes are open at once.
 *   - A removable bolt goes into a matching open toolbox, otherwise into the
 *     spare dock (4 holes, optionally one extra unlocked hole = 5).
 *   - When a toolbox gets its third matching bolt it is complete and the next
 *     toolbox in the queue opens.
 *   - Bolts waiting in the dock automatically move into a matching toolbox as
 *     soon as it is open.
 *   - The level is lost when the dock is full or a bomb bolt expires, and won
 *     when the board is clear.
 *   - Obstacles: ice bolts thaw by one on every move, lock bolts need their key
 *     bolt removed first, mystery bolts only reveal their colour when they are
 *     uncovered, and bomb bolts fail the level when their move countdown ends.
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
  const OPEN_BOXES = 2;
  const DOCK_CAPACITY = 4;
  const MAX_DOCK_CAPACITY = 5;
  const REVIVE_BOMB_MOVES = 5;

  // Bolt visibility rules. A bolt head is 46px across (23px radius). Include a
  // 3px buffer so a plate that only clips the rim of a bolt still locks it.
  // Both the runtime rules, solver and level generator use these constants.
  const BOLT_RADIUS = 23;
  const OCCLUSION_CLEARANCE = 3;
  const BOLT_OCCLUSION_RADIUS = BOLT_RADIUS + OCCLUSION_CLEARANCE;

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
   * - the toolbox queue, open-box count and dock capacity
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
          wy,
          ice: Math.max(0, Math.floor(Number(source.ice) || 0)),
          lockedBy: Number.isInteger(source.lockedBy) ? source.lockedBy : null,
          bombLimit: Number.isFinite(source.bombLimit) ? Math.floor(source.bombLimit) : null,
          mystery: !!source.mystery
        };
        plate.screws.push(screw);
        screws.push(screw);
      }
    }

    const plateScrewIndices = plates.map((plate) => plate.screws.map((s) => s.index));
    const covers = screws.map(() => []);
    for (const screw of screws) {
      for (let p = screw.plate + 1; p < plates.length; p += 1) {
        if (circleIntersectsPlate(plates[p], screw.wx, screw.wy, BOLT_OCCLUSION_RADIUS)) {
          covers[screw.index].push(p);
        }
      }
    }

    const boxQueue = Array.isArray(level.boxQueue) ? level.boxQueue.slice() : [];
    const totalBoxes = Math.max(1, boxQueue.length);
    const openBoxes = clamp(
      level.openBoxes == null ? OPEN_BOXES : level.openBoxes,
      1,
      Math.min(OPEN_BOXES, totalBoxes)
    );
    const dockCapacity = clamp(
      level.dockCapacity == null ? DOCK_CAPACITY : level.dockCapacity,
      1,
      MAX_DOCK_CAPACITY
    );

    return {
      ...level,
      boxQueue,
      openBoxes,
      dockCapacity,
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

  /**
   * Exact circle-vs-rounded-rectangle intersection in world space.
   *
   * The clamp gives the closest point on the rounded rectangle's inner core;
   * the plate surface is exactly `radius` away from that core, so the circle
   * touches the plate when the distance is <= radius + circleRadius.
   */
  function circleIntersectsPlate(plate, wx, wy, radius) {
    const p = inversePointInPlate(plate, wx, wy);
    const r = clamp(plate.radius, 0, Math.min(plate.w, plate.h) / 2);
    const nearestX = clamp(p.x, r, plate.w - r);
    const nearestY = clamp(p.y, r, plate.h - r);
    const dx = p.x - nearestX;
    const dy = p.y - nearestY;
    const reach = r + Math.max(0, radius);
    return dx * dx + dy * dy <= reach * reach + 1e-6;
  }

  function freshRemoved(ctx) {
    return new Uint8Array(ctx.screws.length);
  }

  function plateIsCleared(ctx, plateIndex, removed) {
    const indices = ctx.plateScrewIndices[plateIndex];
    for (const i of indices) {
      if (!removed[i]) return false;
    }
    return true;
  }

  /**
   * Cover-only visibility: no active higher plate overlaps this bolt. This is
   * what reveals a mystery bolt; ice/locks are separate blockers.
   */
  function isUncovered(ctx, screwIndex, removed) {
    if (!removed || removed[screwIndex]) return false;
    const covers = ctx.covers[screwIndex];
    for (const plateIndex of covers) {
      if (!plateIsCleared(ctx, plateIndex, removed)) return false;
    }
    return true;
  }

  /**
   * Remaining ice on a bolt. State objects carry an exact `iceLeft` array so
   * Undo/solver stay exact. For legacy call sites that pass only the removed
   * bitmask, every removed bolt is one valid move, so the value is derivable.
   */
  function getIceLeft(ctx, screwIndex, stateOrRemoved) {
    const screw = ctx.screws[screwIndex];
    if (!screw || !screw.ice) return 0;
    if (stateOrRemoved && stateOrRemoved.iceLeft) {
      return stateOrRemoved.iceLeft[screwIndex] || 0;
    }
    const removed = stateOrRemoved && stateOrRemoved.removed
      ? stateOrRemoved.removed
      : stateOrRemoved;
    if (!removed) return screw.ice;
    let moves = 0;
    for (let i = 0; i < removed.length; i += 1) if (removed[i]) moves += 1;
    return Math.max(0, screw.ice - moves);
  }

  /**
   * Why a bolt cannot be unscrewed right now.
   * @returns {'covered'|'ice'|'locked'|null}
   */
  function isMoveBlockedReason(ctx, state, screwIndex) {
    if (!state || state.removed[screwIndex]) return null;
    if (!isUncovered(ctx, screwIndex, state.removed)) return 'covered';
    if (getIceLeft(ctx, screwIndex, state) > 0) return 'ice';
    const screw = ctx.screws[screwIndex];
    if (screw.lockedBy != null && !state.removed[screw.lockedBy]) return 'locked';
    return null;
  }

  /**
   * Legally removable now: uncovered, thawed and unlocked. Accepts either the
   * full state or a removed bitmask (legacy form).
   */
  function isExposed(ctx, screwIndex, stateOrRemoved) {
    const state = stateOrRemoved && stateOrRemoved.removed ? stateOrRemoved : null;
    const removed = state ? state.removed : stateOrRemoved;
    if (!removed || removed[screwIndex]) return false;
    if (state) return isMoveBlockedReason(ctx, state, screwIndex) === null;
    if (!isUncovered(ctx, screwIndex, removed)) return false;
    if (getIceLeft(ctx, screwIndex, removed) > 0) return false;
    const screw = ctx.screws[screwIndex];
    if (screw.lockedBy != null && !removed[screw.lockedBy]) return false;
    return true;
  }

  function exposedScrews(ctx, stateOrRemoved) {
    const out = [];
    for (let i = 0; i < ctx.screws.length; i += 1) {
      if (isExposed(ctx, i, stateOrRemoved)) out.push(i);
    }
    return out;
  }

  /** Effective bomb deadline after any Revive extensions. */
  function bombLimitFor(screw, state) {
    if (!screw || screw.bombLimit == null) return null;
    return screw.bombLimit + ((state && state.bombBonus) || 0);
  }

  function allScrewsRemoved(removed) {
    for (let i = 0; i < removed.length; i += 1) if (!removed[i]) return false;
    return true;
  }

  // ---------------------------------------------------------------------
  // Game state: removed bolts + toolbox counts + dock
  // ---------------------------------------------------------------------

  function freshState(ctx, options) {
    const capacity = options && options.capacity != null
      ? options.capacity
      : ctx.dockCapacity;
    const state = {
      removed: freshRemoved(ctx),
      boxCounts: new Uint8Array(ctx.boxQueue.length),
      dock: [],
      capacity: clamp(capacity, 1, MAX_DOCK_CAPACITY),
      iceLeft: new Uint8Array(ctx.screws.length),
      moveCount: 0,
      bombBonus: 0
    };
    for (let i = 0; i < ctx.screws.length; i += 1) state.iceLeft[i] = ctx.screws[i].ice || 0;
    resolveState(ctx, state);
    return state;
  }

  function cloneState(state) {
    return {
      removed: Uint8Array.from(state.removed),
      boxCounts: Uint8Array.from(state.boxCounts),
      dock: state.dock.slice(),
      capacity: state.capacity,
      iceLeft: Uint8Array.from(state.iceLeft || new Uint8Array(state.removed.length)),
      moveCount: state.moveCount || 0,
      bombBonus: state.bombBonus || 0
    };
  }

  /**
   * Every valid move thaws every remaining iced bolt by one step.
   */
  function thawIce(ctx, state, justRemoved) {
    if (!state.iceLeft) return;
    for (let i = 0; i < state.iceLeft.length; i += 1) {
      if (i === justRemoved || state.removed[i]) continue;
      if (state.iceLeft[i] > 0) state.iceLeft[i] -= 1;
    }
  }

  /**
   * The two (or fewer) unfinished boxes at the front of the queue are open.
   * Completed boxes stay in the counts array with value 3 so the queue order
   * can never be skipped by a box completed out of order.
   */
  function activeBoxIndices(ctx, state) {
    const out = [];
    for (let i = 0; i < state.boxCounts.length && out.length < ctx.openBoxes; i += 1) {
      if (state.boxCounts[i] < BOX_CAPACITY) out.push(i);
    }
    return out;
  }

  function activeBoxes(ctx, state) {
    return activeBoxIndices(ctx, state).map((index) => ({
      index,
      color: ctx.boxQueue[index],
      count: state.boxCounts[index]
    }));
  }

  function nextBoxIndices(ctx, state, limit) {
    const active = activeBoxIndices(ctx, state);
    const activeSet = new Set(active);
    const out = [];
    const max = limit == null ? 3 : limit;
    for (let i = 0; i < state.boxCounts.length && out.length < max; i += 1) {
      if (state.boxCounts[i] < BOX_CAPACITY && !activeSet.has(i)) out.push(i);
    }
    return out;
  }

  /**
   * Move any docked bolts that match an open toolbox into it. This may finish
   * a box, which opens the next one, which can pull more docked bolts.
   * Mutates the state in place and returns it.
   */
  function resolveState(ctx, state) {
    let guard = 0;
    while (guard < 1000) {
      guard += 1;
      let moved = false;
      const active = activeBoxIndices(ctx, state);
      for (const boxIndex of active) {
        const color = ctx.boxQueue[boxIndex];
        while (state.boxCounts[boxIndex] < BOX_CAPACITY) {
          const dockIndex = state.dock.indexOf(color);
          if (dockIndex === -1) break;
          state.dock.splice(dockIndex, 1);
          state.boxCounts[boxIndex] += 1;
          moved = true;
        }
      }
      if (!moved) break;
    }
    return state;
  }

  /**
   * Why the attempt is failed, or null when it is still playable. A cleared
   * board always wins, even if the last move also expired a bomb or filled the
   * dock. Bomb expiry takes precedence over a full dock for the fail modal.
   */
  function failReasonFor(ctx, state) {
    if (!state || allScrewsRemoved(state.removed)) return null;
    const moveCount = state.moveCount || 0;
    for (let i = 0; i < ctx.screws.length; i += 1) {
      if (state.removed[i]) continue;
      const screw = ctx.screws[i];
      if (screw.bombLimit == null) continue;
      if (moveCount >= bombLimitFor(screw, state)) return 'bomb';
    }
    if (state.dock.length >= state.capacity) return 'dock';
    return null;
  }

  function statusFor(ctx, state) {
    if (allScrewsRemoved(state.removed)) return 'won';
    return failReasonFor(ctx, state) ? 'failed' : 'playing';
  }

  /**
   * Pure one-step result for an exposed bolt.
   * Returns null when the move is not possible.
   */
  function applyMove(ctx, state, screwIndex) {
    if (statusFor(ctx, state) !== 'playing') return null;
    if (!isExposed(ctx, screwIndex, state)) return null;

    const color = ctx.screws[screwIndex].color;
    const beforeActive = activeBoxIndices(ctx, state);
    let boxIndex = -1;
    for (const bi of beforeActive) {
      if (ctx.boxQueue[bi] === color) {
        boxIndex = bi;
        break;
      }
    }
    if (boxIndex === -1 && state.dock.length >= state.capacity) return null;

    const beforeCounts = Uint8Array.from(state.boxCounts);
    const next = cloneState(state);
    next.removed[screwIndex] = 1;
    next.moveCount += 1;
    thawIce(ctx, next, screwIndex);

    let destination;
    if (boxIndex !== -1) {
      next.boxCounts[boxIndex] += 1;
      destination = 'box';
    } else {
      next.dock.push(color);
      destination = 'dock';
    }

    resolveState(ctx, next);

    const droppedPlates = [];
    const plateIndex = ctx.screws[screwIndex].plate;
    if (plateIsCleared(ctx, plateIndex, next.removed)) droppedPlates.push(plateIndex);

    const completedBoxes = [];
    for (let i = 0; i < next.boxCounts.length; i += 1) {
      if (beforeCounts[i] < BOX_CAPACITY && next.boxCounts[i] >= BOX_CAPACITY) {
        completedBoxes.push(i);
      }
    }

    return {
      state: next,
      destination,
      color,
      boxIndex,
      completedBoxes,
      droppedPlates,
      status: statusFor(ctx, next),
      failReason: failReasonFor(ctx, next)
    };
  }

  /**
   * Drill booster: remove any legally removable bolt and send it straight into
   * the earliest unfinished toolbox of its colour, even if that box is not one
   * of the two currently open ones. The dock is completely bypassed.
   */
  function applyDrill(ctx, state, screwIndex) {
    if (statusFor(ctx, state) !== 'playing') return null;
    if (!isExposed(ctx, screwIndex, state)) return null;

    const color = ctx.screws[screwIndex].color;
    let boxIndex = -1;
    for (let i = 0; i < state.boxCounts.length; i += 1) {
      if (state.boxCounts[i] < BOX_CAPACITY && ctx.boxQueue[i] === color) {
        boxIndex = i;
        break;
      }
    }
    if (boxIndex === -1) return null;

    const beforeCounts = Uint8Array.from(state.boxCounts);
    const next = cloneState(state);
    next.removed[screwIndex] = 1;
    next.moveCount += 1;
    thawIce(ctx, next, screwIndex);
    next.boxCounts[boxIndex] += 1;
    resolveState(ctx, next);

    const droppedPlates = [];
    const plateIndex = ctx.screws[screwIndex].plate;
    if (plateIsCleared(ctx, plateIndex, next.removed)) droppedPlates.push(plateIndex);

    const completedBoxes = [];
    for (let i = 0; i < next.boxCounts.length; i += 1) {
      if (beforeCounts[i] < BOX_CAPACITY && next.boxCounts[i] >= BOX_CAPACITY) {
        completedBoxes.push(i);
      }
    }

    return {
      state: next,
      destination: 'box',
      drilled: true,
      color,
      boxIndex,
      completedBoxes,
      droppedPlates,
      status: statusFor(ctx, next),
      failReason: failReasonFor(ctx, next)
    };
  }

  /**
   * Revive rescue: clear up to three docked bolts by placing them into their
   * matching toolboxes (the same accounting as Drill), then add five moves to
   * every active bomb. Docked bolts must NOT be discarded: every colour's bolt
   * count is exactly three per toolbox, so deleting bolts would make some boxes
   * impossible to finish and could award a false win with empty toolboxes.
   * Pure and undoable for tests; the app clears history after it.
   */
  function reviveState(ctx, state) {
    const next = cloneState(state);
    const clearCount = Math.min(3, next.dock.length);
    for (let cleared = 0; cleared < clearCount; cleared += 1) {
      const color = next.dock.shift();
      let boxIndex = -1;
      for (let i = 0; i < next.boxCounts.length; i += 1) {
        if (next.boxCounts[i] < BOX_CAPACITY && ctx.boxQueue[i] === color) {
          boxIndex = i;
          break;
        }
      }
      if (boxIndex !== -1) next.boxCounts[boxIndex] += 1;
    }
    next.bombBonus = (next.bombBonus || 0) + REVIVE_BOMB_MOVES;
    // Completing a box while crediting may open the next box and pull more
    // matching bolts out of the dock, exactly like a normal move.
    resolveState(ctx, next);
    return next;
  }

  function makeRemovedKey(removed) {
    let key = '';
    for (let i = 0; i < removed.length; i += 1) key += removed[i] ? '1' : '0';
    return key;
  }

  function makeStateKey(ctx, state) {
    const dockKey = state.dock.slice().sort().join(',');
    return (
      makeRemovedKey(state.removed) +
      '#' +
      Array.from(state.boxCounts).join('') +
      '#' +
      dockKey +
      '#' +
      state.capacity +
      '#' +
      Array.from(state.iceLeft || []).join(',') +
      '#' +
      (state.moveCount || 0) +
      '#' +
      (state.bombBonus || 0)
    );
  }

  /**
   * Depth-first solver.
   *
   * A found solution is proof that the level is solvable. A failed search may
   * have hit the node/time limit; generation only accepts levels with a found
   * solution, so every shipped level has a checked path.
   */
  function solve(ctx, initialState, options) {
    const opts = options || {};
    const nodeLimit = opts.nodeLimit || 300000;
    const timeLimitMs = opts.timeLimitMs || 0;
    const deadline = timeLimitMs > 0 ? Date.now() + timeLimitMs : 0;

    let remaining = 0;
    for (let i = 0; i < initialState.removed.length; i += 1) {
      if (!initialState.removed[i]) remaining += 1;
    }

    let nodes = 0;
    let hitLimit = false;
    const memo = new Set();
    const solution = [];

    function dfs(state, left) {
      if (left === 0) return true;
      if (failReasonFor(ctx, state)) return false;
      if (nodes >= nodeLimit) {
        hitLimit = true;
        return false;
      }
      if (deadline && nodes > 0 && (nodes & 255) === 0 && Date.now() > deadline) {
        hitLimit = true;
        return false;
      }
      nodes += 1;

      const stateKey = makeStateKey(ctx, state);
      if (memo.has(stateKey)) return false;

      const active = activeBoxIndices(ctx, state);
      const candidates = [];
      for (let i = 0; i < ctx.screws.length; i += 1) {
        if (state.removed[i]) continue;
        if (!isExposed(ctx, i, state)) continue;
        const color = ctx.screws[i].color;
        let boxIndex = -1;
        for (const bi of active) {
          if (ctx.boxQueue[bi] === color) {
            boxIndex = bi;
            break;
          }
        }
        if (boxIndex === -1 && state.dock.length >= state.capacity) continue;

        const completes = boxIndex !== -1 && state.boxCounts[boxIndex] === BOX_CAPACITY - 1;
        const plateIndex = ctx.screws[i].plate;
        let clearsPlate = true;
        for (const screwIndex of ctx.plateScrewIndices[plateIndex]) {
          if (screwIndex !== i && !state.removed[screwIndex]) {
            clearsPlate = false;
            break;
          }
        }
        const bombUrgency = ctx.screws[i].bombLimit == null
          ? Number.MAX_SAFE_INTEGER
          : bombLimitFor(ctx.screws[i], state) - (state.moveCount || 0);
        candidates.push({ index: i, boxIndex, completes, clearsPlate, bombUrgency });
      }

      // Best-first ordering does not change solvability; it just makes the
      // search faster: urgent bomb bolts first, then open-box matches, box
      // completions and plate-clearing bolts.
      candidates.sort((a, b) => {
        if (a.bombUrgency !== b.bombUrgency) return a.bombUrgency - b.bombUrgency;
        const aDirect = a.boxIndex !== -1 ? 0 : 1;
        const bDirect = b.boxIndex !== -1 ? 0 : 1;
        if (aDirect !== bDirect) return aDirect - bDirect;
        if (a.completes !== b.completes) return a.completes ? -1 : 1;
        if (a.clearsPlate !== b.clearsPlate) return a.clearsPlate ? -1 : 1;
        return a.index - b.index;
      });

      for (const candidate of candidates) {
        const next = applyMove(ctx, state, candidate.index);
        if (!next) continue;
        if (next.status === 'failed') continue;

        solution.push(candidate.index);
        if (dfs(next.state, left - 1)) return true;
        solution.pop();
        if (hitLimit) return false;
      }

      memo.add(stateKey);
      return false;
    }

    const initialStatus = statusFor(ctx, initialState);
    if (initialStatus === 'won') {
      return { found: true, solution: [], nodes: 0, hitLimit: false, remaining, capacity: initialState.capacity };
    }
    if (initialStatus === 'failed') {
      return { found: false, solution: null, nodes: 0, hitLimit: false, remaining, capacity: initialState.capacity };
    }

    const found = dfs(cloneState(initialState), remaining);
    return {
      found,
      solution: found ? solution.slice() : null,
      nodes,
      hitLimit,
      remaining,
      capacity: initialState.capacity
    };
  }

  /**
   * Verify that the level's toolbox queue exactly matches its bolt colours.
   * Returns { ok, errors, counts, queueCounts, boxes }.
   */
  function validateLevelData(level) {
    const errors = [];
    const counts = {};
    const queueCounts = {};
    const colors = Array.isArray(level.colors) ? level.colors : [];
    if (!Array.isArray(level.boxQueue) || level.boxQueue.length === 0) {
      errors.push('boxQueue must be a non-empty array');
      return { ok: false, errors, counts, queueCounts, boxes: 0 };
    }
    for (const color of level.boxQueue) {
      if (!COLOR_BY_ID[color]) errors.push(`unknown boxQueue color: ${color}`);
      queueCounts[color] = (queueCounts[color] || 0) + 1;
    }
    let total = 0;
    const lockRefs = [];
    for (const plate of level.plates || []) {
      for (const screw of plate.screws || []) {
        if (!COLOR_BY_ID[screw.color]) errors.push(`unknown bolt color: ${screw.color}`);
        counts[screw.color] = (counts[screw.color] || 0) + 1;
        if (screw.ice != null && (!Number.isInteger(screw.ice) || screw.ice < 0)) {
          errors.push(`bolt ${total}: ice must be a non-negative integer`);
        }
        if (screw.bombLimit != null && (!Number.isInteger(screw.bombLimit) || screw.bombLimit < 1)) {
          errors.push(`bolt ${total}: bombLimit must be a positive integer`);
        }
        if (screw.lockedBy != null) {
          if (!Number.isInteger(screw.lockedBy)) {
            errors.push(`bolt ${total}: lockedBy must be a bolt index`);
          } else {
            lockRefs.push({ from: total, to: screw.lockedBy });
          }
        }
        total += 1;
      }
    }
    for (const ref of lockRefs) {
      if (ref.to < 0 || ref.to >= total) {
        errors.push(`bolt ${ref.from}: lockedBy ${ref.to} is out of range`);
      } else if (ref.to === ref.from) {
        errors.push(`bolt ${ref.from}: a bolt cannot lock itself`);
      }
    }
    const lockMap = new Map(lockRefs.map((ref) => [ref.from, ref.to]));
    for (const start of lockMap.keys()) {
      const seen = new Set([start]);
      let cursor = lockMap.get(start);
      while (cursor != null && lockMap.has(cursor)) {
        if (seen.has(cursor)) {
          errors.push(`lock cycle involving bolt ${cursor}`);
          break;
        }
        seen.add(cursor);
        cursor = lockMap.get(cursor);
      }
    }
    if (total % BOX_CAPACITY !== 0) errors.push(`bolt total ${total} is not divisible by ${BOX_CAPACITY}`);
    for (const [color, count] of Object.entries(counts)) {
      if (count % BOX_CAPACITY !== 0) errors.push(`${color} has ${count} bolts (must be a multiple of 3)`);
      const expectedBoxes = count / BOX_CAPACITY;
      if ((queueCounts[color] || 0) !== expectedBoxes) {
        errors.push(`${color} needs ${expectedBoxes} boxes but queue has ${queueCounts[color] || 0}`);
      }
    }
    for (const [color, boxes] of Object.entries(queueCounts)) {
      if (!counts[color]) errors.push(`queue has ${boxes} box(es) of unused color ${color}`);
    }
    for (const color of colors) {
      if (!counts[color]) errors.push(`colors lists unused color ${color}`);
    }
    if (level.openBoxes != null && (level.openBoxes < 1 || level.openBoxes > OPEN_BOXES)) {
      errors.push(`openBoxes must be 1..${OPEN_BOXES}`);
    }
    if (level.dockCapacity != null && (level.dockCapacity < 1 || level.dockCapacity > MAX_DOCK_CAPACITY)) {
      errors.push(`dockCapacity must be 1..${MAX_DOCK_CAPACITY}`);
    }
    return {
      ok: errors.length === 0,
      errors,
      counts,
      queueCounts,
      boxes: level.boxQueue.length
    };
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
    OPEN_BOXES,
    DOCK_CAPACITY,
    MAX_DOCK_CAPACITY,
    REVIVE_BOMB_MOVES,
    BOLT_RADIUS,
    OCCLUSION_CLEARANCE,
    BOLT_OCCLUSION_RADIUS,
    COLORS,
    COLOR_BY_ID,
    PLATE_TINTS,
    clamp,
    degToRad,
    makeRng,
    weightedPick,
    buildLevel,
    pointInPlate,
    circleIntersectsPlate,
    inversePointInPlate,
    freshRemoved,
    plateIsCleared,
    isUncovered,
    getIceLeft,
    isMoveBlockedReason,
    bombLimitFor,
    isExposed,
    exposedScrews,
    allScrewsRemoved,
    freshState,
    cloneState,
    activeBoxIndices,
    activeBoxes,
    nextBoxIndices,
    resolveState,
    failReasonFor,
    statusFor,
    applyMove,
    applyDrill,
    reviveState,
    solve,
    validateLevelData,
    plateBounds,
    makeRemovedKey,
    makeStateKey
  };
});
