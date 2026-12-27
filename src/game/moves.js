import {
  MAX_ROWS,
  MAX_COLS,
  checkIfCoordInBoard,
  getOtherColor,
  getForwardDirection,
  getBackRank,
  KING_DIRECTIONS,
  KING_CAPTURE_DIRECTIONS,
  WHITE,
} from "./constants.js";

const isVirtuallyEmpty = (
  position,
  originX,
  originY,
  x,
  y,
  previouslyCaptured = []
) => {
  if (!checkIfCoordInBoard({ x, y })) return false;
  if (x === originX && y === originY) return true;
  if (previouslyCaptured.some((c) => c.x === x && c.y === y)) return true;
  return position.grid[x][y] === null;
};

const isCaptureDestinationFree = (
  position,
  originX,
  originY,
  x,
  y,
  previouslyCaptured
) => {
  if (!checkIfCoordInBoard({ x, y })) return false;
  if (position.grid[x][y] === null) return true;
  if (x === originX && y === originY) return true;
  return previouslyCaptured.some((c) => c.x === x && c.y === y);
};

const isCapturePossible = (
  position,
  piece,
  originX,
  originY,
  capture,
  previouslyCaptured
) => {
  const capturedPiece = position.grid[capture.captured_x][capture.captured_y];
  const opponentColor = getOtherColor(piece.color);

  return (
    capturedPiece &&
    capturedPiece.color === opponentColor &&
    isCaptureDestinationFree(
      position,
      originX,
      originY,
      capture.x,
      capture.y,
      previouslyCaptured
    )
  );
};

const getCheckerCaptureOptions = (
  position,
  piece,
  originX,
  originY,
  x,
  y,
  previouslyCaptured,
  allowBackwards
) => {
  const direction = getForwardDirection(piece.color);
  let candidates = [
    {
      x: x + direction * 2,
      y: y - 2,
      captured_x: x + direction,
      captured_y: y - 1,
    },
    {
      x: x + direction * 2,
      y: y + 2,
      captured_x: x + direction,
      captured_y: y + 1,
    },
  ];

  if (allowBackwards) {
    candidates.push(
      {
        x: x - direction * 2,
        y: y - 2,
        captured_x: x - direction,
        captured_y: y - 1,
      },
      {
        x: x - direction * 2,
        y: y + 2,
        captured_x: x - direction,
        captured_y: y + 1,
      }
    );
  }

  candidates = candidates.filter(
    (capture) =>
      checkIfCoordInBoard(capture) &&
      isCapturePossible(
        position,
        piece,
        originX,
        originY,
        capture,
        previouslyCaptured
      )
  );

  return candidates.map((capture) => {
    const capturedPiece =
      position.grid[capture.captured_x][capture.captured_y];
    return {
      fromX: x,
      fromY: y,
      toX: capture.x,
      toY: capture.y,
      captured: {
        x: capture.captured_x,
        y: capture.captured_y,
        color: capturedPiece?.color,
      },
    };
  });
};

const getKingCaptureOptions = (
  position,
  piece,
  originX,
  originY,
  x,
  y,
  previouslyCaptured
) => {
  const options = [];
  const opponentColor = getOtherColor(piece.color);

  for (const direction of KING_CAPTURE_DIRECTIONS) {
    let scanX = x + direction.x;
    let scanY = y + direction.y;

    while (checkIfCoordInBoard({ x: scanX, y: scanY })) {
      if (
        isVirtuallyEmpty(
          position,
          originX,
          originY,
          scanX,
          scanY,
          previouslyCaptured
        )
      ) {
        scanX += direction.x;
        scanY += direction.y;
        continue;
      }

      const target = position.grid[scanX][scanY];
      if (!target || target.color !== opponentColor) break;

      const landingX = scanX + direction.x;
      const landingY = scanY + direction.y;
      if (
        checkIfCoordInBoard({ x: landingX, y: landingY }) &&
        isVirtuallyEmpty(
          position,
          originX,
          originY,
          landingX,
          landingY,
          previouslyCaptured
        )
      ) {
        options.push({
          fromX: x,
          fromY: y,
          toX: landingX,
          toY: landingY,
          captured: { x: scanX, y: scanY, color: target.color },
        });
      }
      break;
    }
  }

  return options;
};

const getCaptureOptions = (
  position,
  piece,
  originX,
  originY,
  x,
  y,
  previouslyCaptured,
  allowBackwards
) => {
  if (piece.isKing) {
    return getKingCaptureOptions(
      position,
      piece,
      originX,
      originY,
      x,
      y,
      previouslyCaptured
    );
  }
  return getCheckerCaptureOptions(
    position,
    piece,
    originX,
    originY,
    x,
    y,
    previouslyCaptured,
    allowBackwards
  );
};

const getPromotionCount = (ruleSettings, piece, toX) => {
  if (ruleSettings.game_mode !== "king" || piece.isKing) return 0;
  return toX === getBackRank(piece.color) ? 1 : 0;
};

