<a id="readme-top"></a>

<div align="center">

<img src=".github/assets/banner.svg" alt="STOPWASH MOBILE OS: phone app for the STOPWASH vehicle-care network." width="100%">

<br/>

<p><strong>The live queue, new orders, checkout, cash-outs and manager approvals on a phone, built on the STOPWASH OS API.</strong></p>

<a href="https://github.com/saadmaz/Stopwash-Mobile-OS/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/saadmaz/Stopwash-Mobile-OS/actions/workflows/ci.yml/badge.svg?branch=develop"></a>
<a href="https://github.com/saadmaz/Stopwash-Mobile-OS/commits/develop"><img alt="Last commit" src="https://img.shields.io/github/last-commit/saadmaz/Stopwash-Mobile-OS/develop?style=flat-square&labelColor=111827&color=374151"></a>
<img alt="License" src="https://img.shields.io/badge/license-proprietary-374151?style=flat-square&labelColor=111827">

<br/>

<a href="#about">About</a> ·
<a href="#features">Features</a> ·
<a href="#architecture">Architecture</a> ·
<a href="#getting-started">Getting started</a> ·
<a href="#deployment">Deployment</a> ·
<a href="#contributing">Contributing</a>

</div>

---

## About

STOPWASH Mobile OS is the phone companion to [STOPWASH OS](https://github.com/saadmaz/Stopwash-OS). Floor attendants move cars through the bay, cashiers take orders and payment away from the counter, and managers see the day, clear alerts and approve shifts. It has no backend of its own: every read and write goes through the STOPWASH OS API, which enforces pricing, money and permission rules.

| At a glance | |
| --- | --- |
| **Organisation** | STOPWASH PVT LTD |
| **Status** | Pre-production, against STOPWASH OS API 0.3.x |
| **Language** | English |
| **Contact** | [hello@stopwash.lk](mailto:hello@stopwash.lk) |
| **Maintainer** | [Saad Mazhar](https://github.com/saadmaz) |

<p align="right"><a href="#readme-top">Back to top ↑</a></p>

## Features

<table>
<tr><td width="50%" valign="top"><strong>Sign-in</strong><br/>Pair a phone once with a device ID and secret, then staff sign in with their PIN. Tokens expire and the phone signs itself out.</td><td width="50%" valign="top"><strong>Live queue</strong><br/>Refreshes every 10 seconds, with filters, plate, ticket and phone search, time in bay, and one-tap Start and Mark ready.</td></tr>
<tr><td width="50%" valign="top"><strong>New order</strong><br/>Plate, vehicle class tiles, add-on steppers and optional customer details, priced from the live catalogue.</td><td width="50%" valign="top"><strong>Checkout</strong><br/>Server quote with loyalty and tax, cash with change, card or split, discounts with manager override, and receipts on WhatsApp.</td></tr>
<tr><td width="50%" valign="top"><strong>Shift</strong><br/>Current shift totals and expected cash in the drawer, plus expenses and bank deposits with manager approval above the limit.</td><td width="50%" valign="top"><strong>Managers</strong><br/>Today vs last week, daily target, alerts, shift approvals, and registering or revoking devices.</td></tr>
<tr><td width="50%" valign="top"><strong>Staff</strong><br/>Vehicle history by plate and leave requests.</td><td width="50%" valign="top"><strong>Safe writes</strong><br/>Every write carries an idempotency key that is reused on retry, so a dropped connection never charges or queues twice.</td></tr>
</table>

Screens and actions follow the signed-in role's permissions from `GET /me`; the API checks them again on every request.

<p align="right"><a href="#readme-top">Back to top ↑</a></p>

## Architecture

```mermaid
flowchart LR
  P[Phone<br/>STOPWASH Mobile OS] -- "REST + Bearer token<br/>Idempotency-Key on writes" --> API[STOPWASH OS API<br/>Fastify]
  API --> DB[(Firestore)]
  P -. receipt link .-> WA[wa.me]
```

| Path | What lives there |
| --- | --- |
| `src/lib` | API client, typed endpoints, the API contract types, money, order status rules, session storage |
| `src/app` | Auth context, app shell with bottom navigation, shared UI components |
| `src/features` | Screens: `auth`, `queue`, `orders`, `shift`, `more` |

More detail is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

<p align="right"><a href="#readme-top">Back to top ↑</a></p>

## Getting started

Requirements: Node.js 22 and pnpm 9.

```sh
# 1. Run the STOPWASH OS API (in-memory backend with demo data)
cd ../Stopwash-OS && pnpm install && pnpm --filter @stopwash/api dev

# 2. Run this app
cd ../Stopwash-Mobile-OS && pnpm install && cp .env.example .env && pnpm dev
```

Open http://localhost:5174 and pair with the dev device `dev-counter` and secret `dev-counter-secret-change-me`. Then sign in as, for example, Kasun Perera (cashier, PIN 4826) or Dilani Fernando (manager, PIN 7391). These are dev-seed values only.

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_API_URL` | Base URL of the STOPWASH OS API | `http://localhost:8080` |

<p align="right"><a href="#readme-top">Back to top ↑</a></p>

## Quality checks

```sh
pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build
```

CI runs the same checks on every push and pull request to `develop` and `main`.

## Deployment

The app is a static build (`dist/`) served from any static host with a single-page-app fallback to `index.html`. Two settings make it work in production:

1. Build with `VITE_API_URL` pointing at the production API.
2. Add this app's origin to `CORS_ORIGINS` on the STOPWASH OS API.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

<p align="right"><a href="#readme-top">Back to top ↑</a></p>

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems privately as described in [SECURITY.md](SECURITY.md).

## License

Proprietary. Copyright © 2026 STOPWASH PVT LTD. All rights reserved. See [LICENSE.md](LICENSE.md).
