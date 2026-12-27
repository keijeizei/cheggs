import {
  MAX_ROWS,
  MAX_COLS,
  WHITE,
  BLACK,
  getOtherColor,
  getBackRank,
} from "./constants.js";
import { clonePosition } from "./position.js";
import { generateLegalMoves } from "./moves.js";

export function applyMove(position, move, ruleSettings) {
  const nextPosition = clonePosition(position);
  const piece = nextPosition.grid[move.fromX][move.fromY];
  const steps =
    move.steps && move.steps.length
      ? move.steps
      : [
          {
            fromX: move.fromX,
            fromY: move.fromY,
            toX: move.toX,
            toY: move.toY,
            captured: null,
          },
        ];

  nextPosition.grid[move.fromX][move.fromY] = null;

  let currentX = move.fromX;
  let currentY = move.fromY;

  for (const step of steps) {
    if (step.captured) {
      nextPosition.grid[step.captured.x][step.captured.y] = null;
    }
    currentX = step.toX;
    currentY = step.toY;
  }

  nextPosition.grid[currentX][currentY] = piece;

  const toX = move.toX ?? currentX;
  const toY = move.toY ?? currentY;
  let promoted = false;
  if (
    piece &&
    ruleSettings &&
    ruleSettings.game_mode === "king" &&
    !piece.isKing
  ) {
    if (toX === getBackRank(piece.color)) {
      piece.isKing = true;
      promoted = true;
    }
  }

  return { nextPosition, steps, promoted };
}

export function checkForWinner(position, ruleSettings) {
  if (ruleSettings.game_mode === "king") {
    return null;
  }

  const whitePieces = [];
  const blackPieces = [];

  for (let x = 0; x < MAX_ROWS; x++) {
    for (let y = 0; y < MAX_COLS; y++) {
      const piece = position.grid[x][y];
      if (!piece) continue;
      if (piece.color === WHITE) {
        whitePieces.push({ piece, x, y });
      } else if (piece.color === BLACK) {
        blackPieces.push({ piece, x, y });
      }
    }
  }

  if (ruleSettings.win_by_capturing_all) {
    if (whitePieces.length === 0) return BLACK;
    if (blackPieces.length === 0) return WHITE;
  } else if (ruleSettings.win_by_promotion) {
    for (const { x, y } of whitePieces) {
      if (x === 0) return WHITE;
    }
    for (const { x, y } of blackPieces) {
      if (x === MAX_ROWS - 1) return BLACK;
    }
  }
  return null;
}

export function hasAnyLegalMove(position, ruleSettings, color) {
  return generateLegalMoves(position, ruleSettings, color).length > 0;
}

export function isRepetitionDraw(historyKeys, nextPositionKey) {
  let count = 0;
  for (const key of historyKeys) {
    if (key === nextPositionKey) {
      count++;
      if (count >= 3) return true;
    }
  }
  return false;
}

/**
 * Mirrors the live turn pipeline termination order:
 * classic promotion/capture-all winner -> repetition draw -> switch player ->
 * zero legal moves loss.
 */
export function resolveMoveOutcome({
  position,
  previousSide,
  move,
  ruleSettings,
  historyKeys,
  nextPositionKey,
}) {
  const winner = checkForWinner(position, ruleSettings);
  if (winner) {
    return { winner };
  }

  if (isRepetitionDraw(historyKeys, nextPositionKey)) {
    return { winner: "draw" };
  }

  const nextSide = getOtherColor(previousSide);
  if (!hasAnyLegalMove(position, ruleSettings, nextSide)) {
    return { winner: previousSide };
  }

  return { winner: null };
}
