<p align="center">
  <img src="docs/assets/banner.svg" alt="uptime-monitor: check your sites every few seconds and see what breaks" width="100%">
</p>

<h1 align="center">uptime-monitor</h1>

<p align="center">
  <img alt="Open source" src="https://img.shields.io/badge/open_source-%E2%9D%A4-0891b2?style=flat">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-0e7490?style=flat"></a>
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-18+-339933?style=flat&logo=nodedotjs&logoColor=white">
  <img alt="Tests" src="https://img.shields.io/badge/tests-17_passing-34d399?style=flat">
  <br>
  <a href="https://github.com/euron-sde-team/uptime-monitor/stargazers"><img alt="Star this repo" src="https://img.shields.io/github/stars/euron-sde-team/uptime-monitor?style=social&label=Star%20this%20repo"></a>
  <a href="https://github.com/euron-sde-team/uptime-monitor/issues"><img alt="Open issues" src="https://img.shields.io/github/issues/euron-sde-team/uptime-monitor?style=flat&color=0891b2"></a>
  <a href="https://github.com/euron-sde-team/uptime-monitor/pulls"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-34d399?style=flat"></a>
  <a href="https://euron.one/code-agent"><img alt="Built with Euron Code" src="https://img.shields.io/badge/built_with-Euron_Code-6d28d9?style=flat"></a>
</p>

<p align="center">
  <b><a href="#-quickstart">Quickstart</a></b> ·
  <b><a href="#-features">Features</a></b> ·
  <b><a href="#%EF%B8%8F-screenshots">Screenshots</a></b> ·
  <b><a href="#-api">API</a></b> ·
  <b><a href="#-tests">Tests</a></b>
</p>

**uptime-monitor** is a small developer tool: a Node server probes each site you
add on its own interval, keeps the last 200 checks per site, and a React status
page shows **up / down / degraded** at a glance with uptime %, average latency
and a sparkline of recent checks.

## ✨ Features

- **Self-hosted monitoring** — nothing leaves your machine except the probes
- **Per-site interval** (10s – 1h), checked by a background loop every 2s
- **Status states**: `up`, `down`, `degraded` (many recent failures), `pending`
- **Uptime % + avg latency** computed from a sliding window of recent checks
- **Sparkline** of the last 60 checks, green = ok, red = fail
- **Persistent** — sites and history survive restarts (`server/data/uptime.json`)
- **Deterministic core** — the checker takes an injectable `fetch`; all 17
  tests run offline with fakes

## ⚡ Quickstart

```bash
# 1. the monitor server (checks sites, serves the API on :3017)
cd server
npm install
npm start

# 2. the status page (in another terminal)
cd ..
npm install
npm run dev        # http://localhost:5176
```

## 🖼️ Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/01-empty.png" alt="Empty status page before any sites are added"><br><sub><b>Empty state.</b> The status page before any sites are added — no sites yet, with the add-site form ready for a URL and interval.</sub></td>
    <td width="50%"><img src="docs/assets/screenshots/02-monitoring.png" alt="Status page monitoring three sites with up and down states"><br><sub><b>Monitoring.</b> Three monitored sites live: up sites show 100.0% uptime with green sparklines, while a broken site lights up red with 0.0% uptime.</sub></td>
  </tr>
</table>

Add a URL (e.g. `https://example.com`), pick an interval, and the card starts
lighting up. Statuses:

| Badge | Meaning |
| --- | --- |
| 🟢 Up | last check succeeded (2xx/3xx) |
| 🔴 Down | last check failed |
| 🟠 Degraded | more than 40% of recent checks failed |
| ⚪ Pending | no checks yet |

## 🔌 API

| Method | Path | Body | Purpose |
| --- | --- | --- | --- |
| GET | `/api/state` | — | `{ sites, history }` |
| POST | `/api/sites` | `{ name, url, intervalSec }` | add a site |
| DELETE | `/api/sites/:id` | — | remove a site (+ history) |

