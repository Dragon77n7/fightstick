// Headless Edge test of multi-domain clashes and the new fighters: node tools/browser-test-domains.mjs <outDir>
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
const out = resolve(process.argv[2] || "shots");
const URL0 = process.argv[3] || "file:///" + resolve("dist/index.html").split(String.fromCharCode(92)).join("/");
mkdirSync(out, { recursive: true });
const PORT = 9361;
const browser = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(out, "profile")}`,
  "--window-size=1280,720", "--mute-audio", "--no-first-run", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let k = 0; k < 50; k += 1) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pending = new Map(); const errors = [];
ws.addEventListener("message", ({ data }) => {
  const m = JSON.parse(data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value || a.description).join(" "));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true }); if (r.result?.exceptionDetails) errors.push("eval: " + expr.slice(0, 60) + " " + r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
const shot = async (name) => { const r = await send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(out, name), Buffer.from(r.result.data, "base64")); };
const key = (code, type) => send("Input.dispatchKeyEvent", { type, code, key: code.replace("Key", "").toLowerCase(), windowsVirtualKeyCode: code.startsWith("Key") ? code.charCodeAt(3) : code === "Space" ? 32 : 16 });
const tap = async (code, hold = 60) => { await key(code, "keyDown"); await sleep(hold); await key(code, "keyUp"); };
const click = (sel) => ev(`document.querySelector(${JSON.stringify(sel)}).click()`);
const S = "window.__sc.snap?.s";
await send("Runtime.enable"); await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: URL0 });
await sleep(1500);
await shot("1-menu.png");
await click("#btn-offline"); await sleep(400);
await shot("2-room.png");
const report = {};
async function waitPhase(p, max = 8000) { for (let t = 0; t < max; t += 100) { if ((await ev(`${S}?.phase`)) === p) return true; await sleep(100); } return false; }
const G = "window.__sc.net.room.game";
async function setup(preset, classes) {
  await click(`[data-preset="${preset}"]`); await sleep(150);
  for (let i = 0; i < classes.length; i += 1) { await ev(`document.querySelector('[data-act="class"][data-slot="${i}"][data-v="${classes[i]}"]')?.click()`); await sleep(80); }
  await sleep(200);
}
async function start() { await click("#btn-start"); await waitPhase("fighting"); await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 640, y: 360 }); }
async function end() { await tap("Escape"); await sleep(200); await click("#pause-end"); await sleep(600); }
const castAll = (idx) => ev(`(()=>{const g=${G}; for (const i of ${JSON.stringify(idx)}) { g.state.players[i].domainCooldown=0; g.state.players[i].burnout=false; g.input(i,{domain:true}); } })()`);
const releaseAll = (idx) => ev(`(()=>{const g=${G}; for (const i of ${JSON.stringify(idx)}) g.input(i,{domain:false}); })()`);
const dom = () => ev(`JSON.stringify((()=>{const d=${S}.domain; return d && {type:d.type, owners:d.owners, sides:d.sides&&d.sides.map(s=>s.players), casts:d.casts.length}})())`);

// 1) select screen with 8 classes
await setup("ffa4", ["itadori", "megumi", "jogo", "mahito"]);
await shot("20-room-8classes.png");
// 2) FFA4 of the new fighters: use abilities, then 4 domains at once
await start();
await sleep(1500);
await ev(`(()=>{const g=${G}; g.state.players.forEach(p=>{p.awak=70});})()`);
for (const k of ["KeyE", "KeyQ", "KeyR", "KeyX"]) { await tap(k); await sleep(350); }
await sleep(1200); await shot("21-new-fighters.png");
await castAll([0, 1, 2, 3]); await sleep(60); await releaseAll([0, 1, 2, 3]);
await sleep(500); await shot("22-four-casting.png");
report.casting4 = await dom();
await sleep(1500); await shot("23-four-way-clash.png");
report.clash4 = await dom();
await sleep(2000); await shot("24-four-way-clash-b.png");
await sleep(6000); report.after4 = await dom(); await shot("25-after-clash.png");
await end();
// 3) 2v2: teammates fuse their domains; then an enemy challenges -> team clash
await setup("2v2", ["jogo", "megumi", "gojo", "duelist"]);
await start(); await sleep(800);
await castAll([0, 1]); await sleep(60); await releaseAll([0, 1]);
await sleep(1800); await shot("26-fused-domain.png");
report.fused = await dom();
await castAll([2]); await sleep(60); await releaseAll([2]);
await sleep(1700); await shot("27-team-clash.png");
report.teamClash = await dom();
await end();
// 4) every new domain on its own
for (const c of ["itadori", "megumi", "jogo", "mahito"]) {
  await setup("1v1", [c, "hakari"]);
  await start(); await sleep(500);
  await castAll([0]); await sleep(60); await releaseAll([0]);
  await sleep(2600); await shot(`28-domain-${c}.png`);
  report["dom_" + c] = await dom();
  await end();
}
console.log(JSON.stringify(report, null, 1));
console.log("errors:", errors.length ? errors.slice(0, 10) : "none");
ws.close(); browser.kill(); process.exit(0);
