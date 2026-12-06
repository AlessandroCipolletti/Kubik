import "./styles.css";
import * as THREE from "three";
import { CubeState } from "./cube/CubeState";
import {
  createRandomStart,
  ensureSolverReady,
  solveCube,
} from "./cube/solver";
import type { CubeSize, Move } from "./cube/types";
import { CUBE_SIZES } from "./cube/types";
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
const sizeSwitch = document.querySelector<HTMLDivElement>("#size-switch");

if (!canvas || !statusEl || !movesEl || !reshuffleBtn || !sizeSwitch) {
  throw new Error("Missing required DOM nodes.");
}

const { renderer, scene, camera, reframe, setCubeScale } = createScene(canvas);

const pivot = new THREE.Group();
scene.add(pivot);

let cubeSize: CubeSize = 3;
const cubeMesh = new RubiksCubeMesh(cubeSize);
cubeMesh.group.position.y = 0.15;
pivot.add(cubeMesh.group);

const controls = attachCubeDragControls(canvas, pivot, camera);
const touchUi = isCoarsePointer();
const idleSpin = prefersReducedMotion() ? 0 : touchUi ? 0.14 : 0.18;

let runId = 0;
let busy = false;
let solverReady = false;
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

/** Pack long near-max scrambles into a short dense burst. */
function scrambleBurstMs(length: number): number {
  if (length <= 40) return 2000;
  if (length <= 140) return 2400;
  if (length <= 420) return 3200;
  return 4000;
}

/**
 * Slightly faster on very long near-max solves, but still readable turn-by-turn.
 */
function solutionTiming(length: number): { durationMs: number; pauseMs: number } {
  const pause = touchUi ? 50 : 80;
  if (length <= 30) return { durationMs: 400, pauseMs: pause };
  if (length <= 60) return { durationMs: 360, pauseMs: pause };
  if (length <= 140) return { durationMs: 320, pauseMs: 55 };
  if (length <= 420) return { durationMs: 260, pauseMs: 35 };
  return { durationMs: 220, pauseMs: 25 };
}

function buildSizeSwitch(): void {
  sizeSwitch!.replaceChildren();
  for (const size of CUBE_SIZES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "size-btn";
    btn.dataset.size = String(size);
    btn.textContent = `${size}×${size}`;
    sizeSwitch!.append(btn);
  }
  syncSizeButtons();
}

function syncSizeButtons(): void {
  for (const btn of sizeSwitch!.querySelectorAll<HTMLButtonElement>(".size-btn")) {
    const size = Number(btn.dataset.size) as CubeSize;
    const active = size === cubeSize;
    btn.classList.toggle("is-active", active);
    if (active) btn.setAttribute("aria-current", "true");
    else btn.removeAttribute("aria-current");
  }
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
  const burstMs = scrambleBurstMs(scramble.length);
  const floor = scramble.length > 200 ? 3 : scramble.length > 80 ? 8 : 14;
  const perMove = Math.max(floor, burstMs / Math.max(1, scramble.length));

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
  const { durationMs, pauseMs } = solutionTiming(solution.length);
  let movesDone = 0;
  for (const move of solution) {
    if (token !== runId) return null;
    state.apply(move);
    await cubeMesh.animateMove(move, state.cubies, { durationMs });
    movesDone += 1;
    setMoveCount(movesDone);
    if (pauseMs > 0) await wait(pauseMs);
  }
  return token === runId ? movesDone : null;
}

async function runDemo(): Promise<void> {
  if (busy) return;
  busy = true;
  const token = ++runId;
  setReshuffleVisible(false);

  try {
    if (cubeSize === 3 && !solverReady) {
      setStatus("Preparing solver…");
      await wait(50);
      if (token !== runId) return;
      ensureSolverReady();
      solverReady = true;
      reframe();
    }

    setStatus("Shuffling…");
    setMoveCount(null);

    const { scramble } = createRandomStart(cubeSize);
    const state = new CubeState(cubeSize);

    if (animateNextScramble) {
      cubeMesh.syncFromState(state.cubies);
      const ok = await playScrambleBurst(state, scramble, token);
      if (!ok) return;
      await wait(1000);
      if (token !== runId) return;
    } else {
      await wait(200);
      if (token !== runId) return;
      state.applySequence(scramble);
      cubeMesh.syncFromState(state.cubies);
      await wait(touchUi ? 400 : 600);
      if (token !== runId) return;
    }

    setStatus("Solving…");
    if (token !== runId) return;

    const solution = solveCube(state, scramble);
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

function switchSize(next: CubeSize): void {
  if (!CUBE_SIZES.includes(next)) return;
  if (next === cubeSize && !busy) return;

  // Cancel the current run first so a finishing turn can't rebuild old cubies.
  runId += 1;
  busy = false;
  animateNextScramble = false;

  cubeSize = next;
  syncSizeButtons();
  setCubeScale(cubeSize);
  cubeMesh.setSize(cubeSize);
  cubeMesh.syncFromState(new CubeState(cubeSize).cubies);
  setReshuffleVisible(false);
  setMoveCount(null);
  setStatus("Switching…");

  void runDemo();
}

reshuffleBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  void runDemo();
});

sizeSwitch.addEventListener("click", (event) => {
  const target = (event.target as HTMLElement).closest<HTMLButtonElement>(".size-btn");
  if (!target) return;
  event.stopPropagation();
  const size = Number(target.dataset.size) as CubeSize;
  switchSize(size);
});

buildSizeSwitch();
setCubeScale(cubeSize);
requestAnimationFrame(frame);
void runDemo();
