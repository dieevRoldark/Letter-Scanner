# AGENTS.md

## Stack at a glance

- **Frontend (repo root):** pure static vanilla-JS SPA. No bundler, no `node_modules`, no test runner, no linter, no formatter, no typecheck. Nothing to install.
- **Backend (`Backend/`):** native Node.js HTTP server — `src/server.js` boots a plain `http.createServer` (no Express/Koa/Fastify). MySQL via `mysql2/promise`. ES modules, Node `>=20`. Layered: `controllers/` → `services/` → `repositories/`. Tests with **vitest**. Package manager is **pnpm** (`pnpm-lock.yaml`; `pnpm-workspace.yaml` whitelists `esbuild` for build scripts).
- The frontend and backend are **wired together** — `frontend/src/features/api.js` exposes `apiGet`/`apiPost` helpers that hit `http://localhost:3000/api/v1/...`. `inventario.js`, `inicio.js` and `progreso.js` all consume the backend via this module.
- No root `.gitignore` — only `Backend/.gitignore` (covers its own `node_modules/`, `.env`, etc.). No CI workflows, no `opencode.json` in this repo.
- UI copy and code comments are **Spanish**; keep new ones in Spanish.

## Run the frontend

The SPA uses `fetch()` and `<script type="module">`, both of which break under `file://`. Serve the repo over HTTP from the **repo root** (not from `frontend/`):

```sh
python -m http.server 8000   # from the repo root
# then open http://localhost:8000/
```

`index.html` references `./frontend/public/style.css` and `./frontend/src/script.js` with paths relative to itself; serving from inside `frontend/` would 404 the entry. The `README.md` "Ejecución local" section is stale — it points at `frontend/src/index.html`, which does not exist. The real entry is the root `index.html`.

Routes are hash-based: `#/inicio` (default), `#/inventario`, `#/progreso`. Direct deep-links work via the URL hash.

## Run the backend

Requires Node `>=20` and a reachable MySQL. Inside `Backend/`:

```sh
pnpm install
cp .env.example .env          # edit DB credentials; .env is gitignored
mysql -u root -p -e "CREATE DATABASE agge_counter CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
pnpm migrate                  # applies db/schema.sql (idempotent)
pnpm seed                     # applies db/seed.sql (INSERT IGNORE — safe to re-run)
pnpm dev                      # node --watch src/server.js → http://127.0.0.1:3000
```

`Backend/.env` is loaded by `dotenv` in `src/config/env.js`. The env loader is strict: missing or out-of-range variables **throw on boot**. `CORS_ORIGINS` defaults to `http://localhost:8000`, which matches the SPA dev server — keep them in sync.

Available scripts: `pnpm start`, `pnpm dev`, `pnpm migrate`, `pnpm seed`, `pnpm test`, `pnpm test:watch`.

`start`/`dev` log a non-fatal warning if the MySQL ping fails on boot; the server still comes up and `/api/v1/health` will return 503. Don't treat that warning as fatal.

## Backend layout

- `src/server.js` — entrypoint. Wires global middlewares (`requestLogger`, `securityHeaders`, `cors`, `httpsRedirect`, `rateLimitRead`), handles `clientError`, SIGTERM/SIGINT shutdown.
- `src/app.js` — `createApp({ globalMiddlewares })` factory. Used by `server.js` and by integration tests.
- `src/config/env.js` — strict env loader. **Any new env var goes here** with a typed reader (`requiredString`, `intInRange`, `boolStrict`, `enumValue`, `csvList`). Don't read `process.env` directly elsewhere.
- `src/config/db.js` — lazy `mysql2` pool singleton (`getPool()`/`closePool()`).
- `src/router/router.js` — custom `Router` class. Supports `:param` segments, returns `not_found` / `method_not_allowed` / `match`. Used by `app.js`; **do not** swap in Express.
- `src/routes/index.js` — the only place routes are registered. Currently mounts `/api/v1/{health,galpones,tamanos,registros,registros/:id}`.
- `src/middlewares/` — `bodyParser`, `cors`, `errorHandler`, `httpsRedirect`, `rateLimit` (read+write), `requestLogger`, `sanitize`, `securityHeaders`.
- `src/validators/` — throw `AppError({ code: 'VALIDATION_ERROR', details: [...] })` on bad input. Controllers call validators before services.
- `db/schema.sql`, `db/seed.sql` — idempotent SQL run by `pnpm migrate` / `pnpm seed`.
- `scripts/migrate.js`, `scripts/seed.js` — thin wrappers around `runWithErrorHandling` in `scripts/_lib.js`.

