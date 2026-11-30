// Headless Edge test of the book + the 4 new fighters: node tools/browser-test-book.mjs <outDir>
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
report.bookAutoOpen = await ev(`window.StickBook.isOpen`);
await shot("b1-book-intro.png");
await click('#book [data-p="g3"]'); await sleep(200); await shot("b2-book-domains.png");
for (const id of ["todo", "nanami", "choso", "higuruma", "gojo"]) { await click(`#book .bk-toc [data-p="${id}"]`); await sleep(150); await shot(`b3-book-${id}.png`); }
await tap("ArrowRight"); await sleep(100);
report.pageAfterArrow = await ev(`document.querySelector('#book .bk-nav span').textContent`);
report.pages = await ev(`document.querySelectorAll('#book .bk-toc button').length`);
report.skillRows = await ev(`(()=>{const out={}; for (const c of window.StickBook.CLASSES) out[c.id]=c.skills.length; return out;})()`);
report.undefinedInBook = await ev(`(()=>{const bad=[]; for(const b of document.querySelectorAll('#book .bk-toc button')){b.click(); const t=document.querySelector('#book .bk-page').textContent; if(/undefined|NaN/.test(t)) bad.push(b.dataset.p);} return bad;})()`);
await tap("Escape"); await sleep(150);
report.closedByEsc = !(await ev(`window.StickBook.isOpen`));
await shot("b4-menu.png");
// mobile layout of the book
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 800, deviceScaleFactor: 1, mobile: true });
await click(".btn-book"); await sleep(200); await click('#book .bk-toc [data-p="higuruma"]'); await sleep(150); await shot("b5-book-mobile.png");
report.mobileOverflow = await ev(`document.documentElement.scrollWidth > innerWidth`);
await tap("Escape");
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
// a 2v2 with the four new fighters
async function waitPhase(p, max = 8000) { for (let t = 0; t < max; t += 100) { if ((await ev(`${S}?.phase`)) === p) return true; await sleep(100); } return false; }
await click("#btn-offline"); await sleep(400);
await click('[data-preset="2v2"]'); await sleep(150);
const cls = ["todo", "nanami", "choso", "higuruma"];
for (let i = 0; i < 4; i += 1) { await ev(`document.querySelector('[data-act="class"][data-slot="${i}"][data-v="${cls[i]}"]').click()`); await sleep(120); }
await shot("b6-room-new.png");
await click("#btn-start");
report.fighting = await waitPhase("fighting");
await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 640, y: 360 });
await key("KeyW", "keyDown"); await sleep(500); await key("KeyW", "keyUp");
for (const k of ["KeyQ", "KeyE", "KeyR", "KeyX"]) { await tap(k); await sleep(300); }
await sleep(400); await shot("b7-fight-todo.png");
await ev(`(()=>{const g=window.__sc.net.room.game; g.state.players[0].domainCooldown=0;})()`);
await tap("KeyF"); await sleep(3000); await shot("b8-domain-todo.png");
// watch the bots fight for a while
await sleep(6000); await shot("b9-fight-later.png");
report.state = await ev(`(()=>{const s=${S};return {phase:s.phase, players:s.players.map(p=>p.name+':'+p.classId+':'+Math.round(p.health)), domain:s.domain&&s.domain.type}})()`);
console.log(JSON.stringify(report, null, 1));
console.log("errors:", errors.length ? errors.slice(0, 10) : "none");
ws.close(); browser.kill(); process.exit(0);
