// God of Chaos vs God of Balance (both hard bots, 1v1): node tools/god-vs-god.mjs [matches=60]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createGame } = require("../src/sim.js");
const M = Number(process.argv[2] || 60);
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let chaos = 0, draws = 0;
for (let k = 0; k < M; k += 1) {
  const swap = k % 2 === 1, ids = swap ? ["balance", "chaos"] : ["chaos", "balance"];
  const g = createGame({ fighters: ids.map((c, t) => ({ classId: c, team: t, bot: "hard" })), random: rng(500 + k * 31) });
  for (let f = 0; f < 60 * 900 && g.state.matchWinner === null; f += 1) g.step(1 / 60);
  const w = g.state.matchWinner;
  if (w === null || w < 0) draws += 1; else if (ids[w] === "chaos") chaos += 1;
}
console.log(`chaos vs balance (hard 1v1): chaos wins ${Math.round(chaos / M * 100)}%, balance ${Math.round((M - chaos - draws) / M * 100)}%, unfinished ${draws}`);
