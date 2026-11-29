// Headless Edge test of dist/index.html: node tools/browser-test.mjs <outDir> [url]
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
async function fight(tag, setup) {
  await setup();
  await sleep(200);
  if (tag === "2v2") await shot("3-room-2v2.png");
  await click("#btn-start");
  await waitPhase("fighting");
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 640, y: 360 });
  await key("KeyW", "keyDown"); await sleep(600); await key("KeyW", "keyUp");
  for (const k of ["KeyE", "KeyQ", "KeyX"]) { await tap(k); await sleep(250); }
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: 640, y: 360, button: "left", clickCount: 1 }); await sleep(700);
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 640, y: 360, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: 640, y: 360, button: "right", clickCount: 1 }); await sleep(80);
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 640, y: 360, button: "right", clickCount: 1 });
  await tap("KeyR"); await sleep(900);
  await shot(`4-fight-${tag}.png`);
  // force RCT: hurt self a bit, press H, then press H in the zone
  await ev(`(()=>{const g=window.__sc.net.room.game; const p=g.state.players[0]; p.health=Math.max(30,p.health-60); p.rctCooldown=0;})()`);
  await tap("KeyH"); await sleep(120);
  const rct = await ev(`JSON.stringify(window.__sc.net.room.game.state.players[0].rct)`);
  await shot(`5-rct-${tag}.png`);
  let healed = "no rct";
  if (rct && rct !== "null") {
    const r = JSON.parse(rct);
    const hp0 = await ev(`window.__sc.net.room.game.state.players[0].health`);
    for (let t = 0; t < 200; t += 1) { const e = await ev(`window.__sc.net.room.game.state.players[0].rct?.elapsed ?? 99`); if (e / r.dur >= r.zone + r.w * 0.4) break; await sleep(8); }
    await tap("KeyH", 30); await sleep(100);
    const hp1 = await ev(`window.__sc.net.room.game.state.players[0].health`);
    healed = `${Math.round(hp0)} -> ${Math.round(hp1)}`;
  }
  await ev(`(()=>{const g=window.__sc.net.room.game; g.state.players[0].awak=99; })()`);
  await sleep(300);
  await tap("KeyF"); await sleep(700); await shot(`6-domain-${tag}.png`);
  await sleep(2500); await shot(`7-domain-active-${tag}.png`);
  report[tag] = { ...(await ev(`(()=>{const s=${S};return {phase:s.phase, players:s.players.map(p=>p.name+':'+p.classId+':t'+p.team+':'+Math.round(p.health)+(p.awakTime>0?':AWAKE':'')), domain:s.domain&&s.domain.type}})()`)), rctHeal: healed };
  await tap("Escape"); await sleep(200); await shot(`8-pause-${tag}.png`);
  await click("#pause-end"); await sleep(500);
}
await fight("1v1", async () => { await click('[data-preset="1v1"]'); await sleep(100); await ev(`document.querySelector('[data-act="class"][data-slot="0"][data-v="gojo"]').click()`); });
await fight("2v2", async () => { await click('[data-preset="2v2"]'); await sleep(100); await ev(`document.querySelector('[data-act="class"][data-slot="0"][data-v="duelist"]').click()`); });
await fight("ffa4", async () => { await click('[data-preset="ffa4"]'); await sleep(100); await ev(`document.querySelector('[data-act="class"][data-slot="0"][data-v="yuta"]').click()`); });
// watch bots: spectator mode, let a match finish
await click("#btn-allbots"); await sleep(200);
await shot("9-room-watch.png");
await click("#btn-start"); await waitPhase("fighting");
await sleep(5000); await shot("10-spectate.png");
await tap("KeyV"); await sleep(1500); await shot("11-spectate-arena.png");
await ev(`window.__sc.net.room.game.state.players.forEach((p,i)=>{ if(i>0) p.health=1; })`);
for (let k = 0; k < 120; k += 1) { if (await ev(`!document.querySelector('#results').classList.contains('hidden')`)) break; await ev(`window.__sc.net.room.game.state.players.forEach((p,i)=>{ if(i>0 && !p.dead) p.health=Math.min(p.health,1); })`); await sleep(500); }
await sleep(500); await shot("12-results.png");
report.watch = await ev(`({camMode: window.__sc.camMode, results: document.querySelector('#results-title').textContent, table: document.querySelectorAll('#results-table tr').length})`);
console.log(JSON.stringify(report, null, 1));
console.log("errors:", errors.length ? errors.slice(0, 10) : "none");
ws.close(); browser.kill(); process.exit(0);
