/*
 * Generates the PinGlass level set (target: 100+ levels).
 *
 * New PRD rules:
 *   - At most 2 toolboxes are open at once.
 *   - Each toolbox needs 3 matching bolts.
 *   - Bolts without a matching open toolbox wait in a 4-hole dock (+1 locked
 *     hole unlockable with the Extra Hole booster).
 *   - Obstacles: ice, mystery, key/lock and bomb bolts.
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
const LEVEL_START = Math.max(1, Number(process.env.LEVEL_START) || 1);
const LEVELS_OUT = process.env.LEVELS_OUT || '';
// TARGET_BOXES_MAX is kept for reference; current plans top out at 12 boxes.
const TARGET_BOXES_MAX = 12;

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

const LEVEL_TITLES = makeTitles(Math.max(120, LEVEL_START + LEVELS_TOTAL - 1));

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

  const queueMode = plan.queueMode === 'mixed'
    ? ['interleave', 'random', 'grouped'][Math.floor(rng() * 3)]
    : plan.queueMode;
  const boxQueue = buildBoxQueue(colorIds, boxesByColor, queueMode, rng);
  const colorList = colorIds.filter((color, index) => boxesByColor[index] > 0);
  const probe = L.buildLevel({ plates, boxQueue, colors: colorList });

  // Trap-first colours: active box colours belong under plates; decoys sit on
  // the bolts the player can tap immediately.
  if (!assignTrapFirstColors(plates, probe, boxQueue, colorIds, boxesByColor, rng)) return null;
  if (plan.trapReject) {
    const flatScrews = plates.flatMap((plate) => plate.screws);
    const topSlots = [];
    for (let i = 0; i < flatScrews.length; i += 1) {
      if (probe.covers[i].length === 0) topSlots.push(i);
    }
    if (activeBoxesFillableFromTop(boxQueue, topSlots, flatScrews)) return null;
  }
  if (!assignObstacles(plates, probe, plan, rng)) return null;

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

function pickColorForSlot(rng, colorIds, remaining, activeColors, isHidden) {
  const options = [];
  let total = 0;
  for (const colorId of colorIds) {
    if (!remaining[colorId]) continue;
    const active = activeColors.has(colorId);
    let weight = isHidden
      ? (active ? 1.4 : 0.9)
      : (active ? 0.7 : 1.05);
    // Tiny jitter keeps repeated colors from clustering by accident.
    weight *= 0.85 + rng() * 0.3;
    options.push({ colorId, weight });
    total += weight;
  }
  if (!options.length) return null;
  let roll = rng() * total;
  for (const option of options) {
    roll -= option.weight;
    if (roll <= 0) {
      remaining[option.colorId] -= 1;
      return option.colorId;
    }
  }
  const last = options[options.length - 1];
  remaining[last.colorId] -= 1;
  return last.colorId;
}

/**
 * Trap-first colouring: put currently-needed box colours under/hidden plates
 * and decoy colours on the bolts that are exposed at level start.
 */
function assignTrapFirstColors(plates, probe, boxQueue, colorIds, boxesByColor, rng) {
  const flatScrews = plates.flatMap((plate) => plate.screws);
  const remaining = {};
  colorIds.forEach((colorId, index) => {
    remaining[colorId] = boxesByColor[index] * L.BOX_CAPACITY;
  });
  const activeColors = new Set(boxQueue.slice(0, Math.min(L.OPEN_BOXES, boxQueue.length)));
  // One shuffled pass with per-slot weights: covered bolts prefer the active
  // box colours, while top bolts prefer decoys. The rejection check below is
  // the hard guarantee that both open boxes cannot be filled from top bolts.
  const slots = [...Array(flatScrews.length).keys()];
  shuffle(rng, slots);
  for (const index of slots) {
    const hidden = probe.covers[index].length > 0;
    flatScrews[index].color = pickColorForSlot(rng, colorIds, remaining, activeColors, hidden);
  }
  return Object.values(remaining).every((count) => count === 0);
}

function activeBoxesFillableFromTop(boxQueue, topSlots, flatScrews) {
  const topCounts = {};
  for (const index of topSlots) {
    const color = flatScrews[index].color;
    topCounts[color] = (topCounts[color] || 0) + 1;
  }
  const needed = new Map();
  const open = Math.min(L.OPEN_BOXES, boxQueue.length);
  for (let boxIndex = 0; boxIndex < open; boxIndex += 1) {
    const color = boxQueue[boxIndex];
    needed.set(color, (needed.get(color) || 0) + L.BOX_CAPACITY);
  }
  return [...needed.entries()].every(([color, count]) => (topCounts[color] || 0) >= count);
}

