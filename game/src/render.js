// render.js — draws the ASCII pass on canvas and keeps the side panel honest:
// seed, region, quest, clue, gear, health and the log, all readable at a glance.
import { W, H, TILE, GEAR } from './world.js';

export const CELL_W = 13;
export const CELL_H = 16;

const COLORS = {
  [TILE.WALL]: '#3d4454',
  [TILE.FLOOR]: '#9aa5b1',
  [TILE.CORRIDOR]: '#6b7686',
  [TILE.CHASM]: '#22d3ee',
  [TILE.DARK]: '#818cf8',
  [TILE.MIST]: '#e879f9',
  [TILE.RUBBLE]: '#f97316',
  [TILE.SHRINE]: '#fbbf24',
  '?': '#facc15',
  '*': '#fde047',
  l: '#fde047',
  r: '#e2a63d',
  c: '#f0abfc',
  s: '#e5e7eb',
  '+': '#4ade80',
  '@': '#fef08a',
  w: '#f87171',
  k: '#a78bfa',
  b: '#fb923c',
  W: '#c084fc',
  G: '#f97316',
  B: '#ef4444',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(world) {
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `${CELL_H - 2}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const tile = world.tiles[y * W + x];
        if (tile === TILE.WALL) continue;
        ctx.fillStyle = COLORS[tile] ?? '#9aa5b1';
        ctx.fillText(tile, x * CELL_W + CELL_W / 2, y * CELL_H + CELL_H / 2 + 1);
      }
    }

    // Region names, dim, at each room's top-left corner.
    ctx.font = `10px "Courier New", monospace`;
    ctx.textAlign = 'left';
    for (const r of world.regions) {
      ctx.fillStyle = '#565d6b';
      ctx.fillText(`${r.id + 1} ${r.name.toUpperCase()}`, r.x * CELL_W + 2, r.y * CELL_H + 6);
    }
    ctx.font = `${CELL_H - 2}px "Courier New", monospace`;
    ctx.textAlign = 'center';

    // The clue stone.
    ctx.fillStyle = COLORS['?'];
    ctx.fillText('?', world.clue.x * CELL_W + CELL_W / 2, world.clue.y * CELL_H + CELL_H / 2 + 1);

    for (const item of world.items) {
      ctx.fillStyle = COLORS[item.glyph] ?? '#ffffff';
      ctx.fillText(item.glyph, item.x * CELL_W + CELL_W / 2, item.y * CELL_H + CELL_H / 2 + 1);
    }
    for (const e of world.enemies) {
      ctx.fillStyle = COLORS[e.glyph] ?? '#ffffff';
      ctx.fillText(e.glyph, e.x * CELL_W + CELL_W / 2, e.y * CELL_H + CELL_H / 2 + 1);
    }
    const p = world.player;
    ctx.fillStyle = COLORS['@'];
    ctx.font = `bold ${CELL_H}px "Courier New", monospace`;
    ctx.fillText('@', p.x * CELL_W + CELL_W / 2, p.y * CELL_H + CELL_H / 2 + 1);
  }

  function updatePanel(world) {
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    const region = world.regions[world.player.regionId];
    set('seed', String(world.seed));
    set('region', `${region.id + 1} of 9 — ${region.name}${region.changed ? ' (CHANGED)' : ''}`);
    set('quest', `${world.quest.title}: ${world.quest.target} — ${world.quest.targetName}, region ${world.quest.targetRegion + 1}`);
    set('clue', world.quest.clueFound ? world.quest.clueText : 'Not yet found — seek the carved stone (?).');
    const gearNames = Object.keys(world.player.gear).map((k) => GEAR[k].name);
    set('gear', gearNames.length > 0 ? gearNames.join(' · ') : 'Nothing yet — the pass provides.');
    set('hp', `${world.player.hp} / ${world.player.maxHp}`);
    set('turns', String(world.turns));
    set('kills', String(world.kills));
    set('visited', `${world.visited.size} / 9`);
    const bar = document.getElementById('hpbar');
    if (bar) bar.style.width = `${Math.max(0, (world.player.hp / world.player.maxHp) * 100)}%`;
    const log = document.getElementById('log');
    if (log) {
      log.innerHTML = '';
      for (const line of world.log.slice(-8)) {
        const li = document.createElement('li');
        li.textContent = line;
        log.appendChild(li);
      }
    }
  }

  return { draw, updatePanel };
}
