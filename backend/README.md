# Backend

The API of My Dubai Broker: Express 5, Prisma 7 (PostgreSQL), better-auth, Cloudflare R2, Resend.
Architecture and setup: [docs/README.md](../docs/README.md). Where things are: [docs/CODEMAP.md](../docs/CODEMAP.md).

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the API on `PORT` and restarts on changes |
| `pnpm build` / `pnpm start:prod` | Builds and runs the production version |
| `pnpm lint` / `pnpm format` | Checks / fixes style and common mistakes (Biome) |
| `pnpm typecheck` | Checks the types of `src` and `tests` |
| `pnpm test` | Runs the tests on a throwaway in-memory database |

The tests never touch a real database, storage or email account: their settings are in `tests/test.env`.
`tests/support/app.ts` starts the real API with the tables of `prisma/migrations`.
