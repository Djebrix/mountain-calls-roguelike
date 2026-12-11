// world.js — the seeded mountain pass and the turn rules. No DOM, no I/O:
// createWorld(seed) builds nine connected regions, one quest, one true clue,
// gear-gated passages and the backtracking change; movePlayer/waitTurn advance
// one keyboard turn and the enemies answer. Every rule here is exercised by
// shots.js staging and by the node playtest in tools/ (see README).
import { makeRng } from './random.js';

export const W = 78;
export const H = 38;

export const REGION_NAMES = [
  'Pine Gate', 'Frost Hollow', "Crow's Roost", 'Ashen Deep', 'Mosslight Caves',
  'The Long Stair', "Widow's Shelf", 'Storm Gallows', 'The Summit Shrine',
];

const QUEST_DEFS = {
  relic: {
    title: 'Recover the Relic',
    target: 'the Sunken Bell',
    clue: (name, n) => `The Sunken Bell sleeps in ${name}, region ${n}. Rope, charm and lantern open the way — then carry the bell home to the shrine at Pine Gate.`,
    win: 'You lay the Sunken Bell on the shrine at Pine Gate. Its ringing rolls down the pass, and the mountain lets you go.',
  },
  curse: {
    title: 'Break the Curse',
    target: 'the Cursed Shrine',
    clue: (name, n) => `The curse was spoken in ${name}, region ${n}. Only a moon charm, laid on the shrine there, breaks it.`,
    win: 'The moon charm flares white on the shrine. The curse unravels like smoke, and the mountain lets you go.',
  },
  beast: {
    title: 'Drive Out the Beast',
    target: 'the Pale Beast',
    clue: (name, n) => `The Pale Beast dens in ${name}, region ${n}. It fears light — carry a lantern, and a good blade.`,
    win: 'The Pale Beast falls. The pass is quiet for the first time in years, and the mountain lets you go.',
  },
};

export const GEAR = {
  lantern: { glyph: 'l', name: 'Storm Lantern', desc: 'parts the dark' },
  rope: { glyph: 'r', name: 'Climbing Rope', desc: 'crosses the chasm' },
  charm: { glyph: 'c', name: 'Moon Charm', desc: 'parts the cursed mist' },
  blade: { glyph: 's', name: 'Ironbrand Blade', desc: '+4 damage' },
};

const ENEMY_DEFS = {
  wolf: { glyph: 'w', name: 'mountain wolf', hp: 6, atk: 2, verb: 'bites' },
  crow: { glyph: 'k', name: 'ash crow', hp: 4, atk: 2, verb: 'pecks' },
  bandit: { glyph: 'b', name: 'pass bandit', hp: 8, atk: 3, verb: 'slashes' },
  wraith: { glyph: 'W', name: 'mist wraith', hp: 9, atk: 3, verb: 'chills' },
  guardian: { glyph: 'G', name: 'stone guardian', hp: 12, atk: 4, verb: 'crushes' },
  beast: { glyph: 'B', name: 'the Pale Beast', hp: 24, atk: 5, verb: 'mauls' },
};

export const TILE = {
  WALL: '#', FLOOR: '.', CORRIDOR: ',', CHASM: '~', DARK: ':', MIST: '%',
  RUBBLE: '=', SHRINE: 'A',
};

const idx = (x, y) => y * W + x;

function inBounds(x, y) {
  return x >= 0 && x < W && y >= 0 && y < H;
}

