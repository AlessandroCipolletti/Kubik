import { ALL_MOVES, type Face, type Move } from "./types";

function faceOf(move: Move): Face {
  return move[0] as Face;
}

/** Opposite faces share an axis; avoid useless consecutive same-axis turns. */
const AXIS: Record<Face, string> = {
  U: "y",
  D: "y",
  L: "x",
  R: "x",
  F: "z",
  B: "z",
};

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

/**
 * Generate a fair scramble: no consecutive moves on the same face,
 * and no three moves in a row on the same axis.
 */
export function generateScramble(length = 25): Move[] {
  const moves: Move[] = [];
  let lastFace: Face | null = null;
  let lastAxis: string | null = null;
  let sameAxisStreak = 0;

  while (moves.length < length) {
    const candidate = ALL_MOVES[Math.floor(Math.random() * ALL_MOVES.length)]!;
    const face = faceOf(candidate);
    const axis = AXIS[face];

    if (face === lastFace) continue;

    const nextStreak = axis === lastAxis ? sameAxisStreak + 1 : 1;
    if (nextStreak >= 3) continue;

    moves.push(candidate);
    lastFace = face;
    sameAxisStreak = nextStreak;
    lastAxis = axis;
  }

  return moves;
}

/** Random-length WCA-style scramble (typically 18–28 moves). */
export function generateRandomScramble(
  minLength = 18,
  maxLength = 28,
): Move[] {
  return generateScramble(randomInt(minLength, maxLength));
}
