// Quick check for selected classes vs everyone: node tools/balance-new.mjs [matchesPerPair] [level] [class,class,...]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createGame, CLASS_IDS } = require("../src/sim.js");
const N = Number(process.argv[2] || 12), LEVEL = process.argv[3] || "normal";
const PICK = (process.argv[4] || "todo,nanami,choso,higuruma").split(",");
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function play(fighters, seed) {
  const g = createGame({ fighters: fighters.map((f) => ({ ...f, bot: LEVEL })), random: rng(seed) });
  for (let f = 0; f < 60 * 900; f += 1) { g.step(1 / 60); if (g.state.matchWinner !== null) return { w: g.state.matchWinner, st: g.stats }; }
  return { w: -2, st: g.stats };
}
for (const a of PICK) {
  const row = []; let sum = 0; const dmg = {};
  for (const b of CLASS_IDS) {
    let w = 0;
    for (let k = 0; k < N; k += 1) {
      const flip = k % 2 === 1;
      const f = flip ? [{ classId: b, team: 0 }, { classId: a, team: 1 }] : [{ classId: a, team: 0 }, { classId: b, team: 1 }];
      const r = play(f, 3000 + k * 13 + b.length * 7);
      if (r.w >= 0 && (r.w === 0) !== flip) w += 1;
      const s = flip ? 1 : 0; for (const [k2, v] of Object.entries(r.st.dmg[s])) dmg[k2] = (dmg[k2] || 0) + v;
    }
    const pct = Math.round(w / N * 100); row.push(`${b.slice(0, 5)} ${pct}`); if (b !== a) sum += pct;
  }
  const tot = Object.values(dmg).reduce((x, y) => x + y, 0) || 1;
  console.log(`${a.padEnd(9)} avg ${Math.round(sum / (CLASS_IDS.length - 1))}% | ${row.join(" ")}`);
  console.log("          " + Object.entries(dmg).sort((x, y) => y[1] - x[1]).slice(0, 7).map(([k2, v]) => `${k2} ${Math.round(v / tot * 100)}%`).join(", "));
}
