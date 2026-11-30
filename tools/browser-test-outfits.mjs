// Screenshots of every fighter outfit: SC_CODE=<code> node tools/browser-test-outfits.mjs <outDir>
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
await ev(`window.StickBook.close()`);
if (process.env.SC_CODE) { await click("#btn-settings"); await ev(`document.querySelector('#set-secret').value = ${JSON.stringify(process.env.SC_CODE)}`); await click("#set-secret-btn"); await sleep(1500); await ev(`document.querySelector('#settings [data-back]').click()`); }
const groups = [["duelist", "gojo", "yuta", "hakari"], ["itadori", "megumi", "jogo", "mahito"], ["todo", "nanami", "choso", "higuruma"], ["chaos", "gojo", "nanami", "itadori"]];
await click("#btn-offline"); await sleep(500);
for (let gi = 0; gi < groups.length; gi += 1) {
  await click('[data-preset="ffa4"]'); await sleep(200);
  await ev(`(()=>{const net=window.__sc.net; for(let i=0;i<4;i++){ const s=net.room.info().slots[i]; if(s.kind==='empty') net.send({t:'slotKind',slot:i,kind:'bot'}); }})()`); await sleep(200);
  for (let i = 0; i < 4; i += 1) { await ev(`window.__sc.net.send({t:'cfg',slot:${i},classId:${JSON.stringify(groups[gi][i])}})`); await sleep(80); }
  if (gi === 0) await shot("o0-room.png");
  await click("#btn-start");
  await sleep(3400); await shot(`o${gi + 1}-a.png`);
  await sleep(2500); await shot(`o${gi + 1}-b.png`);
  await ev(`window.__sc.net.send({t:'toLobby'})`); await sleep(600);
}
await ev(`window.StickBook.open('nanami')`); await sleep(200); await shot("o9-book.png");
console.log("errors:", errors.length ? errors.slice(0, 10) : "none");
ws.close(); browser.kill(); process.exit(0);
