<a id="top"></a>

<div align="center">

<img src=".github/assets/changelog.svg" alt="STOPWASH MOBILE OS: Changelog" width="100%">

<br/>

<p><strong>Every notable change to this project, newest first.</strong></p>

<a href="README.md"><img alt="README" src="https://img.shields.io/badge/README-374151?style=for-the-badge&labelColor=111827"></a>
<a href="CONTRIBUTING.md"><img alt="Contributing" src="https://img.shields.io/badge/Contributing-374151?style=for-the-badge&labelColor=111827"></a>
<a href="CODE_OF_CONDUCT.md"><img alt="Code of Conduct" src="https://img.shields.io/badge/Code%20of%20Conduct-374151?style=for-the-badge&labelColor=111827"></a>
<a href="SECURITY.md"><img alt="Security" src="https://img.shields.io/badge/Security-374151?style=for-the-badge&labelColor=111827"></a>
<a href="CHANGELOG.md"><img alt="Changelog" src="https://img.shields.io/badge/Changelog-b2e04c?style=for-the-badge&labelColor=111827"></a>
<a href="LICENSE.md"><img alt="License" src="https://img.shields.io/badge/License-374151?style=for-the-badge&labelColor=111827"></a>

</div>

---

## [Unreleased]

### Changed

- The favicon is now the lime STOPWASH mark on its own, with no navy box behind it, in the browser tab (SVG and ICO). Home-screen and app icons keep their background, since iOS and Android need one.

### Added

- Phone-first web app on the STOPWASH OS API: device pairing and PIN sign-in, live queue with floor status changes, new orders, checkout (cash, card, split, discounts with manager override), WhatsApp receipts, vehicle history, shift totals and cash-outs, manager dashboard, alerts, shift approvals, device registration and leave requests.
- Idempotent writes that reuse the same key on retry, so a dropped connection never charges or queues twice.
- CI: lint, formatting, type check, tests and build on every push and pull request.
- Repository scaffold: community files, issue and pull request templates.
