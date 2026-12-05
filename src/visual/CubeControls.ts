import * as THREE from "three";
import { prefersReducedMotion } from "./viewport";

export interface CubeControlsHandle {
  /** True while the pointer is held down and dragging the view. */
  isDragging(): boolean;
  /** True while a flicked swipe is still coasting with inertia. */
  isCoasting(): boolean;
  /** Advance inertia; call once per animation frame. */
  update(dt: number): void;
  dispose(): void;
}

const _from = new THREE.Vector3();
const _to = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _deltaQ = new THREE.Quaternion();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _instant = new THREE.Vector3();

const COAST_FRICTION = 3.2; // higher = stops sooner
const COAST_MIN_START = 0.55; // rad/s needed to begin coasting
const COAST_STOP = 0.08; // rad/s — hand off back to idle spin
const VELOCITY_SMOOTH = 0.45; // EMA blend for pointer velocity
const MAX_ANGULAR_SPEED = 18; // rad/s cap so wild flicks stay controllable

/**
 * Map a pointer position onto a virtual unit sphere in front of the camera.
 * This is Shoemake's arcball: the grabbed point follows the cursor.
 */
function projectOnBall(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  out: THREE.Vector3,
): void {
  let x = ((clientX - rect.left) / rect.width) * 2 - 1;
  let y = -(((clientY - rect.top) / rect.height) * 2 - 1);

  const ballRadius = 0.72;
  x /= ballRadius;
  y /= ballRadius;

  const d = x * x + y * y;
  if (d > 1) {
    const len = Math.sqrt(d);
    out.set(x / len, y / len, 0);
  } else {
    out.set(x, y, Math.sqrt(1 - d));
  }
}

/**
 * Direct-manipulation drag with swipe inertia.
 * After a flick, the cube coasts, eases to a stop, then idle spin can resume.
 */
export function attachCubeDragControls(
  canvas: HTMLCanvasElement,
  target: THREE.Object3D,
  camera: THREE.Camera,
): CubeControlsHandle {
  const inertiaEnabled = !prefersReducedMotion();

  let dragging = false;
  let coasting = false;
  let pointerId: number | null = null;
  let lastSampleTime = 0;

  const lastBall = new THREE.Vector3();
  const angularVelocity = new THREE.Vector3(); // world-space rad/s

  const applyWorldRotation = (axis: THREE.Vector3, angle: number) => {
    if (angle === 0 || axis.lengthSq() < 1e-12) return;
    _deltaQ.setFromAxisAngle(axis, angle);
    target.quaternion.premultiply(_deltaQ);
  };

  const stopCoast = () => {
    coasting = false;
    angularVelocity.set(0, 0, 0);
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (dragging) return;

    event.preventDefault();
    dragging = true;
    coasting = false;
    angularVelocity.set(0, 0, 0);
    pointerId = event.pointerId;
    lastSampleTime = performance.now();
    projectOnBall(
      event.clientX,
      event.clientY,
      canvas.getBoundingClientRect(),
      lastBall,
    );
    canvas.classList.add("is-dragging");
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // ignore capture failures
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!dragging || event.pointerId !== pointerId) return;
    event.preventDefault();

    const now = performance.now();
    const dt = Math.min(0.064, Math.max(0, (now - lastSampleTime) / 1000));
    lastSampleTime = now;

    projectOnBall(
      event.clientX,
      event.clientY,
      canvas.getBoundingClientRect(),
      _to,
    );
    _from.copy(lastBall);

    const dot = THREE.MathUtils.clamp(_from.dot(_to), -1, 1);
    _axis.crossVectors(_from, _to);
    const sinAngle = _axis.length();
    if (sinAngle < 1e-8 && Math.abs(dot) > 0.999999) {
      // Stationary sample — bleed velocity so a slow stop doesn't flick.
      angularVelocity.multiplyScalar(0.7);
      lastBall.copy(_to);
      return;
    }

    const angle = Math.atan2(sinAngle, dot);
    _axis.normalize().transformDirection(camera.matrixWorld);
    applyWorldRotation(_axis, angle);

    if (inertiaEnabled && dt > 1e-4) {
      _instant.copy(_axis).multiplyScalar(angle / dt);
      angularVelocity.lerp(_instant, VELOCITY_SMOOTH);
      if (angularVelocity.length() > MAX_ANGULAR_SPEED) {
        angularVelocity.setLength(MAX_ANGULAR_SPEED);
      }
    }

    lastBall.copy(_to);
  };

  const endDrag = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    canvas.classList.remove("is-dragging");
    if (canvas.hasPointerCapture(event.pointerId)) {
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch {
        // no-op
      }
    }

    if (inertiaEnabled && angularVelocity.length() >= COAST_MIN_START) {
      coasting = true;
    } else {
      stopCoast();
    }
  };

  const opts: AddEventListenerOptions = { passive: false };
  canvas.addEventListener("pointerdown", onPointerDown, opts);
  canvas.addEventListener("pointermove", onPointerMove, opts);
  canvas.addEventListener("pointerup", endDrag, opts);
  canvas.addEventListener("pointercancel", endDrag, opts);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("lostpointercapture", () => {
    dragging = false;
    pointerId = null;
    canvas.classList.remove("is-dragging");
    if (inertiaEnabled && angularVelocity.length() >= COAST_MIN_START) {
      coasting = true;
    } else {
      stopCoast();
    }
  });

  return {
    isDragging: () => dragging,
    isCoasting: () => coasting,
    update: (dt: number) => {
      if (!coasting || dragging || dt <= 0) return;

      const speed = angularVelocity.length();
      if (speed < COAST_STOP) {
        stopCoast();
        return;
      }

      _axis.copy(angularVelocity).multiplyScalar(1 / speed);
      applyWorldRotation(_axis, speed * dt);

      // Exponential friction — eases out like a flicked object on glass.
      angularVelocity.multiplyScalar(Math.exp(-COAST_FRICTION * dt));
    },
    dispose: () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", endDrag);
      canvas.removeEventListener("pointercancel", endDrag);
    },
  };
}

/** Continue the gentle auto-spin around world up after the cube comes to rest. */
export function advanceIdleSpin(
  target: THREE.Object3D,
  deltaYaw: number,
): void {
  _deltaQ.setFromAxisAngle(_worldUp, deltaYaw);
  target.quaternion.premultiply(_deltaQ);
}
