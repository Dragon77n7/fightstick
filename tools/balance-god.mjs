// A hidden god vs a team of bots: node tools/balance-god.mjs [god=chaos|balance|both] [godLevel=hard] [foeLevel=hard] [foes=2] [matches=40]
// Goal: a hard god beats 2 hard bots easily (~85%+) and 3 hard bots ~60%.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createGame, CLASS_IDS, SECRET_IDS } = require("../src/sim.js");
const GODS = !process.argv[2] || process.argv[2] === "both" ? SECRET_IDS : [process.argv[2]];
const GOD = process.argv[3] || "hard", FOE = process.argv[4] || "hard", NF = Number(process.argv[5] || 2), M = Number(process.argv[6] || 40);
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
for (const god of GODS) {
  let wins = 0, games = 0, hpLeft = 0, time = 0;
  const per = {};
  for (let k = 0; k < M; k += 1) {
    const r = rng(7000 + k * 131);
    const foes = Array.from({ length: NF }, () => CLASS_IDS[Math.floor(r() * CLASS_IDS.length)]);
    const fighters = [{ classId: god, team: 0, bot: GOD }].concat(foes.map((c) => ({ classId: c, team: 1, bot: FOE })));
    const g = createGame({ fighters, random: rng(1000 + k * 97) });
    let w = -2, f = 0;
    for (; f < 60 * 900; f += 1) { g.step(1 / 60); if (g.state.matchWinner !== null) { w = g.state.matchWinner; break; } }
    games += 1; time += f / 60;
    const won = w === 0;
    if (won) { wins += 1; hpLeft += g.state.players[0].health / g.state.players[0].maxHealth; }
    for (const c of foes) { per[c] = per[c] || [0, 0]; per[c][1] += 1; if (!won) per[c][0] += 1; }
  }
  console.log(`${god}(${GOD}) vs ${NF}×${FOE}: god wins ${Math.round(wins / games * 100)}% of ${games} (hp left when winning ${Math.round(hpLeft / Math.max(1, wins) * 100)}%, avg match ${Math.round(time / games)} s)`);
  console.log("  foe team win% containing: " + Object.entries(per).sort().map(([c, [l, n]]) => `${c} ${Math.round(l / n * 100)}`).join(", "));
}
