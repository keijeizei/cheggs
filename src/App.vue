<template>
  <!-- New game modal -->
  <Modal :is-open="is_new_game_modal_open" :close-modal="closeNewGameModal">
    <h2 class="modal-title">New game</h2>
    <div class="mode-field">
      <p class="mode-label">Opponent</p>
      <div class="mode-selector">
        <button
          type="button"
          :class="{ active: newGameSettings.opponent === 'human' }"
          @click="newGameSettings.opponent = 'human'"
        >
          2 Players
        </button>
        <button
          type="button"
          :class="{ active: newGameSettings.opponent === 'ai' }"
          @click="newGameSettings.opponent = 'ai'"
        >
          Vs AI
        </button>
      </div>
    </div>
    <div v-if="newGameSettings.opponent === 'ai'" class="mode-field">
      <p class="mode-label">Play as</p>
      <div class="color-selector">
        <button
          type="button"
          class="color-option"
          aria-label="Play as white"
          title="White"
          :class="{ active: newGameSettings.human_color === 'white' }"
          @click="newGameSettings.human_color = 'white'"
        >
          <span class="piece white color-swatch"></span>
        </button>
        <button
          type="button"
          class="color-option"
          aria-label="Play as black"
          title="Black"
          :class="{ active: newGameSettings.human_color === 'black' }"
          @click="newGameSettings.human_color = 'black'"
        >
          <span class="piece black color-swatch"></span>
        </button>
      </div>
    </div>
    <div v-if="newGameSettings.opponent === 'ai'" class="mode-field">
      <p class="mode-label">AI difficulty</p>
      <div class="mode-selector">
        <button
          type="button"
          :class="{ active: newGameSettings.ai_difficulty === 'easy' }"
          @click="newGameSettings.ai_difficulty = 'easy'"
        >
          Easy
        </button>
        <button
          type="button"
          :class="{ active: newGameSettings.ai_difficulty === 'medium' }"
          @click="newGameSettings.ai_difficulty = 'medium'"
        >
          Medium
        </button>
        <button
          type="button"
          :class="{ active: newGameSettings.ai_difficulty === 'hard' }"
          @click="newGameSettings.ai_difficulty = 'hard'"
        >
          Hard
        </button>
      </div>
    </div>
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

  <Modal :is-open="is_resign_modal_open" :close-modal="closeResignConfirm">
    <h2 class="modal-title">Resign game?</h2>
    <p class="mode-hint">
      Are you sure you want to resign? Your opponent will win.
    </p>
    <div class="confirm-actions">
      <button type="button" class="confirm-cancel" @click="closeResignConfirm">
        Cancel
      </button>
      <button type="button" class="confirm-resign" @click="confirmResign">
        Resign
      </button>
    </div>
  </Modal>

  <div class="container" :class="{ flipped: isBoardFlipped }">
    <div
      class="player-container player-top"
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
        <p
          v-else-if="isAiThinking && aiColor === 'black'"
          class="player-result"
        >
          Thinking…
        </p>
      </div>
      <div
        v-if="settings.opponent !== 'ai' || aiColor !== 'black'"
        class="player-actions"
      >
        <button
          type="button"
          class="resign-button"
          :disabled="!!winner"
          @click="openResignConfirm('black')"
        >
          Resign
        </button>
        <button
          type="button"
          class="draw-button"
          :class="{ active: drawOffer === 'black' }"
          :disabled="!!winner"
          @click="offerDraw('black')"
        >
          Draw
        </button>
      </div>
    </div>

    <div class="tray-container" ref="trayRef">
      <img src="/src/assets/tray.png" alt="tray" class="tray-bg" />
      <div class="tray">
        <div v-for="(row, rowIndex) in displayGrid" :key="rowIndex" class="row">
          <div
            v-for="cell in row"
            :key="cell.y"
            class="cell"
            :data-row="cell.x"
            :data-col="cell.y"
            @click="handleCellClick(cell.x, cell.y)"
            @dragover.prevent
            @drop="handleCellClick(cell.x, cell.y)"
          >
            <div
              v-if="
                cell.egg && cell.egg.color === 'white' && !cell.egg.is_animating
              "
              :class="{
                piece: true,
                white: true,
                king: cell.egg.is_king,
                'selected-piece': cell.egg.is_selected,
              }"
              draggable="true"
              @dragstart="handleCellClick(cell.x, cell.y)"
              @dragend="handleCellClick(cell.x, cell.y)"
            ></div>
            <div
              v-else-if="
                cell.egg && cell.egg.color === 'black' && !cell.egg.is_animating
              "
              :class="{
                piece: true,
                black: true,
                king: cell.egg.is_king,
                'selected-piece': cell.egg.is_selected,
              }"
              draggable="true"
              @dragstart="handleCellClick(cell.x, cell.y)"
              @dragend="handleCellClick(cell.x, cell.y)"
            ></div>
            <div
              v-if="
                board.selected_egg &&
                board.selected_egg.available_moves[cell.x][cell.y]
              "
              class="piece available-move"
              :class="{
                'capture-move': Array.isArray(
                  board.selected_egg.available_moves[cell.x][cell.y]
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
      class="player-container player-bottom"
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
        <p
          v-else-if="isAiThinking && aiColor === 'white'"
          class="player-result"
        >
          Thinking…
        </p>
      </div>
      <div
        v-if="settings.opponent !== 'ai' || aiColor !== 'white'"
        class="player-actions"
      >
        <button
          type="button"
          class="resign-button"
          :disabled="!!winner"
          @click="openResignConfirm('white')"
        >
          Resign
        </button>
        <button
          type="button"
          class="draw-button"
          :class="{ active: drawOffer === 'white' }"
          :disabled="!!winner"
          @click="offerDraw('white')"
        >
          Draw
        </button>
      </div>
    </div>
    <button :class="{ 'green-bg': winner }" @click="openNewGameModal">
      New game
    </button>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import { convertCoordToNotation } from "./utils";
import Modal from "./components/Modal.vue";
import Switch from "./components/Switch.vue";
import {
  MAX_ROWS,
  MAX_COLS,
  getOtherColor,
} from "./game/constants.js";
import {
  createInitialPosition,
  getPositionKey,
} from "./game/position.js";
import { generateLegalMoves } from "./game/moves.js";
import { resolveMoveOutcome } from "./game/rules.js";
import { chooseAiMove, shouldAiAcceptDraw } from "./ai/bfs.js";
import { AI_DIFFICULTY_LABELS } from "./ai/difficulties.js";

class Egg {
  constructor(color, x_pos, y_pos, id = null) {
    this.id = id;
    this.color = color;
    this.x_pos = x_pos;
    this.y_pos = y_pos;
    this.is_selected = false;
    this.is_captured = false;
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
}

const boardToPosition = (currentBoard) => ({
  grid: currentBoard.grid.map((row) =>
    row.map((egg) =>
      egg
        ? {
            id: egg.id,
            color: egg.color,
            isKing: egg.is_king,
          }
        : null
    )
  ),
});

const getRuleSettings = (source) => ({
  game_mode: source.game_mode,
  force_capture: source.force_capture,
  win_by_capturing_all: source.win_by_capturing_all,
  win_by_promotion: source.win_by_promotion,
  allow_backwards: source.allow_backwards,
});

const cloneSteps = (steps) =>
  steps.map((step) => ({
    ...step,
    captured: step.captured ? { ...step.captured } : null,
  }));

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

    const initial = createInitialPosition();
    for (let x = 0; x < MAX_ROWS; x++) {
      for (let y = 0; y < MAX_COLS; y++) {
        const piece = initial.grid[x][y];
        if (!piece) continue;
        const egg = reactive(
          new Egg(piece.color, x, y, piece.id)
        );
        this.eggs.push(egg);
        this.grid[x][y] = egg;
      }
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
   * Apply explicit move steps to the reactive UI state without doing any
   * rule/coordinate math. Shared by human and AI moves.
   */
  moveEggBySteps(egg, steps) {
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
   */
  getPositionKey(player) {
    return getPositionKey(boardToPosition(this), player);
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

  promoteIfNeeded(egg, ruleSettings) {
    if (ruleSettings.game_mode !== "king") return false;
    if (egg.is_king) return false;

    const backRank = egg.color === "white" ? 0 : MAX_ROWS - 1;
    if (egg.x_pos === backRank) {
      egg.is_king = true;
      return true;
    }
    return false;
  }

  /**
   * Snapshot the reactive board, ask the pure engine for legal moves, and
   * mirror them into each egg's available_moves for rendering/selection.
   */
  syncLegalMoves(color, ruleSettings) {
    for (const egg of this.eggs) {
      egg.resetAvailableMoves();
    }

    const position = boardToPosition(this);
    const legalMoves = generateLegalMoves(position, ruleSettings, color);

    for (const move of legalMoves) {
      const egg = this.getEggAt(move.fromX, move.fromY);
      if (!egg) continue;
      const existing = egg.available_moves[move.toX][move.toY];

      if (move.isCapture) {
        const steps = cloneSteps(move.steps);
        if (!Array.isArray(existing) || existing.length < steps.length) {
          egg.available_moves[move.toX][move.toY] = steps;
        }
      } else if (!Array.isArray(existing)) {
        egg.available_moves[move.toX][move.toY] = 1;
      }
    }

    let total_moves = 0;
    let total_captures = 0;
    for (const egg of this.eggs) {
      if (egg.color !== color || egg.is_captured) continue;
      const { moves_count, captures_count } = egg.getMoveAndCaptureCount();
      total_moves += moves_count;
      total_captures += captures_count;
    }

    return { total_moves, total_captures };
  }

  /**
   * Calculate all possible moves for a player (kept for callers that need
   * the legacy count shape).
   */
  calculateAllPossibleMoves(player, ruleSettings) {
    return this.syncLegalMoves(player, ruleSettings);
  }
}

let board = reactive(new Board());
let currentPlayer = ref("white");
let winner = ref(null);
let drawOffer = ref(null);
let drawAgreed = ref(false);

const aiColor = computed(() =>
  getOtherColor(settings.value.human_color ?? "white")
);

const isBoardFlipped = computed(
  () =>
    settings.value.opponent === "ai" && settings.value.human_color === "black"
);

const displayGrid = computed(() => {
  const grid = board.grid;
  if (!isBoardFlipped.value) {
    return grid.map((row, x) => row.map((egg, y) => ({ x, y, egg })));
  }
  return grid
    .map((row, x) => row.map((egg, y) => ({ x, y, egg })))
    .reverse()
    .map((row) => row.reverse());
});

const playerNames = computed(() => {
  const aiName = `AI (${AI_DIFFICULTY_LABELS[settings.value.ai_difficulty] ?? "Easy"})`;
  if (settings.value.opponent !== "ai") {
    return { white: "Player 1", black: "Player 2" };
  }
  return {
    white: aiColor.value === "white" ? aiName : "Player 1",
    black: aiColor.value === "black" ? aiName : "Player 1",
  };
});

let isContainerShaking = ref(false);

let settings = ref({
  opponent: "ai",
  human_color: "white",
  ai_difficulty: "medium",
  game_mode: "king",
  force_capture: true,
  win_by_capturing_all: false,
  win_by_promotion: true,
  allow_backwards: false,
});

let is_new_game_modal_open = ref(false);
let is_resign_modal_open = ref(false);
let resigningColor = ref(null);

const newGameSettings = reactive({
  opponent: "ai",
  human_color: "white",
  ai_difficulty: "medium",
  game_mode: "king",
  force_capture: true,
  allow_backwards: false,
});

const copyMatchSettingsToForm = () => {
  newGameSettings.opponent = settings.value.opponent;
  newGameSettings.human_color = settings.value.human_color;
  newGameSettings.ai_difficulty = settings.value.ai_difficulty;
  newGameSettings.game_mode = settings.value.game_mode;
  newGameSettings.force_capture = settings.value.force_capture;
  newGameSettings.allow_backwards = settings.value.allow_backwards;
};

const openNewGameModal = () => {
  cancelPendingAi();
  is_resign_modal_open.value = false;
  resigningColor.value = null;
  copyMatchSettingsToForm();
  is_new_game_modal_open.value = true;
};

const openResignConfirm = (color) => {
  if (winner.value || is_new_game_modal_open.value) return;
  cancelPendingAi();
  resigningColor.value = color;
  is_resign_modal_open.value = true;
};

const closeResignConfirm = () => {
  is_resign_modal_open.value = false;
  resigningColor.value = null;
  maybeScheduleAiMove();
};

const confirmResign = () => {
  const color = resigningColor.value;
  is_resign_modal_open.value = false;
  resigningColor.value = null;
  if (!color || winner.value) return;
  cancelPendingAi();
  drawOffer.value = null;
  winner.value = getOtherColor(color);
  cancelAnimations();
};

const endDrawByAgreement = () => {
  drawOffer.value = null;
  drawAgreed.value = true;
  winner.value = "draw";
};

const offerDraw = (color) => {
  if (winner.value || is_new_game_modal_open.value) return;
  if (is_resign_modal_open.value) return;
  if (drawOffer.value === color) return;
  if (drawOffer.value && drawOffer.value !== color) {
    cancelPendingAi();
    endDrawByAgreement();
    cancelAnimations();
    return;
  }
  drawOffer.value = color;
  maybeScheduleAiMove();
};

const closeNewGameModal = () => {
  is_new_game_modal_open.value = false;
  maybeScheduleAiMove();
};

const startNewGame = () => {
  cancelPendingAi();
  is_new_game_modal_open.value = false;
  settings.value.opponent = newGameSettings.opponent;
  settings.value.human_color = newGameSettings.human_color;
  settings.value.ai_difficulty = newGameSettings.ai_difficulty;
  settings.value.game_mode = newGameSettings.game_mode;
  settings.value.force_capture = newGameSettings.force_capture;
  settings.value.allow_backwards = newGameSettings.allow_backwards;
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

/* ================================ AI TURN ================================ */

const AI_TURN_DELAY = 300;

let aiGeneration = 0;
let aiTimer = null;
const isAiThinking = ref(false);

const isAiTurn = () =>
  settings.value.opponent === "ai" &&
  currentPlayer.value === aiColor.value &&
  !winner.value &&
  !is_new_game_modal_open.value &&
  !is_resign_modal_open.value;

const cancelPendingAi = () => {
  aiGeneration++;
  if (aiTimer !== null) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
  isAiThinking.value = false;
};

const runAiTurn = async (generation) => {
  const position = boardToPosition(board);
  const ruleSettings = getRuleSettings(settings.value);
  const historyKeys = board.move_history.map((entry) => entry.position);
  const difficulty = settings.value.ai_difficulty;
  const color = aiColor.value;
  const shouldCancel = () => generation !== aiGeneration;

  try {
    if (drawOffer.value && drawOffer.value !== color) {
      let acceptDraw = false;
      try {
        acceptDraw = await shouldAiAcceptDraw({
          position,
          ruleSettings,
          aiColor: color,
          difficulty,
          historyKeys,
          shouldCancel,
        });
      } catch (error) {
        console.error("AI draw evaluation failed", error);
      }

      if (generation !== aiGeneration) return;
      if (acceptDraw) {
        if (winner.value) return;
        endDrawByAgreement();
        return;
      }
    }

    let move = null;
    try {
      move = await chooseAiMove({
        position,
        ruleSettings,
        aiColor: color,
        difficulty,
        historyKeys,
        shouldCancel,
      });
    } catch (error) {
      console.error("AI search failed", error);
    }

    if (generation !== aiGeneration) return;
    if (!move) return;
    if (!isAiTurn() || isMoveAnimating.value || winner.value) return;

    const egg = board.getEggAt(move.fromX, move.fromY);
    if (!egg || egg.color !== color) return;
    performMove(egg, move);
  } finally {
    if (generation === aiGeneration) {
      isAiThinking.value = false;
    }
  }
};

const maybeScheduleAiMove = () => {
  if (!isAiTurn()) return;
  if (isAiThinking.value || aiTimer !== null) return;
  if (isMoveAnimating.value) return;

  const generation = aiGeneration;
  isAiThinking.value = true;
  aiTimer = setTimeout(() => {
    aiTimer = null;
    if (generation !== aiGeneration) return;
    if (!isAiTurn() || isMoveAnimating.value) {
      if (generation === aiGeneration) {
        isAiThinking.value = false;
      }
      return;
    }
    runAiTurn(generation);
  }, AI_TURN_DELAY);
};

/* ============================ TURN PIPELINE ============================= */

const buildMoveFromAvailable = (egg, toX, toY) => {
  const available = egg.available_moves[toX][toY];
  if (!available) return null;

  const isCapture = Array.isArray(available);
  const steps = isCapture
    ? cloneSteps(available)
    : [
        {
          fromX: egg.x_pos,
          fromY: egg.y_pos,
          toX,
          toY,
          captured: null,
        },
      ];

  return {
    fromX: egg.x_pos,
    fromY: egg.y_pos,
    toX,
    toY,
    steps,
    isCapture,
    promotions: 0,
  };
};

/**
 * Single shared move pipeline for human and AI moves:
 * board apply -> promotion -> history -> animation -> outcome -> next turn.
 */
const performMove = (egg, move) => {
  if (drawOffer.value && drawOffer.value !== egg.color) {
    drawOffer.value = null;
  }
  const steps = cloneSteps(move.steps);
  const ruleSettings = getRuleSettings(settings.value);

  board.moveEggBySteps(egg, steps);
  board.promoteIfNeeded(egg, ruleSettings);
  const nextPlayer = getOtherColor(currentPlayer.value);
  const entry = board.recordMove(steps, nextPlayer);
  animateMoveSteps(egg, steps);

  const nextPosition = boardToPosition(board);
  const historyKeys = board.move_history.map((item) => item.position);
  const outcome = resolveMoveOutcome({
    position: nextPosition,
    previousSide: currentPlayer.value,
    move: { ...move, steps },
    ruleSettings,
    historyKeys,
    nextPositionKey: entry.position,
  });

  if (outcome.winner) {
    if (outcome.winner === "draw") {
      console.log("Draw by repetition");
    }
    winner.value = outcome.winner;
    return;
  }

  currentPlayer.value = nextPlayer;
  board.calculateAllPossibleMoves(nextPlayer, ruleSettings);
  maybeScheduleAiMove();
};

// recalculate available moves when the settings change
watch(
  settings,
  () => {
    const ruleSettings = getRuleSettings(settings.value);
    board.calculateAllPossibleMoves(currentPlayer.value, ruleSettings);
    maybeScheduleAiMove();
  },
  { deep: true }
);

watch(isMoveAnimating, (animating) => {
  if (!animating) {
    maybeScheduleAiMove();
  }
});

const handleCellClick = (rowIndex, colIndex) => {
  if (winner.value || isMoveAnimating.value) return;
  if (isAiTurn() || isAiThinking.value) return;

  const selected_egg = board.getEggAt(rowIndex, colIndex);

  if (
    board.selected_egg &&
    board.selected_egg.available_moves[rowIndex][colIndex]
  ) {
    // MAKING A MOVE
    const eggToMove = board.selected_egg;
    const move = buildMoveFromAvailable(eggToMove, rowIndex, colIndex);
    if (move) {
      performMove(eggToMove, move);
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
  cancelPendingAi();
  cancelAnimations();
  board.reset();
  currentPlayer.value = "white";
  winner.value = null;
  drawOffer.value = null;
  drawAgreed.value = false;
  is_resign_modal_open.value = false;
  resigningColor.value = null;
  board.calculateAllPossibleMoves(
    currentPlayer.value,
    getRuleSettings(settings.value)
  );
  maybeScheduleAiMove();
  console.log("New game started");
};

const getResultLabel = (color) => {
  if (winner.value === "draw") {
    return drawAgreed.value ? "Draw agreed" : "Draw by repetition";
  }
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
board.calculateAllPossibleMoves(
  currentPlayer.value,
  getRuleSettings(settings.value)
);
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

.player-top {
  order: 0;
}

.tray-container {
  position: relative;
  order: 1;
}

.player-bottom {
  order: 2;
}

.container > button {
  order: 3;
}

.container.flipped .player-top {
  order: 2;
}

.container.flipped .player-bottom {
  order: 0;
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
  flex: 1;
  min-width: 0;
}

.player-actions {
  display: flex;
  gap: 6px;
  margin-left: auto;
  flex-shrink: 0;
}

.player-actions button {
  width: auto;
  margin: 0;
  padding: 5px 8px;
  font-size: 12px;
}

.player-actions button:disabled {
  opacity: 0.45;
  cursor: default;
}

.draw-button.active {
  background-color: #6bb3ff;
  border-color: #d4ebff;
  color: #071a2f;
  box-shadow: 0 0 12px rgba(107, 179, 255, 0.9);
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

.color-selector {
  display: flex;
  gap: 10px;
}

.color-selector .color-option {
  flex: 1;
  width: auto;
  margin: 0;
  padding: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.color-option.active {
  background-color: #4a7fbe;
  border-color: #8fbceb;
}

.color-swatch {
  display: block;
  flex-shrink: 0;
}

.mode-hint {
  margin: 0;
  color: #9db6d2;
  font-size: 13px;
  line-height: 1.35;
}

.confirm-actions {
  display: flex;
  gap: 8px;
}

.confirm-actions button {
  flex: 1;
  width: auto;
  margin: 0;
}

.confirm-resign {
  background-color: #7d2b2b;
  border-color: #b64b4b;
}

.confirm-resign:hover {
  background-color: #a33a3a;
  border-color: #d66a6a;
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
