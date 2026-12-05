import Cube from "cubejs";
import { CubeState } from "./CubeState";
import { fromFaceletString, toFaceletString } from "./facelets";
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

/**
 * Build a fresh random *legal* cube state.
 *
 * Important: painting stickers completely at random is unsolvable ~11/12 of
 * the time. Instead we sample a uniform-ish reachable configuration by either:
 * - a random-length scramble (many shallow/medium depths → short solutions), or
 * - a fully randomized legal state (deep → longer solutions).
 *
 * That keeps every start solvable while making solution length vary a lot.
 */
export function createRandomCubeState(): CubeState {
  ensureSolverReady();

  const roll = Math.random();

  // ~25%: fully random among all reachable positions (usually longer solves).
  if (roll < 0.25) {
    const random = Cube.random();
    const state = new CubeState(fromFaceletString(random.asString()));
    if (!state.isSolved()) return state;
  }

  // ~75%: random scramble length → colors look shuffled, solve length varies
  // from a handful of moves up toward ~20 depending on depth.
  for (let attempt = 0; attempt < 8; attempt++) {
    const length = randomInt(2, 30);
    const state = new CubeState();
    state.applySequence(generateScramble(length));
    if (!state.isSolved()) return state;
  }

  // Extremely unlikely fallback.
  const fallback = new CubeState();
  fallback.apply("R");
  return fallback;
}
