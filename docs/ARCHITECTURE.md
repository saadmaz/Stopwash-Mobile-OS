# Architecture

<sub><a href="../README.md">Project README</a> · <a href="README.md">Documentation index</a></sub>

## Shape

A single Vite + React 18 single-page app with no backend of its own. It talks only to the STOPWASH OS API (`apps/api` in [saadmaz/Stopwash-OS](https://github.com/saadmaz/Stopwash-OS)).

| Concern | Choice |
| --- | --- |
| Data fetching | TanStack Query. The queue polls every 10 s; other screens refetch on focus. |
| Routing | React Router 7, bottom tab navigation |
| Styling | Tailwind v4 with the STOPWASH design tokens (`src/tokens.css`, copied from `packages/ui` in STOPWASH OS) |
| Types | `src/lib/types.ts` mirrors the parts of `@stopwash/shared` the app uses. Update it with the API. |

## Sign-in

```mermaid
sequenceDiagram
  participant Ph as Phone
  participant API as STOPWASH OS API
  Note over Ph: once per phone
  Ph->>API: POST /auth/device/staff {deviceId, deviceSecret}
  API-->>Ph: staff tiles
  Ph->>API: POST /auth/pin {deviceId, deviceSecret, employeeId, pin}
  API-->>Ph: {token, expiresAt, user}
  Ph->>API: GET /me (Bearer token)
  API-->>Ph: {user, permissions}
```

- A manager registers the phone under **More → Devices** (`POST /devices`, kind `floor`). The secret is shown once and entered on the phone.
- The device pairing and the session are kept in `localStorage`. The session is dropped when it expires or when the API returns `UNAUTHENTICATED`.
- Navigation and buttons follow `permissions` from `/me`. The API enforces the same rules again.

## Writes

Every state or money write sends an `Idempotency-Key` (UUID).

- `useIdempotencyKey().keyFor(body)` returns the same key for the same body. A resubmit after a lost response is replayed by the API instead of being applied twice. A changed body gets a new key, otherwise the API would answer `IDEMPOTENCY_MISMATCH`.
- Mutations retry only transient failures (offline, 5xx, 429), up to 3 times with backoff, using the same key.
- Floor status changes get a fresh key per tap.

## Not in scope yet

- Opening and closing shifts, which stay on the counter tablet with its cash count and handover.
- A full offline outbox. Writes need a connection; the shell shows a banner when the phone is offline.
- Sinhala and Tamil.
