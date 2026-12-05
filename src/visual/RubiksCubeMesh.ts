import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { layerCoord, parseMove, rotateVec } from "../cube/moves";
import type { CubieState } from "../cube/CubeState";
import {
  COLOR_HEX,
  FACE_NORMAL,
  type ColorName,
  type Face,
  type Move,
  type Vec3,
} from "../cube/types";

const CUBIE_SIZE = 0.94;
const CUBIE_GAP = 1.0;
const STICKER_SIZE = 0.8;
const STICKER_LIFT = 0.472;
const CUBIE_RADIUS = 0.1;
const STICKER_RADIUS = 0.1;
const TURN_DURATION_MS = 400;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const plasticMat = new THREE.MeshStandardMaterial({
  color: COLOR_HEX.black,
  roughness: 0.55,
  metalness: 0.12,
});

const bodyGeo = new RoundedBoxGeometry(
  CUBIE_SIZE,
  CUBIE_SIZE,
  CUBIE_SIZE,
  4,
  CUBIE_RADIUS,
);

function createRoundedStickerGeometry(
  size: number,
  radius: number,
): THREE.BufferGeometry {
  const half = size / 2;
  const r = Math.min(radius, half - 0.01);
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);
  return new THREE.ShapeGeometry(shape, 10);
}

const stickerGeo = createRoundedStickerGeometry(STICKER_SIZE, STICKER_RADIUS);

function stickerOrientation(face: Face): {
  position: THREE.Vector3;
  rotation: THREE.Euler;
} {
  switch (face) {
    case "R":
      return {
        position: new THREE.Vector3(STICKER_LIFT, 0, 0),
        rotation: new THREE.Euler(0, Math.PI / 2, 0),
      };
    case "L":
      return {
        position: new THREE.Vector3(-STICKER_LIFT, 0, 0),
        rotation: new THREE.Euler(0, -Math.PI / 2, 0),
      };
    case "U":
      return {
        position: new THREE.Vector3(0, STICKER_LIFT, 0),
        rotation: new THREE.Euler(-Math.PI / 2, 0, 0),
      };
    case "D":
      return {
        position: new THREE.Vector3(0, -STICKER_LIFT, 0),
        rotation: new THREE.Euler(Math.PI / 2, 0, 0),
      };
    case "F":
      return {
        position: new THREE.Vector3(0, 0, STICKER_LIFT),
        rotation: new THREE.Euler(0, 0, 0),
      };
    case "B":
      return {
        position: new THREE.Vector3(0, 0, -STICKER_LIFT),
        rotation: new THREE.Euler(0, Math.PI, 0),
      };
  }
}

function createCubie(stickers: Partial<Record<Face, ColorName>>): THREE.Group {
  const cubie = new THREE.Group();
  const body = new THREE.Mesh(bodyGeo, plasticMat);
  body.castShadow = true;
  body.receiveShadow = true;
  cubie.add(body);

  for (const [face, color] of Object.entries(stickers) as [Face, ColorName][]) {
    const mat = new THREE.MeshStandardMaterial({
      color: COLOR_HEX[color],
      roughness: 0.35,
      metalness: 0.05,
    });
    const sticker = new THREE.Mesh(stickerGeo, mat);
    const { position, rotation } = stickerOrientation(face);
    sticker.position.copy(position);
    sticker.rotation.copy(rotation);
    sticker.castShadow = true;
    cubie.add(sticker);
  }

  return cubie;
}

export class RubiksCubeMesh {
  readonly group = new THREE.Group();
  private cubies: THREE.Object3D[] = [];
  private animating = false;

  constructor(cubies: CubieState[] = []) {
    if (cubies.length) this.rebuild(cubies);
  }

  rebuild(states: CubieState[]): void {
    for (const cubie of this.cubies) {
      this.group.remove(cubie);
      cubie.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mats = obj.material;
          if (Array.isArray(mats)) {
            mats.forEach((m) => {
              if (m !== plasticMat) m.dispose();
            });
          } else if (mats !== plasticMat) {
            mats.dispose();
          }
        }
      });
    }
    this.cubies = [];

    for (const state of states) {
      const cubie = createCubie(state.stickers);
      cubie.position.set(
        state.position[0] * CUBIE_GAP,
        state.position[1] * CUBIE_GAP,
        state.position[2] * CUBIE_GAP,
      );
      cubie.userData.grid = [...state.position] as Vec3;
      this.group.add(cubie);
      this.cubies.push(cubie);
    }
  }

  async animateMove(
    move: Move,
    afterCubies: CubieState[],
    options: { durationMs?: number; rebuild?: boolean } = {},
  ): Promise<void> {
    if (this.animating) return;
    this.animating = true;

    const durationMs = options.durationMs ?? TURN_DURATION_MS;
    const shouldRebuild = options.rebuild !== false;

    const { face, turns } = parseMove(move);
    const { axis, value } = layerCoord(face);
    const pivot = new THREE.Group();
    this.group.add(pivot);

    const layer = this.cubies.filter((cubie) => {
      const grid = cubie.userData.grid as Vec3;
      return grid[axis] === value;
    });

    for (const cubie of layer) {
      pivot.attach(cubie);
    }

    const angle = -turns * (Math.PI / 2);
    const normal = FACE_NORMAL[face];
    const axisVec = new THREE.Vector3(normal[0], normal[1], normal[2]);
    const start = performance.now();

    await new Promise<void>((resolve) => {
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / Math.max(1, durationMs));
        const e = durationMs < 40 ? t : easeInOutCubic(t);
        pivot.setRotationFromAxisAngle(axisVec, angle * e);
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });

    for (const cubie of layer) {
      this.group.attach(cubie);
      const grid = cubie.userData.grid as Vec3;
      cubie.userData.grid = rotateVec(face, grid, turns);

      if (!shouldRebuild) {
        // Snap transform for the next ultra-fast turn without a full rebuild.
        cubie.position.set(
          Math.round(cubie.position.x / CUBIE_GAP) * CUBIE_GAP,
          Math.round(cubie.position.y / CUBIE_GAP) * CUBIE_GAP,
          Math.round(cubie.position.z / CUBIE_GAP) * CUBIE_GAP,
        );
        cubie.quaternion.normalize();
      }
    }
    this.group.remove(pivot);

    if (shouldRebuild) {
      this.rebuild(afterCubies);
    }
    this.animating = false;
  }

  syncFromState(cubies: CubieState[]): void {
    this.rebuild(cubies);
  }
}
