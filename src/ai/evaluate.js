import {
  MAX_ROWS,
  MAX_COLS,
  WHITE,
  getOtherColor,
  getBackRank,
  checkIfCoordInBoard,
  KING_DIRECTIONS,
} from "../game/constants.js";
import { generateLegalMoves } from "../game/moves.js";

export const WEIGHTS = {
  PIECE_VALUE: 100,
  KING_VALUE: 180,
  CAPTURE_ALL_MATERIAL_MULTIPLIER: 1.5,
  PROMOTION_RACE: 14,
  CENTER: 4,
  ADVANCEMENT: 3,
  MOBILITY: 2,
  KING_MOBILITY: 2,
};

const countKingPseudoMobility = (position, color) => {
  let mobility = 0;
  for (let x = 0; x < MAX_ROWS; x++) {
    for (let y = 0; y < MAX_COLS; y++) {
      const piece = position.grid[x][y];
      if (!piece || piece.color !== color || !piece.isKing) continue;
      for (const dir of KING_DIRECTIONS) {
        let nx = x + dir.x;
        let ny = y + dir.y;
        while (
          checkIfCoordInBoard({ x: nx, y: ny }) &&
          position.grid[nx][ny] === null
        ) {
          mobility++;
          nx += dir.x;
          ny += dir.y;
        }
      }
    }
  }
  return mobility;
};

export function evaluatePosition(
  position,
  ruleSettings,
  aiColor,
  knownMoves = null
) {
  const opponentColor = getOtherColor(aiColor);
  let score = 0;
  const materialWeight =
    ruleSettings.game_mode !== "king" && ruleSettings.win_by_capturing_all
      ? WEIGHTS.PIECE_VALUE * WEIGHTS.CAPTURE_ALL_MATERIAL_MULTIPLIER
      : WEIGHTS.PIECE_VALUE;

  const centerY = (MAX_COLS - 1) / 2;

  for (let x = 0; x < MAX_ROWS; x++) {
    for (let y = 0; y < MAX_COLS; y++) {
      const piece = position.grid[x][y];
      if (!piece) continue;

      const sign = piece.color === aiColor ? 1 : -1;
      const baseValue =
        piece.isKing && ruleSettings.game_mode === "king"
          ? WEIGHTS.KING_VALUE
          : materialWeight;
      score += sign * baseValue;

      score += sign * WEIGHTS.CENTER * (centerY - Math.abs(y - centerY));

      if (ruleSettings.game_mode !== "king") {
        if (ruleSettings.win_by_promotion) {
          const backRank = getBackRank(piece.color);
          const distance = Math.abs(x - backRank);
          score +=
            sign * WEIGHTS.PROMOTION_RACE * (MAX_ROWS - 1 - distance);
        } else {
          const forward = piece.color === WHITE ? MAX_ROWS - 1 - x : x;
          score += sign * WEIGHTS.ADVANCEMENT * forward;
        }
      } else {
        if (!piece.isKing) {
          const forward = piece.color === WHITE ? MAX_ROWS - 1 - x : x;
          score += sign * WEIGHTS.ADVANCEMENT * forward;
        }
      }
    }
  }

  let aiMoves;
  let opponentMoves;
  if (knownMoves && knownMoves.color === aiColor) {
    aiMoves = knownMoves.count;
    opponentMoves = generateLegalMoves(
      position,
      ruleSettings,
      opponentColor
    ).length;
  } else if (knownMoves && knownMoves.color === opponentColor) {
    opponentMoves = knownMoves.count;
    aiMoves = generateLegalMoves(position, ruleSettings, aiColor).length;
  } else {
    aiMoves = generateLegalMoves(position, ruleSettings, aiColor).length;
    opponentMoves = generateLegalMoves(
      position,
      ruleSettings,
      opponentColor
    ).length;
  }
  score += WEIGHTS.MOBILITY * (aiMoves - opponentMoves);

  if (ruleSettings.game_mode === "king") {
    const aiKingMobility = countKingPseudoMobility(position, aiColor);
    const opponentKingMobility = countKingPseudoMobility(
      position,
      opponentColor
    );
    score +=
      WEIGHTS.KING_MOBILITY * (aiKingMobility - opponentKingMobility);
  }

  return score;
}
