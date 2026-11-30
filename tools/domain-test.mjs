// Domain scenarios: node tools/domain-test.mjs
// 1) 4-way FFA: everybody casts -> 4-side clash with unstable-space pulses
// 2) 2v2: both teammates cast -> fused domain with two owners
// 3) 2v1: a pair against one -> team clash (scores of the pair add up)
// 4) clash in progress + third fighter jumps in
// 5) every class can open its own domain without errors
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createGame, CLASS_IDS } = require("../src/sim.js");

let fails = 0;
const check = (ok, msg) => { console.log(`${ok ? "OK  " : "FAIL"} ${msg}`); if (!ok) fails += 1; };
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
function game(fighters) {
  const g = createGame({ fighters: fighters.map((f, i) => ({ name: "P" + i, ...f })), random: rng(7) });
  const ev = [];
  const run = (sec) => { for (let k = 0; k < sec * 60; k += 1) ev.push(...g.step(1 / 60)); };
  run(3.2); // countdown
  for (const p of g.state.players) p.domainCooldown = 0;
  return { g, ev, run };
}
const cast = (g, i, ev) => { g.input(i, { domain: true }); const e = g.step(1 / 60); if (ev) ev.push(...e); g.input(i, { domain: false }); };

{ // 1
  const { g, ev, run } = game(["duelist", "gojo", "jogo", "mahito"].map((c, i) => ({ classId: c, team: i })));
  for (let i = 0; i < 4; i += 1) cast(g, i);
  check(g.state.domain?.type === "casting" && g.state.domain.casts.length === 4, "4 casters in one casting");
  run(1.5);
  const cs = ev.find((e) => e.type === "clashStart");
  check(cs && cs.sides === 4, `4-side clash started (sides=${cs?.sides})`);
  check(g.state.domain?.type === "clash" && g.state.domain.time > 5, "clash lasts longer with more sides");
  run(10);
  check(ev.some((e) => e.type === "domainChaos"), "unstable space pulses during 3+ clash");
  const w = ev.find((e) => e.type === "clashWin" || e.type === "clashTie");
  check(!!w, `clash resolved (${w?.type}${w?.beaten !== undefined ? ", beaten " + w.beaten : ""})`);
}
{ // 2
  const { g, ev, run } = game([{ classId: "duelist", team: 0 }, { classId: "jogo", team: 0 }, { classId: "gojo", team: 1 }, { classId: "hakari", team: 1 }]);
  cast(g, 0); cast(g, 1);
  run(1.5);
  check(ev.some((e) => e.type === "domainFusion"), "teammates fused their domains");
  check(g.state.domain?.type === "active" && g.state.domain.owners.length === 2, `fused domain has 2 owners (${g.state.domain?.owners})`);
  const hp0 = g.state.players[2].health + g.state.players[3].health;
  run(2);
  const hp1 = g.state.players[2].health + g.state.players[3].health;
  check(hp1 < hp0, `fused domain hurts both enemies (${hp0} -> ${hp1})`);
}
{ // 3
  const { g, ev, run } = game([{ classId: "megumi", team: 0 }, { classId: "itadori", team: 0 }, { classId: "gojo", team: 1 }]);
  cast(g, 2); cast(g, 0); cast(g, 1);
  run(1.5);
  const d = g.state.domain;
  check(d?.type === "clash" && d.sides.length === 2 && d.sides.some((s) => s.players.length === 2), "2-on-1 team clash");
  run(6);
  const w = ev.find((e) => e.type === "clashWin");
  check(w && w.team === 0 && w.players.length === 2, `the pair won (refine 8+10 > 16) and owns the domain together (${w?.players})`);
}
{ // 4
  const { g, ev, run } = game(["yuta", "hakari", "itadori"].map((c, i) => ({ classId: c, team: i })));
  cast(g, 0); cast(g, 1);
  run(1.5);
  check(g.state.domain?.type === "clash", "1v1 clash running");
  const t0 = g.state.domain.time;
  cast(g, 2, ev);
  check(ev.some((e) => e.type === "clashJoin") && g.state.domain.sides.length === 3 && g.state.domain.time > t0, "third fighter joined the clash");
}
{ // 5
  for (const c of CLASS_IDS) {
    const { g, ev, run } = game([{ classId: c, team: 0 }, { classId: "duelist", team: 1 }]);
    g.state.players[1].health = 9999; g.state.players[1].maxHealth = 9999;
    cast(g, 0);
    run(1.5);
    const ok = g.state.domain?.type === "active" && g.state.domain.owners[0] === 0;
    run(8);
    check(ok && (c === "higuruma" ? ev.some((e) => e.type === "verdict") : g.state.players[1].health < 9999 || c === "hakari" || c === "gojo" || c === "yuta"), `${c}: domain opens and works`);
  }
}
{ // 6: random chaos — many bot matches with domains spammed, no NaN / crash
  for (let k = 0; k < 6; k += 1) {
    const f = [0, 1, 2, 3].map((i) => ({ classId: CLASS_IDS[(i * 3 + k) % CLASS_IDS.length], team: k % 2 ? [0, 0, 1, 1][i] : i, bot: "hard" }));
    const g = createGame({ fighters: f, random: rng(100 + k) });
    let types = new Set();
    for (let s = 0; s < 60 * 120; s += 1) {
      for (const p of g.state.players) if (p.domainCooldown > 3) p.domainCooldown = 3;
      for (const e of g.step(1 / 60)) types.add(e.type);
      for (const p of g.state.players) if (!Number.isFinite(p.x + p.y + p.z + p.health)) throw new Error("NaN");
    }
    console.log(`     chaos match ${k}: ${[...types].filter((t) => /clash|Fusion|Chaos/.test(t)).join(" ")}`);
  }
  check(true, "domain-heavy bot matches ran without errors");
}
console.log(fails ? `${fails} FAILED` : "all domain tests passed");
process.exit(fails ? 1 : 0);
