/*
 * Generates the PinGlass level set (target: 100+ levels).
 *
 * New PRD rules:
 *   - At most 2 toolboxes are open at once.
 *   - Each toolbox needs 3 matching bolts.
 *   - Bolts without a matching open toolbox wait in a 5-hole dock.
 *   - Every level is checked by the shared solver before it is written.
 *
 * Run: node tools/generate-levels.mjs
 * Optional: LEVEL_COUNT=20 node tools/generate-levels.mjs
 */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const L = require('../game/js/logic.js');
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const LEVELS_TOTAL = Math.max(1, Number(process.env.LEVEL_COUNT) || 120);
const TARGET_BOXES_MAX = 11;

// The playable board area (stage coordinates). Keep in step with style.css.
const BOUNDS = { left: 20, right: 700, top: 262, bottom: 952 };
const SCREW_COLORS = L.COLORS.map((c) => c.id);
const PLATE_SCALE = 0.9;
// Two 46px bolt heads need at least a 52px centre-to-centre gap, otherwise
// their 70px touch targets and the glass plate stack become ambiguous.
const MIN_SCREW_SPACING = 52;
const BAR_FRACTIONS = {
  2: [0.25, 0.75],
  3: [0.18, 0.5, 0.82],
  4: [0.12, 0.37, 0.63, 0.88]
};

const OLD_TITLES = [
  'First Twist', 'Glass Garden', 'Tiny Rays', 'Four Corners',
  'Bolt Jumble', 'Window Panes', 'Amber Hour', 'Petals & Pins',
  'Sky Shelf', 'Tangled Glass', 'Loose Threads', 'Echo Plates',
  'Cool Current', 'Violet Haze', 'Shard Stack', 'Paper Planes',
  'Frosted Knot', 'Night Shift', 'Crystal Web', 'Mint Static',
  'Prism Clash', 'Orbit Theory', 'Glitter Trap', 'Final Bloom'
];
const NAME_ADJECTIVES = [
  'Amber', 'Bold', 'Clever', 'Coral', 'Crafty', 'Crystal', 'Echo', 'Final',
  'Frosted', 'Glass', 'Golden', 'Hidden', 'Loose', 'Lucky', 'Mint', 'Nested',
  'Painted', 'Quiet', 'Rapid', 'Rusted', 'Secret', 'Silver', 'Steady', 'Sunken',
  'Tangled', 'Tilted', 'Tiny', 'Twisted', 'Violet', 'Winding'
];
const NAME_NOUNS = [
  'Bloom', 'Bolt', 'Bolts', 'Clash', 'Corners', 'Current', 'Drift', 'Frame',
  'Garden', 'Haze', 'Hour', 'Jumble', 'Knot', 'Latch', 'Panel', 'Panes',
  'Pins', 'Planes', 'Plates', 'Rays', 'Ring', 'Shelf', 'Shift', 'Spark',
  'Stack', 'Static', 'Theory', 'Threads', 'Trap', 'Web'
];

function makeTitles(count) {
  const titles = OLD_TITLES.slice(0, count);
  const used = new Set(titles);
  let i = 0;
  while (titles.length < count) {
    const adjective = NAME_ADJECTIVES[i % NAME_ADJECTIVES.length];
    const noun = NAME_NOUNS[Math.floor(i / NAME_ADJECTIVES.length) % NAME_NOUNS.length];
    let title = `${adjective} ${noun}`;
    if (used.has(title)) title = `${adjective} ${noun} ${Math.floor(i / (NAME_ADJECTIVES.length * NAME_NOUNS.length)) + 1}`;
    if (!used.has(title)) {
      used.add(title);
      titles.push(title);
    }
    i += 1;
  }
  return titles;
}

const LEVEL_TITLES = makeTitles(LEVELS_TOTAL);

