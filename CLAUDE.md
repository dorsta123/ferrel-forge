# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Start here

Before starting work, read `docs/PRODUCT.md` (what we are building, the agreed stages, open product questions), `docs/ROADMAP.md` (current phase and next step) and the current phase file in `docs/phases/`. `docs/decisions/` explains *why* things are built as they are; `docs/security.md` tracks findings, including open ones. After finishing a step: tick it in the phase file, update `ROADMAP.md`, and add a numbered decision record for any new non-obvious choice. Workflow (**follow `docs/WORKFLOW.md`**): write a plan in `docs/plans/` from `TEMPLATE.md`, with acceptance criteria, and get the user's approval before writing code. Then a branch per piece of work, a commit per working step, a small PR using the template, CI green, and an independent review (`/code-review`, plus `/security-review` for auth, money, uploads or public pages). The user merges on GitHub; `main` only changes through PRs. Build new code as small single-purpose modules in separate files. `docs/ARCHITECTURE.md` is the one-page system diagram and `docs/CODEMAP.md` maps every folder, page and journey to its files (with a debugging guide); keep both current when files move or features are added. The GitHub CLI is at `C:\Program Files\GitHub CLI\gh.exe` (may not be on PATH in old shells).

## Project

ferrel-forge is a **non-commercial** music licensing marketplace for advertisers: artists list tracks; advertisers license them for paid ads on Instagram/TikTok/Google and pay **postpaid, monthly** for metered **exposure-seconds** (views × seconds watched) at a rate from a pricing model (city income, demand, culture, capped AI trend score), **locked per license**. We only read ad stats, never stop ads. Each paid invoice is settled automatically to all of a track's contributors by their accepted percentage split (docs/decisions/019). Ad platforms and market data are **simulated** behind real adapter interfaces. It must stay $0 to run — only free/open-source tools, Stripe in **test mode only**, no paid services. The product was redefined after phase 3 (docs/decisions/016–019); the phase 3 realignment removed copies/supply and hides the artist's placeholder rate publicly until pricing is decided (docs/decisions/021).

