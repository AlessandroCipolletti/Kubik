import "./styles.css";
import * as THREE from "three";
import { CubeState } from "./cube/CubeState";
import {
  createRandomStart,
  ensureSolverReady,
  solveCube,
} from "./cube/solver";
import type { Move } from "./cube/types";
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
const SCRAMBLE_BURST_MS = 2000;

let runId = 0;
let busy = false;
let solverReady = false;
/** After the first solve, reshuffles animate from solved → scrambled. */
let animateNextScramble = false;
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

async function playScrambleBurst(
  state: CubeState,
  scramble: Move[],
  token: number,
): Promise<boolean> {
  const perMove = Math.max(14, SCRAMBLE_BURST_MS / Math.max(1, scramble.length));

  for (const move of scramble) {
    if (token !== runId) return false;
    state.apply(move);
    await cubeMesh.animateMove(move, state.cubies, {
      durationMs: perMove,
      rebuild: false,
    });
  }

  cubeMesh.syncFromState(state.cubies);
  return token === runId;
}

async function playSolution(
  state: CubeState,
  solution: Move[],
  token: number,
): Promise<number | null> {
  let movesDone = 0;
  for (const move of solution) {
    if (token !== runId) return null;
    state.apply(move);
    await cubeMesh.animateMove(move, state.cubies);
    movesDone += 1;
    setMoveCount(movesDone);
    await wait(touchUi ? 60 : 90);
  }
  return token === runId ? movesDone : null;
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

    // Long scramble so the 2s burst is packed with turns (not 2–3 slow ones).
    const { scramble } = createRandomStart({ minLength: 24, maxLength: 30 });
    const state = new CubeState();

    if (animateNextScramble) {
      cubeMesh.syncFromState(state.cubies);
      const ok = await playScrambleBurst(state, scramble, token);
      if (!ok) return;
      // Beat after the burst: idle spin only, then start solving.
      await wait(1000);
      if (token !== runId) return;
    } else {
      await wait(200);
      if (token !== runId) return;
      state.applySequence(scramble);
      cubeMesh.syncFromState(state.cubies);
      await wait(touchUi ? 500 : 700);
      if (token !== runId) return;
    }

    setStatus("Solving…");
    if (token !== runId) return;

    const solution = solveCube(state);
    const movesDone = await playSolution(state, solution, token);
    if (movesDone === null) return;

    if (!state.isSolved()) {
      setStatus("Something went wrong.");
      setMoveCount(null);
      return;
    }

    setStatus("Solved");
    setMoveCount(movesDone);
    setReshuffleVisible(true);
    animateNextScramble = true;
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
