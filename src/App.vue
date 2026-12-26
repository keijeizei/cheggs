<template>
  <!-- New game modal -->
  <Modal :is-open="is_new_game_modal_open" :close-modal="closeNewGameModal">
    <h2 class="modal-title">New game</h2>
    <div class="mode-field">
      <p class="mode-label">Game mode</p>
      <div class="mode-selector">
        <button
          type="button"
          :class="{ active: newGameSettings.game_mode === 'simple' }"
          @click="newGameSettings.game_mode = 'simple'"
        >
          Simple
        </button>
        <button
          type="button"
          :class="{ active: newGameSettings.game_mode === 'king' }"
          @click="newGameSettings.game_mode = 'king'"
        >
          King
        </button>
      </div>
      <p class="mode-hint">
        {{
          newGameSettings.game_mode === "king"
            ? "Eggs can be promoted. Capture all pieces to win."
            : "Reach the opponent's back rank to win."
        }}
      </p>
    </div>
    <Switch label="Force capture" v-model="newGameSettings.force_capture"></Switch>
    <Switch
      label="Allow backwards on first capture"
      v-model="newGameSettings.allow_backwards"
    ></Switch>
    <button class="start-game-button" @click="startNewGame">
      Start new game
    </button>
    <div class="about-text">
      Made with 🥚 by Zoren.
      <a
        href="https://github.com/keijeizei/cheggs"
        target="_blank"
        rel="noopener noreferrer"
        >GitHub</a
      >
    </div>
  </Modal>

  <div class="container">
    <div
      class="player-container"
      :class="{
        active: !winner && currentPlayer === 'black',
        winner: winner === 'black',
        loser: winner === 'white',
        draw: winner === 'draw',
        shake: isContainerShaking && !winner && currentPlayer === 'black',
      }"
    >
      <div class="piece black"></div>
      <div class="player-info">
        <p class="player-name">{{ playerNames.black }}</p>
        <p v-if="getResultLabel('black')" class="player-result">
          {{ getResultLabel("black") }}
        </p>
      </div>
    </div>

    <div class="tray-container" ref="trayRef">
      <img src="/src/assets/tray.png" alt="tray" class="tray-bg" />
      <div class="tray">
        <div v-for="(row, rowIndex) in board.grid" :key="rowIndex" class="row">
          <div
            v-for="(egg, colIndex) in row"
            :key="colIndex"
            class="cell"
            :data-row="rowIndex"
            :data-col="colIndex"
            @click="handleCellClick(rowIndex, colIndex)"
            @dragover.prevent
            @drop="handleCellClick(rowIndex, colIndex)"
          >
            <div
              v-if="egg && egg.color === 'white' && !egg.is_animating"
              :class="{
                piece: true,
                white: true,
                king: egg.is_king,
                'selected-piece': egg.is_selected,
              }"
              draggable="true"
              @dragstart="handleCellClick(rowIndex, colIndex)"
              @dragend="handleCellClick(rowIndex, colIndex)"
            ></div>
            <div
              v-else-if="egg && egg.color === 'black' && !egg.is_animating"
              :class="{
                piece: true,
                black: true,
                king: egg.is_king,
                'selected-piece': egg.is_selected,
              }"
              draggable="true"
              @dragstart="handleCellClick(rowIndex, colIndex)"
              @dragend="handleCellClick(rowIndex, colIndex)"
            ></div>
            <div
              v-if="
                board.selected_egg &&
                board.selected_egg.available_moves[rowIndex][colIndex]
              "
              class="piece available-move"
              :class="{
                'capture-move': Array.isArray(
                  board.selected_egg.available_moves[rowIndex][colIndex]
                ),
              }"
            ></div>
          </div>
        </div>
      </div>
      <div
        v-for="movingPiece in movingPieces"
        :key="movingPiece.id"
        class="piece moving-piece"
        :class="[movingPiece.color, { king: movingPiece.isKing }]"
        :style="{
          left: `${movingPiece.left}px`,
          top: `${movingPiece.top}px`,
          '--move-from-x': `${movingPiece.fromX}px`,
          '--move-from-y': `${movingPiece.fromY}px`,
          animationDuration: `${MOVE_STEP_DURATION}ms`,
        }"
        @animationend="finishMoveAnimation(movingPiece.id)"
      ></div>
      <div
        v-for="capturedPiece in capturedPieces"
        :key="capturedPiece.id"
        class="piece captured-piece"
        :class="capturedPiece.color"
        :style="{
          left: `${capturedPiece.left}px`,
          top: `${capturedPiece.top}px`,
          animationDelay: `${capturedPiece.delay}ms`,
          animationDuration: `${CAPTURE_FADE_DURATION}ms`,
        }"
        @animationend="finishCaptureAnimation(capturedPiece.id)"
      ></div>
    </div>

    <div
      class="player-container"
      :class="{
        active: !winner && currentPlayer === 'white',
        winner: winner === 'white',
        loser: winner === 'black',
        draw: winner === 'draw',
        shake: isContainerShaking && !winner && currentPlayer === 'white',
      }"
    >
      <div class="piece white"></div>
      <div class="player-info">
        <p class="player-name">{{ playerNames.white }}</p>
        <p v-if="getResultLabel('white')" class="player-result">
          {{ getResultLabel("white") }}
        </p>
      </div>
    </div>
    <button :class="{ 'green-bg': winner }" @click="openNewGameModal">
      New game
    </button>
  </div>
