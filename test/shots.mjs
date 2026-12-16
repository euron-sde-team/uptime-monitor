// Uptime Monitor screenshots via CDP.
// Data is managed through the API (deterministic); the browser only renders.
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { mkdir, writeFile } from "node:fs/promises";

const PORT = 5176;
const API = "http://localhost:3017";
const BIN = "/Users/aashishjha/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const CDP = 9376;
const OUT = "/Users/aashishjha/Desktop/Euron-code-projects/euron-uptime-monitor/docs/assets/screenshots/";
await mkdir(OUT, { recursive: true });

// --- reset: delete every existing site via the API ---
async function api(path, method = "GET", body) {
  const res = await fetch(API + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}
{
  const { sites } = await api("/api/state");
  for (const s of sites) await api(`/api/sites/${s.id}`, "DELETE");
}

const chrome = spawn(BIN, [
  `--remote-debugging-port=${CDP}`,
  `--user-data-dir=/tmp/um-shots-${Date.now()}`,
  "--no-first-run", "--headless=new", "--force-color-profile=srgb",
  "--window-size=1280,900",
  `http://localhost:${PORT}/`,
], { stdio: "ignore" });

let page;
for (let i = 0; i < 40; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
    page = list.find((t) => t.type === "page" && t.url.includes("5176"));
    if (page) break;
  } catch {}
  await sleep(250);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise((res) => {
  const i = ++id;
  pending.set(i, res);
  ws.send(JSON.stringify({ id: i, method, params }));
});
const ev = async (expr) =>
  (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send("Runtime.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 2, mobile: false });

async function save(name) {
  await sleep(700);
  const r = await send("Page.captureScreenshot", { format: "png" });
  if (r.result?.data) {
    await writeFile(`${OUT}${name}.png`, Buffer.from(r.result.data, "base64"));
    console.log("saved", name);
  }
}

for (let i = 0; i < 30; i++) {
  if (await ev(`document.querySelector("h1") !== null`)) break;
  await sleep(300);
}
// wait until the page reflects the empty state
for (let i = 0; i < 30; i++) {
  if (await ev(`document.body.textContent.includes("No sites yet")`)) break;
  await sleep(300);
}
await ev(`window.scrollTo(0, 0)`);
await save("01-empty");

// --- add three sites via the API ---
await api("/api/sites", "POST", { name: "Example", url: "example.com", intervalSec: 15 });
await api("/api/sites", "POST", { name: "GitHub", url: "github.com", intervalSec: 60 });
await api("/api/sites", "POST", { name: "Broken Site", url: "https://this-host-does-not-exist-xyz.invalid", intervalSec: 15 });

// wait for several check cycles so sparklines fill and Broken Site shows down/degraded
await sleep(12_000);
// wait until the page shows the mixed states
for (let i = 0; i < 30; i++) {
  const txt = await ev(`document.body.textContent`);
  if (txt.includes("0.0% uptime") && txt.includes("100.0% uptime")) break;
  await sleep(500);
}
await ev(`window.scrollTo(0, 0)`);
await save("02-monitoring");

ws.close();
chrome.kill();
process.exit(0);