import { describe, expect, it } from "vitest";
import {
  type CheckResult,
  type Site,
  appendHistory,
  computeSiteStates,
  computeStatus,
  normalizeUrl,
  probe,
  runChecks,
} from "./monitor";

const SITE: Site = { id: "s1", name: "Example", url: "https://example.com", intervalSec: 60 };

const okCheck = (siteId = "s1", at = 1000): CheckResult => ({
  siteId,
  at,
  ok: true,
  status: 200,
  latencyMs: 50,
  error: null,
});

const failCheck = (siteId = "s1", at = 1000): CheckResult => ({
  siteId,
  at,
  ok: false,
  status: null,
  latencyMs: null,
  error: "ECONNREFUSED",
});

describe("normalizeUrl", () => {
  it("adds https when missing", () => {
    expect(normalizeUrl("example.com")).toBe("https://example.com/");
  });
  it("keeps existing protocol", () => {
    expect(normalizeUrl("http://localhost:3000")).toBe("http://localhost:3000/");
  });
  it("returns null for empty or invalid", () => {
    expect(normalizeUrl("")).toBe(null);
    expect(normalizeUrl("   ")).toBe(null);
    expect(normalizeUrl("ftp://x")).toBe(null);
    expect(normalizeUrl("not a url at all")).toBe(null);
  });
});

describe("probe", () => {
  it("returns ok with latency for 2xx", async () => {
    const fakeFetch = async () => new Response(null, { status: 200 });
    const r = await probe("https://example.com", { fetch: fakeFetch as unknown as typeof fetch });
    expect(r.ok).toBe(true);
    expect(r.status).toBe(200);
    expect(r.error).toBe(null);
  });

  it("returns not-ok for 5xx", async () => {
    const fakeFetch = async () => new Response(null, { status: 503 });
    const r = await probe("https://example.com", { fetch: fakeFetch as unknown as typeof fetch });
    expect(r.ok).toBe(false);
    expect(r.status).toBe(503);
  });

  it("treats 3xx as ok (redirect followed)", async () => {
    const fakeFetch = async () => new Response(null, { status: 301 });
    const r = await probe("https://example.com", { fetch: fakeFetch as unknown as typeof fetch });
    expect(r.ok).toBe(true);
    expect(r.status).toBe(301);
  });

  it("returns error result when fetch throws", async () => {
    const fakeFetch = async () => {
      throw new Error("ECONNREFUSED");
    };
    const r = await probe("https://example.com", { fetch: fakeFetch as unknown as typeof fetch });
    expect(r.ok).toBe(false);
    expect(r.status).toBe(null);
    expect(r.error).toContain("ECONNREFUSED");
  });
});

describe("computeStatus", () => {
  it("pending with no history", () => {
    expect(computeStatus([]).status).toBe("pending");
  });

  it("up when last check succeeded", () => {
    const history = [failCheck(), okCheck()];
    expect(computeStatus(history).status).toBe("up");
  });

  it("down when last check failed (few previous failures)", () => {
    // 1 fail out of 4 recent -> failFrac 0.25 <= 0.4 -> down
    const history = [okCheck(), okCheck(), okCheck(), failCheck()];
    expect(computeStatus(history).status).toBe("down");
  });

  it("degraded when majority of recent failed", () => {
    // 4 fails out of 5 -> failFrac 0.8 > 0.4 -> degraded
    const history = [failCheck(), failCheck(), failCheck(), failCheck(), failCheck()];
    expect(computeStatus(history).status).toBe("degraded");
  });

  it("computes uptime pct", () => {
    const history = [okCheck(), okCheck(), failCheck(), okCheck()];
    expect(computeStatus(history).uptimePct).toBe(75);
  });

  it("computes avg latency", () => {
    const h1 = { ...okCheck(), latencyMs: 100 };
    const h2 = { ...okCheck(), latencyMs: 200 };
    expect(computeStatus([h1, h2]).avgLatencyMs).toBe(150);
  });

  it("respects window size", () => {
    const history = Array.from({ length: 10 }, (_, i) =>
      i < 5 ? failCheck() : okCheck(),
    );
    // window 5: last 5 all ok -> up, uptime 100
    const r = computeStatus(history, { windowSize: 5 });
    expect(r.status).toBe("up");
    expect(r.uptimePct).toBe(100);
  });
});

describe("appendHistory", () => {
  it("appends and keeps window", () => {
    let history = appendHistory({}, [okCheck()], 3);
    history = appendHistory(history, [failCheck()], 3);
    history = appendHistory(history, [okCheck()], 3);
    history = appendHistory(history, [okCheck()], 3);
    // window 3: [fail, ok, ok] kept, first ok dropped
    expect(history["s1"]).toHaveLength(3);
    expect(history["s1"].map((c) => c.ok)).toEqual([false, true, true]);
  });
});

describe("runChecks", () => {
  it("checks all sites in order", async () => {
    const sites: Site[] = [
      { id: "a", name: "A", url: "https://a.com", intervalSec: 60 },
      { id: "b", name: "B", url: "https://b.com", intervalSec: 60 },
    ];
    const fakeFetch = async (url: string) => {
      if (String(url).includes("b.com")) return new Response(null, { status: 500 });
      return new Response(null, { status: 200 });
    };
    const results = await runChecks(sites, { fetch: fakeFetch as unknown as typeof fetch });
    expect(results).toHaveLength(2);
    expect(results[0].ok).toBe(true);
    expect(results[1].ok).toBe(false);
  });
});

describe("computeSiteStates", () => {
  it("builds states for all sites", () => {
    const sites: Site[] = [SITE, { id: "s2", name: "Other", url: "https://other.com", intervalSec: 60 }];
    const history = appendHistory({}, [okCheck()], 50);
    const states = computeSiteStates(sites, history);
    expect(states).toHaveLength(2);
    expect(states[0].status).toBe("up");
    expect(states[1].status).toBe("pending");
  });
});