import { useState } from "react";

export default function AddSiteForm({
  onAdd,
}: {
  onAdd: (site: { name: string; url: string; intervalSec: number }) => void;
}) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [intervalSec, setIntervalSec] = useState(60);

  const valid = name.trim() !== "" && url.trim() !== "";

  return (
    <form
      className="card space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onAdd({ name: name.trim(), url: url.trim(), intervalSec });
        setName("");
        setUrl("");
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          className="w-full rounded-lg border border-line bg-paper/70 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted transition-colors duration-200 focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/20 sm:w-48"
          placeholder="Name (e.g. My API)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className="flex-1 rounded-lg border border-line bg-paper/70 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted transition-colors duration-200 focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/20"
          placeholder="https://example.com/health"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs text-muted">
          Check every
          <input
            type="number"
            min={10}
            max={3600}
            className="w-20 rounded-lg border border-line bg-paper/70 px-2.5 py-1.5 text-sm text-ink tabular-nums transition-colors duration-200 focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/20"
            value={intervalSec}
            onChange={(e) => setIntervalSec(Number(e.target.value))}
          />
          seconds
        </label>
        <button
          type="submit"
          disabled={!valid}
          className="rounded-lg bg-gradient-to-r from-accent to-[#6a91ff] px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-accent/35 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
        >
          Add site
        </button>
      </div>
    </form>
  );
}