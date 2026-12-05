/** Face axes: +X right, +Y up, +Z toward camera (front). */
export type Face = "U" | "D" | "L" | "R" | "F" | "B";

export type Move =
  | "U"
  | "U'"
  | "U2"
  | "D"
  | "D'"
  | "D2"
  | "L"
  | "L'"
  | "L2"
  | "R"
  | "R'"
  | "R2"
  | "F"
  | "F'"
  | "F2"
  | "B"
  | "B'"
  | "B2";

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

export const ALL_MOVES: Move[] = [
  "U",
  "U'",
  "U2",
  "D",
  "D'",
  "D2",
  "L",
  "L'",
  "L2",
  "R",
  "R'",
  "R2",
  "F",
  "F'",
  "F2",
  "B",
  "B'",
  "B2",
];
