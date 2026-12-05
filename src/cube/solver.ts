import Cube from "cubejs";
import { CubeState } from "./CubeState";
import { toFaceletString } from "./facelets";
import { invertSequence } from "./moves";
import { generateScramble, scrambleLengthForBurst } from "./scramble";
import type { CubeSize, Move } from "./types";

let solverReady = false;

export function ensureSolverReady(): void {
  if (solverReady) return;
  Cube.initSolver();
  solverReady = true;
}

/**
 * Solve from the current cube state.
 * 3×3 uses Kociemba (cube.js). Other sizes invert the known scramble.
 */
export function solveCube(state: CubeState, scramble: Move[]): Move[] {
  if (state.size === 3) {
    ensureSolverReady();
    const facelets = toFaceletString(state);
    const cube = Cube.fromString(facelets);
    const algorithm = cube.solve();
    const solution = parseCubeJsAlgorithm(algorithm);
    const probe = state.clone();
    probe.applySequence(solution);
    if (!probe.isSolved()) {
      throw new Error("3×3 solver failed to restore a solved cube.");
    }
    return solution;
  }

  const solution = invertSequence(scramble);
  const probe = state.clone();
  probe.applySequence(solution);
  if (!probe.isSolved()) {
    throw new Error(`${state.size}×${state.size} inverse scramble failed.`);
  }
  return solution;
}

function parseCubeJsAlgorithm(algorithm: string): Move[] {
  const trimmed = algorithm.trim();
  if (!trimmed) return [];
  return trimmed.split(/\s+/).map((token) => {
    const match = /^([UDLRFB])([2'])?$/.exec(token);
    if (!match) throw new Error(`Unexpected move token: ${token}`);
    const face = match[1] as Move["face"];
    const turns: 1 | 2 | 3 =
      match[2] === "2" ? 2 : match[2] === "'" ? 3 : 1;
    return { face, depth: 0, turns };
  });
}

export interface RandomStart {
  state: CubeState;
  scramble: Move[];
}

export interface RandomStartOptions {
  minLength?: number;
  maxLength?: number;
}

function buildStart(size: CubeSize, length: number): RandomStart {
  const scramble = generateScramble(size, length);
  const state = new CubeState(size);
  state.applySequence(scramble);
  return { state, scramble };
}

/**
 * Pick a 3×3 start whose Kociemba solution is as long as we can find
 * quickly — typically near God's number (20), often 20–22 with cube.js.
 */
function createHard3x3Start(minLength: number, maxLength: number): RandomStart {
  ensureSolverReady();
  let best: RandomStart | null = null;
  let bestSolveLen = -1;

  for (let attempt = 0; attempt < 10; attempt++) {
    const length =
      minLength + Math.floor(Math.random() * (maxLength - minLength + 1));
    const start = buildStart(3, length);
    if (start.state.isSolved()) continue;

    const solution = solveCube(start.state, start.scramble);
    if (solution.length > bestSolveLen) {
      best = start;
      bestSolveLen = solution.length;
    }
    // 20 is God's number; cube.js sometimes returns a bit over that.
    if (bestSolveLen >= 20) break;
  }

  if (best) return best;
  return buildStart(3, maxLength);
}

export function createRandomStart(
  size: CubeSize,
  options: RandomStartOptions = {},
): RandomStart {
  const burst = scrambleLengthForBurst(size);
  const minLength = options.minLength ?? burst.min;
  const maxLength = Math.max(minLength, options.maxLength ?? burst.max);

  if (size === 3) {
    return createHard3x3Start(minLength, maxLength);
  }

  for (let attempt = 0; attempt < 12; attempt++) {
    // Bias toward the top of the range so inverse solves stay near-max.
    const span = maxLength - minLength;
    const length =
      span === 0
        ? maxLength
        : minLength + Math.ceil((0.55 + Math.random() * 0.45) * span);
    const start = buildStart(size, length);
    if (!start.state.isSolved()) return start;
  }

  return buildStart(size, maxLength);
}
