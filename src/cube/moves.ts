import type { Face, Move, Vec3 } from "./types";

export function parseMove(move: Move): { face: Face; turns: number } {
  const face = move[0] as Face;
  if (move.endsWith("2")) return { face, turns: 2 };
  if (move.endsWith("'")) return { face, turns: 3 };
  return { face, turns: 1 };
}

export function invertMove(move: Move): Move {
  if (move.endsWith("2")) return move;
  if (move.endsWith("'")) return move[0] as Move;
  return `${move}'` as Move;
}

export function invertSequence(moves: Move[]): Move[] {
  return [...moves].reverse().map(invertMove);
}

/**
 * Clockwise quarter-turns when looking at the face (WCA / cubing convention).
 * `turns` is in quarter-turns: 1 = CW, 2 = 180, 3 = CCW.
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
        // CW looking down on U (WCA): F → L → B → R → F
        [x, y, z] = [-z, y, x];
        break;
      case "D":
        // CW looking at D: F → R → B → L → F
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

export function layerCoord(face: Face): { axis: 0 | 1 | 2; value: number } {
  switch (face) {
    case "R":
      return { axis: 0, value: 1 };
    case "L":
      return { axis: 0, value: -1 };
    case "U":
      return { axis: 1, value: 1 };
    case "D":
      return { axis: 1, value: -1 };
    case "F":
      return { axis: 2, value: 1 };
    case "B":
      return { axis: 2, value: -1 };
  }
}
