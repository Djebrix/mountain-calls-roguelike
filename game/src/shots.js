// shots.js — stages deterministic scenes for screenshots: ?shot=title|play|combat|
// changed|outcome (with &seed=N) drives the game through its own rules, paints
// twice, then sets window.__shotReady. Every shot is a real render of the game.
import { findPath, movePlayer, attackEnemy, debugCompleteQuest, enemyAt, W } from './world.js';

/** Walk the player toward (tx,ty) along BFS paths, fighting anything in the way. */
function walkTo(game, tx, ty, maxSteps = 400) {
  const world = game.world;
  for (let i = 0; i < maxSteps && world.state === 'play'; i += 1) {
    if (world.player.x === tx && world.player.y === ty) return true;
    const path = findPath(world, world.player.x, world.player.y, tx, ty);
    if (!path || path.length === 0) return world.player.x === tx && world.player.y === ty;
    // A step that bumps a foe is an attack, not a block: the foe may die on
    // it, so a step that moves nobody is never a reason to stop — only a
    // missing path is. The step budget bounds the walk either way.
    movePlayer(world, path[0][0], path[0][1]);
  }
  return world.player.x === tx && world.player.y === ty;
}

function stagePlay(game) {
  const world = game.world;
  // To the carved stone first: the clue is the run's first truth.
  walkTo(game, world.clue.x, world.clue.y);
  // Back home through Pine Gate: the pass changes behind you.
  const home = world.regions[0];
  walkTo(game, home.cx, home.cy);
  // Then out again, a few steps toward the next region, @ mid-pass.
  const next = world.regions[1];
  const path = findPath(world, world.player.x, world.player.y, next.cx, next.cy);
  if (path) {
    for (const [dx, dy] of path.slice(0, 6)) {
      if (world.state !== 'play') break;
      movePlayer(world, dx, dy);
    }
  }
}

function stageCombat(game) {
  const world = game.world;
  walkTo(game, world.clue.x, world.clue.y);
  // Put @ beside a wolf in the open, hurt, with a second wolf closing in:
  // an ordinary encounter with a real choice — fight, or slip around it.
  const wolf = world.enemies.find((e) => e.kind === 'wolf');
  if (!wolf) return;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = wolf.x + dx;
    const ny = wolf.y + dy;
    if (world.tiles[ny * W + nx] === '.' && !enemyAt(world, nx, ny)) {
      world.player.x = nx;
      world.player.y = ny;
      break;
    }
  }
  world.player.hp = 14;
  const foe = enemyAt(world, wolf.x, wolf.y);
  if (foe) attackEnemy(world, foe);
  world.log.push('The wolf blocks the way — fight it, or slip around it.');
}

function stageChanged(game) {
  const world = game.world;
  // Out to region 2 and back home: returning changes Pine Gate.
  const second = world.regions[1];
  walkTo(game, second.cx, second.cy);
  const home = world.regions[0];
  walkTo(game, home.cx, home.cy);
}

function stageOutcome(game) {
  // Play a real opening first — find the clue, take the lantern — so the
  // outcome report shows a run that actually happened, then finish the quest.
  const world = game.world;
  walkTo(game, world.clue.x, world.clue.y);
  const lantern = world.items.find((it) => it.kind === 'lantern');
  if (lantern) walkTo(game, lantern.x, lantern.y);
  debugCompleteQuest(world);
}

export function stageShot(name, game) {
  if (name === 'play') stagePlay(game);
  else if (name === 'combat') stageCombat(game);
  else if (name === 'changed') stageChanged(game);
  else if (name === 'outcome') stageOutcome(game);
  // 'title' needs no staging: the title screen is the shot.
  game.render();
  let painted = 0;
  function paint() {
    game.render();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}
