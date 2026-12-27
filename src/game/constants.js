export const MAX_ROWS = 6;
export const MAX_COLS = 5;
export const NUM_EGGS = 10;

export const WHITE = "white";
export const BLACK = "black";

export const COLORS = [WHITE, BLACK];

export const getOtherColor = (color) => (color === WHITE ? BLACK : WHITE);

export const checkIfCoordInBoard = ({ x, y }) =>
  x >= 0 && x < MAX_ROWS && y >= 0 && y < MAX_COLS;

export const getForwardDirection = (color) => (color === WHITE ? -1 : 1);

export const getBackRank = (color) => (color === WHITE ? 0 : MAX_ROWS - 1);

export const KING_DIRECTIONS = [
  { x: -1, y: -1 },
  { x: -1, y: 0 },
  { x: -1, y: 1 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: 1, y: -1 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
];

export const KING_CAPTURE_DIRECTIONS = [
  { x: -1, y: -1 },
  { x: -1, y: 1 },
  { x: 1, y: -1 },
  { x: 1, y: 1 },
];
