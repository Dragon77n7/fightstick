// Damage sources of a god vs N hard bots: node tools/god-diag.mjs chaos 3 20
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createGame, CLASS_IDS } = require("../src/sim.js");
const god = process.argv[2] || "chaos", NF = Number(process.argv[3] || 3), M = Number(process.argv[4] || 20);
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const src = {}, taken = {}, evc = {};
let rounds = 0, fly = 0, frames = 0;
for (let k = 0; k < M; k += 1) {
  const r = rng(7000 + k * 131);
  const fighters = [{ classId: god, team: 0, bot: "hard" }].concat(Array.from({ length: NF }, () => ({ classId: CLASS_IDS[Math.floor(r() * 12)], team: 1, bot: "hard" })));
  const g = createGame({ fighters, random: rng(1000 + k * 97) });
  for (let f = 0; f < 60 * 900 && g.state.matchWinner === null; f += 1) {
    const ev = g.step(1 / 60);
    for (const e of ev) { evc[e.type] = (evc[e.type] || 0) + 1; if (e.type === "hit" && e.target === 0) { const c = g.state.players[e.player]?.classId || "?"; taken[c] = (taken[c] || 0) + e.dmg; } }
    if (g.state.phase === "fighting") { frames += 1; if (!g.state.players[0].onGround) fly += 1; }
  }
  rounds += g.state.round;
  for (const [s, v] of Object.entries(g.stats.dmg[0])) src[s] = (src[s] || 0) + v;
}
const fmt = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v / rounds)}`).join(", ");
console.log(`${god} vs ${NF}: per round dealt: ${fmt(src)}`);
console.log(`taken (hit events) per round by class: ${fmt(taken)}`);
console.log(`airborne ${Math.round(fly / frames * 100)}%`);
console.log("events/round: " + ["popup", "popupClosed", "freeze", "wallUp", "wallBlock", "chaosLaserStart", "arenaBreak", "voidFall", "hazardFire", "domainStart", "markTele", "markSet", "golemSummon", "rctHealed", "eyeLaser"].map((k) => `${k} ${((evc[k] || 0) / rounds).toFixed(1)}`).join(", "));