## 🧪 Tests

```bash
npm test          # 17 vitest tests, offline (fake fetch)
npm run build     # tsc + vite production build
```

Covering URL normalisation, the probe with an injected fake fetch (2xx ok,
5xx not ok, 3xx followed, fetch throwing), `computeStatus`
(pending/up/down/degraded, uptime %, average latency, window size), history
windowing, `runChecks` ordering and `computeSiteStates` — all offline, no
network, no timers.

## 📁 Layout

```
src/lib/monitor.ts       core: probe, computeStatus, runChecks, history
src/lib/monitor.test.ts  17 deterministic tests (injectable fetch)
src/App.tsx              status page, polls /api/state every 3s
src/components/          AddSiteForm, SiteCard (badge + sparkline)
server/index.mjs         checker loop + plain-node HTTP API
server/store.mjs         file-backed persistence (data/uptime.json)
```

## 🏗️ Architecture

Two processes share one tested core: a dependency-free Node server whose 2s
checker loop probes each site when its interval elapses and persists results
to `server/data/uptime.json`, and a React status page (Vite, port 5176, `/api`
proxied to :3017) that polls the server every 3s and derives status badges,
uptime % and sparklines from the same `computeStatus` logic the tests exercise.
The server bundles the TypeScript core in memory with esbuild at startup, so
the exact code the browser tests runs in production.

Full architecture document → [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

### Design decisions

- **TypeScript core bundled in-memory** — the server bundles the TypeScript core (`src/lib/monitor.ts`, `src/lib/status.ts`) with esbuild at startup. The exact code the browser tests runs in production; no separate build step.
- **Client-side polling** — the frontend polls the server every 3s and derives status badges, uptime % and sparklines from the same `computeStatus` logic the tests exercise. No WebSocket, no server-push; simple HTTP polling.
- **JSON-file store** — `data/uptime.json` persists sites and check history across restarts. No database setup needed; just delete the file to reset.
- **Deterministic checks** — the server pings each site with a configurable interval (default 60s) and records success/failure + response time. The frontend shows the last 20 checks as a sparkline; history is capped to keep the JSON file small.

<h3 align="center">Built with Euron Code</h3>

<p align="center">This repository was built with <b><a href="https://euron.one/code-agent">Euron Code</a></b>, the terminal coding agent for Euron students — from the people who build these platforms. If you like how this repository is built, come and see what we build with it.</p>

<p align="center">
  <a href="https://euron.one"><img src="https://img.shields.io/badge/Euron-learn_with_industry_experts-6d28d9?style=flat" alt="Euron"></a>
  <a href="https://www.instagram.com/euron_official"><img src="https://img.shields.io/badge/Instagram-E4405F?style=flat-square&logo=instagram&logoColor=white" alt="Instagram"></a>
  <a href="https://www.linkedin.com/company/euronone/posts/"><img src="https://img.shields.io/badge/LinkedIn-0A66C2?style=flat-square&logo=linkedin&logoColor=white" alt="LinkedIn"></a>
  <a href="https://x.com/euron712"><img src="https://img.shields.io/badge/X-000000?style=flat-square&logo=x&logoColor=white" alt="X"></a>
  <a href="https://www.youtube.com/@Euron-official"><img src="https://img.shields.io/badge/YouTube-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube"></a>
</p>

---

## 📚 Table of contents

- [Features](#-features)
- [Quickstart](#-quickstart)
- [Screenshots](#️-screenshots)
- [API](#-api)
- [Tests](#-tests)
- [Layout](#-layout)
- [Architecture](docs/ARCHITECTURE.md)
- [Contributing](#-contributing)
- [License](#-license)

## 🤝 Contributing

Issues and pull requests are welcome. Please run `npm test` before opening a PR —
the suite must stay green and must not require network access.

## 📄 License

[MIT](LICENSE) © ENGAGESPHERE TECHNOLOGY PRIVATE LIMITED