</template>

<script setup>
import { reactive, ref, watch } from "vue";
import { convertCoordToNotation } from "./utils";
import Modal from "./components/Modal.vue";
import Switch from "./components/Switch.vue";

const MAX_ROWS = 6;
const MAX_COLS = 5;
const NUM_EGGS = 10;

class Egg {
  constructor(color, x_pos, y_pos, is_captured = false) {
    this.color = color;
    this.x_pos = x_pos;
    this.y_pos = y_pos;
    this.is_selected = false;
    this.is_captured = is_captured;
    this.is_animating = false;
    this.is_king = false;
    // moves are stored as 1, captures are stored as an array of explicit steps
    this.available_moves = Array(MAX_ROWS)
      .fill()
      .map(() => Array(MAX_COLS).fill(null));
  }

  resetAvailableMoves() {
    this.available_moves = Array(MAX_ROWS)
      .fill()
      .map(() => Array(MAX_COLS).fill(null));
  }

  getMoveAndCaptureCount() {
    let moves_count = 0;
    let captures_count = 0;
    for (let i = 0; i < MAX_ROWS; i++) {
      for (let j = 0; j < MAX_COLS; j++) {
        if (this.available_moves[i][j] === 1) {
          moves_count++;
        } else if (Array.isArray(this.available_moves[i][j])) {
          captures_count++;
        }
      }
    }
    return { moves_count, captures_count };
  }

  /**
   * Get all available moves and captures for the egg
   * @returns {Object} - Object containing the number of available moves and captures
   */
  getAvailableMoves() {
    if (this.is_captured) {
      return { moves_count: 0, captures_count: 0 };
    }

    this.resetAvailableMoves();

    // get available captures
    this.getAvailableCaptures(
      this.x_pos,
      this.y_pos,
      [],
      settings.value.allow_backwards
    );

    // get available moves
    if (this.is_king) {
      this.getKingNormalMoves();
    } else {
      this.getCheckerNormalMoves();
    }

    return this.getMoveAndCaptureCount();
  }

  getCheckerNormalMoves() {
    let direction = this.color === "white" ? -1 : 1;
    let moves = [
      { x: this.x_pos + direction, y: this.y_pos - 1 },
      { x: this.x_pos + direction, y: this.y_pos },
      { x: this.x_pos + direction, y: this.y_pos + 1 },

      { x: this.x_pos, y: this.y_pos - 1 },
      { x: this.x_pos, y: this.y_pos + 1 },
    ];

    // filter out moves that are outside the grid and already occupied
    moves = moves.filter(
      (move) => checkIfCoordInBoard(move) && !board.getEggAt(move.x, move.y)
    );

    for (let move of moves) {
      this.available_moves[move.x][move.y] = 1;
    }
  }