function takeUnused(pools, count, used, rng) {
  const out = [];
  const chosen = new Set();
  for (const pool of pools) {
    const shuffled = shuffle(rng, pool.slice());
    for (const index of shuffled) {
      if (out.length >= count) return out;
      if (used[index] || chosen.has(index)) continue;
      chosen.add(index);
      out.push(index);
    }
  }
  return out;
}

/**
 * Assign ice, mystery, lock/key pairs and bombs to distinct bolts. Every
 * obstacle is assigned to a different bolt so the UI never has to explain two
 * overlapping badges on one head.
 */
function assignObstacles(plates, probe, plan, rng) {
  const flatScrews = plates.flatMap((plate) => plate.screws);
  const allIndices = [...Array(flatScrews.length).keys()];
  const top = [];
  const hidden = [];
  for (let i = 0; i < flatScrews.length; i += 1) {
    if (probe.covers[i].length === 0) top.push(i);
    else hidden.push(i);
  }
  const used = new Uint8Array(flatScrews.length);
  const specs = plan.obstacles;

  const lockLocks = top.length ? [top, allIndices] : [allIndices];
  const keyPools = hidden.length ? [hidden, allIndices] : [allIndices];
  for (let pair = 0; pair < specs.lockPairs; pair += 1) {
    const lock = takeUnused(lockLocks, 1, used, rng)[0];
    if (lock == null) return false;
    used[lock] = 1;
    const key = takeUnused(keyPools, 1, used, rng)[0];
    if (key == null) return false;
    used[key] = 1;
    flatScrews[lock].lockedBy = key;
  }

  const bombPicks = takeUnused([top, allIndices], specs.bombCount, used, rng);
  if (bombPicks.length !== specs.bombCount) return false;
  for (const index of bombPicks) {
    used[index] = 1;
    flatScrews[index].bombLimit = specs.bombLimit;
  }

  const icePicks = takeUnused([top, allIndices], specs.iceCount, used, rng);
  if (icePicks.length !== specs.iceCount) return false;
  for (const index of icePicks) {
    used[index] = 1;
    flatScrews[index].ice = specs.iceValue;
  }

  const mysteryPicks = takeUnused([hidden, allIndices], specs.mysteryCount, used, rng);
  if (mysteryPicks.length !== specs.mysteryCount) return false;
  for (const index of mysteryPicks) {
    used[index] = 1;
    flatScrews[index].mystery = true;
  }
  return true;
}

function difficultyFor(id) {
  if (id % 10 === 0) return 'boss';
  if (id % 5 === 0) return 'hard';
  return 'normal';
}

/**
 * Obstacle counts for a level. Counts are deterministic per level so the
 * difficulty curve is repeatable and easy to validate.
 */
function obstaclesFor(id, difficulty) {
  const obstacles = {
    iceCount: 0,
    iceValue: 2,
    mysteryCount: 0,
    lockPairs: 0,
    bombCount: 0,
    bombLimit: 7
  };

  if (id >= 6) {
    if (id <= 7) obstacles.iceCount = 1;
    else if (id <= 10) obstacles.iceCount = 2;
    else if (id <= 19) obstacles.iceCount = id === 10 ? 2 : 3;
    else if (id <= 45) obstacles.iceCount = 3;
    else if (id <= 70) obstacles.iceCount = 4;
    else obstacles.iceCount = 5;
    obstacles.iceValue = id >= 56 ? 3 : 2;
  }

  if (id >= 12) {
    if (id <= 15) obstacles.mysteryCount = 1;
    else if (id <= 29) obstacles.mysteryCount = 2;
    else if (id <= 70) obstacles.mysteryCount = 3;
    else obstacles.mysteryCount = 4;
  }

  if (id >= 20) {
    if (id <= 29) obstacles.lockPairs = 1;
    else if (id <= 70) obstacles.lockPairs = 2;
    else obstacles.lockPairs = 3;
  }

  if (id >= 30 && id <= 70) {
    if (difficulty !== 'normal') {
      obstacles.bombCount = difficulty === 'boss' ? 2 : 1;
      obstacles.bombLimit = 7;
    }
  } else if (id >= 71) {
    obstacles.bombCount = difficulty === 'boss' ? 3 : 2;
    obstacles.bombLimit = difficulty === 'boss' ? 10 : 9;
  }
  return obstacles;
}

