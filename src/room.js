// Stick-Clash — a room with 4 fighter slots (humans or bots, any teams) plus spectators.
// The same code runs in the browser (offline: one local client) and on the Node server (online).
// createRoom({ send(clientId, msg) }) -> { join, leave, message, step, info }
(function (root) {
  "use strict";
  const Sim = root.StickSim || (typeof require !== "undefined" ? require("./sim.js") : null);
  const CLASS_IDS = Sim.CLASS_IDS;
  const LEVELS = ["easy", "normal", "hard"];
  const PRESETS = {
    "1v1": [0, 1, null, null],
    "2v2": [0, 0, 1, 1],
    "2v1": [0, 0, 1, null],
    "1v1v1": [0, 1, 2, null],
    "ffa4": [0, 1, 2, 3],
  };
  const BOT_NAMES = ["Kaito", "Mei", "Riku", "Sora", "Haru", "Yuki", "Ren", "Aoi"];
  const cleanName = (n, d = "Gracz") => String(n || "").replace(/[<>]/g, "").trim().slice(0, 16) || d;

  function createRoom(opts = {}) {
    const send = opts.send || (() => {});
    const rand = opts.random || Math.random;
    const code = opts.code || "OFFLINE";
    const clients = new Map(); // id -> { id, name, slot }
    let host = null;
    let slots = [
      { kind: "human", client: null, classId: "duelist", team: 0, level: "normal", name: "" },
      { kind: "bot", classId: "gojo", team: 1, level: "normal", name: "Bot Kaito" },
      { kind: "empty", classId: "yuta", team: 2, level: "normal", name: "" },
      { kind: "empty", classId: "hakari", team: 3, level: "normal", name: "" },
    ];
    slots[0].kind = "empty";
    let rounds = 2;
    let game = null, map = [], tickN = 0, ended = false, endTimer = 0;
    let lobbyDirty = true;
    const botName = () => "Bot " + BOT_NAMES[Math.floor(rand() * BOT_NAMES.length)];

    function info() {
      return {
        t: "lobby", code, host, rounds, inMatch: !!game,
        slots: slots.map((s, i) => ({ i, kind: s.kind, classId: s.classId, team: s.team, level: s.level,
          name: s.kind === "human" ? clients.get(s.client)?.name || "?" : s.kind === "bot" ? s.name : "", client: s.kind === "human" ? s.client : null })),
        clients: [...clients.values()].map((c) => ({ id: c.id, name: c.name, slot: c.slot })),
      };
    }
    function broadcast(msg) { for (const id of clients.keys()) send(id, msg); }
    function freeSlotFor() { return slots.findIndex((s) => s.kind === "empty"); }
    function join(id, name) {
      const c = { id, name: cleanName(name), slot: -1 };
      clients.set(id, c);
      if (host === null) host = id;
      if (!game) {
        let s = freeSlotFor();
        if (s < 0) s = slots.findIndex((x) => x.kind === "bot");
        if (s >= 0) takeSlot(c, s);
      }
      send(id, { t: "welcome", id, code, host });
      lobbyDirty = true;
      if (game) send(id, { t: "start", me: -1, fighters: map.map((si) => ({ slot: si })) });
    }
    function takeSlot(c, s) {
      const sl = slots[s];
      if (!sl || (sl.kind === "human" && sl.client !== c.id)) return;
      if (c.slot >= 0 && c.slot !== s) { slots[c.slot].kind = "empty"; slots[c.slot].client = null; }
      sl.kind = "human"; sl.client = c.id; c.slot = s;
      lobbyDirty = true;
    }
    function leave(id) {
      const c = clients.get(id);
      if (!c) return;
      clients.delete(id);
      if (c.slot >= 0) {
        const sl = slots[c.slot];
        const pi = game ? map.indexOf(c.slot) : -1;
        if (pi >= 0) { game.setBot(pi, "normal"); game.state.players[pi].name += " (bot)"; }
        sl.kind = game ? "bot" : "empty"; sl.client = null; sl.name = botName(); sl.level = "normal";
      }
      if (host === id) host = clients.size ? clients.keys().next().value : null;
      lobbyDirty = true;
    }
    function canEdit(c, s) {
      const sl = slots[s];
      if (!sl) return false;
      if (sl.kind === "human") return sl.client === c.id || c.id === host;
      return c.id === host;
    }
    function applyPreset(mode) {
      const teams = PRESETS[mode];
      if (!teams) return;
      slots.forEach((sl, i) => {
        if (teams[i] === null) {
          if (sl.kind === "bot") sl.kind = "empty";
          if (sl.kind === "human") sl.team = teams.filter((t) => t !== null).slice(-1)[0];
        } else {
          sl.team = teams[i];
          if (sl.kind === "empty") { sl.kind = "bot"; sl.name = botName(); sl.classId = CLASS_IDS[Math.floor(rand() * CLASS_IDS.length)]; }
        }
      });
      lobbyDirty = true;
    }
    function canStart() {
      const used = slots.filter((s) => s.kind !== "empty");
      return used.length >= 2 && new Set(used.map((s) => s.team)).size >= 2;
    }
    function startMatch() {
      if (!canStart()) return false;
      map = [];
      const fighters = [];
      slots.forEach((s, i) => {
        if (s.kind === "empty") return;
        map.push(i);
        fighters.push({ name: s.kind === "human" ? clients.get(s.client)?.name : s.name, classId: s.classId, team: s.team, bot: s.kind === "bot" ? s.level : null });
      });
      game = Sim.createGame({ fighters, random: rand, roundsToWin: rounds });
      ended = false; endTimer = 0; tickN = 0;
      for (const c of clients.values()) send(c.id, { t: "start", me: c.slot >= 0 ? map.indexOf(c.slot) : -1, fighters: map.map((si) => ({ slot: si })) });
      lobbyDirty = true;
      return true;
    }
    function endMatch() {
      if (!game) return;
      game = null; map = [];
      broadcast({ t: "end" });
      lobbyDirty = true;
    }
    function message(id, m) {
      const c = clients.get(id);
      if (!c || !m || typeof m !== "object") return;
      const isHost = id === host;
      switch (m.t) {
        case "in": {
          if (!game || c.slot < 0) return;
          const pi = map.indexOf(c.slot);
          if (pi >= 0 && !game.state.players[pi].bot) game.input(pi, m);
          return;
        }
        case "name": c.name = cleanName(m.name, c.name); lobbyDirty = true; return;
        case "take": if (!game) takeSlot(c, m.slot | 0); return;
        case "spectate":
          if (!game && c.slot >= 0) { slots[c.slot].kind = "empty"; slots[c.slot].client = null; c.slot = -1; lobbyDirty = true; }
          return;
        case "slotKind":
          if (!game && isHost && slots[m.slot] && slots[m.slot].kind !== "human" && (m.kind === "bot" || m.kind === "empty")) {
            const sl = slots[m.slot];
            if (m.kind === "bot" && sl.kind !== "bot") sl.name = botName();
            sl.kind = m.kind; lobbyDirty = true;
          }
          return;
        case "cfg": {
          const s = m.slot | 0;
          if (game || !canEdit(c, s)) return;
          const sl = slots[s];
          if (CLASS_IDS.includes(m.classId)) sl.classId = m.classId;
          if (Number.isInteger(m.team) && m.team >= 0 && m.team < 4) sl.team = m.team;
          if (LEVELS.includes(m.level) && sl.kind === "bot") sl.level = m.level;
          lobbyDirty = true;
          return;
        }
        case "preset": if (!game && isHost) applyPreset(m.mode); return;
        case "allBots":
          if (!game && isHost) { // watch bots fight: everyone spectates, 4 bots FFA (or keep teams)
            for (const cl of clients.values()) cl.slot = -1;
            slots.forEach((sl, i) => { sl.kind = "bot"; sl.client = null; sl.name = botName(); sl.team = m.teams ? [0, 0, 1, 1][i] : i; sl.classId = CLASS_IDS[i]; });
            lobbyDirty = true;
          }
          return;
        case "rounds": if (!game && isHost && m.n >= 1 && m.n <= 5) { rounds = m.n | 0; lobbyDirty = true; } return;
        case "start": if (!game && isHost && !startMatch()) send(id, { t: "error", text: "Potrzeba co najmniej 2 wojowników w 2 różnych drużynach." }); return;
        case "toLobby": if (game && isHost) endMatch(); return;
        case "rematch": if (game && isHost && game.state.matchWinner !== null) { game.restart(); ended = false; } return;
        default: return;
      }
    }
    // dt seconds; sendEvery = send a snapshot every N steps (1 offline, 2 online = 30 Hz)
    let pendingEv = [];
    function step(dt, sendEvery = 1) {
      if (lobbyDirty) { lobbyDirty = false; broadcast(info()); }
      if (!game) return;
      const ev = game.step(dt);
      if (ev.length) pendingEv = pendingEv.concat(ev);
      tickN += 1;
      if (tickN % sendEvery === 0) {
        broadcast({ t: "tick", s: game.state, ev: pendingEv });
        pendingEv = [];
      }
      if (game.state.matchWinner !== null && !ended) { ended = true; broadcast({ t: "matchEnd", stats: summary(), winner: game.state.matchWinner }); }
    }
    function summary() {
      const st = game.stats;
      return game.state.players.map((p, i) => ({ name: p.name, classId: p.classId, team: p.team, bot: !!p.bot,
        dmg: Math.round(Object.values(st.dmg[i]).reduce((a, b) => a + b, 0)), bf: st.blackFlashes[i], kos: st.kos[i], domains: st.domains[i], awak: st.awakenings[i] }));
    }
    return { join, leave, message, step, info, get game() { return game; }, get clients() { return clients; }, code, PRESETS };
  }

  const api = { createRoom, PRESETS };
  root.StickRoom = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
