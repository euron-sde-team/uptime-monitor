import { useCallback, useEffect, useState } from "react";
import {
  type CheckResult,
  type Site,
  type SiteState,
  computeSiteStates,
} from "./lib/monitor";
import AddSiteForm from "./components/AddSiteForm";
import SiteCard from "./components/SiteCard";

interface ServerState {
  sites: Site[];
  history: Record<string, CheckResult[]>;
}

function SummaryChip({
  label,
  count,
  tone,
  pulse = false,
}: {
  label: string;
  count: number;
  tone: "positive" | "negative" | "muted";
  pulse?: boolean;
}) {
  const dot =
    tone === "positive"
      ? "bg-positive pulse-dot"
      : tone === "negative"
        ? "bg-negative"
        : "bg-muted";
  const text =
    tone === "positive" ? "text-positive" : tone === "negative" ? "text-negative" : "text-muted";
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-sm backdrop-blur-md">
      <span className={`inline-block h-2 w-2 rounded-full ${dot} ${pulse ? "pulse-dot" : ""}`} />
      <span className={`font-semibold tabular-nums ${text}`}>{count}</span>
      <span className="text-muted">{label}</span>
    </span>
  );
}

export default function App() {
  const [sites, setSites] = useState<Site[]>([]);
  const [history, setHistory] = useState<Record<string, CheckResult[]>>({});
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/state");
      if (!res.ok) throw new Error(`server returned ${res.status}`);
      const data: ServerState = await res.json();
      setSites(data.sites);
      setHistory(data.history);
      setConnected(true);
      setError(null);
    } catch {
      setConnected(false);
      setError("Cannot reach the monitor server. Start it with: cd server && npm install && npm start");
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 3_000);
    return () => clearInterval(id);
  }, [refresh]);

  const addSite = async (site: { name: string; url: string; intervalSec: number }) => {
    const res = await fetch("/api/sites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(site),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Failed to add site");
      return;
    }
    refresh();
  };

  const removeSite = async (id: string) => {
    await fetch(`/api/sites/${id}`, { method: "DELETE" });
    refresh();
  };

  const states: SiteState[] = computeSiteStates(sites, history);
  const up = states.filter((s) => s.status === "up").length;
  const down = states.filter((s) => s.status === "down" || s.status === "degraded").length;

  return (
    <div className="min-h-screen">
      <header className="glass sticky top-0 z-20">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-[#7c4fff] text-xl font-bold text-white shadow-lg shadow-accent/25">
              ⌾
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">Uptime Monitor</h1>
              <p className="text-xs text-muted">
                Check your sites every few seconds — see what breaks
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 backdrop-blur-md ${
                connected
                  ? "border-positive/25 bg-positive/10 text-positive"
                  : "border-negative/25 bg-negative/10 text-negative"
              }`}
            >
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  connected ? "bg-positive pulse-dot" : "bg-negative"
                }`}
              />
              {connected ? "server online" : "server offline"}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        {error && (
          <p className="fade-up mb-5 rounded-xl border border-negative/30 bg-negative/10 p-3.5 text-sm text-negative">
            {error}
          </p>
        )}

        <AddSiteForm onAdd={addSite} />

        {sites.length > 0 && (
          <div className="mt-7 mb-3 flex flex-wrap items-center gap-2">
            <SummaryChip label="up" count={up} tone="positive" pulse />
            <SummaryChip label="down" count={down} tone="negative" />
            <SummaryChip label="pending" count={states.length - up - down} tone="muted" />
          </div>
        )}

        {sites.length === 0 ? (
          <div className="fade-up mt-6 rounded-2xl border border-dashed border-line bg-surface/50 px-8 py-14 text-center">
            <div className="mb-3 text-4xl">📡</div>
            <p className="mx-auto max-w-md text-sm text-muted">
              No sites yet — add a URL above (e.g. https://example.com) and the monitor
              will check it every N seconds.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {states.map((state, i) => (
              <div key={state.site.id} className="fade-up" style={{ animationDelay: `${i * 60}ms` }}>
                <SiteCard
                  state={state}
                  onRemove={() => removeSite(state.site.id)}
                  onCheckNow={refresh}
                />
              </div>
            ))}
          </div>
        )}

        <footer className="mt-12 border-t border-line pt-6 text-center text-xs text-muted">
          History keeps the last 200 checks per site · Built with Euron Code
        </footer>
      </main>
    </div>
  );
}