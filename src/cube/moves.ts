import type { CubeSize, Face, Move, Vec3 } from "./types";
import { gridCoords } from "./types";

export function invertMove(move: Move): Move {
  if (move.turns === 2) return { ...move };
  return {
    ...move,
    turns: move.turns === 1 ? 3 : 1,
  };
}

export function invertSequence(moves: Move[]): Move[] {
  return [...moves].reverse().map(invertMove);
}

export function faceAxis(face: Face): Vec3 {
  switch (face) {
    case "R":
      return [1, 0, 0];
    case "L":
      return [-1, 0, 0];
    case "U":
      return [0, 1, 0];
    case "D":
      return [0, -1, 0];
    case "F":
      return [0, 0, 1];
    case "B":
      return [0, 0, -1];
  }
}

/** Axis index and signed outer direction for a face. */
export function faceAxisIndex(face: Face): { axis: 0 | 1 | 2; sign: 1 | -1 } {
  switch (face) {
    case "R":
      return { axis: 0, sign: 1 };
    case "L":
      return { axis: 0, sign: -1 };
    case "U":
      return { axis: 1, sign: 1 };
    case "D":
      return { axis: 1, sign: -1 };
    case "F":
      return { axis: 2, sign: 1 };
    case "B":
      return { axis: 2, sign: -1 };
  }
}

/** Layer coordinate for a move on an NxN cube. */
export function layerValue(size: CubeSize, move: Move): number {
  const coords = gridCoords(size);
  const { sign } = faceAxisIndex(move.face);
  const maxDepth = Math.floor((size - 1) / 2);
  const depth = Math.min(Math.max(0, move.depth), maxDepth);
  if (sign > 0) {
    return coords[coords.length - 1 - depth]!;
  }
  return coords[depth]!;
}

function roundCoord(v: number, size: CubeSize): number {
  const step = size % 2 === 1 ? 1 : 0.5;
  return Math.round(v / step) * step;
}

export function roundVec(v: Vec3, size: CubeSize): Vec3 {
  return [roundCoord(v[0], size), roundCoord(v[1], size), roundCoord(v[2], size)];
}

/**
 * Clockwise quarter-turns when looking at the face (WCA convention).
 * Works for both sticker normals and cubie positions (centered coords).
 */
export function rotateVec(face: Face, v: Vec3, turns = 1): Vec3 {
  let [x, y, z] = v;
  const n = ((turns % 4) + 4) % 4;

  for (let i = 0; i < n; i++) {
    switch (face) {
      case "R":
        [x, y, z] = [x, z, -y];
        break;
      case "L":
        [x, y, z] = [x, -z, y];
        break;
      case "U":
        [x, y, z] = [-z, y, x];
        break;
      case "D":
        [x, y, z] = [z, y, -x];
        break;
      case "F":
        [x, y, z] = [y, -x, z];
        break;
      case "B":
        [x, y, z] = [-y, x, z];
        break;
    }
  }

  return [x, y, z];
}

export function almostEqual(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) < eps;
}
