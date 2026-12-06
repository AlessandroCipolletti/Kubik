import { CubeState } from "./CubeState";
import { fromFaceletString, toFaceletString } from "./facelets";
import { generateScramble } from "./scramble";
import { createRandomStart, ensureSolverReady, solveCube } from "./solver";
import { CUBE_SIZES, type CubeSize } from "./types";

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
}

ensureSolverReady();

for (const size of CUBE_SIZES) {
  const solved = new CubeState(size);
  assert(solved.isSolved(), `${size} fresh cube solved`);

  for (let i = 0; i < 3; i++) {
    const { state, scramble } = createRandomStart(size, {
      minLength: size === 2 ? 8 : 12,
      maxLength: size === 2 ? 14 : 20,
    });
    assert(!state.isSolved(), `${size} scramble ${i} unsolved`);
    const solution = solveCube(state, scramble);
    state.applySequence(solution);
    assert(state.isSolved(), `${size} solve ${i}`);
  }
}

{
  const solved = new CubeState(3);
  const facelets = toFaceletString(solved);
  assert(facelets.length === 54, "54 facelets");
  const rebuilt = new CubeState(3, fromFaceletString(facelets));
  assert(rebuilt.isSolved(), "3x3 facelet round-trip");
}

{
  const cube = new CubeState(3);
  cube.apply({ face: "R", depth: 0, turns: 1 });
  assert(!cube.isSolved(), "R unsolves");
  cube.apply({ face: "R", depth: 0, turns: 3 });
  assert(cube.isSolved(), "R R' solves");
}

{
  const cube = new CubeState(4);
  const scramble = generateScramble(4, 16);
  cube.applySequence(scramble);
  const solution = solveCube(cube, scramble);
  cube.applySequence(solution);
  assert(cube.isSolved(), "4x4 inverse solve");
}

{
  const cube = new CubeState(8);
  cube.apply({ face: "U", depth: 2, turns: 1 });
  assert(!cube.isSolved(), "8x8 deep slice unsolves");
  cube.apply({ face: "U", depth: 2, turns: 3 });
  assert(cube.isSolved(), "8x8 deep slice restores");
}

{
  for (const size of [6, 7, 8] as CubeSize[]) {
    const maxDepth = Math.floor((size - 1) / 2);
    const cube = new CubeState(size);
    cube.apply({ face: "R", depth: maxDepth, turns: 2 });
    assert(!cube.isSolved(), `${size}x${size} mid-layer unsolves`);
    cube.apply({ face: "R", depth: maxDepth, turns: 2 });
    assert(cube.isSolved(), `${size}x${size} mid-layer restores`);
  }
}

console.log("verify: ok");