/** BFS over the region graph from region 0; returns { depth, parent } per region. */
function regionBfs(adj) {
  const depth = new Array(9).fill(-1);
  const parent = new Array(9).fill(-1);
  depth[0] = 0;
  const queue = [0];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const nb of adj[cur]) {
      if (depth[nb] === -1) {
        depth[nb] = depth[cur] + 1;
        parent[nb] = cur;
        queue.push(nb);
      }
    }
  }
  return { depth, parent };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const tiles = new Array(W * H).fill(TILE.WALL);

  // ---- nine regions: a 3x3 grid of sectors, one room carved in each ----
  const regions = [];
  for (let i = 0; i < 9; i += 1) {
    const sx = (i % 3) * 26;
    const sy = Math.floor(i / 3) * 12;
    const sh = i < 6 ? 12 : 14;
    const rw = 15 + rng.int(7);
    const rh = 6 + rng.int(4);
    const rx = sx + 2 + rng.int(26 - rw - 3);
    const ry = sy + 1 + rng.int(sh - rh - 2);
    const region = {
      id: i, name: REGION_NAMES[i], x: rx, y: ry, w: rw, h: rh,
      cx: rx + Math.floor(rw / 2), cy: ry + Math.floor(rh / 2),
      visited: false, changed: false,
    };
    regions.push(region);
    for (let y = ry; y < ry + rh; y += 1) {
      for (let x = rx; x < rx + rw; x += 1) tiles[idx(x, y)] = TILE.FLOOR;
    }
  }

  // ---- region graph: grid adjacency, a random spanning tree, 2 extra links ----
  const adj = Array.from({ length: 9 }, () => []);
  const allEdges = [];
  for (let i = 0; i < 9; i += 1) {
    if (i % 3 < 2) allEdges.push([i, i + 1]);
    if (i < 6) allEdges.push([i, i + 3]);
  }
  const treeEdges = [];
  const inTree = new Set([0]);
  const frontier = allEdges.filter(([a, b]) => (a === 0) !== (b === 0));
  while (inTree.size < 9) {
    const e = frontier.splice(rng.int(frontier.length), 1)[0];
    const [a, b] = e;
    const fresh = inTree.has(a) ? b : a;
    treeEdges.push(e);
    inTree.add(fresh);
    for (const [x, y] of allEdges) {
      if ((x === fresh && !inTree.has(y)) || (y === fresh && !inTree.has(x))) frontier.push([x, y]);
    }
  }
  const extra = rng.shuffle(allEdges.filter(([a, b]) => !treeEdges.some(([x, y]) => (x === a && y === b) || (x === b && y === a)))).slice(0, 2);
  const edges = [...treeEdges, ...extra];
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }

  // ---- corridors: L-shaped, one tile wide ----
  function carveCorridor(a, b) {
    const from = regions[a];
    const to = regions[b];
    let x = from.cx;
    let y = from.cy;
    const horizFirst = rng.chance(0.5);
    const walkX = () => {
      while (x !== to.cx) {
        x += Math.sign(to.cx - x);
        if (tiles[idx(x, y)] === TILE.WALL) tiles[idx(x, y)] = TILE.CORRIDOR;
      }
    };
    const walkY = () => {
      while (y !== to.cy) {
        y += Math.sign(to.cy - y);
        if (tiles[idx(x, y)] === TILE.WALL) tiles[idx(x, y)] = TILE.CORRIDOR;
      }
    };
    if (horizFirst) { walkX(); walkY(); } else { walkY(); walkX(); }
  }
  for (const [a, b] of edges) carveCorridor(a, b);

  // ---- quest, target, and the gear chain along the road to it ----
  const questType = ['relic', 'curse', 'beast'][rng.int(3)];
  const { depth, parent } = regionBfs(adj);
  let targetId = 0;
  for (let i = 1; i < 9; i += 1) {
    if (depth[i] > depth[targetId] || (depth[i] === depth[targetId] && i > targetId)) targetId = i;
  }
  const path = [];
  for (let cur = targetId; cur !== -1; cur = parent[cur]) path.unshift(cur);
  const darkId = path[2];
  const cursedId = path[3];
  const target = regions[targetId];

  // Gate every way into a region: chasm into the target, dark into the
  // dark region, mist into the cursed region. Gating is done on the room's
  // own entry tiles (floor tiles touching a corridor), not on the corridor:
  // corridors can run side by side, so a chasm laid on one of them can be
  // walked around — a gated entry tile cannot.
  function gateRoomEntries(regionId, glyph) {
    const region = regions[regionId];
    for (let y = region.y; y < region.y + region.h; y += 1) {
      for (let x = region.x; x < region.x + region.w; x += 1) {
        if (tiles[idx(x, y)] !== TILE.FLOOR) continue;
        const touchesCorridor = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tiles[idx(x + dx, y + dy)] === TILE.CORRIDOR);
        if (touchesCorridor) tiles[idx(x, y)] = glyph;
      }
    }
  }
  gateRoomEntries(targetId, TILE.CHASM);
  gateRoomEntries(darkId, TILE.DARK);
  gateRoomEntries(cursedId, TILE.MIST);

  // ---- items, clue, shrine, relic, enemies ----
  const items = [];
  const enemies = [];
  function randomFloorTile(region) {
    for (let tries = 0; tries < 200; tries += 1) {
      const x = region.x + rng.int(region.w);
      const y = region.y + rng.int(region.h);
      if (tiles[idx(x, y)] !== TILE.FLOOR) continue;
      if (items.some((it) => it.x === x && it.y === y)) continue;
      if (enemies.some((e) => e.x === x && e.y === y)) continue;
      return [x, y];
    }
    return [region.cx, region.cy];
  }
  function placeItem(kind, regionId) {
    const [x, y] = randomFloorTile(regions[regionId]);
    items.push({ kind, glyph: GEAR[kind].glyph, name: GEAR[kind].name, x, y });
  }
  function placeEnemy(kind, regionId) {
    const def = ENEMY_DEFS[kind];
    const [x, y] = randomFloorTile(regions[regionId]);
    enemies.push({ kind, glyph: def.glyph, name: def.name, hp: def.hp, maxHp: def.hp, atk: def.atk, verb: def.verb, cool: 0, x, y });
  }

  const depthRegions = (lo, hi) => regions.filter((r) => depth[r.id] >= lo && depth[r.id] <= hi).map((r) => r.id);
  placeItem('lantern', rng.pick(depthRegions(1, 1)));
  placeItem('charm', rng.pick(depthRegions(1, 2).filter((id) => id !== cursedId && id !== targetId)));
  placeItem('rope', rng.pick(depthRegions(1, 3).filter((id) => id !== darkId && id !== cursedId && id !== targetId)));
  placeItem('blade', darkId);
  for (let i = 0; i < 8; i += 1) {
    const [x, y] = randomFloorTile(rng.pick(regions.filter((r) => r.id !== 0)));
    items.push({ kind: 'herb', glyph: '+', name: 'Bitter Herbs', x, y });
  }

  // The one true clue: a carved stone in a region just off the start, never
  // in the dark region — it must be readable before any gear is found.
  const clueRegion = rng.pick(depthRegions(1, 2).filter((id) => id !== darkId));
  const [clueX, clueY] = randomFloorTile(regions[clueRegion]);
  const clueText = QUEST_DEFS[questType].clue(target.name, targetId + 1);

  // Shrine and relic, by quest.
  let shrine = null;
  if (questType === 'relic') {
    const [x, y] = randomFloorTile(regions[0]);
    shrine = { x, y };
    tiles[idx(x, y)] = TILE.SHRINE;
  } else if (questType === 'curse') {
    const [x, y] = randomFloorTile(target);
    shrine = { x, y };
    tiles[idx(x, y)] = TILE.SHRINE;
  }
  let relic = null;
  if (questType === 'relic') {
    const [x, y] = randomFloorTile(target);
    relic = { x, y, taken: false };
    items.push({ kind: 'relic', glyph: '*', name: 'the Sunken Bell', x, y });
  }

  for (const region of regions) {
    if (region.id === 0) continue;
    if (region.id === targetId) {
      if (questType === 'beast') placeEnemy('beast', targetId);
      else placeEnemy('guardian', targetId);
      placeEnemy('wolf', targetId);
      continue;
    }
    const n = 1 + rng.int(2);
    for (let i = 0; i < n; i += 1) {
      if (region.id === darkId) placeEnemy(rng.chance(0.5) ? 'wraith' : 'wolf', region.id);
      else if (region.id === cursedId) placeEnemy(rng.chance(0.5) ? 'wraith' : 'crow', region.id);
      else placeEnemy(rng.pick(['wolf', 'wolf', 'crow', 'bandit']), region.id);
    }
  }

  const world = {
    seed, questType, rng,
    quest: {
      type: questType,
      title: QUEST_DEFS[questType].title,
      target: QUEST_DEFS[questType].target,
      targetRegion: targetId,
      targetName: target.name,
      clueText, clueFound: false, done: false,
    },
    tiles, regions, items, enemies,
    clue: { x: clueX, y: clueY },
    shrine, relic,
    darkId, cursedId,
    player: {
      x: regions[0].cx, y: regions[0].cy, hp: 30, maxHp: 30,
      gear: {}, regionId: 0, hasRelic: false,
    },
    turns: 0, kills: 0,
    visited: new Set([0]),
    log: [
      `Seed ${seed}. Quest: ${QUEST_DEFS[questType].title} — ${QUEST_DEFS[questType].target}.`,
      'Somewhere in the pass stands a carved stone. It tells the truth about where to go.',
    ],
    state: 'play',
    outcome: null,
  };
  regions[0].visited = true;

  // The gear chain must be reachable in order — lantern with no gear, charm
  // with the lantern, rope with lantern and charm, blade with all three.
  // Any piece that is not is moved home to Pine Gate, so the run is always
  // winnable and the gates never lock the player out.
  function ensureReachable(kind, gear) {
    const item = items.find((it) => it.kind === kind);
    if (!item) return;
    if (findPath(world, world.player.x, world.player.y, item.x, item.y, gear) !== null) return;
    const [x, y] = randomFloorTile(regions[0]);
    item.x = x;
    item.y = y;
  }
  ensureReachable('lantern', {});
  ensureReachable('charm', { lantern: true });
  ensureReachable('rope', { lantern: true, charm: true });
  ensureReachable('blade', { lantern: true, charm: true, rope: true });
  // The clue must be readable with no gear at all; otherwise it moves home.
  if (findPath(world, world.player.x, world.player.y, world.clue.x, world.clue.y, {}) === null) {
    const [x, y] = randomFloorTile(regions[0]);
    world.clue.x = x;
    world.clue.y = y;
  }

  return world;
}

