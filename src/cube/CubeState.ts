import {
  almostEqual,
  faceAxis,
  faceAxisIndex,
  layerValue,
  rotateVec,
  roundVec,
} from "./moves";
import {
  FACE_COLOR,
  gridCoords,
  type ColorName,
  type CubeSize,
  type Face,
  type Move,
  type Vec3,
} from "./types";

export interface CubieState {
  position: Vec3;
  home: Vec3;
  stickers: Partial<Record<Face, ColorName>>;
}

function key(v: Vec3): string {
  return `${v[0]},${v[1]},${v[2]}`;
}

function directionToFace(dir: Vec3): Face | null {
  const [x, y, z] = dir;
  if (almostEqual(x, 1) && almostEqual(y, 0) && almostEqual(z, 0)) return "R";
  if (almostEqual(x, -1) && almostEqual(y, 0) && almostEqual(z, 0)) return "L";
  if (almostEqual(x, 0) && almostEqual(y, 1) && almostEqual(z, 0)) return "U";
  if (almostEqual(x, 0) && almostEqual(y, -1) && almostEqual(z, 0)) return "D";
  if (almostEqual(x, 0) && almostEqual(y, 0) && almostEqual(z, 1)) return "F";
  if (almostEqual(x, 0) && almostEqual(y, 0) && almostEqual(z, -1)) return "B";
  return null;
}

function createSolvedCubies(size: CubeSize): CubieState[] {
  const coords = gridCoords(size);
  const max = coords[coords.length - 1]!;
  const min = coords[0]!;
  const cubies: CubieState[] = [];

  for (const x of coords) {
    for (const y of coords) {
      for (const z of coords) {
        // Skip internal pieces with no stickers (pure core for odd sizes).
        const onSkin =
          almostEqual(x, min) ||
          almostEqual(x, max) ||
          almostEqual(y, min) ||
          almostEqual(y, max) ||
          almostEqual(z, min) ||
          almostEqual(z, max);
        if (!onSkin) continue;

        const stickers: Partial<Record<Face, ColorName>> = {};
        if (almostEqual(x, max)) stickers.R = FACE_COLOR.R;
        if (almostEqual(x, min)) stickers.L = FACE_COLOR.L;
        if (almostEqual(y, max)) stickers.U = FACE_COLOR.U;
        if (almostEqual(y, min)) stickers.D = FACE_COLOR.D;
        if (almostEqual(z, max)) stickers.F = FACE_COLOR.F;
        if (almostEqual(z, min)) stickers.B = FACE_COLOR.B;

        cubies.push({
          position: [x, y, z],
          home: [x, y, z],
          stickers,
        });
      }
    }
  }

  return cubies;
}

export class CubeState {
  readonly size: CubeSize;
  cubies: CubieState[];

  constructor(size: CubeSize = 3, cubies?: CubieState[]) {
    this.size = size;
    this.cubies = cubies ?? createSolvedCubies(size);
  }

  clone(): CubeState {
    return new CubeState(
      this.size,
      this.cubies.map((c) => ({
        position: [...c.position] as Vec3,
        home: [...c.home] as Vec3,
        stickers: { ...c.stickers },
      })),
    );
  }

  apply(move: Move): void {
    const { face, turns } = move;
    const { axis } = faceAxisIndex(face);
    const value = layerValue(this.size, move);

    for (const cubie of this.cubies) {
      if (!almostEqual(cubie.position[axis], value)) continue;

      cubie.position = roundVec(rotateVec(face, cubie.position, turns), this.size);

      const nextStickers: Partial<Record<Face, ColorName>> = {};
      for (const [faceKey, color] of Object.entries(cubie.stickers) as [
        Face,
        ColorName,
      ][]) {
        const rotated = rotateVec(face, faceAxis(faceKey), turns);
        const newFace = directionToFace(rotated);
        if (newFace) nextStickers[newFace] = color;
      }
      cubie.stickers = nextStickers;
    }
  }

  applySequence(moves: Move[]): void {
    for (const move of moves) this.apply(move);
  }

  isSolved(): boolean {
    return this.cubies.every((c) => {
      if (key(c.position) !== key(c.home)) return false;
      for (const face of Object.keys(c.stickers) as Face[]) {
        if (c.stickers[face] !== FACE_COLOR[face]) return false;
      }
      return true;
    });
  }

  cubieAt(pos: Vec3): CubieState | undefined {
    return this.cubies.find((c) => key(c.position) === key(pos));
  }
}
