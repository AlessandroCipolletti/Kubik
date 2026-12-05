import { CubeState } from "./CubeState";
import { fromFaceletString, toFaceletString } from "./facelets";
import { generateRandomScramble, generateScramble } from "./scramble";
import { createRandomCubeState, ensureSolverReady, solveCube } from "./solver";

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
}

const solved = new CubeState();
assert(solved.isSolved(), "fresh cube should be solved");

{
  const facelets = toFaceletString(solved);
  assert(facelets.length === 54, "54 facelets");
  assert(
    facelets ===
      "U".repeat(9) +
        "R".repeat(9) +
        "F".repeat(9) +
        "D".repeat(9) +
        "L".repeat(9) +
        "B".repeat(9),
    "solved facelets",
  );
  const rebuilt = new CubeState(fromFaceletString(facelets));
  assert(rebuilt.isSolved(), "round-trip solved");
}

ensureSolverReady();

const scrambleLengths = new Set<number>();
const solutionLengths = new Set<number>();

for (let i = 0; i < 12; i++) {
  const scramble = generateRandomScramble(2, 30);
  scrambleLengths.add(scramble.length);
  const cube = new CubeState();
  cube.applySequence(scramble);
  assert(!cube.isSolved(), `scramble ${i} should unsolve`);

  const facelets = toFaceletString(cube);
  const roundTrip = new CubeState(fromFaceletString(facelets));
  assert(toFaceletString(roundTrip) === facelets, `facelet round-trip ${i}`);

  const solution = solveCube(cube);
  solutionLengths.add(solution.length);
  cube.applySequence(solution);
  assert(cube.isSolved(), `solve scramble ${i}`);
}

for (let i = 0; i < 24; i++) {
  const cube = createRandomCubeState();
  assert(!cube.isSolved(), `random state ${i} should be unsolved`);
  const solution = solveCube(cube);
  solutionLengths.add(solution.length);
  cube.applySequence(solution);
  assert(cube.isSolved(), `solve random ${i}`);
}

assert(scrambleLengths.size > 1, "scramble lengths should vary");
assert(
  solutionLengths.size > 1,
  `solution lengths should vary, got ${[...solutionLengths].join(",")}`,
);

const r = new CubeState();
r.apply("R");
assert(!r.isSolved(), "R should unsolve");
r.apply("R'");
assert(r.isSolved(), "R R' should solve");

const fixed = new CubeState();
fixed.applySequence(generateScramble(20));
const sol = solveCube(fixed);
fixed.applySequence(sol);
assert(fixed.isSolved(), "fixed-length scramble still solvable");

console.log(
  "verify: ok",
  `solutions=[${[...solutionLengths].sort((a, b) => a - b).join(",")}]`,
);
