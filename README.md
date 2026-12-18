# uptime-monitor

[![Built with Euron Code](https://img.shields.io/badge/built_with-Euron_Code-6d28d9?style=flat)](https://euron.one/code-agent)

Check your sites every few seconds — see what breaks.

![banner](docs/assets/banner.svg)

A small developer tool: a Node server probes each site you add on its own
interval, keeps the last 200 checks per site, and a React status page shows
**up / down / degraded** at a glance with uptime %, average latency and a
sparkline of recent checks.

## Features

- **Self-hosted monitoring** — nothing leaves your machine except the probes
- **Per-site interval** (10s – 1h), checked by a background loop every 2s
- **Status states**: `up`, `down`, `degraded` (many recent failures), `pending`
- **Uptime % + avg latency** computed from a sliding window of recent checks
- **Sparkline** of the last 60 checks, green = ok, red = fail
- **Persistent** — sites and history survive restarts (`server/data/uptime.json`)
- **Deterministic core** — the checker takes an injectable `fetch`; all 17
  tests run offline with fakes

## Run it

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

## Screenshots

| Empty | Monitoring |
| --- | --- |
| ![empty](docs/assets/screenshots/01-empty.png) | ![monitoring](docs/assets/screenshots/02-monitoring.png) |

Add a URL (e.g. `https://example.com`), pick an interval, and the card starts
lighting up. Statuses:

| Badge | Meaning |
| --- | --- |
| 🟢 Up | last check succeeded (2xx/3xx) |
| 🔴 Down | last check failed |
| 🟠 Degraded | more than 40% of recent checks failed |
| ⚪ Pending | no checks yet |

## API

| Method | Path | Body | Purpose |
| --- | --- | --- | --- |
| GET | `/api/state` | — | `{ sites, history }` |
| POST | `/api/sites` | `{ name, url, intervalSec }` | add a site |
| DELETE | `/api/sites/:id` | — | remove a site (+ history) |

## Tests & build

```bash
npm test          # 17 vitest tests, offline (fake fetch)
npm run build     # tsc + vite production build
```

## Layout

```
src/lib/monitor.ts       core: probe, computeStatus, runChecks, history
src/lib/monitor.test.ts  17 deterministic tests (injectable fetch)
src/App.tsx              status page, polls /api/state every 3s
src/components/          AddSiteForm, SiteCard (badge + sparkline)
server/index.mjs         checker loop + plain-node HTTP API
server/store.mjs         file-backed persistence (data/uptime.json)
```

## License

MIT

---

<h3 align="center">Built with Euron Code</h3>
<p align="center">This repository was built with <b><a href="https://euron.one/code-agent">Euron Code</a></b>, the terminal coding agent for Euron students — from the people who build these platforms. If you like how this repository is built, come and see what we build with it.</p>