const collectCaptureMoves = (
  position,
  piece,
  originX,
  originY,
  x,
  y,
  previousSteps,
  allowBackwards,
  ruleSettings,
  moves
) => {
  const previouslyCaptured = previousSteps.map((step) => step.captured);
  const captureOptions = getCaptureOptions(
    position,
    piece,
    originX,
    originY,
    x,
    y,
    previouslyCaptured,
    allowBackwards
  );

  for (const capture of captureOptions) {
    if (
      previouslyCaptured.some(
        (c) => c.x === capture.captured.x && c.y === capture.captured.y
      )
    ) {
      continue;
    }

    const nextSteps = [...previousSteps, capture];
    moves.push({
      fromX: originX,
      fromY: originY,
      toX: capture.toX,
      toY: capture.toY,
      steps: nextSteps.map((step) => ({
        ...step,
        captured: step.captured ? { ...step.captured } : null,
      })),
      isCapture: true,
      promotions: getPromotionCount(ruleSettings, piece, capture.toX),
    });

    collectCaptureMoves(
      position,
      piece,
      originX,
      originY,
      capture.toX,
      capture.toY,
      nextSteps,
      true,
      ruleSettings,
      moves
    );
  }
};

const addCheckerNormalMoves = (
  position,
  piece,
  originX,
  originY,
  ruleSettings,
  moves
) => {
  const direction = getForwardDirection(piece.color);
  const candidates = [
    { x: originX + direction, y: originY - 1 },
    { x: originX + direction, y: originY },
    { x: originX + direction, y: originY + 1 },
    { x: originX, y: originY - 1 },
    { x: originX, y: originY + 1 },
  ].filter(
    (move) =>
      checkIfCoordInBoard(move) && position.grid[move.x][move.y] === null
  );

  for (const move of candidates) {
    moves.push({
      fromX: originX,
      fromY: originY,
      toX: move.x,
      toY: move.y,
      steps: [
        {
          fromX: originX,
          fromY: originY,
          toX: move.x,
          toY: move.y,
          captured: null,
        },
      ],
      isCapture: false,
      promotions: getPromotionCount(ruleSettings, piece, move.x),
    });
  }
};

const addKingNormalMoves = (
  position,
  piece,
  originX,
  originY,
  captureDestinations,
  ruleSettings,
  moves
) => {
  for (const direction of KING_DIRECTIONS) {
    let x = originX + direction.x;
    let y = originY + direction.y;
    while (checkIfCoordInBoard({ x, y })) {
      if (position.grid[x][y]) break;
      if (!captureDestinations.has(`${x},${y}`)) {
        moves.push({
          fromX: originX,
          fromY: originY,
          toX: x,
          toY: y,
          steps: [
            {
              fromX: originX,
              fromY: originY,
              toX: x,
              toY: y,
              captured: null,
            },
          ],
          isCapture: false,
          promotions: 0,
        });
      }
      x += direction.x;
      y += direction.y;
    }
  }
};

export function generateLegalMoves(position, ruleSettings, color) {
  const moves = [];

  for (let x = 0; x < MAX_ROWS; x++) {
    for (let y = 0; y < MAX_COLS; y++) {
      const piece = position.grid[x][y];
      if (!piece || piece.color !== color) continue;

      const pieceMoves = [];
      collectCaptureMoves(
        position,
        piece,
        x,
        y,
        x,
        y,
        [],
        Boolean(ruleSettings.allow_backwards),
        ruleSettings,
        pieceMoves
      );

      // Mirror the legacy destination-keyed available_moves grid: one move
      // per destination, keeping the longest capture and the first chain of
      // equal length.
      const byDestination = new Map();
      for (const move of pieceMoves) {
        const key = `${move.toX},${move.toY}`;
        const existing = byDestination.get(key);
        if (!existing || existing.steps.length < move.steps.length) {
          byDestination.set(key, move);
        }
      }

      if (piece.isKing) {
        const kingNormals = [];
        addKingNormalMoves(
          position,
          piece,
          x,
          y,
          new Set(byDestination.keys()),
          ruleSettings,
          kingNormals
        );
        for (const move of kingNormals) {
          byDestination.set(`${move.toX},${move.toY}`, move);
        }
      } else {
        const checkerNormals = [];
        addCheckerNormalMoves(
          position,
          piece,
          x,
          y,
          ruleSettings,
          checkerNormals
        );
        // Legacy checker normal moves overwrite any capture entry at the same
        // destination.
        for (const move of checkerNormals) {
          byDestination.set(`${move.toX},${move.toY}`, move);
        }
      }

      for (const move of byDestination.values()) {
        moves.push(move);
      }
    }
  }

  const hasCapture = moves.some((move) => move.isCapture);
  if (ruleSettings.force_capture && hasCapture) {
    return moves.filter((move) => move.isCapture);
  }
  return moves;
}