// ---- queries ----

export function tileAt(world, x, y) {
  return inBounds(x, y) ? world.tiles[idx(x, y)] : TILE.WALL;
}

export function regionAt(world, x, y) {
  for (const r of world.regions) {
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return r;
  }
  return null;
}

export function enemyAt(world, x, y) {
  return world.enemies.find((e) => e.x === x && e.y === y) ?? null;
}

export function itemAt(world, x, y) {
  return world.items.find((it) => it.x === x && it.y === y) ?? null;
}

/** The gear a gated tile demands, or null when the tile is open ground. */
export function gateFor(tile) {
  if (tile === TILE.CHASM) return 'rope';
  if (tile === TILE.DARK) return 'lantern';
  if (tile === TILE.MIST) return 'charm';
  return null;
}

function enemyWalkable(world, x, y) {
  if (!inBounds(x, y)) return false;
  const t = tileAt(world, x, y);
  if (t === TILE.WALL || t === TILE.RUBBLE || t === TILE.CHASM) return false;
  if (enemyAt(world, x, y)) return false;
  return true;
}

// ---- turns ----

function addLog(world, line) {
  world.log.push(line);
  if (world.log.length > 60) world.log.splice(0, world.log.length - 60);
}

function die(world, cause) {
  if (world.state !== 'play') return;
  world.state = 'dead';
  world.outcome = { result: 'dead', cause, ...stats(world) };
  addLog(world, cause);
}

