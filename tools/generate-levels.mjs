/*
 * Generates the 24 prototype levels.
 *
 * Every accepted level has been checked by the shared solver, so each one has
 * at least one complete solution with its starting number of boxes.
 *
 * Run: node tools/generate-levels.mjs
 */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const L = require('../game/js/logic.js');
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const BOUNDS = { left: 30, right: 690, top: 156, bottom: 962 };
const SCREW_COLORS = L.COLORS.map((c) => c.id);

const LEVEL_TITLES = [
  'First Twist',
  'Glass Garden',
  'Tiny Rays',
  'Four Corners',
  'Bolt Jumble',
  'Window Panes',
  'Amber Hour',
  'Petals & Pins',
  'Sky Shelf',
  'Tangled Glass',
  'Loose Threads',
  'Echo Plates',
  'Cool Current',
  'Violet Haze',
  'Shard Stack',
  'Paper Planes',
  'Frosted Knot',
  'Night Shift',
  'Crystal Web',
  'Mint Static',
  'Prism Clash',
  'Orbit Theory',
  'Glitter Trap',
  'Final Bloom'
];

// Level plan
//   1-4   : 3 colours, 4 boxes       (learn the controls)
//   5-14  : 4 colours, 3 boxes       (the squeeze starts)
//   15-24 : 5 colours, 4 boxes       (new colour, bigger stacks)
// The "squeeze" levels (more colours than boxes) are the strategic heart of
// the game. Every accepted level still has a checked no-ad solution.
const PLAN = [
  { colors: 3, plates: 4, boxes: 4 },
  { colors: 3, plates: 4, boxes: 4 },
  { colors: 3, plates: 5, boxes: 4 },
  { colors: 3, plates: 5, boxes: 4 },
  { colors: 4, plates: 5, boxes: 3 },
  { colors: 4, plates: 5, boxes: 3 },
  { colors: 4, plates: 6, boxes: 3 },
  { colors: 4, plates: 6, boxes: 3 },
  { colors: 4, plates: 6, boxes: 3 },
  { colors: 4, plates: 6, boxes: 3 },
  { colors: 4, plates: 7, boxes: 3 },
  { colors: 4, plates: 7, boxes: 3 },
  { colors: 4, plates: 7, boxes: 3 },
  { colors: 4, plates: 7, boxes: 3 },
  { colors: 5, plates: 7, boxes: 4 },
  { colors: 5, plates: 7, boxes: 4 },
  { colors: 5, plates: 7, boxes: 4 },
  { colors: 5, plates: 7, boxes: 4 },
  { colors: 5, plates: 8, boxes: 4 },
  { colors: 5, plates: 8, boxes: 4 },
  { colors: 5, plates: 8, boxes: 4 },
  { colors: 5, plates: 8, boxes: 4 },
  { colors: 5, plates: 8, boxes: 4 },
  { colors: 5, plates: 8, boxes: 4 }
];

