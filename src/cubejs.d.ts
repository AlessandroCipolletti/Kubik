declare module "cubejs" {
  export default class Cube {
    constructor(state?: Cube | object);
    move(algorithm: string): this;
    randomize(): this;
    asString(): string;
    solve(maxDepth?: number): string;
    static initSolver(): void;
    static fromString(facelets: string): Cube;
    static random(): Cube;
  }
}
