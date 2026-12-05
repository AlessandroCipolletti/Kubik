import "./styles.css";
import * as THREE from "three";
import {
  createRandomCubeState,
  ensureSolverReady,
  solveCube,
} from "./cube/solver";
import {
  advanceIdleSpin,
  attachCubeDragControls,
} from "./visual/CubeControls";
import { createScene } from "./visual/createScene";
import { RubiksCubeMesh } from "./visual/RubiksCubeMesh";
import { isCoarsePointer, prefersReducedMotion } from "./visual/viewport";

const canvas = document.querySelector<HTMLCanvasElement>("#scene");
const statusEl = document.querySelector<HTMLParagraphElement>("#status");
const movesEl = document.querySelector<HTMLParagraphElement>("#moves");
const reshuffleBtn = document.querySelector<HTMLButtonElement>("#reshuffle");

if (!canvas || !statusEl || !movesEl || !reshuffleBtn) {
  throw new Error("Missing required DOM nodes.");
}

const { renderer, scene, camera, reframe } = createScene(canvas);

/** Outer pivot: user drag + idle spin. Cube face turns stay on the inner group. */
const pivot = new THREE.Group();
scene.add(pivot);

const cubeMesh = new RubiksCubeMesh([]);
cubeMesh.group.position.y = 0.15;
pivot.add(cubeMesh.group);

const controls = attachCubeDragControls(canvas, pivot, camera);
const touchUi = isCoarsePointer();
const idleSpin = prefersReducedMotion() ? 0 : touchUi ? 0.14 : 0.18;

let runId = 0;
let busy = false;
let solverReady = false;
const clock = { t: 0 };

function setStatus(text: string): void {
  statusEl!.textContent = text;
}

function setMoveCount(count: number | null): void {
  if (count === null) {
    movesEl!.hidden = true;
    movesEl!.textContent = "";
    return;
  }
  movesEl!.hidden = false;
  movesEl!.textContent = String(count);
}

function setReshuffleVisible(visible: boolean): void {
  reshuffleBtn!.hidden = !visible;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function frame(now: number): void {
  const dt = Math.min(0.05, (now - clock.t) / 1000 || 0);
  clock.t = now;

  controls.update(dt);

  if (!controls.isDragging() && !controls.isCoasting() && idleSpin > 0) {
    advanceIdleSpin(pivot, dt * idleSpin);
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

async function runDemo(): Promise<void> {
  if (busy) return;
  busy = true;
  const token = ++runId;
  setReshuffleVisible(false);

  try {
    if (!solverReady) {
      setStatus("Preparing solver…");
      await wait(50);
      if (token !== runId) return;
      ensureSolverReady();
      solverReady = true;
      reframe();
    }

    setStatus("Shuffling…");
    setMoveCount(null);
    await wait(200);
    if (token !== runId) return;

    const state = createRandomCubeState();
    cubeMesh.syncFromState(state.cubies);

    setStatus("Solving…");
    setMoveCount(null);
    await wait(80);
    if (token !== runId) return;

    const solution = solveCube(state);
    await wait(touchUi ? 500 : 700);
    if (token !== runId) return;

    let movesDone = 0;
    for (let i = 0; i < solution.length; i++) {
      if (token !== runId) return;

      const move = solution[i]!;
      state.apply(move);
      await cubeMesh.animateMove(move, state.cubies);
      movesDone += 1;
      setMoveCount(movesDone);
      await wait(touchUi ? 60 : 90);
    }

    if (token !== runId) return;

    if (!state.isSolved()) {
      setStatus("Something went wrong.");
      setMoveCount(null);
      return;
    }

    setStatus("Solved");
    setMoveCount(movesDone);
    setReshuffleVisible(true);
  } finally {
    if (token === runId) busy = false;
  }
}

reshuffleBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  void runDemo();
});

requestAnimationFrame(frame);
void runDemo();
