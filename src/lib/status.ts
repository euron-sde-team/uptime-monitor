import type { SiteStatus } from "../lib/monitor";

export const STATUS_META: Record<
  SiteStatus,
  { label: string; color: string; dot: string }
> = {
  up: {
    label: "Up",
    color: "text-positive",
    dot: "bg-positive",
  },
  down: {
    label: "Down",
    color: "text-negative",
    dot: "bg-negative",
  },
  degraded: {
    label: "Degraded",
    color: "text-warning",
    dot: "bg-warning",
  },
  pending: {
    label: "Pending",
    color: "text-muted",
    dot: "bg-muted",
  },
};

export function timeAgo(at: number | null): string {
  if (at === null) return "never";
  const sec = Math.max(0, Math.round((Date.now() - at) / 1000));
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}