/*
 * PinGlass — offline 2D plate physics.
 *
 * Every live glass plate is a Matter.js rigid body. Each unremoved bolt is a
 * rigid pin (Constraint) between a point on the plate and the fixed hole in the
 * board. Removing pins therefore produces real behaviour for free:
 *
 *   3+ or 2 pins -> plate is held rigidly in place
 *   1 pin        -> plate swings/hangs from the remaining bolt
 *   0 pins       -> plate falls, bounces and collides with nearby plates/walls
 *
 * Collision filtering is calculated once at board start. Plates that already
 * overlap in the initial layout are treated as different depth planes (so they
 * never explode apart at spawn). Plates that do not overlap are allowed to
 * collide, which lets freed plates bump and rest against neighbours. Bolts are
 * deliberately not physical obstacles: the puzzle rules remain deterministic
 * and all 120 generated levels stay provably solvent.
 *
 * The module is DOM-free. The app receives transform snapshots through
 * `onFrame` and applies them to its own plate elements.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('matter-js'));
  } else {
    root.PinGlassPhysics = factory(root.Matter);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Matter) {
  'use strict';

  const STAGE_WIDTH = 720;
  const FIXED_STEP = 1000 / 60;
  const MAX_FRAME_DELTA = 50;
  const GRAVITY_Y = 1.55;
  const EXIT_Y = 1060;
  const WALL_BIT = 0x0001;
  const COLLISION_THROTTLE_MS = 90;
  const MIN_IMPACT_SPEED = 0.7;

  let current = null;

  function hasMatter() {
    return !!(Matter && Matter.Engine && Matter.Bodies && Matter.Constraint);
  }

  function nowMs() {
    if (typeof performance !== 'undefined' && performance.now) return performance.now();
    return Date.now();
  }

  function plateCategory(plateIndex) {
    // Bits 1..30 are available for up to 30 plates. Levels use at most 10.
    return 1 << (Math.max(0, Math.min(29, plateIndex)) + 1);
  }

  function rotatePoint(x, y, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return { x: x * cos - y * sin, y: x * sin + y * cos };
  }

  function createWalls(world) {
    const wallOptions = {
      isStatic: true,
      restitution: 0.12,
      friction: 0.2,
      label: 'board-wall',
      collisionFilter: { category: WALL_BIT, mask: 0xffffffff, group: 0 }
    };
    // There is no floor: cleared plates must be able to leave the board.
    const left = Matter.Bodies.rectangle(-10, 600, 20, 1900, wallOptions);
    const right = Matter.Bodies.rectangle(STAGE_WIDTH + 10, 600, 20, 1900, wallOptions);
    Matter.Composite.add(world, [left, right]);
    return [left, right];
  }

  function buildPlate(plate, plateIndex) {
    const radius = Math.min(
      Number.isFinite(plate.radius) ? plate.radius : Math.min(plate.w, plate.h) / 2,
      plate.w / 2,
      plate.h / 2
    );
    return Matter.Bodies.rectangle(plate.x, plate.y, plate.w, plate.h, {
      angle: plate.rad,
      chamfer: { radius: Math.max(2, radius) },
      restitution: 0.22,
      friction: 0.14,
      frictionStatic: 0.32,
      frictionAir: 0.015,
      density: 0.002,
      label: `plate-${plateIndex}`
    });
  }

  function snapshot(context, removed) {
    const plates = [];
    for (let i = 0; i < context.plates.length; i += 1) {
      const plate = context.plates[i];
      const indices = context.plateScrewIndices[i];
      let left = 0;
      for (const screwIndex of indices) {
        if (!removed[screwIndex]) left += 1;
      }
      plates.push({ plate, indices, left });
    }
    return plates;
  }

  /**
   * Create (or replace) the engine and start watching the board.
   *
   * @param {object} context  runtime level from BoltJamLogic.buildLevel()
   * @param {object} state    game state with a `removed` Uint8Array
   * @param {{onFrame?:Function,onPlateExited?:Function,onCollision?:Function,autoStart?:boolean}} callbacks
   * @returns {boolean} true when physics is running
   */
  function initBoard(context, state, callbacks) {
    destroy();
    if (!hasMatter() || !context || !state || !Array.isArray(context.plates)) return false;

    const options = callbacks || {};
    const engine = Matter.Engine.create({
      gravity: { x: 0, y: GRAVITY_Y, scale: 0.001 },
      constraintIterations: 10,
      positionIterations: 10,
      velocityIterations: 10,
      enableSleeping: false
    });
    const world = engine.world;
    createWalls(world);

    const plateInfos = [];
    const screwToPlate = new Map();

    const plateState = snapshot(context, state.removed);
    for (const entry of plateState) {
      if (entry.left <= 0) continue; // already cleared: no DOM and no body
      const body = buildPlate(entry.plate, entry.plate.index);
      const info = {
        index: entry.plate.index,
        body,
        plate: entry.plate,
        pinCount: 0,
        pins: [],
        falling: false,
        exited: false
      };
      plateInfos.push(info);
      Matter.Composite.add(world, body);
    }

    // Pair-wise collision permissions. Overlapping plates stay on separate
    // depth planes; all other pairs (and the board walls) collide.
    const plateMask = new Array(plateInfos.length).fill(WALL_BIT);
    for (let a = 0; a < plateInfos.length; a += 1) {
      for (let b = a + 1; b < plateInfos.length; b += 1) {
        let overlap = false;
        try {
          overlap = !!Matter.Collision.collides(plateInfos[a].body, plateInfos[b].body);
        } catch (error) {
          overlap = false;
        }
        if (overlap) continue;
        plateMask[a] |= plateCategory(plateInfos[b].index);
        plateMask[b] |= plateCategory(plateInfos[a].index);
      }
    }
    plateInfos.forEach((info, i) => {
      info.body.collisionFilter.category = plateCategory(info.index);
      info.body.collisionFilter.mask = plateMask[i];
      info.body.collisionFilter.group = 0;
    });

    // One pin per still-present bolt. Constraints use the plate-local offset
    // and the immutable world-space hole position computed by logic.js.
    for (const info of plateInfos) {
      for (const screwIndex of context.plateScrewIndices[info.index]) {
        if (state.removed[screwIndex]) continue;
        const screw = context.screws[screwIndex];
        const constraint = Matter.Constraint.create({
          bodyA: info.body,
          pointA: {
            x: screw.x - info.plate.w / 2,
            y: screw.y - info.plate.h / 2
          },
          pointB: { x: screw.wx, y: screw.wy },
          length: 0,
          stiffness: 1,
          damping: 0.02
        });
        constraint.label = `bolt-${screwIndex}`;
        Matter.Composite.add(world, constraint);
        info.pins.push({ screwIndex, constraint });
        info.pinCount += 1;
        screwToPlate.set(screwIndex, info);
      }
      if (info.pinCount === 0) info.falling = true;
    }

    const engineState = {
      engine,
      world,
      context,
      plateInfos,
      screwToPlate,
      callbacks: options,
      running: false,
      rafId: 0,
      lastTime: 0,
      accumulator: 0,
      lastCollisionAt: 0,
      lastCollisionListener: null
    };

    engineState.lastCollisionListener = (event) => {
      if (!current || current.engine !== engine) return;
      const now = nowMs();
      if (now - current.lastCollisionAt < COLLISION_THROTTLE_MS) return;
      let impact = 0;
      for (const pair of event.pairs || []) {
        const a = pair.bodyA;
        const b = pair.bodyB;
        if (!a || !b) continue;
        const dvx = (a.velocity ? a.velocity.x : 0) - (b.velocity ? b.velocity.x : 0);
        const dvy = (a.velocity ? a.velocity.y : 0) - (b.velocity ? b.velocity.y : 0);
        impact = Math.max(impact, Math.hypot(dvx, dvy));
      }
      if (impact < MIN_IMPACT_SPEED) return;
      current.lastCollisionAt = now;
      if (typeof engineState.callbacks.onCollision === 'function') {
        engineState.callbacks.onCollision(Math.min(10, impact));
      }
    };
    Matter.Events.on(engine, 'collisionStart', engineState.lastCollisionListener);

    current = engineState;
    if (options.autoStart !== false && typeof requestAnimationFrame === 'function') {
      engineState.running = true;
      engineState.lastTime = nowMs();
      engineState.rafId = requestAnimationFrame(animate);
    }

    emitFrame();
    return true;
  }

  function transformsFor(engineState) {
    const out = [];
    for (const info of engineState.plateInfos) {
      if (info.exited) continue;
      out.push({
        plateIndex: info.index,
        x: info.body.position.x,
        y: info.body.position.y,
        angleDeg: (info.body.angle * 180) / Math.PI
      });
    }
    return out;
  }

  function emitFrame() {
    if (!current) return;
    const callback = current.callbacks.onFrame;
    if (typeof callback === 'function') callback(transformsFor(current));
  }

  function retirePlate(engineState, info) {
    if (info.exited) return;
    info.exited = true;
    for (const pin of info.pins.slice()) {
      Matter.Composite.remove(engineState.world, pin.constraint);
      engineState.screwToPlate.delete(pin.screwIndex);
      pin.constraint = null;
    }
    info.pins.length = 0;
    info.pinCount = 0;
    Matter.Composite.remove(engineState.world, info.body);
    if (typeof engineState.callbacks.onPlateExited === 'function') {
      engineState.callbacks.onPlateExited(info.index);
    }
  }

  function advanceFixed(engineState) {
    Matter.Engine.update(engineState.engine, FIXED_STEP);
    // Let cleared plates leave the board. They are removed at the open bottom
    // instead of stacking up forever under the visible puzzle area.
    for (const info of engineState.plateInfos) {
      if (info.exited || !info.falling) continue;
      if (info.body.position.y > EXIT_Y) retirePlate(engineState, info);
    }
  }

  function animate(timestamp) {
    const engineState = current;
    if (!engineState || !engineState.running) return;
    const time = Number.isFinite(timestamp) ? timestamp : nowMs();
    let elapsed = time - engineState.lastTime;
    engineState.lastTime = time;
    if (!Number.isFinite(elapsed) || elapsed < 0) elapsed = 0;
    elapsed = Math.min(elapsed, MAX_FRAME_DELTA);
    engineState.accumulator += elapsed;

    let steps = 0;
    // Three fixed 60 Hz steps cover a slow 20 fps frame; catching up further
    // would create a visible jolt rather than smoother motion.
    while (engineState.accumulator >= FIXED_STEP - 0.01 && steps < 3) {
      advanceFixed(engineState);
      engineState.accumulator -= FIXED_STEP;
      steps += 1;
    }

    emitFrame();
    if (current === engineState && engineState.running) {
      engineState.rafId = requestAnimationFrame(animate);
    }
  }

  /**
   * Advance the simulation by one clamped step. Mainly for tests; the browser
   * loop calls the same internal step on a fixed 60 Hz clock.
   */
  function step(dt) {
    if (!current) return [];
    const delta = Number.isFinite(dt) ? Math.max(1, Math.min(FIXED_STEP, dt)) : FIXED_STEP;
    Matter.Engine.update(current.engine, delta);
    for (const info of current.plateInfos) {
      if (info.exited || !info.falling) continue;
      if (info.body.position.y > EXIT_Y) retirePlate(current, info);
    }
    return transformsFor(current);
  }

  function wakeBodies(engineState, info) {
    const sleeping = Matter.Sleeping;
    if (!sleeping || typeof sleeping.set !== 'function') return;
    for (const other of engineState.plateInfos) {
      if (!other.exited) sleeping.set(other.body, false);
    }
    if (info && !info.exited) sleeping.set(info.body, false);
  }

  function removeBolt(screwIndex) {
    if (!current) return false;
    const info = current.screwToPlate.get(screwIndex);
    if (!info) return false;
    const pinPosition = info.pins.findIndex((pin) => pin.screwIndex === screwIndex);
    if (pinPosition === -1) return false;
    const pin = info.pins[pinPosition];
    Matter.Composite.remove(current.world, pin.constraint);
    info.pins.splice(pinPosition, 1);
    info.pinCount = info.pins.length;
    current.screwToPlate.delete(screwIndex);

    wakeBodies(current, info);

    if (info.pinCount === 1) {
      // A perfectly vertical pin has no preferred swing direction. Nudge the
      // plate just enough to commit to the side gravity is already pulling it.
      const remaining = info.pins[0].constraint;
      const offset = rotatePoint(remaining.pointA.x, remaining.pointA.y, info.body.angle);
      const pinWorldX = info.body.position.x + offset.x;
      const direction = pinWorldX - info.body.position.x >= 0 ? 1 : -1;
      Matter.Body.setAngularVelocity(
        info.body,
        info.body.angularVelocity + direction * 0.012
      );
    } else if (info.pinCount === 0) {
      info.falling = true;
    }
    return true;
  }

  function rebuildFromState(context, state, callbacks) {
    return initBoard(context, state, callbacks);
  }

  function destroy() {
    if (!current) return;
    current.running = false;
    if (current.rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(current.rafId);
    }
    try {
      if (current.lastCollisionListener) {
        Matter.Events.off(current.engine, 'collisionStart', current.lastCollisionListener);
      }
      Matter.Engine.clear(current.engine);
      Matter.Composite.clear(current.world, false, true);
    } catch (error) {
      // A partially-built engine must never block the next level.
    }
    current = null;
  }

  function isActive() {
    return !!current;
  }

  function getTransforms() {
    return current ? transformsFor(current) : [];
  }

  function getPlateBody(plateIndex) {
    if (!current) return null;
    const info = current.plateInfos.find((item) => item.index === plateIndex);
    return info ? info.body : null;
  }

  function getDebugState() {
    if (!current) return null;
    return {
      plates: current.plateInfos.map((info) => ({
        plateIndex: info.index,
        pinCount: info.pinCount,
        falling: info.falling,
        exited: info.exited,
        x: info.body.position.x,
        y: info.body.position.y,
        angleDeg: (info.body.angle * 180) / Math.PI
      })),
      constraints: current.screwToPlate.size,
      collisionListener: !!current.lastCollisionListener
    };
  }

  return {
    isSupported: hasMatter,
    isActive,
    initBoard,
    init: initBoard,
    removeBolt,
    rebuildFromState,
    resetToState: rebuildFromState,
    step,
    emitFrame,
    destroy,
    getTransforms,
    getPlateBody,
    getDebugState
  };
});