function boxesFor(id) {
  if (id <= 2) return 3;
  if (id === 3) return 4;
  if (id === 4) return 5;
  if (id === 5) return 6;
  if (id === 6 || id === 7) return 6;
  if (id === 8 || id === 9) return 7;
  if (id === 10) return 8;
  if (id <= 19) return 8;
  if (id <= 29) return 9;
  if (id <= 39) return 10;
  if (id <= 90) return 11;
  return 12;
}

function planForLevel(id) {
  const difficulty = difficultyFor(id);
  const boxes = boxesFor(id);
  const colors = id <= 2 ? 2 : id <= 4 ? 3 : id === 5 ? 4 : id <= 8 ? 4 : id <= 45 ? 5 : 6;
  let layerMode;
  let queueMode;
  let minHidden;
  let requireNoHidden = false;
  let randomRange;

  if (id <= 2) {
    layerMode = 'flat';
    queueMode = 'interleave';
    minHidden = 0;
    requireNoHidden = true;
    randomRange = [0.65, 1.01];
  } else if (id <= 4) {
    layerMode = 'two';
    queueMode = id === 3 ? 'interleave' : 'mixed';
    minHidden = 2;
    randomRange = [0.18, 0.45];
  } else if (id === 5) {
    layerMode = 'deep';
    queueMode = 'mixed';
    minHidden = 3;
    randomRange = [0.08, 0.22];
  } else if (id <= 10) {
    layerMode = 'deep';
    queueMode = 'mixed';
    minHidden = 3;
    randomRange = {
      6: [0.12, 0.25],
      7: [0.10, 0.22],
      8: [0.08, 0.20],
      9: [0.06, 0.16],
      10: [0.04, 0.12]
    }[id];
  } else if (id <= 19) {
    layerMode = 'deep';
    queueMode = 'mixed';
    minHidden = 3;
    if (id === 15) randomRange = [0.03, 0.10];
    else randomRange = [0.05, 0.18];
  } else if (id <= 29) {
    layerMode = 'deep';
    queueMode = 'mixed';
    minHidden = 4;
    randomRange = [0.02, 0.14];
  } else if (id <= 70) {
    layerMode = 'deep';
    queueMode = 'mixed';
    minHidden = 4;
    randomRange = [0.02, 0.14];
  } else {
    layerMode = 'deep';
    queueMode = 'mixed';
    minHidden = 5;
    randomRange = [0.015, 0.08];
  }

  return {
    difficulty,
    colors,
    boxes,
    plates: id >= 91 ? Math.min(boxes, 11) : boxes,
    layerMode,
    minHidden,
    requireNoHidden,
    queueMode,
    randomRange,
    trapReject: id >= 4,
    obstacles: obstaclesFor(id, difficulty)
  };
}

function countInitialExposure(level) {
  const ctx = L.buildLevel(level);
  const state = L.freshState(ctx);
  const exposed = L.exposedScrews(ctx, state);
  const exposedColors = new Set(exposed.map((i) => ctx.screws[i].color));
  let hidden = 0;
  for (let i = 0; i < ctx.screws.length; i += 1) {
    if (ctx.covers[i].length > 0) hidden += 1;
  }
  return { ctx, state, exposed, hidden, exposedColors };
}

