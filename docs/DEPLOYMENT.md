# Deployment

<sub><a href="../README.md">Project README</a> · <a href="README.md">Documentation index</a></sub>

## Build

```sh
VITE_API_URL=https://api.example.lk pnpm build   # output in dist/
```

`VITE_API_URL` is baked in at build time, so build once per environment.

## Host

Serve `dist/` from any static host over HTTPS, with every unknown path falling back to `index.html` (the app uses client-side routing). Cache `assets/*` long-term because the file names are hashed. Do not cache `index.html`.

## STOPWASH OS API settings

| Setting | Value |
| --- | --- |
| `CORS_ORIGINS` | Add this app's origin, e.g. `https://m.stopwash.lk` |
| Devices | Register each phone with `POST /devices` (kind `floor`), or from a manager's phone under More → Devices |

## Not set up yet

The hosting target and domain have not been chosen, so there is no deploy workflow yet. CI (`.github/workflows/ci.yml`) verifies every push.