## Backend conventions

- ES modules everywhere (`"type": "module"`). Use `import`/`export`, `node:` protocol for built-ins.
- Errors: throw `AppError` from `utils/AppError.js`; the `errorHandler` middleware maps it to JSON. Don't `res.status(400).json(...)` from controllers.
- Logging: use `logger` from `utils/logger.js` (JSON lines to stdout/stderr). No `console.log` in server code.
- Write routes mount middlewares in this order: `rateLimitWrite` → `bodyParser` → `sanitize` → controller. Add new write routes in the same order.
- CORS allows only origins listed in `env.CORS_ORIGINS`; `OPTIONS` preflights short-circuit before rate limiting.
- Repositories use `?` placeholders, never string interpolation. The pool returns `DATE` columns as strings (configured via `dateStrings: ['DATE']`).

## Backend tests

`pnpm test` runs `vitest run` (one-shot); `pnpm test:watch` for TDD. `vitest.config.js`:

- `setupFiles: ['./tests/setup.js']` — forces `NODE_ENV=test` plus dev-grade env vars. **If you add a new env var, you must update `setup.js` too, or tests fail-fast at import time.**
- `environment: 'node'`, `testTimeout: 10000`.
- `include: ['tests/**/*.test.js']`.

`tests/http.test.js` boots a real HTTP server on an ephemeral port and exercises routing, security headers, CORS, rate limits, and body parsing. `tests/validators.test.js` is pure unit. When adding an endpoint, add at least one routing test and one validator test.

## Frontend layout

- `index.html` — app entry. Hosts `<main id="app">` that views get injected into.
- `frontend/src/script.js` — the router. Owns two maps that must stay in sync:
  - `routes` — hash → relative path to a view HTML.
  - `featureModules` — hash → dynamic `import()` of a feature module.
  - Default route is `/inicio`. `loadView()` caches view HTML in-memory; `initFeature()` runs after each view swap.
- `frontend/src/views/*.html` — view fragments (snippets, not full pages) injected into `<main id="app">`.
- `frontend/src/features/*.js` — feature controllers. Each must `export function init()`; the router calls it after the view is in the DOM.
- `frontend/src/state/toggleState.js` — `localStorage` helpers. Keys: `galpon-toggle-state` (JSON map of galpón name → expanded bool) and `galpon-first-visit` (any value; absence means "first visit, all collapsed").
- `frontend/public/style.css` — single global stylesheet. BEM-ish naming. 4-space indent.

## Adding a new frontend route

Four files, in order:

1. `frontend/src/views/<name>.html` — the view fragment.
2. `frontend/src/features/<name>.js` — must `export function init() { ... }` that wires the view now that it is in the DOM.
3. `frontend/src/script.js` — add the hash to **both** `routes` (path to the HTML) and `featureModules` (dynamic `import()` of the feature).
4. `index.html` — add a `<li><a data-link data-route="/<name>">…</a></li>` to the navbar.

Gotchas the router hides from you:
- A missing `featureModules` entry means the view renders but its JS never runs — no error.
- Forgetting `export function init` (or a syntax error inside the module) is caught and only emits `console.warn("Feature init failed for /<name>:", err)`. The view still renders. Check the console.
- `loadView` caches HTML in a module-level `cache` object. To see view changes after editing, hard-reload.

## Frontend conventions

- Stay vanilla. Do not introduce React/Vue/a bundler without confirming with the user.
- ES module imports use relative paths (e.g. `../state/toggleState.js`).
- `frontend/src/features/inventario.js` consumes the backend via `./api.js` — it calls `listRegistros`, `listGalpones` and `listTamanos`. When the backend is down, it falls back to hardcoded defaults for galpones and tamanos.
- `frontend/src/features/progreso.js` renders aggregate stats (total producido/rotos/neto + per-galpon breakdown) from `GET /api/v1/registros`.
- CSS: 4-space indent. JS: 2-space indent. Match the file you are editing.

## If you are asked to test, lint, or build

- **Frontend:** no `npm test`, no linter, no build step. Do not fabricate commands.
- **Backend:** use the `pnpm` scripts above. There is no separate lint or typecheck step.
