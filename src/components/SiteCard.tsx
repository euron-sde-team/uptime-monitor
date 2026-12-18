import type { SiteState } from "../lib/monitor";
import { STATUS_META, timeAgo } from "../lib/status";

/** Tiny sparkline of the last N checks: green = ok, red = fail. */
function Sparkline({ checks }: { checks: { ok: boolean }[] }) {
  const cells = checks.slice(-60);
  if (cells.length === 0) {
    return <div className="text-xs text-muted">no checks yet</div>;
  }
  return (
    <div className="flex h-7 items-end gap-px" aria-hidden="true">
      {cells.map((c, i) => (
        <div
          key={i}
          className={`h-5 w-1 rounded-[2px] transition-all duration-200 hover:opacity-100 ${
            c.ok
              ? "bg-gradient-to-t from-positive/40 to-positive/90 opacity-80"
              : "bg-gradient-to-t from-negative/40 to-negative/90"
          }`}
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
  const isUp = state.status === "up";
  const isDown = state.status === "down";
  return (
    <div className="card flex h-full flex-col gap-3.5 p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-semibold tracking-tight">{site.name}</h3>
          <a
            href={site.url}
            target="_blank"
            rel="noreferrer"
            className="mt-0.5 block truncate text-xs text-muted transition-colors duration-200 hover:text-accent"
          >
            {site.url}
          </a>
        </div>
        <button
          onClick={onRemove}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-all duration-200 hover:bg-negative/15 hover:text-negative"
          aria-label={`Remove ${site.name}`}
        >
          ×
        </button>
      </div>

      <div className="flex items-center gap-2">
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full ${meta.dot} ${
            isUp ? "pulse-dot" : isDown ? "pulse-dot-negative" : ""
          }`}
        />
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${meta.color} ${
            state.status === "up"
              ? "bg-positive/10"
              : state.status === "down"
                ? "bg-negative/10"
                : state.status === "degraded"
                  ? "bg-warning/10"
                  : "bg-white/5"
          }`}
        >
          {meta.label}
        </span>
        <span className="ml-auto text-xs text-muted">
          checked {timeAgo(state.lastCheck?.at ?? null)}
        </span>
      </div>

      <Sparkline checks={state.recent} />

      <div className="mt-auto flex items-center justify-between text-xs text-muted">
        <span className="tabular-nums">
          {state.uptimePct !== null ? `${state.uptimePct.toFixed(1)}% uptime` : "—"} ·{" "}
          {state.avgLatencyMs !== null ? `${state.avgLatencyMs} ms avg` : "—"} · every{" "}
          {site.intervalSec}s
        </span>
        <button
          onClick={onCheckNow}
          className="rounded-lg border border-line px-2.5 py-1 font-medium transition-all duration-200 hover:border-accent/50 hover:bg-accent/10 hover:text-accent"
        >
          Check now
        </button>
      </div>

      {state.lastCheck && !state.lastCheck.ok && state.lastCheck.error && (
        <p className="truncate rounded-lg bg-negative/10 px-2.5 py-1.5 text-xs text-negative" title={state.lastCheck.error}>
          {state.lastCheck.error}
        </p>
      )}
    </div>
  );
}