  getKingNormalMoves() {
    const directions = [
      { x: -1, y: -1 },
      { x: -1, y: 0 },
      { x: -1, y: 1 },
      { x: 0, y: -1 },
      { x: 0, y: 1 },
      { x: 1, y: -1 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ];

    for (const direction of directions) {
      let x = this.x_pos + direction.x;
      let y = this.y_pos + direction.y;
      while (checkIfCoordInBoard({ x, y })) {
        if (board.grid[x][y]) break;
        if (!Array.isArray(this.available_moves[x][y])) {
          this.available_moves[x][y] = 1;
        }
        x += direction.x;
        y += direction.y;
      }
    }
  }

  isVirtuallyEmpty(x, y, previouslyCaptured = []) {
    if (!checkIfCoordInBoard({ x, y })) return false;
    if (x === this.x_pos && y === this.y_pos) return true;
    if (previouslyCaptured.some((c) => c.x === x && c.y === y)) return true;
    return board.grid[x][y] === null;
  }

  getCaptureOptions(x, y, previouslyCaptured, allowBackwards) {
    if (this.is_king) {
      return this.getKingCaptureOptions(x, y, previouslyCaptured);
    }
    return this.getCheckerCaptureOptions(x, y, allowBackwards);
  }

  getCheckerCaptureOptions(x, y, allow_backwards = false) {
    let direction = this.color === "white" ? -1 : 1;
    let capture_candidates = [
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

    if (allow_backwards) {
      capture_candidates.push(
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

    // filter out captures that are outside the grid
    capture_candidates = capture_candidates.filter(
      (capture) =>
        checkIfCoordInBoard(capture) && this.isCapturePossible(capture)
    );

    return capture_candidates.map((capture) => {
      const capturedEgg = board.getEggAt(capture.captured_x, capture.captured_y);
      return {
        fromX: x,
        fromY: y,
        toX: capture.x,
        toY: capture.y,
        captured: {
          x: capture.captured_x,
          y: capture.captured_y,
          color: capturedEgg?.color,
        },
      };
    });
  }

  getKingCaptureOptions(x, y, previouslyCaptured = []) {
    const options = [];
    const opponentColor = getOtherColor(this.color);
    const directions = [
      { x: -1, y: -1 },
      { x: -1, y: 1 },
      { x: 1, y: -1 },
      { x: 1, y: 1 },
    ];

    for (const direction of directions) {
      let scanX = x + direction.x;
      let scanY = y + direction.y;

      while (checkIfCoordInBoard({ x: scanX, y: scanY })) {
        if (this.isVirtuallyEmpty(scanX, scanY, previouslyCaptured)) {
          scanX += direction.x;
          scanY += direction.y;
          continue;
        }

        const piece = board.grid[scanX][scanY];
        if (!piece || piece.color !== opponentColor) break;

        const landingX = scanX + direction.x;
        const landingY = scanY + direction.y;
        if (
          checkIfCoordInBoard({ x: landingX, y: landingY }) &&
          this.isVirtuallyEmpty(landingX, landingY, previouslyCaptured)
        ) {
          options.push({
            fromX: x,
            fromY: y,
            toX: landingX,
            toY: landingY,
            captured: { x: scanX, y: scanY, color: piece.color },
          });
        }
        break;
      }
    }

    return options;
  }

  /**
   * Get all available captures for the egg. Can be called recursively
   * @param {number} x - x position of the egg
   * @param {number} y - y position of the egg
   * @param {Array} previous_steps - Array of previous capture steps in the current sequence
   * @param {boolean} allow_backwards - Whether to allow backwards captures
   * @returns {Array} - Array of available capture options
   */
  getAvailableCaptures(x, y, previous_steps = [], allow_backwards = false) {
    if (this.is_captured) {
      return [];
    }

    const previouslyCaptured = previous_steps.map((step) => step.captured);
    const capture_options = this.getCaptureOptions(
      x,
      y,
      previouslyCaptured,
      allow_backwards
    );

    for (const capture of capture_options) {
      // skip if the capture has already been made in the current sequence
      if (
        previouslyCaptured.some(
          (c) => c.x === capture.captured.x && c.y === capture.captured.y
        )
      ) {
        continue;
      }

      const next_steps = [...previous_steps, capture];

      // update the move for the cell only if the capture is better
      // this turns true if the cell is not a capture or if the new capture is longer
      if (
        !Array.isArray(this.available_moves[capture.toX][capture.toY]) ||
        this.available_moves[capture.toX][capture.toY].length <=
          previous_steps.length
      ) {
        this.available_moves[capture.toX][capture.toY] = next_steps;
      }

      this.getAvailableCaptures(capture.toX, capture.toY, next_steps, true);
    }

    return capture_options;
  }

  /**
   * Check if a capture is possible. Requires:
   * - A captured egg of the opponent's color on [capture.captured_x, capture.captured_y]
   * - An empty cell on [capture.x, capture.y], or the egg's position itself (for 4-capture moves)
   * @param {Object} capture - Object containing the x, y, captured_x, and captured_y of the capture
   * @returns {boolean} - Whether the capture is possible
   */
  isCapturePossible(capture) {
    const capturedEgg = board.getEggAt(capture.captured_x, capture.captured_y);
    const opponentColor = getOtherColor(this.color);

    return (
      capturedEgg &&
      capturedEgg.color === opponentColor &&
      (board.grid[capture.x][capture.y] === null ||
        (capture.x === this.x_pos && capture.y === this.y_pos))
    );
  }
}

class Board {
  constructor() {
    this.reset();
  }

  reset() {
    this.selected_egg = null;
    this.eggs = [];
    this.move_history = [];
    this.grid = Array(MAX_ROWS)
      .fill()
      .map(() => Array(MAX_COLS).fill(null));

    // initialize the board with eggs
    for (let i = 0; i < NUM_EGGS; i++) {
      let x_pos = Math.floor(i / MAX_COLS);
      let y_pos = i % MAX_COLS;

      let whiteEgg = reactive(new Egg("black", x_pos, y_pos));
      this.eggs.push(whiteEgg);
      this.grid[x_pos][y_pos] = whiteEgg;

      x_pos = MAX_ROWS - Math.floor(i / MAX_COLS) - 1;
      let blackEgg = reactive(new Egg("white", x_pos, y_pos));
      this.eggs.push(blackEgg);
      this.grid[x_pos][y_pos] = blackEgg;
    }
  }

  selectEgg(egg) {
    if (this.selected_egg) {
      this.selected_egg.is_selected = false;
    }
    this.selected_egg = egg;
    this.selected_egg.is_selected = true;
  }

  deselectEgg() {
    if (this.selected_egg) {
      this.selected_egg.is_selected = false;
      this.selected_egg = null;
    }
  }

  getEggAt(x, y) {
    return this.grid[x][y];
  }

  /**
   * Build the step-by-step path of a move.
   * @returns {Array} - Array of steps with from/to coords and captured egg info
   */
  getMoveSteps(egg, newX, newY) {
    const move = egg.available_moves[newX][newY];

    if (!Array.isArray(move)) {
      return [
        {
          fromX: egg.x_pos,
          fromY: egg.y_pos,
          toX: newX,
          toY: newY,
          captured: null,
        },
      ];
    }

    return move.map((step) => ({
      ...step,
      captured: step.captured ? { ...step.captured } : null,
    }));
  }

  moveEgg(egg, newX, newY) {
    const steps = this.getMoveSteps(egg, newX, newY);

    for (const step of steps) {
      this.grid[step.fromX][step.fromY] = null;

      if (step.captured) {
        const capturedEgg = this.getEggAt(step.captured.x, step.captured.y);
        if (capturedEgg) {
          capturedEgg.is_captured = true;
          this.grid[step.captured.x][step.captured.y] = null;
        }
      }

      egg.x_pos = step.toX;
      egg.y_pos = step.toY;
      this.grid[step.toX][step.toY] = egg;

      console.log(
        convertCoordToNotation(step.fromX, step.fromY),
        "-",
        convertCoordToNotation(step.toX, step.toY)
      );
    }

    this.deselectEgg();

    return steps;
  }

  /**
   * Compact key for the current board position plus side to move.
   * Each row is 5 chars, rows separated by "/". Pieces: "." empty,
   * "w"/"b" normal eggs, "W"/"B" kings. Suffix is side to move.
   */
  getPositionKey(player = currentPlayer.value) {
    const rows = this.grid.map((row) =>
      row
        .map((egg) => {
          if (!egg) return ".";
          const color = egg.color === "white" ? "w" : "b";
          return egg.is_king ? color.toUpperCase() : color;
        })
        .join("")
    );
    return `${rows.join("/")} ${player === "white" ? "w" : "b"}`;
  }

  recordMove(steps, nextPlayer) {
    const move = steps
      .map(
        (step) =>
          `${convertCoordToNotation(step.fromX, step.fromY)}-${convertCoordToNotation(step.toX, step.toY)}${
            step.captured ? "x" : ""
          }`
      )
      .join(" ");
    const entry = {
      move,
      position: this.getPositionKey(nextPlayer),
    };
    this.move_history.push(entry);
    const repetitions = this.countPositionOccurrences(entry.position);
    console.log(
      `Move: ${entry.move}\nBoard: ${entry.position}\nRepeated: ${
        repetitions > 1 ? `yes (${repetitions}x)` : "no"
      }`
    );
    return entry;
  }

  countPositionOccurrences(position) {
    return this.move_history.filter((entry) => entry.position === position)
      .length;
  }

  promoteIfNeeded(egg) {
    if (settings.value.game_mode !== "king") return false;
    if (egg.is_king) return false;

    const backRank = egg.color === "white" ? 0 : MAX_ROWS - 1;
    if (egg.x_pos === backRank) {
      egg.is_king = true;
      return true;
    }
    return false;
  }

  /**
   * Calculate all possible moves for the current player
   * @returns {Object} - Object containing the total number of available moves and captures
   */
  calculateAllPossibleMoves() {
    let total_moves = 0;
    let total_captures = 0;
    for (let egg of this.eggs) {
      if (egg.color === currentPlayer.value) {
        const { moves_count, captures_count } = egg.getAvailableMoves();
        total_moves += moves_count;
        total_captures += captures_count;
      }
    }

    // delete all available moves if force capture is enabled and there are captures available
    if (settings.value.force_capture && total_captures > 0) {
      for (let egg of this.eggs) {
        if (egg.color === currentPlayer.value) {
          egg.available_moves = egg.available_moves.map((row) =>
            row.map((cell) => (cell === 1 ? null : cell))
          );
        }
      }
    }

    return { total_moves, total_captures };
  }

  checkForWinner() {
    if (settings.value.game_mode === "king") {
      return null;
    }

    let whiteEggs = this.eggs.filter(
      (egg) => egg.color === "white" && !egg.is_captured
    );
    let blackEggs = this.eggs.filter(
      (egg) => egg.color === "black" && !egg.is_captured
    );

    if (settings.value.win_by_capturing_all) {
      if (whiteEggs.length === 0) {
        return "black";
      } else if (blackEggs.length === 0) {
        return "white";
      }
    } else if (settings.value.win_by_promotion) {
      for (let egg of whiteEggs) {
        if (egg.x_pos === 0) {
          return "white";
        }
      }
      for (let egg of blackEggs) {
        if (egg.x_pos === MAX_ROWS - 1) {
          return "black";
        }
      }
    }
    return null;
  }
}

let board = reactive(new Board());
let currentPlayer = ref("white");
let winner = ref(null);

const playerNames = reactive({
  white: "Player 1",
  black: "Player 2",
});

let isContainerShaking = ref(false);

let settings = ref({
  game_mode: "simple",
  force_capture: false,
  win_by_capturing_all: false,
  win_by_promotion: true,
  allow_backwards: false,
});

let is_new_game_modal_open = ref(false);

const newGameSettings = reactive({
  game_mode: "simple",
  force_capture: false,
  allow_backwards: false,
});

const openNewGameModal = () => {
  newGameSettings.game_mode = settings.value.game_mode;
  newGameSettings.force_capture = settings.value.force_capture;
  newGameSettings.allow_backwards = settings.value.allow_backwards;
  is_new_game_modal_open.value = true;
};

const closeNewGameModal = () => {
  is_new_game_modal_open.value = false;
};

const startNewGame = () => {
  settings.value.game_mode = newGameSettings.game_mode;
  settings.value.force_capture = newGameSettings.force_capture;
  settings.value.allow_backwards = newGameSettings.allow_backwards;
  closeNewGameModal();
  restartGame();
};

const trayRef = ref(null);
const movingPieces = ref([]);
const capturedPieces = ref([]);
let movingPieceId = 0;
let capturedPieceId = 0;

const MOVE_STEP_DURATION = 250;
const MOVE_STEP_PAUSE = 250;
const CAPTURE_FADE_DURATION = 250;
const isMoveAnimating = ref(false);
const moveAnimationResolvers = new Map();
let animationGeneration = 0;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getCellRect = (row, col) => {
  const cell = trayRef.value?.querySelector(
    `.cell[data-row="${row}"][data-col="${col}"]`
  );
  return cell ? cell.getBoundingClientRect() : null;
};

const getPiecePosition = (row, col) => {
  const cellRect = getCellRect(row, col);
  const trayRect = trayRef.value?.getBoundingClientRect();
  if (!cellRect || !trayRect) return null;

  const pieceSize = 40;
  return {
    left: cellRect.left + cellRect.width / 2 - trayRect.left - pieceSize / 2,
    top: cellRect.top + cellRect.height / 2 - trayRect.top - pieceSize / 2,
  };
};

const finishMoveAnimation = (id) => {
  const pending = moveAnimationResolvers.get(id);
  if (pending) {
    clearTimeout(pending.timeout);
    moveAnimationResolvers.delete(id);
    pending.resolve(id);
  }
};

const removeMovingPiece = (id) => {
  const index = movingPieces.value.findIndex((piece) => piece.id === id);
  if (index !== -1) {
    movingPieces.value.splice(index, 1);
  }
};

const animateStep = (egg, step) => {
  const fromRect = getCellRect(step.fromX, step.fromY);
  const toRect = getCellRect(step.toX, step.toY);
  const trayRect = trayRef.value?.getBoundingClientRect();
  if (!fromRect || !toRect || !trayRect) return Promise.resolve();

  const pieceSize = 40;
  const fromCenterX = fromRect.left + fromRect.width / 2;
  const fromCenterY = fromRect.top + fromRect.height / 2;
  const toCenterX = toRect.left + toRect.width / 2;
  const toCenterY = toRect.top + toRect.height / 2;

  const id = ++movingPieceId;
  movingPieces.value.push({
    id,
    egg,
    color: egg.color,
    isKing: egg.is_king,
    left: toCenterX - trayRect.left - pieceSize / 2,
    top: toCenterY - trayRect.top - pieceSize / 2,
    fromX: fromCenterX - toCenterX,
    fromY: fromCenterY - toCenterY,
  });

  return new Promise((resolve) => {
    const timeout = setTimeout(
      () => finishMoveAnimation(id),
      MOVE_STEP_DURATION + 100
    );
    moveAnimationResolvers.set(id, { resolve, timeout });
  });
};

const finishCaptureAnimation = (id) => {
  const index = capturedPieces.value.findIndex((piece) => piece.id === id);
  if (index !== -1) {
    capturedPieces.value.splice(index, 1);
  }
};

const animateMoveSteps = async (egg, steps) => {
  if (!steps.length) return;

  const generation = ++animationGeneration;
  isMoveAnimating.value = true;
  egg.is_animating = true;

  // Keep each captured egg visible until the moving egg jumps over it.
  steps.forEach((step, index) => {
    if (!step.captured) return;
    const position = getPiecePosition(step.captured.x, step.captured.y);
    if (!position) return;
    capturedPieces.value.push({
      id: ++capturedPieceId,
      color: step.captured.color,
      ...position,
      delay:
        index * (MOVE_STEP_DURATION + MOVE_STEP_PAUSE) +
        MOVE_STEP_DURATION / 2,
    });
  });

  try {
    for (let index = 0; index < steps.length; index++) {
      if (generation !== animationGeneration) return;
      const stepId = await animateStep(egg, steps[index]);
      if (generation !== animationGeneration) return;

      // Pause on the landing cell before jumping to the next capture.
      if (index < steps.length - 1) {
        await wait(MOVE_STEP_PAUSE);
        if (generation !== animationGeneration) return;
      }

      removeMovingPiece(stepId);
    }
  } finally {
    if (generation === animationGeneration) {
      egg.is_animating = false;
      isMoveAnimating.value = false;
    }
  }
};

const cancelAnimations = () => {
  animationGeneration++;
  isMoveAnimating.value = false;

  for (const pending of moveAnimationResolvers.values()) {
    clearTimeout(pending.timeout);
    pending.resolve();
  }
  moveAnimationResolvers.clear();

  for (const movingPiece of movingPieces.value) {
    movingPiece.egg.is_animating = false;
  }
  movingPieces.value = [];
  capturedPieces.value = [];
};

// recalculate available moves when the settings change
watch(
  settings,
  () => {
    board.calculateAllPossibleMoves();
  },
  { deep: true }
);

const handleCellClick = (rowIndex, colIndex) => {
  if (winner.value || isMoveAnimating.value) return;

  const selected_egg = board.getEggAt(rowIndex, colIndex);

  if (
    board.selected_egg &&
    board.selected_egg.available_moves[rowIndex][colIndex]
  ) {
    // MAKING A MOVE
    const eggToMove = board.selected_egg;
    const steps = board.moveEgg(eggToMove, rowIndex, colIndex);
    board.promoteIfNeeded(eggToMove);
    const nextPlayer = getOtherColor(currentPlayer.value);
    const entry = board.recordMove(steps, nextPlayer);
    animateMoveSteps(eggToMove, steps);

    // check for winner
    let possible_winner = board.checkForWinner();
    if (possible_winner) {
      winner.value = possible_winner;
      return;
    }

    if (board.countPositionOccurrences(entry.position) >= 3) {
      winner.value = "draw";
      console.log("Draw by repetition");
      return;
    }

    currentPlayer.value = nextPlayer;

    // calculate all moves of the next player
    let { total_moves, total_captures } = board.calculateAllPossibleMoves();

    // declare winner if the other player has no moves left
    if (total_moves + total_captures === 0) {
      winner.value = currentPlayer.value === "white" ? "black" : "white";
      return;
    }
  } else if (board.selected_egg) {
    const clicked_selected_egg = selected_egg === board.selected_egg;
    board.deselectEgg();

    if (!clicked_selected_egg && selected_egg) {
      if (selected_egg.color === currentPlayer.value) {
        board.selectEgg(selected_egg);
      } else {
        shakeContainer();
      }
    }
  } else if (selected_egg && selected_egg.color === currentPlayer.value) {
    board.selectEgg(selected_egg);
  } else if (selected_egg) {
    shakeContainer();
  }
};

const restartGame = () => {
  cancelAnimations();
  board.reset();
  currentPlayer.value = "white";
  winner.value = null;
  board.calculateAllPossibleMoves();
  console.log("New game started");
};

const checkIfCoordInBoard = (coords) => {
  return (
    coords.x >= 0 && coords.x < MAX_ROWS && coords.y >= 0 && coords.y < MAX_COLS
  );
};

const getOtherColor = (color) => (color === "white" ? "black" : "white");

const getResultLabel = (color) => {
  if (winner.value === "draw") return "Draw by repetition";
  if (winner.value === color) return "Winner";
  if (winner.value) return "Defeated";
  return "";
};

const shakeContainer = () => {
  isContainerShaking.value = true;
  setTimeout(() => {
    isContainerShaking.value = false;
  }, 500);
};

// ================================ GAME START ================================
board.calculateAllPossibleMoves();
</script>

<style scoped>
p {
  font-family: sans-serif;
}

button {
  width: 320px;
  margin: 3px;
  padding: 10px 20px;
  border: 1px solid #2b4a6e;
  border-radius: 5px;
  background-color: #152b45;
  color: #dbe8f8;
  font-size: 16px;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

button:hover {
  color: #f1f7ff;
  background-color: #3c6ea8;
  border-color: #5f93ce;
}

.container {
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 90vh;
}

.tray-container {
  position: relative;
}

.tray {
  margin: 5px 30px;
}

.tray-bg {
  width: 320px;
  height: 320px;
  position: absolute;
  z-index: -1;
}

.row {
  display: flex;
}

.cell {
  flex: 1;
  width: 50px;
  height: 50px;
  aspect-ratio: 1;
  border: 1px solid #00000000;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.piece {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 50%;
}

.piece.king::after {
  content: "";
  position: absolute;
  inset: 8px;
  box-sizing: border-box;
  border: 2px solid #f5c542;
  border-radius: 50%;
  box-shadow: 0 0 6px rgba(245, 197, 66, 0.8);
}

.tray .piece {
  box-shadow: 0 0 10px 0px rgba(3, 9, 18, 0.75);
}

.player-container .piece {
  filter: brightness(1.1);
  flex-shrink: 0;
}

.white {
  background: radial-gradient(circle, #f9faf7, #9fa2a8 80%, #733625 100%);
}

.black {
  background: radial-gradient(circle, #eca075, #b15434 80%, #733625 100%);
}

.selected-piece {
  filter: brightness(1.3);
  box-shadow:
    0 0 10px 0px rgba(3, 9, 18, 0.75),
    0 0 18px 6px rgba(160, 205, 255, 0.9);
}

.available-move {
  position: absolute;
  width: 20px;
  height: 20px;
  box-sizing: border-box;
  border-radius: 50%;
  background: #9cc9ff;
  box-shadow: 0 0 6px rgba(107, 160, 221, 0.8);
}

.available-move.capture-move {
  background: transparent;
  border: 5px solid #9cc9ff;
  box-shadow: none;
}

.moving-piece {
  position: absolute;
  z-index: 2;
  pointer-events: none;
  box-shadow: 0 0 10px 0px rgba(3, 9, 18, 0.75);
  animation: pieceMove 0.25s ease-out forwards;
}

@keyframes pieceMove {
  from {
    transform: translate(var(--move-from-x), var(--move-from-y));
  }
  to {
    transform: translate(0, 0);
  }
}

.captured-piece {
  position: absolute;
  z-index: 1;
  pointer-events: none;
  box-shadow: 0 0 10px 0px rgba(3, 9, 18, 0.75);
  animation: capturedPieceFade 0.35s ease-out forwards;
}

@keyframes capturedPieceFade {
  from {
    opacity: 1;
    transform: scale(1);
  }
  to {
    opacity: 0;
    transform: scale(0.75);
  }
}

.player-container {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 320px;
  box-sizing: border-box;
  margin: 10px;
  padding: 8px 12px;
  background-color: #0f1d30;
  border: 1px solid #24405f;
  border-radius: 8px;
  box-shadow: inset 0 0 10px rgba(2, 7, 14, 0.45);
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.player-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.player-name {
  margin: 0;
  color: #dbe8f8;
  font-size: 16px;
  font-weight: 600;
}

.player-result {
  margin: 0;
  color: #9db6d2;
  font-size: 12px;
}

.player-container.active {
  background-color: #1c3656;
  border-color: #6b9bd1;
  box-shadow:
    inset 0 0 10px rgba(2, 7, 14, 0.3),
    0 0 12px rgba(74, 127, 190, 0.35);
}

.player-container.winner {
  background-color: #6b9bd1;
  border-color: #9fc4ee;
}

.player-container.winner .player-name,
.player-container.winner .player-result {
  color: #071a2f;
}

.player-container.loser,
.player-container.draw {
  background-color: #132235;
  border-color: #22374f;
}

.player-container.loser .player-name,
.player-container.loser .player-result,
.player-container.draw .player-name,
.player-container.draw .player-result {
  color: #7891ad;
}

.about-text {
  margin: 0;
  font-size: 14px;
  text-align: center;
  color: #c8dcf2;
  font-family: sans-serif;
}

.modal-title {
  margin: 0;
  color: #dbe8f8;
  font-family: sans-serif;
  font-size: 20px;
  text-align: center;
}

.start-game-button {
  width: 100%;
  margin: 0;
  box-sizing: border-box;
}

.mode-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-family: sans-serif;
}

.mode-label {
  margin: 0;
  color: #dbe8f8;
}

.mode-selector {
  display: flex;
  gap: 6px;
}

.mode-selector button {
  flex: 1;
  width: auto;
  margin: 0;
  padding: 8px 12px;
}

.mode-selector button.active {
  background-color: #4a7fbe;
  border-color: #8fbceb;
  color: #f1f7ff;
}

.mode-hint {
  margin: 0;
  color: #9db6d2;
  font-size: 13px;
  line-height: 1.35;
}

.about-text a {
  color: #8fbceb;
  text-decoration: underline;
}

/* COLORS */
.green-bg {
  background-color: #6b9bd1;
  border-color: #8fbceb;
  color: #071a2f;
}

.green-bg:hover {
  background-color: #82afe0;
  border-color: #a3c9ef;
  color: #071a2f;
}

/* EFFECTS */
.shake {
  animation: shakeAnimation 0.5s;
}

@keyframes shakeAnimation {
  0% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-5px);
  }
  50% {
    transform: translateX(5px);
  }
  75% {
    transform: translateX(-5px);
  }
  100% {
    transform: translateX(0);
  }
}
</style>