function shuffle(rng, array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function plateTemplate(rng, isUpper) {
  let template;
  if (!isUpper && rng() < 0.3) {
    template = {
      type: 'card',
      w: Math.round(152 + rng() * 62),
      h: Math.round(108 + rng() * 44),
      screws: 4,
      radius: 27
    };
  } else {
    const w = isUpper ? Math.round(176 + rng() * 112) : Math.round(212 + rng() * 116);
    const h = Math.round(66 + rng() * 24);
    const screws = L.weightedPick(rng, [
      [2, 0.2],
      [3, 0.5],
      [4, 0.3]
    ]);
    template = { type: 'bar', w, h, screws, radius: Math.round(h / 2) };
  }
  const scaled = {
    ...template,
    w: Math.round(template.w * PLATE_SCALE),
    h: Math.round(template.h * PLATE_SCALE),
    radius: Math.round(template.radius * PLATE_SCALE)
  };
  // Keep every pair of bolts on a single plate at least 52px apart. This is
  // mostly about 3/4-bolt bars, whose random width can be slightly too narrow.
  if (scaled.type === 'bar') {
    const fractions = BAR_FRACTIONS[scaled.screws];
    let smallestGap = 1;
    for (let i = 1; i < fractions.length; i += 1) {
      smallestGap = Math.min(smallestGap, fractions[i] - fractions[i - 1]);
    }
    scaled.w = Math.max(scaled.w, Math.ceil(MIN_SCREW_SPACING / smallestGap));
    if (scaled.w % 2 !== 0) scaled.w += 1;
  }
  return scaled;
}

function makeScrewPositions(template) {
  const { w, h, type, screws } = template;
  if (type === 'card') {
    const inset = Math.round(24 * PLATE_SCALE);
    return [
      { x: inset, y: inset },
      { x: w - inset, y: inset },
      { x: inset, y: h - inset },
      { x: w - inset, y: h - inset }
    ];
  }
  return BAR_FRACTIONS[screws].map((f) => ({ x: Math.round(w * f), y: Math.round(h / 2) }));
}

function aabbFits(plate) {
  const b = L.plateBounds(plate);
  return (
    b.left >= BOUNDS.left &&
    b.right <= BOUNDS.right &&
    b.top >= BOUNDS.top &&
    b.bottom <= BOUNDS.bottom
  );
}

function runtimeFor(plate) {
  const rad = L.degToRad(plate.rot || 0);
  return {
    x: plate.x,
    y: plate.y,
    w: plate.w,
    h: plate.h,
    rot: plate.rot || 0,
    radius: plate.radius == null ? Math.min(plate.w, plate.h) / 2 : plate.radius,
    cos: Math.cos(rad),
    sin: Math.sin(rad)
  };
}

function worldScrewPositions(plate) {
  const rt = runtimeFor(plate);
  return plate.screws.map((s) => {
    const dx = s.x - plate.w / 2;
    const dy = s.y - plate.h / 2;
    return {
      x: plate.x + dx * rt.cos - dy * rt.sin,
      y: plate.y + dx * rt.sin + dy * rt.cos
    };
  });
}

function screwsSpaced(newScrews, otherScrews) {
  const minSq = MIN_SCREW_SPACING * MIN_SCREW_SPACING;
  for (const a of newScrews) {
    for (const b of otherScrews) {
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      if (dx * dx + dy * dy < minSq - 1e-6) return false;
    }
  }
  return true;
}

function layoutScrewsSpaced(plates) {
  const all = [];
  for (const plate of plates) {
    const screws = worldScrewPositions(plate);
    if (!screwsSpaced(screws, all)) return false;
    all.push(...screws);
  }
  return true;
}

// Keep the board split into quadrants so plates spread across the screen.
const QUADRANTS = [
  { x: 205, y: 430 },
  { x: 515, y: 430 },
  { x: 205, y: 800 },
  { x: 515, y: 800 }
];

function chooseQuadrants(rng, count) {
  if (count >= 4) return [0, 1, 2, 3];
  if (count === 3) {
    const skip = Math.floor(rng() * 4);
    return [0, 1, 2, 3].filter((i) => i !== skip);
  }
  return rng() < 0.5 ? [0, 3] : [1, 2];
}

function makePlate(rng, isUpper) {
  const template = plateTemplate(rng, isUpper);
  return {
    type: template.type,
    x: 0,
    y: 0,
    w: template.w,
    h: template.h,
    rot: 0,
    radius: template.radius,
    tint: Math.floor(rng() * L.PLATE_TINTS.length),
    screws: makeScrewPositions(template).map((p) => ({ x: p.x, y: p.y, color: null }))
  };
}

function placeBase(plate, center, existing, rng) {
  const lowerScrews = existing.flatMap(worldScrewPositions);
  for (let attempt = 0; attempt < 160; attempt += 1) {
    plate.x = Math.round(center.x + (rng() - 0.5) * 46);
    plate.y = Math.round(center.y + (rng() - 0.5) * 46);
    plate.rot = Math.round((rng() - 0.5) * (plate.type === 'card' ? 42 : 60));
    if (!aabbFits(plate)) continue;
    if (!screwsSpaced(worldScrewPositions(plate), lowerScrews)) continue;
    return true;
  }
  return false;
}

function placeUpper(plate, basePlate, existing, rng) {
  const baseScrews = worldScrewPositions(basePlate);
  const allLowerScrews = existing.flatMap(worldScrewPositions);
  const desiredCoverage = Math.max(1, Math.min(2, Math.ceil(baseScrews.length / 2)));
  let best = null;
  let bestCovers = -1;

  for (let attempt = 0; attempt < 320; attempt += 1) {
    const angle = rng() * Math.PI * 2;
    const distance = 24 + rng() * 124;
    plate.x = Math.round(basePlate.x + Math.cos(angle) * distance);
    plate.y = Math.round(basePlate.y + Math.sin(angle) * distance);
    plate.rot = Math.round((rng() - 0.5) * 68);
    if (!aabbFits(plate)) continue;

    // An upper plate's own bolts must never sit on top of another plate's
    // bolts. Coverage is measured with the same circle-vs-rounded-rectangle
    // test the runtime rules and solver use.
    const ownScrews = worldScrewPositions(plate);
    if (!screwsSpaced(ownScrews, allLowerScrews)) continue;

    const rt = runtimeFor(plate);
    let covers = 0;
    for (const screw of allLowerScrews) {
      if (L.circleIntersectsPlate(rt, screw.x, screw.y, L.BOLT_OCCLUSION_RADIUS)) covers += 1;
    }

    if (covers > bestCovers) {
      bestCovers = covers;
      best = { x: plate.x, y: plate.y, rot: plate.rot };
    }
    if (bestCovers >= desiredCoverage) break;
  }

  if (!best) return false;
  plate.x = best.x;
  plate.y = best.y;
  plate.rot = best.rot;
  return true;
}

function clusterCountFor(plan, plateCount) {
  if (plan.layerMode === 'flat') return plateCount;
  if (plan.layerMode === 'two') return Math.max(1, Math.ceil(plateCount / 2));
  if (plateCount <= 4) return 2;
  if (plateCount <= 8) return 3;
  return 4;
}

function generateLayout(plan, rng) {
  const targetScrews = plan.boxes * L.BOX_CAPACITY;
  const plateCount = plan.plates;
  const clusterCount = clusterCountFor(plan, plateCount);
  const quadrantIndices = chooseQuadrants(rng, clusterCount);

  const counts = new Array(clusterCount).fill(Math.floor(plateCount / clusterCount));
  let extra = plateCount - counts.reduce((a, b) => a + b, 0);
  const countOrder = shuffle(rng, [...Array(clusterCount).keys()]);
  for (let i = 0; i < extra; i += 1) counts[countOrder[i % clusterCount]] += 1;

  const clusters = shuffle(
    rng,
    quadrantIndices.map((quadrantIndex, i) => ({
      center: QUADRANTS[quadrantIndex],
      plateCount: counts[i]
    }))
  );

  const plates = [];
  for (const cluster of clusters) {
    const center = {
      x: cluster.center.x + (rng() - 0.5) * 22,
      y: cluster.center.y + (rng() - 0.5) * 22
    };
    let previous = null;
    for (let k = 0; k < cluster.plateCount; k += 1) {
      const plate = makePlate(rng, k > 0);
      const placed = k === 0
        ? placeBase(plate, center, plates, rng)
        : placeUpper(plate, previous, plates, rng);
      if (!placed) return null;
      plates.push(plate);
      previous = plate;
    }
  }

  // Trim extra bolts so the colour counts can always be split into groups of 3.
  let totalScrews = plates.reduce((sum, p) => sum + p.screws.length, 0);
  if (totalScrews < targetScrews) return null;
  for (let i = plates.length - 1; i >= 0 && totalScrews > targetScrews; i -= 1) {
    const plate = plates[i];
    while (plate.screws.length > 2 && totalScrews > targetScrews) {
      plate.screws.pop();
      totalScrews -= 1;
    }
  }
  if (totalScrews !== targetScrews) return null;
  if (!layoutScrewsSpaced(plates)) return null;

  // Pick distinct colours and split boxes between them (at least one each).
  const colorIds = shuffle(rng, SCREW_COLORS.slice()).slice(0, plan.colors);
  const boxesByColor = new Array(plan.colors).fill(1);
  let remainingBoxes = plan.boxes - plan.colors;
  while (remainingBoxes > 0) {
    for (const colorIndex of shuffle(rng, [...Array(plan.colors).keys()])) {
      if (remainingBoxes <= 0) break;
      boxesByColor[colorIndex] += 1;
      remainingBoxes -= 1;
    }
  }

  const flatScrews = plates.flatMap((p) => p.screws);
  const pool = [];
  colorIds.forEach((color, index) => {
    for (let i = 0; i < boxesByColor[index] * L.BOX_CAPACITY; i += 1) pool.push(color);
  });
  shuffle(rng, pool);
  if (pool.length !== flatScrews.length) return null;
  flatScrews.forEach((screw, index) => {
    screw.color = pool[index];
  });

  const queueMode = plan.queueMode === 'mixed'
    ? ['interleave', 'random', 'grouped'][Math.floor(rng() * 3)]
    : plan.queueMode;
  const boxQueue = buildBoxQueue(colorIds, boxesByColor, queueMode, rng);
  const colorList = colorIds.filter((color, index) => boxesByColor[index] > 0);

  return { plates, colorIds: colorList, boxQueue };
}

function buildBoxQueue(colorIds, boxesByColor, mode, rng) {
  const total = boxesByColor.reduce((a, b) => a + b, 0);
  if (mode === 'interleave') {
    const stacks = colorIds.map((color, index) => new Array(boxesByColor[index]).fill(color));
    const queue = [];
    const order = shuffle(rng, [...Array(colorIds.length).keys()]);
    while (queue.length < total) {
      for (const i of order) {
        if (stacks[i].length) queue.push(stacks[i].pop());
        if (queue.length >= total) break;
      }
    }
    return queue;
  }
  if (mode === 'grouped') {
    const queue = [];
    for (const color of shuffle(rng, colorIds.slice())) {
      const index = colorIds.indexOf(color);
      for (let i = 0; i < boxesByColor[index]; i += 1) queue.push(color);
    }
    return queue;
  }
  const tokens = [];
  colorIds.forEach((color, index) => {
    for (let i = 0; i < boxesByColor[index]; i += 1) tokens.push(color);
  });
  return shuffle(rng, tokens);
}

function planForLevel(id) {
  if (id <= 3) {
    const boxes = id === 3 ? 4 : 3;
    return {
      colors: 2,
      boxes,
      plates: boxes,
      layerMode: 'flat',
      minHidden: 0,
      requireNoHidden: true,
      queueMode: 'interleave',
      randomRange: [0.8, 1.01]
    };
  }
  if (id <= 10) {
    const colors = id <= 6 ? 3 : 4;
    const boxesTable = { 4: 4, 5: 5, 6: 5, 7: 5, 8: 6, 9: 6, 10: 7 };
    const boxes = boxesTable[id];
    return {
      colors,
      boxes,
      plates: boxes,
      layerMode: 'two',
      minHidden: 2,
      queueMode: id <= 6 ? 'interleave' : 'mixed',
      randomRange: [0.35, 1.01]
    };
  }
  if (id <= 25) {
    const colors = 4;
    const boxes = 6 + Math.floor((id - 11) / 4);
    return {
      colors,
      boxes,
      plates: boxes,
      layerMode: 'deep',
      minHidden: 3,
      queueMode: 'mixed',
      randomRange: [0.15, 0.98]
    };
  }
  if (id <= 45) {
    const colors = 5;
    const boxes = 7 + Math.floor((id - 26) / 5);
    return {
      colors,
      boxes,
      plates: boxes,
      layerMode: 'deep',
      minHidden: 3,
      queueMode: 'mixed',
      randomRange: [0.1, 0.95]
    };
  }
  if (id <= 70) {
    const colors = 5;
    const boxes = 8 + Math.floor((id - 46) / 7);
    return {
      colors,
      boxes,
      plates: boxes,
      layerMode: 'deep',
      minHidden: 4,
      queueMode: 'mixed',
      randomRange: [0.07, 0.92]
    };
  }
  if (id <= 90) {
    const colors = 6;
    const boxes = 9 + Math.floor((id - 71) / 7);
    return {
      colors,
      boxes,
      plates: boxes,
      layerMode: 'deep',
      minHidden: 4,
      queueMode: 'mixed',
      randomRange: [0.025, 0.5]
    };
  }
  const colors = 6;
  const boxes = id <= 100 ? 10 : Math.min(TARGET_BOXES_MAX, 11);
  return {
    colors,
    boxes,
    plates: Math.min(boxes, 10),
    layerMode: 'deep',
    minHidden: 5,
    queueMode: 'mixed',
    randomRange: [0.015, 0.4]
  };
}

function countInitialExposure(level) {
  const ctx = L.buildLevel(level);
  const removed = L.freshRemoved(ctx);
  const exposed = L.exposedScrews(ctx, removed);
  const hidden = ctx.screws.length - exposed.length;
  const exposedColors = new Set(exposed.map((i) => ctx.screws[i].color));
  return { ctx, exposed, hidden, exposedColors };
}

function estimateRandomWinRate(ctx, capacity, seed, trials) {
  const rng = L.makeRng(seed);
  let wins = 0;
  for (let t = 0; t < trials; t += 1) {
    let state = L.freshState(ctx, { capacity });
    let finished = false;
    for (let move = 0; move < ctx.screws.length + 1; move += 1) {
      const status = L.statusFor(ctx, state);
      if (status === 'won') {
        finished = true;
        break;
      }
      if (status !== 'playing') break;
      const active = L.activeBoxIndices(ctx, state);
      const legal = [];
      for (let i = 0; i < ctx.screws.length; i += 1) {
        if (state.removed[i] || !L.isExposed(ctx, i, state.removed)) continue;
        const color = ctx.screws[i].color;
        const matches = active.some((bi) => ctx.boxQueue[bi] === color);
        if (matches || state.dock.length < state.capacity) legal.push(i);
      }
      if (!legal.length) break;
      const pick = legal[Math.floor(rng() * legal.length)];
      const result = L.applyMove(ctx, state, pick);
      if (!result) break;
      state = result.state;
    }
    if (finished) wins += 1;
  }
  return wins / trials;
}

function tryGenerateLevel(id, plan, attemptBase, name) {
  const targetScrews = plan.boxes * L.BOX_CAPACITY;
  const maxAttempts = plan.colors >= 6 ? 1500 : 700;
  let fallback = null;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const seed = attemptBase + attempt * 7919;
    const rng = L.makeRng(seed);
    const layout = generateLayout(plan, rng);
    if (!layout) continue;

    const level = {
      id,
      name,
      colors: layout.colorIds,
      seed,
      boxQueue: layout.boxQueue,
      plates: layout.plates
    };

    const validation = L.validateLevelData(level);
    if (!validation.ok) continue;

    const info = countInitialExposure(level);
    if (info.ctx.screws.length !== targetScrews) continue;
    if (info.exposed.length < 2) continue;
    if (info.exposedColors.size < 2) continue;
    if (plan.requireNoHidden && info.hidden !== 0) continue;
    if (info.hidden < (plan.minHidden || 0)) continue;

    const solved = L.solve(info.ctx, L.freshState(info.ctx), {
      nodeLimit: 200000,
      timeLimitMs: 2600
    });
    if (!solved.found) continue;

    const randomWinRate = estimateRandomWinRate(
      info.ctx,
      info.ctx.dockCapacity,
      seed ^ 0x51ed270b,
      80
    );
    const candidate = {
      level,
      attempts: attempt + 1,
      stats: {
        screws: info.ctx.screws.length,
        boxes: level.boxQueue.length,
        colors: plan.colors,
        hidden: info.hidden,
        exposedColors: info.exposedColors.size,
        solutionMoves: solved.solution.length,
        solverNodes: solved.nodes,
        randomWinRate: Number(randomWinRate.toFixed(3)),
        queueMode: plan.queueMode
      }
    };
    if (randomWinRate > 0 && (!fallback || randomWinRate > fallback.stats.randomWinRate)) {
      fallback = candidate;
    }
    const [minWin, maxWin] = plan.randomRange || [0, 1.01];
    if (randomWinRate < minWin || randomWinRate > maxWin) continue;

    return candidate;
  }
  if (fallback) return fallback;
  throw new Error(`Could not generate level ${id}`);
}

