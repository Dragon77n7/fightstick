// Headless Edge test of the hidden fighter: SC_CODE=<code> node tools/browser-test-secret.mjs <outDir>
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
const out = resolve(process.argv[2] || "shots");
const URL0 = process.argv[3] || "file:///" + resolve("dist/index.html").split(String.fromCharCode(92)).join("/");
mkdirSync(out, { recursive: true });
const PORT = 9363;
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
const report = {};
await ev(`window.StickBook.close()`);
// locked: the hidden fighter is not offered
await click("#btn-offline"); await sleep(500);
report.lockedButtons = await ev(`document.querySelectorAll('[data-act="class"][data-v="chaos"]').length`);
await click("#btn-room-leave"); await sleep(300);
// enter the code in the settings
await click("#btn-settings"); await sleep(200);
await ev(`document.querySelector('#set-secret').value = "0000000000"`); await click("#set-secret-btn"); await sleep(1500);
report.wrongMsg = await ev(`document.querySelector('#set-secret-msg').textContent`);
await ev(`document.querySelector('#set-secret').value = ${JSON.stringify(process.env.SC_CODE || "")}`); await click("#set-secret-btn"); await sleep(1500);
report.okMsg = await ev(`document.querySelector('#set-secret-msg').textContent`);
await shot("s1-settings.png");
await ev(`document.querySelector('#settings [data-back]').click()`); await sleep(200);
await click("#btn-offline"); await sleep(600);
await click('[data-preset="2v1"]'); await sleep(200);
report.unlockedButtons = await ev(`document.querySelectorAll('[data-act="class"][data-v="chaos"]').length`);
// slot 0 = me (god), slot 1 teammate bot -> put me alone vs two hard bots
await ev(`document.querySelector('[data-act="class"][data-slot="0"][data-v="chaos"]').click()`); await sleep(200);
await shot("s2-room.png");
report.mySlotClass = await ev(`window.__sc.net.room.info().slots[0].classId`);
await ev(`document.querySelector('[data-act="class"][data-slot="1"][data-v="chaos"]')?.click()`); await sleep(200);
report.botSlotClass = await ev(`window.__sc.net.room.info().slots[1].classId`);
await click("#btn-start");
for (let t = 0; t < 80; t += 1) { if ((await ev(`${S}?.phase`)) === "fighting") break; await sleep(100); }
await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 640, y: 360 });
await tap("KeyX"); await sleep(400);
await tap("KeyR"); await sleep(500); await shot("s3-laser.png");
await key("Space", "keyDown"); await sleep(900); await shot("s4-fly.png"); await key("Space", "keyUp");
report.flyingY = await ev(`${S}.players[0].y`);
await tap("KeyQ"); await sleep(150); await shot("s5-tele.png");
await tap("KeyE"); await sleep(150); await shot("s6-flash.png");
await ev(`window.__sc.net.room.game.state.players[0].domainCooldown = 0`);
await tap("KeyF"); await sleep(2800); await shot("s7-domain.png");
await sleep(4000); await shot("s8-later.png");
report.book = await ev(`(()=>{window.StickBook.open('chaos'); return document.querySelector('#book .bk-page h2')?.textContent})()`);
await shot("s9-book.png");
report.state = await ev(`(()=>{const s=${S};return {phase:s.phase, players:s.players.map(p=>p.name+':'+p.classId+':'+Math.round(p.health)), zombies:s.rikas.length}})()`);
console.log(JSON.stringify(report, null, 1));
console.log("errors:", errors.length ? errors.slice(0, 10) : "none");
ws.close(); browser.kill(); process.exit(0);
