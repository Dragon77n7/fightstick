// Stick-Clash online server — no dependencies (Node 18+). Serves dist/index.html and runs the rooms authoritatively.
//   node server/server.js            (PORT env, default 8080)
// Endpoints: GET /  (the game) · GET /api/rooms (open rooms) · GET /health · WebSocket /ws
"use strict";
const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { createRoom } = require("../src/room.js");

const PORT = Number(process.env.PORT) || 8080;
const MAX_ROOMS = 200, MAX_PER_ROOM = 12, MAX_MSG = 4096, MAX_RATE = 150; // msgs per second per client
const DIST = path.join(__dirname, "..", "dist", "index.html");

// ---------- static page (cached, gzip) ----------
let page = null;
function loadPage() {
  try {
    const raw = fs.readFileSync(DIST);
    page = { raw, gz: zlib.gzipSync(raw, { level: 9 }), etag: '"' + crypto.createHash("sha1").update(raw).digest("hex").slice(0, 16) + '"' };
  } catch { page = null; }
}
loadPage();
fs.watchFile(DIST, { interval: 2000 }, loadPage);

// ---------- rooms ----------
const rooms = new Map(); // code -> { room, sockets: Map(id -> client) }
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newCode() {
  for (;;) { let c = ""; for (let i = 0; i < 4; i += 1) c += ALPHA[crypto.randomInt(ALPHA.length)]; if (!rooms.has(c)) return c; }
}
// numbers in snapshots are rounded to keep packets small
const round = (k, v) => (typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v);
// players/projectiles/rikas: drop 0 / false / null fields (the client restores them), drop server-only fields
function strip(o, skip) {
  const out = {};
  for (const k in o) { const v = o[k]; if ((v === 0 && k !== "grabbedBy") || v === false || v === null || (skip && skip.includes(k))) continue; out[k] = v; }
  return out;
}
const PR_SKIP = ["hitIds", "home", "tick", "splash", "pierce", "sureHit", "knock", "technique", "damage"];
function compact(st) {
  return Object.assign({}, st, { players: st.players.map((p) => strip(p)), projectiles: st.projectiles.map((p) => strip(p, PR_SKIP)), rikas: st.rikas.map((r) => strip(r)) });
}
function makeRoom() {
  const code = newCode();
  const entry = { code, sockets: new Map(), created: Date.now() };
  let lastMsg = null, lastStr = "";
  entry.room = createRoom({
    code,
    send(id, msg) {
      const c = entry.sockets.get(id);
      if (!c) return;
      if (msg !== lastMsg) { lastMsg = msg; lastStr = msg.t === "tick" ? JSON.stringify({ t: "tick", s: compact(msg.s), ev: msg.ev, z: 1 }, round) : JSON.stringify(msg); }
      if (msg.t === "tick" && c.sock.writableLength > 256 * 1024) return; // slow client: drop this snapshot
      wsSend(c.sock, lastStr);
    },
  });
  rooms.set(code, entry);
  return entry;
}
function dropClient(c) {
  const e = c.roomEntry;
  if (!e) return;
  c.roomEntry = null;
  e.sockets.delete(c.id);
  e.room.leave(c.id);
  if (!e.sockets.size) rooms.delete(e.code);
}

// game loop: 60 steps/s, snapshots at 30 Hz
let last = process.hrtime.bigint(), acc = 0;
setInterval(() => {
  const now = process.hrtime.bigint();
  acc = Math.min(acc + Number(now - last) / 1e9, 0.25); last = now;
  while (acc >= 1 / 60) {
    acc -= 1 / 60;
    for (const e of rooms.values()) {
      try { e.room.step(1 / 60, 2); } catch (err) { console.error("room", e.code, err); }
    }
  }
}, 4);

// ---------- HTTP ----------
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/health") { res.writeHead(200, { "content-type": "text/plain" }); res.end("ok"); return; }
  if (url.pathname === "/api/rooms") {
    const list = [...rooms.values()].map((e) => {
      const info = e.room.info();
      return { code: e.code, host: info.clients.find((c) => c.id === info.host)?.name || "?", players: info.slots.filter((s) => s.kind === "human").length,
        spectators: info.clients.filter((c) => c.slot < 0).length, inMatch: info.inMatch };
    }).slice(0, 50);
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*" });
    res.end(JSON.stringify(list));
    return;
  }
  if (url.pathname === "/" || url.pathname === "/index.html") {
    if (!page) { res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }); res.end("Brak dist/index.html — uruchom: node tools/build.mjs"); return; }
    if (req.headers["if-none-match"] === page.etag) { res.writeHead(304); res.end(); return; }
    const gz = /\bgzip\b/.test(req.headers["accept-encoding"] || "");
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", etag: page.etag, "cache-control": "no-cache", ...(gz ? { "content-encoding": "gzip" } : {}) });
    res.end(gz ? page.gz : page.raw);
    return;
  }
  res.writeHead(404, { "content-type": "text/plain" }); res.end("not found");
});

