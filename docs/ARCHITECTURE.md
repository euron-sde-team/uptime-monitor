# Architecture

## Overview

uptime-monitor is a self-hosted site monitor with two processes. A plain Node
server (port **3017**) runs a checker loop that probes every added site on its own
interval and persists results to a JSON file; a React status page (port **5176**,
Vite dev server with a `/api` proxy) polls the server every 3 seconds and renders
**up / down / degraded / pending** badges with uptime %, average latency and a
sparkline of recent checks. The checker core is pure TypeScript with an
injectable `fetch`, so all 17 tests run offline with fakes — no network, no timers.

## Component diagram

```mermaid
flowchart LR
  subgraph FE ["React status page (:5176)"]
    App["App.tsx (polls every 3s)"] --> Form["AddSiteForm.tsx"]
    App --> Card["SiteCard.tsx (badge + sparkline)"]
    App --> Core["src/lib/monitor.ts (computeSiteStates)"]
  end
  subgraph BE ["Node server (:3017)"]
    Loop["checker loop (every 2s)"] --> Core2["probe (bundled from monitor.ts via esbuild)"]
    Loop --> Store["store.mjs"]
    Api["HTTP API (/api/state, /api/sites)"] --> Store
  end
  Store --> DB[("server/data/uptime.json")]
  App -->|"/api proxied to :3017"| Api
  Loop -->|"GET probe"| Sites["your sites"]
```

## Module map

| File | Responsibility |
| --- | --- |
| `src/lib/monitor.ts` | Core logic: `normalizeUrl`, `probe` (fetch with timeout, never throws), `computeStatus` (status + uptime % + avg latency from a sliding window), `runChecks`, `appendHistory`, `computeSiteStates` |
| `src/lib/monitor.test.ts` | 17 deterministic vitest tests with an injected fake fetch |
| `src/lib/status.ts` | `STATUS_META` (label/colour per status) and `timeAgo` formatting |
| `src/App.tsx` | Status page: polls `GET /api/state` every 3s, computes `SiteState`s client-side, handles add/remove, shows a server-online/offline indicator |
| `src/components/AddSiteForm.tsx` | Name + URL + interval (10–3600s) form |
| `src/components/SiteCard.tsx` | Per-site card: status badge, "checked Xs ago", 60-cell sparkline, uptime % / avg latency, remove and "Check now" |
| `server/index.mjs` | Checker loop (2s tick, probes sites whose `intervalSec` has elapsed since their last check) + dependency-free `node:http` API; bundles `src/lib/monitor.ts` with esbuild at startup so the server needs no build step |
| `server/store.mjs` | File-backed persistence: reads/writes `server/data/uptime.json` atomically (write to `.tmp`, then rename); drops history of removed sites |
| `vite.config.ts` | Vite + React + Tailwind 4; dev server on port 5176 with `/api` proxied to `http://localhost:3017` |

## Data contract

Everything the server persists lives in `server/data/uptime.json`:

```json
{
  "sites": [
    { "id": "ab12cd34", "name": "My API", "url": "https://example.com/health", "intervalSec": 60 }
  ],
  "history": {
    "ab12cd34": [
      { "siteId": "ab12cd34", "at": 1730000000000, "ok": true, "status": 200, "latencyMs": 52, "error": null }
    ]
  }
}
```

- `history` is a map of `siteId → CheckResult[]` (oldest first), each list capped
  at the last **200** checks (`WINDOW_SIZE` in `server/index.mjs`).
- `CheckResult.status` is the HTTP status or `null` on network error;
  `latencyMs` is `null` in that case too.
- A missing or corrupt file is treated as an empty state (`{ sites: [], history: {} }`).

## Key design decisions

- **Injectable fetch.** `probe(url, { fetch, timeoutMs })` takes the fetch
  implementation as a parameter; tests pass a fake, so the whole core is
  deterministic and offline. The probe never throws — failures come back as
  `{ ok: false, error }`.
- **2s tick with per-site interval.** The loop wakes every 2 seconds but only
  probes sites whose `intervalSec` (10s – 1h) has elapsed since their last
  check; a `checking` guard prevents overlapping ticks. One shared loop, many
  cadences.
- **Sliding-window status computation.** Status is derived, never stored: from
  the last `windowSize` checks, `up` if the newest succeeded, `down` if it
  failed with few recent failures, `degraded` when more than 40% of the window
  failed, `pending` with no checks. Uptime % and average latency use the same
  window — one pass of `computeStatus` serves badge, sparkline and stats.
- **File persistence, atomic writes.** Sites and history survive restarts in a
  single JSON file; writes go to a `.tmp` file and are renamed into place, so a
  crash mid-write cannot corrupt the store.
- **Shared core, no build step on the server.** The server bundles
  `src/lib/monitor.ts` in memory with esbuild at startup, so the exact code the
  browser tests is the code that runs in production, while the server itself
  stays plain ESM JavaScript.

## Testing strategy

17 vitest tests (`npm test` → `vitest run`) in `src/lib/monitor.test.ts`, all
offline against fake fetch implementations: URL normalisation (https prefix,
protocol kept, invalid rejected), the probe (2xx ok, 5xx not ok, 3xx followed,
fetch throwing → error result), `computeStatus` (pending/up/down/degraded,
uptime %, average latency, window size respected), `appendHistory` windowing,
`runChecks` ordering, and `computeSiteStates`. The frontend and server are thin
glue over this tested core. Frontend linting via oxlint (`npm run lint`).
