# Kubik

A frontend-only demo: a 3D Rubik’s cube that scrambles itself, then solves with real face turns — from **2×2** up to **8×8**.

Built with TypeScript, Vite, and Three.js. No backend; the production build is static files you can host anywhere.

![Kubik in the browser — 3×3 cube mid-solve](./docs/screenshot.png)

## Local

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

## Production build

```bash
npm run build
```

Deploy the `dist/` folder. Preview locally with `npm run preview`.

Cube logic smoke test:

```bash
npm run test:cube
```

## Features

- Sizes **2×2 … 8×8** (default **3×3**); switching size restarts the demo
- Dense scramble burst, short pause, then animated solve
- Live move counter while solving; reshuffle button when done
- Drag to orbit with inertia; idle spin when idle
- Rounded cubies with stickers

## How solving works

| Size | Scramble target | Solver |
|------|-----------------|--------|
| **2×2** | God’s number **11** (HTM) | Invert scramble |
| **3×3** | Mixed thoroughly; solution near God’s number **20** | Kociemba (`cube.js`) |
| **4×4** | Near OBTM upper bound **54** | Invert scramble |
| **5×5** | Near OBTM upper bound **130** | Invert scramble |
| **6×6** | Near SSTM upper bound **412** | Invert scramble |
| **7×7** | Near SSTM upper bound **490** | Invert scramble |
| **8×8** | Near SSTM upper bound **723** | Invert scramble |

Moves are single-layer turns (one face + depth). On **4×4+** that includes inner slices. Non-3×3 sizes undo the known scramble so the demo stays reliable in the browser; scramble length is therefore also the visible solve length.

Solve pacing stays readable on long runs (especially 6×6–8×8); reshuffles pack the scramble into a short dense burst.