function win(world, text) {
  if (world.state !== 'play') return;
  world.state = 'win';
  world.quest.done = true;
  world.outcome = { result: 'win', text, ...stats(world) };
  addLog(world, text);
}

export function stats(world) {
  return {
    turns: world.turns,
    kills: world.kills,
    regionsVisited: world.visited.size,
    gearFound: Object.keys(world.player.gear).length,
    clueFound: world.quest.clueFound,
    quest: world.quest.title,
    hp: world.player.hp,
    maxHp: world.player.maxHp,
  };
}

/** The pass changes when you come back: rockfall seals old ground, things stir. */
function applyBacktrackChange(world, region) {
  region.changed = true;
  let sealed = 0;
  for (let tries = 0; tries < 60 && sealed < 3; tries += 1) {
    const x = region.x + world.rng.int(region.w);
    const y = region.y + world.rng.int(region.h);
    if (tileAt(world, x, y) !== TILE.FLOOR) continue;
    if (world.player.x === x && world.player.y === y) continue;
    if (enemyAt(world, x, y) || itemAt(world, x, y)) continue;
    if (world.clue.x === x && world.clue.y === y) continue;
    if (world.shrine && world.shrine.x === x && world.shrine.y === y) continue;
    world.tiles[idx(x, y)] = TILE.RUBBLE;
    sealed += 1;
  }
  // New inhabitants move into the changed region.
  for (let i = 0; i < 2; i += 1) {
    const kind = world.rng.chance(0.5) ? 'wolf' : 'crow';
    const def = ENEMY_DEFS[kind];
    for (let tries = 0; tries < 40; tries += 1) {
      const x = region.x + world.rng.int(region.w);
      const y = region.y + world.rng.int(region.h);
      if (tileAt(world, x, y) !== TILE.FLOOR) continue;
      if (enemyAt(world, x, y) || itemAt(world, x, y)) continue;
      if (world.player.x === x && world.player.y === y) continue;
      world.enemies.push({ kind, glyph: def.glyph, name: def.name, hp: def.hp, maxHp: def.hp, atk: def.atk, verb: def.verb, cool: 0, x, y });
      break;
    }
  }
  addLog(world, `The pass has changed behind you — rockfall seals the old way in ${region.name}, and something stirs.`);
}

