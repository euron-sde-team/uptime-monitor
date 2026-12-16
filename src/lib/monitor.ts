/**
 * Uptime monitor core logic — fully deterministic, injectable fetch.
 *
 * A Monitor holds sites; each tick probes every site and appends a
 * check result. Status per site is computed from recent checks:
 *   - "up"      : last check succeeded
 *   - "down"    : last check failed
 *   - "degraded": more than a threshold of recent checks failed
 *   - "pending" : no checks yet
 *
 * Uptime % = successful checks / total checks within the window.
 */

export interface Site {
  id: string;
  name: string;
  url: string;
  intervalSec: number;
}

export interface CheckResult {
  siteId: string;
  at: number; // epoch ms
  ok: boolean;
  status: number | null; // HTTP status or null on error
  latencyMs: number | null;
  error: string | null;
}

export type SiteStatus = "up" | "down" | "degraded" | "pending";

export interface SiteState {
  site: Site;
  status: SiteStatus;
  uptimePct: number | null;
  avgLatencyMs: number | null;
  lastCheck: CheckResult | null;
  recent: CheckResult[];
}

export interface MonitorOptions {
  /** number of recent checks used for uptime/degraded */
  windowSize?: number;
  /** fraction of recent failures that marks a site degraded */
  degradedThreshold?: number;
  /** per-request timeout */
  timeoutMs?: number;
  /** injectable fetch (tests pass a fake) */
  fetch?: typeof globalThis.fetch;
}

const DEFAULTS = {
  windowSize: 50,
  degradedThreshold: 0.4,
  timeoutMs: 10_000,
};

export function createId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function normalizeUrl(raw: string): string | null {
  let candidate = raw.trim();
  if (!candidate) return null;
  // Only prepend https when there is no explicit protocol
  if (!/^[a-z][a-z0-9+.-]*:/i.test(candidate)) candidate = "https://" + candidate;
  try {
    const u = new URL(candidate);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.href;
  } catch {
    return null;
  }
}

/** Probe one site; never throws — errors become {ok:false}. */
export async function probe(
  url: string,
  opts: { fetch?: typeof globalThis.fetch; timeoutMs?: number },
): Promise<Omit<CheckResult, "siteId" | "at">> {
  const doFetch = opts.fetch ?? globalThis.fetch;
  const timeoutMs = opts.timeoutMs ?? DEFAULTS.timeoutMs;
  const started = Date.now();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await doFetch(url, {
      method: "GET",
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "User-Agent": "euron-uptime-monitor/1.0" },
    });
    clearTimeout(timer);
    return {
      ok: res.status >= 200 && res.status < 400,
      status: res.status,
      latencyMs: Date.now() - started,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      status: null,
      latencyMs: null,
      error: String(err instanceof Error ? err.message : err),
    };
  }
}

/** Compute a site's status from its recent check history (newest last). */
export function computeStatus(
  recent: CheckResult[],
  opts: { windowSize?: number; degradedThreshold?: number } = {},
): { status: SiteStatus; uptimePct: number | null; avgLatencyMs: number | null } {
  const { windowSize = DEFAULTS.windowSize, degradedThreshold = DEFAULTS.degradedThreshold } = opts;
  if (recent.length === 0) return { status: "pending", uptimePct: null, avgLatencyMs: null };

  const window = recent.slice(-windowSize);
  const ups = window.filter((c) => c.ok).length;
  const uptimePct = (ups / window.length) * 100;
  const latencies = window.filter((c) => c.latencyMs !== null).map((c) => c.latencyMs!);
  const avgLatencyMs = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : null;

  const last = window[window.length - 1];
  let status: SiteStatus;
  if (!last.ok) {
    const failFrac = 1 - ups / window.length;
    status = failFrac > degradedThreshold ? "degraded" : "down";
  } else {
    status = "up";
  }
  return { status, uptimePct, avgLatencyMs };
}

/** Run one check across all sites; returns new CheckResults (in site order). */
export async function runChecks(
  sites: Site[],
  opts: MonitorOptions = {},
): Promise<CheckResult[]> {
  const { fetch: f, timeoutMs = DEFAULTS.timeoutMs } = opts;
  const results = await Promise.all(
    sites.map(async (site) => {
      const r = await probe(site.url, { fetch: f, timeoutMs });
      return { siteId: site.id, at: Date.now(), ...r };
    }),
  );
  return results;
}

/** Append check results into a history map (siteId -> results), keep window. */
export function appendHistory(
  history: Record<string, CheckResult[]>,
  results: CheckResult[],
  windowSize = DEFAULTS.windowSize,
): Record<string, CheckResult[]> {
  const next = { ...history };
  for (const r of results) {
    const prev = next[r.siteId] ?? [];
    next[r.siteId] = [...prev, r].slice(-windowSize);
  }
  return next;
}

/** Build display states for all sites. */
export function computeSiteStates(
  sites: Site[],
  history: Record<string, CheckResult[]>,
  opts: MonitorOptions = {},
): SiteState[] {
  return sites.map((site) => {
    const recent = history[site.id] ?? [];
    const { status, uptimePct, avgLatencyMs } = computeStatus(recent, opts);
    return {
      site,
      status,
      uptimePct,
      avgLatencyMs,
      lastCheck: recent.length ? recent[recent.length - 1] : null,
      recent,
    };
  });
}