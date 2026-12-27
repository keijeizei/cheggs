import { MAX_ROWS, MAX_COLS, NUM_EGGS, BLACK, WHITE } from "./constants.js";

/**
 * Plain position shape:
 * { grid: 6x5 of null | { id, color, isKing } }
 */
export function createEmptyGrid() {
  return Array.from({ length: MAX_ROWS }, () =>
    Array.from({ length: MAX_COLS }, () => null)
  );
}

export function createInitialPosition() {
  const grid = createEmptyGrid();

  for (let i = 0; i < NUM_EGGS; i++) {
    let x_pos = Math.floor(i / MAX_COLS);
    let y_pos = i % MAX_COLS;

    grid[x_pos][y_pos] = {
      id: `b-${i}`,
      color: BLACK,
      isKing: false,
    };

    x_pos = MAX_ROWS - Math.floor(i / MAX_COLS) - 1;
    grid[x_pos][y_pos] = {
      id: `w-${i}`,
      color: WHITE,
      isKing: false,
    };
  }

  return { grid };
}

export function clonePosition(position) {
  return {
    grid: position.grid.map((row) =>
      row.map((piece) => (piece ? { ...piece } : null))
    ),
  };
}

export function getPieceAt(position, x, y) {
  if (x < 0 || x >= MAX_ROWS || y < 0 || y >= MAX_COLS) return null;
  return position.grid[x][y];
}

/**
 * Compact key for a position plus side to move.
 * Each row is 5 chars, rows separated by "/". Pieces: "." empty,
 * "w"/"b" normal eggs, "W"/"B" kings. Suffix is side to move.
 */
export function getPositionKey(position, player) {
  const rows = position.grid.map((row) =>
    row
      .map((piece) => {
        if (!piece) return ".";
        const color = piece.color === WHITE ? "w" : "b";
        return piece.isKing ? color.toUpperCase() : color;
      })
      .join("")
  );
  return `${rows.join("/")} ${player === WHITE ? "w" : "b"}`;
}