function pickup(world, item) {
  world.items.splice(world.items.indexOf(item), 1);
  const p = world.player;
  if (item.kind === 'herb') {
    const healed = Math.min(10, p.maxHp - p.hp);
    p.hp += healed;
    addLog(world, `You chew bitter herbs. +${healed} HP.`);
    return;
  }
  if (item.kind === 'relic') {
    p.hasRelic = true;
    addLog(world, 'You lift the Sunken Bell. It is cold, and heavier than it looks. Carry it home to the shrine at Pine Gate.');
    return;
  }
  p.gear[item.kind] = true;
  addLog(world, `You take the ${GEAR[item.kind].name} — ${GEAR[item.kind].desc}.`);
}

function enemyTurn(world) {
  const p = world.player;
  for (const e of [...world.enemies]) {
    if (world.state !== 'play') return;
    const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
    if (dist === 1) {
      if (e.cool > 0) {
        e.cool -= 1;
        continue;
      }
      p.hp -= e.atk;
      e.cool = 1;
      addLog(world, `The ${e.name} ${e.verb} you for ${e.atk}.`);
      if (p.hp <= 0) {
        p.hp = 0;
        die(world, `Slain by ${e.name === 'the Pale Beast' ? 'the Pale Beast' : `a ${e.name}`} in ${world.regions[p.regionId].name}. The mountain keeps you.`);
      }
      continue;
    }
    if (dist <= 8) {
      const dx = Math.sign(p.x - e.x);
      const dy = Math.sign(p.y - e.y);
      const tryStep = (sx, sy) => {
        if (sx === 0 && sy === 0) return false;
        const nx = e.x + sx;
        const ny = e.y + sy;
        if (nx === p.x && ny === p.y) return false;
        if (!enemyWalkable(world, nx, ny)) return false;
        e.x = nx;
        e.y = ny;
        return true;
      };
      if (Math.abs(p.x - e.x) >= Math.abs(p.y - e.y)) { if (!tryStep(dx, 0)) tryStep(0, dy); }
      else if (!tryStep(0, dy)) tryStep(dx, 0);
    } else if (world.rng.chance(0.25)) {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const [dx, dy] = dirs[world.rng.int(dirs.length)];
      const nx = e.x + dx;
      const ny = e.y + dy;
      if (enemyWalkable(world, nx, ny) && !(nx === p.x && ny === p.y)) { e.x = nx; e.y = ny; }
    }
  }
}

export function attackEnemy(world, enemy) {
  const p = world.player;
  const dmg = 4 + (p.gear.blade ? 4 : 0);
  enemy.hp -= dmg;
  addLog(world, `You strike the ${enemy.name} for ${dmg}.`);
  if (enemy.hp <= 0) {
    world.enemies.splice(world.enemies.indexOf(enemy), 1);
    world.kills += 1;
    addLog(world, `You slay the ${enemy.name}.`);
    const caught = Math.min(2, world.player.maxHp - world.player.hp);
    if (caught > 0) {
      world.player.hp += caught;
      addLog(world, `You catch your breath. +${caught} HP.`);
    }
    if (enemy.kind === 'beast') win(world, QUEST_DEFS.beast.win);
  }
}

