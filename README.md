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

1. Pick **2×2 / 3×3 / 4×4 / 5×5** under the title (3×3 is default). Switching size restarts the demo.
2. On first 3×3 load, Kociemba tables are initialized (`cube.js`).
3. A **random legal** scramble is generated (including inner slices on 4×4 / 5×5).
4. **3×3** is solved with Kociemba. **Other sizes** are solved by inverting the scramble (reliable for big cubes in a frontend-only demo).
5. Face turns are animated in Three.js; reshuffle plays a dense 2s burst, then a short pause, then the solve.