function obstacleStats(ctx) {
  const stats = { ice: 0, mystery: 0, locks: 0, bombs: 0 };
  for (const screw of ctx.screws) {
    if (screw.ice > 0) stats.ice += 1;
    if (screw.mystery) stats.mystery += 1;
    if (screw.lockedBy != null) stats.locks += 1;
    if (screw.bombLimit != null) stats.bombs += 1;
  }
  return stats;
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
        if (state.removed[i] || !L.isExposed(ctx, i, state)) continue;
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

function levelStats(info, level, plan, randomWinRate, inBand, solved) {
  const traps = obstacleStats(info.ctx);
  return {
    screws: info.ctx.screws.length,
    boxes: level.boxQueue.length,
    colors: plan.colors,
    difficulty: plan.difficulty,
    hidden: info.hidden,
    exposedColors: info.exposedColors.size,
    ice: traps.ice,
    mystery: traps.mystery,
    locks: traps.locks,
    bombs: traps.bombs,
    solutionMoves: solved.solution.length,
    solverNodes: solved.nodes,
    randomWinRate: Number(randomWinRate.toFixed(3)),
    randomMin: plan.randomRange[0],
    randomMax: plan.randomRange[1],
    randomInBand: inBand,
    queueMode: plan.queueMode
  };
}

function tryGenerateLevel(id, plan, attemptBase, name) {
  const targetScrews = plan.boxes * L.BOX_CAPACITY;
  const maxAttempts = plan.colors >= 6 ? 3200 : plan.colors === 5 ? 2200 : 700;
  const [minWin, maxWin] = plan.randomRange || [0, 1.01];
  const solveOptions = {
    nodeLimit: 320000,
    timeLimitMs: plan.colors >= 6 ? 3500 : 2800
  };
  const fallbackPool = [];
  const zeroFallbackPool = [];
  const FALLBACK_KEEP = 32;
  const ZERO_FALLBACK_KEEP = 96;
  let zeroCandidates = 0;
  const debug = {
    layoutFail: 0,
    validationFail: 0,
    sizeFail: 0,
    exposureFail: 0,
    hiddenFail: 0,
    randomZero: 0,
    outOfBand: 0,
    inBandSolveFail: 0,
    fallbackSolveFail: 0
  };

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const seed = attemptBase + attempt * 7919;
    const rng = L.makeRng(seed);
    const layout = generateLayout(plan, rng);
    if (!layout) {
      debug.layoutFail += 1;
      continue;
    }

    const level = {
      id,
      name,
      difficulty: plan.difficulty,
      colors: layout.colorIds,
      seed,
      boxQueue: layout.boxQueue,
      plates: layout.plates
    };

    const validation = L.validateLevelData(level);
    if (!validation.ok) {
      debug.validationFail += 1;
      continue;
    }

    const info = countInitialExposure(level);
    if (info.ctx.screws.length !== targetScrews) {
      debug.sizeFail += 1;
      continue;
    }
    if (info.exposed.length < 2 || info.exposedColors.size < 2) {
      debug.exposureFail += 1;
      continue;
    }
    if (plan.requireNoHidden && info.hidden !== 0) {
      debug.hiddenFail += 1;
      continue;
    }
    if (info.hidden < (plan.minHidden || 0)) {
      debug.hiddenFail += 1;
      continue;
    }

    // Measure the random-play rate BEFORE running the expensive solver. Most
    // layouts miss the target band, so this avoids solving thousands of layouts
    // that will be thrown away anyway.
    const randomWinRate = estimateRandomWinRate(
      info.ctx,
      info.ctx.dockCapacity,
      seed ^ 0x51ed270b,
      80
    );
    const inBand = randomWinRate >= minWin && randomWinRate <= maxWin;
    if (!inBand && randomWinRate <= 0) {
      debug.randomZero += 1;
      zeroCandidates += 1;
      // Reservoir-sample zero-rate layouts across the whole search. They are
      // only solved and accepted if no in-band or positive-rate fallback exists;
      // the report marks them randomInBand=false so the stricter late-game
      // curve is not hidden behind a target badge.
      const sampled = {
        level: JSON.parse(JSON.stringify(level)),
        attempt: attempt + 1
      };
      if (zeroFallbackPool.length < ZERO_FALLBACK_KEEP) {
        zeroFallbackPool.push(sampled);
      } else {
        const replaceAt = Math.floor(rng() * zeroCandidates);
        if (replaceAt < ZERO_FALLBACK_KEEP) zeroFallbackPool[replaceAt] = sampled;
      }
      continue;
    }

    if (inBand) {
      const solved = L.solve(info.ctx, L.freshState(info.ctx), solveOptions);
      if (!solved.found) {
        debug.inBandSolveFail += 1;
        continue;
      }
      return {
        level,
        attempts: attempt + 1,
        stats: levelStats(info, level, plan, randomWinRate, true, solved)
      };
    }

    debug.outOfBand += 1;
    // Keep a small, nearest-to-band fallback pool without solving yet. If the
    // search exhausts, the best fallbacks are solved one by one.
    const distance = randomWinRate < minWin
      ? minWin - randomWinRate
      : randomWinRate > maxWin ? randomWinRate - maxWin : 0;
    if (fallbackPool.length < FALLBACK_KEEP || distance < fallbackPool[fallbackPool.length - 1].distance) {
      fallbackPool.push({
        level: JSON.parse(JSON.stringify(level)),
        attempt: attempt + 1,
        distance
      });
      fallbackPool.sort((a, b) => a.distance - b.distance);
      if (fallbackPool.length > FALLBACK_KEEP) fallbackPool.pop();
    }
  }

  // If no in-band layout appeared, solve the closest candidates. Any accepted
  // fallback is still solver-proven and returns here with randomInBand=false so
  // the report makes the deviation visible instead of hiding it.
  for (const fallback of fallbackPool) {
    const ctx = L.buildLevel(fallback.level);
    const solved = L.solve(ctx, L.freshState(ctx), solveOptions);
    if (!solved.found) {
      debug.fallbackSolveFail += 1;
      continue;
    }
    const info = countInitialExposure(fallback.level);
    const randomWinRate = estimateRandomWinRate(
      ctx,
      ctx.dockCapacity,
      fallback.level.seed ^ 0x51ed270b,
      80
    );
    return {
      level: fallback.level,
      attempts: fallback.attempt,
      stats: levelStats(info, fallback.level, plan, randomWinRate, false, solved)
    };
  }

  // A 4-hole dock with six colours and bombs can make random tapping genuinely
  // unwinnable even though a human plan exists. Only when every in-band and
  // positive-rate fallback fails do we accept a solver-proven zero-rate layout.
  for (const fallback of zeroFallbackPool) {
    const ctx = L.buildLevel(fallback.level);
    const solved = L.solve(ctx, L.freshState(ctx), solveOptions);
    if (!solved.found) {
      debug.fallbackSolveFail += 1;
      continue;
    }
    const info = countInitialExposure(fallback.level);
    return {
      level: fallback.level,
      attempts: fallback.attempt,
      stats: levelStats(info, fallback.level, plan, 0, false, solved)
    };
  }
  throw new Error(`Could not generate level ${id}: ${JSON.stringify({ plan: { boxes: plan.boxes, plates: plan.plates, colors: plan.colors, randomRange: plan.randomRange, obstacles: plan.obstacles }, debug, fallbackPool: fallbackPool.length, zeroFallbackPool: zeroFallbackPool.length })}`);
}