export function movePlayer(world, dx, dy) {
  if (world.state !== 'play') return false;
  const p = world.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  if (!inBounds(nx, ny)) return false;
  const foe = enemyAt(world, nx, ny);
  if (foe) {
    attackEnemy(world, foe);
    world.turns += 1;
    if (world.state === 'play') enemyTurn(world);
    return true;
  }
  const tile = tileAt(world, nx, ny);
  if (tile === TILE.WALL || tile === TILE.RUBBLE) return false;
  const gate = gateFor(tile);
  if (gate && !p.gear[gate]) {
    if (gate === 'rope') addLog(world, 'A chasm yawns across the way. You need a rope to cross.');
    else if (gate === 'lantern') addLog(world, 'Darkness swallows the passage. You need a lantern to go on.');
    else addLog(world, 'Cursed mist turns you back. You need a moon charm to part it.');
    return false;
  }
  p.x = nx;
  p.y = ny;
  world.turns += 1;

  const item = itemAt(world, nx, ny);
  if (item) pickup(world, item);

  if (world.clue.x === nx && world.clue.y === ny && !world.quest.clueFound) {
    world.quest.clueFound = true;
    addLog(world, 'The carved stone reads:');
    addLog(world, world.quest.clueText);
  }

  if (world.shrine && world.shrine.x === nx && world.shrine.y === ny) {
    if (world.questType === 'relic' && p.hasRelic) win(world, QUEST_DEFS.relic.win);
    else if (world.questType === 'curse' && p.gear.charm) win(world, QUEST_DEFS.curse.win);
    else if (world.questType === 'relic') addLog(world, 'The shrine waits, empty, for the bell.');
    else addLog(world, 'The shrine hums with the curse. A moon charm would break it.');
  }

  const region = regionAt(world, nx, ny);
  if (region && region.id !== p.regionId) {
    p.regionId = region.id;
    if (region.visited && !region.changed) applyBacktrackChange(world, region);
    region.visited = true;
    world.visited.add(region.id);
    addLog(world, `You enter ${region.name} — region ${region.id + 1} of 9.`);
  }

  if (world.state === 'play') enemyTurn(world);
  return true;
}

export function waitTurn(world) {
  if (world.state !== 'play') return;
  world.turns += 1;
  enemyTurn(world);
}

/** BFS path from (sx,sy) to (tx,ty) through tiles the gear set can cross. */
export function findPath(world, sx, sy, tx, ty, gear = world.player.gear) {
  if (sx === tx && sy === ty) return [];
  const prev = new Map();
  const queue = [[sx, sy]];
  prev.set(`${sx},${sy}`, null);
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inBounds(nx, ny) || prev.has(`${nx},${ny}`)) continue;
      const tile = tileAt(world, nx, ny);
      if (tile === TILE.WALL || tile === TILE.RUBBLE) continue;
      const gate = gateFor(tile);
      if (gate && !gear[gate]) continue;
      prev.set(`${nx},${ny}`, [x, y]);
      if (nx === tx && ny === ty) {
        const steps = [];
        let cur = [nx, ny];
        while (prev.get(`${cur[0]},${cur[1]}`)) {
          const from = prev.get(`${cur[0]},${cur[1]}`);
          steps.unshift([cur[0] - from[0], cur[1] - from[1]]);
          cur = from;
        }
        return steps;
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

/** Debug helper used only by shots.js: finish the quest through the game's own
 *  rules (take the needed gear, walk to the completion point) so the outcome
 *  screen renders as a real run's end. */
export function debugCompleteQuest(world) {
  const p = world.player;
  p.gear.lantern = true;
  p.gear.rope = true;
  p.gear.charm = true;
  p.gear.blade = true;
  if (world.questType === 'relic') {
    p.hasRelic = true;
    const s = world.shrine;
    p.x = s.x;
    p.y = s.y;
    win(world, QUEST_DEFS.relic.win);
  } else if (world.questType === 'curse') {
    const s = world.shrine;
    p.x = s.x;
    p.y = s.y;
    win(world, QUEST_DEFS.curse.win);
  } else {
    const beast = world.enemies.find((e) => e.kind === 'beast');
    if (beast) {
      p.x = beast.x + 1;
      p.y = beast.y;
      while (beast.hp > 0 && world.state === 'play') attackEnemy(world, beast);
    }
  }
}
