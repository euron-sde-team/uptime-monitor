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
    <div className="mx-auto max-w-5xl px-4 py-10">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-xl font-bold text-white">
            ⌾
          </div>
          <div>
            <h1 className="text-xl font-bold">Uptime Monitor</h1>
            <p className="text-sm text-muted">
              Check your sites every few seconds — see what breaks
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 ${
              connected ? "text-positive" : "text-negative"
            }`}
          >
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                connected ? "bg-positive" : "bg-negative"
              }`}
            />
            {connected ? "server online" : "server offline"}
          </span>
        </div>
      </header>

      {error && (
        <p className="mb-4 rounded-lg border border-negative/30 bg-negative/10 p-3 text-sm text-negative">
          {error}
        </p>
      )}

      <AddSiteForm onAdd={addSite} />

      {sites.length > 0 && (
        <p className="mt-6 mb-2 text-sm text-muted">
          <span className="text-positive">{up} up</span> ·{" "}
          <span className={down > 0 ? "text-negative" : ""}>{down} down</span> ·{" "}
          {states.length - up - down} pending
        </p>
      )}

      {sites.length === 0 ? (
        <p className="card mt-4 border-dashed p-8 text-center text-muted">
          No sites yet — add a URL above (e.g. https://example.com) and the monitor
          will check it every N seconds.
        </p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {states.map((state) => (
            <SiteCard
              key={state.site.id}
              state={state}
              onRemove={() => removeSite(state.site.id)}
              onCheckNow={refresh}
            />
          ))}
        </div>
      )}

      <footer className="mt-10 text-center text-xs text-muted">
        History keeps the last 200 checks per site · Built with Euron Code
      </footer>
    </div>
  );
}