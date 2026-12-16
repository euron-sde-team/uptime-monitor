/**
 * File-backed store: sites + check history, in data/uptime.json.
 * All mutations go through here; the checker loop writes results.
 */
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "uptime.json");

const DEFAULT = { sites: [], history: {} };

function read() {
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.sites) && parsed.history) return parsed;
  } catch {
    /* first run or corrupt file — start fresh */
  }
  return structuredClone(DEFAULT);
}

function write(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

export function loadState() {
  return read();
}

export function saveSites(sites) {
  const data = read();
  data.sites = sites;
  // drop history for removed sites
  for (const id of Object.keys(data.history)) {
    if (!sites.some((s) => s.id === id)) delete data.history[id];
  }
  write(data);
  return data;
}

export function appendHistory(history, results, windowSize) {
  const next = { ...history };
  for (const r of results) {
    const prev = next[r.siteId] ?? [];
    next[r.siteId] = [...prev, r].slice(-windowSize);
  }
  const data = read();
  data.history = next;
  write(data);
  return next;
}