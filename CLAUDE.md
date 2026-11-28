# STOPWASH Mobile OS

Phone-first React SPA for STOPWASH staff. No backend: it calls the STOPWASH OS API (saadmaz/Stopwash-OS, `apps/api`).

## Rules
- `src/lib/types.ts` mirrors `@stopwash/shared` and the API routes. When the API changes, update it here; never guess shapes, read the route in Stopwash-OS.
- Money is integer LKR cents (`src/lib/money.ts`). Never use floats for money.
- Every state/money write sends an Idempotency-Key. Forms use `useIdempotencyKey().keyFor(body)` (same body → same key); never mint a new key on error.
- Gate UI on permissions from `/me` (`useAuth().can`); the API re-checks.
- English only for now. Follow the existing Tailwind tokens (`src/tokens.css`), no raw hex in components.

## Checks
`pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build`

## Local dev
Run the Stopwash-OS API (`pnpm --filter @stopwash/api dev`, in-memory with dev seed), then `pnpm dev` here (port 5174). Pair with `dev-counter` / `dev-counter-secret-change-me`.
