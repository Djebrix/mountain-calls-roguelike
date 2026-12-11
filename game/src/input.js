// input.js — one keyboard map for the whole game: arrows, WASD and hjkl move,
// '.' waits a turn, Enter confirms, '?' helps, 'n' starts a new run.
export function keyAction(key) {
  switch (key) {
    case 'ArrowUp': case 'w': case 'W': case 'k': case 'K':
      return { dx: 0, dy: -1 };
    case 'ArrowDown': case 's': case 'S': case 'j': case 'J':
      return { dx: 0, dy: 1 };
    case 'ArrowLeft': case 'a': case 'A': case 'h': case 'H':
      return { dx: -1, dy: 0 };
    case 'ArrowRight': case 'd': case 'D': case 'l': case 'L':
      return { dx: 1, dy: 0 };
    case '.': case ' ': case '5':
      return 'wait';
    case 'Enter':
      return 'confirm';
    case '?':
      return 'help';
    case 'n': case 'N':
      return 'new';
    case 'r': case 'R':
      return 'reroll';
    case 'Escape':
      return 'close';
    default:
      return null;
  }
}
