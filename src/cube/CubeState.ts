import { faceAxis, layerCoord, parseMove, rotateVec } from "./moves";
import {
  FACE_COLOR,
  type ColorName,
  type Face,
  type Move,
  type Vec3,
} from "./types";

export interface CubieState {
  /** Current grid position in {-1,0,1}^3 */
  position: Vec3;
  /** Home/solved position — identity of this piece */
  home: Vec3;
  /** Mapping from current world direction to sticker color */
  stickers: Partial<Record<Face, ColorName>>;
}

function key(v: Vec3): string {
  return `${v[0]},${v[1]},${v[2]}`;
}

function roundVec(v: Vec3): Vec3 {
  return [Math.round(v[0]), Math.round(v[1]), Math.round(v[2])];
}

function directionToFace(dir: Vec3): Face | null {
  const [x, y, z] = dir;
  if (x === 1 && y === 0 && z === 0) return "R";
  if (x === -1 && y === 0 && z === 0) return "L";
  if (x === 0 && y === 1 && z === 0) return "U";
  if (x === 0 && y === -1 && z === 0) return "D";
  if (x === 0 && y === 0 && z === 1) return "F";
  if (x === 0 && y === 0 && z === -1) return "B";
  return null;
}

function createSolvedCubies(): CubieState[] {
  const cubies: CubieState[] = [];

  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        if (x === 0 && y === 0 && z === 0) continue;

        const stickers: Partial<Record<Face, ColorName>> = {};
        if (x === 1) stickers.R = FACE_COLOR.R;
        if (x === -1) stickers.L = FACE_COLOR.L;
        if (y === 1) stickers.U = FACE_COLOR.U;
        if (y === -1) stickers.D = FACE_COLOR.D;
        if (z === 1) stickers.F = FACE_COLOR.F;
        if (z === -1) stickers.B = FACE_COLOR.B;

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
  cubies: CubieState[];

  constructor(cubies?: CubieState[]) {
    this.cubies = cubies ?? createSolvedCubies();
  }

  clone(): CubeState {
    return new CubeState(
      this.cubies.map((c) => ({
        position: [...c.position] as Vec3,
        home: [...c.home] as Vec3,
        stickers: { ...c.stickers },
      })),
    );
  }

  apply(move: Move): void {
    const { face, turns } = parseMove(move);
    const { axis, value } = layerCoord(face);

    for (const cubie of this.cubies) {
      if (cubie.position[axis] !== value) continue;

      cubie.position = roundVec(rotateVec(face, cubie.position, turns));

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
