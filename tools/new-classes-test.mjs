// Rules test for Todo, Nanami, Choso, Higuruma: node tools/new-classes-test.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createGame, TUNING: T } = require("../src/sim.js");
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "OK   " : "FAIL ") + msg); if (!ok) failed += 1; };
function game(a, b) {
  const g = createGame({ fighters: [{ classId: a, team: 0 }, { classId: b, team: 1 }], random: () => 0.5 });
  const ev = [];
  const run = (sec) => { for (let k = 0; k < Math.round(sec * 60); k += 1) ev.push(...g.step(1 / 60)); };
  run(3.1); // countdown
  const P = g.state.players;
  const place = (i, x, z) => { P[i].x = x; P[i].z = z; P[i].y = 590; P[i].vx = P[i].vz = 0; };
  const aimAt = (i, j) => { const dx = P[j].x - P[i].x, dz = P[j].z - P[i].z, l = Math.hypot(dx, dz) || 1; g.input(i, { aimX: dx / l, aimY: 0, aimZ: dz / l, moveX: 0, moveZ: 0 }); };
  const press = (i, k) => { g.input(i, { [k]: true }); run(1 / 60); g.input(i, { [k]: false }); };
  return { g, ev, run, P, place, aimAt, press };
}
{ // Todo E swaps places
  const { P, place, aimAt, press, run, ev } = game("todo", "duelist");
  place(0, 400, 0); place(1, 800, 0); aimAt(0, 1); run(0.1);
  const hp = P[1].health;
  press(0, "slash"); run(0.05);
  check(P[0].x > 700 && P[1].x < 500, `Todo: Boogie Woogie swaps positions (todo x=${Math.round(P[0].x)}, foe x=${Math.round(P[1].x)})`);
  check(P[1].health < hp && ev.some((e) => e.type === "clap" && e.swap), "Todo: swap damages and emits clap event");
}
{ // Todo X reflects a projectile
  const { P, g, place, aimAt, press, run, ev } = game("todo", "gojo");
  place(0, 400, 0); place(1, 900, 0); aimAt(0, 1); aimAt(1, 0); run(0.1);
  press(1, "fire"); run(0.15); // Red flies toward Todo
  press(0, "extra"); run(0.6);
  check(ev.some((e) => e.type === "reflect"), "Todo: clap reflects Gojo's Red");
  check(P[1].health < P[1].maxHealth, `Todo: reflected Red hits Gojo (hp ${P[1].health}/${P[1].maxHealth})`);
}
{ // Nanami E: mark then critical
  const { P, place, aimAt, press, run, ev } = game("nanami", "itadori");
  place(0, 600, 0); place(1, 700, 0); aimAt(0, 1); aimAt(1, 0);
  press(0, "slash"); run(0.05);
  check(P[1].ratioMark > 0, "Nanami: first 7:3 hit marks the weak point");
  run(T.ratio.cd + 0.05); place(0, 600, 0); place(1, 700, 0); aimAt(0, 1);
  const hp = P[1].health; press(0, "slash"); run(0.05);
  check(ev.some((e) => e.type === "ratio" && e.crit) && hp - P[1].health >= T.ratio.dmg * T.ratio.crit * 0.99, `Nanami: second hit is a critical (${Math.round(hp - P[1].health)} dmg)`);
}
{ // Nanami X: counter parries melee
  const { P, place, aimAt, press, run, ev } = game("nanami", "itadori");
  place(0, 600, 0); place(1, 660, 0); aimAt(0, 1); aimAt(1, 0); run(0.05);
  press(0, "extra");
  const hp = P[0].health;
  press(1, "punch"); run(0.1);
  check(ev.some((e) => e.type === "counterHit") && P[0].health === hp && P[1].stunTime > 0, "Nanami: counter parries a punch and stuns the attacker");
}
{ // Nanami R locked before 20 s
  const { P, press, run, ev } = game("nanami", "duelist");
  press(0, "purple"); run(0.05);
  check(ev.some((e) => e.type === "overtimeLocked") && P[0].overtimeTime === 0, "Nanami: Overtime locked at the start of a round");
}
{ // Choso E costs HP and pierces
  const { P, place, aimAt, press, run } = game("choso", "duelist");
  place(0, 400, 0); place(1, 800, 0); aimAt(0, 1); run(0.05);
  press(0, "slash"); run(0.4);
  check(P[0].health === P[0].maxHealth - T.blood.self && P[1].health <= P[1].maxHealth - T.blood.dmg, `Choso: Piercing Blood costs ${T.blood.self} HP and hits for ${T.blood.dmg}`);
  press(0, "extra"); run(0.05);
  check(P[0].scaleTime > 0, "Choso: Flowing Red Scale active");
}
{ // Higuruma domain verdict: confiscation blocks techniques
  const { g, P, run, ev } = createAndCast();
  function createAndCast() {
    const r = game("higuruma", "jogo");
    r.P[1].health = r.P[1].maxHealth = 9999;
    r.g.state.players[0].domainCooldown = 0;
    r.press(0, "domain"); r.run(1.5 + T.trial.verdictAt + 0.3);
    return r;
  }
  const v = ev.find((e) => e.type === "verdict");
  check(!!v, `Higuruma: verdict given (${v?.verdict})`);
  check(!P[0].burnout && !g.state.domain, "Higuruma: leaves the domain without burnout after the verdict");
  if (v?.verdict === "confiscate") check(P[1].confiscTime > 0, "Higuruma: confiscation timer set");
  if (v?.verdict === "death") check(P[0].swordTime > 0, "Higuruma: executioner's sword granted");
}
{ // all three verdicts reachable
  const seen = new Set();
  for (let s = 0; s < 40; s += 1) {
    let x = s * 7919 + 1;
    const g = createGame({ fighters: [{ classId: "higuruma", team: 0 }, { classId: "jogo", team: 1 }], random: () => { x = (x * 16807) % 2147483647; return x / 2147483647; } });
    const ev = [];
    for (let k = 0; k < 190; k += 1) ev.push(...g.step(1 / 60));
    g.state.players[0].domainCooldown = 0;
    g.input(0, { domain: true });
    for (let k = 0; k < 260; k += 1) ev.push(...g.step(1 / 60));
    for (const e of ev) if (e.type === "verdict") seen.add(e.verdict);
  }
  check(seen.size === 3, `Higuruma: all verdicts happen (${[...seen].join(", ")})`);
}
{ // a confiscated fighter cannot use techniques
  const { P, press, run, ev } = game("jogo", "higuruma");
  P[0].confiscTime = 5; press(0, "slash"); run(0.05);
  check(P[0].slashCooldown === 0 && ev.some((e) => e.type === "confiscated"), "Confiscation: techniques are blocked");
}
console.log(failed ? `${failed} FAILED` : "ALL OK");
process.exit(failed ? 1 : 0);
