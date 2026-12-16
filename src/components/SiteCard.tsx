import type { SiteState } from "../lib/monitor";
import { STATUS_META, timeAgo } from "../lib/status";

/** Tiny sparkline of the last N checks: green = ok, red = fail. */
function Sparkline({ checks }: { checks: { ok: boolean }[] }) {
  const cells = checks.slice(-60);
  if (cells.length === 0) {
    return <div className="text-xs text-muted">no checks yet</div>;
  }
  return (
    <div className="flex h-6 items-end gap-px" aria-hidden="true">
      {cells.map((c, i) => (
        <div
          key={i}
          className={`h-4 w-1 rounded-[1px] ${c.ok ? "bg-positive/80" : "bg-negative/80"}`}
        />
      ))}
    </div>
  );
}

export default function SiteCard({
  state,
  onRemove,
  onCheckNow,
}: {
  state: SiteState;
  onRemove: () => void;
  onCheckNow: () => void;
}) {
  const meta = STATUS_META[state.status];
  const { site } = state;
  return (
    <div className="card flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{site.name}</h3>
          <a
            href={site.url}
            target="_blank"
            rel="noreferrer"
            className="block truncate text-xs text-muted hover:text-accent"
          >
            {site.url}
          </a>
        </div>
        <button
          onClick={onRemove}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted hover:bg-negative/20 hover:text-negative"
          aria-label={`Remove ${site.name}`}
        >
          ×
        </button>
      </div>

      <div className="flex items-center gap-2">
        <span className={`inline-block h-2.5 w-2.5 rounded-full ${meta.dot}`} />
        <span className={`text-sm font-medium ${meta.color}`}>{meta.label}</span>
        <span className="ml-auto text-xs text-muted">
          checked {timeAgo(state.lastCheck?.at ?? null)}
        </span>
      </div>

      <Sparkline checks={state.recent} />

      <div className="flex items-center justify-between text-xs text-muted">
        <span>
          {state.uptimePct !== null ? `${state.uptimePct.toFixed(1)}% uptime` : "—"} ·{" "}
          {state.avgLatencyMs !== null ? `${state.avgLatencyMs} ms avg` : "—"} · every{" "}
          {site.intervalSec}s
        </span>
        <button
          onClick={onCheckNow}
          className="rounded-md border border-line px-2 py-1 hover:border-accent hover:text-accent"
        >
          Check now
        </button>
      </div>

      {state.lastCheck && !state.lastCheck.ok && state.lastCheck.error && (
        <p className="truncate text-xs text-negative" title={state.lastCheck.error}>
          {state.lastCheck.error}
        </p>
      )}
    </div>
  );
}