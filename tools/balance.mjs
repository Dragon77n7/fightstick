// Bot-vs-bot balance run: node tools/balance.mjs [matchesPerPair] [level] [mode]
// mode: 1v1 (class table, default) | 2v2 | ffa4 | ffa3 | 2v1
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createGame, CLASS_IDS } = require("../src/sim.js");

const N = Number(process.argv[2] || 40);
const LEVEL = process.argv[3] || "normal";
const MODE = process.argv[4] || "1v1";
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function play(fighters, seed) {
  const g = createGame({ fighters: fighters.map((f) => ({ ...f, bot: f.bot || LEVEL })), random: rng(seed) });
  const evCount = {};
  for (let f = 0; f < 60 * 900; f += 1) {
    const ev = g.step(1 / 60);
    for (const e of ev) evCount[e.type] = (evCount[e.type] || 0) + 1;
    for (const p of g.state.players) if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z) || !Number.isFinite(p.health)) throw new Error(`NaN ${p.classId} ${JSON.stringify(p)}`);
    if (g.state.matchWinner !== null) return { winner: g.state.matchWinner, stats: g.stats, evCount };
  }
  return { winner: -2, stats: g.stats, evCount };
}

const evTotals = {}, roundTimes = [], dmgBy = {};
let timeouts = 0;
const add = (r, fighters) => {
  for (const [t, c] of Object.entries(r.evCount)) evTotals[t] = (evTotals[t] || 0) + c;
  roundTimes.push(...r.stats.roundTimes);
  fighters.forEach((f, s) => { dmgBy[f.classId] ||= {}; for (const [src, v] of Object.entries(r.stats.dmg[s])) dmgBy[f.classId][src] = (dmgBy[f.classId][src] || 0) + v; });
  if (r.winner === -2) timeouts += 1;
};

if (MODE === "1v1") {
  const table = {};
  for (const a of CLASS_IDS) for (const b of CLASS_IDS) {
    let w = 0;
    for (let k = 0; k < N; k += 1) {
      const flip = k % 2 === 1;
      const fighters = flip ? [{ classId: b, team: 0 }, { classId: a, team: 1 }] : [{ classId: a, team: 0 }, { classId: b, team: 1 }];
      const r = play(fighters, 1000 + k * 7 + a.length * 31 + b.length);
      add(r, fighters);
      if (r.winner >= 0 && (r.winner === 0) !== flip) w += 1;
    }
    (table[a] ||= {})[b] = Math.round((w / N) * 100);
  }
  console.log(`level=${LEVEL}, ${N} matches per pair, timeouts=${timeouts}`);
  console.log("          " + CLASS_IDS.map((c) => c.padStart(8)).join(""));
  for (const a of CLASS_IDS) {
    const avg = Math.round(CLASS_IDS.filter((b) => b !== a).reduce((s, b) => s + table[a][b], 0) / (CLASS_IDS.length - 1));
    console.log(a.padEnd(10) + CLASS_IDS.map((b) => String(table[a][b]).padStart(8)).join("") + `   avg ${avg}%`);
  }
} else {
  const teamsOf = { "2v2": [0, 0, 1, 1], ffa4: [0, 1, 2, 3], ffa3: [0, 1, 2], "2v1": [0, 0, 1] }[MODE];
  const wins = Object.fromEntries(CLASS_IDS.map((c) => [c, [0, 0]]));
  for (let k = 0; k < N; k += 1) {
    const r0 = rng(77 + k);
    const fighters = teamsOf.map((team) => ({ classId: CLASS_IDS[Math.floor(r0() * CLASS_IDS.length)], team }));
    const r = play(fighters, 5000 + k);
    add(r, fighters);
    fighters.forEach((f) => { wins[f.classId][1] += 1; if (f.team === r.winner) wins[f.classId][0] += 1; });
  }
  console.log(`mode=${MODE} level=${LEVEL}, ${N} matches, timeouts=${timeouts}`);
  for (const [c, [w, n]] of Object.entries(wins)) console.log(c.padEnd(9), `win ${Math.round(w / Math.max(1, n) * 100)}% of ${n} appearances`);
}
roundTimes.sort((x, y) => x - y);
if (roundTimes.length) console.log(`round length: median ${roundTimes[roundTimes.length >> 1].toFixed(1)}s, p10 ${roundTimes[Math.floor(roundTimes.length * 0.1)].toFixed(1)}s, p90 ${roundTimes[Math.floor(roundTimes.length * 0.9)].toFixed(1)}s`);
for (const [c, m] of Object.entries(dmgBy)) {
  const tot = Object.values(m).reduce((s, v) => s + v, 0) || 1;
  console.log(c.padEnd(8), Object.entries(m).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, v]) => `${k} ${Math.round(v / tot * 100)}%`).join(", "));
}
console.log("events:", Object.entries(evTotals).filter(([t]) => /domain|clash|jackpot|rct|copy|blackFlash|awaken|timeUp|ko|speech|blink|barrage|web|slam/i.test(t)).map(([t, c]) => `${t}:${c}`).join(" "));