// ---------- minimal WebSocket (RFC 6455, text frames) ----------
function wsSend(sock, str) {
  if (sock.destroyed) return;
  const data = Buffer.from(str);
  const n = data.length;
  let head;
  if (n < 126) { head = Buffer.alloc(2); head[1] = n; }
  else if (n < 65536) { head = Buffer.alloc(4); head[1] = 126; head.writeUInt16BE(n, 2); }
  else { head = Buffer.alloc(10); head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  head[0] = 0x81;
  sock.write(Buffer.concat([head, data]));
}
function wsControl(sock, op, payload = Buffer.alloc(0)) {
  if (sock.destroyed) return;
  sock.write(Buffer.concat([Buffer.from([0x80 | op, payload.length]), payload]));
}
let nextClient = 1;
server.on("upgrade", (req, sock) => {
  const url = new URL(req.url, "http://x");
  const key = req.headers["sec-websocket-key"];
  if (url.pathname !== "/ws" || !key || req.headers.upgrade?.toLowerCase() !== "websocket") { sock.destroy(); return; }
  const accept = crypto.createHash("sha1").update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  sock.setNoDelay(true);
  const c = { id: "c" + nextClient++, sock, roomEntry: null, rate: 0, rateT: Date.now(), alive: Date.now() };
  let buf = Buffer.alloc(0), frag = [];
  sock.on("data", (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    if (buf.length > 64 * 1024) { sock.destroy(); return; }
    for (;;) {
      if (buf.length < 2) return;
      const fin = buf[0] & 0x80, op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (!masked || len > MAX_MSG) { sock.destroy(); return; }
      if (buf.length < off + 4 + len) return;
      const mask = buf.subarray(off, off + 4);
      const data = Buffer.from(buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < data.length; i += 1) data[i] ^= mask[i & 3];
      buf = buf.subarray(off + 4 + len);
      if (op === 8) { wsControl(sock, 8); sock.end(); return; }
      if (op === 9) { wsControl(sock, 10, data.subarray(0, 125)); continue; }
      if (op === 10) continue;
      if (op === 1 || op === 0) {
        frag.push(data);
        if (!fin) continue;
        const text = Buffer.concat(frag).toString("utf8"); frag = [];
        onText(c, text);
      }
    }
  });
  const bye = () => dropClient(c);
  sock.on("close", bye);
  sock.on("error", bye);
  sock.on("end", bye);
});
function onText(c, text) {
  const now = Date.now();
  c.alive = now;
  if (now - c.rateT > 1000) { c.rate = 0; c.rateT = now; }
  if (++c.rate > MAX_RATE) return;
  let m;
  try { m = JSON.parse(text); } catch { return; }
  if (!m || typeof m !== "object") return;
  if (m.t === "ping") { wsSend(c.sock, JSON.stringify({ t: "pong", at: m.at })); return; }
  if (m.t === "hello") {
    if (c.roomEntry) return;
    let e;
    if (m.create || !m.room) {
      if (rooms.size >= MAX_ROOMS) { wsSend(c.sock, JSON.stringify({ t: "error", text: "Serwer jest pełny — spróbuj później.", fatal: true })); return; }
      e = makeRoom();
    } else {
      e = rooms.get(String(m.room).toUpperCase().slice(0, 6));
      if (!e) { wsSend(c.sock, JSON.stringify({ t: "error", text: "Nie ma pokoju o takim kodzie.", fatal: true })); return; }
      if (e.sockets.size >= MAX_PER_ROOM) { wsSend(c.sock, JSON.stringify({ t: "error", text: "Pokój jest pełny.", fatal: true })); return; }
    }
    c.roomEntry = e;
    e.sockets.set(c.id, c);
    e.room.join(c.id, m.name);
    return;
  }
  if (c.roomEntry) c.roomEntry.room.message(c.id, m);
}
// drop silent connections
setInterval(() => {
  const now = Date.now();
  for (const e of rooms.values()) for (const c of e.sockets.values()) if (now - c.alive > 30000) c.sock.destroy();
}, 10000);

server.listen(PORT, () => console.log(`Stick Clash server: http://localhost:${PORT}  (rooms: /api/rooms)`));
