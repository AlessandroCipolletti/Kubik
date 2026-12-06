import type { CubeSize, Face, Move } from "./types";
import { FACES } from "./types";

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

const AXIS: Record<Face, string> = {
  U: "y",
  D: "y",
  L: "x",
  R: "x",
  F: "z",
  B: "z",
};

const TURNS: Array<1 | 2 | 3> = [1, 2, 3];

/**
 * Fair NxN scramble: random face, depth, and turn amount.
 * Avoids consecutive same-face moves and triple same-axis spam.
 */
export function generateScramble(
  size: CubeSize,
  length = 25,
): Move[] {
  // 2×2 / 3×3: outer faces only. Larger cubes use inner slices.
  const maxDepth = size <= 3 ? 0 : Math.floor((size - 1) / 2);
  const moves: Move[] = [];
  let lastFace: Face | null = null;
  let lastAxis: string | null = null;
  let sameAxisStreak = 0;

  while (moves.length < length) {
    const face = FACES[randomInt(0, FACES.length - 1)]!;
    const depth = randomInt(0, maxDepth);
    const turns = TURNS[randomInt(0, TURNS.length - 1)]!;
    const axis = AXIS[face];

    if (face === lastFace) continue;

    const nextStreak = axis === lastAxis ? sameAxisStreak + 1 : 1;
    if (nextStreak >= 3) continue;

    moves.push({ face, depth, turns });
    lastFace = face;
    sameAxisStreak = nextStreak;
    lastAxis = axis;
  }

  return moves;
}

export function generateRandomScramble(
  size: CubeSize,
  minLength = 18,
  maxLength = 28,
): Move[] {
  return generateScramble(size, randomInt(minLength, maxLength));
}

/**
 * Scramble length aimed at near-max demo difficulty.
 *
 * Move model ≈ single-slice turn metric (SSTM): one layer at one depth.
 *
 * - 2×2: God's number = 11 (HTM)
 * - 3×3: thoroughly mixed; Kociemba still finishes near God's number 20
 * - 4×4: near OBTM upper bound 54
 * - 5×5: near OBTM upper bound 130
 * - 6×6 / 7×7 / 8×8: near published SSTM upper bounds (412 / 490 / 723)
 *
 * For non-3×3 the solver undoes this sequence, so these lengths are also
 * the visible solve lengths.
 */
export function scrambleLengthForBurst(size: CubeSize): {
  min: number;
  max: number;
} {
  switch (size) {
    case 2:
      return { min: 11, max: 11 };
    case 3:
      return { min: 25, max: 30 };
    case 4:
      return { min: 52, max: 54 };
    case 5:
      return { min: 124, max: 130 };
    case 6:
      return { min: 390, max: 412 };
    case 7:
      return { min: 468, max: 490 };
    case 8:
      return { min: 690, max: 723 };
  }
}
