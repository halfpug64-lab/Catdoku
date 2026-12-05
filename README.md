# Catdoku

A cat-placing logic puzzle you play in the browser. Open `index.html` (it loads `engine.js` from the same folder).

## Rules

The board is a quilt split into coloured patches. Place one cat so that:

1. every row has exactly one cat,
2. every column has exactly one cat,
3. every coloured patch has exactly one cat,
4. no two cats touch, not even corner to corner.

Every board has exactly one answer and can be solved by logic alone.

## Controls

- **Tap** a square to leave a paw print, your note that no cat goes there. Tap again to pick it back up.
- **Double-tap fast** to place a cat. A right guess locks the cat in. A wrong guess leaves a red ✕ and costs one of your 3 hearts. Lose all 3 and you can retry the board or start a new one.
- Drag across squares to paw lots at once. Start the drag on a paw print to wipe paws instead.
- **Hint** finds the simplest logical next step from where your board is, highlights the squares involved, and explains why (for example, "every open square of the teal patch is in row 4, so…"). Do the step yourself or tap the button to have it done.
- Undo and Clear work on paw prints only. Cats and crosses stay put. Auto paws marks every square your cats already rule out.
- Keyboard: arrow keys move, `c` tries a cat, `x` or `p` toggles a paw, Ctrl/Cmd+Z undoes.

## Levels

| Level | Board | What it takes |
| --- | --- | --- |
| Beginner | 5×5 | Simple steps only |
| Easy | 6×6 | Simple steps only |
| Medium | 7×7 | Sometimes needs a look ahead |
| Hard | 8×8 | Always needs a look ahead or paired patches |
| Ultra Hard | 10×10 | Needs the deepest deductions (trying a cat and seeing it break the board) |

Boards are generated fresh each time. The engine plants a solution, grows the patches around it, reshapes them until only one solution remains, then grades the board with a step-by-step solver so each level gets the right kind of puzzle.

Progress, times and settings are saved in the browser, so you can close the tab or Home Screen app and pick up where you left off.
