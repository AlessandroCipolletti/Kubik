# Kubik

A frontend-only demo: a 3D Rubik’s cube built with Three.js that loads already scrambled, then solves itself one legal face turn at a time.

## Stack

- TypeScript
- Vite
- Three.js

No backend. The production build is static files you can drop on any static host (Netlify, GitHub Pages, Cloudflare Pages, S3, …).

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

Deploy the `dist/` folder.

Preview locally:

```bash
npm run preview
```

## How it works

1. On first load, Kociemba’s two-phase solver tables are initialized (`cube.js`).
2. A **random legal** cube state is generated (random scramble depth and/or full legal randomization). Purely random sticker paint is skipped on purpose: only ~1/12 of those are solvable.
3. The solver reads that state and returns whatever solution is needed. Length changes run to run (often from under 10 moves up to ~22).
4. Each solution move is animated as a physical 90°/180° layer rotation.
