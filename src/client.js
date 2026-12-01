// Stick-Clash — menus, room/lobby UI, HUD, controls (keyboard, mouse, touch), sound and networking.
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const Sim = window.StickSim, R3 = window.Arena3D;
  const T = Sim.TUNING;
  const canvas = $("#arena");
  const TEAM_HEX = ["#28e3d2", "#ff4d85", "#ffc23d", "#8dff5a"];
  const TEAM_NAME = ["Turkusowi", "Różowi", "Złoci", "Zieloni"];
  const CLASS_NAME = { duelist: "SUKUNA", gojo: "GOJO", yuta: "YUTA", hakari: "HAKARI", itadori: "ITADORI", megumi: "MEGUMI", jogo: "JOGO", mahito: "MAHITO", todo: "TODO", nanami: "NANAMI", choso: "CHOSO", higuruma: "HIGURUMA", chaos: "BÓG CHAOSU", balance: "BÓG RÓWNOWAGI" };
  const CLASS_DESC = {
    duelist: "Cięcia na dystans, ognista strzała, chwyt Cleave",
    gojo: "Blue przyciąga, Red odpycha, Purple niszczy, teleport",
    yuta: "Kopiuje techniki, przyzywa Rikę, Przeklęta Mowa",
    hakari: "Hazard: drzwi, kule, jackpot = nieśmiertelna regeneracja",
    itadori: "Wręcz: Divergent Fist, Black Flash łatwiej (R = pewny), kopnięcie, Dismantle",
    megumi: "Shikigami: pies, Nue, Max Elephant z góry, nurkowanie w cieniu",
    jogo: "Ogień: owady, wulkan pod wrogiem, Meteor z nieba, wybuch wokół siebie",
    mahito: "Dusza: dotyk spowalnia i rani, przemienieni ludzie, ostrze; sam się leczy",
    todo: "Boogie Woogie: zamiana miejsc, kamień, suplex, klaśnięcie odbija pociski",
    nanami: "7:3: znacz i trafiaj krytykiem, zawalenie, kontra, nadgodziny po 20 s",
    choso: "Krew: przebijający strumień (kosztuje HP), dyski, Supernowa, Czerwona Łuska",
    higuruma: "Sędzia: młotek, Judgeman, Sprzeciw!; domena wydaje wyrok (konfiskata / miecz)",
    chaos: "UKRYTY BÓG CHAOSU: psuje grę — okienka błędów, zawieszenie, sterowany laser, ściany, lot; domena rozbija arenę",
    balance: "UKRYTY BÓG RÓWNOWAGI: lasery z oczu, znacznik i teleport, kamienne golemy, leczenie, lot; domena scala arenę",
  };
  const KIT = {
    duelist: { E: "Dismantle", Q: "Fuga", R: "Cleave", X: "Pajęcza sieć", F: "Malevolent Shrine" },
    gojo: { E: "Blue", Q: "Red", R: "Hollow Purple", X: "Teleport", F: "Unlimited Void" },
    yuta: { E: "Kopiowanie", Q: "Rika", R: "Pure Love", X: "Cursed Speech", F: "Authentic Mutual Love" },
    hakari: { E: "Shutter Doors", Q: "Pachinko", R: "Cursed Strike", X: "Rough Energy", F: "Idle Death Gamble" },
    itadori: { E: "Divergent Fist", Q: "Manji Kick", R: "Black Flash", X: "Dismantle", F: "Ryōiki Tenkai" },
    megumi: { E: "Psy Demony", Q: "Nue", R: "Max Elephant", X: "Cienie", F: "Chimera Shadow Garden" },
    jogo: { E: "Ember Insects", Q: "Disaster Flames", R: "Maximum: Meteor", X: "Erupcja", F: "Coffin of the Iron Mountain" },
    mahito: { E: "Idle Transfiguration", Q: "Przemienieni ludzie", R: "Ostrze duszy", X: "Polymorphic Isomer", F: "Self-Embodiment of Perfection" },
    todo: { E: "Boogie Woogie", Q: "Kamień", R: "Suplex", X: "Klaśnięcie", F: "Wielki Koncert" },
    nanami: { E: "Ratio 7:3", Q: "Collapse", R: "Overtime", X: "Kontra", F: "Overtime: Collapse" },
    choso: { E: "Piercing Blood", Q: "Slicing Exorcism", R: "Supernova", X: "Flowing Red Scale", F: "Krwawa Rzeka" },
    higuruma: { E: "Młot sędziego", Q: "Rzut młotem", R: "Judgeman", X: "Sprzeciw!", F: "Deadly Sentencing" },
    chaos: { E: "Błąd krytyczny", Q: "Zawieszenie", R: "Laser chaosu", X: "Ściana", F: "Rozpad Świata" },
    balance: { E: "Oczy Równowagi", Q: "Znacznik / Powrót", R: "Kamienne golemy", X: "Uleczenie", F: "Przywrócenie Równowagi" },
  };
  const LEVEL_NAME = { easy: "Łatwy", normal: "Średni", hard: "Trudny" };
  const touch = matchMedia("(any-pointer: coarse)").matches;

  // ---------- settings ----------
  const settings = Object.assign({ name: "", sens: 1, vol: 0.6, lockOn: true, server: "" }, (() => { try { return JSON.parse(localStorage.getItem("sc-settings") || "{}"); } catch { return {}; } })());
  const saveSettings = () => { try { localStorage.setItem("sc-settings", JSON.stringify(settings)); } catch { /* ignore */ } };
  if (!settings.name) settings.name = "Gracz" + Math.floor(100 + Math.random() * 900);
  R3.opts.sens = settings.sens; R3.opts.lockOn = settings.lockOn;

  // ---------- sound (synthesised, no files) ----------
  const Sound = (() => {
    let ac = null, master = null, muted = false;
    function ensure() {
      if (ac) return true;
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = settings.vol; master.connect(ac.destination); return true; } catch { return false; }
    }
    function tone(f0, f1, dur, type = "sine", vol = 0.3, delay = 0) {
      if (!ac || muted) return;
      const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
    }
    let noiseBuf = null;
    function noise(dur, vol = 0.3, freq = 1200, q = 1, delay = 0, type = "bandpass") {
      if (!ac || muted) return;
      if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1; }
      const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    }
    const S = {
      punch: () => { noise(0.08, 0.25, 900, 1.5); tone(180, 90, 0.08, "triangle", 0.15); },
      hit: (big) => { noise(big ? 0.18 : 0.1, big ? 0.5 : 0.35, big ? 500 : 800, 1); tone(big ? 120 : 160, 50, big ? 0.2 : 0.1, "sine", big ? 0.4 : 0.25); },
      heavy: () => { noise(0.15, 0.3, 400, 1); tone(90, 40, 0.25, "sine", 0.35); },
      bf: () => { tone(60, 30, 0.6, "sawtooth", 0.35); noise(0.5, 0.6, 300, 0.7); tone(900, 200, 0.3, "square", 0.08, 0.02); },
      slash: () => noise(0.16, 0.25, 3200, 3),
      whoosh: () => noise(0.18, 0.18, 1500, 0.8),
      jump: () => tone(220, 420, 0.1, "triangle", 0.08),
      boom: () => { noise(0.6, 0.6, 250, 0.6, 0, "lowpass"); tone(70, 30, 0.6, "sine", 0.4); },
      charge: () => tone(200, 800, 0.6, "sawtooth", 0.06),
      magic: () => { tone(500, 1200, 0.25, "sine", 0.12); tone(750, 1600, 0.25, "sine", 0.06, 0.05); },
      domain: () => { tone(55, 55, 1.4, "sawtooth", 0.18); tone(82, 80, 1.4, "sine", 0.2); noise(1.2, 0.2, 200, 0.5, 0, "lowpass"); },
      jackpot: () => [0, 0.1, 0.2, 0.3].forEach((d, k) => tone(600 + k * 200, 800 + k * 200, 0.12, "square", 0.08, d)),
      ko: () => { tone(300, 60, 0.7, "sawtooth", 0.2); noise(0.4, 0.3, 600, 1); },
      heal: () => { tone(500, 900, 0.3, "sine", 0.15); tone(700, 1200, 0.3, "sine", 0.1, 0.08); },
      fail: () => tone(300, 150, 0.25, "square", 0.08),
      tick: () => tone(900, 900, 0.05, "square", 0.05),
      ui: () => tone(660, 880, 0.06, "triangle", 0.08),
      awaken: () => { tone(110, 440, 0.9, "sawtooth", 0.15); tone(220, 880, 0.9, "sine", 0.15); noise(0.8, 0.25, 2000, 0.5); },
      fight: () => { tone(330, 660, 0.25, "square", 0.1); tone(440, 880, 0.35, "square", 0.08, 0.12); },
      glitch: () => { for (let k = 0; k < 5; k += 1) tone(200 + Math.random() * 1600, 100 + Math.random() * 900, 0.04, "square", 0.06, k * 0.035); },
      chime: () => { tone(880, 880, 0.9, "sine", 0.08); tone(1320, 1320, 0.9, "sine", 0.05, 0.12); tone(660, 660, 1.2, "sine", 0.05, 0.25); },
      warp: () => { tone(60, 900, 0.5, "sawtooth", 0.08); for (let k = 0; k < 8; k += 1) tone(100 + Math.random() * 2000, 80, 0.05, "square", 0.05, k * 0.05); },
      error: () => { tone(880, 880, 0.09, "square", 0.08); tone(660, 660, 0.12, "square", 0.08, 0.1); },
    };
    return {
      play(name, arg) { if (ensure() && S[name]) { if (ac.state === "suspended") ac.resume(); S[name](arg); } },
      unlock() { if (ensure() && ac.state === "suspended") ac.resume(); },
      setVol(v) { settings.vol = v; if (master) master.gain.value = v; },
      toggleMute() { muted = !muted; return muted; },
    };
  })();
  addEventListener("pointerdown", () => Sound.unlock(), { once: true });
  addEventListener("keydown", () => Sound.unlock(), { once: true });

  // ---------- small UI helpers ----------
  const screens = ["menu", "online", "room", "howto", "settings"];
  // the hidden gods: every code unlocks one god; codes that worked are kept in localStorage
  const GOD_NAME = { chaos: "BÓG CHAOSU", balance: "BÓG RÓWNOWAGI" };
  const unlocked = new Set();
  const savedCodes = () => { try { const a = JSON.parse(localStorage.getItem("sc-secrets") || "[]"); const old = localStorage.getItem("sc-secret"); if (old && !a.includes(old)) a.push(old); return a.filter((c) => /^\d{10}$/.test(c)); } catch { return []; } };
  const storeCodes = (a) => { try { localStorage.setItem("sc-secrets", JSON.stringify([...new Set(a)])); localStorage.removeItem("sc-secret"); } catch { /* ignore */ } };
  const setSecretMsg = (t, c) => { const e = document.getElementById("set-secret-msg"); if (e) { e.textContent = t; e.style.color = c; } };
  const unlockedMsg = () => unlocked.size ? "✔ Odblokowani: " + [...unlocked].map((g) => GOD_NAME[g]).join(", ") + " — wybierz w pokoju." : "";
  for (const code of savedCodes()) window.StickRoom.verifySecret(code).then((god) => { if (god) { unlocked.add(god); window.StickBook?.unlockSecret?.(god); setSecretMsg(unlockedMsg(), "#8dff5a"); } });
  const Book = window.StickBook;
  function show(id) {
    for (const s of screens) $("#" + s).classList.toggle("hidden", s !== id);
    $("#ui").classList.toggle("hidden", !id);
  }
  let toastTimer = 0;
  function toast(text, ms = 2200) {
    const el = $("#toast"); el.textContent = text; el.classList.remove("hidden");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add("hidden"), ms);
  }
  let annTimer = 0;
  function announce(text, cls = "", ms = 1400) {
    const el = $("#announce"); el.textContent = text; el.className = cls; el.classList.remove("hidden");
    el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
    clearTimeout(annTimer); annTimer = setTimeout(() => el.classList.add("hidden"), ms);
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ---------- networking: offline room or online WebSocket ----------
  let net = null;
  let myId = null, lobby = null, inMatch = false, me = -1, paused = false;
  let snaps = [], lastSnap = null;
  function stopNet() {
    if (!net) return;
    net.close();
    net = null;
  }
  function startOffline() {
    stopNet();
    const room = window.StickRoom.createRoom({
      send: (id, msg) => { if (msg.t === "tick") msg = { t: "tick", s: JSON.parse(JSON.stringify(msg.s)), ev: msg.ev }; queueMicrotask(() => onMsg(msg)); },
    });
    let acc = 0, last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      acc = Math.min(acc + (now - last) / 1000, 0.1); last = now;
      if (paused || document.hidden) { acc = 0; return; }
      while (acc >= 1 / 60) { acc -= 1 / 60; room.step(1 / 60, 1); }
    }, 8);
    net = { kind: "offline", room, send: (m) => room.message("me", m), close: () => clearInterval(timer) };
    room.join("me", settings.name);
    room.step(0);
  }
  function serverBase() {
    let s = ($("#server").value || "").trim() || window.SC_DEFAULT_SERVER || "";
    if (!s && /^https?:$/.test(location.protocol)) s = location.origin;
    if (s && !/^https?:\/\//.test(s)) s = "https://" + s;
    return s.replace(/\/+$/, "");
  }
  function startOnline(code, create) {
    const base = serverBase();
    if (!base) { toast("Podaj adres serwera (np. https://twoja-gra.onrender.com)"); return; }
    settings.server = $("#server").value.trim(); saveSettings();
    stopNet();
    const url = base.replace(/^http/, "ws") + "/ws";
    let ws;
    try { ws = new WebSocket(url); } catch { toast("Zły adres serwera"); return; }
    $("#net-status").textContent = "Łączenie…";
    const sendQ = [];
    net = { kind: "online", ws, ping: 0, send: (m) => { const s = JSON.stringify(m); if (ws.readyState === 1) ws.send(s); else sendQ.push(s); }, close: () => { net && (net.closing = true); try { ws.close(); } catch { /* ignore */ } } };
    const my = net;
    ws.addEventListener("open", () => {
      $("#net-status").textContent = "";
      ws.send(JSON.stringify({ t: "hello", name: settings.name, room: code || null, create: !!create }));
      for (const s of sendQ.splice(0)) ws.send(s);
    });
    ws.addEventListener("message", (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === "pong") { my.ping = Math.round(performance.now() - m.at); return; } onMsg(m); });
    ws.addEventListener("close", () => {
      if (net === my && !my.closing) { toast("Rozłączono z serwerem"); leaveToMenu(); }
      $("#net-status").textContent = "";
    });
    ws.addEventListener("error", () => { $("#net-status").textContent = "Nie można połączyć z serwerem gry pod " + base + ". Strona na Netlify to nie serwer — serwer musi działać np. na Render.com (README). Darmowy Render budzi się do minuty."; });
    my.pingTimer = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ t: "ping", at: performance.now() })); }, 2000);
    // free hosts (Render) put the server to sleep after ~15 min without HTTP requests — keep it awake while someone is connected
    my.wakeTimer = setInterval(() => { if (ws.readyState === 1) fetch(base + "/health", { cache: "no-store" }).catch(() => {}); }, 4 * 60 * 1000);
    const close0 = my.close; my.close = () => { clearInterval(my.pingTimer); clearInterval(my.wakeTimer); close0(); };
  }
  function leaveToMenu() {
    stopNet();
    inMatch = false; me = -1; lobby = null; paused = false;
    snaps = []; lastSnap = null;
    setMatchUi(false);
    show("menu");
    history.replaceState(null, "", location.pathname);
  }

  // online snapshots omit 0/false/null fields — put them back with the right type
  const DEF = (() => {
    const g = Sim.createGame(), p = g.state.players[0], d = {};
    for (const k in p) d[k] = typeof p[k] === "number" ? 0 : typeof p[k] === "boolean" ? false : null;
    return d;
  })();
  const PR_DEF = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: 0, team: 0, empowered: false, radius: 0, life: 0, target: 0 };
  const RK_DEF = { x: 0, y: 0, z: 0, owner: 0, team: 0, health: 0, attackCooldown: 0, target: 0 };
  function restore(s) {
    for (const p of s.players) for (const k in DEF) if (!(k in p)) p[k] = DEF[k];
    for (const p of s.projectiles) for (const k in PR_DEF) if (!(k in p)) p[k] = PR_DEF[k];
    for (const r of s.rikas) for (const k in RK_DEF) if (!(k in r)) r[k] = RK_DEF[k];
  }
  function onMsg(m) {
    switch (m.t) {
      case "unlock":
        if (m.ok && m.god) {
          unlocked.add(m.god); Book?.unlockSecret?.(m.god);
          if (!m.silent) { Sound.play("domain"); announce(`${GOD_NAME[m.god]} ODBLOKOWANY`, "gold", 1800); }
          if (m.code) storeCodes(savedCodes().concat(String(m.code)));
          setSecretMsg(unlockedMsg(), "#8dff5a");
          if (lobby && !inMatch) renderRoom();
        } else if (!m.silent) setSecretMsg(m.wait ? "Za szybko — poczekaj chwilę i spróbuj ponownie." : "✖ Zły kod.", "#ff6a7a");
        else if (!m.wait && m.code) storeCodes(savedCodes().filter((c) => c !== String(m.code)));
        break;
      case "welcome":
        myId = m.id;
        { const saved = savedCodes(); if (saved.length) queueMicrotask(() => { for (const code of saved) net?.send({ t: "unlock", code, silent: true }); }); }
        if (net?.kind === "online") history.replaceState(null, "", `${location.pathname}?room=${m.code}${settings.server && location.protocol === "file:" ? "" : ""}`);
        break;
      case "lobby":
        lobby = m;
        if (!inMatch) { show("room"); renderRoom(); }
        break;
      case "start":
        me = m.me; inMatch = true; Book?.close(); snaps = []; lastSnap = null; matchEndShown = false; lockT = -1; focus = -1; comboN = 0;
        R3.clearFx();
        setMatchUi(true);
        show(null);
        $("#results").classList.add("hidden");
        camMode = me >= 0 ? "player" : "spectate";
        if (me < 0) toast("Obserwujesz walkę — TAB zmienia wojownika, V widok areny");
        break;
      case "tick":
        if (!inMatch) return;
        if (m.z) restore(m.s);
        snaps.push({ t: performance.now(), s: m.s, ev: m.ev || [], fired: false });
        if (snaps.length > 30) snaps.shift();
        break;
      case "matchEnd": showResults(m.stats, m.winner); break;
      case "end":
        inMatch = false; me = -1; setMatchUi(false); $("#results").classList.add("hidden"); $("#pause").classList.add("hidden"); paused = false;
        if (document.pointerLockElement) document.exitPointerLock();
        show("room"); renderRoom();
        break;
      case "error": toast(m.text, 3500); if (m.fatal) leaveToMenu(); break;
      default: break;
    }
  }

  // ---------- room / lobby screen ----------
  const isHost = () => lobby && lobby.host === myId;
  function renderRoom() {
    if (!lobby) return;
    const host = isHost();
    const online = net?.kind === "online";
    $("#room-code").textContent = online ? lobby.code : "OFFLINE";
    $("#room-share").classList.toggle("hidden", !online);
    $("#room-host-note").textContent = host ? "Jesteś gospodarzem: ustawiasz boty, drużyny i startujesz." : "Gospodarz ustawia pokój i startuje walkę.";
    $("#rounds").value = String(lobby.rounds);
    $("#rounds").disabled = !host;
    document.querySelectorAll("[data-preset],#btn-allbots,#btn-allbots-teams").forEach((b) => { b.disabled = !host; });
    $("#btn-start").disabled = !host;
    const mine = lobby.clients.find((c) => c.id === myId);
    const html = lobby.slots.map((s) => {
      const edit = !lobby.inMatch && ((s.kind === "human" && (s.client === myId || host)) || (s.kind !== "human" && host));
      const own = s.kind === "human" && s.client === myId;
      const head = s.kind === "empty" ? `<div class="slot-name muted">Wolne miejsce</div>`
        : `<div class="slot-name">${s.kind === "bot" ? "🤖 " : "🎮 "}${esc(s.name)}${own ? " <b class='you'>(TY)</b>" : ""}</div>`;
      const classes = s.kind === "empty" ? "" : `<div class="class-row">${Object.keys(CLASS_NAME).filter((c) => !GOD_NAME[c] || (unlocked.has(c) && (own || host)) || s.classId === c).map((c) => `<button class="cls ${c === s.classId ? "on" : ""}" data-act="class" data-slot="${s.i}" data-v="${c}" ${edit ? "" : "disabled"} title="${esc(CLASS_DESC[c])}">${CLASS_NAME[c]}</button>`).join("")}</div>`;
      const teams = s.kind === "empty" ? "" : `<div class="team-row"><span>Drużyna</span>${TEAM_HEX.map((h, t) => `<button class="team ${t === s.team ? "on" : ""}" style="--c:${h}" data-act="team" data-slot="${s.i}" data-v="${t}" ${edit ? "" : "disabled"} title="${TEAM_NAME[t]}">${"ABCD"[t]}</button>`).join("")}</div>`;
      const level = s.kind === "bot" ? `<div class="level-row"><span>Trudność</span>${["easy", "normal", "hard"].map((l) => `<button class="lvl ${l === s.level ? "on" : ""}" data-act="level" data-slot="${s.i}" data-v="${l}" ${host ? "" : "disabled"}>${LEVEL_NAME[l]}</button>`).join("")}</div>` : "";
      const actions = [];
      if (!lobby.inMatch) {
        if (!own && s.kind !== "human") actions.push(`<button data-act="take" data-slot="${s.i}">Zajmij</button>`);
        if (host && s.kind === "empty") actions.push(`<button data-act="bot" data-slot="${s.i}">+ Bot</button>`);
        if (host && s.kind === "bot") actions.push(`<button data-act="empty" data-slot="${s.i}">Usuń</button>`);
        if (own) actions.push(`<button data-act="spectate">Obserwuj</button>`);
      }
      const lore = s.kind === "empty" ? null : window.StickLore?.of(s.classId);
      const loreRow = lore ? `<div class="lore-row"><b>${esc(lore.title)}</b> · ${esc(window.StickLore.roleName(s.classId))}<br><i>„${esc(lore.start)}”</i></div>` : "";
      return `<div class="slot ${s.kind}" style="--c:${TEAM_HEX[s.team]}"><div class="slot-top"><span class="slot-n">${s.i + 1}</span>${head}</div>${classes}${loreRow}${teams}${level}<div class="slot-act">${actions.join("")}</div></div>`;
    }).join("");
    $("#slots").innerHTML = html;
    const specs = lobby.clients.filter((c) => c.slot < 0);
    $("#spectators").innerHTML = specs.length ? "👁 Obserwatorzy: " + specs.map((c) => esc(c.name) + (c.id === myId ? " (TY)" : "")).join(", ") : "Brak obserwatorów";
    $("#room-mode").textContent = describeMode(lobby.slots);
    if (mine && mine.slot < 0) $("#room-mode").textContent += " · ty obserwujesz";
  }
  function describeMode(slots) {
    const used = slots.filter((s) => s.kind !== "empty");
    const byTeam = {};
    for (const s of used) byTeam[s.team] = (byTeam[s.team] || 0) + 1;
    const sizes = Object.values(byTeam).sort((a, b) => b - a);
    if (sizes.length < 2) return "Potrzeba co najmniej 2 drużyn";
    if (sizes.every((n) => n === 1)) return `Każdy na każdego (${sizes.length} wojowników)`;
    return "Tryb " + sizes.join(" na ");
  }
  $("#slots").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b || !net) return;
    Sound.play("ui");
    const slot = Number(b.dataset.slot), v = b.dataset.v;
    switch (b.dataset.act) {
      case "class": net.send({ t: "cfg", slot, classId: v }); break;
      case "team": net.send({ t: "cfg", slot, team: Number(v) }); break;
      case "level": net.send({ t: "cfg", slot, level: v }); break;
      case "take": net.send({ t: "take", slot }); break;
      case "bot": net.send({ t: "slotKind", slot, kind: "bot" }); break;
      case "empty": net.send({ t: "slotKind", slot, kind: "empty" }); break;
      case "spectate": net.send({ t: "spectate" }); break;
    }
  });
  document.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => { Sound.play("ui"); net?.send({ t: "preset", mode: b.dataset.preset }); }));
  $("#btn-allbots").addEventListener("click", () => { Sound.play("ui"); net?.send({ t: "allBots" }); });
  $("#btn-allbots-teams").addEventListener("click", () => { Sound.play("ui"); net?.send({ t: "allBots", teams: true }); });
  $("#rounds").addEventListener("change", () => net?.send({ t: "rounds", n: Number($("#rounds").value) }));
  $("#btn-start").addEventListener("click", () => { Sound.play("ui"); net?.send({ t: "start" }); });
  $("#btn-room-leave").addEventListener("click", () => leaveToMenu());
  $("#btn-copy").addEventListener("click", async () => {
    const link = `${serverBase()}/?room=${lobby?.code || ""}`;
    try { await navigator.clipboard.writeText(link); toast("Skopiowano link: " + link); } catch { toast(link, 5000); }
  });

  // ---------- main menu ----------
  $("#name").value = settings.name;
  $("#name").addEventListener("change", () => { settings.name = $("#name").value.trim().slice(0, 16) || settings.name; $("#name").value = settings.name; saveSettings(); net?.send({ t: "name", name: settings.name }); });
  $("#btn-offline").addEventListener("click", () => { Sound.play("ui"); startOffline(); });
  $("#btn-online").addEventListener("click", () => { Sound.play("ui"); show("online"); refreshRooms(); });
  $("#btn-howto").addEventListener("click", () => { Sound.play("ui"); show("howto"); });
  document.querySelectorAll(".btn-book").forEach((b) => b.addEventListener("click", () => { Sound.play("ui"); Book?.open(b.dataset.page || null); }));
  $("#slots").addEventListener("contextmenu", (e) => { const b = e.target.closest(".cls"); if (b) { e.preventDefault(); Book?.open(b.dataset.v); } });
  $("#btn-settings").addEventListener("click", () => { Sound.play("ui"); show("settings"); });
  document.querySelectorAll("[data-back]").forEach((b) => b.addEventListener("click", () => { Sound.play("ui"); show("menu"); }));
  $("#server").value = settings.server || "";
  $("#server").placeholder = window.SC_DEFAULT_SERVER || (/^https?:$/.test(location.protocol) ? location.origin : "https://twoja-gra.onrender.com");
  $("#btn-create").addEventListener("click", () => startOnline(null, true));
  $("#btn-join").addEventListener("click", () => { const c = $("#join-code").value.trim().toUpperCase(); if (c) startOnline(c, false); else toast("Wpisz kod pokoju"); });
  $("#join-code").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#btn-join").click(); });
  $("#btn-refresh").addEventListener("click", refreshRooms);
  async function refreshRooms() {
    const base = serverBase(), list = $("#room-list");
    if (!base) { list.innerHTML = "<p class='muted'>Wpisz adres serwera, aby zobaczyć otwarte pokoje.</p>"; return; }
    list.innerHTML = "<p class='muted'>Wczytywanie…</p>";
    try {
      const resp = await fetch(base + "/api/rooms", { cache: "no-store" });
      if (!resp.ok || !/json/.test(resp.headers.get("content-type") || "")) {
        list.innerHTML = `<p class='muted'>Pod adresem <b>${esc(base)}</b> jest tylko strona, a nie serwer gry (np. Netlify nie uruchamia serwerów). Postaw serwer na Render.com i wpisz jego adres wyżej — instrukcja w README.</p>`;
        return;
      }
      const r = await resp.json();
      list.innerHTML = r.length ? r.map((x) => `<button class="room-item" data-code="${esc(x.code)}"><b>${esc(x.code)}</b> · ${esc(x.host)} · ${x.players}/4 graczy${x.spectators ? ` · 👁 ${x.spectators}` : ""}${x.inMatch ? " · trwa walka" : ""}</button>`).join("") : "<p class='muted'>Brak otwartych pokoi — stwórz własny!</p>";
      list.querySelectorAll(".room-item").forEach((b) => b.addEventListener("click", () => startOnline(b.dataset.code, false)));
    } catch { list.innerHTML = "<p class='muted'>Serwer nie odpowiada. Jeśli to darmowy Render, może się budzić — spróbuj za 30–60 s (↻).</p>"; }
  }
  // settings
  // secret code: checked locally (and again by the room / server before the hidden fighter can be picked)
  $("#set-secret-btn").addEventListener("click", async () => {
    const code = $("#set-secret").value.replace(/\s+/g, "");
    if (!/^\d{10}$/.test(code)) { setSecretMsg("Kod ma 10 cyfr.", "#ff6a7a"); return; }
    setSecretMsg("Sprawdzam…", "#ffd75a");
    const god = await window.StickRoom.verifySecret(code);
    if (!god) { setSecretMsg("✖ Zły kod.", "#ff6a7a"); return; }
    storeCodes(savedCodes().concat(code));
    $("#set-secret").value = "";
    if (net) net.send({ t: "unlock", code });
    else { unlocked.add(god); Book?.unlockSecret?.(god); Sound.play("domain"); setSecretMsg(unlockedMsg(), "#8dff5a"); }
  });
  $("#set-sens").value = settings.sens; $("#set-vol").value = settings.vol; $("#set-lock").checked = settings.lockOn;
  $("#set-sens").addEventListener("input", () => { settings.sens = Number($("#set-sens").value); R3.opts.sens = settings.sens; saveSettings(); });
  $("#set-vol").addEventListener("input", () => { Sound.setVol(Number($("#set-vol").value)); saveSettings(); });
  $("#set-lock").addEventListener("change", () => { settings.lockOn = $("#set-lock").checked; R3.opts.lockOn = settings.lockOn; saveSettings(); });

  // ---------- input ----------
  const keys = { fwd: false, back: false, left: false, right: false, jump: false, dash: false, punch: false, heavy: false, slash: false, fire: false, purple: false, extra: false, simple: false, domain: false, rct: false };
  const KEYMAP = { KeyW: "fwd", KeyS: "back", KeyA: "left", KeyD: "right", ArrowUp: "fwd", ArrowDown: "back", ArrowLeft: "left", ArrowRight: "right", Space: "jump", ShiftLeft: "dash", ShiftRight: "dash",
    KeyE: "slash", KeyQ: "fire", KeyR: "purple", KeyX: "extra", KeyC: "heavy", KeyF: "domain", KeyG: "simple", KeyH: "rct" };
  const stick = { x: 0, y: 0 };
  let lockT = -1, focus = -1, camMode = "player", camYaw = 0, camAim = null;
  const typing = () => ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName);
  function setKey(k, v) {
    if (keys[k] === v) return;
    keys[k] = v;
    sendInput(true);
  }
  addEventListener("keydown", (e) => {
    if (typing()) return;
    if (inMatch && e.code === "Tab") { e.preventDefault(); if (!e.repeat) cycleTarget(); return; }
    if (inMatch && e.code === "KeyZ" && !e.repeat) { settings.lockOn = !settings.lockOn; R3.opts.lockOn = settings.lockOn; saveSettings(); toast(settings.lockOn ? "Namierzanie: WŁ (celujesz w wroga automatycznie)" : "Namierzanie: WYŁ (celujesz myszą)"); return; }
    if (inMatch && e.code === "KeyV" && !e.repeat && camMode === "spectate") { focus = focus === -1 ? 0 : -1; return; }
    if (e.code === "KeyM" && !e.repeat) { toast(Sound.toggleMute() ? "Dźwięk wyłączony" : "Dźwięk włączony"); return; }
    if (Book?.isOpen) return;
    if (inMatch && popupOpen && !e.repeat && e.code === "Key" + popupKey) { e.preventDefault(); sendClosePopup(); return; }
    if (e.code === "Escape" && inMatch) { togglePause(); return; }
    const k = KEYMAP[e.code];
    if (k && inMatch) { e.preventDefault(); if (!e.repeat) setKey(k, true); }
  });
  addEventListener("keyup", (e) => { const k = KEYMAP[e.code]; if (k) setKey(k, false); });
  addEventListener("blur", () => { for (const k in keys) keys[k] = false; sendInput(true); });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("mousedown", (e) => {
    if (!inMatch || touch) return;
    if (document.pointerLockElement !== canvas && $("#pause").classList.contains("hidden")) { lockMouse(); }
    if (camMode !== "player") return;
    if (e.button === 0) setKey("punch", true);
    if (e.button === 2) setKey("heavy", true);
  });
  addEventListener("mouseup", (e) => { if (e.button === 0) setKey("punch", false); if (e.button === 2) setKey("heavy", false); });
  let lockLostByUs = false;
  document.addEventListener("pointerlockchange", () => {
    R3.opts.mouseLook = document.pointerLockElement === canvas;
    if (!R3.opts.mouseLook && inMatch && !lockLostByUs && $("#pause").classList.contains("hidden") && $("#results").classList.contains("hidden")) openPause();
    lockLostByUs = false;
  });
  addEventListener("mousemove", (e) => { if (R3.opts.mouseLook) R3.mouseMove(e.movementX, e.movementY); });
  function lockMouse() { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* ignore */ } }
  function releaseMouse() { if (document.pointerLockElement) { lockLostByUs = true; document.exitPointerLock(); } }

  // targets
  function enemyList(s) {
    const mp = s.players[me];
    if (!mp) return [];
    return s.players.map((p, i) => i).filter((i) => i !== me && !s.players[i].dead && s.players[i].team !== mp.team);
  }
  function angleTo(s, i) {
    const a = s.players[me], b = s.players[i];
    let d = Math.atan2((b.z || 0) - (a.z || 0), b.x - a.x) - camYaw;
    return Math.atan2(Math.sin(d), Math.cos(d));
  }
  function cycleTarget() {
    const s = lastSnap?.s;
    if (!s) return;
    if (camMode === "spectate") {
      const alive = s.players.map((p, i) => i).filter((i) => !s.players[i].dead);
      if (!alive.length) return;
      focus = alive[(alive.indexOf(focus) + 1) % alive.length];
      return;
    }
    const list = enemyList(s).sort((a, b) => angleTo(s, a) - angleTo(s, b));
    if (!list.length) return;
    lockT = list[(list.indexOf(lockT) + 1) % list.length];
    Sound.play("tick");
  }
  function autoTarget(s) {
    const list = enemyList(s);
    if (list.includes(lockT)) return;
    const a = s.players[me];
    let best = -1, bd = Infinity;
    for (const i of list) { const b = s.players[i]; const d = Math.hypot(b.x - a.x, (b.z || 0) - (a.z || 0)) * (1 + Math.abs(angleTo(s, i)) * 0.5); if (d < bd) { bd = d; best = i; } }
    lockT = best;
  }
  let lastSentAt = 0, lastSentStr = "";
  function sendInput(force = false) {
    if (!net || !inMatch || me < 0) return;
    const f = (keys.fwd ? 1 : 0) - (keys.back ? 1 : 0) - stick.y, r = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + stick.x;
    let mx = Math.cos(camYaw) * f - Math.sin(camYaw) * r, mz = Math.sin(camYaw) * f + Math.cos(camYaw) * r;
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    const m = { t: "in", moveX: +mx.toFixed(3), moveZ: +mz.toFixed(3), target: lockT };
    for (const k of ["jump", "dash", "punch", "heavy", "slash", "fire", "purple", "extra", "simple", "domain", "rct"]) m[k] = keys[k];
    if (camAim) { m.aimX = +camAim[0].toFixed(3); m.aimY = +camAim[1].toFixed(3); m.aimZ = +camAim[2].toFixed(3); }
    const str = JSON.stringify(m), now = performance.now();
    if (!force && str === lastSentStr && now - lastSentAt < 250) return;
    if (!force && net.kind === "online" && now - lastSentAt < 33) return;
    lastSentStr = str; lastSentAt = now;
    net.send(m);
  }

  // ---------- touch controls ----------
  if (touch) {
    const tc = $("#touch");
    const base = $("#stick"), knob = $("#stick-knob");
    let stickId = null, sx = 0, sy = 0;
    base.addEventListener("pointerdown", (e) => { stickId = e.pointerId; base.setPointerCapture(e.pointerId); const r = base.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2; moveStick(e); });
    base.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) moveStick(e); });
    const endStick = (e) => { if (e.pointerId !== stickId) return; stickId = null; stick.x = stick.y = 0; knob.style.transform = ""; sendInput(true); };
    base.addEventListener("pointerup", endStick); base.addEventListener("pointercancel", endStick);
    function moveStick(e) {
      let dx = e.clientX - sx, dy = e.clientY - sy; const l = Math.hypot(dx, dy), max = 50;
      if (l > max) { dx *= max / l; dy *= max / l; }
      stick.x = dx / max; stick.y = dy / max;
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      sendInput();
    }
    tc.querySelectorAll("[data-key]").forEach((b) => {
      const k = b.dataset.key;
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add("down"); if (k === "target") cycleTarget(); else setKey(k, true); });
      const up = () => { b.classList.remove("down"); if (k !== "target") setKey(k, false); };
      b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up);
    });
    // drag on the free right part of the screen to turn the camera
    let lookId = null, lx = 0, ly = 0;
    canvas.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; lookId = e.pointerId; lx = e.clientX; ly = e.clientY; });
    canvas.addEventListener("pointermove", (e) => { if (e.pointerId !== lookId) return; R3.touchLook(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; });
    canvas.addEventListener("pointerup", (e) => { if (e.pointerId === lookId) lookId = null; });
  }

  // ---------- pause / results ----------
  function openPause() {
    $("#pause").classList.remove("hidden");
    $("#pause-end").classList.toggle("hidden", !isHost());
    if (net?.kind === "offline") paused = true;
    releaseMouse();
  }
  function closePause() { $("#pause").classList.add("hidden"); paused = false; }
  function togglePause() { if ($("#pause").classList.contains("hidden")) openPause(); else closePause(); }
  $("#tpause").addEventListener("click", () => openPause());
  $("#pause-resume").addEventListener("click", () => { closePause(); if (!touch && camMode) lockMouse(); });
  $("#pause-end").addEventListener("click", () => { closePause(); net?.send({ t: "toLobby" }); });
  $("#pause-quit").addEventListener("click", () => { closePause(); leaveToMenu(); });
  let matchEndShown = false;
  function showResults(stats, w) {
    if (matchEndShown) return;
    matchEndShown = true;
    releaseMouse();
    const s = lastSnap?.s;
    const winners = (stats || []).filter((p) => p.team === w);
    const myTeam = me >= 0 && s ? s.players[me].team : -2;
    $("#results-title").textContent = w === myTeam ? "ZWYCIĘSTWO!" : me >= 0 ? "PORAŻKA" : "KONIEC WALKI";
    const winLore = winners.length ? window.StickLore?.of(winners[0].classId) : null;
    $("#results-sub").innerHTML = (winners.length ? `Wygrywa: <b style="color:${TEAM_HEX[w]}">${winners.map((p) => esc(p.name)).join(" + ")}</b>` : "") +
      (winLore ? `<div style="font-style:italic;opacity:.85;margin-top:4px">${CLASS_NAME[winners[0].classId]}: „${esc(winLore.win)}”</div>` : "");
    $("#results-table").innerHTML = `<tr><th>Wojownik</th><th>Klasa</th><th>Obrażenia</th><th>KO</th><th>Black Flash</th><th>Domeny</th><th>Przebudzenia</th></tr>` +
      (stats || []).map((p) => `<tr style="--c:${TEAM_HEX[p.team]}"><td><i class="dot"></i>${p.bot ? "🤖 " : ""}${esc(p.name)}</td><td>${CLASS_NAME[p.classId]}</td><td>${p.dmg}</td><td>${p.kos ?? 0}</td><td>${p.bf}</td><td>${p.domains}</td><td>${p.awak}</td></tr>`).join("");
    $("#results-rematch").classList.toggle("hidden", !isHost());
    $("#results-lobby").classList.toggle("hidden", !isHost());
    $("#results-wait").classList.toggle("hidden", isHost());
    setTimeout(() => $("#results").classList.remove("hidden"), 1200);
    Sound.play(w === myTeam ? "jackpot" : "ko");
  }
  $("#results-rematch").addEventListener("click", () => { $("#results").classList.add("hidden"); matchEndShown = false; net?.send({ t: "rematch" }); });
  $("#results-lobby").addEventListener("click", () => net?.send({ t: "toLobby" }));
  $("#results-quit").addEventListener("click", () => leaveToMenu());

  // ---------- HUD ----------
  // ---------- the chaos god's error window ----------
  let popupOpen = false, popupKey = "", popupSeed = -1;
  const popEl = document.createElement("div");
  popEl.id = "glitch-pop"; popEl.className = "hidden";
  document.body.appendChild(popEl);
  const POP_TEXTS = ["Wyjątek nieobsłużony w module RZECZYWISTOŚĆ.DLL", "Program „Twoja Technika” nie odpowiada.", "Błąd 0xC4405: przepełnienie przeklętej energii", "Plik duszy jest uszkodzony. Naprawić?", "Za dużo chaosu. Spróbuj ponownie później."];
  function openPopup(pp) {
    const p = pp || lastSnap?.s?.players?.[me];
    if (!p || p.popupTime <= 0) return;
    if (popupOpen && popupSeed === p.popupSeed) return;
    popupOpen = true; popupKey = p.popupKey || "K"; popupSeed = p.popupSeed;
    const r = (n) => { const v = Math.sin((p.popupSeed + 1) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
    popEl.style.left = (8 + r(1) * 54) + "%"; popEl.style.top = (10 + r(2) * 48) + "%";
    popEl.innerHTML = `<div class="gp-bar"><span>⚠ Błąd krytyczny</span><button class="gp-x" title="Zamknij">✕</button></div>
      <div class="gp-body"><b>${esc(POP_TEXTS[Math.floor(r(3) * POP_TEXTS.length)])}</b><p>Techniki zawieszone. Zamknij okno: kliknij <b>✕</b> albo naciśnij <kbd>${esc(popupKey)}</kbd></p>
      <div class="gp-btns"><button class="gp-fake">OK</button><button class="gp-fake">Anuluj</button></div></div>`;
    popEl.classList.remove("hidden");
    // the error steals the mouse: free the cursor so the X can be clicked
    releaseMouse();
  }
  function closePopupUi() { popupOpen = false; popEl.classList.add("hidden"); }
  function sendClosePopup() {
    closePopupUi();
    net?.send({ t: "in", closePopup: true });
    if (!touch && camMode === "player") lockMouse();
  }
  popEl.addEventListener("click", (e) => {
    if (e.target.closest(".gp-x")) { Sound.play("ui"); sendClosePopup(); }
    else if (e.target.closest(".gp-fake")) { Sound.play("error"); popEl.style.transform = `translate(${Math.round((Math.random() - 0.5) * 60)}px, ${Math.round((Math.random() - 0.5) * 60)}px)`; }
  });
  const bwEl = document.createElement("div");
  bwEl.id = "beamwar"; bwEl.className = "hidden";
  bwEl.innerHTML = `<div class="bw-t">STARCIE LASERÓW — KLIKAJ LPM JAK NAJSZYBCIEJ!</div><div class="bw-bar"><i class="bw-c"></i><i class="bw-b"></i><b class="bw-m"></b></div>`;
  document.body.appendChild(bwEl);
  function setMatchUi(on) {
    if (!on) { closePopupUi(); bwEl.classList.add("hidden"); }
    $("#hud").classList.toggle("hidden", !on);
    $("#touch").classList.toggle("hidden", !(on && touch && me >= 0));
    if (!on) { $("#rctbox").classList.add("hidden"); $("#spec").classList.add("hidden"); releaseMouse(); }
  }
  const cdMax = {};
  const ABIL = [
    { k: "LPM", f: "punchCooldown", name: () => "Combo", key: "punch" },
    { k: "PPM", f: "heavyCooldown", name: () => "Ciężki", key: "heavy" },
    { k: "⇧", f: "dashCooldown", name: () => "Unik", key: "dash" },
    { k: "E", f: "slashCooldown", name: (p) => p.classId === "hakari" && p.jackpotTime > 0 ? "Szarża" : p.classId === "yuta" && p.copiedTechnique ? "Użyj kopii" : KIT[p.classId].E, key: "slash" },
    { k: "Q", f: "fireCooldown", name: (p) => p.classId === "hakari" && p.jackpotTime > 0 ? "Energia" : KIT[p.classId].Q, key: "fire" },
    { k: "R", f: "purpleCooldown", name: (p) => KIT[p.classId].R, key: "purple" },
    { k: "X", f: "extraCooldown", name: (p) => p.classId === "higuruma" && p.swordTime > 0 ? "Executioner's Sword" : KIT[p.classId].X, key: "extra" },
    { k: "F", f: "domainCooldown", name: () => "Domena", key: "domain" },
    { k: "G", f: "simpleCooldown", name: () => "Simple", key: "simple" },
    { k: "H", f: "rctCooldown", name: () => "Leczenie", key: "rct" },
  ];
  $("#abilities").innerHTML = ABIL.map((a, i) => `<div class="ab" id="ab${i}"><kbd>${a.k}</kbd><span class="ab-n"></span><i class="ab-cd"></i><b class="ab-t"></b></div>`).join("");
  const abEls = ABIL.map((a, i) => { const el = $("#ab" + i); return { el, n: el.querySelector(".ab-n"), cd: el.querySelector(".ab-cd"), t: el.querySelector(".ab-t") }; });
  let comboN = 0, comboT = 0;
  const setT = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  function updateHud(s, dt) {
    // scores
    const teams = [...new Set(s.players.map((p) => p.team))].sort((a, b) => a - b);
    const ffa = teams.length === s.players.length;
    $("#scores").innerHTML = teams.map((t) => {
      const names = s.players.filter((p) => p.team === t).map((p) => p.name);
      return `<div class="score" style="--c:${TEAM_HEX[t]}"><b>${s.teamScore[t]}</b><span>${esc(ffa ? names[0] : TEAM_NAME[t])}</span></div>`;
    }).join(`<i class="vs">vs</i>`);
    const left = Math.max(0, s.roundTime - s.roundClock);
    setT($("#round-info"), `RUNDA ${s.round} · do ${s.roundsToWin} wygranych · ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}`);
    // domain clash: score of every side (refinement + damage dealt during the clash)
    const dm = s.domain;
    $("#clash").classList.toggle("hidden", !(dm && dm.type === "clash" && dm.sides));
    if (dm && dm.type === "clash" && dm.sides) {
      const html = `<i>STARCIE ${Math.max(0, dm.time).toFixed(1)}s</i>` + dm.sides.map((sd) => {
        const sc = sd.players.reduce((a, x) => a + (dm.damage[x] || 0), 0);
        return `<b style="--c:${TEAM_HEX[sd.team]}">${sd.players.map((x) => esc(s.players[x]?.name || "")).join(" + ")} · ${Math.round(sc)}</b>`;
      }).join("");
      if ($("#clash").innerHTML !== html) $("#clash").innerHTML = html;
    }
    // fighter cards
    $("#cards").innerHTML = s.players.map((p, i) => `<div class="card ${p.dead ? "dead" : ""} ${i === me ? "me" : ""}" style="--c:${TEAM_HEX[p.team]}"><div class="card-n">${p.bot ? "🤖" : "🎮"} ${esc(p.name)} <small>${CLASS_NAME[p.classId]}</small></div><div class="bar"><i style="width:${Math.max(0, p.health / p.maxHealth * 100)}%"></i></div><div class="bar awak"><i style="width:${p.awakTime > 0 ? p.awakTime / T.awak.time * 100 : p.awak}%"></i></div></div>`).join("");
    const mp = s.players[me];
    const W = s.beamWar;
    bwEl.classList.toggle("hidden", !W);
    if (W) {
      const mine = W.c === me || W.b === me;
      bwEl.querySelector(".bw-t").textContent = mine ? "STARCIE LASERÓW — KLIKAJ LPM JAK NAJSZYBCIEJ!" : "STARCIE LASERÓW";
      const colOf = (i) => (s.players[i]?.classId === "chaos" ? "#ff2bd6" : "#e8c25a");
      bwEl.querySelector(".bw-c").style.background = colOf(W.c); bwEl.querySelector(".bw-bar").style.background = colOf(W.b);
      bwEl.querySelector(".bw-c").style.width = (W.pos * 100) + "%";
      bwEl.querySelector(".bw-m").style.left = (W.pos * 100) + "%";
    }
    // keep the error window in sync with the server (it also closes itself after a few seconds)
    if (mp && mp.popupTime > 0 && !mp.dead && (!popupOpen || popupSeed !== mp.popupSeed)) openPopup(mp);
    else if (popupOpen && (!mp || mp.popupTime <= 0 || mp.dead)) closePopupUi();
    $("#mybar").classList.toggle("hidden", !mp || camMode !== "player");
    $("#abilities").classList.toggle("hidden", touch || !mp || camMode !== "player");
    if (mp) {
      setT($("#my-hp-t"), `${Math.ceil(mp.health)} / ${mp.maxHealth}`);
      $("#my-hp").style.width = `${Math.max(0, mp.health / mp.maxHealth * 100)}%`;
      const aw = mp.awakTime > 0 ? mp.awakTime / T.awak.time * 100 : mp.awak;
      $("#my-awak").style.width = `${aw}%`;
      $("#my-awak-t").textContent = mp.awakTime > 0 ? `PRZEBUDZENIE ${mp.awakTime.toFixed(0)} s` : `Przemiana ${Math.floor(mp.awak)}%`;
      $("#mybar").classList.toggle("awake", mp.awakTime > 0);
      ABIL.forEach((a, i) => {
        const cd = mp[a.f] || 0, e = abEls[i];
        if (cd > (cdMax[a.f] || 0) || cd === 0) cdMax[a.f] = cd;
        const frac = cdMax[a.f] ? cd / cdMax[a.f] : 0;
        setT(e.n, a.name(mp));
        e.cd.style.height = `${frac * 100}%`;
        setT(e.t, cd > 0.95 ? String(Math.ceil(cd)) : "");
        e.el.classList.toggle("ready", cd <= 0 && !(mp.burnout && ["slash", "fire", "purple", "extra", "domain"].includes(a.key)));
        e.el.classList.toggle("blocked", mp.burnout && ["slash", "fire", "purple", "extra", "domain"].includes(a.key));
        e.el.classList.toggle("down", keys[a.key]);
      });
      // touch button cooldowns
      if (touch) document.querySelectorAll("#touch [data-key]").forEach((b) => { const a = ABIL.find((x) => x.key === b.dataset.key); if (a) b.classList.toggle("cool", (mp[a.f] || 0) > 0); });
      // RCT widget
      const r = mp.rct;
      $("#rctbox").classList.toggle("hidden", !r);
      if (r) {
        $("#rct-zone").style.left = `${r.zone * 100}%`; $("#rct-zone").style.width = `${r.w * 100}%`;
        $("#rct-perfect").style.left = `${(r.zone + r.w / 2 - r.pw / 2) * 100}%`; $("#rct-perfect").style.width = `${r.pw * 100}%`;
        const est = Math.min(1, (r.elapsed + (performance.now() - (lastSnap?.t || 0)) / 1000) / r.dur);
        $("#rct-needle").style.left = `${est * 100}%`;
      }
    } else $("#rctbox").classList.add("hidden");
    comboT -= dt;
    if (comboT <= 0) comboN = 0;
    $("#combo").classList.toggle("hidden", comboN < 2);
    if (comboN >= 2) setT($("#combo"), `${comboN} HIT`);
    // spectator bar
    const spec = camMode === "spectate";
    $("#spec").classList.toggle("hidden", !spec);
    if (spec) {
      const f = s.players[focus];
      $("#spec").innerHTML = `👁 ${f ? `Obserwujesz: <b style="color:${TEAM_HEX[f.team]}">${esc(f.name)}</b>` : "Widok areny"} · <kbd>TAB</kbd> następny · <kbd>V</kbd> arena${me >= 0 ? " · zostałeś znokautowany" : ""}`;
    }
    if (net?.kind === "online") setT($("#ping"), `${net.ping} ms`); else setT($("#ping"), "");
  }
  function killFeed(html) {
    const el = document.createElement("div"); el.className = "kf"; el.innerHTML = html;
    $("#feed").prepend(el);
    setTimeout(() => el.remove(), 5000);
    while ($("#feed").children.length > 5) $("#feed").lastChild.remove();
  }
  const pname = (s, i) => { const p = s.players[i]; return p ? `<b style="color:${TEAM_HEX[p.team]}">${esc(p.name)}</b>` : "?"; };
  function handleEvent(e, s) {
    R3.onEvent(e, s, me);
    const mine = e.player === me && me >= 0;
    switch (e.type) {
      case "round": announce(`RUNDA ${e.round}`, "big"); Sound.play("tick"); break;
      case "fight": {
        announce("WALKA!", "big fight", 900); Sound.play("fight");
        // the gods announce themselves
        s.players.forEach((p, i) => {
          if (!GOD_NAME[p.classId]) return;
          const L = window.StickLore?.of(p.classId);
          setTimeout(() => { Sound.play(p.classId === "chaos" ? "warp" : "chime"); killFeed(`${p.classId === "chaos" ? "⚠" : "☯"} ${pname(s, i)}: <i>„${esc(L?.start || "")}”</i>`); }, 500 + i * 300);
        });
        break;
      }
      case "beamWarStart": Sound.play("charge"); announce(e.player === me || e.target === me ? "STARCIE LASERÓW — KLIKAJ LPM!" : "STARCIE LASERÓW!", "big", 1600); break;
      case "beamWarEnd":
        Sound.play("boom");
        if (e.winner < 0) announce("REMIS — LASERY ZGASŁY", "", 1200);
        else { announce(e.winner === me ? "PRZEPCHNĄŁEŚ LASER!" : e.loser === me ? "PRZEGRAŁEŚ STARCIE — NIE MOŻESZ SIĘ RUSZAĆ" : `${s.players[e.winner]?.name || ""} WYGRYWA STARCIE LASERÓW`, e.loser === me ? "red" : "gold", 1500); }
        break;
      case "punch": if (mine || e.player === focus) Sound.play("punch"); break;
      case "hit":
        if (e.player === me || e.target === me || me < 0) Sound.play("hit", e.dmg >= 14);
        if (e.player === me && me >= 0) { comboN += 1; comboT = 1.3; }
        if (e.target === me) comboN = 0;
        break;
      case "heavy": case "heavyStart": if (mine) Sound.play("heavy"); break;
      case "slamLand": Sound.play("heavy"); break;
      case "blackFlash": Sound.play("bf"); if (mine) announce("BLACK FLASH!", "bf", 1200); break;
      case "slash": case "web": case "cleaveSlash": if (e.type !== "cleaveSlash" || Math.random() < 0.3) Sound.play("slash"); break;
      case "dash": case "blink": case "rushStart": if (mine || e.type === "blink") Sound.play("whoosh"); break;
      case "jump": if (mine) Sound.play("jump"); break;
      case "fireCharge": case "purpleCharge": Sound.play("charge"); break;
      case "fireLaunch": case "purpleLaunch": case "explode": Sound.play("boom"); break;
      case "blueCast": case "redCast": case "copyStart": case "rikaSummon": case "speech": case "doorOpen": Sound.play("magic"); break;
      case "domainStart": Sound.play("domain"); break;
      case "clashStart": announce(e.sides > 2 ? `WIELKIE STARCIE ${e.sides} DOMEN!` : e.n > 2 ? `STARCIE DRUŻYN (${e.n} DOMENY)!` : "STARCIE DOMEN!", "big", 1700); break;
      case "clashJoin": announce(`${s.players[e.player]?.name || ""} WCHODZI DO STARCIA!`, "big", 1400); Sound.play("domain"); break;
      case "domainFusion": announce("POŁĄCZONA DOMENA!", "big", 1700); killFeed(`⛩ ${(e.players || []).map((i) => pname(s, i)).join(" + ")} łączą domeny`); break;
      case "domainChaos": Sound.play("boom"); break;
      case "clashWin": {
        const ps = (e.players || [e.player]).map((i) => s.players[i]?.name || "");
        announce(`${ps.join(" + ")} ${ps.length > 1 ? "WYGRYWAJĄ" : "WYGRYWA"} STARCIE${e.beaten >= 2 ? " · DOMINACJA!" : ""}`, "", 1700);
        break;
      }
      case "clashTie": announce("REMIS W STARCIU — WSZYSCY WYPALENI", "", 1500); break;
      case "focus": if (mine) toast("Skupienie: następny ciężki cios (PPM) = Black Flash"); break;
      case "soulMark": if (e.target === me) toast("Mahito dotknął twojej duszy — jesteś spowolniony!", 1800); break;
      case "meteorLaunch": case "volcanoHit": case "elephantHit": case "meteorImpact": Sound.play("boom"); break;
      case "nova": case "transfigure": Sound.play("boom"); break;
      case "dogSummon": case "huskSummon": case "nueLaunch": case "emberLaunch": case "shadowDive": case "isomerLaunch": Sound.play("magic"); break;
      case "divergent": case "touch": case "blade": if (mine || e.player === focus) Sound.play("punch"); break;
      case "divergentImpact": Sound.play("hit", true); break;
      case "manjiKick": case "shadowEmerge": if (mine) Sound.play("whoosh"); break;
      case "meteorCharge": Sound.play("charge"); break;
      case "jackpot": Sound.play("jackpot"); if (mine) announce("JACKPOT!", "gold", 1500); break;
      case "awaken": Sound.play("awaken"); if (mine) announce("PRZEBUDZENIE!", "gold", 1500); else killFeed(`✦ ${pname(s, e.player)} przebudza się`); break;
      case "ko":
        Sound.play("ko");
        killFeed(e.by >= 0 && e.by !== e.player ? `${pname(s, e.by)} ✖ ${pname(s, e.player)}` : `✖ ${pname(s, e.player)}`);
        if (e.player === me) {
          camMode = "spectate";
          const mates = s.players.map((p, i) => i).filter((i) => i !== me && !s.players[i].dead && s.players[i].team === s.players[me].team);
          focus = mates.length ? mates[0] : s.players.findIndex((p, i) => i !== me && !p.dead);
          announce("ZNOKAUTOWANY", "red", 1600);
        }
        break;
      case "roundWin": {
        s.players.forEach((p, i) => { if (GOD_NAME[p.classId] && p.team === e.team && !p.dead) killFeed(`${p.classId === "chaos" ? "⚠" : "☯"} ${pname(s, i)}: <i>„${esc(window.StickLore?.of(p.classId)?.win || "")}”</i>`); });
        const ps = s.players.filter((p) => p.team === e.team);
        announce(ps.length === 1 ? `${ps[0].name} WYGRYWA RUNDĘ` : `${TEAM_NAME[e.team].toUpperCase()} WYGRYWAJĄ RUNDĘ`, "big", 2200);
        break;
      }
      case "roundDraw": announce("REMIS", "big", 2000); break;
      case "timeUp": announce("KONIEC CZASU", "big", 1500); break;
      case "rctStart": if (mine) Sound.play("tick"); break;
      case "rctHealed": if (mine) { Sound.play("heal"); if (e.perfect) announce("PERFEKCYJNE RCT!", "green", 1000); } break;
      case "rctFailed": if (mine) { Sound.play("fail"); toast("RCT nieudane — spróbuj za chwilę (wciśnij H w zielonym polu)"); } break;
      case "rctRecovered": if (mine) toast("Wypalenie wyleczone!"); break;
      case "rctFull": if (mine) toast("Masz pełne HP — RCT leczy rany i wypalenie."); break;
      case "rctUnavailable": if (mine) toast(e.cd > 0 ? `RCT gotowe za ${e.cd} s` : "Nie możesz teraz użyć RCT"); break;
      case "burnout": if (mine) toast("WYPALENIE: techniki zablokowane. Ulecz się RCT (H)!", 2800); break;
      case "glitchShot": case "freezeShot": Sound.play("glitch"); break;
      case "popup": if (e.target === me) { Sound.play("error"); openPopup(); } break;
      case "popupClosed": if (e.player === me) closePopupUi(); break;
      case "popupBlock": if (mine) { Sound.play("error"); toast("BŁĄD: zamknij okienko (✕ albo klawisz z okienka), żeby użyć technik!", 1600); } break;
      case "freeze": Sound.play("glitch"); if (e.target === me) announce("ZAWIESZENIE…", "red", 1200); break;
      case "chaosLaserStart": Sound.play("glitch"); Sound.play("magic"); break;
      case "eyeLaser": case "golemSummon": case "markSet": Sound.play("chime"); break;
      case "wallUp": Sound.play("heavy"); Sound.play("glitch"); break;
      case "markTele": Sound.play("whoosh"); Sound.play("chime"); break;
      case "arenaBreak": Sound.play("boom"); announce("ARENA SIĘ ROZPADA!", "red", 1600); break;
      case "arenaMend": case "arenaMended": if (e.type === "arenaMend") { Sound.play("heal"); announce("RÓWNOWAGA PRZYWRÓCONA", "green", 1600); } break;
      case "voidFall": if (mine) toast("Spadłeś w szczelinę! Skacz nad przerwami między kawałkami areny.", 2200); break;
      case "hazardFire": Sound.play("slash"); break;
      case "clap": if (e.swap && (mine || e.target === me)) Sound.play("whoosh"); else if (mine) Sound.play("magic"); break;
      case "reflect": case "counterHit": Sound.play("hit", true); break;
      case "suplex": case "execSword": if (!e.miss) Sound.play("heavy"); break;
      case "ratio": if (e.crit) Sound.play("bf"); else if (mine) Sound.play("slash"); break;
      case "rockThrow": case "gavelThrow": case "bloodShot": case "discLaunch": if (mine) Sound.play("whoosh"); break;
      case "collapseHit": case "supernovaHit": case "objection": Sound.play("boom"); break;
      case "overtime": case "redScale": case "judgeSummon": case "counterStance": Sound.play("magic"); if (e.type === "overtime" && mine) announce("NADGODZINY!", "gold", 1300); break;
      case "overtimeLocked": if (mine) toast(`Nadgodziny dostępne za ${e.left} s — dopiero po 20 s rundy`); break;
      case "confiscated": if (mine) toast(`KONFISKATA: techniki zablokowane jeszcze ${e.left} s`); break;
      case "verdict": {
        Sound.play("domain");
        const V = { death: "KARA ŚMIERCI — Higuruma dostaje Miecz Kata", confiscate: "KONFISKATA technik", innocent: "NIEWINNY" };
        if (e.target === me) announce(e.verdict === "innocent" ? "NIEWINNY" : "WINNY!", e.verdict === "innocent" ? "green" : "red", 1600);
        killFeed(`⚖ ${pname(s, e.target)}: ${V[e.verdict] || ""}`);
        break;
      }
      case "copyCaptured": if (e.player === me) toast(`Skopiowano: ${e.technique.toUpperCase()} — użyj pod E`); break;
      default: break;
    }
  }

  // ---------- main loop ----------
  let lastFrame = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    let state = null, prev = null, alpha = 1, elapsed = 0;
    if (inMatch && snaps.length) {
      const delay = net?.kind === "online" ? 80 : 18;
      const rt = now - delay;
      // fire events of snapshots whose time has come
      for (const sn of snaps) if (!sn.fired && sn.t <= rt + delay * 0.5) { sn.fired = true; for (const e of sn.ev) handleEvent(e, sn.s); }
      let b = snaps.findIndex((sn) => sn.t >= rt);
      if (b < 0) b = snaps.length - 1;
      const B = snaps[b], A = snaps[Math.max(0, b - 1)];
      state = B.s; prev = A.s;
      alpha = B.t > A.t ? Math.max(0, Math.min(1, (rt - A.t) / (B.t - A.t))) : 1;
      elapsed = -(1 - alpha) * (B.t - A.t) / 1000;
      lastSnap = snaps[snaps.length - 1];
      if (snaps.length > 4 && snaps[0].fired && snaps[1].t < rt) snaps.splice(0, 1);
      if (me >= 0 && camMode === "player") autoTarget(state);
      if (camMode === "spectate" && (!state.players[focus] || state.players[focus].dead) && focus !== -1) {
        const alive = state.players.findIndex((p) => !p.dead);
        focus = alive;
      }
      if (state.phase === "countdown" && me >= 0 && !state.players[me].dead && camMode === "spectate") camMode = "player";
    }
    const res = R3.render({ state, prev, alpha, elapsed, time: now, dt, me, lock: lockT, focus, camMode, mode: inMatch && state ? "match" : "menu" });
    if (res) { camYaw = res.yaw; camAim = res.aim; }
    if (inMatch && state) { updateHud(state, dt); sendInput(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- start ----------
  show("menu");
  try { if (!localStorage.getItem("sc-book-seen")) Book?.open(); } catch { /* ignore */ }
  const qRoom = new URLSearchParams(location.search).get("room");
  if (qRoom && /^https?:$/.test(location.protocol)) startOnline(qRoom.toUpperCase(), false);
  window.__sc = { get net() { return net; }, get lobby() { return lobby; }, get me() { return me; }, get keys() { return keys; }, get snap() { return lastSnap; }, startOffline, setKey, get camMode() { return camMode; } };
})();
