import Cube from "cubejs";
import { CubeState } from "./CubeState";
import { toFaceletString } from "./facelets";
import { generateScramble } from "./scramble";
import type { Move } from "./types";

let solverReady = false;

export function ensureSolverReady(): void {
  if (solverReady) return;
  Cube.initSolver();
  solverReady = true;
}

export function parseMoveString(algorithm: string): Move[] {
  const trimmed = algorithm.trim();
  if (!trimmed) return [];
  return trimmed.split(/\s+/).map((token) => {
    if (!/^([UDLRFB])([2'])?$/.test(token)) {
      throw new Error(`Unexpected move token: ${token}`);
    }
    return token as Move;
  });
}

/**
 * Solve from the current cube state (Kociemba two-phase via cube.js).
 * Does not need the scramble history — any reachable state works.
 */
export function solveCube(state: CubeState): Move[] {
  ensureSolverReady();

  const facelets = toFaceletString(state);
  const cube = Cube.fromString(facelets);
  const algorithm = cube.solve();
  const solution = parseMoveString(algorithm);

  const probe = state.clone();
  probe.applySequence(solution);
  if (!probe.isSolved()) {
    throw new Error("State solver failed to restore a solved cube.");
  }

  return solution;
}

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export interface RandomStart {
  state: CubeState;
  scramble: Move[];
}

export interface RandomStartOptions {
  /** Inclusive minimum scramble length (default 24). */
  minLength?: number;
  /** Inclusive maximum scramble length (default 30). */
  maxLength?: number;
}

/**
 * Build a fresh random *legal* cube state plus the scramble used to reach it.
 * Returning the scramble lets the UI animate a reshuffle from solved.
 *
 * Defaults to a long scramble so the cube looks thoroughly mixed — short
 * scrambles looked odd (a few slow turns, then a long solve).
 */
export function createRandomStart(
  options: RandomStartOptions = {},
): RandomStart {
  ensureSolverReady();

  const minLength = options.minLength ?? 24;
  const maxLength = Math.max(minLength, options.maxLength ?? 30);

  for (let attempt = 0; attempt < 12; attempt++) {
    const scramble = generateScramble(randomInt(minLength, maxLength));
    const state = new CubeState();
    state.applySequence(scramble);
    if (!state.isSolved()) return { state, scramble };
  }

  const scramble = generateScramble(maxLength);
  const state = new CubeState();
  state.applySequence(scramble);
  return { state, scramble };
}

export function createRandomCubeState(): CubeState {
  return createRandomStart().state;
}
