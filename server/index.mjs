/**
 * Checker loop: every few seconds, probe every site that is due
 * (based on its intervalSec vs last check time), append results.
 */
import { build as esbuild } from "esbuild";
import { loadState, appendHistory } from "./store.mjs";

const PORT = Number(process.env.PORT || 3017);
const TICK_MS = 2_000;
const WINDOW_SIZE = 200;
const TIMEOUT_MS = 10_000;

// Bundle the TS core logic so the server stays dependency-free at runtime.
const bundle = await esbuild({
  entryPoints: [new URL("../src/lib/monitor.ts", import.meta.url).pathname],
  bundle: true,
  format: "esm",
  platform: "neutral",
  write: false,
});
const code = bundle.outputFiles[0].text;
const mod = await import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
const { probe, normalizeUrl } = mod;

let checking = false;

async function tick() {
  if (checking) return; // previous tick still running
  checking = true;
  try {
    const { sites } = loadState();
    const now = Date.now();
    const due = sites.filter((s) => {
      const lastAt = lastCheckAt(s.id);
      if (lastAt === null) return true;
      return now - lastAt >= s.intervalSec * 1000;
    });
    if (due.length === 0) return;

    const results = [];
    for (const site of due) {
      const url = normalizeUrl(site.url);
      const r = url
        ? await probe(url, { timeoutMs: TIMEOUT_MS })
        : { ok: false, status: null, latencyMs: null, error: "invalid URL" };
      results.push({ siteId: site.id, at: Date.now(), ...r });
    }
    appendHistory(loadState().history, results, WINDOW_SIZE);
  } finally {
    checking = false;
  }
}

function lastCheckAt(siteId) {
  const { history } = loadState();
  const h = history[siteId];
  return h && h.length ? h[h.length - 1].at : null;
}

setInterval(() => tick().catch(() => {}), TICK_MS);
tick().catch(() => {});

// Plain Node HTTP API (no framework)
import http from "node:http";

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.writeHead(204).end();
    return;
  }

  const json = (body, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };

  // GET /api/state -> { sites, history }
  if (req.method === "GET" && url.pathname === "/api/state") {
    const { sites, history } = loadState();
    json({ sites, history });
    return;
  }

  // POST /api/sites  { name, url, intervalSec }
  if (req.method === "POST" && url.pathname === "/api/sites") {
    let body = "";
    for await (const chunk of req) body += chunk;
    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch {
      json({ error: "invalid JSON" }, 400);
      return;
    }
    const name = String(parsed.name ?? "").trim().slice(0, 80);
    const rawUrl = String(parsed.url ?? "").trim();
    const normalized = normalizeUrl(rawUrl);
    const intervalSec = Math.max(10, Math.min(3600, Number(parsed.intervalSec) || 60));
    if (!name || !normalized) {
      json({ error: "name and a valid http(s) url are required" }, 400);
      return;
    }
    const { saveSites } = await import("./store.mjs");
    const site = {
      id: Math.random().toString(36).slice(2, 10),
      name,
      url: normalized,
      intervalSec,
    };
    const state = saveSites([...loadState().sites, site]);
    json({ site, sites: state.sites }, 201);
    return;
  }

  // DELETE /api/sites/:id
  if (req.method === "DELETE" && url.pathname.startsWith("/api/sites/")) {
    const id = decodeURIComponent(url.pathname.slice("/api/sites/".length));
    const { saveSites } = await import("./store.mjs");
    const remaining = loadState().sites.filter((s) => s.id !== id);
    const state = saveSites(remaining);
    json({ ok: true, sites: state.sites });
    return;
  }

  json({ error: "not found" }, 404);
});

server.listen(PORT, () => {
  console.log(`uptime-monitor server on http://localhost:${PORT} (checker every ${TICK_MS / 1000}s)`);
});