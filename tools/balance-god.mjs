// The hidden god vs two bots: node tools/balance-god.mjs [godLevel=easy] [foeLevel=hard] [matchesPerPair=1]
// Goal: an easy-bot god beats a team of two hard bots (any classes) most of the time.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createGame, CLASS_IDS, SECRET_ID } = require("../src/sim.js");
const GOD = process.argv[2] || "easy", FOE = process.argv[3] || "hard", N = Number(process.argv[4] || 1);
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let wins = 0, games = 0, hpLeft = 0;
const per = {};
for (let a = 0; a < CLASS_IDS.length; a += 1) for (let b = a; b < CLASS_IDS.length; b += 1) for (let k = 0; k < N; k += 1) {
  const fighters = [{ classId: SECRET_ID, team: 0, bot: GOD }, { classId: CLASS_IDS[a], team: 1, bot: FOE }, { classId: CLASS_IDS[b], team: 1, bot: FOE }];
  const g = createGame({ fighters, random: rng(1000 + a * 97 + b * 13 + k * 7) });
  let w = -2;
  for (let f = 0; f < 60 * 900; f += 1) { g.step(1 / 60); if (g.state.matchWinner !== null) { w = g.state.matchWinner; break; } }
  games += 1;
  const won = w === 0;
  if (won) { wins += 1; hpLeft += g.state.players[0].health / g.state.players[0].maxHealth; }
  for (const c of [CLASS_IDS[a], CLASS_IDS[b]]) { per[c] = per[c] || [0, 0]; per[c][1] += 1; if (!won) per[c][0] += 1; }
}
console.log(`god(${GOD}) vs 2×${FOE}: god wins ${Math.round(wins / games * 100)}% of ${games} (avg hp left when winning ${Math.round(hpLeft / Math.max(1, wins) * 100)}%)`);
console.log("foe team win% containing: " + Object.entries(per).map(([c, [l, n]]) => `${c} ${Math.round(l / n * 100)}`).join(", "));
