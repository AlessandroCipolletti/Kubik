import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { CubieState } from "../cube/CubeState";
import {
  almostEqual,
  faceAxisIndex,
  layerValue,
  rotateVec,
  roundVec,
} from "../cube/moves";
import {
  COLOR_HEX,
  FACE_NORMAL,
  type ColorName,
  type CubeSize,
  type Face,
  type Move,
  type Vec3,
} from "../cube/types";

const TURN_DURATION_MS = 400;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const plasticMat = new THREE.MeshStandardMaterial({
  color: COLOR_HEX.black,
  roughness: 0.55,
  metalness: 0.12,
});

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
  return new THREE.ShapeGeometry(shape, 8);
}

function stickerOrientation(
  face: Face,
  lift: number,
): { position: THREE.Vector3; rotation: THREE.Euler } {
  switch (face) {
    case "R":
      return {
        position: new THREE.Vector3(lift, 0, 0),
        rotation: new THREE.Euler(0, Math.PI / 2, 0),
      };
    case "L":
      return {
        position: new THREE.Vector3(-lift, 0, 0),
        rotation: new THREE.Euler(0, -Math.PI / 2, 0),
      };
    case "U":
      return {
        position: new THREE.Vector3(0, lift, 0),
        rotation: new THREE.Euler(-Math.PI / 2, 0, 0),
      };
    case "D":
      return {
        position: new THREE.Vector3(0, -lift, 0),
        rotation: new THREE.Euler(Math.PI / 2, 0, 0),
      };
    case "F":
      return {
        position: new THREE.Vector3(0, 0, lift),
        rotation: new THREE.Euler(0, 0, 0),
      };
    case "B":
      return {
        position: new THREE.Vector3(0, 0, -lift),
        rotation: new THREE.Euler(0, Math.PI, 0),
      };
  }
}

interface CubieMetrics {
  gap: number;
  cubieSize: number;
  stickerSize: number;
  stickerLift: number;
  cubieRadius: number;
  stickerRadius: number;
}

function metricsForSize(size: CubeSize): CubieMetrics {
  const gap = 3 / size;
  const cubieSize = gap * 0.92;
  return {
    gap,
    cubieSize,
    stickerSize: cubieSize * 0.85,
    stickerLift: cubieSize * 0.502,
    cubieRadius: Math.min(0.08, cubieSize * 0.12),
    stickerRadius: Math.min(0.08, cubieSize * 0.12),
  };
}

export class RubiksCubeMesh {
  readonly group = new THREE.Group();
  private cubies: THREE.Object3D[] = [];
  private animating = false;
  /** Bumped to invalidate in-flight turn animations after a size switch. */
  private animGeneration = 0;
  private size: CubeSize = 3;
  private metrics = metricsForSize(3);
  private bodyGeo: THREE.BufferGeometry | null = null;
  private stickerGeo: THREE.BufferGeometry | null = null;

  constructor(size: CubeSize = 3, cubies: CubieState[] = []) {
    this.setSize(size);
    if (cubies.length) this.rebuild(cubies);
  }

  setSize(size: CubeSize): void {
    this.cancelAnimation();
    this.clearMeshes();
    this.size = size;
    this.metrics = metricsForSize(size);
    this.bodyGeo?.dispose();
    this.stickerGeo?.dispose();
    const { cubieSize, cubieRadius, stickerSize, stickerRadius } = this.metrics;
    // Fewer bevel segments on big cubes keeps 6×6–8×8 interactive.
    const segments = size >= 7 ? 1 : size >= 5 ? 2 : 3;
    this.bodyGeo = new RoundedBoxGeometry(
      cubieSize,
      cubieSize,
      cubieSize,
      segments,
      cubieRadius,
    );
    this.stickerGeo = createRoundedStickerGeometry(stickerSize, stickerRadius);
  }

  /** Stop any turn animation and ignore its completion callback. */
  cancelAnimation(): void {
    this.animGeneration += 1;
    this.animating = false;
  }

  /**
   * Remove every child under the cube group — including turn pivots that may
   * still hold cubies after an interrupted animation.
   */
  private clearMeshes(): void {
    while (this.group.children.length > 0) {
      const child = this.group.children[0]!;
      this.group.remove(child);
      child.traverse((obj) => {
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
  }

  private createCubie(stickers: Partial<Record<Face, ColorName>>): THREE.Group {
    const cubie = new THREE.Group();
    const body = new THREE.Mesh(this.bodyGeo!, plasticMat);
    const useShadows = this.size <= 5;
    body.castShadow = useShadows;
    body.receiveShadow = useShadows;
    cubie.add(body);

    for (const [face, color] of Object.entries(stickers) as [Face, ColorName][]) {
      const mat = new THREE.MeshStandardMaterial({
        color: COLOR_HEX[color],
        roughness: 0.35,
        metalness: 0.05,
      });
      const sticker = new THREE.Mesh(this.stickerGeo!, mat);
      const { position, rotation } = stickerOrientation(
        face,
        this.metrics.stickerLift,
      );
      sticker.position.copy(position);
      sticker.rotation.copy(rotation);
      sticker.castShadow = useShadows;
      cubie.add(sticker);
    }

    return cubie;
  }

  rebuild(states: CubieState[]): void {
    this.clearMeshes();

    const { gap } = this.metrics;
    for (const state of states) {
      const cubie = this.createCubie(state.stickers);
      cubie.position.set(
        state.position[0] * gap,
        state.position[1] * gap,
        state.position[2] * gap,
      );
      cubie.rotation.set(0, 0, 0);
      cubie.quaternion.identity();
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
    const generation = this.animGeneration;

    const durationMs = options.durationMs ?? TURN_DURATION_MS;
    const shouldRebuild = options.rebuild !== false;
    const { gap } = this.metrics;
    const sizeAtStart = this.size;
    const { face, turns } = move;
    const { axis } = faceAxisIndex(face);
    const value = layerValue(this.size, move);
    const pivot = new THREE.Group();
    this.group.add(pivot);

    const layer = this.cubies.filter((cubie) => {
      const grid = cubie.userData.grid as Vec3;
      return almostEqual(grid[axis], value);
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
        if (generation !== this.animGeneration) {
          resolve();
          return;
        }
        const t = Math.min(1, (now - start) / Math.max(1, durationMs));
        const e = durationMs < 40 ? t : easeInOutCubic(t);
        pivot.setRotationFromAxisAngle(axisVec, angle * e);
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });

    // Size switch / cancel happened while we were turning.
    if (generation !== this.animGeneration || sizeAtStart !== this.size) {
      if (pivot.parent) pivot.parent.remove(pivot);
      return;
    }

    for (const cubie of layer) {
      this.group.attach(cubie);
      const grid = cubie.userData.grid as Vec3;
      cubie.userData.grid = roundVec(rotateVec(face, grid, turns), this.size);

      if (!shouldRebuild) {
        const g = cubie.userData.grid as Vec3;
        cubie.position.set(g[0] * gap, g[1] * gap, g[2] * gap);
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
