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
      className="card space-y-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onAdd({ name: name.trim(), url: url.trim(), intervalSec });
        setName("");
        setUrl("");
      }}
    >
      <div className="flex gap-2">
        <input
          className="w-40 rounded-md border border-line bg-surface px-3 py-2 text-sm placeholder:text-muted focus:border-accent focus:outline-none"
          placeholder="Name (e.g. My API)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className="flex-1 rounded-md border border-line bg-surface px-3 py-2 text-sm placeholder:text-muted focus:border-accent focus:outline-none"
          placeholder="https://example.com/health"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </div>
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-xs text-muted">
          Check every
          <input
            type="number"
            min={10}
            max={3600}
            className="w-20 rounded-md border border-line bg-surface px-2 py-1 text-sm"
            value={intervalSec}
            onChange={(e) => setIntervalSec(Number(e.target.value))}
          />
          seconds
        </label>
        <button
          type="submit"
          disabled={!valid}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-40"
        >
          Add site
        </button>
      </div>
    </form>
  );
}