Built in phases: 1 scaffold (done) → 2 auth (done: Better Auth — Auth.js now recommends it for new projects — email+password; a user is a creator iff they have a `creator_profiles` row) → 3 listings (done: tracks table, private master uploads, create/edit/publish releases, creator dashboard list, public Explore/creator/release pages) → 4 audio (done: worker measures uploads, 15 s watermarked previews, live status, player, listen links, daily storage clean-up) → 5 licensing (done; parts 1–2 done: every signed-in account can license a track at a locked rate, after saving a card — Stripe test mode when `STRIPE_SECRET_KEY` + `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` are set, a labelled simulated card when not, live keys refused (decision 035) — and download the master via a 5-minute signed link; part 3 done: contributor splits — versions, hashed invite links, everyone accepts before licensing, each license locks its split version (decision 036); part 4 done: no unpublish or audio swap while a license hasn't ended (archive allowed), license dates by the database clock, extensions at the locked rate and split (decision 037); phase 5 done) → 6 ad-platform simulator + daily exposure metering (part 1 done: adapter + simulators, campaigns on a license; next: hourly metering) → 7 monthly billing + ledger → 8 pricing model (v1 formula, v2 ML on simulated data) → 9 extras.

## Commands

Run from the repo root (pnpm + Turborepo):

```sh
pnpm install
pnpm db:up            # docker compose: Postgres :5432, Redis :6379, RustFS (S3-compatible) :9000 (console :9001) — all bound to 127.0.0.1, images pinned
pnpm db:migrate       # apply Drizzle migrations
pnpm audio:fetch      # download the pinned FFmpeg into .cache/ffmpeg (SHA-256 verified; skips if present) — needed for audio tests and the worker
pnpm storage:setup    # create RustFS buckets (masters private, previews public-read) + upload CORS; idempotent
pnpm dev              # web on :3000 + worker, in parallel
pnpm test             # unit tests (vitest), no services needed; the audio tests fetch the pinned FFmpeg first if missing (needs internet once)
pnpm test:integration # web: services/queries with forged input, DB constraints, storage security; worker: measuring real songs (needs pnpm db:up + FFmpeg)
pnpm e2e              # Playwright browser journeys with the installed Chrome (needs pnpm db:up; starts dev server if not running)
pnpm typecheck        # runs `next typegen` first for the web app
pnpm lint
pnpm build
```

- Single package: `pnpm --filter @ferrel/pricing test`, `pnpm --filter @ferrel/web dev`
- Single test: `pnpm --filter @ferrel/pricing exec vitest run -t "base rate"`; one e2e file: `pnpm --filter @ferrel/e2e exec playwright test specs/catalog.spec.ts`; failure report: `pnpm --filter @ferrel/e2e run report`
- Tests (docs/decisions/020): unit tests sit next to the code (`*.test.ts`); integration tests in `apps/web/tests/integration/` (helpers in `support.ts`); e2e in `e2e/specs/` using `open()` from `e2e/helpers/fixtures.ts` (fresh session per call, theme/viewport options, fails on console errors unless `allow`ed). Test accounts must use `e2e.*@example.com` (helpers do this); the e2e run purges them before and after. Restart the dev server after `pnpm install` before running e2e: a stale server once produced false Next.js validation errors.
- Schema change: edit the domain file in `packages/db/src/schema/` (`auth.ts`, `creators.ts`, `tracks.ts`, one table group per file, re-exported by `schema/index.ts`), then `pnpm db:generate` (writes SQL to `packages/db/drizzle/`) and `pnpm db:migrate`. Commit the generated migration.
- `pnpm db:studio` opens Drizzle Studio to browse the database.

All env vars live in the **root** `.env` (copy from `.env.example`). The web app loads it in `next.config.ts`, the worker via `tsx --env-file`, drizzle-kit in `drizzle.config.ts`.

## Architecture

```
apps/web         Next.js 16 (App Router, Tailwind v4) — pages + API routes
apps/worker      BullMQ worker (Node, run with tsx) — slow/scheduled jobs off Redis queues
packages/db      Drizzle schema (src/schema/, one domain per file), shared domain constants (src/constants/: genres, keys, limits for DB checks, validation and UI), db client
packages/pricing Pure pricing engine
packages/ad-platforms Ad-platform adapter interface + deterministic simulated Instagram/TikTok/Google (decision 038); a real connector implements the same interface
packages/audio   FFmpeg tooling: pinned + verified binary, runFfmpeg (safe runner), analyzeAudio (length + waveform) — docs/decisions/022–024
packages/queues  BullMQ queue names, job tickets (audio: track + exact file), Redis connections, the stuck-audio sweep — shared by web and worker (docs/decisions/026)
packages/storage S3 client for RustFS (config, client, buckets, policies, setup); used by web uploads and the worker
```

- Internal packages are consumed as **TypeScript source** (`"exports": "./src/index.ts"`, no build step). The web app lists them in `transpilePackages`; the worker runs them through tsx. New internal packages need adding to both `package.json` deps (`workspace:*`) and `transpilePackages`.
- **Pricing engine must stay pure** — no DB, Redis, or clock access. `quoteRate({ baseRateMicros })` returns `{ rateMicros, factors }`; today it is a placeholder returning the artist's base rate. Rates are **per 1,000 exposure-seconds in whole micro-dollars** (`lib/rate.ts` parses/formats; decision 034). Callers (web/worker) gather inputs; the feature snapshot is stored with each locked quote so it can be replayed.
- **Auth**: server config in `apps/web/src/lib/auth.ts`, browser helpers in `auth-client.ts`. Server code gets the user only via `getCurrentUser()` (`apps/web/src/lib/session.ts`), which reads the session cookie, so callers must sit inside `<Suspense>`. Authorize inside each page/Server Action next to the data, never only in the header. After a Server Action changes something the header shows, call `revalidatePath("/", "layout")` before `redirect()` or the layout stays stale.
- **User data validation** lives in Better Auth `databaseHooks` in `auth.ts` (sign-up *and* the `/update-user` endpoint both write users). Display names: `lib/display-name.ts` (normalized, 1–60 chars). `image` is forced to null until avatar uploads exist. Hooks are merged as `{ ...request, ...hookData }` — to strip a field, overwrite it (e.g. `image: null`); omitting the key keeps the request value.
- **Feature modules** (`apps/web/src/features/<name>/`): `rules.ts` (pure, shared browser/server), `types.ts`, data access, `service.ts` (logic given an authenticated id, no Next imports), `actions.ts` (thin `"use server"` wrappers), `use-*.ts` hook, components — see docs/decisions/013. Browser code imports domain constants from `@ferrel/db/constants`, never `@ferrel/db` (which connects to the database).
- **Web → worker** communication is only through BullMQ queues in Redis. Queue names, ticket formats and connections are defined in `packages/queues` (the web app can't import from the worker); one queue per kind of work. Sending a ticket never blocks or fails a web request (2 s limit); work the database says is owed (e.g. tracks still "processing") is re-sent by a sweep.
- Planned licensing/money rules (phases 5–8): each license stores its locked rate, the pricing feature snapshot it was quoted from, and the contributor split version in force; splits are integer basis points totalling 10,000, every contributor must accept, and settlement (on invoice paid → fee → split → ledger → Stripe Connect test transfer, held balance if no payout account) must be idempotent with shares summing exactly to the amount paid; exposure is recorded per license per day (per city when available) and invoices are computed from those rows, rounding once per invoice line; every money movement goes in a double-entry ledger table rather than mutating balances; a license is its own record separate from the audio file; master audio stays in a private bucket served only via signed URLs, previews in a public bucket; anything simulated is labelled as such.

## Next.js 16 specifics

This Next.js version differs from older training data — read `apps/web/AGENTS.md` and the bundled docs in `apps/web/node_modules/next/dist/docs/` before writing Next code. Key points already hit:

- `cacheComponents` is on: any DB query or other uncached I/O in a Server Component must sit inside `<Suspense>` and call `await connection()` (from `next/server`) first, or be cached with `"use cache"`.
- `LayoutProps` / `PageProps` are generated globals — `next typegen` must run before `tsc` (the `typecheck` script does this).
- ESLint's `react-hooks/error-boundaries` rule forbids building JSX inside `try/catch`; do the fallible work in a helper that returns data or an error, then render.

## Tooling notes

- pnpm requires explicit approval for dependency install scripts: add them under `allowBuilds` in `pnpm-workspace.yaml` (`true` to allow, `false` to silence) or install fails with `ERR_PNPM_IGNORED_BUILDS`.
- TypeScript is pinned to `^5` to match Next.js — don't upgrade to 7.
- BullMQ 6 needs an explicit `ioredis` client instance (see `packages/queues/src/connection.ts`; workers need `maxRetriesPerRequest: null`, the web side gives up after one retry); passing `{ url }` options fails under ESM.
- MinIO no longer publishes free Docker images; RustFS is the local S3 stand-in.
- Never name a package script `setup`: `pnpm setup` is a pnpm built-in that edits the user PATH (the storage script is `setup-buckets`). Prefer `pnpm run <script>` in root scripts.
- Signed upload URLs only sign `host` + `content-length` by default; pass `signableHeaders: new Set(["content-type", "content-length"])` to `getSignedUrl` so storage rejects a different content type.
- shadcn/ui here is the `base-nova` style on **Base UI** (not Radix): no `asChild`; menus use `Menu.LinkItem` with `render={<Link />}`, and `Menu.GroupLabel` must sit inside a `Group`. To style a `<Link>` as a button, use `className={buttonVariants(...)}` — `buttonVariants` is wrapped in `cn` (see `components/ui/button.tsx`) so passed classes override base ones; keep that wrapper if shadcn regenerates the file. Components import `cn` from the `cn` package (pinned to an exact version).
- Theme: "Ember Forge" tokens live in `globals.css` (`:root` = light, `.dark` = dark; brand utilities `text-molten`, `ember-glow`, `grain`, `text-brand-text`). `next-themes` toggles the `dark` class, default dark. Chart colors `--chart-1` were checked with the dataviz palette validator against both surfaces. No `Math.random()`/`new Date()` in prerendered components (cacheComponents) — decorative shapes are deterministic.
- Browser tests: React streams Suspense content via a hidden `S:n` holder, so for a moment two copies exist — scope Playwright locators to `main`; pass `caret: "initial"` to screenshots (the default injects styles that cause hydration mismatches); wait for `networkidle` before typing into a form or text typed before hydration is lost.
- Forms with controlled `<select>`s must not use `<form action={formAction}>`: React 19 resets the form after submit and the selects then show their first option while state holds another. Submit via `onSubmit` + `startTransition(() => formAction(formData))` (see `features/releases/release-form.tsx`).
- Release status rules (publish / unpublish / archive / delete, URL lock; no unpublish or audio swap while a license hasn't ended — decision 037) live in `features/releases/status.ts` and are repeated in the service's `WHERE` clauses or locked transactions — see docs/decisions/014.
- Git Bash rewrites `/absolute/paths` passed to `docker compose exec`; prefix with `MSYS_NO_PATHCONV=1`.
- Public pages (`features/catalog/`) select display columns only (never `audio_key`, owner ids or `base_price_cents`; a preview only as a link from `publicPreviewUrl`, which accepts preview keys only), validate URL input in `params.ts`, and render fresh per request — see docs/decisions/015. `notFound()` inside Suspense can't set a 404 status; also call it in `generateMetadata` so crawlers get a real 404.
- Next 16 keeps visited pages mounted (hidden) after client navigation: in Playwright use `locator("main:visible")`.
- If styles look stale or unstyled in dev after changing `globals.css` or adding CSS imports, Turbopack's persistent dev cache is serving old CSS: stop the dev server and delete `apps/web/.next/dev`.
- Windows dev machine. FFmpeg comes from `pnpm audio:fetch` (pinned release, SHA-256 in `packages/audio/src/ffmpeg-release.ts`), not from the system or the `ffmpeg-static` npm package (decision 024). Windows gets FFmpeg 6.1.1, Linux/CI 7.0.2 — Linux is the reference; tests allow ±50 ms (decision 023). Always run FFmpeg through `runFfmpeg` with `localInput(file, format)` for every input (local files only **and** the byte-checked format, so a file can't act as a playlist/concat script that reads other files — proven in slice 2); never build a shell command string. FFmpeg silently skips damage it can resync past, so lengths reflect the audio that really decodes.