function shuffle(rng, array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function plateTemplate(rng, isUpper) {
  if (!isUpper && rng() < 0.3) {
    return {
      type: 'card',
      w: Math.round(152 + rng() * 62),
      h: Math.round(108 + rng() * 44),
      screws: 4,
      radius: 27
    };
  }
  const w = isUpper ? Math.round(176 + rng() * 112) : Math.round(212 + rng() * 116);
  const h = Math.round(66 + rng() * 24);
  const screws = L.weightedPick(rng, [
    [2, 0.2],
    [3, 0.5],
    [4, 0.3]
  ]);
  return {
    type: 'bar',
    w,
    h,
    screws,
    radius: Math.round(h / 2)
  };
}

function makeScrewPositions(template) {
  const { w, h, type, screws } = template;
  if (type === 'card') {
    const inset = 26;
    return [
      { x: inset, y: inset },
      { x: w - inset, y: inset },
      { x: inset, y: h - inset },
      { x: w - inset, y: h - inset }
    ];
  }
  const fractions = {
    2: [0.25, 0.75],
    3: [0.18, 0.5, 0.82],
    4: [0.12, 0.37, 0.63, 0.88]
  }[screws];
  return fractions.map((f) => ({ x: Math.round(w * f), y: Math.round(h / 2) }));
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

function pointInsideRuntime(rt, wx, wy) {
  const dx = wx - rt.x;
  const dy = wy - rt.y;
  const x = dx * rt.cos + dy * rt.sin + rt.w / 2;
  const y = -dx * rt.sin + dy * rt.cos + rt.h / 2;
  if (x < 0 || x > rt.w || y < 0 || y > rt.h) return false;
  const r = L.clamp(rt.radius, 0, Math.min(rt.w, rt.h) / 2);
  const nx = L.clamp(x, r, rt.w - r);
  const ny = L.clamp(y, r, rt.h - r);
  const ddx = x - nx;
  const ddy = y - ny;
  return ddx * ddx + ddy * ddy <= r * r + 1e-6;
}

// Four anchor zones. A level is built from 2-4 small clusters placed in these
// zones, which keeps the glass spread across the board instead of piled up.
const QUADRANTS = [
  { x: 215, y: 365 },
  { x: 505, y: 365 },
  { x: 215, y: 790 },
  { x: 505, y: 790 }
];

function clusterCountFor(plateCount) {
  if (plateCount <= 3) return 2;
  if (plateCount <= 6) return 3;
  return 4;
}

function chooseQuadrants(rng, count) {
  if (count >= 4) return [0, 1, 2, 3];
  if (count === 3) {
    const skip = Math.floor(rng() * 4);
    return [0, 1, 2, 3].filter((i) => i !== skip);
  }
  // Two clusters: use a diagonal pair so the level still spans the board.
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

function placeBase(plate, center, rng) {
  for (let attempt = 0; attempt < 70; attempt += 1) {
    plate.x = Math.round(center.x + (rng() - 0.5) * 44);
    plate.y = Math.round(center.y + (rng() - 0.5) * 44);
    plate.rot = Math.round((rng() - 0.5) * (plate.type === 'card' ? 42 : 64));
    if (aabbFits(plate)) return true;
  }
  return false;
}

/**
 * Place the second plate of a cluster. It sits near its base plate and is
 * scored on how many lower bolts it covers, which creates the glass layering.
 */
function placeUpper(plate, basePlate, existing, rng) {
  const baseScrews = worldScrewPositions(basePlate);
  const allLowerScrews = existing.flatMap(worldScrewPositions);
  const desiredCoverage = Math.max(1, Math.min(2, Math.ceil(baseScrews.length / 2)));
  let best = null;
  let bestCovers = -1;

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const angle = rng() * Math.PI * 2;
    const distance = 26 + rng() * 120;
    plate.x = Math.round(basePlate.x + Math.cos(angle) * distance);
    plate.y = Math.round(basePlate.y + Math.sin(angle) * distance);
    plate.rot = Math.round((rng() - 0.5) * 64);
    if (!aabbFits(plate)) continue;

    const rt = runtimeFor(plate);
    let covers = 0;
    for (const screw of allLowerScrews) {
      if (pointInsideRuntime(rt, screw.x, screw.y)) covers += 1;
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

function assignColors(screws, colorIds, rng) {
  const total = screws.length;
  const n = colorIds.length;
  if (total < n * 3) return null;
  const counts = new Array(n).fill(Math.floor(total / n));
  let extra = total - counts.reduce((a, b) => a + b, 0);
  const order = shuffle(rng, [...Array(n).keys()]);
  for (let i = 0; i < extra; i += 1) counts[order[i % n]] += 1;
  const pool = [];
  colorIds.forEach((color, index) => {
    for (let i = 0; i < counts[index]; i += 1) pool.push(color);
  });
  shuffle(rng, pool);
  return pool;
}

function generateLayout(plan, rng) {
  const plateCount = plan.plates;
  const clusterCount = clusterCountFor(plateCount);
  const quadrantIndices = chooseQuadrants(rng, clusterCount);

  // Split the plates between clusters, then shuffle which cluster gets the
  // extra plate so two levels with the same count still look different.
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
      x: cluster.center.x + (rng() - 0.5) * 26,
      y: cluster.center.y + (rng() - 0.5) * 26
    };
    let previous = null;

    for (let k = 0; k < cluster.plateCount; k += 1) {
      const plate = makePlate(rng, k > 0);
      const placed = k === 0
        ? placeBase(plate, center, rng)
        : placeUpper(plate, previous, plates, rng);
      if (!placed) return null;
      plates.push(plate);
      previous = plate;
    }
  }

  const colorIds = rng() < 0.5
    ? SCREW_COLORS.slice(0, plan.colors)
    : shuffle(rng, [...SCREW_COLORS]).slice(0, plan.colors);
  const flatScrews = plates.flatMap((p) => p.screws);
  const colors = assignColors(flatScrews, colorIds, rng);
  if (!colors) return null;
  flatScrews.forEach((s, i) => {
    s.color = colors[i];
  });

  return { plates, colorIds, flatScrews };
}

function countInitialExposure(level) {
  const ctx = L.buildLevel(level);
  const removed = L.freshRemoved(ctx);
  const exposed = L.exposedScrews(ctx, removed);
  const hidden = ctx.screws.length - exposed.length;
  const exposedColors = new Set(exposed.map((i) => ctx.screws[i].color));
  return { ctx, exposed, hidden, exposedColors };
}

function allColorsRemoved(ctx, removed) {
  for (let i = 0; i < removed.length; i += 1) if (!removed[i]) return false;
  return true;
}

/**
 * A deterministic random-player estimate. It is not a human playtest, but it
 * is a useful filter: if random legal moves almost always finish the level,
 * there is very little box pressure; if they almost never do, the level is
 * probably too punishing for a casual first game.
 */
function estimateRandomWinRate(ctx, boxSlots, seed, trials) {
  const rng = L.makeRng(seed);
  let wins = 0;
  for (let t = 0; t < trials; t += 1) {
    let removed = L.freshRemoved(ctx);
    let boxes = L.freshBoxes(boxSlots);
    let finished = false;
    for (let move = 0; move < ctx.screws.length + 1; move += 1) {
      if (allColorsRemoved(ctx, removed)) {
        finished = true;
        break;
      }
      const legal = [];
      for (let i = 0; i < ctx.screws.length; i += 1) {
        if (removed[i] || !L.isExposed(ctx, i, removed)) continue;
        if (L.findBoxSlot(boxes, ctx.screws[i].color) !== -1) legal.push(i);
      }
      if (legal.length === 0) break;
      const pick = legal[Math.floor(rng() * legal.length)];
      const next = L.nextStateForMove(ctx, removed, boxes, pick);
      removed = next.removed;
      boxes = next.boxes;
    }
    if (finished) wins += 1;
  }
  return wins / trials;
}

function randomWinRateRange(id) {
  if (id <= 4) return [0, 1.01];
  if (id <= 10) return [0.4, 0.97];
  if (id <= 14) return [0.25, 0.92];
  if (id <= 18) return [0.35, 0.94];
  if (id <= 21) return [0.22, 0.9];
  return [0.15, 0.82];
}

function tryGenerateLevel(id, plan, attemptBase) {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const seed = attemptBase + attempt * 7919;
    const rng = L.makeRng(seed);
    const layout = generateLayout(plan, rng);
    if (!layout) continue;

    const level = {
      id,
      name: LEVEL_TITLES[id - 1] || `Level ${id}`,
      boxSlots: plan.boxes,
      colors: layout.colorIds,
      seed,
      plates: layout.plates
    };

    const info = countInitialExposure(level);
    const minHidden = id <= 4 ? 1 : id <= 10 ? 2 : id >= 19 ? 4 : 3;
    if (info.exposed.length < 2) continue;
    if (info.hidden < minHidden) continue;
    if (info.exposedColors.size < 2) continue;

    // For squeeze levels, expose enough colours that the box choice matters.
    if (plan.colors > plan.boxes) {
      const colourTarget = id >= 19 ? plan.colors : Math.min(plan.colors, 4);
      if (info.exposedColors.size < colourTarget) continue;
    }

    const solved = L.solve(info.ctx, L.freshRemoved(info.ctx), L.freshBoxes(plan.boxes), {
      nodeLimit: 180000,
      timeLimitMs: 2500
    });
    if (!solved.found) continue;

    const randomWinRate = estimateRandomWinRate(info.ctx, plan.boxes, seed ^ 0x51ed270b, 180);
    const [minWin, maxWin] = randomWinRateRange(id);
    if (randomWinRate < minWin || randomWinRate > maxWin) continue;

    return {
      level,
      attempts: attempt + 1,
      stats: {
        screws: info.ctx.screws.length,
        exposed: info.exposed.length,
        hidden: info.hidden,
        exposedColors: info.exposedColors.size,
        solutionMoves: solved.solution.length,
        solverNodes: solved.nodes,
        randomWinRate: Number(randomWinRate.toFixed(3))
      }
    };
  }
  throw new Error(`Could not generate level ${id}`);
}

function main() {
  const levels = [];
  const report = [];
  const started = Date.now();
  for (let i = 0; i < PLAN.length; i += 1) {
    const id = i + 1;
    const result = tryGenerateLevel(id, PLAN[i], 1000000 + id * 100000);
    levels.push(result.level);
    report.push({ id, attempts: result.attempts, ...result.stats });
    console.log(
      `Level ${String(id).padStart(2, '0')}  ${result.level.name.padEnd(14)}  ` +
      `${result.stats.screws} bolts  ${result.stats.hidden} hidden  ` +
      `${result.stats.exposedColors} colours open  ${result.level.boxSlots} boxes  ` +
      `random=${result.stats.randomWinRate.toFixed(2)}  ${result.attempts} tries  ` +
      `${result.stats.solverNodes} solver nodes`
    );
  }

  const payload = {
    version: 1,
    generatedAt: '2026-12-15',
    title: 'BoltJam: Color Screw Puzzle',
    levels
  };

  const outPath = path.join(ROOT, 'game', 'js', 'levels.js');
  const content =
    '/*\n' +
    ' * BoltJam levels. GENERATED by tools/generate-levels.mjs.\n' +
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
    JSON.stringify({ generatedAt: payload.generatedAt, seconds: ((Date.now() - started) / 1000).toFixed(1), report }, null, 2) + '\n',
    'utf8'
  );
  console.log(`\nWrote ${levels.length} levels in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.log(outPath);
}

main();
