import { getOtherColor } from "../game/constants.js";
import {
  clonePosition,
  getPositionKey,
} from "../game/position.js";
import { generateLegalMoves } from "../game/moves.js";
import {
  applyMove,
  checkForWinner,
} from "../game/rules.js";
import { evaluatePosition } from "./evaluate.js";
import { AI_DIFFICULTIES } from "./difficulties.js";

const WIN_SCORE = 1_000_000;
const WIN_DEPTH_BONUS = 10_000;

const YIELD_INTERVAL = 150;

const yieldToEventLoop = () =>
  new Promise((resolve) => setTimeout(resolve, 0));

export function pickRandomMove(moves, random = Math.random) {
  if (!moves.length) return null;
  const index = Math.floor(random() * moves.length);
  return moves[Math.min(index, moves.length - 1)];
}

const terminalScore = (winner, aiColor, depth) => {
  if (winner === "draw") return 0;
  if (winner === aiColor) {
    return WIN_SCORE - depth * WIN_DEPTH_BONUS;
  }
  return -WIN_SCORE + depth * WIN_DEPTH_BONUS;
};

async function searchPosition({
  position,
  ruleSettings,
  aiColor,
  difficulty = "easy",
  historyKeys = [],
  shouldCancel = () => false,
  random = Math.random,
  maxDepthOverride = null,
  nodeBudgetOverride = null,
}) {
  const config = AI_DIFFICULTIES[difficulty] ?? AI_DIFFICULTIES.easy;
  const maxDepth = maxDepthOverride ?? config.maxDepth;
  const nodeBudget = nodeBudgetOverride ?? config.nodeBudget;

  if (shouldCancel()) return null;

  const baseHistoryCounts = new Map();
  for (const key of historyKeys) {
    baseHistoryCounts.set(key, (baseHistoryCounts.get(key) ?? 0) + 1);
  }

  const rootPosition = clonePosition(position);
  const rootKey = getPositionKey(rootPosition, aiColor);
  const root = {
    position: rootPosition,
    sideToMove: aiColor,
    depth: 0,
    key: rootKey,
    move: null,
    children: [],
    parent: null,
    pathKeys: [],
    score: null,
    terminal: false,
  };

  const queue = [root];
  let nodesCreated = 1;
  let processed = 0;
  let budgetReached = false;
  const evaluationCache = new Map();

  const isRepetition = (key, pathKeys) => {
    let count = baseHistoryCounts.get(key) ?? 0;
    for (const pathKey of pathKeys) {
      if (pathKey === key) {
        count++;
      }
    }
    return count >= 3;
  };

  const evaluateLeaf = (node, knownMoves = null) => {
    if (node.isTerminal) return node.score;
    const cacheKey = getPositionKey(node.position, aiColor);
    if (evaluationCache.has(cacheKey)) {
      return evaluationCache.get(cacheKey);
    }
    const value = evaluatePosition(
      node.position,
      ruleSettings,
      aiColor,
      knownMoves
    );
    evaluationCache.set(cacheKey, value);
    return value;
  };

  while (queue.length > 0) {
    const node = queue.shift();
    processed++;

    if (processed % YIELD_INTERVAL === 0) {
      await yieldToEventLoop();
      if (shouldCancel()) return null;
    }

    const classicWinner = checkForWinner(node.position, ruleSettings);
    if (classicWinner) {
      node.terminal = true;
      node.score = terminalScore(classicWinner, aiColor, node.depth);
      continue;
    }

    if (isRepetition(node.key, node.pathKeys)) {
      node.terminal = true;
      node.score = 0;
      continue;
    }

    const legalMoves = generateLegalMoves(
      node.position,
      ruleSettings,
      node.sideToMove
    );

    if (legalMoves.length === 0) {
      node.terminal = true;
      const winner = getOtherColor(node.sideToMove);
      node.score = terminalScore(winner, aiColor, node.depth);
      continue;
    }

    if (node.depth < maxDepth && !budgetReached) {
      for (const move of legalMoves) {
        if (nodesCreated >= nodeBudget) {
          budgetReached = true;
          break;
        }
        const { nextPosition } = applyMove(
          node.position,
          move,
          ruleSettings
        );
        const nextSide = getOtherColor(node.sideToMove);
        const nextKey = getPositionKey(nextPosition, nextSide);
        const child = {
          position: nextPosition,
          sideToMove: nextSide,
          depth: node.depth + 1,
          key: nextKey,
          move,
          children: [],
          parent: node,
          pathKeys: [...node.pathKeys, nextKey],
          score: null,
          terminal: false,
        };
        node.children.push(child);
        queue.push(child);
        nodesCreated++;
      }
      if (node.children.length > 0) {
        continue;
      }
    }

    node.score = evaluateLeaf(node, {
      color: node.sideToMove,
      count: legalMoves.length,
    });
  }

  const backup = (node) => {
    if (node.children.length === 0) {
      if (node.score === null) node.score = evaluateLeaf(node);
      return node.score;
    }
    let best = null;
    for (const child of node.children) {
      const childScore = backup(child);
      if (best === null) {
        best = childScore;
      } else if (node.sideToMove === aiColor) {
        best = Math.max(best, childScore);
      } else {
        best = Math.min(best, childScore);
      }
    }
    node.score = best;
    return best;
  };

  const bestScore = backup(root);
  if (!root.children.length) return { move: null, score: bestScore };

  const bestChildren = root.children.filter(
    (child) => child.score === bestScore
  );
  const chosen = pickRandomMove(bestChildren, random);
  return { move: chosen ? chosen.move : null, score: bestScore };
}

export async function chooseAiMove(args) {
  const result = await searchPosition(args);
  return result ? result.move : null;
}

const DRAW_ACCEPT_THRESHOLD = 50;
const DRAW_EXTRA_DEPTH = 2;
const DRAW_MIN_NODE_BUDGET = 20000;

/**
 * Deeper BFS from the AI's perspective. Accept a draw unless the AI is
 * clearly better; a negative score (AI worse) also accepts.
 */
export async function shouldAiAcceptDraw({
  position,
  ruleSettings,
  aiColor,
  difficulty = "easy",
  historyKeys = [],
  shouldCancel = () => false,
}) {
  const config = AI_DIFFICULTIES[difficulty] ?? AI_DIFFICULTIES.easy;
  const result = await searchPosition({
    position,
    ruleSettings,
    aiColor,
    difficulty,
    historyKeys,
    shouldCancel,
    maxDepthOverride: config.maxDepth + DRAW_EXTRA_DEPTH,
    nodeBudgetOverride: Math.max(config.nodeBudget, DRAW_MIN_NODE_BUDGET),
  });
  if (!result) return false;
  return result.score <= DRAW_ACCEPT_THRESHOLD;
}
