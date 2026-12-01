// Hidden gods lock test: node tools/secret-test.mjs
// Set SC_CODE_CHAOS=<code> SC_CODE_BALANCE=<code> to also test correct unlocks.
// The real codes are never stored in the repository — only their PBKDF2 hashes (src/room.js).
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { createRoom, verifySecret } = require("../src/room.js");
const { SECRET_IDS } = require("../src/sim.js");
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "OK   " : "FAIL ") + msg); if (!ok) failed += 1; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const inbox = [];
const room = createRoom({ send: (id, m) => inbox.push(m) });
room.join("a", "Ala");
const slotOf = () => room.info().slots.find((s) => s.client === "a").i;
for (const god of SECRET_IDS) {
  room.message("a", { t: "cfg", slot: slotOf(), classId: god });
  check(room.info().slots[slotOf()].classId !== god, `locked: ${god} cannot be picked without the code`);
}
room.message("a", { t: "unlock", code: "0000000000" });
await sleep(1200);
check(inbox.some((m) => m.t === "unlock" && m.ok === false), "wrong code rejected");
room.message("a", { t: "unlock", code: "1111111111" });
check(inbox.filter((m) => m.t === "unlock" && m.wait).length === 1, "rate limit: a second try right away is refused");
check(!(await verifySecret("12345")) && !(await verifySecret("abcdefghij")), "malformed codes rejected");
const dist = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
const codes = { chaos: process.env.SC_CODE_CHAOS, balance: process.env.SC_CODE_BALANCE };
if (codes.chaos && codes.balance) {
  for (const god of SECRET_IDS) check(!dist.includes(codes[god]), `the ${god} code does not appear in dist/index.html`);
  check(await verifySecret(codes.chaos) === "chaos" && await verifySecret(codes.balance) === "balance", "each code unlocks its own god");
  await sleep(1600);
  room.message("a", { t: "unlock", code: codes.chaos });
  await sleep(2500);
  check(inbox.some((m) => m.t === "unlock" && m.ok === true && m.god === "chaos"), "chaos code unlocks the God of Chaos");
  room.message("a", { t: "cfg", slot: slotOf(), classId: "balance" });
  check(room.info().slots[slotOf()].classId !== "balance", "the chaos code does not unlock the God of Balance");
  room.message("a", { t: "cfg", slot: slotOf(), classId: "chaos" });
  check(room.info().slots[slotOf()].classId === "chaos", "unlocked: the God of Chaos can be picked");
  await sleep(1600);
  room.message("a", { t: "unlock", code: codes.balance });
  await sleep(2500);
  room.message("a", { t: "cfg", slot: slotOf(), classId: "balance" });
  check(room.info().slots[slotOf()].classId === "balance", "second code: the God of Balance can be picked too");
  // only the code owner may use a god: not other players, not whoever takes the slot over
  room.join("b", "Bartek");
  const slotB = () => room.info().slots.find((s) => s.client === "b").i;
  room.message("b", { t: "cfg", slot: slotB(), classId: "chaos" });
  check(room.info().slots[slotB()].classId !== "chaos", "another player without the code cannot pick a god");
  const bot = room.info().slots.find((s) => s.kind === "bot" || s.kind === "empty").i;
  room.message("a", { t: "slotKind", slot: bot, kind: "bot" });
  room.message("a", { t: "cfg", slot: bot, classId: "chaos" });
  check(room.info().slots[bot].classId === "chaos", "the code owner can give a god to a bot");
  const aSlot = slotOf();
  room.message("a", { t: "spectate" });
  room.message("b", { t: "take", slot: aSlot });
  check(room.info().slots[aSlot].client === "b" && room.info().slots[aSlot].classId !== "balance", "taking over the code owner's slot does not keep the god");
  room.leave("a");
  check(room.info().slots[bot].classId !== "chaos", "when the code owner leaves, the god bot turns back into a normal fighter");
} else console.log("(set SC_CODE_CHAOS and SC_CODE_BALANCE to test real unlocks)");
console.log(failed ? `${failed} FAILED` : "ALL OK");
process.exit(failed ? 1 : 0);