function main() {
  const levels = [];
  const report = [];
  const started = Date.now();
  console.log(`Generating ${LEVELS_TOTAL} levels...`);
  for (let i = 0; i < LEVELS_TOTAL; i += 1) {
    const id = i + 1;
    const plan = planForLevel(id);
    const result = tryGenerateLevel(id, plan, 1000000 + id * 100000, LEVEL_TITLES[i]);
    levels.push(result.level);
    report.push({ id, attempts: result.attempts, ...result.stats });
    console.log(
      `Level ${String(id).padStart(3, '0')}  ${result.level.name.padEnd(16)}  ` +
      `${result.stats.screws} bolts  ${result.stats.boxes} boxes  ` +
      `${result.stats.colors} colours  ${result.stats.hidden} hidden  ` +
      `random=${result.stats.randomWinRate.toFixed(2)}  ` +
      `${result.attempts} tries  ${result.stats.solverNodes} nodes`
    );
  }

  const payload = {
    version: 2,
    generatedAt: new Date().toISOString().slice(0, 10),
    title: 'PinGlass: Color Screw Puzzle',
    rules: {
      boxCapacity: L.BOX_CAPACITY,
      openBoxes: L.OPEN_BOXES,
      dockCapacity: L.DOCK_CAPACITY,
      maxDockCapacity: L.MAX_DOCK_CAPACITY
    },
    levels
  };

  const outPath = path.join(ROOT, 'game', 'js', 'levels.js');
  const content =
    '/*\n' +
    ' * PinGlass levels. GENERATED by tools/generate-levels.mjs.\n' +
    ' * Edit the generator, then re-run it; do not hand-edit this file.\n' +
    ' * Every level was checked by the solver in game/js/logic.js.\n' +
    ' */\n' +
    '(function (root, factory) {\n' +
    "  'use strict';\n" +
    '  const data = factory();\n' +
    "  if (typeof module === 'object' && module.exports) {\n" +
    '    module.exports = data;\n' +
    '  } else {\n' +
    '    root.BoltJamLevels = data;\n' +
    '  }\n' +
    "})(typeof globalThis !== 'undefined' ? globalThis : this, function () {\n" +
    "  'use strict';\n" +
    '  return ' + JSON.stringify(payload, null, 2) + ';\n' +
    '});\n';
  writeFileSync(outPath, content, 'utf8');
  writeFileSync(
    path.join(ROOT, 'tools', 'levels-report.json'),
    JSON.stringify(
      {
        generatedAt: payload.generatedAt,
        seconds: ((Date.now() - started) / 1000).toFixed(1),
        report
      },
      null,
      2
    ) + '\n',
    'utf8'
  );
  console.log(`\nWrote ${levels.length} levels in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.log(outPath);
}

main();
