// Stick-Clash — game rules for 2–4 fighters in teams (1v1, 2v2, 2v1, 3/4-way free-for-all) on a round 3D arena.
// Units: px. x,z = floor plane (arena centre x=640, z=0), y = height pointing DOWN (ground y=590).
// Runs the same in the browser (offline) and in Node (online server, balance tool). All tuning lives in T.
(function (root) {
  "use strict";
  const GROUND = 590, CX = 640, CZ = 0, RADIUS = 600, CEIL = 150, GRAVITY = 2100, JUMP_V = 790;
  const CLASS_IDS = ["duelist", "gojo", "yuta", "hakari", "itadori", "megumi", "jogo", "mahito", "todo", "nanami", "choso", "higuruma"];
  // the two hidden gods: each one is only selectable after its own secret code was verified (see room.js)
  const SECRET_IDS = ["chaos", "balance"];
  const ALL_IDS = CLASS_IDS.concat(SECRET_IDS);
  const isGodId = (c) => SECRET_IDS.includes(c);
  // keys the game does not use: the chaos god's error window can be closed with the one it names
  const POPUP_KEYS = ["J", "K", "L", "U", "I", "O", "P", "Y", "B", "N", "T"];

  const T = {
    hp: { duelist: 258, gojo: 270, yuta: 275, hakari: 258, itadori: 285, megumi: 262, jogo: 270, mahito: 258, todo: 300, nanami: 290, choso: 265, higuruma: 265, chaos: 345, balance: 345 },
    speed: { duelist: 345, gojo: 335, yuta: 350, hakari: 365, itadori: 375, megumi: 345, jogo: 345, mahito: 350, todo: 370, nanami: 365, choso: 345, higuruma: 345, chaos: 440, balance: 420 },
    combo: { dmg: [6, 6, 10], cd: [0.26, 0.28, 0.5], window: 0.8, knock: [150, 150, 560], up: [-60, -60, -320], reach: 72, yutaReach: 98, radius: 54, yutaMul: 1.2 },
    heavy: { windup: 0.17, dmg: 13, reach: 82, radius: 64, cd: 1.6, launch: -760, knock: 260, slamSpeed: 1500, slamDmg: 12, slamR: 165, slamKnock: 520 },
    blackFlash: { window: 0.32, mult: 2.5, chance: 0.04, awak: 25 },
    stagger: 0.2,
    dash: { speed: 1020, time: 0.16, cd: 0.85, upBoost: 1.2, upKeep: 0.75, upDiag: -0.9 },
    home: { slash: 1.9, red: 0.7, ball: 0.5, fire: 1.4, sword: 2.6, web: 0.6, ember: 2.4, nue: 2.0, isomer: 0.6 },
    slash: { dmg: 13.5, speed: 1300, radius: 36, life: 0.8, cd: 2.2, knock: 260 },
    fireCharge: 2.3,
    fire: { dmg: 40, speed: 1050, radius: 30, life: 1.4, cd: 13, knock: 750, splash: 14, splashR: 120 },
    cleave: { range: 175, time: 0.9, pulse: 0.1, dmg: 3.4, cd: 10, missCd: 2.5 },
    web: { n: 5, spread: 0.2, dmg: 4, speed: 1100, radius: 22, life: 0.65, cd: 9 },
    shrine: { time: 7, every: 0.25, dmg: 3 },
    blue: { cd: 6.5, life: 2.2, pullR: 280, pull: 300, hitR: 80, tick: 0.2, dmg: 2.5, maxDist: 520, minDist: 150 },
    red: { dmg: 15, speed: 1250, radius: 30, life: 0.9, cd: 4.5, knock: 950 },
    purpleCharge: 1.3,
    purple: { dmg: 48, speed: 850, radius: 60, life: 1.8, cd: 26, failCd: 5 },
    blink: { cd: 8, behind: 115, maxDist: 850, forward: 320, iframes: 0.22 },
    void: { time: 4.5 },
    infinity: { melee: 0.85, awakMelee: 0.7 },
    copy: { aura: 3.5, cd: 8, useCd: 6, scale: 0.8, absorb: 0.5 },
    rika: { hp: 170, speed: 340, range: 125, dmg: 13, every: 1.1, life: 15, cd: 14 },
    love: { gather: 0.5, charge: 0.9, beam: 1.0, tick: 0.1, dmg: 7, width: 56, length: 850, cd: 22, failCd: 8 },
    speech: { cd: 15, range: 560, cone: 0.45, stun: 0.8, dmg: 6, self: 6 },
    swords: { time: 7, every: 0.45, dmg: 5, speed: 950 },
    door: { cd: 7.5, missCd: 3, stun: 0.8, dmg: 7, maxDist: 520, hitR: 95, delay: 0.3 },
    ball: { dmg: 4, speed: 1350, radius: 14, life: 0.7, cd: 2.8, spread: 0.1 },
    strike: { dmg: 17, speed: 1150, time: 0.22, cd: 6, knock: 650 },
    rush: { dmg: 16, speed: 1300, time: 0.45, cd: 2.2, knock: 500 },
    energy: { dmg: 11, reach: 95, radius: 85, cd: 0.6, knock: 350 },
    barrage: { cd: 7, jackCd: 3, hits: 5, every: 0.09, dmg: 3.4, reach: 92, radius: 76 },
    gamble: { time: 6, every: 1.5, chance: 0.3, simpleChance: 0.15, jackpot: 11, regen: 15 },
    // Itadori: Divergent Fist (delayed 2nd impact), Manji Kick, Black Flash focus, Dismantle (from Sukuna)
    divergent: { dmg: 10, dmg2: 12, delay: 0.22, reach: 85, radius: 66, cd: 3, missCd: 1.5, follow: 170 },
    kick: { cd: 4.5, scale: 1 },
    focus: { time: 4.5, cd: 11, punch: 1.3 },
    yujiSlash: { scale: 0.85, cd: 6 },
    yujiBfWindow: 0.45,
    soulDomain: { time: 6, every: 0.5, dmg: 4.5 },
    // Megumi: Divine Dog, Nue, Max Elephant, shadow dive
    dog: { hp: 65, speed: 520, range: 95, dmg: 4.2, every: 0.9, life: 7.5, cd: 9.5 },
    nue: { dmg: 13, speed: 950, radius: 36, life: 1.2, cd: 5, knock: 200, stagger: 0.45 },
    elephant: { delay: 0.5, r: 140, dmg: 21, cd: 8, maxDist: 600 },
    shadow: { time: 0.8, cd: 9, dmg: 11, r: 125, speed: 1.45 },
    garden: { time: 6, every: 0.7, dmg: 5, speed: 1.25 },
    // Jogo: ember insects, volcano, Maximum: Meteor, flame nova
    ember: { n: 3, dmg: 8, speed: 700, radius: 20, life: 1.6, cd: 3, spread: 0.25 },
    volcano: { delay: 0.55, r: 125, dmg: 20, cd: 5.5, maxDist: 650, launch: -820 },
    meteor: { charge: 1.2, dmg: 28, splash: 18, splashR: 210, cd: 20, failCd: 5, radius: 75, speed: 1100 },
    nova: { r: 180, dmg: 12, knock: 700, cd: 6 },
    coffin: { time: 6, every: 0.3, dmg: 2.8 },
    // Mahito: Idle Transfiguration touch, transfigured humans, blade arm, soul isomer
    touch: { reach: 95, radius: 65, dmg: 8, cd: 5, missCd: 1.5, soul: 2.5, soulDmg: 2, soulEvery: 0.5, slow: 0.6 },
    husk: { hp: 30, speed: 380, range: 85, dmg: 3, every: 1.1, life: 7, cd: 13, n: 2 },
    blade: { reach: 150, radius: 85, dmg: 15, cd: 6, knock: 520 },
    isomer: { dmg: 22, speed: 700, radius: 48, life: 1.4, cd: 12, knock: 700 },
    mahito: { regenDelay: 3.5, regen: 1.5, armor: 0.95, soulMul: 1.25 },
    perfection: { time: 5, every: 0.5, dmg: 2.5, burstAt: 1.8, burst: 22 },
    // Todo: Boogie Woogie swap, thrown rock, suplex grab, clap that turns enemy projectiles around
    swap: { cd: 4, punch: 1.15, missCd: 1.5, range: 750, stagger: 0.5, iframes: 0.2, dmg: 6 },
    rock: { dmg: 12, speed: 1300, radius: 26, life: 0.8, cd: 2, knock: 300, stagger: 0.3 },
    suplex: { reach: 120, dmg: 24, cd: 6, missCd: 1.5, launch: -900 },
    clap: { cd: 9, window: 0.45, r: 260 },
    boogie: { time: 6, every: 0.55, dmg: 4.2 },
    // Nanami: Ratio 7:3 (mark -> critical), Collapse, Overtime, counter stance
    ratio: { reach: 115, radius: 76, dmg: 13, crit: 2.2, mark: 4, cd: 2, missCd: 1 },
    collapse: { delay: 0.45, r: 160, dmg: 22, cd: 5.5, maxDist: 600, launch: -600 },
    overtime: { time: 10, cd: 24, dmg: 1.2, speed: 1.1, after: 20 },
    counter: { time: 0.7, cd: 8, hitCd: 3, dmg: 15, stun: 0.6 },
    office: { time: 6, every: 0.8, dmg: 6 },
    // Choso: Piercing Blood (costs HP), Slicing Exorcism discs, Supernova, Flowing Red Scale
    blood: { dmg: 17, speed: 2300, radius: 17, life: 0.45, cd: 4, self: 3 },
    disc: { n: 2, dmg: 8, speed: 900, radius: 22, life: 1.2, cd: 3, spread: 0.18 },
    supernova: { delay: 0.6, r: 150, dmg: 18, cd: 9, maxDist: 650 },
    scale: { time: 5, cd: 15, speed: 1.22, punch: 1.25, regen: 3 },
    bloodDomain: { time: 6, every: 0.4, dmg: 3.1 },
    // Higuruma: gavel, thrown gavel, Judgeman, executioner's sword; domain = trial (verdict instead of damage)
    gavel: { reach: 120, radius: 78, dmg: 11, cd: 3.4, missCd: 1.4, knock: 420 },
    gavelThrow: { dmg: 11, speed: 1100, radius: 28, life: 1, cd: 4.5, knock: 350 },
    judge: { hp: 75, speed: 300, range: 105, dmg: 6, every: 1.2, life: 8, cd: 15 },
    sword: { time: 10, reach: 150, radius: 90, dmg: 34, cd: 2.5 },
    objection: { r: 170, dmg: 8, knock: 650, cd: 7 },
    trial: { time: 5, verdictAt: 1.6, confiscate: 12, guilty: 0.5, death: 0.25 },
    // the hidden gods: ordinary body (a bit more HP, faster), both fly; the power is in the techniques
    god: { fly: 430, glide: 0.28, maxFall: 260, hover: 230 },
    // God of Chaos: bugs the game — error windows, freezing lag, a laser he steers himself, walls; domain breaks the arena
    chaos: {
      glitch: { n: 3, spread: 0.22, dmg: 8, speed: 1500, radius: 26, life: 1.0, cd: 6, home: 2.2, popup: 4 },
      popupClose: { easy: 1.7, normal: 1.05, hard: 0.6 },
      freeze: { dmg: 5, speed: 1150, radius: 30, life: 1.1, cd: 8.5, home: 1.4, stun: 2.2, r: 170 },
      laser: { time: 2.2, every: 0.1, dmg: 5.6, len: 1100, width: 50, cd: 7, turn: 2.6 },
      wall: { len: 340, h: 235, life: 6, cd: 10, dist: 120, thick: 26 },
      domain: { time: 7, every: 0.4, warn: 0.6, fire: 0.25, beamDmg: 12, beamW: 45, beamH: 320, aimed: 0.7,
        bolt: { dmg: 6, speed: 1500, radius: 22, home: 1.6, cd: 0.28 }, orb: { dmg: 14, speed: 1200, radius: 40, home: 1.2, cd: 1.1, knock: 520 } } },
    // God of Balance: eye lasers, a marked place to teleport back to, stone golems, healing; domain mends the arena
    balance: {
      eyes: { time: 2.2, every: 0.1, dmg: 3.8, len: 1050, width: 40, cd: 7, turn: 2.6 },
      mark: { near: 220, cd: 6, setCd: 0.6, domainCd: 0.6, iframes: 0.3 },
      golem: { hp: 115, speed: 270, range: 110, dmg: 9, every: 1.2, life: 14, n: 2, cd: 17, rock: { dmg: 8, speed: 1100, radius: 26, every: 1.6, range: 650, home: 1.2 } },
      heal: { amount: 55, cd: 21 }, ward: 0.5, wardDmg: 0.76,
      domain: { time: 7, every: 0.4, regen: 7, orb: { dmg: 8, speed: 650, radius: 30, home: 1.4, life: 2.6 } } },
    // when the chaos laser meets the balance eye lasers: a beam struggle — whoever clicks (LMB) faster pushes the meeting point;
    // the loser is hit by both beams' power and cannot move for a moment. Moving does not break the struggle.
    beamWar: { push: 0.08, time: 6, dmg: 30, stun: 1.6, align: 0.93, range: 1050, clicks: { easy: 5, normal: 7, hard: 9 } },
    // the chaos domain breaks the arena into 4 pieces (gap = off·√2 ≈ 85 px, a normal jump clears it); balance puts them back
    split: { off: 60, speed: 80, fallDmg: 14, fallDepth: 300,
      // per piece (by quadrant): lift in px and slope (px of height per px along x / z, ≈2–3.5°)
      pieces: { "1,1": { up: 40, kx: 0.06, kz: -0.03 }, "-1,1": { up: -20, kx: 0.04, kz: 0.05 }, "-1,-1": { up: 25, kx: -0.05, kz: 0.03 }, "1,-1": { up: 5, kx: -0.03, kz: -0.06 } } },
    // domains: any number of casters. Allies casting together fuse their domains; 3+ sides = big clash with an unstable space
    domain: { windup: 1.0, settle: 0.35, cd: 45, startCd: 12, clash: 5, clashWinScale: 0.6, perSide: 1.5, join: 1.5, fusion: 0.75, dominate: 1.3,
      chaosEvery: 1, chaosDmg: 3,
      refine: { duelist: 16, gojo: 16, yuta: 10, hakari: 0, itadori: 10, megumi: 8, jogo: 14, mahito: 15, todo: 6, nanami: 8, choso: 10, higuruma: 13, chaos: 20, balance: 20 } },
    simple: { time: 4, cd: 18, speedScale: 0.75 },
    burnout: 18,
    rct: { heal: 45, perfect: 65, cd: 18, failCd: 4, dur: 1.15, zoneW: 0.28, perfectW: 0.08 },
    awak: { tech: 0.55, melee: 0.3, taken: 0.15, domain: 22, time: 12, dmg: 1.15, speed: 1.1, cdRate: 1.3 },
    roundTime: 120,
    roundsToWin: 2,
    buffer: 0.2,
  };
  const DOMAIN_TIME = { duelist: T.shrine.time, gojo: T.void.time, yuta: T.swords.time, hakari: T.gamble.time, itadori: T.soulDomain.time, megumi: T.garden.time, jogo: T.coffin.time, mahito: T.perfection.time,
    todo: T.boogie.time, nanami: T.office.time, choso: T.bloodDomain.time, higuruma: T.trial.time, chaos: T.chaos.domain.time, balance: T.balance.domain.time };
  const MINION = { rika: T.rika, dog: T.dog, husk: T.husk, judge: T.judge, golem: T.balance.golem };
  const LEVELS = {
    easy:   { react: 0.34, aimErr: 0.16, dodge: 0.12, techRate: 0.35, rctOk: 0.5, punchRate: 0.5, lead: 0,   domainRate: 0.03, counter: 0.15, strafe: 0.3, heavy: 0.08, bf: 0.05 },
    normal: { react: 0.20, aimErr: 0.07, dodge: 0.40, techRate: 0.60, rctOk: 0.8, punchRate: 0.8, lead: 0.6, domainRate: 0.06, counter: 0.45, strafe: 0.55, heavy: 0.18, bf: 0.3 },
    hard:   { react: 0.11, aimErr: 0.025, dodge: 0.75, techRate: 0.85, rctOk: 0.93, punchRate: 1, lead: 1,  domainRate: 0.10, counter: 0.80, strafe: 0.75, heavy: 0.28, bf: 0.7 },
  };
  const PREF = { duelist: 300, gojo: 360, yuta: 110, hakari: 170, itadori: 90, megumi: 260, jogo: 380, mahito: 120, todo: 100, nanami: 95, choso: 330, higuruma: 110, chaos: 300, balance: 280 };
  const BOOL_KEYS = ["jump", "dash", "punch", "heavy", "slash", "fire", "purple", "extra", "simple", "domain", "rct"];
  const CDS = ["dashCooldown", "punchCooldown", "heavyCooldown", "slashCooldown", "fireCooldown", "purpleCooldown", "extraCooldown", "simpleCooldown", "rctCooldown", "domainCooldown"];
  const TIMERS = ["dashTime", "rushTime", "attackTime", "cursedTime", "slashTime", "hurtTime", "stunTime", "staggerTime",
    "invincibleTime", "simpleTime", "copyTime", "jackpotTime", "loveHitCooldown", "blinkTime", "bfTime", "speechTime", "focusTime", "soulTime",
    "clapTime", "ratioMark", "overtimeTime", "counterTime", "scaleTime", "swordTime", "confiscTime", "laserTime", "popupTime", "eyesTime", "frozenTime"];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const fin = (v) => typeof v === "number" && Number.isFinite(v);
  const norm3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

  // fighters: [{ name, classId, team, bot: "easy"|"normal"|"hard"|null }]
  function createGame(opts = {}) {
    const rand = opts.random || Math.random;
    const roster = (opts.fighters && opts.fighters.length >= 2 ? opts.fighters : [{ name: "P1", classId: "duelist", team: 0 }, { name: "BOT", classId: "gojo", team: 1, bot: "normal" }]).slice(0, 4);
    const N = roster.length;
    const G = { players: [], projectiles: [], rikas: [], domain: null, phase: "countdown", round: 1, roundTimer: 3, roundClock: 0, winner: null, matchWinner: null,
      teamScore: [0, 0, 0, 0], teams: [], arena: { cx: CX, cz: CZ, radius: RADIUS }, roundTime: T.roundTime, roundsToWin: opts.roundsToWin || T.roundsToWin,
      walls: [], hazards: [], split: { off: 0, target: 0 }, beamWar: null };
    const stats = { dmg: roster.map(() => ({})), domains: roster.map(() => 0), jackpots: roster.map(() => 0), blackFlashes: roster.map(() => 0), clashes: 0,
      rctOk: roster.map(() => 0), rctFail: roster.map(() => 0), roundTimes: [], awakenings: roster.map(() => 0), kos: roster.map(() => 0) };
    let events = [];
    let nextId = 1;
    const P = G.players;
    const emit = (e) => events.push(e);
    const levels = roster.map((f) => (f.bot && LEVELS[f.bot] ? f.bot : null));

    function newAux() {
      return { input: { jump: false, dash: false, punch: false, heavy: false, slash: false, fire: false, purple: false, extra: false, simple: false, domain: false, rct: false,
        aimX: 1, aimY: 0, aimZ: 0, moveX: 0, moveZ: 0, target: -1 },
        latch: {}, airJumps: 1, cleaveTarget: null, burnoutTime: 0, burnoutNag: 0, strikeTime: 0, strikeDir: [1, 0, 0], strikeHit: false, strikeScale: 1,
        botRct: null, dashUp: false, beamTicks: 0, combo: 0, comboT: 9, lastHitT: 9, heavyBF: false, slam: false, barrage: 0, barrageT: 0, doorPending: null,
        areas: [], soulT: 0, calm: 0 };
    }
    const aux = roster.map(() => newAux());
    G.teams = [...new Set(roster.map((f) => f.team | 0))];

    // spawn: teammates side by side, teams spread around the circle
    function spawnPos(i) {
      const teams = G.teams.slice().sort((a, b) => a - b);
      const team = roster[i].team | 0, ti = teams.indexOf(team);
      const mates = roster.map((f, k) => k).filter((k) => (roster[k].team | 0) === team), mi = mates.indexOf(i);
      const base = Math.PI + (ti / teams.length) * Math.PI * 2;
      const spread = mates.length > 1 ? (mi - (mates.length - 1) / 2) * 0.55 : 0;
      const a = base + spread, r = teams.length === 2 && mates.length === 1 ? 260 : 300;
      return { x: CX + Math.cos(a) * r, z: CZ + Math.sin(a) * r };
    }
    function faceCentre(p) {
      const dx = CX - p.x, dz = CZ - p.z, l = Math.hypot(dx, dz) || 1;
      p.aimX = dx / l; p.aimZ = dz / l; p.aimY = 0; p.aim = Math.atan2(p.aimZ, p.aimX);
    }
    function combatFields(classId) {
      const hp = T.hp[classId];
      return { vx: 0, vy: 0, vz: 0, onGround: true, health: hp, maxHealth: hp, dashCooldown: 0, punchCooldown: 0, heavyCooldown: 0, slashCooldown: 0, fireCooldown: 0, fireCharge: 0,
        purpleCooldown: 0, purpleCharge: 0, extraCooldown: 0, rushTime: 0, rushScale: 1, rushAimX: 1, rushAimY: 0, rushAimZ: 0, rushHit: false, jackpotTime: 0,
        cleaveTime: 0, cleavePulse: 0, cleaveScale: 1, grabbedBy: null, copyTime: 0, copiedTechnique: null, loveStage: null, loveTime: 0, loveAimX: 1,
        loveAimY: 0, loveAimZ: 0, loveHitCooldown: 0, simpleCooldown: 0, simpleTime: 0, burnout: false, rct: null,
        rctCooldown: 0, domainCooldown: T.domain.startCd, dashTime: 0, attackTime: 0, cursedTime: 0, slashTime: 0, hurtTime: 0, stunTime: 0, stunX: 0,
        stunY: 0, stunZ: 0, staggerTime: 0, invincibleTime: 0, heavyTime: 0, slamming: false, combo: 0, blinkTime: 0, bfTime: 0, speechTime: 0,
        awak: 0, awakTime: 0, focusTime: 0, soulTime: 0, soulBy: -1, shadowTime: 0, target: -1, dead: false,
        clapTime: 0, ratioMark: 0, overtimeTime: 0, counterTime: 0, scaleTime: 0, swordTime: 0, confiscTime: 0, verdict: null, laserTime: 0,
        beamX: 1, beamY: 0, beamZ: 0, eyesTime: 0, frozenTime: 0, popupTime: 0, popupKey: null, popupSeed: 0, markOn: false, markX: 0, markY: 0, markZ: 0 };
    }
    for (let i = 0; i < N; i += 1) {
      const f = roster[i], s = spawnPos(i);
      const classId = ALL_IDS.includes(f.classId) ? f.classId : "duelist";
      const p = Object.assign({ index: i, x: s.x, y: GROUND, z: s.z, aim: 0, aimX: 1, aimY: 0, aimZ: 0, classId,
        name: String(f.name || `P${i + 1}`).slice(0, 18), team: f.team | 0, bot: levels[i], connected: true }, combatFields(classId));
      faceCentre(p);
      P.push(p);
      Object.assign(aux[i].input, { aimX: p.aimX, aimZ: p.aimZ });
    }
    function resetPlayer(i) {
      const p = P[i], s = spawnPos(i);
      Object.assign(p, combatFields(p.classId), { x: s.x, y: GROUND, z: s.z });
      faceCentre(p);
      const keep = aux[i].input;
      aux[i] = newAux();
      aux[i].input = keep;
      keep.aimX = p.aimX; keep.aimY = 0; keep.aimZ = p.aimZ;
    }

    // ---------- helpers ----------
    const alive = (p) => !!p && !p.dead && p.health > 0;
    const isEnemy = (i, j) => j >= 0 && j < N && j !== i && P[j].team !== P[i].team && alive(P[j]);
    function enemies(i) { const out = []; for (let j = 0; j < N; j += 1) if (isEnemy(i, j)) out.push(j); return out; }
    function bodyDist(px, py, pz, t) {
      const cy = clamp(py, t.y - 128, t.y - 10);
      return Math.hypot(px - t.x, py - cy, pz - t.z);
    }
    const horiz = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    function hdir(from, to) { const dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }
    function enemyNear(i, x, y, z, maxD, filter) {
      let best = -1, bd = maxD;
      for (const j of enemies(i)) {
        if (filter && !filter(P[j])) continue;
        const d = bodyDist(x, y, z, P[j]);
        if (d <= bd) { bd = d; best = j; }
      }
      return best;
    }
    // who i is fighting: the lock-on target if valid, otherwise the enemy closest to the aim line
    function targetOf(i) {
      const p = P[i], want = aux[i].input.target;
      if (isEnemy(i, want)) return want;
      let best = -1, bs = Infinity;
      for (const j of enemies(i)) {
        const t = P[j], dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1;
        const s = d * (2.2 - (dx * p.aimX + dz * p.aimZ) / d);
        if (s < bs) { bs = s; best = j; }
      }
      return best;
    }
    // active domain owners (several when teammates fused their domains)
    const domOwners = () => (G.domain && G.domain.type === "active" ? G.domain.owners : []);
    const ownsDomain = (i) => domOwners().includes(i);
    const enemyDomainOf = (i) => domOwners().some((o) => P[o].team !== P[i].team);
    function voidStunned(i) {
      if (P[i].simpleTime > 0) return false;
      return domOwners().some((o) => P[o].team !== P[i].team && P[o].classId === "gojo" && alive(P[o]));
    }
    function isDisabled(i) { const p = P[i]; return !alive(p) || p.grabbedBy !== null || p.stunTime > 0 || voidStunned(i); }
    function isBusy(i) {
      const p = P[i], a = aux[i];
      return !!(p.rct || p.purpleCharge > 0 || p.loveStage || p.cleaveTime > 0 || a.strikeTime > 0 || p.rushTime > 0 || p.dashTime > 0 || p.heavyTime > 0 || a.slam || a.barrage > 0);
    }
    function myRika(i) { return G.rikas.find((r) => r.owner === i && r.kind === "rika" && r.health > 0); }
    const myMinions = (i, kind) => G.rikas.filter((r) => r.owner === i && r.kind === kind && r.health > 0);
    const pressed = (i, k) => aux[i].latch[k] > 0;
    const used = (i, k) => { aux[i].latch[k] = 0; };
    function makeDomain(type, owner) {
      return { type, owner, owners: [owner], challenger: null, casts: [], sides: [], windupDuration: T.domain.windup, enclosed: type !== "casting",
        visualTime: 0, time: 0, damage: [0, 0, 0, 0], ticks: {}, ages: {}, burst: {}, chaos: T.domain.chaosEvery };
    }
    const origin = (p) => [p.x + p.aimX * 60, p.y - 78 + p.aimY * 60, p.z + p.aimZ * 60];
    function aimPoint(i, maxDist, minDist = 60) {
      const p = P[i], ti = targetOf(i);
      let d = maxDist * 0.7;
      if (ti >= 0) { const o = P[ti]; d = Math.hypot(o.x - p.x, (o.y - 60) - (p.y - 78), o.z - p.z); }
      d = clamp(d, minDist, maxDist);
      return [p.x + p.aimX * d, clamp(p.y - 78 + p.aimY * d, 120, GROUND - 40), p.z + p.aimZ * d];
    }
    const ev = (type, i, x, y, z, extra) => Object.assign({ type, player: i, x, y, z }, extra || {});
    function gainAwak(i, amount) {
      const p = P[i];
      if (!alive(p) || p.awakTime > 0 || amount <= 0) return;
      p.awak = Math.min(100, p.awak + amount);
      if (p.awak >= 100) {
        p.awakTime = T.awak.time;
        stats.awakenings[i] += 1;
        emit(ev("awaken", i, p.x, p.y - 60, p.z));
      }
    }

    function hurt(ti, amount, ai, o = {}) {
      const t = P[ti];
      if (G.phase !== "fighting" || !alive(t) || amount <= 0) return 0;
      if (!o.unblockable && ((t.dashTime > 0 && t.rushTime <= 0) || t.invincibleTime > 0)) return -1;
      if (o.technique && t.classId === "yuta" && t.copyTime > 0 && !t.copiedTechnique && TECH[o.technique] && ai !== ti) {
        amount *= T.copy.absorb;
        t.copiedTechnique = o.technique;
        t.copyTime = 0;
        emit({ type: "copyCaptured", player: ti, technique: o.technique, x: t.x, y: t.y - 60, z: t.z });
      }
      const melee = o.src === "punch" || o.src === "heavy" || ["strike", "rush", "energy", "barrage", "divergent", "touch", "blade", "shadow", "ratio", "suplex", "gavel", "sword"].includes(o.technique);
      // Nanami's counter stance: a melee hit is parried and answered
      if (t.counterTime > 0 && melee && ai >= 0 && ai !== ti && alive(P[ai])) {
        t.counterTime = 0; t.extraCooldown = T.counter.hitCd;
        const a = P[ai];
        a.stunTime = Math.max(a.stunTime, T.counter.stun); a.stunX = a.x; a.stunY = a.y; a.stunZ = a.z; a.vx = a.vy = a.vz = 0;
        a.heavyTime = 0; a.rushTime = 0; a.dashTime = 0; aux[ai].strikeTime = 0; aux[ai].barrage = 0; aux[ai].slam = false; a.slamming = false;
        emit(ev("counterHit", ti, a.x, a.y - 60, a.z, { target: ai }));
        hurt(ai, T.counter.dmg, ti, Object.assign({ technique: "counter", unblockable: true, stagger: 0.3 }, knock(t, ai, 300, -200)));
        return -1;
      }
      if (t.classId === "gojo" && melee && !ownsDomain(ai)) amount *= t.awakTime > 0 ? T.infinity.awakMelee : T.infinity.melee;
      // Mahito reshapes his soul: hard to hurt, except for Itadori who strikes the soul
      if (t.classId === "mahito" && ai >= 0 && ai !== ti) amount *= P[ai].classId === "itadori" ? T.mahito.soulMul : T.mahito.armor;
      // the God of Balance resists chaos: everything the God of Chaos does hurts him less
      if (t.classId === "balance" && ai >= 0 && P[ai].classId === "chaos") amount *= T.balance.wardDmg;
      if (ai >= 0 && ai !== ti && P[ai].awakTime > 0) amount *= T.awak.dmg;
      if (ai >= 0 && ai !== ti && P[ai].overtimeTime > 0) amount *= T.overtime.dmg;
      amount = Math.round(amount * 10) / 10;
      t.health = Math.max(0, Math.round((t.health - amount) * 10) / 10);
      if (o.fx !== "none") {
        t.hurtTime = 0.25;
        emit({ type: "hit", player: ai, target: ti, dmg: amount, bf: !!o.bf, x: o.x ?? t.x, y: o.y ?? t.y - 60, z: o.z ?? t.z });
      }
      if (o.stagger && t.grabbedBy === null) t.staggerTime = Math.max(t.staggerTime, o.stagger);
      if ((o.kx || o.ky || o.kz) && t.grabbedBy === null && t.stunTime <= 0) {
        t.vx += o.kx || 0; t.vz += o.kz || 0;
        if (o.ky) { t.vy = Math.min(t.vy, o.ky); t.onGround = false; }
      }
      const d = G.domain;
      if (d && d.type === "clash" && ai !== ti && ai >= 0) d.damage[ai] += amount;
      aux[ti].calm = 0;
      if (ai >= 0 && ai !== ti) {
        const src = o.src || o.technique || "other";
        stats.dmg[ai][src] = (stats.dmg[ai][src] || 0) + amount;
        gainAwak(ai, amount * (melee ? T.awak.melee : T.awak.tech));
      }
      gainAwak(ti, amount * T.awak.taken);
      if (t.health <= 0) knockOut(ti, ai);
      return amount;
    }
    function knock(from, ti, power, up) {
      const [dx, dz] = hdir(from, P[ti]);
      return { kx: dx * power, kz: dz * power, ky: up };
    }
    function knockOut(ti, ai) {
      const t = P[ti];
      t.dead = true; t.health = 0;
      t.rct = null; t.loveStage = null; t.fireCharge = 0; t.purpleCharge = 0; t.heavyTime = 0; t.awakTime = 0; t.jackpotTime = 0;
      if (t.cleaveTime > 0) endCleave(ti);
      for (const p of P) if (p.grabbedBy === ti) p.grabbedBy = null;
      if (t.grabbedBy !== null) { const g = P[t.grabbedBy]; g.cleaveTime = 0; aux[t.grabbedBy].cleaveTarget = null; t.grabbedBy = null; }
      aux[ti].slam = false; t.slamming = false; aux[ti].barrage = 0; aux[ti].doorPending = null; aux[ti].areas = []; t.shadowTime = 0; t.soulTime = 0;
      G.rikas = G.rikas.filter((r) => r.owner !== ti);
      if (G.domain && G.domain.type === "active" && G.domain.owners.includes(ti)) {
        G.domain.owners = G.domain.owners.filter((o) => o !== ti);
        if (!G.domain.owners.length) G.domain = null; else G.domain.owner = G.domain.owners[0];
      }
      if (ai >= 0 && ai !== ti) stats.kos[ai] += 1;
      emit(ev("ko", ti, t.x, t.y - 60, t.z, { by: ai }));
      checkRoundEnd();
    }
    function setBurnout(i) {
      const p = P[i];
      p.burnout = true; p.fireCharge = 0; p.purpleCharge = 0;
      aux[i].burnoutTime = T.burnout;
      emit({ type: "burnout", player: i });
    }

    // ---------- techniques ----------
    function spawn(i, type, o) {
      const p = P[i];
      const [ox, oy, oz] = origin(p);
      const dx = o.dirX ?? p.aimX, dy = o.dirY ?? p.aimY, dz = o.dirZ ?? p.aimZ;
      const pr = { id: nextId++, owner: i, team: p.team, type, x: o.x ?? ox, y: o.y ?? oy, z: o.z ?? oz, vx: dx * o.speed, vy: dy * o.speed, vz: dz * o.speed,
        radius: o.radius, damage: o.dmg, life: o.life, pierce: !!o.pierce, technique: o.technique || null, knock: o.knock || 0,
        empowered: !!o.empowered, sureHit: !!o.sureHit, splash: o.splash || 0, splashR: o.splashR || 0, stagger: o.stagger || 0, tick: 0, hitIds: [], home: o.home || 0, target: o.target ?? targetOf(i) };
      G.projectiles.push(pr);
      return pr;
    }
    const TECH = {
      slash(i, s = 1, emp = false) {
        const p = P[i];
        p.slashTime = 0.24;
        const pr = spawn(i, "slash", { speed: T.slash.speed, radius: T.slash.radius, dmg: T.slash.dmg * s, life: T.slash.life, technique: "slash", knock: T.slash.knock, empowered: emp, home: T.home.slash });
        emit(ev("slash", i, pr.x, pr.y, pr.z, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ }));
      },
      web(i, s = 1) {
        const p = P[i];
        p.slashTime = 0.3;
        const yaw = Math.atan2(p.aimZ, p.aimX), h = Math.hypot(p.aimX, p.aimZ) || 1;
        for (let k = 0; k < T.web.n; k += 1) {
          const off = (k - (T.web.n - 1) / 2) * T.web.spread;
          spawn(i, "web", { dirX: Math.cos(yaw + off) * h, dirY: p.aimY, dirZ: Math.sin(yaw + off) * h, speed: T.web.speed, radius: T.web.radius, dmg: T.web.dmg * s, life: T.web.life, technique: "web", knock: 120, home: T.home.web });
        }
        emit(ev("web", i, p.x + p.aimX * 60, p.y - 78, p.z + p.aimZ * 60, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ }));
      },
      fire(i, s = 1) {
        const p = P[i];
        spawn(i, "fire", { speed: T.fire.speed, radius: T.fire.radius, dmg: T.fire.dmg * s, life: T.fire.life, technique: "fire", knock: T.fire.knock, splash: T.fire.splash * s, home: T.home.fire });
        emit(ev("fireLaunch", i, p.x, p.y - 78, p.z));
      },
      cleave(i, s = 1) {
        const p = P[i], ti = targetOf(i), t = ti >= 0 ? P[ti] : null;
        p.slashTime = 0.24;
        if (t && horiz(p, t) <= T.cleave.range && Math.abs(t.y - p.y) <= 150 && t.dashTime <= 0 && t.invincibleTime <= 0 && t.grabbedBy === null) {
          t.grabbedBy = i; t.vx = 0; t.vy = 0; t.vz = 0; t.fireCharge = 0; t.purpleCharge = 0; t.rct = null;
          p.cleaveTime = T.cleave.time; p.cleavePulse = 0; p.cleaveScale = s; p.vx = 0; p.vz = 0;
          aux[i].cleaveTarget = ti;
          return true;
        }
        const r = G.rikas.find((x) => P[x.owner].team !== p.team && Math.hypot(x.x - p.x, x.z - p.z) <= T.cleave.range + 25 && Math.abs(x.y - (p.y - 60)) < 160);
        if (r) {
          for (let k = 0; k < 3; k += 1) emit({ type: "cleaveSlash", player: i, target: -1, x: r.x, y: r.y, z: r.z });
          hurtRika(r, 40 * s, i);
          return true;
        }
        emit(ev("slash", i, p.x + p.aimX * 70, p.y - 78, p.z + p.aimZ * 70, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ }));
        return false;
      },
      blue(i, s = 1) {
        const p = P[i];
        const [tx, ty, tz] = aimPoint(i, T.blue.maxDist, T.blue.minDist);
        spawn(i, "blue", { x: tx, y: ty, z: tz, dirX: 0, dirY: 0, dirZ: 0, speed: 0, radius: 34, dmg: T.blue.dmg * s, life: T.blue.life, technique: "blue", pierce: true });
        emit(ev("blueCast", i, tx, ty, tz, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ }));
      },
      red(i, s = 1) {
        const p = P[i];
        const pr = spawn(i, "red", { speed: T.red.speed, radius: T.red.radius, dmg: T.red.dmg * s, life: T.red.life, technique: "red", knock: T.red.knock, home: T.home.red });
        emit(ev("redCast", i, pr.x, pr.y, pr.z, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ }));
      },
      purple(i, s = 1) {
        const p = P[i];
        const pr = spawn(i, "purple", { speed: T.purple.speed, radius: T.purple.radius, dmg: T.purple.dmg * s, life: T.purple.life, technique: "purple", pierce: true, knock: 600 });
        emit(ev("purpleLaunch", i, pr.x, pr.y, pr.z, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ }));
      },
      blink(i) {
        const p = P[i], ti = targetOf(i);
        const fromX = p.x, fromY = p.y, fromZ = p.z;
        if (ti >= 0 && horiz(p, P[ti]) < T.blink.maxDist) {
          const t = P[ti], [dx, dz] = hdir(p, t);
          p.x = t.x + dx * T.blink.behind; p.z = t.z + dz * T.blink.behind; p.y = Math.min(GROUND, t.y);
          const [fx, fz] = hdir(p, t);
          p.aimX = fx; p.aimZ = fz; p.aimY = 0; aux[i].input.aimX = fx; aux[i].input.aimZ = fz; aux[i].input.aimY = 0;
        } else {
          p.x += p.aimX * T.blink.forward; p.z += p.aimZ * T.blink.forward;
        }
        const r = Math.hypot(p.x - CX, p.z - CZ);
        if (r > RADIUS - 20) { p.x = CX + (p.x - CX) / r * (RADIUS - 20); p.z = CZ + (p.z - CZ) / r * (RADIUS - 20); }
        p.vx = 0; p.vz = 0; p.vy = Math.min(0, p.vy);
        p.invincibleTime = T.blink.iframes; p.blinkTime = 0.3;
        aux[i].combo = 2; aux[i].comboT = 0; // the next punch is a finisher
        emit(ev("blink", i, p.x, p.y - 60, p.z, { fx: fromX, fy: fromY - 60, fz: fromZ }));
      },
      ball(i, s = 1) {
        const p = P[i];
        const yaw = Math.atan2(p.aimZ, p.aimX), h = Math.hypot(p.aimX, p.aimZ);
        for (const off of [-T.ball.spread, 0, T.ball.spread]) {
          spawn(i, "ball", { dirX: Math.cos(yaw + off) * h, dirY: p.aimY, dirZ: Math.sin(yaw + off) * h, speed: T.ball.speed, radius: T.ball.radius, dmg: T.ball.dmg * s, life: T.ball.life, technique: "ball", knock: 80, home: T.home.ball });
        }
        const [ox, oy, oz] = origin(p);
        emit(ev("ballLaunch", i, ox, oy, oz));
      },
      door(i, s = 1) {
        const [tx, ty, tz] = aimPoint(i, T.door.maxDist);
        aux[i].doorPending = { x: tx, y: ty, z: tz, t: T.door.delay, s };
        emit(ev("doorOpen", i, tx, ty, tz));
        return true;
      },
      doorClose(i, tx, ty, tz, s = 1) {
        let hit = false;
        for (const j of enemies(i)) {
          const t = P[j];
          if (Math.hypot(t.x - tx, t.z - tz) <= T.door.hitR && Math.abs((t.y - 60) - ty) <= 170 && t.dashTime <= 0 && t.invincibleTime <= 0) {
            t.stunTime = T.door.stun * Math.min(1, s + 0.2); t.stunX = t.x; t.stunY = t.y; t.stunZ = t.z; t.vx = 0; t.vy = 0; t.vz = 0;
            t.fireCharge = 0; t.purpleCharge = 0;
            emit(ev("doorStrike", i, t.x, t.y - 60, t.z));
            hurt(j, T.door.dmg * s, i, { technique: "door" });
            hit = true;
            if (G.phase !== "fighting") return true;
          }
        }
        if (!hit) emit(ev("doorStrike", i, tx, ty, tz));
        return hit;
      },
      strike(i, s = 1) {
        const p = P[i], a = aux[i];
        let [dx, dy, dz] = norm3(p.aimX, p.aimY * 0.5, p.aimZ);
        if (p.onGround && dy > 0) [dx, dy, dz] = norm3(dx, 0, dz);
        a.strikeTime = T.strike.time; a.strikeDir = [dx, dy, dz]; a.strikeHit = false; a.strikeScale = s;
        p.cursedTime = 0.5; p.attackTime = 0.2;
        p.vx = dx * T.strike.speed; p.vy = dy * T.strike.speed; p.vz = dz * T.strike.speed;
        if (dy < 0) p.onGround = false;
        emit(ev("cursedStrike", i, p.x, p.y - 60, p.z));
      },
      rush(i, s = 1) {
        const p = P[i];
        let [dx, dy, dz] = norm3(p.aimX, p.aimY * 0.6, p.aimZ);
        if (p.onGround && dy > 0) [dx, dy, dz] = norm3(dx, 0, dz);
        p.rushTime = T.rush.time; p.dashTime = T.rush.time; p.rushAimX = dx; p.rushAimY = dy; p.rushAimZ = dz;
        p.rushHit = false; p.rushScale = s; aux[i].rushHits = [];
        p.vx = dx * T.rush.speed; p.vy = dy * T.rush.speed; p.vz = dz * T.rush.speed;
        if (dy < 0) p.onGround = false;
        emit(ev("rushStart", i, p.x, p.y - 58, p.z, { aimX: dx, aimY: dy, aimZ: dz }));
      },
      energy(i, s = 1) {
        const p = P[i];
        p.attackTime = 0.2; p.cursedTime = 0.3;
        const hx = p.x + p.aimX * T.energy.reach, hy = p.y - 78 + p.aimY * T.energy.reach, hz = p.z + p.aimZ * T.energy.reach;
        emit(ev("energyPunch", i, hx, hy, hz));
        const ti = enemyNear(i, hx, hy, hz, T.energy.radius);
        if (ti >= 0) hurt(ti, T.energy.dmg * s, i, Object.assign({ technique: "energy", x: hx, y: hy, z: hz, stagger: 0.25 }, knock(p, ti, T.energy.knock, -150)));
        else {
          const r = enemyRika(i, hx, hy, hz, T.energy.radius + 30);
          if (r) hurtRika(r, T.energy.dmg * s, i);
        }
      },
      speech(i) {
        const p = P[i];
        p.speechTime = 0.6;
        let n = 0;
        emit(ev("speech", i, p.x, p.y - 100, p.z, { aimX: p.aimX, aimZ: p.aimZ }));
        for (const j of enemies(i)) {
          const t = P[j], dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1;
          if (d > T.speech.range || (dx * p.aimX + dz * p.aimZ) / d < T.speech.cone || t.dashTime > 0 || t.invincibleTime > 0) continue;
          t.stunTime = Math.max(t.stunTime, T.speech.stun); t.stunX = t.x; t.stunY = t.y; t.stunZ = t.z; t.vx = t.vy = t.vz = 0;
          t.fireCharge = 0; t.purpleCharge = 0;
          hurt(j, T.speech.dmg, i, { technique: "speech" });
          n += 1;
          if (G.phase !== "fighting") return;
        }
        p.health = Math.max(1, p.health - T.speech.self);
      },
      barrage(i, s = 1) {
        const a = aux[i];
        a.barrage = T.barrage.hits; a.barrageT = 0; a.barrageScale = s;
        P[i].vx *= 0.3; P[i].vz *= 0.3;
        emit(ev("barrageStart", i, P[i].x, P[i].y - 70, P[i].z));
      },
      // ----- Itadori -----
      divergent(i) {
        const p = P[i];
        p.attackTime = 0.22; p.cursedTime = 0.3;
        const ti = meleeHit(i, T.divergent.reach, T.divergent.radius, T.divergent.dmg, { technique: "divergent", stagger: 0.35, power: 180, up: -60 }, "divergent");
        if (ti >= 0) aux[i].areas.push({ kind: "divergent", t: T.divergent.delay, target: ti, dmg: T.divergent.dmg2 });
        return ti >= 0;
      },
      // ----- Megumi -----
      nue(i) {
        const p = P[i];
        p.slashTime = 0.24;
        const pr = spawn(i, "nue", { speed: T.nue.speed, radius: T.nue.radius, dmg: T.nue.dmg, life: T.nue.life, technique: "nue", knock: T.nue.knock, stagger: T.nue.stagger, home: T.home.nue });
        emit(ev("nueLaunch", i, pr.x, pr.y, pr.z));
      },
      elephant(i) {
        const [tx, , tz] = aimPoint(i, T.elephant.maxDist);
        aux[i].areas.push({ kind: "elephant", t: T.elephant.delay, x: tx, z: tz, r: T.elephant.r, dmg: T.elephant.dmg, up: -380, power: 350 });
        emit(ev("elephantWarn", i, tx, GROUND, tz, { r: T.elephant.r, delay: T.elephant.delay }));
      },
      shadowDive(i) {
        const p = P[i];
        p.shadowTime = T.shadow.time; p.invincibleTime = T.shadow.time + 0.05;
        emit(ev("shadowDive", i, p.x, GROUND, p.z));
      },
      shadowEmerge(i) {
        const p = P[i];
        p.attackTime = 0.26; p.invincibleTime = 0;
        emit(ev("shadowEmerge", i, p.x, p.y - 40, p.z));
        for (const j of enemies(i)) {
          const t = P[j];
          if (horiz(p, t) > T.shadow.r || Math.abs(t.y - p.y) > 150) continue;
          hurt(j, T.shadow.dmg, i, Object.assign({ technique: "shadow", stagger: 0.35 }, knock(p, j, 260, -700)));
          if (G.phase !== "fighting") return;
        }
      },
      // ----- Jogo -----
      ember(i) {
        const p = P[i];
        p.slashTime = 0.3;
        const yaw = Math.atan2(p.aimZ, p.aimX), h = Math.hypot(p.aimX, p.aimZ) || 1;
        for (let k = 0; k < T.ember.n; k += 1) {
          const off = (k - (T.ember.n - 1) / 2) * T.ember.spread;
          spawn(i, "ember", { dirX: Math.cos(yaw + off) * h, dirY: p.aimY - 0.15, dirZ: Math.sin(yaw + off) * h, speed: T.ember.speed, radius: T.ember.radius, dmg: T.ember.dmg, life: T.ember.life, technique: "ember", knock: 90, home: T.home.ember });
        }
        emit(ev("emberLaunch", i, p.x + p.aimX * 50, p.y - 80, p.z + p.aimZ * 50));
      },
      volcano(i) {
        const [tx, , tz] = aimPoint(i, T.volcano.maxDist);
        aux[i].areas.push({ kind: "volcano", t: T.volcano.delay, x: tx, z: tz, r: T.volcano.r, dmg: T.volcano.dmg, up: T.volcano.launch, power: 120 });
        emit(ev("volcanoWarn", i, tx, GROUND, tz, { r: T.volcano.r, delay: T.volcano.delay }));
      },
      meteor(i) {
        const p = P[i], ti = targetOf(i);
        let tx, tz;
        if (ti >= 0) { const t = P[ti]; tx = t.x + t.vx * 0.25; tz = t.z + t.vz * 0.25; } else { const a = aimPoint(i, 700); tx = a[0]; tz = a[2]; }
        const sx = tx - p.aimX * 260, sz = tz - p.aimZ * 260, sy = -60;
        const [dx, dy, dz] = norm3(tx - sx, GROUND - sy, tz - sz);
        spawn(i, "meteor", { x: sx, y: sy, z: sz, dirX: dx, dirY: dy, dirZ: dz, speed: T.meteor.speed, radius: T.meteor.radius, dmg: T.meteor.dmg, life: 2.5, technique: "meteor", pierce: true, knock: 500, splash: T.meteor.splash, splashR: T.meteor.splashR, target: -1 });
        emit(ev("meteorLaunch", i, tx, GROUND, tz, { r: T.meteor.splashR }));
      },
      nova(i) {
        const p = P[i];
        p.cursedTime = 0.4;
        emit(ev("nova", i, p.x, p.y - 60, p.z, { r: T.nova.r }));
        for (const j of enemies(i)) {
          const t = P[j];
          if (horiz(p, t) > T.nova.r || Math.abs(t.y - p.y) > 160) continue;
          hurt(j, T.nova.dmg, i, Object.assign({ technique: "nova", stagger: 0.3 }, knock(p, j, T.nova.knock, -280)));
          if (G.phase !== "fighting") return;
        }
      },
      // ----- Mahito -----
      touch(i) {
        const p = P[i];
        p.attackTime = 0.22; p.cursedTime = 0.35;
        const ti = meleeHit(i, T.touch.reach, T.touch.radius, T.touch.dmg, { technique: "touch", stagger: 0.25, power: 80, up: 0 }, "touch");
        if (ti >= 0) soulMark(ti, i, T.touch.soul);
        return ti >= 0;
      },
      blade(i) {
        const p = P[i];
        p.attackTime = 0.26; p.slashTime = 0.24;
        meleeHit(i, T.blade.reach, T.blade.radius, T.blade.dmg, { technique: "blade", stagger: 0.3, power: T.blade.knock, up: -200 }, "blade");
      },
      isomer(i) {
        const p = P[i];
        const pr = spawn(i, "isomer", { speed: T.isomer.speed, radius: T.isomer.radius, dmg: T.isomer.dmg, life: T.isomer.life, technique: "isomer", knock: T.isomer.knock, home: T.home.isomer });
        emit(ev("isomerLaunch", i, pr.x, pr.y, pr.z));
      },
      // ----- Todo -----
      swap(i) {
        const p = P[i], ti = targetOf(i);
        if (ti < 0 || horiz(p, P[ti]) > T.swap.range) { emit(ev("clap", i, p.x, p.y - 80, p.z, { miss: true })); return false; }
        const t = P[ti];
        if (t.dashTime > 0 || t.invincibleTime > 0 || t.grabbedBy !== null) { emit(ev("clap", i, p.x, p.y - 80, p.z, { miss: true })); return false; }
        const fx = p.x, fy = p.y, fz = p.z;
        p.x = t.x; p.y = t.y; p.z = t.z; t.x = fx; t.y = fy; t.z = fz;
        if (t.stunTime > 0) { t.stunX = t.x; t.stunY = t.y; t.stunZ = t.z; }
        p.vx = p.vz = 0; t.vx = t.vz = 0;
        const [dx, dz] = hdir(p, t);
        p.aimX = dx; p.aimZ = dz; p.aimY = 0; aux[i].input.aimX = dx; aux[i].input.aimZ = dz; aux[i].input.aimY = 0;
        t.staggerTime = Math.max(t.staggerTime, T.swap.stagger); t.fireCharge = 0;
        hurt(ti, T.swap.dmg, i, { technique: "swap", fx: "none", unblockable: true });
        p.invincibleTime = T.swap.iframes;
        aux[i].combo = 2; aux[i].comboT = 0; aux[i].lastHitT = 0; // a swap opens a Black Flash window
        emit(ev("clap", i, fx, fy - 80, fz, { swap: true, tx: p.x, ty: p.y - 80, tz: p.z, target: ti }));
        return true;
      },
      rock(i) {
        const p = P[i];
        p.slashTime = 0.24;
        const pr = spawn(i, "rock", { speed: T.rock.speed, radius: T.rock.radius, dmg: T.rock.dmg, life: T.rock.life, technique: "rock", knock: T.rock.knock, stagger: T.rock.stagger, home: 0.8 });
        emit(ev("rockThrow", i, pr.x, pr.y, pr.z));
      },
      suplex(i) {
        const p = P[i];
        p.attackTime = 0.3;
        const ti = enemyNear(i, p.x + p.aimX * 60, p.y - 70, p.z + p.aimZ * 60, T.suplex.reach, (t) => t.dashTime <= 0 && t.invincibleTime <= 0 && t.grabbedBy === null);
        if (ti < 0) { emit(ev("suplex", i, p.x + p.aimX * 60, p.y - 70, p.z + p.aimZ * 60, { miss: true })); return false; }
        const t = P[ti];
        emit(ev("suplex", i, t.x, t.y - 60, t.z));
        hurt(ti, T.suplex.dmg, i, { technique: "suplex", unblockable: true, stagger: 0.5, kx: -p.aimX * 200, kz: -p.aimZ * 200, ky: T.suplex.launch });
        return true;
      },
      clap(i) {
        const p = P[i];
        p.clapTime = T.clap.window;
        emit(ev("clap", i, p.x, p.y - 80, p.z, { reflect: true }));
      },
      // ----- Nanami -----
      ratio(i) {
        const p = P[i];
        p.attackTime = 0.24; p.slashTime = 0.2;
        const hx = p.x + p.aimX * T.ratio.reach, hy = p.y - 78 + p.aimY * T.ratio.reach, hz = p.z + p.aimZ * T.ratio.reach;
        const ti = enemyNear(i, hx, hy, hz, T.ratio.radius);
        if (ti < 0) {
          emit(ev("ratio", i, hx, hy, hz, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ }));
          const r = enemyRika(i, hx, hy, hz, T.ratio.radius + 30); if (r) hurtRika(r, T.ratio.dmg * 1.5, i);
          return false;
        }
        const t = P[ti], crit = t.ratioMark > 0 || p.overtimeTime > 0;
        emit(ev("ratio", i, hx, hy, hz, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ, crit, target: ti }));
        const res = hurt(ti, T.ratio.dmg * (crit ? T.ratio.crit : 1), i, Object.assign({ technique: "ratio", x: hx, y: hy, z: hz, stagger: crit ? 0.45 : 0.25 }, knock(p, ti, crit ? 520 : 150, crit ? -300 : -60)));
        if (res > 0) t.ratioMark = crit ? 0 : T.ratio.mark;
        return true;
      },
      collapse(i) {
        const [tx, , tz] = aimPoint(i, T.collapse.maxDist);
        aux[i].areas.push({ kind: "collapse", t: T.collapse.delay, x: tx, z: tz, r: T.collapse.r, dmg: T.collapse.dmg, up: T.collapse.launch, power: 200 });
        emit(ev("collapseWarn", i, tx, GROUND, tz, { r: T.collapse.r, delay: T.collapse.delay }));
      },
      // ----- Choso -----
      blood(i) {
        const p = P[i];
        p.slashTime = 0.3;
        const pr = spawn(i, "blood", { speed: T.blood.speed, radius: T.blood.radius, dmg: T.blood.dmg, life: T.blood.life, technique: "blood", pierce: true, knock: 250, home: 1.2 });
        p.health = Math.max(1, p.health - T.blood.self);
        emit(ev("bloodShot", i, pr.x, pr.y, pr.z, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ }));
      },
      discs(i) {
        const p = P[i];
        p.slashTime = 0.26;
        const yaw = Math.atan2(p.aimZ, p.aimX), h = Math.hypot(p.aimX, p.aimZ) || 1;
        for (let k = 0; k < T.disc.n; k += 1) {
          const off = (k - (T.disc.n - 1) / 2) * T.disc.spread;
          spawn(i, "disc", { dirX: Math.cos(yaw + off) * h, dirY: p.aimY, dirZ: Math.sin(yaw + off) * h, speed: T.disc.speed, radius: T.disc.radius, dmg: T.disc.dmg, life: T.disc.life, technique: "disc", knock: 120, home: 2.2 });
        }
        emit(ev("discLaunch", i, p.x + p.aimX * 50, p.y - 80, p.z + p.aimZ * 50));
      },
      supernova(i) {
        const p = P[i], ti = targetOf(i);
        let tx, tz;
        if (ti >= 0 && horiz(p, P[ti]) < T.supernova.maxDist) { tx = P[ti].x; tz = P[ti].z; } else { const a = aimPoint(i, T.supernova.maxDist); tx = a[0]; tz = a[2]; }
        aux[i].areas.push({ kind: "supernova", t: T.supernova.delay, x: tx, z: tz, r: T.supernova.r, dmg: T.supernova.dmg, up: -350, power: 380, high: true });
        emit(ev("supernovaWarn", i, tx, GROUND, tz, { r: T.supernova.r, delay: T.supernova.delay }));
      },
      // ----- Higuruma -----
      gavel(i) {
        const p = P[i];
        p.attackTime = 0.26;
        return meleeHit(i, T.gavel.reach, T.gavel.radius, T.gavel.dmg, { technique: "gavel", stagger: 0.35, power: T.gavel.knock, up: -180 }, "gavel") >= 0;
      },
      gavelThrow(i) {
        const p = P[i];
        p.slashTime = 0.24;
        const pr = spawn(i, "gavel", { speed: T.gavelThrow.speed, radius: T.gavelThrow.radius, dmg: T.gavelThrow.dmg, life: T.gavelThrow.life, technique: "gavelThrow", knock: T.gavelThrow.knock, stagger: 0.3, home: 1.0 });
        emit(ev("gavelThrow", i, pr.x, pr.y, pr.z));
      },
      sword(i) {
        const p = P[i];
        p.attackTime = 0.3; p.slashTime = 0.3;
        meleeHit(i, T.sword.reach, T.sword.radius, T.sword.dmg, { technique: "sword", stagger: 0.5, power: 650, up: -260 }, "execSword");
      },
      // ----- God of Chaos -----
      glitch(i) { // a corrupted packet: on hit an error window pops up on the victim's screen and locks the techniques
        const p = P[i], C = T.chaos.glitch;
        p.slashTime = 0.2;
        const yaw = Math.atan2(p.aimZ, p.aimX), h = Math.hypot(p.aimX, p.aimZ) || 1;
        for (let k = 0; k < C.n; k += 1) {
          const off = (k - (C.n - 1) / 2) * C.spread;
          const pr = spawn(i, "glitch", { dirX: Math.cos(yaw + off) * h, dirY: p.aimY, dirZ: Math.sin(yaw + off) * h, speed: C.speed, radius: C.radius, dmg: C.dmg, life: C.life, technique: "glitch", home: off ? C.home * 0.5 : C.home, stagger: 0.15, target: off ? -1 : undefined });
          pr.effect = "popup";
        }
        emit(ev("glitchShot", i, p.x + p.aimX * 60, p.y - 78, p.z + p.aimZ * 60));
      },
      freeze(i) { // lag: on hit the victim hangs in place
        const p = P[i], C = T.chaos.freeze;
        p.slashTime = 0.25;
        const pr = spawn(i, "freeze", { speed: C.speed, radius: C.radius, dmg: C.dmg, life: C.life, technique: "freeze", home: C.home });
        pr.effect = "freeze";
        emit(ev("freezeShot", i, pr.x, pr.y, pr.z));
      },
      laser(i) {
        const p = P[i];
        p.laserTime = T.chaos.laser.time; aux[i].laserT = 0;
        [p.beamX, p.beamY, p.beamZ] = [p.aimX, p.aimY, p.aimZ];
        emit(ev("chaosLaserStart", i, p.x, p.y - 100, p.z));
      },
      wall(i) { // a glitch wall across the aim line: stops enemies and their projectiles (not the god's own team)
        const p = P[i], C = T.chaos.wall;
        const h = Math.hypot(p.aimX, p.aimZ) || 1, fx = p.aimX / h, fz = p.aimZ / h;
        const cx = p.x + fx * C.dist, cz = p.z + fz * C.dist, sx = -fz * C.len / 2, sz = fx * C.len / 2;
        const w = { id: nextId++, owner: i, team: p.team, x1: cx - sx, z1: cz - sz, x2: cx + sx, z2: cz + sz, h: C.h, life: C.life };
        G.walls = G.walls.filter((x) => x.owner !== i); // one wall per god
        G.walls.push(w);
        emit(ev("wallUp", i, cx, GROUND, cz));
      },
      // ----- God of Balance -----
      eyes(i) {
        const p = P[i];
        p.eyesTime = T.balance.eyes.time; aux[i].eyesT = 0;
        [p.beamX, p.beamY, p.beamZ] = [p.aimX, p.aimY, p.aimZ];
        emit(ev("eyeLaser", i, p.x, p.y - 118, p.z));
      },
      mark(i) { // far from the mark: teleport to it; at the mark (or none yet): put the mark here
        const p = P[i], C = T.balance.mark;
        if (!p.markOn || Math.hypot(p.x - p.markX, p.z - p.markZ) < C.near) {
          p.markOn = true; p.markX = p.x; p.markY = Math.min(GROUND, p.y); p.markZ = p.z;
          emit(ev("markSet", i, p.x, GROUND, p.z));
          return C.setCd;
        }
        const fx = p.x, fy = p.y, fz = p.z;
        p.x = p.markX; p.y = p.markY; p.z = p.markZ; p.vx = p.vy = p.vz = 0;
        p.invincibleTime = Math.max(p.invincibleTime, C.iframes);
        p.rushTime = 0; p.dashTime = 0;
        emit(ev("markTele", i, fx, fy - 70, fz, { tx: p.x, ty: p.y - 70, tz: p.z }));
        return ownsDomain(i) ? C.domainCd : C.cd;
      },
      godHeal(i) {
        const p = P[i];
        const healed = Math.round(Math.min(T.balance.heal.amount, p.maxHealth - p.health));
        p.health = Math.min(p.maxHealth, p.health + healed);
        emit(ev("rctHealed", i, p.x, p.y - 60, p.z, { healed, perfect: false, god: true }));
      },
      objection(i) {
        const p = P[i];
        p.cursedTime = 0.35;
        emit(ev("objection", i, p.x, p.y - 60, p.z, { r: T.objection.r }));
        for (const j of enemies(i)) {
          const t = P[j];
          if (horiz(p, t) > T.objection.r || Math.abs(t.y - p.y) > 160) continue;
          t.fireCharge = 0; t.purpleCharge = 0; if (t.loveStage && t.loveStage !== "beam") t.loveStage = null;
          hurt(j, T.objection.dmg, i, Object.assign({ technique: "objection", stagger: 0.3 }, knock(p, j, T.objection.knock, -250)));
          if (G.phase !== "fighting") return;
        }
      },
    };
    // one melee strike in front of i: returns the enemy hit (or -1); minions in reach take the hit otherwise
    function meleeHit(i, reach, radius, dmg, o, evName) {
      const p = P[i];
      const hx = p.x + p.aimX * reach, hy = p.y - 78 + p.aimY * reach, hz = p.z + p.aimZ * reach;
      emit(ev(evName, i, hx, hy, hz, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ }));
      const ti = enemyNear(i, hx, hy, hz, radius);
      if (ti >= 0) {
        hurt(ti, dmg, i, Object.assign({ technique: o.technique, x: hx, y: hy, z: hz, stagger: o.stagger }, knock(p, ti, o.power || 0, o.up || 0)));
        return ti;
      }
      const r = enemyRika(i, hx, hy, hz, radius + 30);
      if (r) hurtRika(r, dmg * 1.5, i);
      return -1;
    }
    // Idle Transfiguration: slowed + damage over time on the soul
    function soulMark(ti, by, time) {
      const t = P[ti];
      if (!alive(t)) return;
      t.soulTime = Math.max(t.soulTime, time); t.soulBy = by;
      if (aux[ti].soulT <= 0) aux[ti].soulT = T.touch.soulEvery;
      emit(ev("soulMark", by, t.x, t.y - 60, t.z, { target: ti }));
    }

    // ---------- Rika ----------
    function summonRika(i) {
      const p = P[i];
      const r = { id: nextId++, kind: "rika", owner: i, team: p.team, x: p.x - p.aimX * 70, y: p.y - 70, z: p.z - p.aimZ * 70, health: T.rika.hp, maxHealth: T.rika.hp, attackCooldown: 0.6, life: T.rika.life, target: -1 };
      G.rikas.push(r);
      emit(ev("rikaSummon", i, r.x, r.y, r.z));
    }
    // Megumi's shadow dog / Mahito's transfigured humans: same chase-and-bite AI as Rika
    function summonMinion(i, kind, side = 0) {
      const p = P[i], st = MINION[kind], sx = -p.aimZ, sz = p.aimX;
      const r = { id: nextId++, kind, owner: i, team: p.team, x: p.x + p.aimX * 40 + sx * side * 70, y: GROUND - 30, z: p.z + p.aimZ * 40 + sz * side * 70,
        health: st.hp, maxHealth: st.hp, attackCooldown: 0.4, life: st.life, target: -1 };
      G.rikas.push(r);
      emit(ev(kind + "Summon", i, r.x, r.y, r.z));
    }
    function removeRika(r, defeated) {
      G.rikas = G.rikas.filter((x) => x !== r);
      r.health = 0;
      const o = P[r.owner];
      if (r.kind === "rika") o.fireCooldown = Math.max(o.fireCooldown, T.rika.cd);
      if (defeated) emit(ev("rikaDefeated", r.owner, r.x, r.y, r.z, { kind: r.kind }));
    }
    function hurtRika(r, amount, ai) {
      if (r.health <= 0 || G.phase !== "fighting") return;
      r.health = Math.round((r.health - amount) * 10) / 10;
      emit(ev("rikaHit", ai, r.x, r.y, r.z));
      if (r.health <= 0) removeRika(r, true);
    }
    const enemyRika = (i, x, y, z, rad) => G.rikas.find((r) => P[r.owner].team !== P[i].team && Math.hypot(r.x - x, r.y - y, r.z - z) < rad);

    // ---------- class kits: E / Q / R / X ----------
    function tech(i, key) {
      const p = P[i], a = aux[i];
      if (p.burnout) {
        if (a.burnoutNag <= 0) { emit({ type: "burnout", player: i }); a.burnoutNag = 2; }
        return true;
      }
      if (p.simpleTime > 0 || p.fireCharge > 0) return false;
      // Higuruma's verdict: techniques confiscated
      if (p.confiscTime > 0) {
        if (a.burnoutNag <= 0) { emit({ type: "confiscated", player: i, left: Math.ceil(p.confiscTime) }); a.burnoutNag = 2; }
        return true;
      }
      // the chaos god's error window: techniques hang until it is closed
      if (p.popupTime > 0) {
        if (a.burnoutNag <= 0) { emit({ type: "popupBlock", player: i }); a.burnoutNag = 1; }
        return true;
      }
      const ownDomain = ownsDomain(i);
      const jackpot = p.jackpotTime > 0;
      switch (p.classId) {
        case "duelist":
          if (key === "E" && p.slashCooldown <= 0) { TECH.slash(i); p.slashCooldown = T.slash.cd; return true; }
          if (key === "Q" && p.fireCooldown <= 0) { p.fireCharge = T.fireCharge; emit({ type: "fireCharge", player: i }); return true; }
          if (key === "R" && p.purpleCooldown <= 0) { p.purpleCooldown = TECH.cleave(i) ? T.cleave.cd : T.cleave.missCd; return true; }
          if (key === "X" && p.extraCooldown <= 0) { TECH.web(i); p.extraCooldown = T.web.cd; return true; }
          break;
        case "gojo":
          if (key === "E" && p.slashCooldown <= 0) { TECH.blue(i); p.slashCooldown = T.blue.cd; return true; }
          if (key === "Q" && p.fireCooldown <= 0) { TECH.red(i); p.fireCooldown = T.red.cd; return true; }
          if (key === "R" && p.purpleCooldown <= 0 && p.purpleCharge <= 0) { p.purpleCharge = T.purpleCharge; p.vx = 0; p.vz = 0; emit(ev("purpleCharge", i, p.x, p.y - 70, p.z)); return true; }
          if (key === "X" && p.extraCooldown <= 0) { TECH.blink(i); p.extraCooldown = T.blink.cd; return true; }
          break;
        case "yuta":
          if (key === "E") {
            if (p.copiedTechnique) {
              const t = p.copiedTechnique;
              if (!ownDomain) p.copiedTechnique = null;
              if (t === "slash") TECH.slash(i, T.copy.scale, true); else TECH[t](i, T.copy.scale);
              p.slashCooldown = ownDomain ? 1.5 : T.copy.useCd;
              return true;
            } else if (p.slashCooldown <= 0) {
              p.copyTime = T.copy.aura; p.slashCooldown = T.copy.cd;
              emit(ev("copyStart", i, p.x, p.y - 60, p.z));
              return true;
            }
          }
          if (key === "Q" && !myRika(i) && p.fireCooldown <= 0) { summonRika(i); return true; }
          if (key === "R" && myRika(i) && p.purpleCooldown <= 0 && !p.loveStage) {
            p.loveStage = "gather"; p.loveTime = T.love.gather; p.vx = 0; p.vz = 0;
            emit(ev("loveStart", i, p.x, p.y - 60, p.z));
            return true;
          }
          if (key === "X" && p.extraCooldown <= 0) { TECH.speech(i); p.extraCooldown = T.speech.cd; return true; }
          break;
        case "hakari":
          if (key === "E" && p.slashCooldown <= 0) {
            if (jackpot) { TECH.rush(i); p.slashCooldown = T.rush.cd; } else { TECH.door(i); p.slashCooldown = T.door.cd; }
            return true;
          }
          if (key === "Q" && p.fireCooldown <= 0) {
            if (jackpot) { TECH.energy(i); p.fireCooldown = T.energy.cd; } else { TECH.ball(i); p.fireCooldown = T.ball.cd; }
            return true;
          }
          if (key === "R" && p.purpleCooldown <= 0) { TECH.strike(i); p.purpleCooldown = T.strike.cd; return true; }
          if (key === "X" && p.extraCooldown <= 0) { TECH.barrage(i, jackpot ? 1.3 : 1); p.extraCooldown = jackpot ? T.barrage.jackCd : T.barrage.cd; return true; }
          break;
        case "itadori":
          if (key === "E" && p.slashCooldown <= 0) { p.slashCooldown = TECH.divergent(i) ? T.divergent.cd : T.divergent.missCd; return true; }
          if (key === "Q" && p.fireCooldown <= 0) { TECH.rush(i, T.kick.scale); p.fireCooldown = T.kick.cd; emit(ev("manjiKick", i, p.x, p.y - 50, p.z)); return true; }
          if (key === "R" && p.purpleCooldown <= 0) { p.focusTime = T.focus.time; p.purpleCooldown = T.focus.cd; emit(ev("focus", i, p.x, p.y - 70, p.z)); return true; }
          if (key === "X" && p.extraCooldown <= 0) { TECH.slash(i, T.yujiSlash.scale); p.extraCooldown = T.yujiSlash.cd; return true; }
          break;
        case "megumi":
          if (key === "E" && p.slashCooldown <= 0 && !myMinions(i, "dog").length) { summonMinion(i, "dog", 1); p.slashCooldown = T.dog.cd; return true; }
          if (key === "Q" && p.fireCooldown <= 0) { TECH.nue(i); p.fireCooldown = T.nue.cd; return true; }
          if (key === "R" && p.purpleCooldown <= 0) { TECH.elephant(i); p.purpleCooldown = T.elephant.cd; return true; }
          if (key === "X" && p.extraCooldown <= 0) { TECH.shadowDive(i); p.extraCooldown = T.shadow.cd; return true; }
          break;
        case "jogo":
          if (key === "E" && p.slashCooldown <= 0) { TECH.ember(i); p.slashCooldown = T.ember.cd; return true; }
          if (key === "Q" && p.fireCooldown <= 0) { TECH.volcano(i); p.fireCooldown = T.volcano.cd; return true; }
          if (key === "R" && p.purpleCooldown <= 0 && p.purpleCharge <= 0) { p.purpleCharge = T.meteor.charge; p.vx = 0; p.vz = 0; emit(ev("meteorCharge", i, p.x, p.y - 70, p.z)); return true; }
          if (key === "X" && p.extraCooldown <= 0) { TECH.nova(i); p.extraCooldown = T.nova.cd; return true; }
          break;
        case "mahito":
          if (key === "E" && p.slashCooldown <= 0) { p.slashCooldown = TECH.touch(i) ? T.touch.cd : T.touch.missCd; return true; }
          if (key === "Q" && p.fireCooldown <= 0 && !myMinions(i, "husk").length) { for (let k = 0; k < T.husk.n; k += 1) summonMinion(i, "husk", k ? -1 : 1); p.fireCooldown = T.husk.cd; return true; }
          if (key === "R" && p.purpleCooldown <= 0) { TECH.blade(i); p.purpleCooldown = T.blade.cd; return true; }
          if (key === "X" && p.extraCooldown <= 0) { TECH.isomer(i); p.extraCooldown = T.isomer.cd; return true; }
          break;
        case "todo":
          if (key === "E" && p.slashCooldown <= 0) { p.slashCooldown = TECH.swap(i) ? T.swap.cd : T.swap.missCd; return true; }
          if (key === "Q" && p.fireCooldown <= 0) { TECH.rock(i); p.fireCooldown = T.rock.cd; return true; }
          if (key === "R" && p.purpleCooldown <= 0) { p.purpleCooldown = TECH.suplex(i) ? T.suplex.cd : T.suplex.missCd; return true; }
          if (key === "X" && p.extraCooldown <= 0) { TECH.clap(i); p.extraCooldown = T.clap.cd; return true; }
          break;
        case "nanami":
          if (key === "E" && p.slashCooldown <= 0) { p.slashCooldown = TECH.ratio(i) ? T.ratio.cd : T.ratio.missCd; return true; }
          if (key === "Q" && p.fireCooldown <= 0) { TECH.collapse(i); p.fireCooldown = T.collapse.cd; return true; }
          if (key === "R" && p.purpleCooldown <= 0) {
            if (G.roundClock < T.overtime.after) { if (a.burnoutNag <= 0) { emit({ type: "overtimeLocked", player: i, left: Math.ceil(T.overtime.after - G.roundClock) }); a.burnoutNag = 1.5; } return true; }
            p.overtimeTime = T.overtime.time; p.purpleCooldown = T.overtime.cd;
            emit(ev("overtime", i, p.x, p.y - 70, p.z));
            return true;
          }
          if (key === "X" && p.extraCooldown <= 0) { p.counterTime = T.counter.time; p.extraCooldown = T.counter.cd; p.vx *= 0.2; p.vz *= 0.2; emit(ev("counterStance", i, p.x, p.y - 70, p.z)); return true; }
          break;
        case "choso":
          if (key === "E" && p.slashCooldown <= 0) { TECH.blood(i); p.slashCooldown = T.blood.cd; return true; }
          if (key === "Q" && p.fireCooldown <= 0) { TECH.discs(i); p.fireCooldown = T.disc.cd; return true; }
          if (key === "R" && p.purpleCooldown <= 0) { TECH.supernova(i); p.purpleCooldown = T.supernova.cd; return true; }
          if (key === "X" && p.extraCooldown <= 0) { p.scaleTime = T.scale.time; p.extraCooldown = T.scale.cd; emit(ev("redScale", i, p.x, p.y - 70, p.z)); return true; }
          break;
        case "chaos":
          if (key === "E" && p.slashCooldown <= 0) { TECH.glitch(i); p.slashCooldown = T.chaos.glitch.cd; return true; }
          if (key === "Q" && p.fireCooldown <= 0) { TECH.freeze(i); p.fireCooldown = T.chaos.freeze.cd; return true; }
          if (key === "R" && p.purpleCooldown <= 0) { TECH.laser(i); p.purpleCooldown = T.chaos.laser.cd; return true; }
          if (key === "X" && p.extraCooldown <= 0) { TECH.wall(i); p.extraCooldown = T.chaos.wall.cd; return true; }
          break;
        case "balance":
          if (key === "E" && p.slashCooldown <= 0) { TECH.eyes(i); p.slashCooldown = T.balance.eyes.cd; return true; }
          if (key === "Q" && p.fireCooldown <= 0) { p.fireCooldown = TECH.mark(i); return true; }
          if (key === "R" && p.purpleCooldown <= 0) { for (let k = 0; k < T.balance.golem.n; k += 1) summonMinion(i, "golem", k ? -1 : 1); p.purpleCooldown = T.balance.golem.cd; return true; }
          if (key === "X" && p.extraCooldown <= 0) {
            if (p.health >= p.maxHealth) { if (a.burnoutNag <= 0) { emit({ type: "rctFull", player: i }); a.burnoutNag = 1; } return true; }
            TECH.godHeal(i); p.extraCooldown = T.balance.heal.cd; return true;
          }
          break;
        case "higuruma":
          if (key === "E" && p.slashCooldown <= 0) { p.slashCooldown = TECH.gavel(i) ? T.gavel.cd : T.gavel.missCd; return true; }
          if (key === "Q" && p.fireCooldown <= 0) { TECH.gavelThrow(i); p.fireCooldown = T.gavelThrow.cd; return true; }
          if (key === "R" && p.purpleCooldown <= 0 && !myMinions(i, "judge").length) { summonMinion(i, "judge", 1); p.purpleCooldown = T.judge.cd; return true; }
          if (key === "X" && p.extraCooldown <= 0) {
            if (p.swordTime > 0) { TECH.sword(i); p.extraCooldown = T.sword.cd; } else { TECH.objection(i); p.extraCooldown = T.objection.cd; }
            return true;
          }
          break;
      }
      return false;
    }

    // ---------- melee: 3-hit combo, heavy launcher / air slam, Black Flash ----------
    function punch(i) {
      const p = P[i], a = aux[i];
      const yuta = p.classId === "yuta";
      if (a.comboT > T.combo.window) a.combo = 0;
      const step = a.combo;
      a.combo = (a.combo + 1) % 3; a.comboT = 0;
      p.combo = step;
      p.punchCooldown = T.combo.cd[step] * (p.jackpotTime > 0 ? 0.8 : 1);
      p.attackTime = step === 2 ? 0.26 : 0.2;
      const reach = yuta ? T.combo.yutaReach : T.combo.reach;
      const hx = p.x + p.aimX * reach, hy = p.y - 78 + p.aimY * reach, hz = p.z + p.aimZ * reach;
      p.vx += p.aimX * (step === 2 ? 220 : 120); p.vz += p.aimZ * (step === 2 ? 220 : 120); // step in so combos keep contact
      emit(ev("punch", i, hx, hy, hz, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ, step }));
      const dmg = T.combo.dmg[step] * (yuta ? T.combo.yutaMul : 1) * (p.jackpotTime > 0 ? 1.3 : 1) * (p.focusTime > 0 ? T.focus.punch : 1) * (p.scaleTime > 0 ? T.scale.punch : 1) * (p.classId === "todo" ? T.swap.punch : 1);
      const ti = enemyNear(i, hx, hy, hz, T.combo.radius);
      if (ti >= 0) {
        const res = hurt(ti, dmg, i, Object.assign({ x: hx, y: hy, z: hz, src: "punch", stagger: step === 2 ? 0.32 : T.stagger }, knock(p, ti, T.combo.knock[step], T.combo.up[step])));
        if (res > 0) a.lastHitT = 0;
      } else {
        const r = enemyRika(i, hx, hy - 10, hz, 65);
        if (r) hurtRika(r, dmg, i);
      }
    }
    function startHeavy(i) {
      const p = P[i], a = aux[i];
      if (p.heavyCooldown > 0) return false;
      const yuji = p.classId === "itadori";
      a.heavyBF = a.lastHitT < (yuji ? T.yujiBfWindow : T.blackFlash.window) || rand() < T.blackFlash.chance || (yuji && (p.focusTime > 0 || ownsDomain(i)));
      p.heavyCooldown = T.heavy.cd;
      if (p.onGround) {
        p.heavyTime = T.heavy.windup; p.vx *= 0.3; p.vz *= 0.3;
        emit(ev("heavyStart", i, p.x, p.y - 70, p.z, { bf: a.heavyBF }));
      } else {
        a.slam = true; p.slamming = true;
        p.vy = T.heavy.slamSpeed; p.vx = p.aimX * 260; p.vz = p.aimZ * 260;
        emit(ev("slamStart", i, p.x, p.y - 70, p.z, { bf: a.heavyBF }));
      }
      return true;
    }
    function blackFlash(i, ti, x, y, z) {
      stats.blackFlashes[i] += 1;
      if (P[i].classId === "itadori") P[i].focusTime = 0;
      P[i].bfTime = 1.2;
      gainAwak(i, T.blackFlash.awak);
      emit(ev("blackFlash", i, x, y, z, { target: ti }));
    }
    function heavyHit(i) {
      const p = P[i], a = aux[i];
      p.attackTime = 0.26;
      const hx = p.x + p.aimX * T.heavy.reach, hy = p.y - 70 + p.aimY * T.heavy.reach, hz = p.z + p.aimZ * T.heavy.reach;
      emit(ev("heavy", i, hx, hy, hz, { aimX: p.aimX, aimY: p.aimY, aimZ: p.aimZ }));
      const ti = enemyNear(i, hx, hy, hz, T.heavy.radius);
      const bf = a.heavyBF; a.heavyBF = false;
      if (ti >= 0) {
        const res = hurt(ti, T.heavy.dmg * (bf ? T.blackFlash.mult : 1), i, Object.assign({ src: "heavy", x: hx, y: hy, z: hz, bf, stagger: 0.35 }, knock(p, ti, T.heavy.knock * (bf ? 1.8 : 1), T.heavy.launch)));
        if (res > 0 && bf) blackFlash(i, ti, hx, hy, hz);
      } else {
        const r = enemyRika(i, hx, hy, hz, 75);
        if (r) hurtRika(r, T.heavy.dmg * 1.5, i);
      }
    }
    function slamLand(i) {
      const p = P[i], a = aux[i];
      a.slam = false; p.slamming = false;
      const bf = a.heavyBF; a.heavyBF = false;
      emit(ev("slamLand", i, p.x, GROUND, p.z, { bf }));
      for (const j of enemies(i)) {
        const t = P[j], d = horiz(p, t);
        if (d > T.heavy.slamR || t.y < GROUND - 130) continue;
        const res = hurt(j, T.heavy.slamDmg * (bf ? T.blackFlash.mult : 1) * (1 - d / T.heavy.slamR * 0.4), i, Object.assign({ src: "heavy", bf, stagger: 0.3 }, knock(p, j, T.heavy.slamKnock, -360)));
        if (res > 0 && bf) blackFlash(i, j, t.x, t.y - 60, t.z);
        if (G.phase !== "fighting") return;
      }
      p.vx *= 0.2; p.vz *= 0.2;
    }

    function dash(i) {
      const p = P[i], inp = aux[i].input;
      const mx = inp.moveX, mz = inp.moveZ, moving = Math.hypot(mx, mz) > 0.2;
      let dx, dy, dz;
      if (moving) { dx = mx; dz = mz; dy = inp.jump ? T.dash.upDiag : 0; }
      else if (inp.jump) { dx = 0; dz = 0; dy = -1; }
      else { dx = p.aimX; dy = 0; dz = p.aimZ; }
      if (p.onGround && dy > 0) dy = 0;
      if (Math.hypot(dx, dy, dz) < 0.01) { dx = p.aimX; dz = p.aimZ; dy = 0; }
      [dx, dy, dz] = norm3(dx, dy, dz);
      const up = dy < -0.2;
      const sp = T.dash.speed * (up ? T.dash.upBoost : 1);
      p.vx = dx * sp; p.vy = dy * sp; p.vz = dz * sp;
      aux[i].dashUp = up;
      p.dashTime = T.dash.time; p.dashCooldown = T.dash.cd;
      if (dy < 0) p.onGround = false;
      emit(ev("dash", i, p.x, p.y - 58, p.z, { aimX: dx, aimY: dy, aimZ: dz }));
    }

    function trySimple(i) {
      const p = P[i];
      if (p.simpleCooldown > 0 || !alive(p) || p.grabbedBy !== null || voidStunned(i)) return false;
      p.simpleTime = T.simple.time; p.simpleCooldown = T.simple.cd;
      emit(ev("simpleDomain", i, p.x, p.y - 60, p.z));
      return true;
    }
    // Domain expansion with any number of casters:
    //  - nobody casting -> start casting; while casting anyone (ally or enemy) can join
    //  - an active domain can be challenged by an enemy or extended by an ally (casting again)
    //  - during a clash a third (or fourth) fighter can still jump in
    // When the casting settles, casters are grouped by team: one team = (fused) domain, 2+ teams = clash.
    const refineOf = (i) => T.domain.refine[P[i].classId] || 0;
    function tryDomain(i) {
      const p = P[i];
      if (p.domainCooldown > 0 || p.burnout || p.confiscTime > 0 || p.rct || !alive(p) || p.grabbedBy !== null || p.stunTime > 0 || voidStunned(i)) return false;
      if (!enemies(i).length) return false;
      const d = G.domain;
      const cast = () => ({ player: i, elapsed: 0, impacted: false });
      if (!d) {
        const nd = makeDomain("casting", i);
        nd.casts = [cast()];
        G.domain = nd;
      } else if (d.type === "casting") {
        if (d.casts.some((c) => c.player === i)) return false;
        d.casts.push(cast());
        if (d.challenger === null && P[d.owner].team !== p.team) d.challenger = i;
      } else if (d.type === "active") {
        if (d.owners.includes(i)) return false;
        const nd = makeDomain("casting", d.owners[0]);
        nd.enclosed = true; nd.visualTime = d.visualTime; nd.carry = d.time;
        nd.casts = d.owners.map((o) => ({ player: o, elapsed: T.domain.windup + T.domain.settle, impacted: true })).concat([cast()]);
        if (P[d.owners[0]].team !== p.team) nd.challenger = i;
        G.domain = nd;
      } else if (d.type === "clash") {
        if (d.sides.some((s) => s.players.includes(i))) return false;
        let side = d.sides.find((s) => s.team === p.team);
        if (!side) { side = { team: p.team, players: [] }; d.sides.push(side); }
        side.players.push(i);
        d.damage[i] += refineOf(i);
        d.time += T.domain.join;
        emit(ev("clashJoin", i, p.x, p.y - 60, p.z, { sides: d.sides.length, n: d.sides.reduce((a, s) => a + s.players.length, 0) }));
      } else return false;
      p.domainCooldown = T.domain.cd;
      p.fireCharge = 0; p.purpleCharge = 0;
      if (p.loveStage && p.loveStage !== "beam") p.loveStage = null;
      stats.domains[i] += 1;
      gainAwak(i, T.awak.domain);
      emit(ev("domainStart", i, p.x, p.y - 60, p.z));
      return true;
    }

    // ---------- RCT: press H to start, press H again while the needle is in the green zone ----------
    function rctPress(i) {
      const p = P[i];
      if (G.phase !== "fighting" || (G.domain && G.domain.type === "casting") || !alive(p)) return false;
      if (p.rct) {
        const r = p.rct, pos = r.elapsed / r.dur;
        if (pos >= r.zone && pos <= r.zone + r.w) rctSuccess(i, Math.abs(pos - (r.zone + r.w / 2)) <= r.pw / 2);
        else rctFail(i);
        return true;
      }
      if (!p.burnout && p.health >= p.maxHealth) { emit({ type: "rctFull", player: i }); return true; }
      if (isDisabled(i) || p.rctCooldown > 0 || p.purpleCharge > 0 || p.loveStage || p.cleaveTime > 0 || p.heavyTime > 0 || aux[i].slam) {
        emit({ type: "rctUnavailable", player: i, cd: Math.ceil(p.rctCooldown) });
        return true;
      }
      const r = p.rct = { id: nextId++, elapsed: 0, dur: T.rct.dur, zone: 0.42 + rand() * 0.28, w: T.rct.zoneW, pw: T.rct.perfectW };
      p.fireCharge = 0;
      emit(ev("rctStart", i, p.x, p.y - 60, p.z));
      if (levels[i]) {
        const ok = rand() < LEVELS[levels[i]].rctOk;
        aux[i].botRct = { t: (ok ? r.zone + r.w * (0.3 + rand() * 0.4) : (rand() < 0.5 ? r.zone - 0.12 : r.zone + r.w + 0.06)) * r.dur };
      }
      return true;
    }
    function rctSuccess(i, perfect) {
      const p = P[i];
      p.rct = null; p.rctCooldown = T.rct.cd;
      stats.rctOk[i] += 1;
      if (p.burnout) { p.burnout = false; aux[i].burnoutTime = 0; emit({ type: "rctRecovered", player: i }); }
      const healed = Math.round(Math.min(perfect ? T.rct.perfect : T.rct.heal, p.maxHealth - p.health));
      p.health = Math.min(p.maxHealth, p.health + healed);
      emit(ev("rctHealed", i, p.x, p.y - 60, p.z, { healed, perfect }));
    }
    function rctFail(i) {
      const p = P[i];
      p.rct = null; p.rctCooldown = T.rct.failCd;
      stats.rctFail[i] += 1;
      emit({ type: "rctFailed", player: i });
    }
    function rctStep(dt) {
      for (let i = 0; i < N; i += 1) {
        const p = P[i], r = p.rct, a = aux[i];
        if (!r) continue;
        r.elapsed += dt;
        if (a.botRct && r.elapsed >= a.botRct.t) { a.botRct = null; rctPress(i); continue; }
        if (r.elapsed >= r.dur) rctFail(i);
      }
    }

    // ---------- input ----------
    function setInput(i, msg) {
      if (!(i >= 0 && i < N) || !msg) return;
      const inp = aux[i].input, latch = aux[i].latch;
      for (const k of BOOL_KEYS) {
        if (!(k in msg)) continue;
        const v = !!msg[k];
        if (v && !inp[k]) latch[k] = T.buffer;
        inp[k] = v;
      }
      if (fin(msg.aimX) && fin(msg.aimY)) {
        const az = fin(msg.aimZ) ? msg.aimZ : 0;
        const l = Math.hypot(msg.aimX, msg.aimY, az);
        if (l > 0.01) { inp.aimX = msg.aimX / l; inp.aimY = msg.aimY / l; inp.aimZ = az / l; }
      }
      if (fin(msg.moveX) && fin(msg.moveZ)) {
        const l = Math.hypot(msg.moveX, msg.moveZ);
        const k = l > 1 ? 1 / l : 1;
        inp.moveX = msg.moveX * k; inp.moveZ = msg.moveZ * k;
      }
      if (fin(msg.target)) inp.target = msg.target | 0;
      if (msg.closePopup === true) closePopup(i);
    }

    // ---------- round flow ----------
    function startRound() {
      for (let i = 0; i < N; i += 1) resetPlayer(i);
      G.projectiles = []; G.rikas = []; G.domain = null; G.walls = []; G.hazards = []; G.split = { off: 0, target: 0 }; G.beamWar = null;
      G.phase = "countdown"; G.roundTimer = 3; G.winner = null; G.roundClock = 0;
      emit({ type: "round", round: G.round });
    }
    function aliveTeams() { return [...new Set(P.filter(alive).map((p) => p.team))]; }
    function checkRoundEnd() {
      if (G.phase !== "fighting") return;
      const t = aliveTeams();
      if (t.length <= 1) endRound(t.length ? t[0] : -1);
    }
    function endRound(team) {
      if (G.phase !== "fighting") return;
      G.phase = "roundOver"; G.winner = team; G.roundTimer = 2.8;
      stats.roundTimes.push(G.roundClock);
      if (team >= 0) {
        G.teamScore[team] += 1;
        emit({ type: "roundWin", team });
        if (G.teamScore[team] >= G.roundsToWin) { G.matchWinner = team; emit({ type: "matchWin", team }); }
      } else emit({ type: "roundDraw" });
      G.domain = null; G.projectiles = []; G.rikas = []; G.walls = []; G.hazards = []; G.beamWar = null;
      for (const p of P) {
        p.grabbedBy = null; p.rct = null; p.loveStage = null; p.fireCharge = 0; p.purpleCharge = 0; p.cleaveTime = 0; p.heavyTime = 0;
        p.stunTime = 0; p.simpleTime = 0; p.rushTime = 0; p.dashTime = 0; p.copyTime = 0; p.staggerTime = 0; p.slamming = false;
      }
    }
    function timeUp() {
      const score = {};
      for (const p of P) if (alive(p)) score[p.team] = (score[p.team] || 0) + p.health / p.maxHealth;
      const best = Object.entries(score).sort((a, b) => b[1] - a[1]);
      emit({ type: "timeUp" });
      endRound(best.length && (best.length === 1 || best[0][1] - best[1][1] > 0.01) ? Number(best[0][0]) : -1);
    }

    // ---------- per-frame ----------
    function tickTimers(i, dt) {
      const p = P[i], a = aux[i];
      if (p.dashTime > 0 && p.dashTime <= dt) {
        if (a.dashUp && p.rushTime <= 0) { p.vx *= 0.5; p.vz *= 0.5; p.vy *= T.dash.upKeep; } else { p.vx *= 0.4; p.vz *= 0.4; p.vy *= 0.3; }
        a.dashUp = false;
      }
      const cdt = p.awakTime > 0 ? dt * T.awak.cdRate : dt;
      for (const k of CDS) if (p[k] > 0) p[k] = Math.max(0, p[k] - cdt);
      for (const k of TIMERS) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
      for (const k in a.latch) if (a.latch[k] > 0) a.latch[k] -= dt;
      a.comboT += dt; a.lastHitT += dt;
      if (a.comboT > T.combo.window) { a.combo = 0; p.combo = 0; }
      if (a.burnoutNag > 0) a.burnoutNag -= dt;
      if (p.burnout) { a.burnoutTime -= dt; if (a.burnoutTime <= 0) p.burnout = false; }
      if (p.awakTime > 0) { p.awakTime = Math.max(0, p.awakTime - dt); if (p.awakTime <= 0) { p.awak = 0; emit({ type: "awakenEnd", player: i }); } }
      if (p.jackpotTime > 0 && alive(p)) p.health = Math.min(p.maxHealth, p.health + T.gamble.regen * dt);
      a.calm += dt;
      if (p.scaleTime > 0 && alive(p)) p.health = Math.min(p.maxHealth, p.health + T.scale.regen * dt);
      if (p.classId === "balance" && alive(p) && ownsDomain(i)) p.health = Math.min(p.maxHealth, p.health + T.balance.domain.regen * dt);
      if (p.classId === "mahito" && alive(p) && a.calm > T.mahito.regenDelay && p.health < p.maxHealth) p.health = Math.min(p.maxHealth, p.health + T.mahito.regen * dt);
    }
    function setAim(p, inp) { p.aimX = inp.aimX; p.aimY = inp.aimY; p.aimZ = inp.aimZ; p.aim = Math.atan2(p.aimZ, p.aimX); }
    function control(i) {
      const p = P[i], a = aux[i], inp = a.input;
      if (!alive(p)) return;
      if (p.loveStage !== "beam" && p.blinkTime <= 0.2) setAim(p, inp);
      p.target = targetOf(i);
      const W = G.beamWar;
      if (W && (W.c === i || W.b === i)) {
        if (pressed(i, "punch")) { used(i, "punch"); W.pos += (W.c === i ? 1 : -1) * T.beamWar.push; W.clicks[W.c === i ? 0 : 1] += 1; }
        for (const k of ["slash", "fire", "purple", "extra", "heavy", "dash"]) used(i, k);
        return;
      }
      if (pressed(i, "simple") && trySimple(i)) used(i, "simple");
      if (pressed(i, "domain") && tryDomain(i)) used(i, "domain");
      if (G.domain && G.domain.type === "casting") return;
      if (pressed(i, "rct") && rctPress(i)) used(i, "rct");
      if (isDisabled(i) || isBusy(i) || p.staggerTime > 0) return;
      if (pressed(i, "jump")) {
        if (p.onGround) { p.vy = -JUMP_V; p.onGround = false; emit({ type: "jump", player: i }); used(i, "jump"); }
        else if (a.airJumps > 0) { a.airJumps -= 1; p.vy = -JUMP_V * 0.85; emit({ type: "jump", player: i, air: true }); used(i, "jump"); }
      }
      if (p.shadowTime > 0) return; // hidden in the shadows: move only
      if (pressed(i, "dash") && p.dashCooldown <= 0) { used(i, "dash"); dash(i); return; }
      // inside his own domain the chaos god throws lasers and bolts instead of punches
      if (p.classId === "chaos" && ownsDomain(i)) {
        const C = T.chaos.domain;
        if (pressed(i, "heavy") && p.heavyCooldown <= 0) {
          used(i, "heavy"); p.heavyCooldown = C.orb.cd; p.attackTime = 0.26;
          spawn(i, "chaosOrb", { speed: C.orb.speed, radius: C.orb.radius, dmg: C.orb.dmg, life: 1.2, technique: "chaosOrb", home: C.orb.home, knock: C.orb.knock, stagger: 0.35 });
          emit(ev("chaosBolt", i, p.x, p.y - 80, p.z, { big: true }));
        }
        if ((inp.punch || pressed(i, "punch")) && p.punchCooldown <= 0) {
          used(i, "punch"); p.punchCooldown = C.bolt.cd; p.attackTime = 0.18;
          spawn(i, "chaosBolt", { speed: C.bolt.speed, radius: C.bolt.radius, dmg: C.bolt.dmg, life: 0.9, technique: "chaosBolt", home: C.bolt.home, stagger: 0.12 });
          emit(ev("chaosBolt", i, p.x, p.y - 80, p.z));
        }
      }
      if (pressed(i, "heavy") && startHeavy(i)) { used(i, "heavy"); return; }
      for (const [k, key] of [["slash", "E"], ["fire", "Q"], ["purple", "R"], ["extra", "X"]]) {
        if (pressed(i, k) && tech(i, key)) { used(i, k); if (isBusy(i) || G.phase !== "fighting") return; }
      }
      if ((inp.punch || pressed(i, "punch")) && p.punchCooldown <= 0) { used(i, "punch"); punch(i); }
    }
    // ---------- broken arena (chaos domain): 4 pieces pushed apart along the diagonals ----------
    function pieceOf(x, z) {
      const off = G.split.off / Math.SQRT2;
      const qx = x >= CX ? 1 : -1, qz = z >= CZ ? 1 : -1;
      return { qx, qz, ox: CX + qx * off, oz: CZ + qz * off };
    }
    // floor height of the broken arena under (x, z): the piece is lifted and tilted in proportion to how far it has drifted
    function floorY(x, z) {
      if (G.split.off < 1) return GROUND;
      const pc = pieceOf(x, z), k = T.split.pieces[pc.qx + "," + pc.qz], s = G.split.off / T.split.off;
      return GROUND - s * (k.up + k.kx * (x - pc.ox) + k.kz * (z - pc.oz));
    }
    function onFloor(x, z) {
      if (G.split.off < 1) return true;
      const pc = pieceOf(x, z), lx = x - pc.ox, lz = z - pc.oz;
      return lx * pc.qx >= 0 && lz * pc.qz >= 0 && Math.hypot(lx, lz) <= RADIUS;
    }
    function splitStep(dt) {
      const s = G.split;
      if (s.off === s.target) return;
      const prev = s.off;
      s.off = s.off < s.target ? Math.min(s.target, s.off + T.split.speed * dt) : Math.max(s.target, s.off - T.split.speed * dt);
      const d = (s.off - prev) / Math.SQRT2;
      // everything standing on a piece moves with it
      const carry = (o) => { const qx = o.x >= CX ? 1 : -1, qz = o.z >= CZ ? 1 : -1; o.x += qx * d; o.z += qz * d; };
      for (const p of P) if (alive(p) && p.grabbedBy === null) { carry(p); if (p.stunTime > 0) { p.stunX = p.x; p.stunZ = p.z; } }
      for (const r of G.rikas) carry(r);
      for (const w of G.walls) { const qx = (w.x1 + w.x2) / 2 >= CX ? 1 : -1, qz = (w.z1 + w.z2) / 2 >= CZ ? 1 : -1; w.x1 += qx * d; w.x2 += qx * d; w.z1 += qz * d; w.z2 += qz * d; }
      if (s.off === 0 && prev > 0) emit({ type: "arenaMended" });
    }
    function fellIntoVoid(p) {
      const pc = pieceOf(p.x, p.z), m = 70;
      // back onto the nearest piece, a little in from the broken edge
      let lx = p.x - pc.ox, lz = p.z - pc.oz;
      if (lx * pc.qx < m) lx = pc.qx * m;
      if (lz * pc.qz < m) lz = pc.qz * m;
      const l = Math.hypot(lx, lz);
      if (l > RADIUS - 40) { lx *= (RADIUS - 40) / l; lz *= (RADIUS - 40) / l; }
      p.x = pc.ox + lx; p.z = pc.oz + lz; p.y = floorY(p.x, p.z) - 260; p.vx = p.vz = 0; p.vy = 0;
      emit(ev("voidFall", p.index, p.x, p.y - 60, p.z));
      hurt(p.index, T.split.fallDmg, -1, { unblockable: true, src: "void", stagger: 0.4 });
    }
    function wallPush(p, a) {
      if (a) a.wallHit = 0;
      for (const w of G.walls) {
        if (GROUND - p.y > w.h) continue;
        const vx = w.x2 - w.x1, vz = w.z2 - w.z1, L2 = vx * vx + vz * vz || 1;
        const k = clamp(((p.x - w.x1) * vx + (p.z - w.z1) * vz) / L2, 0, 1);
        const cx = w.x1 + vx * k, cz = w.z1 + vz * k, dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), min = T.chaos.wall.thick / 2 + 24;
        if (d >= min) continue;
        let nx, nz;
        if (d > 0.01) { nx = dx / d; nz = dz / d; } else { const l = Math.sqrt(L2); nx = -vz / l; nz = vx / l; }
        p.x = cx + nx * min; p.z = cz + nz * min;
        const into = p.vx * nx + p.vz * nz;
        if (into < 0 && p.vx !== undefined) { p.vx -= into * nx; p.vz -= into * nz; }
        if (a) a.wallHit = 1;
      }
    }
    // a laser (start -> end, 3D) crossing a wall below its top shatters it into debris
    function laserBreaksWalls(sx, sy, sz, ex, ey, ez, by) {
      if (!G.walls.length) return;
      for (const w of G.walls) {
        const rx = ex - sx, rz = ez - sz, qx = w.x2 - w.x1, qz = w.z2 - w.z1, den = rx * qz - rz * qx;
        if (Math.abs(den) < 1e-6) continue;
        const t = ((w.x1 - sx) * qz - (w.z1 - sz) * qx) / den, u = ((w.x1 - sx) * rz - (w.z1 - sz) * rx) / den;
        if (t < 0 || t > 1 || u < -0.05 || u > 1.05) continue;
        if (GROUND - (sy + (ey - sy) * t) > w.h + 10) continue;
        w.life = 0;
        emit(ev("wallBreak", by, sx + rx * t, sy + (ey - sy) * t, sz + rz * t, { x1: w.x1, z1: w.z1, x2: w.x2, z2: w.z2, h: w.h }));
      }
      G.walls = G.walls.filter((w) => w.life > 0);
    }
    function integrate(p, a, dt, gravity) {
      if (gravity) p.vy += GRAVITY * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (G.walls.length) wallPush(p, a);
      const split = G.split.off >= 1;
      const pc = split ? pieceOf(p.x, p.z) : { ox: CX, oz: CZ };
      const dx = p.x - pc.ox, dz = p.z - pc.oz, r = Math.hypot(dx, dz);
      if (r > RADIUS) {
        const nx = dx / r, nz = dz / r;
        p.x = pc.ox + nx * RADIUS; p.z = pc.oz + nz * RADIUS;
        const out = p.vx * nx + p.vz * nz;
        if (out > 0) { p.vx -= out * nx; p.vz -= out * nz; }
      }
      if (p.y < CEIL) { p.y = CEIL; p.vy = Math.max(0, p.vy); }
      // over a gap between the pieces there is no floor: fall through
      const fy = split ? floorY(p.x, p.z) : GROUND;
      if (split && (!onFloor(p.x, p.z) || p.y > fy + 20)) {
        p.onGround = false;
        if (a.slam && p.y >= GROUND) { a.slam = false; p.slamming = false; }
        if (p.y > GROUND + T.split.fallDepth) fellIntoVoid(p);
        return;
      }
      if (p.y >= fy) {
        if (!p.onGround && p.vy > 350) emit(ev("land", p.index, p.x, fy, p.z));
        p.y = fy; p.vy = 0; p.onGround = true; a.airJumps = 1;
        if (a.slam) slamLand(p.index);
      } else p.onGround = false;
    }
    function separate() {
      for (let i = 0; i < N; i += 1) for (let j = i + 1; j < N; j += 1) {
        const a = P[i], b = P[j];
        if (!alive(a) || !alive(b) || a.grabbedBy !== null || b.grabbedBy !== null || Math.abs(a.y - b.y) > 100) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d < 46 && d > 0.01) { const push = (46 - d) / 2; a.x -= dx / d * push; a.z -= dz / d * push; b.x += dx / d * push; b.z += dz / d * push; }
      }
    }
    function physics(i, dt) {
      const p = P[i], a = aux[i], inp = a.input;
      if (p.grabbedBy !== null) { p.vx = 0; p.vy = 0; p.vz = 0; return; }
      if (p.stunTime > 0) { p.x = p.stunX; p.y = p.stunY; p.z = p.stunZ; p.vx = 0; p.vy = 0; p.vz = 0; return; }
      if (p.dashTime > 0 || p.rushTime > 0 || a.strikeTime > 0 || a.slam) { integrate(p, a, dt, a.slam); return; }
      let mx = 0, mz = 0;
      if (!isDisabled(i) && !isBusy(i) && p.staggerTime <= 0) { mx = inp.moveX; mz = inp.moveZ; }
      const speed = T.speed[p.classId] * (p.fireCharge > 0 ? 0.55 : 1) * (p.simpleTime > 0 ? T.simple.speedScale : 1) * (p.awakTime > 0 ? T.awak.speed : 1)
        * (p.soulTime > 0 ? T.touch.slow : 1) * (p.shadowTime > 0 ? T.shadow.speed : 1) * (p.classId === "megumi" && ownsDomain(i) ? T.garden.speed : 1)
        * (p.scaleTime > 0 ? T.scale.speed : 1) * (p.overtimeTime > 0 ? T.overtime.speed : 1);
      const accel = Math.min(1, (!alive(p) ? 4 : p.hurtTime > 0 ? 5 : p.onGround ? 18 : 8) * dt);
      p.vx += (mx * speed - p.vx) * accel;
      p.vz += (mz * speed - p.vz) * accel;
      if (p.classId === "chaos" && p.onGround && ownsDomain(i) && !isDisabled(i)) { p.vy = -JUMP_V * 0.6; p.onGround = false; }
      // the gods fly: hold jump to rise, otherwise glide down slowly; the chaos god hovers during his own domain
      const fly = isGodId(p.classId) && alive(p) && !p.onGround && !isDisabled(i);
      if (fly) {
        const C = T.god;
        if (inp.jump && !isBusy(i)) p.vy += (-C.fly - p.vy) * Math.min(1, 6 * dt);
        else if (p.classId === "chaos" && ownsDomain(i) && p.y > GROUND - C.hover) p.vy += (-C.fly * 0.5 - p.vy) * Math.min(1, 4 * dt);
        else if (p.classId === "chaos" && ownsDomain(i)) p.vy *= Math.max(0, 1 - 5 * dt);
        else p.vy = Math.min(C.maxFall, p.vy + GRAVITY * C.glide * dt);
      }
      integrate(p, a, dt, !fly);
    }
    function specials(i, dt) {
      const p = P[i], a = aux[i];
      if (!alive(p)) return;
      // beams: the chaos god's laser (he steers it himself — it turns toward his aim at a limited speed) and the balance god's eye lasers
      if (p.laserTime > 0 && isDisabled(i)) p.laserTime = 0;
      if (p.eyesTime > 0 && isDisabled(i)) p.eyesTime = 0;
      const inWar = G.beamWar && (G.beamWar.c === i || G.beamWar.b === i);
      // both god beams are steered by the caster (they turn toward the aim at a limited speed) and only cost HP — no stagger,
      // so a god under fire can still move and answer with his own beam
      const beamOnNow = p.laserTime > 0 ? T.chaos.laser : p.eyesTime > 0 ? T.balance.eyes : null;
      if (beamOnNow && !inWar) {
        const C = beamOnNow;
        const [bx, by, bz] = [p.beamX, p.beamY, p.beamZ], [ax, ay, az] = [p.aimX, p.aimY, p.aimZ];
        const ang = Math.acos(clamp(bx * ax + by * ay + bz * az, -1, 1)), maxA = C.turn * dt;
        if (ang > 1e-4) { const k = Math.min(1, maxA / ang); [p.beamX, p.beamY, p.beamZ] = norm3(bx + (ax - bx) * k, by + (ay - by) * k, bz + (az - bz) * k); }
        a.laserT = (a.laserT || 0) - dt;
        if (a.laserT <= 0) { a.laserT += C.every; if (!beamHit(i, C.len, C.width, C.dmg, p.laserTime > 0 ? "laser" : "eyes", 0)) return; }
      }
      if (p.fireCharge > 0) {
        if (isDisabled(i)) { p.fireCharge = 0; p.fireCooldown = 5; }
        else { p.fireCharge -= dt; if (p.fireCharge <= 0) { p.fireCharge = 0; TECH.fire(i); p.fireCooldown = T.fire.cd; } }
      }
      if (p.purpleCharge > 0) {
        if (isDisabled(i)) { p.purpleCharge = 0; p.purpleCooldown = T.purple.failCd; }
        else {
          p.purpleCharge -= dt; p.vx = 0; p.vz = 0;
          if (p.purpleCharge <= 0) {
            p.purpleCharge = 0;
            if (p.classId === "jogo") { TECH.meteor(i); p.purpleCooldown = T.meteor.cd; } else { TECH.purple(i); p.purpleCooldown = T.purple.cd; }
          }
        }
      }
      if (p.shadowTime > 0) {
        p.shadowTime -= dt;
        if (p.shadowTime <= 0) { p.shadowTime = 0; TECH.shadowEmerge(i); if (G.phase !== "fighting") return; }
      }
      if (p.soulTime > 0) {
        a.soulT -= dt;
        if (a.soulT <= 0) {
          a.soulT += T.touch.soulEvery;
          hurt(i, T.touch.soulDmg, p.soulBy, { technique: "soul", fx: "none", unblockable: true });
          if (G.phase !== "fighting") return;
        }
      } else a.soulT = 0;
      if (a.areas.length) {
        for (const ar of a.areas) ar.t -= dt;
        const due = a.areas.filter((ar) => ar.t <= 0);
        a.areas = a.areas.filter((ar) => ar.t > 0);
        for (const ar of due) {
          if (ar.kind === "divergent") {
            const t = P[ar.target];
            if (isEnemy(i, ar.target) && horiz(p, t) < T.divergent.follow) {
              emit(ev("divergentImpact", i, t.x, t.y - 70, t.z));
              hurt(ar.target, ar.dmg, i, Object.assign({ technique: "divergent", stagger: 0.3, unblockable: true }, knock(p, ar.target, 420, -200)));
            }
          } else {
            emit(ev(ar.kind + "Hit", i, ar.x, GROUND, ar.z, { r: ar.r }));
            for (const j of enemies(i)) {
              const t = P[j];
              if (Math.hypot(t.x - ar.x, t.z - ar.z) > ar.r || t.y < GROUND - (ar.high ? 420 : 220)) continue;
              const [kx, kz] = hdir({ x: ar.x, z: ar.z }, t);
              hurt(j, ar.dmg, i, { technique: ar.kind, kx: kx * ar.power, kz: kz * ar.power, ky: ar.up, stagger: 0.35 });
              if (G.phase !== "fighting") return;
            }
            for (const r of [...G.rikas]) if (P[r.owner].team !== p.team && Math.hypot(r.x - ar.x, r.z - ar.z) <= ar.r + 30) hurtRika(r, ar.dmg * 1.5, i);
          }
          if (G.phase !== "fighting") return;
        }
      }
      if (p.heavyTime > 0) {
        if (isDisabled(i)) p.heavyTime = 0;
        else { p.heavyTime -= dt; if (p.heavyTime <= 0) { p.heavyTime = 0; heavyHit(i); if (G.phase !== "fighting") return; } }
      }
      if (a.barrage > 0) {
        if (isDisabled(i)) a.barrage = 0;
        else {
          a.barrageT -= dt;
          if (a.barrageT <= 0) {
            a.barrageT += T.barrage.every; a.barrage -= 1;
            p.attackTime = 0.09; p.cursedTime = 0.2;
            const hx = p.x + p.aimX * T.barrage.reach, hy = p.y - 78 + p.aimY * 40, hz = p.z + p.aimZ * T.barrage.reach;
            emit(ev("barrageHit", i, hx + (rand() - 0.5) * 40, hy + (rand() - 0.5) * 40, hz + (rand() - 0.5) * 40));
            const ti = enemyNear(i, hx, hy, hz, T.barrage.radius);
            if (ti >= 0) {
              const last = a.barrage === 0;
              hurt(ti, T.barrage.dmg * (a.barrageScale || 1), i, Object.assign({ technique: "barrage", x: hx, y: hy, z: hz, fx: last || a.barrage % 2 ? "hit" : "none", stagger: 0.2 },
                knock(p, ti, last ? 420 : 40, last ? -220 : 0)));
              if (G.phase !== "fighting") return;
            } else { const r = enemyRika(i, hx, hy, hz, T.barrage.radius + 20); if (r) hurtRika(r, T.barrage.dmg, i); }
          }
        }
      }
      if (p.cleaveTime > 0) {
        const tgt = P[a.cleaveTarget];
        if (!tgt || isDisabled(i) || tgt.grabbedBy !== i || !alive(tgt)) endCleave(i);
        else {
          p.cleaveTime -= dt; p.cleavePulse -= dt;
          if (p.cleavePulse <= 0) {
            p.cleavePulse += T.cleave.pulse;
            emit({ type: "cleaveSlash", player: i, target: a.cleaveTarget, x: tgt.x, y: tgt.y - 55, z: tgt.z });
            hurt(a.cleaveTarget, T.cleave.dmg * p.cleaveScale, i, { fx: "none", technique: "cleave", unblockable: true });
            if (G.phase !== "fighting") return;
          }
          if (p.cleaveTime <= 0) endCleave(i);
        }
      }
      if (a.strikeTime > 0) {
        a.strikeTime -= dt;
        const [sx, , sz] = a.strikeDir;
        const ti = a.strikeHit ? -1 : enemyNear(i, p.x + sx * 35, p.y - 70, p.z + sz * 35, 58);
        if (ti >= 0) {
          a.strikeHit = true; a.strikeTime = 0;
          hurt(ti, T.strike.dmg * a.strikeScale, i, { technique: "strike", kx: sx * T.strike.knock, kz: sz * T.strike.knock, ky: -260, stagger: 0.3 });
          if (G.phase !== "fighting") return;
        } else if (!a.strikeHit) {
          const r = enemyRika(i, p.x, p.y - 70, p.z, 75);
          if (r) { a.strikeHit = true; a.strikeTime = 0; hurtRika(r, T.strike.dmg * a.strikeScale * 1.5, i); }
        }
        if (a.strikeTime <= 0) { p.vx *= 0.25; p.vz *= 0.25; p.vy *= 0.2; }
      }
      if (p.rushTime > 0) {
        const hits = a.rushHits || (a.rushHits = []);
        const ti = enemyNear(i, p.x + p.rushAimX * 35, p.y - 70, p.z + p.rushAimZ * 35, 62, (t) => !hits.includes(t.index));
        if (ti >= 0) {
          hits.push(ti); p.rushHit = true;
          hurt(ti, T.rush.dmg * p.rushScale, i, { technique: "rush", kx: p.rushAimX * T.rush.knock, kz: p.rushAimZ * T.rush.knock, ky: -220, stagger: 0.3 });
          if (G.phase !== "fighting") return;
        }
        const r = enemyRika(i, p.x, p.y - 70, p.z, 75);
        if (r && !hits.includes("r" + r.id)) { hits.push("r" + r.id); hurtRika(r, T.rush.dmg * p.rushScale, i); }
        if (p.rushTime <= dt) { p.vx *= 0.3; p.vz *= 0.3; p.vy *= 0.2; }
      }
      if (a.doorPending) {
        a.doorPending.t -= dt;
        if (a.doorPending.t <= 0) {
          const dp = a.doorPending; a.doorPending = null;
          if (!TECH.doorClose(i, dp.x, dp.y, dp.z, dp.s) && p.classId === "hakari") p.slashCooldown = Math.min(p.slashCooldown, T.door.missCd);
          if (G.phase !== "fighting") return;
        }
      }
      if (p.loveStage) loveStep(i, dt);
    }
    function endCleave(i) {
      const p = P[i], a = aux[i], tgt = P[a.cleaveTarget];
      if (tgt && tgt.grabbedBy === i) {
        tgt.grabbedBy = null;
        const [dx, dz] = hdir(p, tgt);
        tgt.vx = dx * 450; tgt.vz = dz * 450; tgt.vy = -300; tgt.onGround = false;
      }
      p.cleaveTime = 0; a.cleaveTarget = null;
    }
    function segDist(sx, sy, sz, ex, ey, ez, px, py, pz) {
      const vx = ex - sx, vy = ey - sy, vz = ez - sz;
      const k = clamp(((px - sx) * vx + (py - sy) * vy + (pz - sz) * vz) / (vx * vx + vy * vy + vz * vz || 1), 0, 1);
      return Math.hypot(px - (sx + vx * k), py - (sy + vy * k), pz - (sz + vz * k));
    }
    // the chaos god's bugs: an error window on the victim's screen, or a freeze (lag) in place
    function glitchEffect(ti, kind, by) {
      const t = P[ti];
      if (!alive(t)) return;
      const ward = t.classId === "balance" ? T.balance.ward : 1; // balance keeps order: the chaos bugs last shorter on him
      if (kind === "popup") {
        t.popupTime = T.chaos.glitch.popup * ward; t.popupSeed = Math.floor(rand() * 1e6);
        t.popupKey = POPUP_KEYS[Math.floor(rand() * POPUP_KEYS.length)];
        t.fireCharge = 0; t.purpleCharge = 0;
        emit(ev("popup", by, t.x, t.y - 60, t.z, { target: ti, key: t.popupKey }));
      } else if (kind === "freeze") {
        t.stunTime = Math.max(t.stunTime, T.chaos.freeze.stun * ward); t.stunX = t.x; t.stunY = t.y; t.stunZ = t.z; t.vx = t.vy = t.vz = 0;
        t.heavyTime = 0; t.rushTime = 0; t.dashTime = 0; t.fireCharge = 0; t.purpleCharge = 0; t.rct = null;
        aux[ti].strikeTime = 0; aux[ti].barrage = 0; aux[ti].slam = false; t.slamming = false;
        if (t.loveStage && t.loveStage !== "beam") t.loveStage = null;
        t.frozenTime = T.chaos.freeze.stun * ward;
        emit(ev("freeze", by, t.x, t.y - 60, t.z, { target: ti }));
      }
    }
    function closePopup(i) {
      const p = P[i];
      if (!p || p.popupTime <= 0) return;
      p.popupTime = 0;
      emit({ type: "popupClosed", player: i });
    }
    // one tick of a god's beam from the head along p.beam*: false if the round ended
    function beamHit(i, len, width, dmg, technique, stagger) {
      const p = P[i], sx = p.x + p.beamX * 20, sy = p.y - 118, sz = p.z + p.beamZ * 20;
      if (p.beamY > 0.01) len = Math.min(len, (GROUND - sy) / p.beamY);
      // stone golems stand in the way: the beam stops at the first one and burns it instead
      let shield = null;
      for (const r of G.rikas) {
        if (r.kind !== "golem" || P[r.owner].team === p.team) continue;
        const k = (r.x - sx) * p.beamX + (r.y - 30 - sy) * p.beamY + (r.z - sz) * p.beamZ;
        if (k <= 0 || k >= len) continue;
        if (Math.hypot(sx + p.beamX * k - r.x, sy + p.beamY * k - (r.y - 30), sz + p.beamZ * k - r.z) < width + 45) { len = k; shield = r; }
      }
      const ex = sx + p.beamX * len, ey = sy + p.beamY * len, ez = sz + p.beamZ * len;
      if (shield) { hurtRika(shield, dmg * 0.5, i); emit(ev("beamBlocked", i, ex, ey, ez)); }
      laserBreaksWalls(sx, sy, sz, ex, ey, ez, i);
      emit(ev(technique === "eyes" ? "eyeBeam" : "chaosLaser", i, sx, sy, sz, { tx: ex, ty: ey, tz: ez }));
      for (const j of enemies(i)) {
        const t = P[j];
        const d = Math.min(segDist(sx, sy, sz, ex, ey, ez, t.x, t.y - 100, t.z), segDist(sx, sy, sz, ex, ey, ez, t.x, t.y - 55, t.z), segDist(sx, sy, sz, ex, ey, ez, t.x, t.y - 15, t.z));
        if (d > width + 20) continue;
        hurt(j, dmg, i, { technique, fx: (aux[i].beamN = (aux[i].beamN || 0) + 1) % 4 ? "none" : "hit", stagger, x: t.x, y: t.y - 60, z: t.z });
        if (G.phase !== "fighting") return false;
      }
      for (const r of [...G.rikas]) if (P[r.owner].team !== p.team && segDist(sx, sy, sz, ex, ey, ez, r.x, r.y, r.z) < width + 30) hurtRika(r, dmg, i);
      return true;
    }
    function loveStep(i, dt) {
      const p = P[i];
      const r = myRika(i);
      if (isDisabled(i) || (!r && p.loveStage !== "beam")) {
        p.loveStage = null; p.purpleCooldown = T.love.failCd;
        emit({ type: "loveInterrupted", player: i });
        return;
      }
      p.loveTime -= dt;
      if (p.loveStage === "gather") { if (p.loveTime <= 0) { p.loveStage = "charge"; p.loveTime = T.love.charge; } return; }
      if (p.loveStage === "charge") {
        if (p.loveTime <= 0) {
          p.loveStage = "beam"; p.loveTime = T.love.beam; p.loveAimX = p.aimX; p.loveAimY = p.aimY; p.loveAimZ = p.aimZ; p.loveHitCooldown = 0;
          emit(ev("loveBeam", i, p.x + p.aimX * 55, p.y - 58 + p.aimY * 55, p.z + p.aimZ * 55));
        }
        return;
      }
      if (p.loveHitCooldown <= 0) {
        p.loveHitCooldown = T.love.tick;
        const sx = p.x + p.loveAimX * 55, sy = p.y - 58 + p.loveAimY * 55, sz = p.z + p.loveAimZ * 55;
        const L = T.love.length, ex = sx + p.loveAimX * L, ey = sy + p.loveAimY * L, ez = sz + p.loveAimZ * L;
        aux[i].beamTicks += 1;
        laserBreaksWalls(sx, sy, sz, ex, ey, ez, i);
        for (const j of enemies(i)) {
          const t = P[j];
          const d = Math.min(segDist(sx, sy, sz, ex, ey, ez, t.x, t.y - 100, t.z), segDist(sx, sy, sz, ex, ey, ez, t.x, t.y - 60, t.z), segDist(sx, sy, sz, ex, ey, ez, t.x, t.y - 20, t.z));
          if (d <= T.love.width + 20) { hurt(j, T.love.dmg, i, { src: "love", fx: aux[i].beamTicks % 3 ? "none" : "hit" }); if (G.phase !== "fighting") return; }
        }
        for (const er of G.rikas.filter((x) => P[x.owner].team !== p.team)) if (segDist(sx, sy, sz, ex, ey, ez, er.x, er.y, er.z) <= T.love.width + 40) hurtRika(er, T.love.dmg * 2, i);
      }
      if (p.loveTime <= 0) {
        p.loveStage = null; p.purpleCooldown = T.love.cd;
        const rr = myRika(i);
        if (rr) removeRika(rr, false);
      }
    }
    function updateRikas(dt) {
      for (const r of [...G.rikas]) {
        if (G.phase !== "fighting") return;
        if (!G.rikas.includes(r)) continue;
        const ow = P[r.owner], st = MINION[r.kind] || T.rika, isRika = r.kind === "rika";
        if (voidStunned(r.owner)) continue;
        const love = isRika && ow.loveStage;
        if (!love) { r.life -= dt; if (r.life <= 0) { removeRika(r, false); continue; } }
        let oi = targetOf(r.owner);
        if (oi < 0) { let bd = Infinity; for (const j of enemies(r.owner)) { const d = Math.hypot(P[j].x - r.x, P[j].z - r.z); if (d < bd) { bd = d; oi = j; } } }
        r.target = oi;
        let tx, ty, tz, sp = st.speed;
        if (love) { tx = ow.x - ow.aimX * 50; ty = ow.y - 120; tz = ow.z - ow.aimZ * 50; sp *= 2; }
        else if (oi >= 0) {
          const o = P[oi], [ux, uz] = hdir(r, o), keep = isRika ? 80 : 50;
          tx = o.x - ux * keep; ty = isRika ? Math.min(GROUND - 50, o.y - 45) : GROUND - 30; tz = o.z - uz * keep;
        } else { tx = ow.x - ow.aimX * 70; ty = isRika ? ow.y - 70 : GROUND - 30; tz = ow.z - ow.aimZ * 70; }
        const dx = tx - r.x, dy = ty - r.y, dz = tz - r.z, d = Math.hypot(dx, dy, dz);
        if (d > 1) { const m = Math.min(d, sp * dt); r.x += dx / d * m; r.y += dy / d * m; r.z += dz / d * m; }
        if (G.walls.length) { const box = { x: r.x, y: r.y + 30, z: r.z }; wallPush(box, null); r.x = box.x; r.z = box.z; }
        r.attackCooldown = Math.max(0, r.attackCooldown - dt);
        // stone golems throw rocks at enemies they cannot reach (flying gods, jumpers)
        if (r.kind === "golem" && oi >= 0) {
          const o = P[oi], C = st.rock;
          r.rockCd = Math.max(0, (r.rockCd ?? 0.6) - dt);
          r.high = o.y < GROUND - 120 ? (r.high || 0) + dt : 0; // only targets that stay up (fliers), not a normal jump
          if (r.rockCd <= 0 && r.high > 0.9 && Math.hypot(o.x - r.x, o.z - r.z) < C.range) {
            r.rockCd = C.every;
            const [dx, dy, dz] = norm3(o.x - r.x, (o.y - 60) - (r.y - 40), o.z - r.z);
            spawn(r.owner, "rock", { x: r.x, y: r.y - 40, z: r.z, dirX: dx, dirY: dy, dirZ: dz, speed: C.speed, radius: C.radius, dmg: C.dmg, life: 1, technique: "golemRock", home: C.home, target: oi, knock: 200, stagger: 0.3 });
            emit(ev("rockThrow", r.owner, r.x, r.y - 40, r.z));
          }
        }
        if (!love && oi >= 0 && r.attackCooldown <= 0) {
          const o = P[oi];
          if (Math.hypot(o.x - r.x, (o.y - 60) - r.y, o.z - r.z) < st.range) {
            r.attackCooldown = st.every;
            emit(ev("rikaAttack", r.owner, r.x, r.y, r.z, { kind: r.kind }));
            const [kx, kz] = hdir(r, o);
            hurt(oi, st.dmg, r.owner, { x: o.x, y: o.y - 60, z: o.z, kx: kx * 220, kz: kz * 220, ky: -120, src: r.kind, stagger: 0.15 });
          }
        }
      }
    }
    function steer(pr, dt) {
      if (!pr.home || !isEnemy(pr.owner, pr.target)) return;
      const t = P[pr.target];
      const sp = Math.hypot(pr.vx, pr.vy, pr.vz) || 1;
      const [vx, vy, vz] = [pr.vx / sp, pr.vy / sp, pr.vz / sp];
      const [tx, ty, tz] = norm3(t.x - pr.x, (t.y - 60) - pr.y, t.z - pr.z);
      if (vx * tx + vy * ty + vz * tz < 0.35) return; // only nudges toward targets in front
      const k = Math.min(1, pr.home * dt);
      const [nx, ny, nz] = norm3(vx + (tx - vx) * k, vy + (ty - vy) * k, vz + (tz - vz) * k);
      pr.vx = nx * sp; pr.vy = ny * sp; pr.vz = nz * sp;
    }
    function updateProjectiles(dt) {
      for (const pr of [...G.projectiles]) {
        if (G.phase !== "fighting") return;
        if (!G.projectiles.includes(pr)) continue;
        const remove = () => { G.projectiles = G.projectiles.filter((x) => x !== pr); };
        pr.life -= dt;
        if (pr.life <= 0) { remove(); continue; }
        const foes = enemies(pr.owner);
        if (pr.type === "blue") {
          pr.tick -= dt;
          const tickNow = pr.tick <= 0;
          if (tickNow) { pr.tick = T.blue.tick; pr.hits = (pr.hits || 0) + 1; }
          for (const ti of foes) {
            const t = P[ti];
            const dx = pr.x - t.x, dy = pr.y - (t.y - 60), dz = pr.z - t.z, d = Math.hypot(dx, dy, dz);
            if (d < T.blue.pullR && d > 8 && t.dashTime <= 0 && t.grabbedBy === null && t.stunTime <= 0) {
              const f = T.blue.pull * (0.4 + 0.6 * (1 - d / T.blue.pullR));
              t.x += dx / d * f * dt; t.z += dz / d * f * dt;
              t.y = Math.min(GROUND, t.y + dy / d * f * dt * 0.6);
            }
            if (d < T.blue.hitR && tickNow) { hurt(ti, pr.damage, pr.owner, { technique: "blue", fx: pr.hits % 2 ? "hit" : "none", x: pr.x, y: pr.y, z: pr.z }); if (G.phase !== "fighting") return; }
          }
          for (const r of [...G.rikas]) if (P[r.owner].team !== pr.team) {
            const rd = Math.hypot(pr.x - r.x, pr.y - r.y, pr.z - r.z);
            if (rd < T.blue.pullR && rd > 8) { const f = T.blue.pull * 0.7 * dt / rd; r.x += (pr.x - r.x) * f; r.y += (pr.y - r.y) * f; r.z += (pr.z - r.z) * f; }
            if (rd < T.blue.hitR && tickNow) hurtRika(r, pr.damage, pr.owner);
          }
          continue;
        }
        if (voidStunned(pr.owner)) continue;
        if (!pr.sureHit && pr.type !== "purple" && pr.type !== "meteor") {
          const cj = P.findIndex((q) => q.clapTime > 0 && q.team !== pr.team && alive(q) && Math.hypot(q.x - pr.x, (q.y - 70) - pr.y, q.z - pr.z) < T.clap.r);
          if (cj >= 0) {
            const from = pr.owner;
            pr.owner = cj; pr.team = P[cj].team; pr.vx = -pr.vx; pr.vy = -pr.vy; pr.vz = -pr.vz; pr.hitIds = []; pr.life = Math.max(pr.life, 0.8);
            pr.target = isEnemy(cj, from) ? from : targetOf(cj); pr.home = Math.max(pr.home, 1.5); pr.damage *= 1.1;
            emit(ev("reflect", cj, pr.x, pr.y, pr.z));
            continue;
          }
        }
        steer(pr, dt);
        pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.z += pr.vz * dt;
        if (Math.hypot(pr.x - CX, pr.z - CZ) > RADIUS + 400 || pr.y < -150) { remove(); continue; }
        // the chaos god's walls stop enemy projectiles (Hollow Purple / Meteor smash the wall instead)
        const wall = pr.type !== "blue" && G.walls.find((w) => GROUND - pr.y < w.h + pr.radius && segDist(w.x1, 0, w.z1, w.x2, 0, w.z2, pr.x, 0, pr.z) < T.chaos.wall.thick / 2 + pr.radius);
        if (wall) { emit(ev("wallBlock", wall.owner, pr.x, pr.y, pr.z)); remove(); continue; }
        if (pr.y > GROUND - 4) {
          if (pr.type === "fire" || pr.type === "meteor") {
            const sr = pr.splashR || T.fire.splashR;
            emit(ev(pr.type === "meteor" ? "meteorImpact" : "explode", pr.owner, pr.x, GROUND, pr.z, { r: sr }));
            for (const ti of foes) {
              const t = P[ti];
              if (pr.hitIds.includes(ti)) continue;
              if (Math.hypot(t.x - pr.x, t.z - pr.z) < sr && t.y > GROUND - 260) {
                const [kx, , kz] = norm3(t.x - pr.x, 0, t.z - pr.z);
                hurt(ti, pr.splash, pr.owner, { technique: pr.technique, x: pr.x, y: GROUND - 20, z: pr.z, kx: kx * 400, kz: kz * 400, ky: -300 });
                if (G.phase !== "fighting") return;
              }
            }
            if (pr.type === "meteor") for (const r of [...G.rikas]) if (P[r.owner].team !== pr.team && Math.hypot(r.x - pr.x, r.z - pr.z) < sr) hurtRika(r, pr.splash * 2, pr.owner);
            remove(); continue;
          }
          if (pr.type !== "purple") { remove(); continue; }
        }
        if (pr.type === "purple") {
          G.projectiles = G.projectiles.filter((x) => x === pr || x.team === pr.team || Math.hypot(x.x - pr.x, x.y - pr.y, x.z - pr.z) > pr.radius + (x.radius || 0));
        }
        let gone = false;
        for (const ti of foes) {
          const t = P[ti];
          if (pr.hitIds.includes(ti) || !alive(t) || bodyDist(pr.x, pr.y, pr.z, t) > pr.radius + 22) continue;
          if (pr.sureHit && t.simpleTime > 0) { remove(); gone = true; break; }
          const sp = Math.hypot(pr.vx, pr.vz) || 1;
          const res = hurt(ti, pr.damage, pr.owner, { technique: pr.technique, src: pr.type === "sword" ? "swords" : undefined, x: pr.x, y: pr.y, z: pr.z,
            kx: pr.vx / sp * pr.knock, kz: pr.vz / sp * pr.knock, ky: pr.knock ? -pr.knock * 0.3 : 0, stagger: pr.stagger || (pr.knock >= 200 ? 0.2 : 0.1) });
          if (G.phase !== "fighting") return;
          if (res !== -1 && pr.effect) {
            glitchEffect(ti, pr.effect, pr.owner);
            if (pr.effect === "freeze") for (const j of enemies(pr.owner)) if (j !== ti && horiz(P[j], t) < T.chaos.freeze.r && Math.abs(P[j].y - t.y) < 200) glitchEffect(j, "freeze", pr.owner);
          }
          if (res !== -1) {
            if (pr.type === "fire" || pr.type === "ember" || pr.type === "isomer") emit(ev("explode", pr.owner, pr.x, pr.y, pr.z, { small: pr.type !== "fire" }));
            if (pr.pierce) pr.hitIds.push(ti); else { remove(); gone = true; break; }
          }
        }
        if (gone) continue;
        for (const r of [...G.rikas]) {
          if (P[r.owner].team === pr.team || pr.hitIds.includes("r" + r.id)) continue;
          if (Math.hypot(pr.x - r.x, pr.y - r.y, pr.z - r.z) < pr.radius + 42) {
            hurtRika(r, pr.type === "purple" ? 999 : pr.damage, pr.owner);
            if (pr.pierce) pr.hitIds.push("r" + r.id); else { remove(); break; }
          }
        }
      }
    }
    const DOMAIN_EVERY = { duelist: T.shrine.every, yuta: T.swords.every, hakari: T.gamble.every, itadori: T.soulDomain.every, megumi: T.garden.every, jogo: T.coffin.every, mahito: T.perfection.every, todo: T.boogie.every, nanami: T.office.every, choso: T.bloodDomain.every, higuruma: 0.25, chaos: T.chaos.domain.every, balance: T.balance.domain.every };
    function makeActive(owners, time, visualTime) {
      const nd = makeDomain("active", owners[0]);
      nd.owners = owners.slice(); nd.time = time; nd.visualTime = visualTime;
      for (const o of owners) { nd.ticks[o] = P[o].classId === "hakari" ? T.gamble.every : 0.25; nd.ages[o] = 0; }
      return nd;
    }
    // sure-hit damage of one owner's domain on every victim outside a simple domain
    function sureHitAll(ow, dmg, evType, o = {}) {
      for (const oi of enemies(ow)) {
        const t = P[oi];
        if (t.simpleTime > 0) continue;
        emit(ev(evType, ow, t.x + (rand() - 0.5) * 40, t.y - 60 + (rand() - 0.5) * 70, t.z + (rand() - 0.5) * 40));
        hurt(oi, dmg, ow, Object.assign({ fx: "none", unblockable: true, src: "domain" }, o));
        if (G.phase !== "fighting") return false;
      }
      return true;
    }
    function domainTick(d, ow) {
      const cls = P[ow].classId, victims = enemies(ow);
      d.ticks[ow] += DOMAIN_EVERY[cls] || 1;
      if (cls === "duelist") {
        if (!sureHitAll(ow, T.shrine.dmg, "domainStrike")) return;
        for (const r of [...G.rikas]) if (P[r.owner].team !== P[ow].team) hurtRika(r, 4, ow);
      } else if (cls === "yuta") {
        if (victims.length) {
          const oi = victims[Math.floor(rand() * victims.length)], o = P[oi];
          const a = rand() * Math.PI * 2, rr = 350 + rand() * 200;
          const sx = CX + Math.cos(a) * rr, sz = CZ + Math.sin(a) * rr, sy = 140 + rand() * 120;
          const [dx, dy, dz] = norm3(o.x - sx, (o.y - 60) - sy, o.z - sz);
          spawn(ow, "sword", { x: sx, y: sy, z: sz, dirX: dx, dirY: dy, dirZ: dz, speed: T.swords.speed, radius: 18, dmg: T.swords.dmg, life: 1.8, empowered: true, sureHit: true, knock: 60, home: T.home.sword, target: oi });
          emit(ev("swordLaunch", ow, sx, sy, sz, { aimX: dx, aimY: dy, aimZ: dz }));
        }
      } else if (cls === "hakari") {
        const shielded = victims.length && victims.every((v) => P[v].simpleTime > 0);
        if (rand() < (shielded ? T.gamble.simpleChance : T.gamble.chance)) jackpot(ow);
      } else if (cls === "itadori") {
        sureHitAll(ow, T.soulDomain.dmg, "soulStrike", { stagger: 0.12 });
      } else if (cls === "megumi") {
        for (const oi of victims) {
          const t = P[oi];
          if (t.simpleTime > 0) continue;
          emit(ev("shadowStrike", ow, t.x, GROUND, t.z));
          hurt(oi, T.garden.dmg, ow, { unblockable: true, src: "domain", stagger: 0.3, ky: -260 });
          if (G.phase !== "fighting") return;
        }
      } else if (cls === "jogo") {
        sureHitAll(ow, T.coffin.dmg, "lavaStrike");
      } else if (cls === "todo") {
        sureHitAll(ow, T.boogie.dmg, "boogieStrike", { stagger: 0.2 });
      } else if (cls === "nanami") {
        sureHitAll(ow, T.office.dmg, "officeStrike", { stagger: 0.25 });
      } else if (cls === "choso") {
        sureHitAll(ow, T.bloodDomain.dmg, "bloodStrike");
      } else if (cls === "chaos") {
        // the world breaks: the arena splits into 4 pieces (they stay apart after the domain) and stray lasers cross it
        if (!d.burst[ow]) { d.burst[ow] = true; G.split.target = T.split.off; emit(ev("arenaBreak", ow, CX, GROUND, CZ)); }
        const C = T.chaos.domain;
        let x0, z0;
        const ang = rand() * Math.PI;
        if (victims.length && rand() < C.aimed) { const t = P[victims[Math.floor(rand() * victims.length)]]; x0 = t.x; z0 = t.z; }
        else { const a = rand() * Math.PI * 2, r = rand() * RADIUS * 0.8; x0 = CX + Math.cos(a) * r; z0 = CZ + Math.sin(a) * r; }
        const L = RADIUS * 1.15, ux = Math.cos(ang), uz = Math.sin(ang);
        G.hazards.push({ id: nextId++, owner: ow, team: P[ow].team, x1: x0 - ux * L, z1: z0 - uz * L, x2: x0 + ux * L, z2: z0 + uz * L, warn: C.warn, fire: C.fire, hit: [] });
      } else if (cls === "balance") {
        // balance returns: the arena pieces come back, balance orbs fly in from every side
        if (!d.burst[ow]) { d.burst[ow] = true; if (G.split.target > 0 || G.split.off > 0) { G.split.target = 0; emit(ev("arenaMend", ow, CX, GROUND, CZ)); } }
        if (victims.length) {
          const C = T.balance.domain.orb, oi = victims[Math.floor(rand() * victims.length)], o = P[oi];
          const a = rand() * Math.PI * 2, sx = CX + Math.cos(a) * (RADIUS + 60), sz = CZ + Math.sin(a) * (RADIUS + 60), sy = GROUND - 120 - rand() * 260;
          const [dx, dy, dz] = norm3(o.x - sx, (o.y - 60) - sy, o.z - sz);
          spawn(ow, "orb", { x: sx, y: sy, z: sz, dirX: dx, dirY: dy, dirZ: dz, speed: C.speed, radius: C.radius, dmg: C.dmg, life: C.life, technique: "orb", home: C.home, target: oi, stagger: 0.2 });
        }
      } else if (cls === "higuruma") {
        if (d.ages[ow] < T.trial.verdictAt) return;
        // the verdict: no damage, but a sentence for every defendant outside a simple domain
        const me = P[ow];
        let judged = 0;
        for (const oi of enemies(ow)) {
          const t = P[oi];
          if (t.simpleTime > 0) continue;
          judged += 1;
          const roll = rand();
          let verdict;
          if (roll < T.trial.death) { verdict = "death"; me.swordTime = T.sword.time; me.extraCooldown = 0; }
          else if (roll < T.trial.death + T.trial.guilty) { verdict = "confiscate"; t.confiscTime = T.trial.confiscate; t.fireCharge = 0; t.purpleCharge = 0; if (t.loveStage) t.loveStage = null; t.copiedTechnique = null; }
          else verdict = "innocent";
          t.verdict = verdict;
          emit(ev("verdict", ow, t.x, t.y - 60, t.z, { target: oi, verdict }));
        }
        if (!judged) return;
        // the trial is over: Higuruma leaves his domain without burnout
        d.owners = d.owners.filter((o) => o !== ow);
        if (!d.owners.length) G.domain = null; else d.owner = d.owners[0];
      } else if (cls === "mahito") {
        if (!sureHitAll(ow, T.perfection.dmg, "soulStrike")) return;
        if (!d.burst[ow] && d.ages[ow] >= T.perfection.burstAt) {
          d.burst[ow] = true;
          for (const oi of enemies(ow)) {
            const t = P[oi];
            if (t.simpleTime > 0) continue;
            emit(ev("transfigure", ow, t.x, t.y - 60, t.z));
            hurt(oi, T.perfection.burst, ow, { unblockable: true, src: "domain", stagger: 0.5 });
            if (G.phase !== "fighting") return;
            soulMark(oi, ow, T.touch.soul);
          }
        }
      }
    }
    function domainStep(dt) {
      const d = G.domain;
      if (!d) return;
      d.visualTime += dt;
      if (d.type === "clash") {
        d.time -= dt;
        // 3+ domains at once tear the space apart: everyone in the clash takes pulses of damage
        const fighters = d.sides.reduce((a, s) => a.concat(s.players), []).filter((x) => alive(P[x]));
        if (fighters.length >= 3) {
          d.chaos -= dt;
          if (d.chaos <= 0) {
            d.chaos += T.domain.chaosEvery;
            emit({ type: "domainChaos", n: fighters.length });
            for (const x of fighters) { hurt(x, T.domain.chaosDmg, -1, { unblockable: true, fx: "none", src: "chaos" }); if (G.phase !== "fighting" || G.domain !== d) return; }
          }
        }
        if (d.time <= 0) resolveClash();
        return;
      }
      if (d.type !== "active") return;
      d.owners = d.owners.filter((o) => alive(P[o]));
      if (!d.owners.length) { G.domain = null; return; }
      d.owner = d.owners[0];
      d.time -= dt;
      for (const ow of d.owners.slice()) {
        d.ages[ow] = (d.ages[ow] || 0) + dt;
        d.ticks[ow] = (d.ticks[ow] ?? 0.25) - dt;
        if (d.ticks[ow] > 0) continue;
        domainTick(d, ow);
        if (G.phase !== "fighting" || G.domain !== d) return;
      }
      if (d.time <= 0) {
        for (const ow of d.owners) { if (P[ow].classId === "hakari") emit({ type: "jackpotMiss", player: ow }); setBurnout(ow); }
        G.domain = null;
      }
    }
    function jackpot(i) {
      const p = P[i];
      p.jackpotTime = T.gamble.jackpot; p.slashCooldown = 0; p.fireCooldown = 0; p.extraCooldown = 0; p.burnout = false;
      stats.jackpots[i] += 1;
      emit(ev("jackpot", i, p.x, p.y - 60, p.z));
      const d = G.domain;
      if (d && d.type === "active") {
        d.owners = d.owners.filter((o) => o !== i);
        if (!d.owners.length) G.domain = null; else d.owner = d.owners[0];
      }
    }
    const longest = (owners) => Math.max(...owners.map((o) => DOMAIN_TIME[P[o].classId] || 5));
    function resolveClash() {
      const d = G.domain;
      stats.clashes += 1;
      const res = d.sides.map((s) => {
        const al = s.players.filter((x) => alive(P[x]));
        return { s, al, score: al.length ? s.players.reduce((a, x) => a + d.damage[x], 0) : -Infinity };
      }).filter((r) => r.al.length).sort((a, b) => b.score - a.score);
      const everyone = d.sides.reduce((a, s) => a.concat(s.players), []);
      if (!res.length) { G.domain = null; return; }
      if (res.length >= 2 && res[0].score - res[1].score < 1) {
        G.domain = null;
        emit({ type: "clashTie", players: everyone });
        for (const x of everyone) if (alive(P[x])) setBurnout(x);
        return;
      }
      const win = res[0], beaten = d.sides.length - 1;
      emit({ type: "clashWin", player: win.al[0], team: win.s.team, players: win.al, beaten });
      let time = longest(win.al) * T.domain.clashWinScale * (beaten >= 2 ? T.domain.dominate : 1) * (win.al.length > 1 ? T.domain.fusion + 0.25 : 1);
      G.domain = makeActive(win.al, time, d.visualTime);
      for (const x of everyone) if (!win.al.includes(x) && alive(P[x])) setBurnout(x);
    }
    function castingStep(dt) {
      const d = G.domain;
      for (let i = 0; i < N; i += 1) {
        if (!alive(P[i])) continue;
        setAim(P[i], aux[i].input);
        if (pressed(i, "simple") && trySimple(i)) used(i, "simple");
        if (pressed(i, "domain") && tryDomain(i)) used(i, "domain");
        for (const k in aux[i].latch) if (aux[i].latch[k] > 0) aux[i].latch[k] -= dt;
      }
      d.visualTime += dt;
      for (const c of d.casts) {
        c.elapsed += dt;
        if (!c.impacted && c.elapsed >= d.windupDuration) { c.impacted = true; d.enclosed = true; emit({ type: "domainImpact", player: c.player }); }
      }
      if (!d.casts.every((c) => c.impacted && c.elapsed >= d.windupDuration + T.domain.settle)) return;
      // group the casters by team
      const sides = [];
      for (const c of d.casts) {
        if (!alive(P[c.player])) continue;
        let s = sides.find((x) => x.team === P[c.player].team);
        if (!s) { s = { team: P[c.player].team, players: [] }; sides.push(s); }
        s.players.push(c.player);
      }
      if (!sides.length) { G.domain = null; return; }
      if (sides.length === 1) {
        const owners = sides[0].players;
        let time = longest(owners);
        if (owners.length > 1) {
          time *= T.domain.fusion;
          emit({ type: "domainFusion", players: owners, team: sides[0].team });
        }
        if (d.carry) time = Math.max(time, d.carry);
        G.domain = makeActive(owners, time, d.visualTime);
        return;
      }
      const nd = makeDomain("clash", sides[0].players[0]);
      nd.sides = sides; nd.challenger = sides[1].players[0];
      nd.time = T.domain.clash + (sides.length - 2) * T.domain.perSide;
      nd.visualTime = d.visualTime;
      for (const s of sides) for (const x of s.players) nd.damage[x] = refineOf(x);
      G.domain = nd;
      emit({ type: "clashStart", player: nd.owner, challenger: nd.challenger, sides: sides.length, n: d.casts.length });
    }
    const faces = (i, j) => {
      const p = P[i], q = P[j], [dx, dy, dz] = norm3(q.x - p.x, q.y - p.y, q.z - p.z);
      return Math.hypot(q.x - p.x, q.z - p.z) < T.beamWar.range && p.beamX * dx + p.beamY * dy + p.beamZ * dz > T.beamWar.align;
    };
    const beaming = (p) => p.laserTime > 0 || p.eyesTime > 0;
    const keepBeam = (p, t) => { if (p.classId === "chaos") p.laserTime = Math.max(p.laserTime, t); else p.eyesTime = Math.max(p.eyesTime, t); };
    function beamWarStep(dt) {
      const C = T.beamWar;
      let W = G.beamWar;
      if (!W) {
        for (let c = 0; c < N; c += 1) {
          const pc = P[c];
          if (!beaming(pc) || isDisabled(c)) continue;
          for (let b = c + 1; b < N; b += 1) {
            const pb = P[b];
            if (pb.team === pc.team || !beaming(pb) || isDisabled(b)) continue;
            if (!faces(c, b) || !faces(b, c)) continue;
            W = G.beamWar = { c, b, pos: 0.5, t: 0, clicks: [0, 0] };
            emit(ev("beamWarStart", c, (pc.x + pb.x) / 2, (pc.y + pb.y) / 2 - 118, (pc.z + pb.z) / 2, { target: b }));
            break;
          }
          if (W) break;
        }
        if (!W) return;
      }
      const pc = P[W.c], pb = P[W.b];
      if (!alive(pc) || !alive(pb)) { G.beamWar = null; return; }
      W.t += dt;
      // the beams stay locked on each other (both gods may still move)
      const [dx, dy, dz] = norm3(pb.x - pc.x, pb.y - pc.y, pb.z - pc.z);
      [pc.beamX, pc.beamY, pc.beamZ] = [dx, dy, dz]; [pb.beamX, pb.beamY, pb.beamZ] = [-dx, -dy, -dz];
      keepBeam(pc, 0.2); keepBeam(pb, 0.2);
      if (W.pos > 0.02 && W.pos < 0.98 && W.t < C.time) return;
      G.beamWar = null;
      pc.laserTime = pc.eyesTime = 0; pb.laserTime = pb.eyesTime = 0;
      if (Math.abs(W.pos - 0.5) < 0.001) { emit(ev("beamWarEnd", W.c, pc.x, pc.y - 118, pc.z, { winner: -1, loser: -1 })); return; }
      const win = W.pos > 0.5 ? W.c : W.b, lose = win === W.c ? W.b : W.c, t = P[lose];
      emit(ev("beamWarEnd", win, t.x, t.y - 60, t.z, { winner: win, loser: lose }));
      hurt(lose, C.dmg, win, { technique: P[win].classId === "chaos" ? "laser" : "eyes", unblockable: true, x: t.x, y: t.y - 60, z: t.z });
      if (G.phase !== "fighting" || !alive(t)) return;
      t.stunTime = Math.max(t.stunTime, C.stun); t.stunX = t.x; t.stunY = t.y; t.stunZ = t.z; t.vx = t.vy = t.vz = 0;
      t.laserTime = 0; t.eyesTime = 0;
    }
    // walls fade, stray chaos lasers warn then fire, the arena pieces drift
    function worldStep(dt) {
      if (G.walls.length) { for (const w of G.walls) w.life -= dt; G.walls = G.walls.filter((w) => w.life > 0 && alive(P[w.owner])); }
      for (const h of [...G.hazards]) {
        if (h.warn > 0) { h.warn -= dt; if (h.warn <= 0) { emit({ type: "hazardFire", x: (h.x1 + h.x2) / 2, z: (h.z1 + h.z2) / 2, player: h.owner }); laserBreaksWalls(h.x1, GROUND - 60, h.z1, h.x2, GROUND - 60, h.z2, h.owner); } continue; }
        const C = T.chaos.domain;
        for (let j = 0; j < N; j += 1) {
          const t = P[j];
          if (t.team === h.team || !alive(t) || h.hit.includes(j) || GROUND - t.y > C.beamH) continue;
          if (segDist(h.x1, 0, h.z1, h.x2, 0, h.z2, t.x, 0, t.z) > C.beamW + 18) continue;
          h.hit.push(j);
          hurt(j, C.beamDmg, h.owner, { technique: "strayLaser", unblockable: true, stagger: 0.3, x: t.x, y: t.y - 60, z: t.z });
          if (G.phase !== "fighting") return;
        }
        h.fire -= dt;
        if (h.fire <= 0) G.hazards = G.hazards.filter((x) => x !== h);
      }
      splitStep(dt);
      beamWarStep(dt);
    }
    function fightStep(dt) {
      if (G.domain && G.domain.type === "casting") { castingStep(dt); return; }
      G.roundClock += dt;
      for (let i = 0; i < N; i += 1) tickTimers(i, dt);
      for (let i = 0; i < N; i += 1) { control(i); if (G.phase !== "fighting") return; }
      if (G.domain && G.domain.type === "casting") return;
      for (let i = 0; i < N; i += 1) { physics(i, dt); if (G.phase !== "fighting") return; }
      separate();
      for (let i = 0; i < N; i += 1) { specials(i, dt); if (G.phase !== "fighting") return; }
      updateRikas(dt); if (G.phase !== "fighting") return;
      updateProjectiles(dt); if (G.phase !== "fighting") return;
      worldStep(dt); if (G.phase !== "fighting") return;
      domainStep(dt); if (G.phase !== "fighting") return;
      rctStep(dt);
      if (G.roundClock >= T.roundTime) timeUp();
    }

    // ---------- bots ----------
    const bots = roster.map((f, i) => ({ i, timer: rand() * 0.2, errYaw: 0, errPitch: 0, mf: 0, ms: 0, strafeSign: rand() < 0.5 ? 1 : -1, holdPunch: false, castSeen: null, target: -1, bfTry: false }));
    function threatOf(pr, p) {
      if (pr.team === p.team || pr.type === "blue") return false;
      const rx = p.x - pr.x, ry = (p.y - 60) - pr.y, rz = p.z - pr.z;
      const v2 = pr.vx * pr.vx + pr.vy * pr.vy + pr.vz * pr.vz || 1;
      const t = (rx * pr.vx + ry * pr.vy + rz * pr.vz) / v2;
      if (t <= 0 || t > 0.5) return false;
      return Math.hypot(rx - pr.vx * t, ry - pr.vy * t, rz - pr.vz * t) < pr.radius + 45;
    }
    function botPickTarget(b) {
      const i = b.i, p = P[i];
      let best = -1, bd = Infinity;
      for (const j of enemies(i)) {
        const o = P[j];
        let d = horiz(p, o) - (1 - o.health / o.maxHealth) * 120; // likes finishing weak enemies
        if (j === b.target) d -= 140; // stickiness
        if (d < bd) { bd = d; best = j; }
      }
      return best;
    }
    function botThink(b, dt) {
      const i = b.i, p = P[i], a = aux[i], inp = a.input, L = LEVELS[levels[i]];
      if (!alive(p)) { inp.moveX = inp.moveZ = 0; inp.punch = false; return; }
      if (!isEnemy(i, b.target)) b.target = botPickTarget(b);
      inp.target = b.target;
      if (b.target < 0) { inp.moveX = inp.moveZ = 0; inp.punch = false; return; }
      const o = P[b.target];
      const lead = L.lead * 0.12;
      const tx = o.x + o.vx * lead, ty = o.y - 62 + o.vy * lead * 0.5, tz = o.z + o.vz * lead;
      const dx = tx - p.x, dy = ty - (p.y - 58), dz = tz - p.z;
      const yaw = Math.atan2(dz, dx) + b.errYaw, h = Math.hypot(dx, dz);
      const pitch = Math.atan2(dy, h) + b.errPitch;
      inp.aimX = Math.cos(yaw) * Math.cos(pitch); inp.aimZ = Math.sin(yaw) * Math.cos(pitch); inp.aimY = Math.sin(pitch);
      if (G.phase !== "fighting") { inp.moveX = inp.moveZ = 0; inp.punch = false; b.mf = b.ms = 0; return; }
      const applyMove = () => {
        const [fx, fz] = hdir(p, o), sx = -fz, sz = fx;
        let mx = fx * b.mf + sx * b.ms, mz = fz * b.mf + sz * b.ms;
        const wx = p.x - CX, wz = p.z - CZ, wr = Math.hypot(wx, wz);
        if (wr > RADIUS - 90) { mx -= wx / wr * 0.8; mz -= wz / wr * 0.8; }
        for (const m of P) if (m !== p && alive(m) && m.team === p.team) { const ex = p.x - m.x, ez = p.z - m.z, ed = Math.hypot(ex, ez); if (ed < 110 && ed > 1) { mx += ex / ed * 0.5; mz += ez / ed * 0.5; } }
        const l = Math.hypot(mx, mz);
        inp.moveX = l > 1 ? mx / l : mx; inp.moveZ = l > 1 ? mz / l : mz;
      };
      applyMove();
      inp.punch = b.holdPunch;
      const W = G.beamWar;
      if (W && (W.c === i || W.b === i)) {
        b.warT = (b.warT ?? 0) - dt;
        if (b.warT <= 0) { a.latch.punch = T.buffer; b.warT = (0.7 + rand() * 0.6) / T.beamWar.clicks[levels[i]]; }
      }
      // the chaos god's error window: a bot needs a moment to find the X
      if (p.popupTime > 0) {
        if (b.popupT == null) b.popupT = T.chaos.popupClose[levels[i]] * (0.75 + rand() * 0.5);
        b.popupT -= dt;
        if (b.popupT <= 0) { b.popupT = null; closePopup(i); }
      } else b.popupT = null;
      // gods: fly up for a while (hold jump up to the chosen height, then glide)
      if (isGodId(p.classId)) {
        if (b.fly > 0 && G.phase === "fighting") {
          b.fly -= dt;
          inp.jump = p.y > GROUND - b.flyH;
          if (p.onGround) a.latch.jump = T.buffer;
        } else inp.jump = false;
      }
      if (G.phase === "fighting" && !isDisabled(i)) {
        // blocked by a wall: jump it (double jump clears it)
        if (a.wallHit && (p.onGround || (p.vy > -150 && a.airJumps > 0))) a.latch.jump = T.buffer;
        // broken arena: jump over the gaps, double-jump out of them
        if (G.split.off >= 1 && !isGodId(p.classId)) {
          if (p.onGround && !onFloor(p.x + p.vx * 0.14, p.z + p.vz * 0.14)) a.latch.jump = T.buffer;
          else if (p.y > GROUND + 10 && a.airJumps > 0) a.latch.jump = T.buffer;
        }
      }
      if (a.lastHitT < 0.12 && p.heavyCooldown <= 0 && !b.bfTry) { b.bfTry = true; if (rand() < L.bf) a.latch.heavy = T.buffer; }
      if (a.lastHitT > 0.3) b.bfTry = false;
      const d = G.domain;
      if (d && d.type === "casting") {
        const seen = d.casts.length;
        if (b.castSeen !== d || b.castN !== seen) {
          b.castSeen = d; b.castN = seen;
          if (!d.casts.some((c) => c.player === i)) {
            const enemyCast = d.casts.some((c) => P[c.player].team !== p.team);
            const allyCast = d.casts.some((c) => P[c.player].team === p.team);
            const foeCaster = d.casts.find((c) => P[c.player].team !== p.team);
            if (p.domainCooldown <= 0 && !p.burnout && rand() < (enemyCast ? L.counter : L.counter * 0.6) * (allyCast && enemyCast ? 1.3 : 1)) a.latch.domain = T.buffer;
            else if (enemyCast && p.simpleCooldown <= 0 && p.simpleTime <= 0 && P[foeCaster.player].classId !== "hakari" && rand() < L.counter + 0.25) a.latch.simple = T.buffer;
          }
        }
        return;
      }
      if (d && d.type === "clash" && !d.sides.some((s) => s.players.includes(i)) && p.domainCooldown <= 0 && !p.burnout && !b.clashTry) {
        b.clashTry = true;
        if (rand() < L.counter * 0.7) a.latch.domain = T.buffer;
      }
      if (!d || d.type !== "clash") b.clashTry = false;
      b.timer -= dt;
      if (b.timer > 0) return;
      b.timer = L.react * (0.7 + rand() * 0.6);
      b.errYaw = (rand() - 0.5) * 2 * L.aimErr;
      b.errPitch = (rand() - 0.5) * L.aimErr;
      if (rand() < 0.15) { b.target = botPickTarget(b); inp.target = b.target; }
      if (b.target < 0) return;
      decide(b, L);
      applyMove();
      inp.punch = b.holdPunch;
    }
    // is fighter p inside (or close to) the laser line of god j?
    function beamOn(j, p) {
      const g = P[j], sx = g.x, sy = g.y - 118, sz = g.z;
      return segDist(sx, sy, sz, sx + g.beamX * 1100, sy + g.beamY * 1100, sz + g.beamZ * 1100, p.x, p.y - 60, p.z) < 110;
    }
    function decide(b, L) {
      const i = b.i, p = P[i], o = P[b.target], a = aux[i];
      const press = (k) => { a.latch[k] = T.buffer; };
      const d = G.domain;
      const dist = horiz(p, o), dy = o.y - p.y;
      const foes = enemies(i);
      b.holdPunch = false;
      if (p.rct || isDisabled(i)) { b.mf = b.ms = 0; return; }
      const enemyDomain = enemyDomainOf(i);
      if (enemyDomain && p.simpleTime <= 0) {
        const oc = P[d.owners[0]].classId;
        if (oc !== "hakari" && p.simpleCooldown <= 0 && rand() < L.counter + 0.3) press("simple");
        else if (p.domainCooldown <= 0 && !p.burnout && rand() < L.counter * 0.5) press("domain");
      }
      const nearest = Math.min(...foes.map((j) => horiz(p, P[j])));
      const safe = nearest > 300 && !enemyDomain && !foes.some((j) => P[j].fireCharge > 0 || P[j].purpleCharge > 0);
      if (p.rctCooldown <= 0 && safe && (p.burnout || (p.maxHealth - p.health >= 45 && p.health < p.maxHealth * 0.6)) && rand() < 0.5) {
        press("rct"); b.mf = b.ms = 0; return;
      }
      const blue = G.projectiles.find((pr) => pr.team !== p.team && pr.type === "blue" && Math.hypot(pr.x - p.x, pr.y - (p.y - 60), pr.z - p.z) < T.blue.pullR);
      const threat = G.projectiles.find((pr) => threatOf(pr, p));
      const godBeamOnMe = foes.some((j) => beaming(P[j]) && beamOn(j, p));
      const lovebeam = foes.some((j) => P[j].loveStage === "charge" || P[j].loveStage === "beam") || godBeamOnMe;
      // a god under an enemy god beam answers with his own beam (-> beam struggle)
      if (godBeamOnMe && p.popupTime <= 0 && !beaming(p) && rand() < L.counter) {
        if (p.classId === "balance" && p.slashCooldown <= 0) { press("slash"); return; }
        if (p.classId === "chaos" && p.purpleCooldown <= 0) { press("purple"); return; }
      }
      if (p.classId === "balance" && godBeamOnMe && p.fireCooldown <= 0 && p.markOn && Math.hypot(p.x - p.markX, p.z - p.markZ) > T.balance.mark.near && rand() < L.dodge) { press("fire"); return; }
      const door = foes.some((j) => { const dp = aux[j].doorPending; return (dp && Math.hypot(dp.x - p.x, dp.z - p.z) < T.door.hitR + 40) || aux[j].areas.some((ar) => ar.r && Math.hypot(ar.x - p.x, ar.z - p.z) < ar.r + 40); });
      const heavyIncoming = foes.some((j) => P[j].heavyTime > 0 && horiz(p, P[j]) < 130);
      const hazard = G.hazards.find((h) => h.team !== p.team && segDist(h.x1, 0, h.z1, h.x2, 0, h.z2, p.x, 0, p.z) < T.chaos.domain.beamW + 70);
      if (hazard && rand() < L.dodge) {
        // step out of a stray laser's line, perpendicular to it
        const vx = hazard.x2 - hazard.x1, vz = hazard.z2 - hazard.z1, L2 = vx * vx + vz * vz || 1;
        const k = ((p.x - hazard.x1) * vx + (p.z - hazard.z1) * vz) / L2;
        const [ux, uz] = hdir({ x: hazard.x1 + vx * k, z: hazard.z1 + vz * k }, p), [fx, fz] = hdir(p, o);
        b.mf = ux * fx + uz * fz; b.ms = ux * -fz + uz * fx;
        if (p.dashCooldown <= 0 && rand() < 0.6) press("dash");
        return;
      }
      if (isGodId(p.classId) && !(b.fly > 0)) {
        const close = foes.filter((j) => horiz(p, P[j]) < 230).length;
        if (close >= 2 || p.laserTime > 0 || (p.classId === "chaos" && ownsDomain(i)) || rand() < 0.02) { b.fly = 1.2 + rand() * 2; b.flyH = 140 + rand() * 140; }
      }
      if (p.classId === "todo" && threat && p.extraCooldown <= 0 && !p.burnout && p.confiscTime <= 0 && rand() < L.dodge) { press("extra"); return; }
      const meleeIncoming = foes.some((j) => horiz(p, P[j]) < 140 && (P[j].heavyTime > 0 || P[j].attackTime > 0.1 || aux[j].barrage > 0 || aux[j].strikeTime > 0 || P[j].rushTime > 0));
      if (p.classId === "nanami" && meleeIncoming && p.extraCooldown <= 0 && !p.burnout && p.confiscTime <= 0 && rand() < L.dodge) { press("extra"); b.mf = b.ms = 0; return; }
      if ((threat || blue || lovebeam || door || heavyIncoming) && rand() < L.dodge) {
        if (blue) { const [ux, uz] = hdir(blue, p); const [fx, fz] = hdir(p, o); b.mf = ux * fx + uz * fz; b.ms = ux * -fz + uz * fx; }
        else { b.strafeSign = rand() < 0.5 ? 1 : -1; b.mf = heavyIncoming ? -1 : 0; b.ms = b.strafeSign; }
        if (p.dashCooldown <= 0) press("dash"); else if (p.onGround && rand() < 0.5) press("jump");
        return;
      }
      let pref = PREF[p.classId];
      if (p.classId === "yuta" && myRika(i)) pref = 130;
      if (p.jackpotTime > 0) pref = 110;
      if ((ownsDomain(i) && p.classId === "gojo") || o.stunTime > 0 || o.grabbedBy !== null) pref = 70;
      if (p.focusTime > 0 || p.swordTime > 0 || p.scaleTime > 0 || p.overtimeTime > 0) pref = 80;
      if (p.burnout) pref = p.rctCooldown <= 0 ? 380 : 80;
      if (p.fireCharge > 0 || p.purpleCharge > 0) pref = 420;
      if (p.awakTime > 0) pref = Math.min(pref, 160);
      b.mf = dist > pref + 50 ? 1 : dist < pref - 60 ? -1 : 0;
      if (rand() < 0.25) b.strafeSign = -b.strafeSign;
      b.ms = rand() < L.strafe ? b.strafeSign * (b.mf === 0 ? 1 : 0.6) : 0;
      if (p.onGround && (rand() < 0.05 || (o.y < p.y - 120 && rand() < 0.3))) press("jump");
      b.holdPunch = dist < 115 && Math.abs(dy) < 130 && rand() < L.punchRate;
      if (dist < 105 && p.heavyCooldown <= 0 && rand() < L.heavy) press("heavy");
      if (!p.onGround && dist < 140 && o.onGround && p.heavyCooldown <= 0 && rand() < L.heavy) press("heavy");
      if (p.classId === "chaos" && ownsDomain(i)) { b.holdPunch = dist < 950; if (p.heavyCooldown <= 0 && dist < 900) press("heavy"); }
      if (!p.burnout && p.simpleTime <= 0 && p.fireCharge <= 0 && rand() < L.techRate) classTech(i, p, o, dist, dy, press);
      if (!d && p.domainCooldown <= 0 && !p.burnout && o.health > 60 && p.health > 40 && rand() < L.domainRate) press("domain");
      else if (d && d.type === "active" && !enemyDomain && !ownsDomain(i) && p.domainCooldown <= 0 && !p.burnout && rand() < L.domainRate * 0.6) press("domain");
    }
    function classTech(i, p, o, dist, dy, press) {
      const level = Math.abs(dy) < 160;
      switch (p.classId) {
        case "duelist":
          if (p.slashCooldown <= 0 && dist < 750 && level) press("slash");
          else if (p.purpleCooldown <= 0 && dist < 135) press("purple");
          else if (p.extraCooldown <= 0 && dist > 150 && dist < 650 && level) press("extra");
          else if (p.fireCooldown <= 0 && dist > 220 && dist < 900 && rand() < 0.5) press("fire");
          break;
        case "gojo":
          if (p.slashCooldown <= 0 && dist < 500) press("slash");
          else if (p.fireCooldown <= 0 && dist < 650 && level) press("fire");
          else if (p.extraCooldown <= 0 && dist > 250 && dist < 800 && rand() < 0.4) press("extra");
          else if (p.purpleCooldown <= 0 && dist > 180 && dist < 850 && (o.stunTime > 0 || voidStunned(o.index) || o.grabbedBy !== null || rand() < 0.35)) press("purple");
          break;
        case "yuta": {
          const rika = myRika(i);
          if (!rika && p.fireCooldown <= 0) press("fire");
          else if (p.copiedTechnique && dist < 600) press("slash");
          else if (p.extraCooldown <= 0 && dist < 420 && p.health > 30 && (o.fireCharge > 0 || o.purpleCharge > 0 || o.loveStage || rand() < 0.3)) press("extra");
          else if (!p.copiedTechnique && p.slashCooldown <= 0 && dist < 650 && (o.fireCharge > 0 || o.purpleCharge > 0 || G.projectiles.some((pr) => pr.team !== p.team) || rand() < 0.2)) press("slash");
          else if (rika && p.purpleCooldown <= 0 && dist < 800 && Math.abs(dy) < 120 && rand() < 0.5) press("purple");
          break;
        }
        case "hakari":
          if (p.jackpotTime > 0) {
            if (p.slashCooldown <= 0 && dist < 450 && dist > 80) press("slash");
            if (p.fireCooldown <= 0 && dist < 170) press("fire");
            if (p.extraCooldown <= 0 && dist < 120) press("extra");
          } else if (p.slashCooldown <= 0 && dist < 500 && o.onGround) press("slash");
          else if (p.extraCooldown <= 0 && dist < 110) press("extra");
          else if (p.fireCooldown <= 0 && dist < 750) press("fire");
          else if (p.purpleCooldown <= 0 && dist < 260) press("purple");
          break;
        case "itadori":
          if (p.purpleCooldown <= 0 && dist < 260 && p.focusTime <= 0) press("purple");
          else if (p.slashCooldown <= 0 && dist < 100) press("slash");
          else if (p.fireCooldown <= 0 && dist > 150 && dist < 480 && level) press("fire");
          else if (p.extraCooldown <= 0 && dist > 180 && dist < 700 && level) press("extra");
          break;
        case "megumi":
          if (p.slashCooldown <= 0 && !myMinions(i, "dog").length && dist < 900) press("slash");
          else if (p.purpleCooldown <= 0 && dist < 600 && o.onGround) press("purple");
          else if (p.fireCooldown <= 0 && dist < 700) press("fire");
          else if (p.extraCooldown <= 0 && dist < 150 && rand() < 0.5) press("extra");
          break;
        case "jogo":
          if (p.extraCooldown <= 0 && dist < 165) press("extra");
          else if (p.slashCooldown <= 0 && dist < 800) press("slash");
          else if (p.fireCooldown <= 0 && dist < 650 && o.onGround) press("fire");
          else if (p.purpleCooldown <= 0 && dist > 200 && dist < 850 && (o.stunTime > 0 || voidStunned(o.index) || rand() < 0.4)) press("purple");
          break;
        case "todo":
          if (p.purpleCooldown <= 0 && dist < 120) press("purple");
          else if (p.slashCooldown <= 0 && dist > 200 && dist < 700) press("slash");
          else if (p.fireCooldown <= 0 && dist > 150 && dist < 800) press("fire");
          break;
        case "nanami":
          if (p.purpleCooldown <= 0 && G.roundClock >= T.overtime.after && dist < 400) press("purple");
          else if (p.slashCooldown <= 0 && dist < 120) press("slash");
          else if (p.fireCooldown <= 0 && dist < 600 && o.onGround) press("fire");
          break;
        case "choso":
          if (p.slashCooldown <= 0 && dist < 900 && level && p.health > 25) press("slash");
          else if (p.purpleCooldown <= 0 && dist < 650) press("purple");
          else if (p.fireCooldown <= 0 && dist < 800) press("fire");
          else if (p.extraCooldown <= 0 && (dist < 200 || p.health < p.maxHealth * 0.5)) press("extra");
          break;
        case "chaos": {
          const near = enemies(i).filter((j) => horiz(p, P[j]) < 260).length;
          const shot = G.projectiles.some((pr) => threatOf(pr, p));
          if (p.extraCooldown <= 0 && shot) press("extra");
          else if (p.fireCooldown <= 0 && dist < 750 && o.stunTime <= 0) press("fire");
          else if (p.slashCooldown <= 0 && dist < 900 && o.popupTime <= 0) press("slash");
          else if (p.purpleCooldown <= 0 && dist < 900 && p.laserTime <= 0) press("purple");
          break;
        }
        case "balance": {
          const near = enemies(i).filter((j) => horiz(p, P[j]) < 200).length;
          const markFar = p.markOn && Math.hypot(p.x - p.markX, p.z - p.markZ) > T.balance.mark.near + 80;
          if (p.extraCooldown <= 0 && (p.health < p.maxHealth * 0.55 || p.maxHealth - p.health > 90)) press("extra");
          else if (p.fireCooldown <= 0 && !p.markOn && near === 0) press("fire");
          else if (p.fireCooldown <= 0 && markFar && (near >= 2 || (near && p.health < p.maxHealth * 0.5) || ownsDomain(i) || G.projectiles.some((pr) => threatOf(pr, p)))) press("fire");
          else if (p.purpleCooldown <= 0 && dist < 900) press("purple");
          else if (p.slashCooldown <= 0 && dist < 900) press("slash");
          break;
        }
        case "higuruma":
          if (p.extraCooldown <= 0 && p.swordTime > 0 && dist < 165) press("extra");
          else if (p.purpleCooldown <= 0 && !myMinions(i, "judge").length && dist < 800) press("purple");
          else if (p.slashCooldown <= 0 && dist < 135) press("slash");
          else if (p.extraCooldown <= 0 && p.swordTime <= 0 && dist < 160) press("extra");
          else if (p.fireCooldown <= 0 && dist > 140 && dist < 750 && level) press("fire");
          break;
        case "mahito":
          if (p.slashCooldown <= 0 && dist < 115) press("slash");
          else if (p.purpleCooldown <= 0 && dist < 175) press("purple");
          else if (p.fireCooldown <= 0 && !myMinions(i, "husk").length && dist < 750) press("fire");
          else if (p.extraCooldown <= 0 && dist > 140 && dist < 650 && level) press("extra");
          break;
      }
    }

    // ---------- public ----------
    function step(dt) {
      for (let i = 0; i < N; i += 1) if (levels[i]) botThink(bots[i], dt);
      if (G.phase === "countdown") {
        for (let i = 0; i < N; i += 1) { setAim(P[i], aux[i].input); P[i].target = targetOf(i); }
        G.roundTimer -= dt;
        if (G.roundTimer <= 0) { G.roundTimer = 0; G.phase = "fighting"; emit({ type: "fight" }); }
      } else if (G.phase === "roundOver") {
        G.roundTimer -= dt;
        if (G.roundTimer <= 0 && G.matchWinner === null) { G.round += 1; startRound(); }
      } else if (G.phase === "fighting") fightStep(dt);
      const out = events;
      events = [];
      return out;
    }
    // a human who leaves mid-match is replaced by a normal bot
    function setBot(i, level) { if (i >= 0 && i < N) { levels[i] = LEVELS[level] ? level : null; P[i].bot = levels[i]; } }
    function restart() { G.teamScore = [0, 0, 0, 0]; G.round = 1; G.matchWinner = null; startRound(); }
    emit({ type: "round", round: 1 });
    return { state: G, step, input: setInput, stats, aux, levels, setBot, restart };
  }

  const api = { createGame, TUNING: T, LEVELS, CLASS_IDS, SECRET_IDS, POPUP_KEYS, ARENA: { cx: CX, cz: CZ, radius: RADIUS, ground: GROUND } };
  root.StickSim = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
