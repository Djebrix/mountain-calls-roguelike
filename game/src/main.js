// main.js — boot, screens and the turn loop. Screens: title, play, help, outcome.
// ?seed=N fixes the seed; ?shot=title|play|combat|changed|outcome stages that scene
// instead of running the loop, for screenshots.
import { createWorld, findPath, movePlayer, waitTurn } from './world.js';
import { createRenderer } from './render.js';
import { keyAction } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('map');
const status = document.getElementById('status');
const titleOverlay = document.getElementById('title');
const outcomeOverlay = document.getElementById('outcome');
const helpOverlay = document.getElementById('help');
const renderer = createRenderer(canvas);

let world = createWorld(seed);
let screen = 'title';

const game = {
  get world() { return world; },
  render() {
    renderer.draw(world);
    renderer.updatePanel(world);
    document.getElementById('seedline').textContent = `Seed ${world.seed} — ${world.quest.title}`;
  },
};

function announce(message) {
  status.textContent = message;
}

function showTitle() {
  screen = 'title';
  titleOverlay.classList.remove('hidden');
  outcomeOverlay.classList.add('hidden');
  helpOverlay.classList.add('hidden');
  document.getElementById('title-seed').textContent = String(world.seed);
  document.getElementById('title-quest').textContent = `${world.quest.title} — ${world.quest.target} waits in ${world.quest.targetName}, region ${world.quest.targetRegion + 1}.`;
  game.render();
  announce(`When the Mountain Calls. ${world.quest.title}. Press Enter to begin.`);
}

function showOutcome() {
  screen = 'outcome';
  const o = world.outcome;
  const el = document.getElementById('outcome-title');
  const body = document.getElementById('outcome-body');
  const report = document.getElementById('outcome-report');
  if (o.result === 'win') {
    el.textContent = 'THE MOUNTAIN LETS YOU GO';
    body.textContent = o.text;
  } else {
    el.textContent = 'THE MOUNTAIN KEEPS YOU';
    body.textContent = o.cause;
  }
  report.textContent =
    `Quest: ${o.quest} — ${o.result === 'win' ? 'COMPLETE' : 'FAILED'} · ` +
    `Turns: ${o.turns} · Foes slain: ${o.kills} · Regions visited: ${o.regionsVisited} / 9 · ` +
    `Gear found: ${o.gearFound} · Clue found: ${o.clueFound ? 'yes' : 'no'} · HP: ${o.hp} / ${o.maxHp}`;
  outcomeOverlay.classList.remove('hidden');
  titleOverlay.classList.add('hidden');
  helpOverlay.classList.add('hidden');
  game.render();
  announce(`${el.textContent}. ${body.textContent}`);
}

function startRun(newSeed) {
  seed = newSeed;
  world = createWorld(seed);
  screen = 'play';
  titleOverlay.classList.add('hidden');
  outcomeOverlay.classList.add('hidden');
  helpOverlay.classList.add('hidden');
  game.render();
  announce(`Playing. ${world.quest.title}.`);
}

function rerollSeed() {
  seed = Math.floor(Math.random() * 4294967296);
  world = createWorld(seed);
  showTitle();
}

function handleKey(event) {
  const action = keyAction(event.key);
  if (!action) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();

  if (action === 'help') {
    if (screen === 'play') { screen = 'help'; helpOverlay.classList.remove('hidden'); }
    else if (screen === 'help') { screen = 'play'; helpOverlay.classList.add('hidden'); }
    return;
  }
  if (action === 'close' && screen === 'help') {
    screen = 'play';
    helpOverlay.classList.add('hidden');
    return;
  }
  if (action === 'reroll' && screen === 'title') { rerollSeed(); return; }
  if (action === 'new') { startRun(Math.floor(Math.random() * 4294967296)); return; }
  if (action === 'confirm') {
    if (screen === 'title') startRun(seed);
    else if (screen === 'outcome') startRun(Math.floor(Math.random() * 4294967296));
    return;
  }
  if (screen !== 'play') return;
  if (action === 'wait') {
    waitTurn(world);
  } else {
    movePlayer(world, action.dx, action.dy);
  }
  game.render();
  if (world.state === 'dead' || world.state === 'win') showOutcome();
}

document.addEventListener('keydown', handleKey);

// Click a tile to walk there: the path is walked one turn at a time.
let walking = false;
canvas.addEventListener('click', (event) => {
  if (screen !== 'play' || walking || world.state !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const tx = Math.floor(((event.clientX - rect.left) / rect.width) * 78);
  const ty = Math.floor(((event.clientY - rect.top) / rect.height) * 38);
  walking = true;
  const step = () => {
    if (screen !== 'play' || world.state !== 'play') { walking = false; return; }
    const path = findPath(world, world.player.x, world.player.y, tx, ty);
    if (!path || path.length === 0) { walking = false; game.render(); return; }
    // movePlayer returns false only when the step is truly blocked (wall,
    // rubble, a gate without its gear); a bump is an attack, and the walk
    // continues past it once the foe falls.
    if (!movePlayer(world, path[0][0], path[0][1])) { walking = false; game.render(); return; }
    game.render();
    if (world.state !== 'play') { walking = false; showOutcome(); return; }
    setTimeout(step, 110);
  };
  step();
});

// For scripted playtests (CDP / node): the world and its rules, live.
window.__mtc = { get world() { return world; }, movePlayer, waitTurn, findPath, startRun };

if (shot) {
  if (shot === 'title') {
    showTitle();
    stageShot('title', game);
  } else {
    screen = 'play';
    titleOverlay.classList.add('hidden');
    stageShot(shot, game);
    if (world.state === 'dead' || world.state === 'win') showOutcome();
    else game.render();
  }
} else {
  showTitle();
}
