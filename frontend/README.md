# Frontend

The website and partner panel of My Dubai Broker: Next.js 16 (App Router), React 19, Tailwind CSS 4, in English and Arabic.
Architecture and setup: [docs/README.md](../docs/README.md). Where things are: [docs/CODEMAP.md](../docs/CODEMAP.md).

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the site on http://localhost:3000 |
| `pnpm build` / `pnpm start` | Builds and runs the production version |
| `pnpm lint` / `pnpm format` | Checks / fixes style and common mistakes (Biome) |
| `pnpm typecheck` | Checks the types |
| `pnpm test` | Tests the page tags, structured data and shared helpers |

Photos use a plain `<img>`: they are already shrunk in the browser before upload
(`src/lib/utils/imageOptimize.ts`), so Biome's `noImgElement` rule is off.
