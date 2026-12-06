/** Face axes: +X right, +Y up, +Z toward camera (front). */
export type Face = "U" | "D" | "L" | "R" | "F" | "B";

export type CubeSize = 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const CUBE_SIZES: CubeSize[] = [2, 3, 4, 5, 6, 7, 8];

/** One layer turn on an NxN cube. depth 0 = outer face. */
export interface Move {
  face: Face;
  depth: number;
  /** Quarter-turns: 1 = CW, 2 = 180, 3 = CCW. */
  turns: 1 | 2 | 3;
}

export type ColorName =
  | "white"
  | "yellow"
  | "orange"
  | "red"
  | "green"
  | "blue"
  | "black";

export type Vec3 = readonly [number, number, number];

export const FACE_NORMAL: Record<Face, Vec3> = {
  R: [1, 0, 0],
  L: [-1, 0, 0],
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
};

export const FACE_COLOR: Record<Face, ColorName> = {
  U: "white",
  D: "yellow",
  L: "orange",
  R: "red",
  F: "green",
  B: "blue",
};

export const COLOR_HEX: Record<ColorName, number> = {
  white: 0xf4f4f0,
  yellow: 0xf2c14e,
  orange: 0xe07a3d,
  red: 0xc43c3c,
  green: 0x3f9b6b,
  blue: 0x3b6ea8,
  black: 0x12151c,
};

export const FACES: Face[] = ["U", "D", "L", "R", "F", "B"];

/** Grid coordinates for an N×N×N cube, centered on the origin. */
export function gridCoords(size: CubeSize): number[] {
  const coords: number[] = [];
  for (let i = 0; i < size; i++) {
    coords.push(i - (size - 1) / 2);
  }
  return coords;
}

export function formatMove(move: Move): string {
  const suffix = move.turns === 2 ? "2" : move.turns === 3 ? "'" : "";
  const depth = move.depth === 0 ? "" : String(move.depth + 1);
  return `${depth}${move.face}${suffix}`;
}
