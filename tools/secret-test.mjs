// Hidden fighter lock test: node tools/secret-test.mjs   (set SC_CODE=<code> to also test a correct unlock)
// The real code is never stored in the repository — only its PBKDF2 hash (src/room.js).
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { createRoom, verifySecret } = require("../src/room.js");
const { SECRET_ID } = require("../src/sim.js");
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "OK   " : "FAIL ") + msg); if (!ok) failed += 1; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const inbox = [];
const room = createRoom({ send: (id, m) => inbox.push(m) });
room.join("a", "Ala");
const slotOf = () => room.info().slots.find((s) => s.client === "a").i;
room.message("a", { t: "cfg", slot: slotOf(), classId: SECRET_ID });
check(room.info().slots[slotOf()].classId !== SECRET_ID, "locked: the hidden fighter cannot be picked without the code");
room.message("a", { t: "unlock", code: "0000000000" });
await sleep(900);
check(inbox.some((m) => m.t === "unlock" && m.ok === false), "wrong code rejected");
room.message("a", { t: "unlock", code: "1111111111" });
check(inbox.filter((m) => m.t === "unlock" && m.wait).length === 1, "rate limit: a second try right away is refused");
check(!(await verifySecret("12345")) && !(await verifySecret("abcdefghij")), "malformed codes rejected");
const dist = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
const code = process.env.SC_CODE;
if (code) {
  check(!dist.includes(code), "the code does not appear in dist/index.html");
  await sleep(1600);
  room.message("a", { t: "unlock", code });
  await sleep(1500);
  check(inbox.some((m) => m.t === "unlock" && m.ok === true), "correct code unlocks");
  room.message("a", { t: "cfg", slot: slotOf(), classId: SECRET_ID });
  check(room.info().slots[slotOf()].classId === SECRET_ID, "unlocked: the hidden fighter can be picked");
  // only the code owner may use the god: not bots, not other players, not whoever takes the slot over
  room.join("b", "Bartek");
  const slotB = () => room.info().slots.find((s) => s.client === "b").i;
  room.message("b", { t: "cfg", slot: slotB(), classId: SECRET_ID });
  check(room.info().slots[slotB()].classId !== SECRET_ID, "another player without the code cannot pick the god");
  const bot = room.info().slots.find((s) => s.kind === "bot" || s.kind === "empty").i;
  room.message("a", { t: "slotKind", slot: bot, kind: "bot" });
  room.message("a", { t: "cfg", slot: bot, classId: SECRET_ID });
  check(room.info().slots[bot].classId === SECRET_ID, "the code owner can give the god to a bot");

  const aSlot = slotOf();
  room.message("a", { t: "spectate" });
  room.message("b", { t: "take", slot: aSlot });
  check(room.info().slots[aSlot].client === "b" && room.info().slots[aSlot].classId !== SECRET_ID, "taking over the code owner's slot does not keep the god");
  room.leave("a");
  check(room.info().slots[bot].classId !== SECRET_ID, "when the code owner leaves, the god bot turns back into a normal fighter");
}
console.log(failed ? `${failed} FAILED` : "ALL OK");
process.exit(failed ? 1 : 0);
