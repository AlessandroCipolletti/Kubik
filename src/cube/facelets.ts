import type { CubeState, CubieState } from "./CubeState";
import { almostEqual } from "./moves";
import {
  FACE_COLOR,
  type ColorName,
  type Face,
  type Vec3,
} from "./types";

/** cube.js facelet order: 9 stickers per face, faces U R F D L B. */
const FACE_ORDER: Face[] = ["U", "R", "F", "D", "L", "B"];

const FACELET_POSITIONS: Record<Face, Vec3[]> = {
  U: [
    [-1, 1, -1],
    [0, 1, -1],
    [1, 1, -1],
    [-1, 1, 0],
    [0, 1, 0],
    [1, 1, 0],
    [-1, 1, 1],
    [0, 1, 1],
    [1, 1, 1],
  ],
  R: [
    [1, 1, 1],
    [1, 1, 0],
    [1, 1, -1],
    [1, 0, 1],
    [1, 0, 0],
    [1, 0, -1],
    [1, -1, 1],
    [1, -1, 0],
    [1, -1, -1],
  ],
  F: [
    [-1, 1, 1],
    [0, 1, 1],
    [1, 1, 1],
    [-1, 0, 1],
    [0, 0, 1],
    [1, 0, 1],
    [-1, -1, 1],
    [0, -1, 1],
    [1, -1, 1],
  ],
  D: [
    [-1, -1, 1],
    [0, -1, 1],
    [1, -1, 1],
    [-1, -1, 0],
    [0, -1, 0],
    [1, -1, 0],
    [-1, -1, -1],
    [0, -1, -1],
    [1, -1, -1],
  ],
  L: [
    [-1, 1, -1],
    [-1, 1, 0],
    [-1, 1, 1],
    [-1, 0, -1],
    [-1, 0, 0],
    [-1, 0, 1],
    [-1, -1, -1],
    [-1, -1, 0],
    [-1, -1, 1],
  ],
  B: [
    [1, 1, -1],
    [0, 1, -1],
    [-1, 1, -1],
    [1, 0, -1],
    [0, 0, -1],
    [-1, 0, -1],
    [1, -1, -1],
    [0, -1, -1],
    [-1, -1, -1],
  ],
};

const COLOR_TO_FACELET: Record<Exclude<ColorName, "black">, Face> = {
  white: "U",
  red: "R",
  green: "F",
  yellow: "D",
  orange: "L",
  blue: "B",
};

const FACELET_TO_COLOR: Record<string, ColorName> = {
  U: "white",
  R: "red",
  F: "green",
  D: "yellow",
  L: "orange",
  B: "blue",
};

function posKey(v: Vec3): string {
  return `${v[0]},${v[1]},${v[2]}`;
}

function colorSetKey(colors: ColorName[]): string {
  return [...colors].sort().join("+");
}

function buildHomeIndex(): Map<string, Vec3> {
  const map = new Map<string, Vec3>();
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        if (x === 0 && y === 0 && z === 0) continue;
        const colors: ColorName[] = [];
        if (x === 1) colors.push(FACE_COLOR.R);
        if (x === -1) colors.push(FACE_COLOR.L);
        if (y === 1) colors.push(FACE_COLOR.U);
        if (y === -1) colors.push(FACE_COLOR.D);
        if (z === 1) colors.push(FACE_COLOR.F);
        if (z === -1) colors.push(FACE_COLOR.B);
        map.set(colorSetKey(colors), [x, y, z]);
      }
    }
  }
  return map;
}

const HOME_INDEX = buildHomeIndex();

function findCubie(state: CubeState, pos: Vec3): CubieState | undefined {
  return state.cubies.find(
    (c) =>
      almostEqual(c.position[0], pos[0]) &&
      almostEqual(c.position[1], pos[1]) &&
      almostEqual(c.position[2], pos[2]),
  );
}

/** 3×3 only — cube.js facelet string. */
export function toFaceletString(state: CubeState): string {
  if (state.size !== 3) {
    throw new Error("Facelets are only defined for 3×3");
  }
  let out = "";
  for (const face of FACE_ORDER) {
    for (const pos of FACELET_POSITIONS[face]) {
      const cubie = findCubie(state, pos);
      const color = cubie?.stickers[face];
      if (!color || color === "black") {
        throw new Error(`Missing sticker at ${posKey(pos)} face ${face}`);
      }
      out += COLOR_TO_FACELET[color];
    }
  }
  return out;
}

export function fromFaceletString(facelets: string): CubieState[] {
  if (facelets.length !== 54) {
    throw new Error(`Expected 54 facelets, got ${facelets.length}`);
  }

  const stickersByPos = new Map<string, Partial<Record<Face, ColorName>>>();

  let offset = 0;
  for (const face of FACE_ORDER) {
    for (const pos of FACELET_POSITIONS[face]) {
      const letter = facelets[offset++]!;
      const color = FACELET_TO_COLOR[letter];
      if (!color) throw new Error(`Bad facelet char: ${letter}`);
      const k = posKey(pos);
      const stickers = stickersByPos.get(k) ?? {};
      stickers[face] = color;
      stickersByPos.set(k, stickers);
    }
  }

  const cubies: CubieState[] = [];
  for (const [k, stickers] of stickersByPos) {
    const [x, y, z] = k.split(",").map(Number) as [number, number, number];
    const colors = Object.values(stickers) as ColorName[];
    const home = HOME_INDEX.get(colorSetKey(colors));
    if (!home) {
      throw new Error(`No home piece for colors ${colorSetKey(colors)}`);
    }
    cubies.push({
      position: [x, y, z],
      home,
      stickers,
    });
  }

  return cubies;
}