function main() {
  const levels = [];
  const report = [];
  const started = Date.now();
  console.log(`Generating levels ${LEVEL_START}-${LEVEL_START + LEVELS_TOTAL - 1}...`);
  for (let i = 0; i < LEVELS_TOTAL; i += 1) {
    const id = LEVEL_START + i;
    const plan = planForLevel(id);
    const result = tryGenerateLevel(id, plan, 1000000 + id * 100000, LEVEL_TITLES[id - 1]);
    levels.push(result.level);
    report.push({ id, attempts: result.attempts, ...result.stats });
    console.log(
      `Level ${String(id).padStart(3, '0')}  ${result.level.name.padEnd(16)}  ` +
      `${String(result.stats.difficulty).padEnd(6)}  ` +
      `${result.stats.screws} bolts  ${result.stats.boxes} boxes  ` +
      `${result.stats.colors} colours  ${result.stats.hidden} hidden  ` +
      `ice=${result.stats.ice} mystery=${result.stats.mystery} locks=${result.stats.locks} bombs=${result.stats.bombs}  ` +
      `random=${result.stats.randomWinRate.toFixed(3)} [${result.stats.randomMin},${result.stats.randomMax}]` +
      `${result.stats.randomInBand ? '' : ' OUT-OF-BAND'}  ` +
      `${result.attempts} tries  ${result.stats.solverNodes} nodes`
    );
  }

  const summary = {
    total: report.length,
    randomInBand: report.filter((entry) => entry.randomInBand).length,
    randomOutOfBand: report.filter((entry) => !entry.randomInBand).length,
    zeroRandomWinRate: report.filter((entry) => entry.randomWinRate === 0).length
  };

  const payload = {
    version: 2,
    generatedAt: new Date().toISOString().slice(0, 10),
    title: 'PinGlass: Color Screw Puzzle',
    rules: {
      boxCapacity: L.BOX_CAPACITY,
      openBoxes: L.OPEN_BOXES,
      dockCapacity: L.DOCK_CAPACITY,
      maxDockCapacity: L.MAX_DOCK_CAPACITY,
      reviveBombMoves: L.REVIVE_BOMB_MOVES
    },
    levels
  };

  const outPath = LEVELS_OUT || path.join(ROOT, 'game', 'js', 'levels.js');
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
    process.env.LEVELS_REPORT || path.join(ROOT, 'tools', 'levels-report.json'),
    JSON.stringify(
      {
        generatedAt: payload.generatedAt,
        seconds: ((Date.now() - started) / 1000).toFixed(1),
        summary,
        report
      },
      null,
      2
    ) + '\n',
    'utf8'
  );
  console.log(
    `\nWrote ${levels.length} levels in ${((Date.now() - started) / 1000).toFixed(1)}s ` +
    `(random-in-band ${summary.randomInBand}/${summary.total}, zero-rate ${summary.zeroRandomWinRate})`
  );
  console.log(outPath);
}

main();
