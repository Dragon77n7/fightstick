// Stick-Clash — 3D renderer + camera for src/sim.js (2–4 fighters).
// sim px -> world units: X = (x-640)/100, Z = z/100, Y = (590-y)/100 (sim y points down).
(function () {
  "use strict";
  const THREE = window.THREE;
  const canvas = document.querySelector("#arena");
  const app = document.querySelector("#app");
  if (!THREE || !canvas) return;

  const U = 0.01;
  const WX = (x) => (x - 640) * U;
  const WY = (y) => (590 - y) * U;
  const WZ = (z) => z * U;
  const ARENA_R = 6.0;
  const TEAM_HEX = ["#28e3d2", "#ff4d85", "#ffc23d", "#8dff5a"];
  const TEAM_COL = TEAM_HEX.map((h) => new THREE.Color(h));
  const DOMAIN_NAMES = { duelist: "MALEVOLENT SHRINE", gojo: "UNLIMITED VOID", yuta: "AUTHENTIC MUTUAL LOVE", hakari: "IDLE DEATH GAMBLE",
    itadori: "DOMENA ITADORIEGO", megumi: "CHIMERA SHADOW GARDEN", jogo: "COFFIN OF THE IRON MOUNTAIN", mahito: "SELF-EMBODIMENT OF PERFECTION",
    todo: "BOOGIE WOOGIE: WIELKI KONCERT", nanami: "NADGODZINY: ZAWALENIE", choso: "KRWAWA RZEKA", higuruma: "DEADLY SENTENCING", chaos: "ROZPAD ŚWIATA", balance: "PRZYWRÓCENIE RÓWNOWAGI" };
  // owners of the active domain (several when teammates fused their domains)
  const domOwners = (d) => (d && d.type === "active" ? (d.owners || [d.owner]) : []);
  const voidOn = (state, p) => p.simpleTime <= 0 && domOwners(state?.domain).some((o) => state.players[o] && state.players[o].team !== p.team && state.players[o].classId === "gojo");
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const touchMode = matchMedia("(any-pointer: coarse)").matches;
  const teamOf = (state, i) => state?.players?.[i]?.team ?? i;
  const colOf = (state, i) => TEAM_COL[teamOf(state, i) % 4] || TEAM_COL[0];
  const hexOf = (state, i) => TEAM_HEX[teamOf(state, i) % 4] || TEAM_HEX[0];

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (error) {
    const box = document.createElement("div");
    box.style.cssText = "position:absolute;inset:0;display:grid;place-items:center;color:#fff;font:700 16px system-ui;z-index:50;text-align:center;padding:20px;background:#070a12";
    box.textContent = "Ta przeglądarka nie obsługuje WebGL (3D). Włącz akcelerację sprzętową albo użyj Chrome / Edge / Firefox.";
    app.appendChild(box);
    return;
  }
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x070a12, 1);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b1222, 20, 60);
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.05, 160);
  camera.position.set(0, 4, 11);

  // ---------- shared resources ----------
  function canvasTexture(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const glowTex = canvasTexture(64, 64, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  const blobTex = canvasTexture(64, 64, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, "rgba(0,0,0,.75)"); r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
  const sphGeo = new THREE.SphereGeometry(1, 18, 12);
  const lowSph = new THREE.SphereGeometry(1, 10, 8);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const coneGeo = new THREE.ConeGeometry(1, 1, 8);
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const ringGeo = new THREE.RingGeometry(0.86, 1, 48);
  const UP = new THREE.Vector3(0, 1, 0), XAX = new THREE.Vector3(1, 0, 0), ZAX = new THREE.Vector3(0, 0, 1);
  const tv = new THREE.Vector3(), tq = new THREE.Quaternion();
  function seg(mesh, a, b, sx, sz = sx) {
    tv.subVectors(b, a);
    const len = tv.length() || 1e-4;
    mesh.position.addVectors(a, b).multiplyScalar(0.5);
    mesh.scale.set(sx, len, sz);
    mesh.quaternion.setFromUnitVectors(UP, tv.multiplyScalar(1 / len));
  }
  const additive = (color, opacity = 1, extra = {}) => new THREE.MeshBasicMaterial(Object.assign({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }, extra));
  const glowSprite = (color, opacity = 0.5) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));

  // ---------- environment: round arena in a night city ----------
  scene.background = canvasTexture(4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#04060d"); gr.addColorStop(0.45, "#0d1830"); gr.addColorStop(0.7, "#17284a"); gr.addColorStop(1, "#0a0f1c");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  scene.add(new THREE.HemisphereLight(0x9db8ff, 0x1a1020, 1.1));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(-4, 10, 6);
  scene.add(keyLight);
  const rimA = new THREE.PointLight(0x28e3d2, 7, 16, 1.5); rimA.position.set(-6, 3.5, -3); scene.add(rimA);
  const rimB = new THREE.PointLight(0xff4d85, 7, 16, 1.5); rimB.position.set(6, 3.5, 3); scene.add(rimB);
  const fxLights = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xffffff, 0, 7, 1.6); scene.add(l); return l; });

  const world = new THREE.Group();
  scene.add(world);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 48), new THREE.MeshLambertMaterial({ color: 0x111b2e }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.34; world.add(ground);
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 0.25, ARENA_R + 0.45, 0.34, 64), new THREE.MeshLambertMaterial({ color: 0x1b2a42 }));
  platform.position.y = -0.17; world.add(platform);
  const floorTex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#1c2c46"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(142,172,196,.14)"; g.lineWidth = 2;
    for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(w, x); g.stroke(); }
    g.strokeStyle = "rgba(40,227,210,.45)"; g.lineWidth = 3;
    for (const r of [60, 150]) { g.beginPath(); g.arc(w / 2, h / 2, r, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = "rgba(255,77,133,.35)";
    g.beginPath(); g.moveTo(w / 2, 20); g.lineTo(w / 2, h - 20); g.moveTo(20, h / 2); g.lineTo(w - 20, h / 2); g.stroke();
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 0.25, 64), new THREE.MeshLambertMaterial({ map: floorTex }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002; world.add(floor);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(ARENA_R + 0.25, 0.04, 6, 96), new THREE.MeshBasicMaterial({ color: 0x28e3d2 }));
  edge.rotation.x = Math.PI / 2; edge.position.y = 0.01; world.add(edge);
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * Math.PI * 2, c = k % 2 ? 0xff4d85 : 0x28e3d2;
    const pillar = new THREE.Mesh(boxGeo, new THREE.MeshLambertMaterial({ color: 0x0c1424, emissive: k % 2 ? 0x3c0b1f : 0x0b3c3a }));
    pillar.scale.set(0.22, 3.6, 0.22); pillar.position.set(Math.cos(a) * (ARENA_R + 1.3), 1.6, Math.sin(a) * (ARENA_R + 1.3)); world.add(pillar);
    const cap = new THREE.Mesh(lowSph, new THREE.MeshBasicMaterial({ color: c }));
    cap.scale.setScalar(0.16); cap.position.set(pillar.position.x, 3.45, pillar.position.z); world.add(cap);
    const glow = glowSprite(c, 0.5); glow.scale.set(1.6, 1.6, 1); glow.position.copy(cap.position); world.add(glow);
  }
  const windowsTex = canvasTexture(64, 128, (g, w, h) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    for (let y = 6; y < h - 6; y += 10) for (let x = 5; x < w - 5; x += 10) {
      if (Math.random() < 0.32) { g.fillStyle = Math.random() < 0.7 ? "#3fe9d9" : "#ffd28a"; g.globalAlpha = rnd(0.25, 0.8); g.fillRect(x, y, 4, 5); }
    }
  });
  const CITY = 110;
  const city = new THREE.InstancedMesh(boxGeo, new THREE.MeshLambertMaterial({ color: 0x0b1322, emissive: 0xffffff, emissiveMap: windowsTex, emissiveIntensity: 0.65 }), CITY);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < CITY; i += 1) {
      const a = Math.random() * Math.PI * 2, r = rnd(20, 50);
      const h = rnd(3, 9) + (r - 20) * 0.35;
      q.setFromAxisAngle(UP, -a);
      s.set(rnd(1.8, 3.5), h, rnd(1.8, 3.2)); p.set(Math.cos(a) * r, h / 2 - 0.34, Math.sin(a) * r);
      m.compose(p, q, s); city.setMatrixAt(i, m);
    }
  }
  world.add(city);
  const starPts = [];
  for (let k = 0; k < 700; k += 1) { const a = Math.random() * Math.PI * 2, e = rnd(0.25, 1.4), r = 70; starPts.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
  world.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(starPts, 3)),
    new THREE.PointsMaterial({ color: 0xbcd4ff, size: 0.5, map: glowTex, transparent: true, depthWrite: false, opacity: 0.8, fog: false })));
  const moon = glowSprite(0x9fc4ff, 0.55); moon.scale.set(14, 14, 1); moon.position.set(20, 28, -55); world.add(moon);
  const moonCore = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ color: 0xdfe9ff, fog: false }));
  moonCore.position.set(20, 28, -56); moonCore.lookAt(0, 0, 0); world.add(moonCore);

  // ---------- effects pools ----------
  const MAXP = 1600;
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3).setUsage(THREE.DynamicDrawUsage));
  const pPoints = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.16, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  pPoints.frustumCulled = false;
  scene.add(pPoints);
  const parts = [];
  const tmpCol = new THREE.Color();
  function spawnP(x, y, z, vx, vy, vz, life, color, grav = 0, drag = 0.9) {
    if (parts.length >= MAXP) parts.shift();
    tmpCol.set(color);
    parts.push({ x, y, z, vx, vy, vz, life, age: 0, r: tmpCol.r, g: tmpCol.g, b: tmpCol.b, grav, drag });
  }
  function burst(x, y, z, n, color, speed = 3, life = 0.45, grav = -4) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2, b = Math.acos(rnd(-1, 1)), s = speed * rnd(0.35, 1);
      spawnP(x, y, z, Math.cos(a) * Math.sin(b) * s, Math.cos(b) * s, Math.sin(a) * Math.sin(b) * s, life * rnd(0.6, 1.2), color, grav);
    }
  }
  function updateParticles(dt) {
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const p = parts[i];
      p.age += dt;
      if (p.age >= p.life) { parts.splice(i, 1); continue; }
      const k = Math.pow(p.drag, dt * 10);
      p.vx *= k; p.vy = p.vy * k + p.grav * dt; p.vz *= k;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
    let n = 0;
    for (const p of parts) {
      const f = 1 - p.age / p.life;
      pPos[n * 3] = p.x; pPos[n * 3 + 1] = p.y; pPos[n * 3 + 2] = p.z;
      pCol[n * 3] = p.r * f; pCol[n * 3 + 1] = p.g * f; pCol[n * 3 + 2] = p.b * f;
      n += 1;
    }
    pGeo.setDrawRange(0, n);
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;
  }
  function pool(count, make) {
    const items = Array.from({ length: count }, () => { const m = make(); m.visible = false; scene.add(m); return { m, age: 0, dur: 1, on: false }; });
    return { items, get() { const it = items.find((x) => !x.on) || items.reduce((a, b) => (a.age / a.dur > b.age / b.dur ? a : b)); it.on = true; it.age = 0; it.m.visible = true; return it; } };
  }
  const rings = pool(32, () => new THREE.Mesh(ringGeo, additive(0xffffff, 1)));
  function spawnRing(x, y, z, color, size = 1, dur = 0.4, groundRing = false) {
    const it = rings.get();
    it.dur = dur; it.size = size; it.ground = groundRing;
    it.m.position.set(x, groundRing ? 0.03 : y, z);
    it.m.material.color.set(color);
  }
  const trails = pool(16, () => new THREE.Mesh(cylGeo, additive(0xffffff, 0.6)));
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  function spawnTrail(x, y, z, dx, dy, dz, color, len = 2.2, width = 0.25, dur = 0.24) {
    const it = trails.get();
    it.dur = dur; it.width = width;
    const l = Math.hypot(dx, dy, dz) || 1;
    tA.set(x, y, z); tB.set(x - dx / l * len, y - dy / l * len, z - dz / l * len);
    seg(it.m, tA, tB, width * 0.5);
    it.m.material.color.set(color);
  }
  function spawnLine(a, b, color, width = 0.06, dur = 0.3) {
    const it = trails.get();
    it.dur = dur; it.width = width;
    seg(it.m, a, b, width * 0.5);
    it.m.material.color.set(color);
  }
  const cuts = pool(30, () => new THREE.Mesh(planeGeo, additive(0xffffff, 1)));
  function spawnCut(x, y, z, color = 0xffffff, len = 0.55, dur = 0.25) {
    const it = cuts.get();
    it.dur = dur; it.len = len; it.roll = Math.random() * Math.PI;
    it.m.position.set(x, y, z);
    it.m.material.color.set(color);
  }
  // telegraphed ground area (volcano, Max Elephant, meteor): stays for its delay and pulses
  const warns = pool(10, () => { const m = new THREE.Mesh(ringGeo, additive(0xffffff, 0.8)); m.rotation.x = -Math.PI / 2; return m; });
  function spawnWarn(x, z, r, color, dur) {
    const it = warns.get();
    it.dur = dur; it.r = r;
    it.m.position.set(x, 0.04, z); it.m.scale.setScalar(r);
    it.m.material.color.set(color);
  }
  const pillars = pool(4, () => new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), additive(0xffffff, 0.5)));
  function spawnPillar(x, z, color, dur = 0.9) {
    const it = pillars.get();
    it.dur = dur; it.m.position.set(x, 3, z);
    it.m.material.color.set(color);
  }
  function updatePools(dt) {
    for (const it of warns.items) if (it.on) {
      it.age += dt;
      const t = it.age / it.dur;
      if (t >= 1) { it.on = false; it.m.visible = false; continue; }
      it.m.scale.setScalar(it.r * (0.35 + 0.65 * t));
      it.m.material.opacity = 0.4 + 0.5 * Math.abs(Math.sin(it.age * 18));
    }
    for (const it of rings.items) if (it.on) {
      it.age += dt;
      const t = it.age / it.dur;
      if (t >= 1) { it.on = false; it.m.visible = false; continue; }
      const s = (0.1 + t * (it.ground ? 1.8 : 1.1)) * it.size;
      it.m.scale.set(s, s, s);
      if (it.ground) it.m.rotation.set(-Math.PI / 2, 0, 0); else it.m.quaternion.copy(camera.quaternion);
      it.m.material.opacity = (1 - t) * 0.85;
    }
    for (const it of trails.items) if (it.on) {
      it.age += dt;
      const t = it.age / it.dur;
      if (t >= 1) { it.on = false; it.m.visible = false; continue; }
      it.m.scale.x = it.m.scale.z = it.width * 0.5 * (1 - t);
      it.m.material.opacity = (1 - t) * 0.6;
    }
    for (const it of cuts.items) if (it.on) {
      it.age += dt;
      const t = it.age / it.dur;
      if (t >= 1) { it.on = false; it.m.visible = false; continue; }
      it.m.quaternion.copy(camera.quaternion).multiply(tq.setFromAxisAngle(ZAX, it.roll));
      it.m.scale.set(it.len * Math.min(1, t * 5), 0.035, 1);
      it.m.material.opacity = 1 - t;
    }
    for (const it of pillars.items) if (it.on) {
      it.age += dt;
      const t = it.age / it.dur;
      if (t >= 1) { it.on = false; it.m.visible = false; continue; }
      const w = 0.3 + t * 0.9;
      it.m.scale.set(w, 6, w);
      it.m.material.opacity = (1 - t) * 0.55;
    }
  }

  // ---------- DOM overlays ----------
  const css = document.createElement("style");
  css.textContent = `
  #fx3d-labels { position:absolute; inset:0; pointer-events:none; z-index:1; overflow:hidden; }
  .l3d { position:absolute; transform:translate(-50%,-100%); text-align:center; white-space:nowrap; font:800 10px system-ui; color:#fffc; text-shadow:0 1px 4px #000; letter-spacing:.06em; }
  .l3d .s { display:block; font:900 11px system-ui; margin-bottom:3px; }
  .l3d .n { display:block; }
  .l3d .b { display:block; width:80px; height:5px; margin:3px auto 0; background:#24120d; }
  .l3d .b i { display:block; height:100%; width:0; }
  .l3d .hp { display:block; width:66px; height:5px; margin:3px auto 0; background:#000a; border-radius:3px; overflow:hidden; }
  .l3d .hp i { display:block; height:100%; }
  .rika3d { position:absolute; transform:translate(-50%,-100%); width:64px; height:5px; background:#1a1424; pointer-events:none; }
  .rika3d i { display:block; height:100%; }
  .ban3d { position:absolute; top:0; width:min(460px,42vw); padding:12px 18px 12px 64px; background:#10121e; border:3px solid #f5f5f7; transform:rotate(-9deg); font:900 clamp(15px,2.2vw,27px) system-ui; color:#f6f7fb; text-align:left; pointer-events:none; z-index:2; }
  .ban3d small { display:block; font:800 clamp(9px,1.1vw,13px) system-ui; letter-spacing:.12em; margin-top:4px; }
  .ban3d em { display:block; font:900 clamp(10px,1.3vw,15px) system-ui; font-style:italic; letter-spacing:.08em; margin-top:2px; color:#ffd7d2; }
  .ban3d::before { content:""; position:absolute; left:16px; top:50%; width:30px; height:30px; border-radius:50%; background:var(--c); transform:translateY(-70%); box-shadow:0 0 18px var(--c); }
  .dmg3d { position:absolute; transform:translate(-50%,-50%); font:900 16px system-ui; color:#fff; text-shadow:0 2px 0 #000, 0 0 8px #000; pointer-events:none; white-space:nowrap; }
  .dmg3d.big { font-size:24px; color:#ffe36b; }
  .dmg3d.bf { font-size:30px; color:#ff2a3d; text-shadow:0 0 2px #000, 0 0 14px #000, 0 0 22px #ff0022; letter-spacing:.04em; }
  .dmg3d.me { color:#ff6b7d; }
  .dmg3d.heal { color:#6dff9c; }
  .dmg3d.word { font-size:20px; color:#e8d6ff; font-style:italic; }
  .dmg3d.quote { font:italic 800 15px system-ui; color:#fff; background:rgba(8,10,20,.72); border:1px solid rgba(255,255,255,.25); border-radius:10px; padding:4px 10px; text-shadow:none; }
  #fx3d-glitch { position:absolute; inset:0; pointer-events:none; z-index:1; opacity:0; mix-blend-mode:screen; }
  #fx3d-flash { position:absolute; inset:0; background:#fff; opacity:0; pointer-events:none; z-index:1; }
  #fx3d-vignette { position:absolute; inset:0; pointer-events:none; z-index:1; opacity:0; background:radial-gradient(ellipse at center, transparent 35%, #000c 100%); transition:opacity .25s; }
  #fx3d-hurt { position:absolute; inset:0; pointer-events:none; z-index:1; opacity:0; background:radial-gradient(ellipse at center, transparent 50%, #ff1d3dcc 120%); }
  #fx3d-quality { position:absolute; right:12px; bottom:6px; z-index:3; font:600 9px monospace; color:#5d6880; pointer-events:none; }
  #fx3d-cross { position:absolute; left:50%; top:50%; width:22px; height:22px; margin:-11px 0 0 -11px; border:2px solid #fffb; border-radius:50%; pointer-events:none; z-index:2; display:none; box-shadow:0 0 6px #000; }
  #fx3d-cross::after { content:""; position:absolute; left:50%; top:50%; width:4px; height:4px; margin:-2px 0 0 -2px; background:#fff; border-radius:50%; }
  #fx3d-cross.on-target { border-color:#ff4d85; }
  #fx3d-lock { position:absolute; pointer-events:none; z-index:2; width:34px; height:34px; margin:-17px 0 0 -17px; border:2px solid #ff4d85; transform:rotate(45deg); display:none; box-shadow:0 0 10px #ff4d8588; }
  @media (any-pointer: coarse) { #fx3d-quality { display:none !important; } }
  `;
  document.head.appendChild(css);
  const mkDiv = (id) => { const el = document.createElement("div"); el.id = id; return el; };
  const labelsEl = mkDiv("fx3d-labels"), flashEl = mkDiv("fx3d-flash"), vignetteEl = mkDiv("fx3d-vignette"), hurtEl = mkDiv("fx3d-hurt");
  const qualityEl = mkDiv("fx3d-quality"), crossEl = mkDiv("fx3d-cross"), lockEl = mkDiv("fx3d-lock");
  const glitchEl = mkDiv("fx3d-glitch");
  canvas.after(labelsEl, vignetteEl, hurtEl, glitchEl, flashEl, qualityEl, crossEl, lockEl);
  // the chaos domain bugs the screen itself: torn stripes, colour shifts, a jumping picture
  let glitchOn = false;
  function screenGlitch(level) {
    if (level <= 0) { if (glitchOn) { glitchOn = false; glitchEl.style.opacity = "0"; canvas.style.transform = ""; canvas.style.filter = ""; } return; }
    glitchOn = true;
    if (Math.random() < 0.35 * level) {
      const bands = [];
      for (let k = 0, n = 2 + Math.floor(Math.random() * 5); k < n; k += 1) {
        const a = Math.random() * 96, b = a + 0.5 + Math.random() * 4, c = Math.random() < 0.5 ? "rgba(255,43,214,.45)" : "rgba(111,252,255,.4)";
        bands.push(`transparent ${a}%, ${c} ${a}%, ${c} ${b}%, transparent ${b}%`);
      }
      glitchEl.style.background = `linear-gradient(180deg, ${bands.join(", ")})`;
      glitchEl.style.opacity = "1";
    } else glitchEl.style.opacity = String(Math.max(0, Number(glitchEl.style.opacity || 0) - 0.25));
    if (Math.random() < 0.12 * level) { canvas.style.transform = `translate(${rnd(-14, 14) * level}px, ${rnd(-4, 4)}px) skewX(${rnd(-2.5, 2.5) * level}deg)`; canvas.style.filter = `hue-rotate(${Math.round(rnd(-120, 120))}deg) contrast(1.35) saturate(1.6)`; }
    else if (Math.random() < 0.5) { canvas.style.transform = ""; canvas.style.filter = ""; }
  }
  function makeLabel() {
    const el = document.createElement("div"); el.className = "l3d";
    el.innerHTML = `<span class="s"></span><span class="n"></span><span class="hp"><i></i></span><span class="b"><i></i></span>`;
    labelsEl.appendChild(el);
    return { el, s: el.querySelector(".s"), n: el.querySelector(".n"), hp: el.querySelector(".hp i"), hpBox: el.querySelector(".hp"), b: el.querySelector(".b"), bi: el.querySelector(".b i") };
  }
  const banners = [0, 1, 2, 3].map(() => {
    const el = document.createElement("div"); el.className = "ban3d"; el.style.display = "none";
    el.innerHTML = `領域展開 · DOMAIN EXPANSION<em></em><small></small>`;
    labelsEl.appendChild(el);
    return el;
  });
  const proj = new THREE.Vector3();
  let viewRect = { width: 1280, height: 720 };
  function toScreen(x, y, z) {
    proj.set(x, y, z).project(camera);
    return { x: (proj.x + 1) / 2 * viewRect.width, y: (1 - proj.y) / 2 * viewRect.height, ok: proj.z < 1 && proj.z > -1 };
  }
  const setTxt = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  // floating damage numbers / words
  const floaters = [];
  function floatText(text, x, y, z, cls = "", life = 0.9) {
    if (floaters.length > 40) { floaters[0].el.remove(); floaters.shift(); }
    const el = document.createElement("div"); el.className = "dmg3d " + cls; el.textContent = text;
    labelsEl.appendChild(el);
    floaters.push({ el, x: x + rnd(-0.15, 0.15), y, z: z + rnd(-0.15, 0.15), age: 0, life });
  }
  function updateFloaters(dt) {
    for (let i = floaters.length - 1; i >= 0; i -= 1) {
      const f = floaters[i];
      f.age += dt; f.y += dt * 0.9;
      if (f.age >= f.life) { f.el.remove(); floaters.splice(i, 1); continue; }
      const s = toScreen(f.x, f.y, f.z);
      f.el.style.display = s.ok ? "" : "none";
      const pop = f.age < 0.1 ? 1.4 - f.age * 4 : 1;
      f.el.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-50%) scale(${pop})`;
      f.el.style.left = "0"; f.el.style.top = "0";
      f.el.style.opacity = String(Math.min(1, (f.life - f.age) * 4));
    }
  }

  // ---------- fighters ----------
  const CLASS_LOOK = {
    duelist: { hair: 0xf0a6b4, shirt: 0xf2ece0, eye: 0xff2b3d },
    gojo: { hair: 0xf5f8ff, shirt: 0x101421, eye: 0x7fd7ff },
    yuta: { hair: 0x171922, shirt: 0xe6e9f1, eye: 0x0a0f18 },
    hakari: { hair: 0xa8d8b4, shirt: 0x63385f, eye: 0x0a0f18 },
    itadori: { hair: 0xe39a9a, shirt: 0x1b2440, eye: 0x3a1a10 },
    megumi: { hair: 0x0d0f16, shirt: 0x141a2c, eye: 0x1c3a4a },
    jogo: { hair: 0x4a3c36, shirt: 0xe9dcc0, eye: 0xfff2d0 },
    mahito: { hair: 0x6f8fb5, shirt: 0x39404f, eye: 0x7fd0c8 },
    todo: { hair: 0x2a2018, shirt: 0xf2efe6, eye: 0x1a1208 },
    nanami: { hair: 0xe9cf7a, shirt: 0xd9cfae, eye: 0x203040 },
    choso: { hair: 0x161018, shirt: 0x5a3a2a, eye: 0x401018 },
    higuruma: { hair: 0x1c1a20, shirt: 0x26232e, eye: 0x241e14 },
    chaos: { hair: 0x1a0624, shirt: 0x14081e, eye: 0xff2bd6 },
    balance: { hair: 0xf5f0e0, shirt: 0xf2ead0, eye: 0x7fffe0 },
  };
  // per-class colours of the awakening ("przemiana") form
  const AWAKE = {
    duelist: { aura: 0xff2b3d, glow: 0xff5a6a },
    gojo: { aura: 0x7fd7ff, glow: 0xb7f0ff },
    yuta: { aura: 0xc89cff, glow: 0xe3c8ff },
    hakari: { aura: 0x70ff99, glow: 0xffe36b },
    itadori: { aura: 0xff5030, glow: 0xff8060 },
    megumi: { aura: 0x3a4cff, glow: 0x9fb0ff },
    jogo: { aura: 0xff7a1a, glow: 0xffc060 },
    mahito: { aura: 0x8fe6ff, glow: 0xd0f4ff },
    todo: { aura: 0xffb84a, glow: 0xffe0a0 },
    nanami: { aura: 0xffd75a, glow: 0xfff0b0 },
    choso: { aura: 0xd0102a, glow: 0xff5a6a },
    higuruma: { aura: 0xe8c25a, glow: 0xfff1c0 },
    chaos: { aura: 0xff2bd6, glow: 0x6ffcff },
    balance: { aura: 0xe8c25a, glow: 0x7fffe0 },
  };
  // outfits by role (lore.js): uniforms for Jujutsu High students/teachers, kimono for the King of Curses and curses,
  // suits for the salarymen, a tank top for brawlers, robes for the Death Paintings, a cape and crown for the god.
  // skirt = [colour, length, width] (kimono / long coat), sleeve = upper-arm colour (null = bare arms)
  const OUTFIT = {
    duelist: { sleeve: 0xf2ece0, collar: 0x14080a, belt: 0x14080a, skirt: [0xf2ece0, 0.4, 0.21] },
    gojo: { sleeve: 0x101421, collar: 0x101421, button: 0xd8dce8, belt: 0x101421, skirt: [0x101421, 0.26, 0.19] },
    yuta: { sleeve: 0xe6e9f1, collar: 0xe6e9f1, button: 0x2a2433, belt: 0xd0d4de, skirt: [0xe6e9f1, 0.28, 0.19] },
    hakari: { sleeve: 0x1a1a24, collar: 0x1a1a24, belt: 0x1a1a24, skirt: [0x1a1a24, 0.24, 0.19] },
    itadori: { sleeve: 0x1b2440, collar: 0x1b2440, button: 0xe8c25a, belt: 0x10141f, hood: 0xc8303a },
    megumi: { sleeve: 0x141a2c, collar: 0x141a2c, button: 0xe8c25a, belt: 0x0c0f18, skirt: [0x141a2c, 0.16, 0.19] },
    jogo: { sleeve: 0xe9dcc0, collar: 0x8a2a1a, belt: 0x3a2a20, skirt: [0xe9dcc0, 0.44, 0.22] },
    mahito: { sleeve: 0x39404f, belt: 0x23262f, skirt: [0x2c323e, 0.18, 0.19] },
    todo: { sleeve: null, belt: 0x1a1208, topknot: true },
    nanami: { sleeve: 0xd9cfae, collar: 0xf4f4f0, tie: 0x8a6a2a, goggles: true, belt: 0x5a4a2a },
    choso: { sleeve: 0x2a1c18, collar: 0xe8e0d0, belt: 0x2a1c18, skirt: [0x3a2418, 0.26, 0.2], buns: true },
    higuruma: { sleeve: 0x26232e, collar: 0xf4f4f0, tie: 0x7a1a1a, badge: true, belt: 0x111016 },
    chaos: { sleeve: 0x14081e, collar: 0x14081e, button: 0xff2bd6, belt: 0x6ffcff, cape: 0x7a0a8a, crown: true },
    balance: { sleeve: 0xf2ead0, collar: 0xe8c25a, button: 0xe8c25a, belt: 0xe8c25a, cape: 0xe8c25a, crown: true, skirt: [0xf2ead0, 0.34, 0.2] },
  };
  class Fighter {
    constructor(index) {
      this.index = index;
      const c = TEAM_COL[index % 4];
      const g = this.group = new THREE.Group();
      scene.add(g);
      this.limbMat = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.45 });
      this.armMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xbfd9ff, emissiveIntensity: 0.35 });
      this.fistMat = new THREE.MeshBasicMaterial({ color: c });
      this.hairMat = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.3 });
      this.shirtMat = new THREE.MeshLambertMaterial({ color: 0x101421 });
      this.eyeMat = new THREE.MeshBasicMaterial({ color: 0x07111c });
      this.markMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0f });
      const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); g.add(m); return m; };
      this.legs = [0, 1].map(() => ({ thigh: mk(cylGeo, this.limbMat), shin: mk(cylGeo, this.limbMat), knee: mk(lowSph, this.limbMat), foot: mk(boxGeo, new THREE.MeshLambertMaterial({ color: 0x0a111c })) }));
      this.torso = mk(boxGeo, this.shirtMat);
      this.spine = mk(cylGeo, this.limbMat);
      this.belt = mk(boxGeo, new THREE.MeshBasicMaterial({ color: 0xf4d29c }));
      this.head = mk(sphGeo, this.limbMat);
      this.eye = mk(sphGeo, this.eyeMat);
      this.eyeShine = mk(lowSph, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      this.eye2 = mk(sphGeo, this.eyeMat); // Sukuna's second pair of eyes
      this.marks = [0, 1, 2].map(() => mk(boxGeo, this.markMat)); // face/body markings
      this.eyeGlow = glowSprite(0xffffff, 0.8); g.add(this.eyeGlow);
      this.blindfold = mk(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true), new THREE.MeshLambertMaterial({ color: 0x10121e, side: THREE.DoubleSide }));
      this.hair = new THREE.Group(); g.add(this.hair);
      for (const [ax, ay, az, rz, rx, s] of [[-0.11, 0.08, 0, 0.9, 0, 1], [-0.05, 0.14, 0.05, 0.45, 0.3, 1.15], [0.03, 0.16, -0.04, 0.05, -0.2, 1.2], [0.1, 0.12, 0, -0.45, 0, 1], [-0.14, 0, 0.07, 1.35, 0.4, 0.9], [-0.1, 0.06, -0.09, 1.0, -0.6, 1.0], [0.0, 0.12, 0.1, 0.3, 0.6, 1.0]]) {
        const cone = new THREE.Mesh(coneGeo, this.hairMat);
        cone.scale.set(0.065 * s, 0.2 * s, 0.065 * s);
        cone.position.set(ax, ay, az);
        cone.rotation.set(rx, 0, rz);
        this.hair.add(cone);
      }
      this.armU = mk(cylGeo, this.armMat); this.armL = mk(cylGeo, this.armMat); this.elbow = mk(lowSph, this.armMat);
      this.fist = mk(sphGeo, this.fistMat);
      this.backU = mk(cylGeo, this.limbMat); this.backL = mk(cylGeo, this.limbMat); this.backElbow = mk(lowSph, this.limbMat); this.backHand = mk(lowSph, this.limbMat);
      // extra arms: Sukuna's true form (4 arms) / Rika's arms behind Yuta
      this.xArms = [0, 1].map(() => ({ u: mk(cylGeo, this.limbMat), l: mk(cylGeo, this.limbMat), h: mk(lowSph, this.limbMat) }));
      this.rikaArmMat = new THREE.MeshLambertMaterial({ color: 0xe8e2ea, emissive: 0x3a2850 });
      this.rArms = [0, 1].map(() => ({ u: mk(cylGeo, this.rikaArmMat), l: mk(cylGeo, this.rikaArmMat), h: mk(coneGeo, this.rikaArmMat) }));
      this.katanaMat = new THREE.MeshBasicMaterial({ color: 0xe9efff });
      this.katana = mk(boxGeo, this.katanaMat);
      this.tsuba = mk(boxGeo, new THREE.MeshBasicMaterial({ color: 0x2a2433 }));
      this.ringGlow = glowSprite(0xc89cff, 0.9); g.add(this.ringGlow);
      this.glow = glowSprite(c, 0.28); g.add(this.glow);
      this.aura = glowSprite(0xffffff, 0.0); g.add(this.aura);
      this.fistGlow = glowSprite(c, 0.6); g.add(this.fistGlow);
      this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 32), additive(0xffe36b, 0.9)); g.add(this.halo);
      // role outfit pieces
      this.sleeveMat = new THREE.MeshLambertMaterial({ color: 0x101421 });
      this.clothMat = new THREE.MeshLambertMaterial({ color: 0x101421, side: THREE.DoubleSide });
      this.collarMat = new THREE.MeshLambertMaterial({ color: 0x101421 });
      this.trimMat = new THREE.MeshLambertMaterial({ color: 0xe8c25a, emissive: 0x302008 });
      this.tieMat = new THREE.MeshLambertMaterial({ color: 0x8a6a2a });
      this.hoodMat = new THREE.MeshLambertMaterial({ color: 0xc8303a });
      this.capeMat = new THREE.MeshLambertMaterial({ color: 0xb0102a, emissive: 0x300008, side: THREE.DoubleSide });
      this.collar = mk(cylGeo, this.collarMat);
      this.button = mk(lowSph, this.trimMat);
      this.tie = mk(boxGeo, this.tieMat);
      this.hood = mk(sphGeo, this.hoodMat);
      this.goggles = mk(boxGeo, new THREE.MeshLambertMaterial({ color: 0xd8dde6, emissive: 0x303540 }));
      this.badge = mk(lowSph, new THREE.MeshLambertMaterial({ color: 0xffd75a, emissive: 0x504010 }));
      this.skirt = mk(new THREE.CylinderGeometry(0.62, 1, 1, 14, 1, true), this.clothMat);
      this.cape = mk(boxGeo, this.capeMat);
      this.crown = new THREE.Group(); g.add(this.crown);
      for (let k = 0; k < 7; k += 1) {
        const a = (k / 7) * Math.PI * 2, c = new THREE.Mesh(coneGeo, new THREE.MeshLambertMaterial({ color: 0xffd75a, emissive: 0x604000 }));
        c.position.set(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12); c.scale.set(0.022, k % 2 ? 0.07 : 0.11, 0.022); this.crown.add(c);
      }
      this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.014, 6, 32), additive(0xffe9a0, 0.95)); g.add(this.halo);
      this.yy = [0xffffff, 0x101018].map((c) => { const o = new THREE.Mesh(sphGeo, new THREE.MeshBasicMaterial({ color: c })); o.scale.setScalar(0.06); g.add(o); const gl = glowSprite(c === 0xffffff ? 0xffe9a0 : 0x7fffe0, 0.5); gl.scale.set(0.5, 0.5, 1); o.add(gl); return o; });
      this.buns = [0, 1].map(() => mk(sphGeo, this.hairMat));
      this.topknot = mk(sphGeo, this.hairMat);
      this.shadow = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
      this.shadow.rotation.x = -Math.PI / 2; scene.add(this.shadow);
      this.teamRing = new THREE.Mesh(ringGeo, additive(c, 0.55)); this.teamRing.rotation.x = -Math.PI / 2; scene.add(this.teamRing);
      this.copyAura = mk(sphGeo, new THREE.MeshBasicMaterial({ color: 0xd7b7ff, wireframe: true, transparent: true, opacity: 0.45 }));
      this.jackAura = mk(sphGeo, additive(0xffdc58, 0.22));
      this.rushAura = mk(sphGeo, additive(0x70ff99, 0.28));
      this.infinity = mk(sphGeo, additive(0x9fdcff, 0.0));
      this.simpleRing = new THREE.Mesh(ringGeo, additive(0xb8eaff, 0.8)); this.simpleRing.rotation.x = -Math.PI / 2; scene.add(this.simpleRing);
      this.simpleDome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), additive(0x6ac9ff, 0.12));
      scene.add(this.simpleDome);
      this.doors = [0, 1].map(() => {
        const d = new THREE.Mesh(boxGeo, new THREE.MeshLambertMaterial({ color: 0xa53680, transparent: true, opacity: 0.55, emissive: 0x551040 }));
        d.add(new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), new THREE.LineBasicMaterial({ color: 0xffb6e3 })));
        scene.add(d); return d;
      });
      this.chargeOrb = new THREE.Mesh(sphGeo, new THREE.MeshBasicMaterial({ color: 0xff7d19 }));
      this.chargeGlow = glowSprite(0xff6500, 0.8);
      this.chargeOrb.add(this.chargeGlow); this.chargeGlow.scale.set(5, 5, 1);
      scene.add(this.chargeOrb);
      const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0)]);
      this.aimLine = new THREE.Line(lg, new THREE.LineDashedMaterial({ color: 0xffab55, dashSize: 0.03, gapSize: 0.03, transparent: true, opacity: 0.7 }));
      this.aimLine.computeLineDistances(); scene.add(this.aimLine);
      this.beamOuter = new THREE.Mesh(cylGeo, additive(0xd39aff, 0.45));
      this.beamInner = new THREE.Mesh(cylGeo, additive(0xfff0ff, 0.95));
      scene.add(this.beamOuter, this.beamInner);
      this.label = makeLabel();
      this.walkPhase = 0; this.ko = 0; this.classId = null; this.team = -1; this.fx = 1; this.fz = 0;
      this.v = Array.from({ length: 80 }, () => new THREE.Vector3());
      this.qYaw = new THREE.Quaternion();
      this.world = new THREE.Vector3();
      this.stageShown = 0;
    }
    setTeam(team) {
      if (this.team === team) return;
      this.team = team;
      const c = TEAM_COL[team % 4];
      this.limbMat.color.copy(c); this.limbMat.emissive.copy(c);
      this.fistMat.color.copy(c); this.glow.material.color.copy(c);
      this.teamRing.material.color.copy(c);
      this.label.hp.style.background = TEAM_HEX[team % 4];
      this.classId = null; // re-apply class colours
    }
    setClass(id) {
      if (this.classId === id) return;
      this.classId = id;
      const look = CLASS_LOOK[id] || CLASS_LOOK.duelist;
      this.hairMat.color.set(look.hair); this.hairMat.emissive.set(look.hair);
      this.hairMat.emissiveIntensity = 0.12;
      this.shirtMat.color.set(look.shirt);
      this.eyeMat.color.set(look.eye);
      this.katana.visible = this.tsuba.visible = id === "yuta" || id === "nanami";
      const o = this.outfit = OUTFIT[id] || {};
      this.sleeveMat.color.set(o.sleeve || 0xffffff);
      this.armU.material = o.sleeve ? this.sleeveMat : this.armMat;
      this.backU.material = o.sleeve ? this.sleeveMat : this.limbMat;
      this.belt.material.color.set(o.belt ?? 0xf4d29c);
      this.collar.visible = !!o.collar; if (o.collar) this.collarMat.color.set(o.collar);
      this.button.visible = !!o.button; if (o.button) this.trimMat.color.set(o.button);
      this.tie.visible = !!o.tie; if (o.tie) this.tieMat.color.set(o.tie);
      this.hood.visible = !!o.hood; if (o.hood) this.hoodMat.color.set(o.hood);
      this.goggles.visible = !!o.goggles;
      this.badge.visible = !!o.badge;
      this.skirt.visible = !!o.skirt; if (o.skirt) this.clothMat.color.set(o.skirt[0]);
      this.cape.visible = !!o.cape; if (o.cape) this.capeMat.color.set(o.cape);
      this.crown.visible = !!o.crown;
      this.buns.forEach((b) => { b.visible = !!o.buns; });
      this.topknot.visible = !!o.topknot;
    }
    update(p, pos, ctx) {
      const { time, dt, state } = ctx;
      this.setTeam(p.team ?? this.index);
      this.setClass(p.classId);
      this.group.visible = true;
      this.shadow.visible = true;
      const paused = state?.domain?.type === "casting";
      const X0 = WX(pos.x), Y0 = WY(pos.y), Z0 = WZ(pos.z || 0);
      this.world.set(X0, Y0, Z0);
      const ah = Math.hypot(p.aimX, p.aimZ || 0);
      if (ah > 0.15) { this.fx = p.aimX / ah; this.fz = (p.aimZ || 0) / ah; }
      const fx = this.fx, fz = this.fz, sx = -fz, sz = fx;
      const yaw = Math.atan2(fz, fx);
      this.qYaw.setFromAxisAngle(UP, -yaw);
      const speed = Math.hypot(p.vx, p.vz || 0);
      const moving = speed > 25 && p.onGround && !paused && !p.dead;
      if (moving) this.walkPhase += dt * Math.min(16, speed * 0.032);
      const vdot = (p.vx * fx + (p.vz || 0) * fz) / (speed || 1);
      const walk = moving ? Math.sin(this.walkPhase) * (vdot < -0.3 ? -1 : 1) : 0;
      const bob = moving ? Math.abs(Math.cos(this.walkPhase)) * 0.03 : Math.sin(time * 0.004 + this.index) * 0.012;
      const combo = p.combo || 0;
      const atk = p.attackTime > 0 ? Math.sin(p.attackTime / (combo === 2 ? 0.26 : 0.2) * Math.PI) : 0;
      const frontPunch = combo === 1 ? 0 : atk * (combo === 2 ? 34 : 24);
      const backPunch = combo === 1 ? atk * 26 : 0;
      const punch = Math.max(frontPunch, p.slashTime > 0 ? Math.sin(p.slashTime / 0.24 * Math.PI) * 32 : 0);
      const windup = p.heavyTime > 0 ? 1 : 0;
      const shake = (!paused && p.hurtTime > 0 ? Math.sin(time * 0.08) * 0.06 : 0) + (p.classId === "chaos" && !paused && !p.dead && Math.random() < 0.05 ? rnd(-0.3, 0.3) : 0);
      this.ko = (p.dead || p.health <= 0) && state ? Math.min(1, this.ko + dt * 3) : 0;
      const a = this.ko * 1.45, ca = Math.cos(a), sa = Math.sin(a);
      const lift = this.ko * 0.1;
      const v = this.v; let vi = 0;
      const J = (f, up, side) => {
        const nf = f * ca - up * sa, nu = f * sa + up * ca;
        return v[vi++].set(X0 + nf * fx + side * sx + shake * sx, Y0 + nu + lift + (this.ko ? 0 : bob), Z0 + nf * fz + side * sz + shake * sz);
      };
      const domain = state?.domain;
      const casting = domain?.type === "casting" && domain.casts.some((c) => c.player === this.index && !c.impacted);
      const air = !p.onGround && this.ko === 0;
      const crouch = windup ? 0.06 : p.slamming ? -0.02 : 0;
      for (let s = 0; s < 2; s += 1) {
        const sign = s === 0 ? 1 : -1, side = sign * 0.09;
        const L = this.legs[s];
        let ff = sign * 0.14 + walk * 0.2 * sign;
        let fu = moving ? Math.max(0, Math.sin(this.walkPhase + (s ? Math.PI : 0))) * 0.09 : 0;
        if (air) { ff = sign * 0.12 - 0.04; fu = p.slamming ? 0.04 : 0.16; }
        const hip = J(sign * 0.04, 0.46 - crouch, side * 0.8);
        const foot = J(ff, fu, side);
        const knee = J((sign * 0.04 + ff) / 2 + 0.1 + crouch, (0.46 + fu) / 2 + (air ? 0.06 : 0.02), side);
        seg(L.thigh, hip, knee, 0.05); seg(L.shin, knee, foot, 0.045);
        L.knee.position.copy(knee); L.knee.scale.setScalar(0.05);
        L.foot.position.copy(J(ff + 0.05 * ca, fu + 0.025, side));
        L.foot.scale.set(0.2, 0.06, 0.09);
        L.foot.rotation.set(0, -yaw, a);
      }
      const lean = windup ? -0.05 : p.attackTime > 0 ? 0.04 : 0;
      seg(this.spine, J(0, 0.46 - crouch, 0), J(lean, 0.9 - crouch, 0), 0.05);
      seg(this.torso, J(0, 0.5 - crouch, 0), J(0.01 + lean, 0.92 - crouch, 0), 0.18, 0.3); this.torso.quaternion.multiply(this.qYaw);
      seg(this.belt, J(0, 0.585 - crouch, 0), J(0, 0.615 - crouch, 0), 0.19, 0.31); this.belt.quaternion.multiply(this.qYaw);
      const hy = 1.12 - crouch;
      this.head.position.copy(J(lean, hy, 0)); this.head.scale.setScalar(0.17);
      // ---- look stage from the awakening meter ----
      const stage = p.awakTime > 0 ? 3 : (p.awak || 0) >= 66 ? 2 : (p.awak || 0) >= 33 ? 1 : 0;
      if (stage > this.stageShown && state?.phase === "fighting") { burst(X0, Y0 + 0.9, Z0, 14 + stage * 8, AWAKE[p.classId]?.aura || 0xffffff, 3, 0.5); }
      this.stageShown = stage;
      const cls = p.classId;
      const look = AWAKE[cls] || AWAKE.duelist;
      const gojoEyes = cls === "gojo" && (stage >= 2 || p.purpleCharge > 0 || (domain && domain.owner === this.index && domain.type !== "clash"));
      this.blindfold.visible = cls === "gojo" && !gojoEyes;
      this.eye.position.copy(J(0.1 + lean, hy + 0.015, 0.05)); this.eye.scale.setScalar(0.085);
      this.eyeShine.position.copy(J(0.165 + lean, hy + 0.04, 0.07)); this.eyeShine.scale.setScalar(0.02);
      this.eye.visible = this.eyeShine.visible = cls !== "gojo" || gojoEyes;
      this.eye2.visible = (cls === "duelist" && stage >= 2) || cls === "chaos";
      if (this.eye2.visible) { this.eye2.position.copy(J(0.12 + lean, hy - 0.05, 0.06)); this.eye2.scale.setScalar(0.05); }
      this.eyeMat.color.set(gojoEyes ? 0x9fe8ff : stage >= 1 && cls === "duelist" ? 0xff2b3d : stage === 3 && cls === "yuta" ? 0xc89cff : (CLASS_LOOK[cls] || CLASS_LOOK.duelist).eye);
      const eyeGlowOn = gojoEyes || (cls === "duelist" && stage >= 1) || (cls === "yuta" && stage === 3) || cls === "chaos" || cls === "balance";
      this.eyeGlow.visible = eyeGlowOn && this.ko === 0;
      if (this.eyeGlow.visible) { this.eyeGlow.position.copy(this.eye.position); this.eyeGlow.scale.setScalar(0.35 + Math.sin(time * 0.01) * 0.04); this.eyeGlow.material.color.set(look.glow); }
      // marks: Sukuna's tattoos, Itadori's awakened marks, Mahito's stitches (always)
      const marks = cls === "duelist" || cls === "chaos" || (cls === "itadori" && stage >= 2) || cls === "mahito" || cls === "choso";
      this.markMat.color.set(cls === "choso" || cls === "chaos" ? 0x2a0006 : cls === "mahito" ? 0x23262f : cls === "itadori" ? (stage === 3 ? 0x3a0600 : 0x140606) : stage === 3 ? 0x2a0006 : 0x0a0a0f);
      this.marks.forEach((m, k) => {
        m.visible = marks && (k < 2 || stage >= 2 || cls === "mahito") && !(cls === "choso" && k >= 2 && stage < 3);
        if (!m.visible) return;
        if (k < 2) m.position.copy(J(0.14 + lean, hy - 0.02 - k * 0.045, 0.1)); else m.position.copy(J(0.05, 0.75 - crouch, 0.0));
        m.scale.set(k < 2 ? 0.07 : 0.2, 0.012, k < 2 ? 0.02 : 0.32);
        m.quaternion.copy(this.qYaw);
      });
      this.blindfold.position.copy(J(lean, hy + 0.02, 0)); this.blindfold.scale.set(0.178, 0.07, 0.178);
      this.blindfold.rotation.set(0, -yaw, a);
      this.hair.position.copy(J(lean, hy + 0.08, 0));
      this.hair.rotation.set(0, -yaw, a);
      const hairUp = cls === "gojo" && stage === 3 ? 1.35 : cls === "duelist" && stage === 3 ? 1.15 : cls === "megumi" ? 1.25 : cls === "jogo" ? 0.7 : cls === "mahito" ? 1.1 : cls === "todo" ? 0.75 : cls === "choso" ? 1.2 : cls === "nanami" ? 0.85 : cls === "hakari" ? 1.3 : 1;
      this.hair.scale.set(cls === "jogo" || cls === "todo" ? 1.15 : 1, hairUp, cls === "jogo" ? 1.15 : cls === "todo" ? 0.9 : 1);
      {
        const o = this.outfit || {}, up = this.ko === 0;
        if (o.collar) seg(this.collar, J(lean * 0.8, 0.9 - crouch, 0), J(lean, 1.0 - crouch, 0), 0.075);
        if (o.button) { this.button.position.copy(J(0.1 + lean * 0.8, 0.82 - crouch, 0)); this.button.scale.setScalar(0.024); }
        if (o.badge) { this.badge.position.copy(J(0.098 + lean * 0.8, 0.86 - crouch, 0.075)); this.badge.scale.setScalar(0.022); }
        if (o.hood) { this.hood.position.copy(J(-0.11 + lean, 0.97 - crouch, 0)); this.hood.scale.set(0.08, 0.075, 0.15); }
        this.tie.visible = !!o.tie && up;
        if (this.tie.visible) { this.tie.position.copy(J(0.097 + lean * 0.8, 0.79 - crouch, 0)); this.tie.scale.set(0.012, 0.18, 0.045); this.tie.quaternion.copy(this.qYaw); }
        this.goggles.visible = !!o.goggles && up;
        if (this.goggles.visible) { this.goggles.position.copy(J(0.13 + lean, hy + 0.02, 0)); this.goggles.scale.set(0.07, 0.055, 0.27); this.goggles.quaternion.copy(this.qYaw); }
        if (o.skirt) {
          const [, len, w] = o.skirt, sw = air ? -0.06 : walk * 0.04;
          seg(this.skirt, J(-0.01 + sw, 0.68 - crouch - len, 0), J(lean * 0.5, 0.7 - crouch, 0), w);
        }
        this.cape.visible = !!o.cape && up;
        if (this.cape.visible) {
          const flow = Math.min(1, speed / 500) * 0.5 + (air ? 0.35 : 0) + Math.sin(time * 0.004 + this.index) * 0.05;
          this.cape.position.copy(J(-0.17 - flow * 0.12, 0.62 - crouch, 0)); this.cape.scale.set(0.02, 0.62, 0.38);
          this.cape.quaternion.copy(this.qYaw).multiply(tq.setFromAxisAngle(ZAX, -(0.12 + flow * 0.6)));
        }
        const godB = this.classId === "balance" && up;
        this.halo.visible = godB; this.yy.forEach((y) => { y.visible = godB; });
        if (godB) {
          this.halo.position.copy(J(lean - 0.02, hy + 0.36, 0)); this.halo.rotation.set(Math.PI / 2 + 0.25, 0, 0);
          this.yy.forEach((y, k) => { const t = time * 0.0025 + k * Math.PI; y.position.copy(J(Math.cos(t) * 0.42, 0.85 + Math.sin(t * 2) * 0.08, Math.sin(t) * 0.42)); });
        }
        this.crown.visible = !!o.crown && up;
        if (this.crown.visible) { this.crown.position.copy(J(lean, hy + 0.16, 0)); this.crown.rotation.set(0, -yaw + time * 0.0005, 0); }
        if (o.buns) this.buns.forEach((b, k) => { b.position.copy(J(-0.03 + lean, hy + 0.05, k ? -0.15 : 0.15)); b.scale.setScalar(0.065); });
        if (o.topknot) { this.topknot.position.copy(J(-0.04 + lean, hy + 0.2, 0)); this.topknot.scale.set(0.075, 0.065, 0.075); }
      }
      // Jogo's volcano head: smokes, glows with lava when awakened
      if (cls === "jogo") {
        this.hairMat.emissive.set(stage >= 1 ? 0xff5a10 : 0x4a3c36);
        this.hairMat.emissiveIntensity = [0.12, 0.35, 0.6, 0.9][stage];
        if (!paused && this.ko === 0 && Math.random() < 0.25 + stage * 0.15) spawnP(X0 + rnd(-0.05, 0.05), Y0 + 1.32, Z0 + rnd(-0.05, 0.05), rnd(-0.15, 0.15), rnd(0.6, 1.2), rnd(-0.15, 0.15), 0.9, stage >= 2 && Math.random() < 0.5 ? 0xff7a1a : 0x3a3434, 0, 0.97);
      } else if (this.hairMat.emissiveIntensity !== 0.12) { this.hairMat.emissive.copy(this.hairMat.color); this.hairMat.emissiveIntensity = 0.12; }
      const shirtSkin = cls === "hakari" && stage >= 2;
      this.shirtMat.color.set(shirtSkin ? 0x3d6a4f : (CLASS_LOOK[cls] || CLASS_LOOK.duelist).shirt);
      this.limbMat.emissiveIntensity = p.burnout ? 0.12 : stage === 3 ? 0.8 : 0.45;
      // aim arm follows the 3D aim
      const sh = J(0, 0.8 - crouch, 0.14);
      const ax = p.aimX, ay = -p.aimY, az = p.aimZ || 0;
      const reachOff = windup ? -26 : punch;
      const up = windup ? 0.1 : 0;
      const elbow = v[vi++].set(sh.x + ax * (34 + reachOff) * U, sh.y + ay * (34 + reachOff) * U - 0.07 + up, sh.z + az * (34 + reachOff) * U);
      const hand = v[vi++].set(sh.x + ax * (67 + reachOff) * U, sh.y + ay * (67 + reachOff) * U + up, sh.z + az * (67 + reachOff) * U);
      const fistP = v[vi++].set(sh.x + ax * (74 + reachOff) * U, sh.y + ay * (74 + reachOff) * U + up, sh.z + az * (74 + reachOff) * U);
      if (this.ko > 0) { elbow.copy(J(-0.1, 0.55, 0.14)); hand.copy(J(-0.05, 0.3, 0.18)); fistP.copy(hand); }
      seg(this.armU, sh, elbow, 0.04); seg(this.armL, elbow, hand, 0.038);
      this.elbow.position.copy(elbow); this.elbow.scale.setScalar(0.04);
      this.fist.position.copy(fistP); this.fist.scale.setScalar(windup || p.slamming ? 0.095 : 0.075);
      const cursed = p.cursedTime > 0 || (cls === "hakari" && stage >= 2);
      const bf = p.bfTime > 0 || p.focusTime > 0 || p.scaleTime > 0;
      const fistC = bf ? 0xff1030 : cursed ? 0x70ff99 : windup || p.slamming ? look.glow : TEAM_COL[this.team % 4];
      this.fistMat.color.set(fistC);
      this.fistGlow.material.color.set(bf ? 0xff0022 : cursed ? 0x37ff77 : fistC);
      this.fistGlow.position.copy(fistP); this.fistGlow.scale.setScalar(bf ? 1.3 : cursed || windup ? 0.9 : 0.45);
      if (bf && !paused && Math.random() < 0.6) spawnP(fistP.x + rnd(-0.2, 0.2), fistP.y + rnd(-0.2, 0.2), fistP.z + rnd(-0.2, 0.2), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 0.25, Math.random() < 0.5 ? 0xff1030 : 0x220008);
      if (cls === "higuruma") { this.katana.visible = this.tsuba.visible = p.swordTime > 0 && this.ko === 0; }
      if (this.katana.visible) {
        const k0 = v[vi++].set(sh.x + ax * (78 + punch) * U, sh.y + ay * (78 + punch) * U, sh.z + az * (78 + punch) * U);
        const k1 = v[vi++].set(sh.x + ax * (130 + punch) * U, sh.y + ay * (130 + punch) * U, sh.z + az * (130 + punch) * U);
        seg(this.katana, k0, k1, 0.018, 0.045);
        seg(this.tsuba, fistP, k0, 0.07, 0.07);
        this.katanaMat.color.set(cls === "higuruma" ? 0xffe27a : cls === "nanami" ? 0xe8dcb0 : stage >= 2 ? 0xc89cff : 0xe9efff);
      }
      this.ringGlow.visible = cls === "yuta" && stage >= 1 && this.ko === 0;
      if (this.ringGlow.visible) { this.ringGlow.position.copy(hand); this.ringGlow.scale.setScalar(0.3 + stage * 0.08); }
      const bs = J(0, 0.8 - crouch, -0.14);
      let be, bh;
      if (backPunch > 0) {
        be = v[vi++].set(bs.x + ax * (30 + backPunch) * U, bs.y + ay * (30 + backPunch) * U - 0.06, bs.z + az * (30 + backPunch) * U);
        bh = v[vi++].set(bs.x + ax * (62 + backPunch) * U, bs.y + ay * (62 + backPunch) * U, bs.z + az * (62 + backPunch) * U);
      } else if (casting) { be = J(0.2, 0.7, -0.05); bh = J(0.22, 1.0, 0.02); }
      else if (air) { be = J(-0.18, 0.86, -0.18); bh = J(-0.3, 1.0, -0.18); }
      else { be = J(0.02 - walk * 0.05, 0.62 - crouch, -0.18); bh = J(0.14 - walk * 0.06, 0.84 - crouch, -0.12); }
      if (this.ko > 0) { be = J(-0.1, 0.55, -0.14); bh = J(-0.05, 0.3, -0.18); }
      seg(this.backU, bs, be, 0.04); seg(this.backL, be, bh, 0.038);
      this.backElbow.position.copy(be); this.backElbow.scale.setScalar(0.04);
      this.backHand.position.copy(bh); this.backHand.scale.setScalar(backPunch > 0 ? 0.07 : 0.055);
      // Sukuna stage 3: second pair of arms
      const four = (cls === "duelist" || cls === "mahito") && stage === 3 && this.ko === 0;
      this.xArms.forEach((arm, k) => {
        arm.u.visible = arm.l.visible = arm.h.visible = four;
        if (!four) return;
        const sgn = k ? -1 : 1, ph = Math.sin(time * 0.006 + k * 2);
        const s0 = J(0, 0.68 - crouch, sgn * 0.13), e0 = J(0.12 + ph * 0.04, 0.55, sgn * 0.3), h0 = J(0.26 + (atk && k === 0 ? 0.15 : 0), 0.66 + ph * 0.05, sgn * 0.26);
        seg(arm.u, s0, e0, 0.034); seg(arm.l, e0, h0, 0.032);
        arm.h.position.copy(h0); arm.h.scale.setScalar(0.05);
      });
      // Yuta stage 3: Rika's huge arms behind him
      const rika = cls === "yuta" && stage === 3 && this.ko === 0;
      this.rArms.forEach((arm, k) => {
        arm.u.visible = arm.l.visible = arm.h.visible = rika;
        if (!rika) return;
        const sgn = k ? -1 : 1, ph = Math.sin(time * 0.004 + k * 1.7) * 0.05;
        const s0 = J(-0.25, 1.15, sgn * 0.2), e0 = J(-0.18, 1.55 + ph, sgn * 0.55), h0 = J(0.2 + (atk ? 0.2 : 0), 1.25 + ph, sgn * 0.45);
        seg(arm.u, s0, e0, 0.075); seg(arm.l, e0, h0, 0.065);
        arm.h.position.copy(h0); arm.h.scale.set(0.06, 0.16, 0.06); arm.h.quaternion.copy(this.qYaw).multiply(tq.setFromAxisAngle(ZAX, -Math.PI / 2));
      });
      // Hakari's halo / Megumi's Mahoraga wheel
      this.halo.visible = (cls === "hakari" || cls === "megumi") && stage === 3 && this.ko === 0;
      if (this.halo.visible) {
        this.halo.material.color.set(cls === "megumi" ? 0xf6efd8 : 0xffe36b);
        this.halo.position.copy(J(0, cls === "megumi" ? 1.55 : 1.45, 0)); this.halo.scale.setScalar(cls === "megumi" ? 1.25 : 1);
        this.halo.rotation.set(Math.PI / 2, 0, time * (cls === "megumi" ? 0.0012 : 0.003));
      }
      this.glow.position.copy(J(0, 0.7, 0));
      const gs = p.dashTime > 0 ? 2.6 : 1.6;
      this.glow.scale.set(gs, gs * 1.3, 1);
      this.glow.material.opacity = p.dashTime > 0 ? 0.5 : 0.22;
      // awakening aura grows with the stage
      this.aura.visible = stage > 0 && this.ko === 0;
      if (this.aura.visible) {
        const pulse = 1 + Math.sin(time * 0.008 + this.index) * 0.06;
        this.aura.position.copy(J(0, 0.75, 0));
        this.aura.scale.set((1.4 + stage * 0.45) * pulse, (2 + stage * 0.6) * pulse, 1);
        this.aura.material.color.set(look.aura);
        this.aura.material.opacity = [0, 0.14, 0.24, 0.42][stage];
        if (!paused && Math.random() < stage * 0.18) spawnP(X0 + rnd(-0.35, 0.35), Y0 + rnd(0.1, 1.2), Z0 + rnd(-0.35, 0.35), rnd(-0.2, 0.2), rnd(0.8, 2), rnd(-0.2, 0.2), 0.6, look.aura);
      }
      if (p.burnout && !paused && Math.random() < 0.25) spawnP(X0 + rnd(-0.2, 0.2), Y0 + 1.3, Z0 + rnd(-0.2, 0.2), rnd(-0.2, 0.2), 0.6, rnd(-0.2, 0.2), 0.9, 0x55606f, 0, 0.97);
      const h = Math.max(0, Y0);
      this.shadow.position.set(X0, 0.012, Z0);
      const ss = 0.9 / (1 + h * 0.6);
      this.shadow.scale.set(ss * (1 + this.ko), ss * 0.8, 1);
      this.teamRing.visible = this.ko === 0 && !!state;
      this.teamRing.position.set(X0, 0.02, Z0); this.teamRing.scale.setScalar(0.42);
      if (p.invincibleTime > 0 && p.dashTime <= 0 && Math.floor(time / 35) % 2) this.group.visible = false;
      const auraC = J(0, 0.72, 0);
      this.copyAura.visible = cls === "yuta" && p.copyTime > 0;
      if (this.copyAura.visible) { this.copyAura.position.copy(auraC); this.copyAura.scale.set(0.55, 0.85, 0.55); this.copyAura.rotation.y = time * 0.002; }
      this.jackAura.visible = p.jackpotTime > 0;
      if (this.jackAura.visible) { const j = 0.58 + Math.sin(time * 0.01) * 0.03; this.jackAura.position.copy(auraC); this.jackAura.scale.set(j, 0.88, j); }
      this.rushAura.visible = p.rushTime > 0;
      this.rushAura.material.color.set(cls === "itadori" ? 0xff6040 : 0x70ff99);
      if (p.soulTime > 0 && !paused && Math.random() < 0.5) spawnP(X0 + rnd(-0.3, 0.3), Y0 + rnd(0.2, 1.3), Z0 + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0.2, 0.8), rnd(-0.3, 0.3), 0.5, Math.random() < 0.5 ? 0x8fe6ff : 0x5a6f88);
      if (p.focusTime > 0 && !paused && Math.random() < 0.4) spawnP(X0 + rnd(-0.3, 0.3), Y0 + rnd(0.3, 1.2), Z0 + rnd(-0.3, 0.3), 0, rnd(0.5, 1.5), 0, 0.4, Math.random() < 0.5 ? 0xff1030 : 0x220008);
      // Megumi dives into his shadow: only a dark puddle is visible
      if (p.shadowTime > 0) {
        this.group.visible = false;
        if (!paused && Math.random() < 0.8) spawnP(X0 + rnd(-0.35, 0.35), 0.05, Z0 + rnd(-0.35, 0.35), 0, rnd(0.2, 0.6), 0, 0.5, Math.random() < 0.6 ? 0x05050c : 0x3a4cff, 0, 0.95);
      }
      if (this.rushAura.visible) { this.rushAura.position.copy(auraC); this.rushAura.scale.set(0.55, 0.82, 0.55); }
      this.infinityFlash = Math.max(0, (this.infinityFlash || 0) - dt * 2.5);
      const infBase = cls === "gojo" && stage === 3 ? 0.35 : 0;
      this.infinity.visible = cls === "gojo" && (this.infinityFlash > 0 || infBase > 0) && this.ko === 0;
      if (this.infinity.visible) { this.infinity.position.copy(auraC); this.infinity.scale.set(0.62, 0.92, 0.62); this.infinity.material.opacity = Math.max(infBase * 0.25, this.infinityFlash * 0.12); }
      const simple = p.simpleTime > 0;
      this.simpleRing.visible = this.simpleDome.visible = simple;
      if (simple) {
        this.simpleRing.position.set(X0, 0.03, Z0); this.simpleRing.scale.setScalar(0.75 + Math.sin(time * 0.006) * 0.03);
        this.simpleDome.position.set(X0, 0, Z0); this.simpleDome.scale.set(0.72, 1.45, 0.72);
      }
      const stunned = p.stunTime > 0 && (p.speechStun ? false : true);
      for (let k = 0; k < 2; k += 1) {
        const d = this.doors[k];
        d.visible = stunned && ctx.doorStun?.has(this.index);
        if (d.visible) {
          const sd = k ? 0.36 : -0.36;
          d.position.set(X0 + sx * sd, Y0 + 0.72, Z0 + sz * sd);
          d.scale.set(0.5, 1.45, 0.08);
          d.rotation.set(0, -yaw + (k ? -0.35 : 0.35), 0);
        }
      }
      const purple = p.purpleCharge > 0, fireC = p.fireCharge > 0;
      this.chargeOrb.visible = this.aimLine.visible = purple || fireC || windup > 0;
      if (purple || fireC) {
        const meteorC = purple && cls === "jogo";
        const prog = 1 - (purple ? p.purpleCharge / (meteorC ? 1.2 : 1.3) : p.fireCharge / 2.3);
        const cx = X0 + ax * 0.72, cy = Y0 + 0.78 + ay * 0.72, cz = Z0 + az * 0.72;
        this.chargeOrb.position.set(cx, cy, cz);
        this.chargeOrb.scale.setScalar(0.1 + prog * 0.18 + Math.sin(time * 0.02) * 0.02);
        this.chargeOrb.material.color.set(meteorC ? 0xff4a10 : purple ? 0x8d3cff : 0xff7d19);
        this.chargeGlow.material.color.set(meteorC ? 0xff7a1a : purple ? 0xac55ff : 0xff6500);
        this.aimLine.position.set(cx, cy, cz);
        this.aimLine.quaternion.setFromUnitVectors(XAX, tv.set(ax, ay, az).normalize());
        this.aimLine.scale.set(3, 1, 1);
        this.aimLine.material.color.set(purple ? 0xc89cff : 0xffab55);
        if (!paused && Math.random() < 0.5) {
          const aa = Math.random() * Math.PI * 2;
          spawnP(cx + Math.cos(aa) * 0.6, cy + Math.sin(aa) * 0.6, cz, -Math.cos(aa) * 2, -Math.sin(aa) * 2, 0, 0.3, purple ? 0xc89cff : 0xffb347);
        }
        ctx.lights.push({ x: cx, y: cy, z: cz, color: purple ? 0xa04cff : 0xff7d19, i: 3 + prog * 6 });
      } else if (windup) {
        this.aimLine.visible = false;
        this.chargeOrb.position.copy(fistP); this.chargeOrb.scale.setScalar(0.08);
        this.chargeOrb.material.color.set(bf || ctx.bfCharge?.has(this.index) ? 0xff1030 : look.glow);
        this.chargeGlow.material.color.set(bf || ctx.bfCharge?.has(this.index) ? 0xff0022 : look.aura);
      }
      const beam = p.loveStage === "beam";
      const godBeam = !beam && !p.dead && (p.laserTime > 0 || p.eyesTime > 0);
      this.beamOuter.visible = this.beamInner.visible = beam || godBeam;
      if (godBeam) {
        const chaosB = p.classId === "chaos", lx = p.beamX, ly = -p.beamY, lz = p.beamZ || 0;
        const a0 = v[vi++].set(X0 + lx * 0.2, Y0 + 1.18, Z0 + lz * 0.2);
        let len = (chaosB ? 1100 : 1050) * U;
        if (ly < -0.01) len = Math.min(len, a0.y / -ly);
        const a1 = v[vi++].set(a0.x + lx * len, a0.y + ly * len, a0.z + lz * len);
        const BW = state?.beamWar;
        if (BW && (BW.c === this.index || BW.b === this.index) && state.players[BW.c] && state.players[BW.b]) {
          const C = state.players[BW.c], B = state.players[BW.b];
          a1.set(WX(C.x + (B.x - C.x) * BW.pos), WY(C.y + (B.y - C.y) * BW.pos) + 1.18, WZ((C.z || 0) + ((B.z || 0) - (C.z || 0)) * BW.pos));
          if (this.index === BW.c && !paused) {
            for (let k = 0; k < 3; k += 1) spawnP(a1.x, a1.y, a1.z, rnd(-4, 4), rnd(-4, 4), rnd(-4, 4), 0.3, [0xff2bd6, 0xe8c25a, 0xffffff][k], 0, 0.9);
            ctx.lights.push({ x: a1.x, y: a1.y, z: a1.z, color: 0xffffff, i: 14 });
            cam.shake = Math.max(cam.shake, 0.05);
          }
        }
        const wob = 1 + Math.sin(time * 0.07) * 0.15;
        seg(this.beamOuter, a0, a1, (chaosB ? 0.34 : 0.26) * wob); seg(this.beamInner, a0, a1, (chaosB ? 0.1 : 0.08) * wob);
        this.beamOuter.material.color.set(chaosB ? (Math.random() < 0.15 ? 0x6ffcff : 0xff2bd6) : 0x7fffe0);
        ctx.lights.push({ x: a1.x, y: a1.y + 0.2, z: a1.z, color: chaosB ? 0xff2bd6 : 0x7fffe0, i: 6 });
        if (!paused && Math.random() < 0.8) spawnP(a1.x, a1.y + 0.05, a1.z, rnd(-2, 2), rnd(0.5, 3), rnd(-2, 2), 0.3, chaosB ? 0xff2bd6 : 0xc8fff4, -4);
      }
      if (beam) {
        this.beamOuter.material.color.set(0xd39aff);
        const lx = p.loveAimX, ly = -p.loveAimY, lz = p.loveAimZ || 0;
        const a0 = v[vi++].set(X0 + lx * 0.55, Y0 + 0.58 + ly * 0.55, Z0 + lz * 0.55);
        const a1 = v[vi++].set(a0.x + lx * 8.5, a0.y + ly * 8.5, a0.z + lz * 8.5);
        const wob = 1 + Math.sin(time * 0.05) * 0.08;
        seg(this.beamOuter, a0, a1, 0.42 * wob); seg(this.beamInner, a0, a1, 0.13 * wob);
        ctx.lights.push({ x: a0.x + lx * 2, y: a0.y + ly * 2, z: a0.z + lz * 2, color: 0xd39aff, i: 8 });
        if (Math.random() < 0.8) { const t = Math.random() * 8.5; spawnP(a0.x + lx * t, a0.y + ly * t, a0.z + lz * t, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 0.4, 0xf2d8ff); }
      } else if (p.loveStage) {
        this.chargeOrb.visible = true;
        const cx = X0 + ax * 0.55, cy = Y0 + 0.58 + ay * 0.55, cz = Z0 + az * 0.55;
        this.chargeOrb.position.set(cx, cy, cz);
        this.chargeOrb.scale.setScalar(p.loveStage === "charge" ? 0.22 : 0.12);
        this.chargeOrb.material.color.set(0xe3b8ff); this.chargeGlow.material.color.set(0xd39aff);
        ctx.lights.push({ x: cx, y: cy, z: cz, color: 0xd39aff, i: 4 });
      }
      if (!paused && p.dashTime > 0 && Math.random() < 0.8) {
        spawnP(X0 - fx * 0.25, Y0 + 0.6, Z0 - fz * 0.25, -p.vx * U * 0.1 + rnd(-0.8, 0.8), rnd(-0.8, 0.8), -(p.vz || 0) * U * 0.1 + rnd(-0.8, 0.8), 0.18, p.rushTime > 0 ? 0x70ff99 : TEAM_COL[this.team % 4]);
      }
      if (p.slamming && !paused && Math.random() < 0.9) spawnP(X0 + rnd(-0.2, 0.2), Y0 + 0.4, Z0 + rnd(-0.2, 0.2), 0, 3, 0, 0.25, look.glow);
      if (p.classId === "chaos" && !paused && Math.random() < (p.onGround ? 0.2 : 0.6)) spawnP(X0 + rnd(-0.3, 0.3), Y0 + rnd(0, 1.3), Z0 + rnd(-0.3, 0.3), rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5), 0.12, Math.random() < 0.5 ? 0xff2bd6 : 0x6ffcff, 0, 0.5);
      if (p.classId === "balance" && !paused && Math.random() < (p.onGround ? 0.12 : 0.5)) spawnP(X0 + rnd(-0.25, 0.25), Y0 + rnd(0, 1.2), Z0 + rnd(-0.25, 0.25), 0, p.onGround ? 0.6 : -0.6, 0, 0.5, Math.random() < 0.5 ? 0xe8c25a : 0xffffff);
      if (p.frozenTime > 0 && !paused && Math.random() < 0.6) spawnP(X0 + rnd(-0.35, 0.35), Y0 + rnd(0, 1.4), Z0 + rnd(-0.35, 0.35), 0, 0, 0, 0.1, Math.random() < 0.5 ? 0xff2bd6 : 0x6ffcff, 0, 0);
      if (p.scaleTime > 0 && !paused && Math.random() < 0.5) spawnP(X0 + rnd(-0.3, 0.3), Y0 + rnd(0.2, 1.3), Z0 + rnd(-0.3, 0.3), 0, 0.6, 0, 0.4, 0xd0102a);
      if (p.overtimeTime > 0 && !paused && Math.random() < 0.3) spawnP(X0 + rnd(-0.4, 0.4), Y0 + rnd(0, 1.2), Z0 + rnd(-0.4, 0.4), 0, 1, 0, 0.5, 0xffd75a);
      if (p.counterTime > 0 && !paused && Math.random() < 0.7) spawnP(X0 + rnd(-0.4, 0.4), Y0 + rnd(0.3, 1.2), Z0 + rnd(-0.4, 0.4), 0, 0, 0, 0.2, 0xffffff);
      if (p.confiscTime > 0 && !paused && Math.random() < 0.2) spawnP(X0 + rnd(-0.3, 0.3), Y0 + 1.4, Z0 + rnd(-0.3, 0.3), 0, 0.4, 0, 0.5, 0x8b95a8);
      if (p.jackpotTime > 0 && !paused && Math.random() < 0.35) spawnP(X0 + rnd(-0.4, 0.4), Y0 + rnd(0, 1.2), Z0 + rnd(-0.4, 0.4), 0, 1.2, 0, 0.6, 0xffdc58);
      // label
      const top = toScreen(X0, Y0 + 1.55 + lift + (rika ? 0.4 : 0), Z0);
      const lab = this.label;
      const isMe = this.index === ctx.me;
      const showLab = top.ok && !(isMe && state && ctx.camMode === "player") && !(p.dead && this.ko >= 1 && !isMe);
      lab.el.style.display = showLab ? "" : "none";
      if (!showLab) return;
      lab.el.style.left = `${top.x}px`; lab.el.style.top = `${top.y}px`;
      setTxt(lab.n, state ? `${p.bot ? "🤖 " : ""}${String(p.name || "").toUpperCase()}${p.dead ? " ✖" : ""}` : "");
      if (p.classId === "chaos" && state && Math.random() < 0.06) setTxt(lab.n, String(p.name || "").toUpperCase().replace(/./g, (ch) => (Math.random() < 0.4 ? "#%&@!?█▓▒"[Math.floor(Math.random() * 9)] : ch)));
      lab.n.style.color = TEAM_HEX[this.team % 4];
      lab.hpBox.style.display = state ? "" : "none";
      lab.hp.style.width = `${Math.max(0, p.health) / (p.maxHealth || 1) * 100}%`;
      let status = "", color = "#c8a9ff", bar = -1, barColor = "#ff903a";
      const voidStun = voidOn(state, p);
      if (p.dead) status = "";
      else if (casting) { status = "DOMAIN EXPANSION"; color = "#ffb0ac"; }
      else if (p.frozenTime > 0 && p.stunTime > 0) { status = "ZAWIESZONY ⌛"; color = "#ff7ae0"; }
      else if (p.grabbedBy != null || p.stunTime > 0 || voidStun) status = "OGŁUSZONY";
      else if (p.popupTime > 0) { status = "BŁĄD ⚠ OKIENKO"; color = "#ff5ad8"; }
      else if (purple && cls === "jogo") { status = "MAXIMUM: METEOR"; color = "#ffb070"; bar = 1 - p.purpleCharge / 1.2; barColor = "#ff7a1a"; }
      else if (purple) { status = "HOLLOW PURPLE"; color = "#d9b8ff"; bar = 1 - p.purpleCharge / 1.3; barColor = "#bd7bff"; }
      else if (p.shadowTime > 0) { status = "W CIENIU"; color = "#9fb0ff"; }
      else if (p.counterTime > 0) { status = "KONTRA"; color = "#ffffff"; }
      else if (p.swordTime > 0) { status = "EXECUTIONER'S SWORD " + p.swordTime.toFixed(0) + "s"; color = "#ffe27a"; }
      else if (p.confiscTime > 0) { status = "KONFISKATA " + p.confiscTime.toFixed(0) + "s"; color = "#9aa4b8"; }
      else if (p.overtimeTime > 0) { status = "NADGODZINY " + p.overtimeTime.toFixed(0) + "s"; color = "#ffd75a"; }
      else if (p.scaleTime > 0) { status = "CZERWONA ŁUSKA " + p.scaleTime.toFixed(1) + "s"; color = "#ff5a6a"; }
      else if (p.laserTime > 0) { status = "LASER CHAOSU"; color = "#ff5ad8"; }
      else if ((cls === "chaos" || cls === "balance") && !p.onGround) { status = "LOT"; color = cls === "chaos" ? "#ff9af0" : "#fff1c0"; }
      else if (p.focusTime > 0) { status = `SKUPIENIE ${p.focusTime.toFixed(1)}s`; color = "#ff6a6a"; }
      else if (p.soulTime > 0) { status = "PRZEMIANA DUSZY"; color = "#8fe6ff"; }
      else if (fireC) { status = "FIRE ARROW"; color = "#ffbd6a"; bar = 1 - p.fireCharge / 2.3; }
      else if (p.rct) { status = "RCT"; color = "#7dffb0"; }
      else if (p.loveStage === "gather" || p.loveStage === "charge") { status = "PROMIEŃ MIŁOŚCI"; color = "#e3b8ff"; }
      else if (p.awakTime > 0) { status = `PRZEBUDZENIE ${p.awakTime.toFixed(0)}s`; color = "#" + new THREE.Color(look.glow).getHexString(); }
      else if (p.jackpotTime > 0) { status = `JACKPOT ${p.jackpotTime.toFixed(1)}s`; color = "#ffdf63"; }
      else if (p.burnout) { status = "WYPALENIE"; color = "#8b95a8"; }
      setTxt(lab.s, status);
      lab.s.style.color = color;
      lab.b.style.display = bar >= 0 ? "" : "none";
      if (bar >= 0) { lab.bi.style.width = `${bar * 100}%`; lab.bi.style.background = barColor; }
    }
    hide() {
      this.group.visible = false; this.shadow.visible = false; this.teamRing.visible = false;
      for (const m of [this.chargeOrb, this.aimLine, this.beamOuter, this.beamInner, this.simpleRing, this.simpleDome, this.halo, ...this.yy, ...this.doors]) m.visible = false;
      this.label.el.style.display = "none";
    }
  }
  const fighters = [];
  const getFighter = (i) => fighters[i] || (fighters[i] = new Fighter(i));

  // ---------- Rika ----------
  const rikaMeshes = new Map();
  function makeRika(color) {
    const g = new THREE.Group();
    const dark = new THREE.MeshLambertMaterial({ color: 0x292332 });
    const pale = new THREE.MeshLambertMaterial({ color: 0xe8e2ea, emissive: 0x2a2030 });
    const body = new THREE.Mesh(sphGeo, dark); body.scale.set(0.5, 0.62, 0.42); body.position.y = -0.05; g.add(body);
    const cloak = new THREE.Mesh(coneGeo, dark); cloak.scale.set(0.55, 0.7, 0.45); cloak.position.y = -0.45; cloak.rotation.x = Math.PI; g.add(cloak);
    const head = new THREE.Mesh(sphGeo, pale); head.scale.set(0.3, 0.34, 0.28); head.position.set(0, 0.45, 0.06); g.add(head);
    const mouth = new THREE.Mesh(sphGeo, new THREE.MeshBasicMaterial({ color: 0x2e2230 })); mouth.scale.set(0.2, 0.12, 0.1); mouth.position.set(0, 0.36, 0.3); g.add(mouth);
    for (let k = -2; k <= 2; k += 1) {
      const tooth = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      tooth.scale.set(0.025, 0.06, 0.025); tooth.position.set(k * 0.06, 0.43, 0.36); tooth.rotation.x = Math.PI; g.add(tooth);
    }
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(lowSph, new THREE.MeshBasicMaterial({ color: 0xe65885 })); eye.scale.set(0.05, 0.04, 0.03); eye.position.set(sx * 0.12, 0.56, 0.3); g.add(eye);
    }
    const hair = new THREE.Mesh(sphGeo, dark); hair.scale.set(0.34, 0.2, 0.3); hair.position.set(0, 0.68, -0.02); g.add(hair);
    const arms = [-1, 1].map((sx) => {
      const up = new THREE.Mesh(cylGeo, pale), lo = new THREE.Mesh(cylGeo, pale), claw = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: 0xf4eff4 }));
      g.add(up, lo, claw);
      return { sx, up, lo, claw };
    });
    const glow = glowSprite(0xd7b7ff, 0.25); glow.scale.set(2.2, 2.2, 1); g.add(glow);
    scene.add(g);
    const bar = document.createElement("div"); bar.className = "rika3d"; bar.innerHTML = `<i style="background:${color}"></i>`; labelsEl.appendChild(bar);
    return { g, arms, bar, bi: bar.firstChild };
  }
  // Megumi's shadow dog and Mahito's transfigured humans
  function makeBeast(kind, color) {
    const g = new THREE.Group();
    const add = (geo, mat, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m); return m; };
    const body = new THREE.Group(); g.add(body);
    const legs = [];
    if (kind === "dog") {
      const black = new THREE.MeshLambertMaterial({ color: 0x0a0b12, emissive: 0x0a1030 });
      const white = new THREE.MeshLambertMaterial({ color: 0xe8eaf2, emissive: 0x202430 });
      body.add(add(sphGeo, black, 0.34, 0.22, 0.2, 0, 0.42, 0));
      body.add(add(sphGeo, black, 0.17, 0.16, 0.15, 0.32, 0.6, 0));
      body.add(add(coneGeo, black, 0.07, 0.24, 0.06, 0.26, 0.82, 0.08));
      body.add(add(coneGeo, black, 0.07, 0.24, 0.06, 0.26, 0.82, -0.08));
      body.add(add(sphGeo, white, 0.1, 0.07, 0.09, 0.47, 0.56, 0));
      for (const sz of [-1, 1]) { const e = add(lowSph, new THREE.MeshBasicMaterial({ color: 0xff3b55 }), 0.025, 0.025, 0.025, 0.42, 0.64, sz * 0.07); body.add(e); }
      const tail = add(coneGeo, black, 0.05, 0.28, 0.05, -0.38, 0.55, 0); tail.rotation.z = 1.1; body.add(tail);
      for (const [lx, lz] of [[0.2, 0.1], [0.2, -0.1], [-0.2, 0.1], [-0.2, -0.1]]) legs.push(add(cylGeo, black, 0.04, 0.32, 0.04, lx, 0.16, lz));
      const glow = glowSprite(0x3a4cff, 0.3); glow.scale.set(1.6, 1.2, 1); glow.position.y = 0.4; g.add(glow);
    } else if (kind === "golem") {
      const stone = new THREE.MeshLambertMaterial({ color: 0x8a8478, emissive: 0x1a1814, flatShading: true });
      const rune = new THREE.MeshBasicMaterial({ color: 0x7fffe0 });
      const dod = new THREE.DodecahedronGeometry(1, 0);
      body.add(add(dod, stone, 0.36, 0.42, 0.32, 0, 0.82, 0));
      body.add(add(dod, stone, 0.2, 0.18, 0.2, 0.06, 1.34, 0));
      for (const sz of [-1, 1]) body.add(add(lowSph, rune, 0.035, 0.035, 0.035, 0.24, 1.36, sz * 0.08));
      body.add(add(boxGeo, rune, 0.02, 0.3, 0.05, 0.33, 0.85, 0));
      for (const sz of [-1, 1]) { body.add(add(dod, stone, 0.15, 0.34, 0.15, 0.08, 0.72, sz * 0.42)); body.add(add(dod, stone, 0.14, 0.12, 0.14, 0.12, 0.4, sz * 0.44)); }
      legs.push(add(dod, stone, 0.13, 0.28, 0.13, 0, 0.24, 0.17), add(dod, stone, 0.13, 0.28, 0.13, 0, 0.24, -0.17));
      const glow = glowSprite(0x7fffe0, 0.18); glow.scale.set(1.4, 2, 1); glow.position.y = 0.8; g.add(glow);
    } else if (kind === "judge") {
      const robe = new THREE.MeshLambertMaterial({ color: 0x14121a, emissive: 0x0a0810 });
      const gold = new THREE.MeshLambertMaterial({ color: 0xe8c25a, emissive: 0x403010 });
      body.add(add(coneGeo, robe, 0.36, 1.1, 0.36, 0, 0.55, 0));
      body.add(add(sphGeo, robe, 0.2, 0.22, 0.2, 0, 1.2, 0));
      body.add(add(boxGeo, gold, 0.06, 0.12, 0.3, 0.17, 1.22, 0));
      for (const sz of [-1, 1]) body.add(add(lowSph, new THREE.MeshBasicMaterial({ color: 0xfff1c0 }), 0.03, 0.03, 0.03, 0.18, 1.25, sz * 0.07));
      body.add(add(boxGeo, gold, 0.04, 0.04, 0.7, 0.1, 1.55, 0));
      for (const sz of [-1, 1]) body.add(add(cylGeo, gold, 0.1, 0.02, 0.1, 0.1, 1.42, sz * 0.33));
      const glow = glowSprite(0xe8c25a, 0.25); glow.scale.set(1.4, 2, 1); glow.position.y = 0.8; g.add(glow);
    } else {
      const skin = new THREE.MeshLambertMaterial({ color: 0x8c8790, emissive: 0x1a1a24 });
      const stitch = new THREE.MeshBasicMaterial({ color: 0x22242c });
      body.add(add(sphGeo, skin, 0.24, 0.32, 0.22, 0, 0.5, 0));
      body.add(add(sphGeo, skin, 0.15, 0.13, 0.14, 0.06, 0.86, 0.04));
      body.add(add(sphGeo, skin, 0.12, 0.1, 0.12, -0.1, 0.72, -0.12));
      body.add(add(boxGeo, stitch, 0.02, 0.32, 0.23, 0.2, 0.52, 0));
      body.add(add(lowSph, new THREE.MeshBasicMaterial({ color: 0xd8f6ff }), 0.03, 0.03, 0.03, 0.18, 0.9, 0.05));
      legs.push(add(cylGeo, skin, 0.05, 0.3, 0.05, 0, 0.15, 0.1), add(cylGeo, skin, 0.05, 0.3, 0.05, 0, 0.15, -0.1));
      const glow = glowSprite(0x8fe6ff, 0.2); glow.scale.set(1.2, 1.4, 1); glow.position.y = 0.5; g.add(glow);
    }
    scene.add(g);
    const bar = document.createElement("div"); bar.className = "rika3d"; bar.innerHTML = `<i style="background:${color}"></i>`; labelsEl.appendChild(bar);
    return { g, arms: [], body, legs, bar, bi: bar.firstChild, beast: kind };
  }
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  function updateRika(r, pos, time, state) {
    let m = rikaMeshes.get(r.id);
    const kind = r.kind || "rika";
    if (!m) { m = kind === "rika" ? makeRika(hexOf(state, r.owner)) : makeBeast(kind, hexOf(state, r.owner)); rikaMeshes.set(r.id, m); }
    m.seen = true;
    if (m.beast) {
      const x = WX(pos.x), y = Math.max(0, WY(pos.y) - 0.3), z = WZ(pos.z || 0);
      const lp = m.last || (m.last = { x, z });
      const sp = Math.hypot(x - lp.x, z - lp.z); lp.x = x; lp.z = z;
      m.g.position.set(x, 0, z);
      const enemy = state.players[r.target] || state.players.find((p) => p.team !== r.team && !p.dead);
      if (enemy) m.g.rotation.y = Math.atan2(WX(enemy.x) - x, WZ(enemy.z || 0) - z) - Math.PI / 2;
      const every = m.beast === "dog" ? 0.9 : m.beast === "judge" ? 1.2 : m.beast === "golem" ? 1.2 : 1.1, lunge = r.attackCooldown > every - 0.25 ? Math.sin((every - r.attackCooldown) / 0.25 * Math.PI) : 0;
      m.body.position.set(lunge * 0.25, Math.abs(Math.sin(time * 0.02)) * Math.min(0.08, sp * 2), 0);
      m.body.rotation.z = m.beast === "husk" ? Math.sin(time * 0.005 + r.id) * 0.15 : -lunge * 0.3;
      m.legs.forEach((l, k) => { l.rotation.z = Math.sin(time * 0.025 + k * Math.PI) * Math.min(0.7, sp * 15); });
      const s = toScreen(x, y + (m.beast === "dog" ? 1.0 : m.beast === "judge" ? 1.9 : m.beast === "golem" ? 1.8 : 1.2), z);
      m.bar.style.display = s.ok ? "" : "none";
      m.bar.style.left = `${s.x}px`; m.bar.style.top = `${s.y}px`;
      m.bi.style.width = `${Math.max(0, r.health) / r.maxHealth * 100}%`;
      return;
    }
    const x = WX(pos.x), y = WY(pos.y) + Math.sin(time * 0.003 + r.id) * 0.05, z = WZ(pos.z || 0);
    m.g.position.set(x, y, z);
    const enemy = state.players[r.target] || state.players.find((p) => p.team !== r.team && !p.dead);
    if (enemy) m.g.rotation.y = Math.atan2(WX(enemy.x) - x, WZ(enemy.z || 0) - z);
    const strike = r.attackCooldown > 0.6 ? 0.25 : 0;
    for (const arm of m.arms) {
      va.set(arm.sx * 0.38, 0.1, 0);
      vb.set(arm.sx * 0.5, -0.2, 0.15 + strike * 1.2);
      vc.set(arm.sx * (0.5 - strike * 0.6), -0.55 + strike * 1.4, 0.2 + strike * 2.6);
      seg(arm.up, va, vb, 0.08); seg(arm.lo, vb, vc, 0.07);
      arm.claw.position.copy(vc); arm.claw.scale.set(0.07, 0.16, 0.07); arm.claw.rotation.x = Math.PI;
    }
    const s = toScreen(x, y + 1.05, z);
    m.bar.style.display = s.ok ? "" : "none";
    m.bar.style.left = `${s.x}px`; m.bar.style.top = `${s.y}px`;
    m.bi.style.width = `${Math.max(0, r.health) / r.maxHealth * 100}%`;
  }

  // ---------- projectiles ----------
  const projMeshes = new Map();
  function makeProjectile(type, empowered) {
    const g = new THREE.Group();
    const add = (geo, mat, sx, sy = sx, sz = sx) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); g.add(m); return m; };
    const glow = (c, s, o = 0.7) => { const sp = glowSprite(c, o); sp.scale.set(s, s, 1); g.add(sp); return sp; };
    let light = { color: 0xffffff, i: 0 };
    if (type === "blue") {
      add(sphGeo, new THREE.MeshBasicMaterial({ color: 0x124bde }), 0.34);
      const r1 = add(new THREE.TorusGeometry(0.5, 0.02, 6, 40), new THREE.MeshBasicMaterial({ color: 0xb7f4ff }), 1);
      const r2 = add(new THREE.TorusGeometry(0.62, 0.015, 6, 40, Math.PI * 1.4), new THREE.MeshBasicMaterial({ color: 0x9cecff }), 1);
      g.userData.spin = [r1, r2];
      glow(0x40bfff, 3.2); light = { color: 0x40a0ff, i: 7 };
    } else if (type === "red") {
      add(sphGeo, new THREE.MeshBasicMaterial({ color: 0xff3449 }), 0.21);
      const tail = add(coneGeo, additive(0xff475c, 0.6), 0.2, 0.65, 0.2); tail.position.x = -0.42; tail.rotation.z = Math.PI / 2;
      glow(0xff334b, 1.8); light = { color: 0xff3a4a, i: 6 };
    } else if (type === "purple") {
      add(sphGeo, new THREE.MeshBasicMaterial({ color: 0x862bdf }), 0.6);
      add(sphGeo, additive(0xf0d7ff, 0.35), 0.72);
      const tail = add(coneGeo, additive(0xb35bff, 0.5), 0.6, 1.8, 0.6); tail.position.x = -1.2; tail.rotation.z = Math.PI / 2;
      g.userData.spin = [add(new THREE.TorusGeometry(0.85, 0.03, 6, 48), additive(0xe2c2ff, 0.7), 1)];
      glow(0xa33aff, 5); light = { color: 0xa33aff, i: 14 };
    } else if (type === "ball") {
      add(sphGeo, new THREE.MeshBasicMaterial({ color: 0xffe581 }), 0.11);
      glow(0xffce50, 0.7); light = { color: 0xffce50, i: 0.8 };
    } else if (type === "sword") {
      add(boxGeo, new THREE.MeshBasicMaterial({ color: empowered ? 0xd7b7ff : 0xffffff }), 0.9, 0.05, 0.08);
      const hilt = add(boxGeo, new THREE.MeshBasicMaterial({ color: 0x2a2433 }), 0.05, 0.18, 0.1); hilt.position.x = -0.42;
      glow(0xd7b7ff, 1.2, 0.5);
    } else if (type === "ember") {
      add(sphGeo, new THREE.MeshBasicMaterial({ color: 0xffb040 }), 0.09);
      const w = add(boxGeo, additive(0xff6a10, 0.8), 0.04, 0.02, 0.32); w.position.x = -0.02;
      glow(0xff6a10, 1.0); light = { color: 0xff7a1a, i: 1.5 };
    } else if (type === "nue") {
      const dark = new THREE.MeshLambertMaterial({ color: 0x0d0f1a, emissive: 0x1a2050 });
      add(sphGeo, dark, 0.22, 0.12, 0.12);
      add(coneGeo, dark, 0.07, 0.2, 0.07).rotation.z = -Math.PI / 2;
      for (const s of [-1, 1]) { const wg = add(boxGeo, dark, 0.26, 0.02, 0.55); wg.position.set(-0.05, 0.04, s * 0.32); wg.rotation.x = s * 0.35; }
      glow(0xbfe0ff, 1.4, 0.6); light = { color: 0x9fd0ff, i: 4 };
    } else if (type === "meteor") {
      add(sphGeo, new THREE.MeshLambertMaterial({ color: 0x3a1a10, emissive: 0x7a2000 }), 0.75);
      add(sphGeo, additive(0xff7a1a, 0.4), 0.92);
      const tail = add(coneGeo, additive(0xff5a10, 0.55), 0.7, 2.6, 0.7); tail.position.x = -1.6; tail.rotation.z = Math.PI / 2;
      glow(0xff6a10, 6); light = { color: 0xff6a10, i: 16 };
    } else if (type === "isomer") {
      const skin = new THREE.MeshLambertMaterial({ color: 0x9a8f98, emissive: 0x2a2030 });
      add(sphGeo, skin, 0.42, 0.36, 0.4);
      for (let k = 0; k < 5; k += 1) { const b = add(sphGeo, skin, 0.18, 0.18, 0.18); b.position.set(rnd(-0.35, 0.35), rnd(-0.3, 0.3), rnd(-0.35, 0.35)); }
      g.userData.spin = [g.children[0]];
      glow(0x8fe6ff, 2, 0.4); light = { color: 0x8fe6ff, i: 3 };
    } else if (type === "rock") {
      add(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x7a7068, emissive: 0x1a1410 }), 0.2);
      g.userData.spin = [g.children[0]];
    } else if (type === "blood") {
      const b = add(cylGeo, new THREE.MeshBasicMaterial({ color: 0xd0102a }), 0.05, 1.6, 0.05); b.rotation.z = Math.PI / 2; b.position.x = -0.6;
      add(sphGeo, new THREE.MeshBasicMaterial({ color: 0xff3a4a }), 0.08);
      glow(0xff1030, 1.2, 0.6); light = { color: 0xff1030, i: 4 };
    } else if (type === "disc") {
      const d = add(new THREE.TorusGeometry(0.22, 0.05, 6, 20), new THREE.MeshBasicMaterial({ color: 0xc0102a }), 1); d.rotation.x = Math.PI / 2;
      g.userData.spin = [d]; glow(0xff1030, 0.8, 0.5); light = { color: 0xff1030, i: 1.5 };
    } else if (type === "gavel") {
      const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a2a, emissive: 0x2a1a08 });
      add(cylGeo, wood, 0.12, 0.34, 0.12).rotation.x = Math.PI / 2;
      const h = add(cylGeo, wood, 0.03, 0.4, 0.03); h.position.x = -0.2; h.rotation.z = Math.PI / 2;
      g.userData.spin = [g.children[0]]; glow(0xffe27a, 1, 0.4); light = { color: 0xffe27a, i: 2 };
    } else if (type === "glitch" || type === "chaosBolt") {
      const big = type === "glitch" ? 0.16 : 0.11;
      g.userData.spin = [add(boxGeo, new THREE.MeshBasicMaterial({ color: 0xff2bd6 }), big), add(boxGeo, additive(0x6ffcff, 0.8), big * 1.4)];
      glow(0xff2bd6, 1.2, 0.6); light = { color: 0xff2bd6, i: 2 }; g.userData.glitch = true;
    } else if (type === "freeze") {
      add(boxGeo, new THREE.MeshBasicMaterial({ color: 0x6ffcff }), 0.26);
      g.userData.spin = [add(new THREE.TorusGeometry(0.34, 0.025, 4, 4), new THREE.MeshBasicMaterial({ color: 0xff2bd6 }), 1)];
      glow(0x6ffcff, 1.8, 0.6); light = { color: 0x6ffcff, i: 4 }; g.userData.glitch = true;
    } else if (type === "chaosOrb") {
      add(sphGeo, new THREE.MeshBasicMaterial({ color: 0x14081e }), 0.32);
      g.userData.spin = [add(new THREE.TorusGeometry(0.45, 0.04, 4, 6), new THREE.MeshBasicMaterial({ color: 0xff2bd6 }), 1), add(new THREE.TorusGeometry(0.4, 0.03, 4, 5), new THREE.MeshBasicMaterial({ color: 0x6ffcff }), 1)];
      glow(0xff2bd6, 2.6, 0.7); light = { color: 0xff2bd6, i: 6 }; g.userData.glitch = true;
    } else if (type === "orb") {
      add(sphGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.16);
      add(sphGeo, additive(0xe8c25a, 0.45), 0.28);
      g.userData.spin = [add(new THREE.TorusGeometry(0.3, 0.015, 6, 32), new THREE.MeshBasicMaterial({ color: 0x7fffe0 }), 1)];
      glow(0xe8c25a, 1.6, 0.6); light = { color: 0xe8c25a, i: 3 };
    } else if (type === "slash" || type === "web") {
      const s = type === "web" ? 0.6 : 1;
      const arc = add(new THREE.TorusGeometry(0.45 * s, 0.035 * s, 6, 24, Math.PI), new THREE.MeshBasicMaterial({ color: type === "web" ? 0xffd0d5 : 0xffffff }), 1); arc.rotation.z = -Math.PI / 2;
      const core = add(new THREE.TorusGeometry(0.38 * s, 0.05 * s, 6, 24, Math.PI), new THREE.MeshBasicMaterial({ color: 0x080a10 }), 1); core.rotation.z = -Math.PI / 2; core.position.x = -0.05;
      g.userData.roll = true;
      glow(type === "web" ? 0xff8090 : 0xffffff, 1.3 * s, 0.35); light = { color: 0xffffff, i: type === "web" ? 0 : 2 };
    } else {
      const body = add(cylGeo, new THREE.MeshBasicMaterial({ color: 0xff6015 }), 0.08, 0.7, 0.08); body.rotation.z = Math.PI / 2; body.position.x = -0.18;
      const head = add(coneGeo, new THREE.MeshBasicMaterial({ color: 0xfff1c1 }), 0.12, 0.3, 0.12); head.rotation.z = -Math.PI / 2; head.position.x = 0.28;
      const core = add(cylGeo, additive(0xffdd77, 0.9), 0.04, 0.75, 0.04); core.rotation.z = Math.PI / 2; core.position.x = -0.12;
      glow(0xff7300, 2.4); light = { color: 0xff7300, i: 9 };
    }
    scene.add(g);
    g.userData.light = light;
    return g;
  }
  const pdir = new THREE.Vector3();
  function updateProjectile(pr, elapsed, time, paused, lights) {
    let g = projMeshes.get(pr.id);
    if (!g) { g = makeProjectile(pr.type, pr.empowered); projMeshes.set(pr.id, g); }
    g.userData.seen = true;
    const x = WX(pr.x + pr.vx * elapsed), y = WY(pr.y + pr.vy * elapsed), z = WZ((pr.z || 0) + (pr.vz || 0) * elapsed);
    g.position.set(x, y, z);
    pdir.set(pr.vx, -pr.vy, pr.vz || 0);
    if (pr.type !== "blue" && pr.type !== "ball" && pr.type !== "isomer" && pr.type !== "rock" && pr.type !== "disc" && pr.type !== "gavel" && pr.type !== "orb" && pr.type !== "freeze" && pr.type !== "chaosOrb" && pdir.lengthSq() > 1) {
      g.quaternion.setFromUnitVectors(XAX, pdir.normalize());
      if (g.userData.roll) g.rotateX(Math.PI / 2);
    }
    if (g.userData.spin) g.userData.spin.forEach((s, k) => { s.rotation.x = time * 0.004 * (k ? -1 : 1); s.rotation.y = time * 0.003; });
    const L = g.userData.light;
    if (L.i > 0) lights.push({ x, y, z, color: L.color, i: L.i });
    if (paused) return;
    pdir.set(pr.vx, -pr.vy, pr.vz || 0).normalize();
    if (pr.type === "fire" && Math.random() < 0.9) spawnP(x - pdir.x * 0.4, y - pdir.y * 0.4, z - pdir.z * 0.4, rnd(-0.5, 0.5), rnd(0, 1), rnd(-0.5, 0.5), 0.35, Math.random() < 0.5 ? 0xff6a00 : 0xffd060, 2);
    if (pr.type === "purple" && Math.random() < 0.9) spawnP(x + rnd(-0.5, 0.5), y + rnd(-0.5, 0.5), z + rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5), 0.5, Math.random() < 0.5 ? 0xb35bff : 0xffffff);
    if (pr.type === "blue" && Math.random() < 0.8) { const a = Math.random() * Math.PI * 2, b = Math.acos(rnd(-1, 1)); const dx = Math.cos(a) * Math.sin(b), dy = Math.cos(b), dz = Math.sin(a) * Math.sin(b); spawnP(x + dx * 1.4, y + dy * 1.4, z + dz * 1.4, -dx * 4, -dy * 4, -dz * 4, 0.3, 0x9cecff); }
    if (pr.type === "red" && Math.random() < 0.6) spawnP(x, y, z, rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5), 0.25, 0xff5060);
    if ((pr.type === "meteor" || pr.type === "ember") && Math.random() < (pr.type === "meteor" ? 1 : 0.5)) spawnP(x + rnd(-0.3, 0.3), y + rnd(-0.3, 0.3), z + rnd(-0.3, 0.3), rnd(-0.6, 0.6), rnd(0, 1.5), rnd(-0.6, 0.6), pr.type === "meteor" ? 0.7 : 0.3, Math.random() < 0.5 ? 0xff6a00 : 0x3a3030, 0);
    if ((pr.type === "blood" || pr.type === "disc") && Math.random() < 0.7) spawnP(x, y, z, rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(-0.3, 0.3), 0.25, 0xb0001a, -3);
    if (g.userData.glitch) { g.visible = Math.random() > 0.12; if (Math.random() < 0.6) spawnP(x + rnd(-0.15, 0.15), y + rnd(-0.15, 0.15), z + rnd(-0.15, 0.15), 0, 0, 0, 0.12, Math.random() < 0.5 ? 0xff2bd6 : 0x6ffcff, 0, 0); }
    if (pr.type === "orb" && Math.random() < 0.6) spawnP(x, y, z, rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(-0.3, 0.3), 0.35, Math.random() < 0.5 ? 0xe8c25a : 0xffffff);
    if (pr.type === "nue" && Math.random() < 0.5) spawnP(x, y, z, rnd(-0.8, 0.8), rnd(-0.8, 0.8), rnd(-0.8, 0.8), 0.15, 0xd8ecff);
    if ((pr.type === "slash" || pr.type === "web") && Math.random() < 0.4) spawnP(x, y, z, rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(-0.3, 0.3), 0.2, 0xffffff);
  }

  // ---------- the gods' world changes ----------
  const godFx = new THREE.Group(); scene.add(godFx);
  const wallMeshes = new Map(), hazMeshes = new Map(), markMeshes = new Map();
  function makeWall() {
    const g = new THREE.Group();
    const face = new THREE.Mesh(boxGeo, additive(0xff2bd6, 0.32)); g.add(face);
    const core = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ color: 0x14081e, transparent: true, opacity: 0.55, depthWrite: false })); g.add(core);
    const top = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ color: 0x6ffcff })); g.add(top);
    godFx.add(g);
    return { g, face, core, top };
  }
  function makeHazard() {
    const g = new THREE.Group();
    const warn = new THREE.Mesh(boxGeo, additive(0xff2b5a, 0.6)); g.add(warn);
    const beam = new THREE.Mesh(boxGeo, additive(0xff2bd6, 0.18)); g.add(beam);
    const core = new THREE.Mesh(cylGeo, additive(0xffd0f6, 0.95)); core.rotation.z = Math.PI / 2; g.add(core);
    godFx.add(g);
    return { g, warn, beam, core };
  }
  function makeMark() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(ringGeo, additive(0xe8c25a, 0.8)); ring.rotation.x = -Math.PI / 2; ring.scale.setScalar(0.45); g.add(ring);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), additive(0x7fffe0, 0.25)); col.scale.set(0.3, 1.4, 0.3); col.position.y = 0.7; g.add(col);
    godFx.add(g);
    return { g, ring, col };
  }
  // the four arena pieces (shown while the chaos domain keeps the arena broken) and the abyss below them
  const pieces = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([qx, qz]) => {
    const g = new THREE.Group();
    const thC = Math.atan2(qx, qz) - Math.PI / 4;      // CylinderGeometry: x = sin θ, z = cos θ
    const thF = Math.atan2(-qz, qx) - Math.PI / 4;     // CircleGeometry rotated flat: x = cos θ, z = -sin θ
    const side = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 0.25, ARENA_R + 0.45, 0.34, 24, 1, false, thC, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x1b2a42 }));
    side.position.y = -0.17; g.add(side);
    const top = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 0.25, 24, thF, Math.PI / 2), new THREE.MeshLambertMaterial({ map: floorTex }));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.002; g.add(top);
    const rimM = new THREE.MeshBasicMaterial({ color: 0xff2bd6 });
    for (const [ax, az] of [[qx, 0], [0, qz]]) { // glowing broken edges along the two straight sides
      const e = new THREE.Mesh(boxGeo, rimM);
      e.scale.set(ax ? ARENA_R : 0.04, 0.05, az ? ARENA_R : 0.04);
      e.position.set(ax * ARENA_R / 2, 0.01, az * ARENA_R / 2); g.add(e);
    }
    godFx.add(g);
    return { g, qx, qz };
  });
  const abyss = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 1.5, 48), new THREE.MeshBasicMaterial({ color: 0x0a0214 }));
  abyss.rotation.x = -Math.PI / 2; abyss.position.y = -3; godFx.add(abyss);
  const abyssGlow = glowSprite(0xff2bd6, 0.35); abyssGlow.scale.set(10, 10, 1); abyssGlow.position.y = -2.8; godFx.add(abyssGlow);
  let splitShown = false;
  function updateGodFx(state, time, dt, paused) {
    const fighting = state?.phase === "fighting" || state?.phase === "roundOver";
    // broken arena
    const off = fighting ? (state.split?.off || 0) : 0, split = off > 0.5;
    splitShown = split;
    floor.visible = platform.visible = edge.visible = !split;
    abyss.visible = abyssGlow.visible = split;
    for (const pc of pieces) {
      pc.g.visible = split;
      if (split) {
        const k = window.StickSim.TUNING.split.pieces[pc.qx + "," + pc.qz], f = off / window.StickSim.TUNING.split.off;
        pc.g.position.set(pc.qx * off / Math.SQRT2 * U, k.up * f * U, pc.qz * off / Math.SQRT2 * U);
        pc.g.rotation.set(-Math.atan(k.kz * f), 0, Math.atan(k.kx * f));
      }
    }
    if (split && !paused && Math.random() < 0.5) { const a = Math.random() * Math.PI * 2, r = rnd(0, ARENA_R); spawnP(Math.cos(a) * r, -2.5, Math.sin(a) * r, 0, rnd(1, 3), 0, 1, Math.random() < 0.5 ? 0xff2bd6 : 0x6ffcff, -1, 0.99); }
    // walls
    for (const m of wallMeshes.values()) m.seen = false;
    for (const w of (fighting && state.walls) || []) {
      let m = wallMeshes.get(w.id);
      if (!m) { m = makeWall(); wallMeshes.set(w.id, m); }
      m.seen = true;
      const x1 = WX(w.x1), z1 = WZ(w.z1), x2 = WX(w.x2), z2 = WZ(w.z2), len = Math.hypot(x2 - x1, z2 - z1), h = w.h * U;
      m.g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
      m.g.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      const fade = Math.min(1, w.life / 0.5), flick = Math.random() < 0.06 ? 0.3 : 1;
      m.face.scale.set(len, h, 0.26); m.face.position.y = h / 2; m.face.material.opacity = 0.32 * fade * flick;
      m.core.scale.set(len * 0.98, h * 0.98, 0.1); m.core.position.y = h / 2; m.core.material.opacity = 0.55 * fade;
      m.top.scale.set(len, 0.04, 0.05); m.top.position.y = h;
    }
    for (const [id, m] of wallMeshes) if (!m.seen) { godFx.remove(m.g); wallMeshes.delete(id); burst(m.g.position.x, 1, m.g.position.z, 20, 0xff2bd6, 3, 0.4); }
    // stray lasers of the chaos domain: a red warning line, then a burning sheet
    for (const m of hazMeshes.values()) m.seen = false;
    for (const h of (fighting && state.hazards) || []) {
      let m = hazMeshes.get(h.id);
      if (!m) { m = makeHazard(); hazMeshes.set(h.id, m); }
      m.seen = true;
      const x1 = WX(h.x1), z1 = WZ(h.z1), x2 = WX(h.x2), z2 = WZ(h.z2), len = Math.hypot(x2 - x1, z2 - z1);
      m.g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
      m.g.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      const firing = h.warn <= 0;
      m.warn.visible = !firing; m.beam.visible = m.core.visible = firing;
      if (!firing) { m.warn.scale.set(len, 0.02, 0.06 + (1 - h.warn / 0.6) * 0.5); m.warn.position.y = 0.03; m.warn.material.opacity = 0.35 + 0.35 * Math.abs(Math.sin(time * 0.03)); }
      else { m.beam.scale.set(len, 3.2, 0.3); m.beam.position.y = 1.6; m.core.scale.set(0.09, len, 0.09); m.core.position.y = 0.9; }
    }
    for (const [id, m] of hazMeshes) if (!m.seen) { godFx.remove(m.g); hazMeshes.delete(id); }
    // the balance god's marked place
    for (const m of markMeshes.values()) m.seen = false;
    (fighting ? state.players : []).forEach((p, i) => {
      if (!p.markOn || p.dead) return;
      let m = markMeshes.get(i);
      if (!m) { m = makeMark(); markMeshes.set(i, m); }
      m.seen = true;
      m.g.position.set(WX(p.markX), Math.max(0, WY(p.markY)), WZ(p.markZ || 0));
      m.ring.rotation.z = time * 0.002; m.col.material.opacity = 0.18 + Math.sin(time * 0.004) * 0.08;
      m.ring.material.color.set(TEAM_COL[p.team % 4]);
    });
    for (const [id, m] of markMeshes) if (!m.seen) { godFx.remove(m.g); markMeshes.delete(id); }
  }

  // ---------- domains ----------
  const labelTex = (text, color) => canvasTexture(256, 128, (g, w, h) => { g.font = "900 96px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 20; g.fillText(text, w / 2, h / 2); });
  const DCFG = {
    duelist: { wall: 0x14060a, edge: 0xff5a6a, floor: 0x2a0710 },
    gojo: { wall: 0x07041c, edge: 0xb7a4ff, floor: 0x120a35 },
    yuta: { wall: 0x1b1426, edge: 0xdbcaed, floor: 0x231a30 },
    hakari: { wall: 0x2a0b26, edge: 0xff85ca, floor: 0x3a1031 },
    itadori: { wall: 0x161018, edge: 0xff6040, floor: 0x24141a },
    megumi: { wall: 0x020206, edge: 0x4a5cff, floor: 0x04040a },
    jogo: { wall: 0x1c0700, edge: 0xff7a1a, floor: 0x3a1000 },
    mahito: { wall: 0x0c1218, edge: 0x9fd8ff, floor: 0x18222c },
    todo: { wall: 0x1a1206, edge: 0xffb84a, floor: 0x2a1c08 },
    nanami: { wall: 0x14140e, edge: 0xffd75a, floor: 0x22221a },
    choso: { wall: 0x160206, edge: 0xd0102a, floor: 0x2a0008 },
    higuruma: { wall: 0x0a0a10, edge: 0xe8c25a, floor: 0x16141c },
    chaos: { wall: 0x06020c, edge: 0xff2bd6, floor: 0x10041a },
    balance: { wall: 0x1a1a22, edge: 0xe8c25a, floor: 0x2a2a30 },
  };
  const DOME_R = 9.2;
  class DomainVis {
    constructor(classId) {
      this.classId = classId;
      // up to 3 clipping planes: the domain's cell when 2–4 domains share the arena
      this.planes = [0, 1, 2].map(() => new THREE.Plane(new THREE.Vector3(1, 0, 0), 1000));
      this.plane = this.planes[0];
      const g = this.group = new THREE.Group();
      g.visible = false; scene.add(g);
      const cfg = DCFG[classId];
      const M = (m) => { m.clippingPlanes = this.planes; m.fog = false; return m; };
      const R = DOME_R;
      g.add(new THREE.Mesh(new THREE.SphereGeometry(R, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2), M(new THREE.MeshBasicMaterial({ color: cfg.wall, side: THREE.BackSide }))));
      for (const hh of [0.25, 0.5, 0.75]) {
        const lat = new THREE.Mesh(new THREE.TorusGeometry(R * Math.cos(Math.asin(hh)), 0.02, 4, 96), M(new THREE.MeshBasicMaterial({ color: cfg.edge, transparent: true, opacity: 0.25 })));
        lat.rotation.x = Math.PI / 2; lat.position.y = R * hh; g.add(lat);
      }
      const fl = new THREE.Mesh(new THREE.CircleGeometry(R, 48), M(new THREE.MeshBasicMaterial({ color: cfg.floor, transparent: true, opacity: 0.8 })));
      fl.rotation.x = -Math.PI / 2; fl.position.y = 0.008; g.add(fl); this.fl = fl;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.06, 6, 96), M(new THREE.MeshBasicMaterial({ color: cfg.edge })));
      rim.rotation.x = Math.PI / 2; g.add(rim);
      this.cuts = [];
      if (classId === "duelist") {
        for (let k = 0; k < 6; k += 1) {
          const rib = new THREE.Mesh(new THREE.TorusGeometry(1.4 + k * 0.45, 0.07, 6, 24, Math.PI), M(new THREE.MeshLambertMaterial({ color: 0xd8cfc6, emissive: 0x3a1010 })));
          rib.position.set(0, 0, -7.4 + k * 0.2); rib.scale.set(1.4, 1.1 + k * 0.08, 1); g.add(rib);
        }
        const altar = new THREE.Mesh(boxGeo, M(new THREE.MeshLambertMaterial({ color: 0x2a0c12, emissive: 0x200408 })));
        altar.scale.set(3, 1.1, 1.2); altar.position.set(0, 0.55, -7.2); g.add(altar);
        for (let k = 0; k < 22; k += 1) { const c = new THREE.Mesh(planeGeo, M(additive(k % 2 ? 0xfff3f0 : 0xff9ca6, 1))); g.add(c); this.cuts.push(c); }
      } else if (classId === "gojo") {
        const pts = [];
        for (let k = 0; k < 1100; k += 1) { const u = Math.random() * Math.PI * 2, w = Math.acos(Math.random()), r = rnd(3, 9); pts.push(Math.cos(u) * Math.sin(w) * r, Math.cos(w) * r, Math.sin(u) * Math.sin(w) * r); }
        this.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)),
          M(new THREE.PointsMaterial({ color: 0xd5ccff, size: 0.13, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
        g.add(this.stars);
        for (const [x, z] of [[0, -8], [0, 8], [-8, 0], [8, 0]]) {
          const neb = new THREE.Mesh(planeGeo, M(new THREE.MeshBasicMaterial({ map: glowTex, color: 0x5b3cff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })));
          neb.scale.set(14, 7, 1); neb.position.set(x, 3.2, z); neb.lookAt(0, 3.2, 0); g.add(neb);
        }
      } else if (classId === "yuta") {
        const swords = new THREE.InstancedMesh(boxGeo, M(new THREE.MeshLambertMaterial({ color: 0xcfd3e6, emissive: 0x3a2c55 })), 70);
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(0.05, 1.1, 0.12);
        for (let k = 0; k < 70; k += 1) {
          const a = Math.random() * Math.PI * 2, r = rnd(ARENA_R + 0.6, R - 0.6);
          p.set(Math.cos(a) * r, 0.4, Math.sin(a) * r);
          e.set(rnd(-0.35, 0.35), rnd(0, Math.PI), rnd(-0.4, 0.4)); q.setFromEuler(e);
          m.compose(p, q, s); swords.setMatrixAt(k, m);
        }
        g.add(swords);
        const moonD = new THREE.Mesh(new THREE.CircleGeometry(1.6, 32), M(new THREE.MeshBasicMaterial({ color: 0xf3e6ff })));
        moonD.position.set(-3.5, 6, -7.4); moonD.lookAt(0, 3, 0); g.add(moonD);
      } else if (classId === "hakari") {
        this.sevens = [];
        const tex = labelTex("777", "#ff77bd");
        for (let k = 0; k < 6; k += 1) {
          const a = (k / 6) * Math.PI * 2;
          const sp = new THREE.Mesh(planeGeo, M(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
          sp.scale.set(2.6, 1.3, 1); sp.position.set(Math.cos(a) * 8, 4.2, Math.sin(a) * 8); sp.lookAt(0, 4.2, 0); g.add(sp); this.sevens.push(sp);
        }
        this.bulbs = new THREE.InstancedMesh(lowSph, M(new THREE.MeshBasicMaterial({ color: 0xffffff })), 60);
        const m = new THREE.Matrix4();
        for (let k = 0; k < 60; k += 1) {
          const a = (k / 60) * Math.PI * 2;
          m.makeScale(0.1, 0.1, 0.1).setPosition(Math.cos(a) * (R - 0.4), 0.15, Math.sin(a) * (R - 0.4));
          this.bulbs.setMatrixAt(k, m); this.bulbs.setColorAt(k, new THREE.Color(0xffcf57));
        }
        g.add(this.bulbs);
        const reelTex = canvasTexture(512, 96, (c, w, h) => { c.fillStyle = "#f8f0e0"; c.fillRect(0, 0, w, h); c.font = "900 64px system-ui"; c.textAlign = "center"; c.textBaseline = "middle"; for (let k = 0; k < 8; k += 1) { c.save(); c.translate(32 + k * 64, h / 2); c.rotate(Math.PI / 2); c.fillStyle = k % 2 ? "#d12a6a" : "#1c1430"; c.fillText(k % 3 ? "7" : "★", 0, 0); c.restore(); } });
        reelTex.wrapS = THREE.RepeatWrapping;
        this.reels = [-1, 0, 1].map((k) => {
          const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.8, 24, 1, true), M(new THREE.MeshBasicMaterial({ map: reelTex })));
          reel.rotation.z = Math.PI / 2; reel.position.set(k * 0.95, 2.4, -7.6); g.add(reel); return reel;
        });
        const frame = new THREE.Mesh(boxGeo, M(new THREE.MeshLambertMaterial({ color: 0x3a1031, emissive: 0x2a0820 })));
        frame.scale.set(3.4, 1.8, 0.4); frame.position.set(0, 2.4, -8.0); g.add(frame);
      } else if (classId === "itadori") {
        // a quiet town around the arena: blocks of buildings with lit windows
        const bmat = M(new THREE.MeshLambertMaterial({ color: 0x2a2230, emissive: 0x120a10 }));
        const win = M(new THREE.MeshBasicMaterial({ color: 0xffc27a }));
        for (let k = 0; k < 16; k += 1) {
          const a = (k / 16) * Math.PI * 2 + 0.1, r = R - 1.3, h = rnd(1.5, 4.2);
          const b = new THREE.Mesh(boxGeo, bmat); b.scale.set(rnd(1.2, 2), h, 1.2); b.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); b.lookAt(0, h / 2, 0); g.add(b);
          for (let w = 0; w < 3; w += 1) { const wi = new THREE.Mesh(planeGeo, win); wi.scale.set(0.25, 0.3, 1); wi.position.set(Math.cos(a) * (r - 0.62), 0.7 + w * 0.9, Math.sin(a) * (r - 0.62)); wi.lookAt(0, wi.position.y, 0); if (h > wi.position.y + 0.3) g.add(wi); }
        }
        this.sparks = true;
      } else if (classId === "megumi") {
        // liquid shadows: dark spikes rising out of the floor
        this.spikes = new THREE.InstancedMesh(coneGeo, M(new THREE.MeshLambertMaterial({ color: 0x05050c, emissive: 0x0a1040 })), 40);
        this.spikeData = Array.from({ length: 40 }, () => ({ a: Math.random() * Math.PI * 2, r: rnd(ARENA_R + 0.4, R - 0.5), h: rnd(0.8, 2.6), ph: Math.random() * 6 }));
        g.add(this.spikes);
      } else if (classId === "jogo") {
        // inside a volcano: rock cones and lava light
        const rock = M(new THREE.MeshLambertMaterial({ color: 0x2a1a14, emissive: 0x401000 }));
        for (let k = 0; k < 18; k += 1) {
          const a = (k / 18) * Math.PI * 2, r = R - rnd(0.6, 1.8), h = rnd(1.5, 4.5);
          const c = new THREE.Mesh(coneGeo, rock); c.scale.set(rnd(0.8, 1.5), h, rnd(0.8, 1.5)); c.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); g.add(c);
        }
        const lava = new THREE.Mesh(new THREE.RingGeometry(ARENA_R + 0.3, R - 0.2, 48), M(new THREE.MeshBasicMaterial({ color: 0xff5a10, transparent: true, opacity: 0.85 })));
        lava.rotation.x = -Math.PI / 2; lava.position.y = 0.02; g.add(lava); this.lava = lava;
      } else if (classId === "todo" || classId === "nanami") {
        // Todo: a concert hall with stage pillars · Nanami: an office block with grey pillars
        const pillar = M(new THREE.MeshLambertMaterial({ color: classId === "todo" ? 0x3a2a10 : 0x4a4a44, emissive: classId === "todo" ? 0x201000 : 0x101010 }));
        for (let k = 0; k < 12; k += 1) {
          const a = (k / 12) * Math.PI * 2, r = R - 1.1, h = rnd(3.5, 6);
          const c = new THREE.Mesh(boxGeo, pillar); c.scale.set(0.7, h, 0.7); c.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); g.add(c);
        }
      } else if (classId === "choso") {
        const blood = new THREE.Mesh(new THREE.RingGeometry(ARENA_R + 0.3, R - 0.2, 48), M(new THREE.MeshBasicMaterial({ color: 0x8a0010, transparent: true, opacity: 0.85 })));
        blood.rotation.x = -Math.PI / 2; blood.position.y = 0.02; g.add(blood); this.lava = blood;
      } else if (classId === "higuruma") {
        // a courtroom: the judge's bench, two lecterns and the scales
        const wood = M(new THREE.MeshLambertMaterial({ color: 0x3a2414, emissive: 0x140a04 }));
        const bench = new THREE.Mesh(boxGeo, wood); bench.scale.set(5, 2, 1.2); bench.position.set(0, 1, -7.6); g.add(bench);
        for (const sx of [-1, 1]) { const l = new THREE.Mesh(boxGeo, wood); l.scale.set(1.2, 1.2, 0.8); l.position.set(sx * 5.5, 0.6, -5.5); g.add(l); }
        const tex = labelTex("⚖", "#e8c25a");
        const sc = new THREE.Mesh(planeGeo, M(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
        sc.scale.set(4, 2, 1); sc.position.set(0, 4.2, -7.9); g.add(sc);
      } else if (classId === "chaos") {
        // a broken screen: floating glitch blocks in magenta and cyan
        this.blocks = new THREE.InstancedMesh(boxGeo, M(new THREE.MeshBasicMaterial({ color: 0xffffff })), 50);
        this.blockData = Array.from({ length: 50 }, (_, k) => ({ a: Math.random() * Math.PI * 2, r: rnd(ARENA_R + 0.8, R - 0.6), y: rnd(0.3, 6), s: rnd(0.3, 1.2), c: k % 2 ? 0xff2bd6 : 0x6ffcff }));
        this.blockData.forEach((d, k) => this.blocks.setColorAt(k, new THREE.Color(d.c)));
        g.add(this.blocks);
        const tex = labelTex("ERR", "#ff2bd6");
        for (let k = 0; k < 4; k += 1) {
          const a = (k / 4) * Math.PI * 2 + 0.4;
          const sp = new THREE.Mesh(planeGeo, M(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
          sp.scale.set(3, 1.5, 1); sp.position.set(Math.cos(a) * 8, 4.5, Math.sin(a) * 8); sp.lookAt(0, 4.5, 0); g.add(sp);
        }
      } else if (classId === "balance") {
        // a calm temple: stone pillars and the sign of balance above
        const stoneM = M(new THREE.MeshLambertMaterial({ color: 0xb8b2a4, emissive: 0x2a2820 }));
        for (let k = 0; k < 8; k += 1) {
          const a = (k / 8) * Math.PI * 2, r = R - 1.2;
          const c = new THREE.Mesh(cylGeo, stoneM); c.scale.set(0.45, 5.5, 0.45); c.position.set(Math.cos(a) * r, 2.75, Math.sin(a) * r); g.add(c);
        }
        const tex = labelTex("☯", "#e8c25a");
        const sg = new THREE.Mesh(planeGeo, M(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
        sg.scale.set(6, 3, 1); sg.position.set(0, 6.5, 0); sg.rotation.x = Math.PI / 2; g.add(sg); this.sign = sg;
      } else if (classId === "mahito") {
        // inside a giant palm: huge fingers arching over the arena
        const skin = M(new THREE.MeshLambertMaterial({ color: 0x6c7686, emissive: 0x141a24 }));
        for (let k = 0; k < 5; k += 1) {
          const a = -0.9 + k * 0.45;
          const f = new THREE.Mesh(cylGeo, skin); f.scale.set(0.9, 7, 0.9);
          f.position.set(Math.sin(a) * (R - 2.2), 3.6, -Math.cos(a) * (R - 2.2));
          f.lookAt(0, 9, 0); f.rotateX(Math.PI / 2); g.add(f);
        }
        const stitchM = M(new THREE.MeshBasicMaterial({ color: 0x9fd8ff }));
        for (let k = 0; k < 24; k += 1) { const a = (k / 24) * Math.PI * 2; const st = new THREE.Mesh(boxGeo, stitchM); st.scale.set(0.05, 0.05, 0.7); st.position.set(Math.cos(a) * (R - 0.3), 0.05, Math.sin(a) * (R - 0.3)); st.rotation.y = -a; g.add(st); }
      }
      this.scale = 0;
    }
    clip(normal, constant) {
      this.planes[0].normal.copy(normal); this.planes[0].constant = constant;
      for (let k = 1; k < 3; k += 1) { this.planes[k].normal.set(1, 0, 0); this.planes[k].constant = 1000; }
    }
    // cell of centre k among several domain centres (Voronoi: closer to my caster than to the others)
    cell(centres, k) {
      let n = 0;
      for (let j = 0; j < centres.length && n < 3; j += 1) {
        if (j === k) continue;
        const A = centres[k], B = centres[j];
        tv.set(B.x - A.x, 0, B.z - A.z); if (tv.lengthSq() < 1e-4) tv.set(Math.cos(j + k), 0, Math.sin(j + k)); tv.normalize();
        const c = tv.x * (A.x + B.x) / 2 + tv.z * (A.z + B.z) / 2;
        this.planes[n].normal.set(-tv.x, 0, -tv.z); this.planes[n].constant = c; n += 1;
      }
      for (; n < 3; n += 1) { this.planes[n].normal.set(1, 0, 0); this.planes[n].constant = 1000; }
    }
    update(dt, time, vtime, target) {
      this.scale = Math.min(1, this.scale + dt * 2.4);
      const s = 1 - Math.pow(1 - this.scale, 3);
      this.group.scale.set(s, s, s);
      if (this.classId === "duelist") {
        const cycle = vtime * 3, tick = Math.floor(cycle), prog = cycle - tick;
        this.cuts.forEach((c, i) => {
          const seed = tick * 31 + i * 19;
          const r = (n) => { const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
          const a = r(1) * Math.PI * 2, rr = 2 + r(5) * 6.5;
          c.position.set(Math.cos(a) * rr, 0.4 + r(2) * 5, Math.sin(a) * rr);
          c.quaternion.copy(camera.quaternion).multiply(tq.setFromAxisAngle(ZAX, r(4) * Math.PI * 2));
          c.scale.set((0.5 + r(3) * 1.2) * Math.min(1, prog * 5), 0.045, 1);
          c.material.opacity = Math.sin(prog * Math.PI) * 0.9;
        });
        if (Math.random() < 0.5) { const a = Math.random() * Math.PI * 2, r = rnd(0, 8); spawnP(Math.cos(a) * r, 0.1, Math.sin(a) * r, rnd(-0.2, 0.2), rnd(0.6, 1.4), rnd(-0.2, 0.2), 1.6, 0xff4a3a, 0, 0.98); }
      } else if (this.classId === "gojo") {
        this.stars.rotation.y = time * 0.00005;
        if (target && Math.random() < 0.95) {
          const a = Math.random() * Math.PI * 2, b = rnd(-0.6, 0.9), d = rnd(3, 6);
          const sx = target.x + Math.cos(a) * Math.cos(b) * d, sy = Math.max(0.2, target.y + Math.sin(b) * d), sz = target.z + Math.sin(a) * Math.cos(b) * d;
          spawnP(sx, sy, sz, (target.x - sx) * 2.2, (target.y - sy) * 2.2, (target.z - sz) * 2.2, 0.45, Math.random() < 0.5 ? 0xffffff : 0xa994ff, 0, 1);
        }
      } else if (this.classId === "megumi") {
        const m = new THREE.Matrix4(), q = new THREE.Quaternion();
        this.spikeData.forEach((d, k) => {
          const h = d.h * (0.6 + 0.4 * Math.sin(vtime * 1.5 + d.ph));
          m.compose(tv.set(Math.cos(d.a) * d.r, h / 2, Math.sin(d.a) * d.r), q, new THREE.Vector3(0.22, h, 0.22));
          this.spikes.setMatrixAt(k, m);
        });
        this.spikes.instanceMatrix.needsUpdate = true;
        if (Math.random() < 0.5) { const a = Math.random() * Math.PI * 2, r = rnd(0, 7); spawnP(Math.cos(a) * r, 0.05, Math.sin(a) * r, 0, rnd(0.2, 0.6), 0, 1.2, 0x05050c, 0, 0.97); }
      } else if (this.classId === "choso") {
        this.lava.material.opacity = 0.75 + Math.sin(vtime * 2) * 0.1;
        if (Math.random() < 0.5) { const a = Math.random() * Math.PI * 2, r = rnd(1, 8); spawnP(Math.cos(a) * r, rnd(2, 5), Math.sin(a) * r, 0, -2, 0, 1.2, 0xb0001a, 3, 0.99); }
      } else if (this.classId === "todo" || this.classId === "nanami" || this.classId === "higuruma") {
        if (Math.random() < 0.35) { const a = Math.random() * Math.PI * 2, r = rnd(1, 7); spawnP(Math.cos(a) * r, rnd(0.2, 3), Math.sin(a) * r, 0, rnd(0.1, 0.4), 0, 1.5, AWAKE[this.classId].glow, 0, 0.98); }
      } else if (this.classId === "jogo") {
        this.lava.material.opacity = 0.7 + Math.sin(vtime * 3) * 0.15;
        if (Math.random() < 0.8) { const a = Math.random() * Math.PI * 2, r = rnd(6.2, 8.8); spawnP(Math.cos(a) * r, 0.1, Math.sin(a) * r, rnd(-0.3, 0.3), rnd(1.5, 3.5), rnd(-0.3, 0.3), 1.2, Math.random() < 0.6 ? 0xff7a1a : 0xffd060, 1.5, 0.98); }
      } else if (this.classId === "itadori") {
        if (Math.random() < 0.3) { const a = Math.random() * Math.PI * 2, r = rnd(1, 7); spawnP(Math.cos(a) * r, rnd(0.2, 3), Math.sin(a) * r, 0, rnd(0.1, 0.4), 0, 1.5, 0xff9070, 0, 0.98); }
      } else if (this.classId === "mahito") {
        if (Math.random() < 0.4) { const a = Math.random() * Math.PI * 2, r = rnd(1, 8); spawnP(Math.cos(a) * r, rnd(0.2, 4), Math.sin(a) * r, 0, rnd(-0.2, 0.2), 0, 1.4, 0x9fd8ff, 0, 0.98); }
      } else if (this.classId === "chaos") {
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
        const tick = Math.floor(vtime * 8);
        this.blockData.forEach((d, k) => {
          const jit = (tick + k) % 7 === 0 ? 0.4 : 0;
          e.set(0, d.a + vtime * 0.2, 0); q.setFromEuler(e);
          m.compose(tv.set(Math.cos(d.a + vtime * 0.05) * d.r + jit, d.y + Math.sin(vtime + k) * 0.2, Math.sin(d.a + vtime * 0.05) * d.r), q, new THREE.Vector3(d.s, d.s * 0.4, d.s * 0.1));
          this.blocks.setMatrixAt(k, m);
        });
        this.blocks.instanceMatrix.needsUpdate = true;
        if (Math.random() < 0.6) { const a = Math.random() * Math.PI * 2, r = rnd(1, 8); spawnP(Math.cos(a) * r, rnd(0.2, 4), Math.sin(a) * r, 0, 0, 0, 0.15, Math.random() < 0.5 ? 0xff2bd6 : 0x6ffcff, 0, 0); }
      } else if (this.classId === "balance") {
        this.sign.rotation.z = vtime * 0.4;
        if (Math.random() < 0.5) { const a = Math.random() * Math.PI * 2, r = rnd(1, 8); spawnP(Math.cos(a) * r, rnd(0.1, 0.5), Math.sin(a) * r, 0, rnd(0.3, 0.8), 0, 1.6, Math.random() < 0.5 ? 0xe8c25a : 0xffffff, 0, 0.99); }
      } else if (this.classId === "hakari") {
        this.sevens.forEach((sp, k) => { sp.position.y = 4.2 + Math.sin(vtime * 2 + k) * 0.15; });
        this.reels.forEach((r, k) => { r.rotation.x = vtime * (6 + k * 1.7); });
        const blink = Math.floor(vtime * 6);
        for (let k = 0; k < 60; k += 1) this.bulbs.setColorAt(k, tmpCol.set((k + blink) % 3 ? 0xffcf57 : 0xff4fae));
        this.bulbs.instanceColor.needsUpdate = true;
      }
    }
  }
  const domainVis = new Map();
  function getVis(classId, slot) {
    const key = `${classId}:${slot}`;
    if (!domainVis.has(key)) domainVis.set(key, new DomainVis(classId));
    return domainVis.get(key);
  }

  // ---------- camera ----------
  const cam = { yaw: 0, pitch: 0.18, pos: new THREE.Vector3(0, 4, 11), look: new THREE.Vector3(0, 1, 0), shake: 0, flash: 0, flashColor: "#fff", ready: false, fovKick: 0, hurt: 0 };
  const opts = { lockOn: true, sens: 1, mouseLook: false };
  let lastPhase = "";
  const camF = new THREE.Vector3(), camR = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
  function mouseMove(dx, dy) {
    cam.yaw += dx * 0.0026 * opts.sens;
    cam.pitch = clamp(cam.pitch + dy * 0.0022 * opts.sens, -0.55, 0.95);
  }
  function touchLook(dx, dy) { cam.yaw += dx * 0.006; cam.pitch = clamp(cam.pitch + dy * 0.004, -0.3, 0.8); }

  const aimOut = new THREE.Vector3(), enemyC = new THREE.Vector3(), shoulder = new THREE.Vector3(), rayHit = new THREE.Vector3(), P0 = new THREE.Vector3(), F0 = new THREE.Vector3();
  const worldOf = (pos, out) => out.set(WX(pos.x), WY(pos.y), WZ(pos.z || 0));
  // returns { aim:[x,y,z] sim-space, yaw } for the local player
  function updateCamera(dt, o, pos, enclosed) {
    const state = o.state;
    const res = { aim: null, yaw: cam.yaw, onTarget: false };
    const inMatch = state && o.mode !== "menu";
    if (!inMatch) {
      const t = performance.now() * 0.00008;
      wantPos.set(Math.cos(t) * 10.5, 4.2, Math.sin(t) * 10.5);
      wantLook.set(0, 1.0, 0);
      cam.pos.lerp(wantPos, 1 - Math.exp(-dt * 2));
      cam.look.lerp(wantLook, 1 - Math.exp(-dt * 2));
      camera.position.copy(cam.pos); camera.lookAt(cam.look);
      crossEl.style.display = lockEl.style.display = "none";
      return res;
    }
    const me = o.me, meP = state.players[me];
    const playing = meP && !meP.dead && o.camMode === "player";
    const dom = state.domain;
    const casterIdx = dom?.type === "casting" ? dom.casts.find((c) => !c.impacted)?.player ?? null : null;
    if (state.phase !== lastPhase && state.phase === "countdown") cam.ready = false;
    if (playing) {
      worldOf(pos[me], P0);
      const tgt = state.players[o.lock];
      const hasT = tgt && !tgt.dead && tgt.team !== meP.team;
      if (hasT) { worldOf(pos[o.lock], F0); enemyC.set(F0.x, F0.y + 0.7, F0.z); }
      const lockActive = hasT && (opts.lockOn || touchMode || !opts.mouseLook);
      if (state.phase !== lastPhase && state.phase === "countdown") {
        cam.yaw = hasT ? Math.atan2(F0.z - P0.z, F0.x - P0.x) : Math.atan2(-P0.z, -P0.x); cam.pitch = 0.18;
      }
      if (lockActive) {
        const want = Math.atan2(F0.z - P0.z, F0.x - P0.x);
        let d = want - cam.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        cam.yaw += d * (1 - Math.exp(-dt * 6));
        if (!opts.mouseLook && !touchMode) cam.pitch += (0.16 - cam.pitch) * (1 - Math.exp(-dt * 3));
      }
      camF.set(Math.cos(cam.pitch) * Math.cos(cam.yaw), -Math.sin(cam.pitch), Math.cos(cam.pitch) * Math.sin(cam.yaw));
      camR.set(-Math.sin(cam.yaw), 0, Math.cos(cam.yaw));
      if (casterIdx !== null && pos[casterIdx]) {
        castShot(state, pos, casterIdx);
      } else {
        const dist = 3.9 + cam.fovKick * 0.4;
        wantPos.copy(P0).addScaledVector(camF, -dist).addScaledVector(camR, 0.55);
        wantPos.y += 1.45;
        wantLook.copy(P0).addScaledVector(camF, 6).addScaledVector(camR, 0.55);
        wantLook.y += 1.25;
        if (lockActive) wantLook.lerp(enemyC, 0.35);
      }
      finishCamera(dt, enclosed, casterIdx !== null);
      shoulder.set(P0.x, P0.y + 0.8, P0.z);
      if (lockActive) { aimOut.subVectors(enemyC, shoulder).normalize(); res.onTarget = true; }
      else {
        const ray = new THREE.Ray(camera.position.clone(), camera.getWorldDirection(new THREE.Vector3()));
        let best = null, bestD = 0.9;
        state.players.forEach((p, i) => {
          if (i === me || p.dead || p.team === meP.team) return;
          const c = worldOf(pos[i], new THREE.Vector3()); c.y += 0.7;
          const d = ray.distanceToPoint(c);
          if (d < bestD && c.clone().sub(ray.origin).dot(ray.direction) > 0) { bestD = d; best = c; }
        });
        if (best) { rayHit.copy(best); res.onTarget = true; }
        else {
          ray.at(30, rayHit);
          if (ray.direction.y < -0.02) { const t = ray.origin.y / -ray.direction.y; if (t < 30) ray.at(t, rayHit); }
        }
        aimOut.subVectors(rayHit, shoulder).normalize();
      }
      res.aim = [aimOut.x, -aimOut.y, aimOut.z];
      res.yaw = cam.yaw;
      crossEl.style.display = !lockActive && state.phase === "fighting" ? "block" : "none";
      crossEl.classList.toggle("on-target", res.onTarget);
      const es = hasT ? toScreen(enemyC.x, enemyC.y, enemyC.z) : { ok: false };
      lockEl.style.display = hasT && state.phase === "fighting" && es.ok ? "block" : "none";
      lockEl.style.borderColor = opts.lockOn ? "#ff4d85" : "#ffffff66";
      if (es.ok) { lockEl.style.left = `${es.x}px`; lockEl.style.top = `${es.y}px`; }
    } else {
      // spectator: orbit the followed fighter (or the arena when focus = -1)
      crossEl.style.display = lockEl.style.display = "none";
      const f = state.players[o.focus];
      if (f && pos[o.focus]) worldOf(pos[o.focus], P0); else P0.set(0, 0, 0);
      if (casterIdx !== null && pos[casterIdx]) castShot(state, pos, casterIdx);
      else {
        if (!opts.mouseLook && !touchMode) cam.yaw += dt * 0.12;
        const dist = f ? 5.2 : 11, height = f ? 2.2 : 5.5;
        camF.set(Math.cos(cam.pitch) * Math.cos(cam.yaw), -Math.sin(cam.pitch), Math.cos(cam.pitch) * Math.sin(cam.yaw));
        wantPos.copy(P0).addScaledVector(camF, -dist); wantPos.y = P0.y + height + Math.max(0, cam.pitch) * 3;
        wantLook.copy(P0); wantLook.y += f ? 1.0 : 0.6;
      }
      finishCamera(dt, enclosed, casterIdx !== null);
    }
    lastPhase = state.phase;
    return res;
  }
  function castShot(state, pos, ci) {
    worldOf(pos[ci], F0);
    const cp = state.players[ci];
    const h = Math.hypot(cp.aimX, cp.aimZ || 0) || 1;
    wantPos.set(F0.x + cp.aimX / h * 2.6 + (cp.aimZ || 0) / h * 1.2, F0.y + 1.4, F0.z + (cp.aimZ || 0) / h * 2.6 - cp.aimX / h * 1.2);
    wantLook.set(F0.x, F0.y + 1.0, F0.z);
  }
  function finishCamera(dt, enclosed, cinematic) {
    wantPos.y = Math.max(0.35, wantPos.y);
    if (enclosed) {
      const r = Math.hypot(wantPos.x, wantPos.z), lim = DOME_R - 0.8;
      if (r > lim) { wantPos.x *= lim / r; wantPos.z *= lim / r; }
      wantPos.y = Math.min(wantPos.y, Math.sqrt(Math.max(1, DOME_R * DOME_R - wantPos.x * wantPos.x - wantPos.z * wantPos.z)) - 0.5);
    }
    const k = 1 - Math.exp(-dt * (cinematic ? 4 : 10));
    if (!cam.ready) { cam.pos.copy(wantPos); cam.look.copy(wantLook); cam.ready = true; }
    cam.pos.lerp(wantPos, k); cam.look.lerp(wantLook, k);
    cam.shake *= Math.pow(0.002, dt);
    cam.fovKick *= Math.pow(0.02, dt);
    camera.position.copy(cam.pos).add(tv.set((Math.random() - 0.5) * cam.shake, (Math.random() - 0.5) * cam.shake, (Math.random() - 0.5) * cam.shake));
    camera.lookAt(cam.look);
    const baseFov = camera.aspect < 1 ? 72 : 60;
    camera.fov = baseFov + cam.fovKick * 8;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // ---------- quality ----------
  const maxPR = Math.min(window.devicePixelRatio || 1, 1.5);
  let pixelRatio = maxPR, fpsAcc = 0, fpsFrames = 0, viewW = 1, viewH = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    viewRect = { width: w, height: h };
    if (w !== viewW || h !== viewH || renderer.getPixelRatio() !== pixelRatio) {
      viewW = w; viewH = h;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }
  function adaptQuality(dt) {
    fpsAcc += dt; fpsFrames += 1;
    if (fpsAcc < 2) return;
    const fps = fpsFrames / fpsAcc;
    fpsAcc = 0; fpsFrames = 0;
    if (fps < 45 && pixelRatio > 0.6) pixelRatio = Math.max(0.6, +(pixelRatio - 0.15).toFixed(2));
    else if (fps > 57 && pixelRatio < maxPR) pixelRatio = Math.min(maxPR, +(pixelRatio + 0.1).toFixed(2));
    qualityEl.textContent = `${Math.round(fps)} fps · ${Math.round(pixelRatio * 100)}% res`;
  }

  // ---------- events ----------
  const doorStun = new Set(), bfCharge = new Set();
  let ctxMe = -1;
  function onEvent(e, state, me) {
    ctxMe = me;
    const col = e.player === undefined || e.player < 0 ? 0xffffff : colOf(state, e.player);
    const x = e.x !== undefined ? WX(e.x) : 0, y = e.y !== undefined ? WY(e.y) : 1, z = e.z !== undefined ? WZ(e.z) : 0;
    const ad = (k = 1) => [(e.aimX || 0) * k, -(e.aimY || 0) * k, (e.aimZ || 0) * k];
    const mine = e.player === me;
    switch (e.type) {
      case "punch": {
        spawnRing(x, y, z, col, e.step === 2 ? 0.55 : 0.35, 0.3);
        const [dx, dy, dz] = ad(2);
        for (let i = 0; i < 6; i += 1) spawnP(x, y, z, dx + rnd(-1, 1), dy + rnd(-1, 1), dz + rnd(-1, 1), 0.25, col);
        break;
      }
      case "heavyStart": if (e.bf) bfCharge.add(e.player); break;
      case "heavy": {
        bfCharge.delete(e.player);
        spawnRing(x, y, z, 0xffffff, 0.8, 0.35); spawnTrail(x, y, z, ...ad(), col, 1.2, 0.3, 0.2);
        break;
      }
      case "slamStart": if (e.bf) bfCharge.add(e.player); spawnTrail(x, y, z, 0, -1, 0, col, 1.5, 0.3, 0.3); break;
      case "slamLand":
        bfCharge.delete(e.player);
        spawnRing(x, 0, z, e.bf ? 0xff1030 : 0xffffff, 2.2, 0.45, true); spawnRing(x, 0, z, col, 1.4, 0.35, true);
        burst(x, 0.1, z, 26, 0x9aa8c0, 4, 0.5, -6);
        cam.shake = Math.max(cam.shake, 0.18);
        break;
      case "dash": spawnTrail(x, y, z, ...ad(), col, 2.0, 0.35, 0.24); break;
      case "hit": {
        const big = e.dmg >= 14;
        const localHit = e.player === me, localHurt = e.target === me;
        cam.shake = Math.max(cam.shake, localHit || localHurt ? (big ? 0.2 : 0.12) : 0.05);
        if (localHit || localHurt) cam.flash = Math.max(cam.flash, big ? 0.1 : 0.05);
        cam.flashColor = "#fff";
        if (localHurt) cam.hurt = Math.min(1, cam.hurt + 0.25 + e.dmg / 60);
        spawnRing(x, y, z, 0xffffff, big ? 1.1 : 0.8, 0.35);
        burst(x, y, z, big ? 26 : 16, col, big ? 6 : 4.5, 0.45);
        burst(x, y, z, 6, 0xffffff, 3, 0.3);
        if (e.dmg && (me < 0 || localHit || localHurt || state?.players?.[me]?.dead)) floatText(String(Math.round(e.dmg)), x, y + 0.3, z, e.bf ? "bf" : localHurt ? "me" : big ? "big" : "");
        const t = state?.players?.[e.target];
        if (t && t.classId === "gojo" && fighters[e.target]) fighters[e.target].infinityFlash = 1;
        if (localHit && big) cam.fovKick = Math.max(cam.fovKick, 0.4);
        break;
      }
      case "blackFlash":
        cam.flash = 0.35; cam.flashColor = "#ff0a24"; cam.shake = 0.35; cam.fovKick = 1;
        spawnRing(x, y, z, 0xff1030, 2.2, 0.5); spawnRing(x, y, z, 0x000000, 1.6, 0.4);
        burst(x, y, z, 50, 0xff1030, 8, 0.6); burst(x, y, z, 30, 0x1a0006, 6, 0.6);
        for (let k = 0; k < 6; k += 1) spawnCut(x + rnd(-0.6, 0.6), y + rnd(-0.6, 0.6), z + rnd(-0.6, 0.6), k % 2 ? 0xff1030 : 0x220008, rnd(0.8, 1.6), 0.35);
        floatText("BLACK FLASH", x, y + 0.8, z, "bf", 1.4);
        break;
      case "awaken": {
        const c = AWAKE[state?.players?.[e.player]?.classId]?.aura || 0xffffff;
        spawnPillar(x, z, c, 1.1); spawnRing(x, 0, z, c, 2.6, 0.7, true); burst(x, y, z, 60, c, 6, 0.9, -2);
        if (mine) { cam.flash = 0.25; cam.flashColor = "#" + new THREE.Color(c).getHexString(); cam.shake = 0.25; }
        floatText("PRZEBUDZENIE", x, y + 1, z, "word", 1.5);
        break;
      }
      case "ko": burst(x, y, z, 40, col, 5, 0.8); spawnRing(x, y, z, col, 1.8, 0.6); cam.shake = Math.max(cam.shake, 0.2); break;
      case "land": spawnRing(x, 0, z, 0x7b8aa2, 1.2, 0.35, true); break;
      case "slash": case "swordLaunch": case "blueCast": case "redCast":
        spawnRing(x, y, z, e.type === "redCast" ? 0xff3449 : e.type === "blueCast" ? 0x40bfff : 0xffffff, 0.45, 0.25);
        if (e.aimX !== undefined && e.type !== "blueCast") spawnTrail(x, y, z, ...ad(), 0xffffff, 1.4, 0.18, 0.18);
        break;
      case "web":
        for (let k = -2; k <= 2; k += 1) spawnCut(x + rnd(-0.2, 0.2), y + k * 0.1, z + rnd(-0.2, 0.2), 0xffd0d5, 0.8, 0.22);
        break;
      case "purpleCharge": spawnRing(x, y, z, 0xac55ff, 1, 0.5); break;
      case "purpleLaunch": cam.shake = Math.max(cam.shake, 0.2); cam.flash = Math.max(cam.flash, 0.12); cam.flashColor = "#d7a8ff"; break;
      case "blink": {
        const fx0 = WX(e.fx), fy0 = WY(e.fy), fz0 = WZ(e.fz);
        spawnRing(fx0, fy0, fz0, 0x9fe8ff, 1.2, 0.35); spawnRing(x, y, z, 0x9fe8ff, 1.2, 0.35);
        burst(fx0, fy0, fz0, 14, 0x9fe8ff, 2, 0.35); burst(x, y, z, 18, 0xffffff, 3, 0.35);
        spawnLine(tA.set(fx0, fy0, fz0), tB.set(x, y, z), 0x9fe8ff, 0.08, 0.25);
        break;
      }
      case "speech": {
        spawnRing(x, y, z, 0xc89cff, 2.4, 0.5); spawnRing(x, 0, z, 0xc89cff, 3, 0.6, true);
        for (let k = 0; k < 24; k += 1) { const a = Math.atan2(e.aimZ, e.aimX) + rnd(-0.6, 0.6), s = rnd(3, 7); spawnP(x, y, z, Math.cos(a) * s, rnd(-0.5, 0.5), Math.sin(a) * s, 0.5, 0xd7b7ff); }
        floatText("NIE RUSZAJ SIĘ!", x, y + 0.6, z, "word", 1.3);
        cam.shake = Math.max(cam.shake, 0.15);
        break;
      }
      case "barrageStart": spawnRing(x, y, z, 0x70ff99, 0.9, 0.3); break;
      case "barrageHit": spawnRing(x, y, z, 0x70ff99, 0.4, 0.18); burst(x, y, z, 4, 0x9cffbd, 2.5, 0.2); break;
      case "fireLaunch": burst(x, y, z, 20, 0xff8a20, 4, 0.4, 2); cam.shake = Math.max(cam.shake, 0.1); break;
      case "explode":
        if (e.small) { spawnRing(x, Math.max(0.1, y), z, 0xff8a20, 0.7, 0.3); burst(x, Math.max(0.1, y), z, 12, 0xff7a10, 3, 0.35, 2); break; }
        spawnRing(x, Math.max(0.1, y), z, 0xff8a20, 2, 0.5); burst(x, Math.max(0.1, y), z, 40, 0xff7a10, 6, 0.6, 2); cam.shake = Math.max(cam.shake, 0.22); break;
      case "rushStart": case "cursedStrike": case "energyPunch": {
        const rc = state?.players?.[e.player]?.classId === "itadori" ? 0xff6040 : 0x70ff99;
        spawnRing(x, y, z, rc, 0.7, 0.3); burst(x, y, z, 10, rc, 3, 0.3);
        if (e.type === "rushStart") spawnTrail(x, y, z, ...ad(), rc, 2.4, 0.45, 0.35);
      }
        break;
      case "doorOpen": spawnRing(x, 0, z, 0xff8fd0, 1.1, 0.35, true); burst(x, y, z, 8, 0xffb6e3, 2, 0.35); break;
      case "doorStrike": spawnRing(x, y, z, 0xff8fd0, 1, 0.4); burst(x, y, z, 12, 0xffb6e3, 3, 0.4);
        state?.players?.forEach((p, i) => { if (Math.abs(p.x - e.x) < 5 && Math.abs((p.z || 0) - e.z) < 5) { doorStun.add(i); setTimeout(() => doorStun.delete(i), 900); } });
        break;
      case "ballLaunch": burst(x, y, z, 8, 0xffe581, 2.5, 0.25); break;
      case "rikaSummon": spawnRing(x, y, z, 0xd7b7ff, 1.6, 0.6); burst(x, y, z, 30, 0xd7b7ff, 4, 0.6); cam.shake = Math.max(cam.shake, 0.1); break;
      case "rikaAttack": case "rikaHit": case "copyStart": case "loveStart": {
        const c = e.kind === "dog" ? 0x3a4cff : e.kind === "husk" ? 0x8fe6ff : 0xd7b7ff;
        spawnRing(x, e.kind && e.kind !== "rika" ? 0.5 : y, z, c, e.kind && e.kind !== "rika" ? 0.5 : 0.8, 0.35); break;
      }
      case "rikaDefeated": {
        const big = !e.kind || e.kind === "rika";
        spawnRing(x, big ? y : 0.5, z, big ? 0xd7b7ff : 0x8fe6ff, big ? 1.8 : 0.9, 0.6); burst(x, big ? y : 0.5, z, big ? 40 : 20, big ? 0x8f65d9 : 0x2a2a3a, 5, 0.7); break;
      }
      case "loveBeam": cam.shake = Math.max(cam.shake, 0.2); cam.flash = 0.16; cam.flashColor = "#f3d9ff"; break;
      case "copyCaptured": spawnRing(x, y, z, 0xd7b7ff, 1.3, 0.5); burst(x, y, z, 24, 0xe9d8ff, 3.5, 0.5); floatText("KOPIA", x, y + 0.6, z, "word"); break;
      case "rctStart": spawnRing(x, 0, z, 0x7dffb0, 1, 0.4, true); break;
      case "rctHealed": spawnRing(x, y, z, 0x6dff9c, 1.4, 0.5); burst(x, y, z, 26, 0x6dff9c, 2.5, 0.8, -1); if (e.healed) floatText(`+${e.healed}${e.perfect ? " PERFEKT" : ""}`, x, y + 0.5, z, "heal", 1.2); break;
      case "jackpot":
        spawnRing(x, y, z, 0xffe65f, 2.2, 0.8); burst(x, y, z, 80, 0xffe65f, 7, 1.1, -3); burst(x, y, z, 30, 0xff6fbd, 5, 0.9, -3);
        cam.flash = 0.3; cam.flashColor = "#ffe98a"; cam.shake = 0.25;
        floatText("JACKPOT!", x, y + 1, z, "big", 1.6);
        break;
      case "cleaveSlash": {
        const t = state?.players?.[e.target];
        const cx = t ? WX(t.x) : x, cy = t ? WY(t.y) + 0.6 : y, cz = t ? WZ(t.z || 0) : z;
        for (let k = 0; k < 2; k += 1) spawnCut(cx + rnd(-0.25, 0.25), cy + rnd(-0.35, 0.35), cz + rnd(-0.25, 0.25), 0xffffff, rnd(0.4, 0.7));
        burst(cx, cy, cz, 3, 0xff5b67, 2, 0.25);
        break;
      }
      case "domainStrike": spawnCut(x, y, z, 0xffd0d5, rnd(0.5, 0.9), 0.22); burst(x, y, z, 4, 0xff5b67, 2, 0.3); break;
      // ----- new fighters -----
      case "divergent": spawnRing(x, y, z, 0xff6040, 0.5, 0.25); burst(x, y, z, 8, 0xff8060, 3, 0.25); break;
      case "divergentImpact": spawnRing(x, y, z, 0x6fd2ff, 0.9, 0.35); burst(x, y, z, 18, 0x9fe0ff, 4, 0.35); cam.shake = Math.max(cam.shake, 0.12); floatText("DIVERGENT", x, y + 0.5, z, "word"); break;
      case "manjiKick": spawnTrail(x, y, z, ...ad(), 0xff6040, 2.2, 0.4, 0.3); break;
      case "focus": spawnRing(x, y, z, 0xff1030, 1.2, 0.5); burst(x, y, z, 30, 0xff1030, 3, 0.6, -2); if (mine) floatText("SKUPIENIE", x, y + 0.8, z, "word"); break;
      case "dogSummon": case "huskSummon": spawnRing(x, 0, z, e.type === "dogSummon" ? 0x3a4cff : 0x8fe6ff, 1, 0.45, true); burst(x, y, z, 20, e.type === "dogSummon" ? 0x0a0b20 : 0x9a8f98, 3, 0.5); break;
      case "nueLaunch": spawnRing(x, y, z, 0xbfe0ff, 0.6, 0.3); break;
      case "elephantWarn": case "volcanoWarn": spawnWarn(x, z, (e.r || 120) * U, e.type === "volcanoWarn" ? 0xff5a10 : 0x5ab8ff, e.delay || 0.5); break;
      case "elephantHit":
        spawnRing(x, 0, z, 0x5ab8ff, (e.r || 140) * U / 1.9 * 1.2, 0.5, true); burst(x, 0.3, z, 50, 0x8fd8ff, 6, 0.6, 6); burst(x, 2.5, z, 30, 0xd0f0ff, 3, 0.5, 8);
        cam.shake = Math.max(cam.shake, 0.22); break;
      case "volcanoHit":
        spawnPillar(x, z, 0xff5a10, 0.7); spawnRing(x, 0, z, 0xff7a1a, (e.r || 120) * U / 1.9 * 1.2, 0.5, true); burst(x, 0.2, z, 60, 0xff6a00, 7, 0.7, 4);
        cam.shake = Math.max(cam.shake, 0.2); break;
      case "shadowDive": spawnRing(x, 0, z, 0x3a4cff, 0.9, 0.4, true); burst(x, 0.1, z, 25, 0x05050c, 2.5, 0.5, 2); break;
      case "shadowEmerge": spawnRing(x, 0, z, 0x3a4cff, 1.4, 0.5, true); burst(x, y, z, 30, 0x0a0b20, 4, 0.5, -3); cam.shake = Math.max(cam.shake, 0.1); break;
      case "shadowStrike": spawnCut(x, 0.6, z, 0x3a4cff, 0.9, 0.3); burst(x, 0.3, z, 12, 0x05050c, 4, 0.4, -4); break;
      case "emberLaunch": burst(x, y, z, 10, 0xff8a20, 2.5, 0.3); break;
      case "meteorCharge": spawnRing(x, y, z, 0xff5a10, 1, 0.5); break;
      case "meteorLaunch": spawnWarn(x, z, (e.r || 200) * U, 0xff3a10, 0.75); cam.flash = Math.max(cam.flash, 0.1); cam.flashColor = "#ffb070"; break;
      case "meteorImpact":
        spawnPillar(x, z, 0xff5a10, 1.0); spawnRing(x, 0, z, 0xff5a10, (e.r || 200) * U / 1.9 * 1.3, 0.7, true); burst(x, 0.3, z, 110, 0xff6a00, 9, 0.9, 3); burst(x, 0.3, z, 40, 0x3a3030, 5, 1.2, 1);
        cam.shake = Math.max(cam.shake, 0.4); cam.flash = Math.max(cam.flash, 0.2); cam.flashColor = "#ffb070"; break;
      case "clap":
        spawnRing(x, y, z, 0xffb84a, e.reflect ? 2.4 : 0.8, e.reflect ? 0.45 : 0.3); burst(x, y, z, e.reflect ? 24 : 10, 0xffe0a0, 3, 0.3);
        if (e.swap) { spawnRing(WX(e.tx), WY(e.ty), WZ(e.tz), 0xffb84a, 1.2, 0.35); spawnLine(new THREE.Vector3(x, y, z), new THREE.Vector3(WX(e.tx), WY(e.ty), WZ(e.tz)), 0xffe0a0, 0.04, 0.25); floatText("KLAP!", x, y + 0.5, z, "word"); cam.shake = Math.max(cam.shake, 0.08); }
        else if (e.reflect) floatText("KLAP!", x, y + 0.6, z, "word");
        break;
      case "reflect": spawnRing(x, y, z, 0xffb84a, 0.8, 0.3); burst(x, y, z, 12, 0xffe0a0, 3, 0.3); floatText("ODBITE", x, y + 0.4, z, "word"); break;
      case "rockThrow": burst(x, y, z, 6, 0x9a9088, 2, 0.3); break;
      case "suplex": if (!e.miss) { spawnRing(x, 0, z, 0xffb84a, 1.4, 0.45, true); burst(x, y, z, 30, 0xffe0a0, 5, 0.5); cam.shake = Math.max(cam.shake, 0.2); floatText("SUPLEX", x, y + 0.6, z, "big"); } break;
      case "ratio":
        spawnCut(x, y, z, e.crit ? 0xffd75a : 0xffffff, e.crit ? 1.3 : 0.8, 0.25);
        if (e.crit) { spawnRing(x, y, z, 0xffd75a, 1.1, 0.35); burst(x, y, z, 26, 0xffe9a0, 4.5, 0.4); floatText("7:3 KRYTYK", x, y + 0.5, z, "big"); cam.shake = Math.max(cam.shake, 0.16); }
        break;
      case "collapseWarn": case "supernovaWarn": spawnWarn(x, z, (e.r || 150) * U, e.type === "supernovaWarn" ? 0xd0102a : 0xffd75a, e.delay || 0.5); break;
      case "collapseHit":
        spawnRing(x, 0, z, 0xffd75a, (e.r || 150) * U / 1.9 * 1.2, 0.5, true); burst(x, 0.3, z, 50, 0x8a8478, 6, 0.7, 6); burst(x, 2.8, z, 25, 0x6a645c, 2, 0.6, 9);
        cam.shake = Math.max(cam.shake, 0.2); break;
      case "supernovaHit":
        for (let k = 0; k < 6; k += 1) { const a = k / 6 * Math.PI * 2; burst(x + Math.cos(a) * 0.9, 1, z + Math.sin(a) * 0.9, 12, 0xd0102a, 4, 0.4); }
        spawnRing(x, 1, z, 0xff3a4a, (e.r || 150) * U / 1.2, 0.45); cam.shake = Math.max(cam.shake, 0.18); break;
      case "overtime": spawnRing(x, y, z, 0xffd75a, 1.5, 0.6); burst(x, y, z, 30, 0xffe9a0, 3, 0.6); floatText("NADGODZINY", x, y + 0.8, z, "big", 1.2); break;
      case "counterStance": spawnRing(x, y, z, 0xffffff, 0.8, 0.3); break;
      case "counterHit": spawnRing(x, y, z, 0xffffff, 1.2, 0.35); burst(x, y, z, 24, 0xffd75a, 4, 0.35); floatText("KONTRA!", x, y + 0.5, z, "big"); cam.shake = Math.max(cam.shake, 0.15); break;
      case "bloodShot": spawnTrail(x, y, z, ...ad(), 0xd0102a, 3.2, 0.08, 0.2); burst(x, y, z, 8, 0xb0001a, 2, 0.3); break;
      case "discLaunch": burst(x, y, z, 8, 0xb0001a, 2, 0.3); break;
      case "redScale": spawnRing(x, y, z, 0xd0102a, 1.2, 0.5); burst(x, y, z, 30, 0xff3a4a, 3, 0.6, -2); floatText("CZERWONA ŁUSKA", x, y + 0.8, z, "word"); break;
      case "chaosLaserStart": spawnRing(x, y, z, 0xff2bd6, 0.9, 0.3); floatText("LASER CHAOSU!", x, y + 0.6, z, "word"); break;
      case "eyeLaser": spawnRing(x, y, z, 0x7fffe0, 0.6, 0.25); break;
      case "eyeBeam": break;
      case "beamWarStart": cam.flash = 0.3; cam.flashColor = "#fff"; cam.shake = 0.3; spawnRing(x, y, z, 0xffffff, 1.6, 0.5); break;
      case "beamWarEnd": cam.shake = 0.4; cam.flash = 0.25; cam.flashColor = e.winner >= 0 && state.players[e.winner]?.classId === "chaos" ? "#ff2bd6" : "#fff1c0"; burst(x, y, z, 60, 0xffffff, 6, 0.6); spawnRing(x, y, z, 0xffffff, 2, 0.5); break;
      case "fight":
        (state?.players || []).forEach((p) => {
          const px = WX(p.x), pz = WZ(p.z || 0);
          if (p.classId === "chaos") { burst(px, 1, pz, 60, 0xff2bd6, 6, 0.6, 0); burst(px, 1, pz, 40, 0x6ffcff, 5, 0.5, 0); spawnRing(px, 0, pz, 0xff2bd6, 3, 0.6, true); cam.shake = Math.max(cam.shake, 0.3); }
          if (p.classId === "balance") { spawnRing(px, 0, pz, 0xe8c25a, 3, 0.8, true); spawnRing(px, 1.2, pz, 0x7fffe0, 1.6, 0.6); burst(px, 1, pz, 50, 0xfff1c0, 3, 1, -1); }
        });
        break;
      case "beamBlocked": spawnRing(x, y, z, 0x7fffe0, 0.6, 0.2); burst(x, y, z, 8, 0xb8b2a4, 3, 0.3); break;
      case "glitchShot": case "freezeShot": burst(x, y, z, 12, e.type === "freezeShot" ? 0x6ffcff : 0xff2bd6, 3, 0.25); break;
      case "chaosBolt": burst(x, y, z, e.big ? 14 : 5, 0xff2bd6, 2.5, 0.2); break;
      case "popup": floatText("BŁĄD!", x, y + 0.7, z, "word"); burst(x, y, z, 16, 0xff2bd6, 3, 0.3); break;
      case "freeze": spawnRing(x, y, z, 0x6ffcff, 1.1, 0.4); floatText("ZAWIESZONY", x, y + 0.7, z, "word"); cam.shake = Math.max(cam.shake, 0.08); break;
      case "wallUp": spawnRing(x, 0, z, 0xff2bd6, 1.5, 0.4, true); burst(x, 1, z, 30, 0xff2bd6, 4, 0.4, 0); break;
      case "wallBlock": burst(x, y, z, 10, 0x6ffcff, 3, 0.25); break;
      case "wallBreak": {
        // the wall shatters into small pieces along its whole length
        const ax = e.x1 !== undefined ? WX(e.x1) : x, az = e.z1 !== undefined ? WZ(e.z1) : z, bx = e.x2 !== undefined ? WX(e.x2) : x, bz = e.z2 !== undefined ? WZ(e.z2) : z, hh = (e.h || 235) * U;
        for (let k = 0; k < 110; k += 1) { const t = Math.random(), yy = Math.random() * hh; spawnP(ax + (bx - ax) * t, yy, az + (bz - az) * t, rnd(-2.5, 2.5), rnd(0, 3), rnd(-2.5, 2.5), rnd(0.5, 1.1), [0xff2bd6, 0x6ffcff, 0x2a1438, 0xffffff][k % 4], 7, 0.97); }
        burst(x, y, z, 30, 0xffffff, 6, 0.4); floatText("ROZBITA!", x, y + 0.5, z, "word");
        cam.shake = Math.max(cam.shake, 0.2);
        break;
      }
      case "markSet": spawnRing(x, 0, z, 0xe8c25a, 1, 0.4, true); break;
      case "markTele": {
        const a = new THREE.Vector3(x, y, z), b = new THREE.Vector3(WX(e.tx), WY(e.ty), WZ(e.tz || 0));
        spawnLine(a, b, 0xe8c25a, 0.06, 0.3); burst(x, y, z, 20, 0xe8c25a, 3, 0.4); burst(b.x, b.y, b.z, 20, 0x7fffe0, 3, 0.4); spawnRing(b.x, 0, b.z, 0x7fffe0, 1.2, 0.4, true);
        break;
      }
      case "golemSummon": spawnRing(x, 0, z, 0x7fffe0, 1.3, 0.5, true); burst(x, 0.4, z, 30, 0x8a8478, 4, 0.5, 6); cam.shake = Math.max(cam.shake, 0.1); break;
      case "arenaBreak": cam.shake = 0.5; cam.flash = 0.3; cam.flashColor = "#ff2bd6"; break;
      case "arenaMend": cam.flash = 0.3; cam.flashColor = "#fff1c0"; break;
      case "voidFall": burst(x, y, z, 24, 0xff2bd6, 4, 0.5); spawnRing(x, y, z, 0xff2bd6, 1.2, 0.4); floatText("OTCHŁAŃ", x, y + 0.6, z, "word"); break;
      case "hazardFire": cam.shake = Math.max(cam.shake, 0.06); break;
      case "chaosLaser": if (Math.random() < 0.5) burst(WX(e.tx), WY(e.ty), WZ(e.tz || 0), 4, 0xff2bd6, 2.5, 0.2); break;
      case "bloodStrike": spawnCut(x, y, z, 0xd0102a, rnd(0.4, 0.8), 0.22); burst(x, y, z, 5, 0xb0001a, 2, 0.3); break;
      case "boogieStrike": spawnRing(x, y, z, 0xffb84a, 0.5, 0.2); burst(x, y, z, 5, 0xffe0a0, 2, 0.3); break;
      case "officeStrike": burst(x, y + 0.8, z, 10, 0x8a8478, 3, 0.4, 8); spawnCut(x, y, z, 0xffd75a, 0.7, 0.2); break;
      case "gavel": spawnRing(x, y, z, 0xe8c25a, 0.7, 0.25); burst(x, y, z, 10, 0xfff1c0, 3, 0.3); break;
      case "gavelThrow": burst(x, y, z, 6, 0xe8c25a, 2, 0.25); break;
      case "execSword": spawnCut(x, y, z, 0xffe27a, 1.8, 0.35); spawnRing(x, y, z, 0xe8c25a, 1.3, 0.4); cam.shake = Math.max(cam.shake, 0.22); cam.flash = Math.max(cam.flash, 0.12); cam.flashColor = "#fff1c0"; break;
      case "objection": spawnRing(x, y, z, 0xe8c25a, (e.r || 170) * U / 1.1, 0.4); burst(x, y, z, 30, 0xfff1c0, 5, 0.4); floatText("SPRZECIW!", x, y + 0.8, z, "big"); break;
      case "judgeSummon": spawnRing(x, 0, z, 0xe8c25a, 1.2, 0.5, true); burst(x, y, z, 24, 0xe8c25a, 3, 0.5); break;
      case "verdict": {
        const t = { death: "WINNY: KARA ŚMIERCI", confiscate: "WINNY: KONFISKATA", innocent: "NIEWINNY" }[e.verdict] || "";
        floatText(t, x, y + 0.9, z, "big", 2); spawnRing(x, y, z, e.verdict === "innocent" ? 0x9fd8ff : 0xe8c25a, 1.6, 0.6);
        cam.flash = Math.max(cam.flash, 0.2); cam.flashColor = "#fff1c0"; break;
      }
      case "nova": spawnRing(x, y, z, 0xff7a1a, (e.r || 175) * U / 1.1, 0.4); burst(x, y, z, 50, 0xff8a20, 6, 0.45); cam.shake = Math.max(cam.shake, 0.15); break;
      case "lavaStrike": burst(x, y - 0.4, z, 5, 0xff6a00, 2.5, 0.35, 3); break;
      case "touch": spawnRing(x, y, z, 0x8fe6ff, 0.5, 0.3); burst(x, y, z, 8, 0xbff2ff, 2, 0.3); break;
      case "soulMark": floatText("DUSZA", x, y + 0.5, z, "word"); spawnRing(x, y, z, 0x8fe6ff, 1, 0.45); break;
      case "blade": spawnCut(x, y, z, 0xd0f4ff, 1.4, 0.3); spawnRing(x, y, z, 0x8fe6ff, 0.8, 0.3); break;
      case "isomerLaunch": burst(x, y, z, 14, 0x9a8f98, 3, 0.4); break;
      case "soulStrike": spawnCut(x, y, z, colOf(state, e.player), rnd(0.4, 0.7), 0.22); burst(x, y, z, 5, 0x8fe6ff, 2, 0.3); break;
      case "transfigure": spawnRing(x, y, z, 0x8fe6ff, 1.8, 0.6); burst(x, y, z, 50, 0x9fd8ff, 5, 0.8); floatText("TRANSFIGURACJA", x, y + 0.8, z, "big", 1.3); cam.shake = 0.25; break;
      case "domainChaos": cam.shake = Math.max(cam.shake, 0.18); cam.flash = Math.max(cam.flash, 0.08); cam.flashColor = "#fff"; break;
      case "domainFusion": case "clashJoin": cam.shake = 0.3; cam.flash = 0.25; cam.flashColor = "#fff"; break;
      case "domainStart": cam.shake = Math.max(cam.shake, 0.06); break;
      case "round":
        for (const p of state?.players || []) {
          const lore = window.StickLore?.of(p.classId);
          if (lore && !p.dead) floatText(lore.start, WX(p.x), WY(p.y) + 1.75, WZ(p.z || 0), "quote", 2.8);
        }
        break;
      case "domainImpact": cam.shake = 0.3; cam.flash = 0.28; cam.flashColor = "#fff"; break;
      case "clashStart": cam.shake = 0.35; cam.flash = 0.3; cam.flashColor = "#fff"; break;
      case "clashWin": case "clashTie": cam.shake = 0.25; cam.flash = 0.22; break;
      case "simpleDomain": spawnRing(x, 0, z, 0xb8eaff, 1.3, 0.5, true); break;
      case "roundWin": cam.shake = 0.2; break;
      default: break;
    }
  }

  // ---------- render ----------
  const idlePlayers = ["duelist", "gojo", "itadori", "mahito"].map((classId, i) => {
    const a = Math.PI + i * Math.PI / 2 + 0.4;
    const x = 640 + Math.cos(a) * 220, z = Math.sin(a) * 220, l = Math.hypot(x - 640, z) || 1;
    return { x, y: 590, z, vx: 0, vz: 0, vy: 0, aimX: -(x - 640) / l, aimY: -0.1, aimZ: -z / l, onGround: true, health: 1, maxHealth: 1, attackTime: 0, slashTime: 0, hurtTime: 0, dashTime: 0, invincibleTime: 0,
      classId, name: "", team: i, copyTime: 0, jackpotTime: 0, rushTime: 0, simpleTime: 0, stunTime: 0, purpleCharge: 0, fireCharge: 0, cursedTime: 0, grabbedBy: null, awak: i * 34, awakTime: i === 3 ? 1 : 0 };
  });
  // o: { state, prev, alpha, elapsed, time, dt, me, lock, focus, camMode: "player"|"spectate", mode: "menu"|"match" }
  function render(o) {
    const { prev, alpha, elapsed, time, dt } = o;
    const state = o.mode === "menu" ? null : o.state;
    resize();
    adaptQuality(dt);
    const lights = [];
    const ctx = { time, dt, state, me: o.me, lights, camMode: o.camMode, doorStun, bfCharge };
    const domain = state?.phase === "fighting" ? state.domain : null;
    const paused = domain?.type === "casting";
    const players = state ? state.players : idlePlayers;
    const pos = players.map((p, i) => {
      const pv = prev?.players?.[i] || p;
      return state ? { x: pv.x + (p.x - pv.x) * alpha, y: pv.y + (p.y - pv.y) * alpha, z: (pv.z || 0) + ((p.z || 0) - (pv.z || 0)) * alpha } : { x: p.x, y: p.y, z: p.z };
    });
    for (const vis of domainVis.values()) vis.active = false;
    let enclosed = false;
    if (domain && (domain.type !== "casting" || domain.enclosed) && players[domain.owner]) {
      enclosed = true;
      // which domains are visible: active = every owner (fused team domains), clash = one per side, casting = one per team that already landed
      let reps;
      if (domain.type === "active") reps = domOwners(domain);
      else if (domain.type === "clash") reps = (domain.sides || []).map((s) => s.players.find((x) => players[x] && !players[x].dead) ?? s.players[0]);
      else {
        reps = [];
        for (const c of domain.casts) if (c.impacted && players[c.player] && !reps.some((r) => players[r].team === players[c.player].team)) reps.push(c.player);
        if (!reps.length) reps = [domain.owner];
      }
      reps = reps.filter((r) => players[r]).slice(0, 4);
      if (!reps.length) reps = [domain.owner];
      if (reps.length === 1) {
        const vis = getVis(players[reps[0]].classId, 0);
        vis.active = true; vis.clip(XAX, 1000);
      } else {
        const centres = reps.map((r) => ({ x: WX(pos[r].x), z: WZ(pos[r].z) }));
        reps.forEach((r, k) => { const vis = getVis(players[r].classId, k); vis.active = true; vis.cell(centres, k); });
      }
    }
    const camRes = updateCamera(dt, o, pos, enclosed);
    players.forEach((p, i) => getFighter(i).update(p, pos[i], ctx));
    for (let i = players.length; i < fighters.length; i += 1) fighters[i].hide();
    for (const m of rikaMeshes.values()) m.seen = false;
    if (state?.phase === "fighting") {
      for (const r of state.rikas) {
        const pv = prev?.rikas?.find((e) => e.id === r.id) || r;
        updateRika(r, { x: pv.x + (r.x - pv.x) * alpha, y: pv.y + (r.y - pv.y) * alpha, z: (pv.z || 0) + ((r.z || 0) - (pv.z || 0)) * alpha }, time, state);
      }
    }
    for (const [id, m] of rikaMeshes) if (!m.seen) { scene.remove(m.g); m.bar.remove(); rikaMeshes.delete(id); burst(m.g.position.x, m.g.position.y, m.g.position.z, 20, 0x8f65d9, 3, 0.5); }
    for (const g of projMeshes.values()) g.userData.seen = false;
    if (state?.phase === "fighting") {
      for (const pr of state.projectiles) {
        const owner = state.players[pr.owner];
        const ownerStunned = !!owner && voidOn(state, owner);
        updateProjectile(pr, ownerStunned ? 0 : elapsed, time, paused, lights);
      }
    }
    for (const [id, g] of projMeshes) if (!g.userData.seen) {
      scene.remove(g); projMeshes.delete(id);
      if (state?.phase === "fighting") burst(g.position.x, g.position.y, g.position.z, 10, g.userData.light.color || 0xffffff, 3, 0.3);
    }
    let victim = null;
    if (domain && domain.type === "active" && players[domain.owner]) {
      const vi = players.findIndex((p) => p.team !== players[domain.owner].team && !p.dead);
      if (vi >= 0) victim = { x: WX(pos[vi].x), y: WY(pos[vi].y) + 0.7, z: WZ(pos[vi].z) };
    }
    updateGodFx(state, time, dt, paused);
    {
      const chaosDom = domain && domain.type === "active" && domOwners(domain).some((o) => players[o]?.classId === "chaos");
      const lasing = players.some((p) => p.classId === "chaos" && p.laserTime > 0);
      screenGlitch(state ? (chaosDom ? (lasing ? 1 : 0.45) : state.beamWar ? 0.3 : 0) : 0);
    }
    for (const vis of domainVis.values()) {
      if (!vis.active) { vis.group.visible = false; vis.scale = 0; continue; }
      vis.group.visible = true;
      if (vis.fl) vis.fl.visible = !splitShown;
      vis.update(paused ? dt * 0.4 : dt, time, domain.visualTime || 0, victim);
    }
    world.visible = !enclosed || [...domainVis.values()].every((v) => !v.active || v.scale < 0.95);
    rimA.intensity = rimB.intensity = enclosed ? 3 : 7;
    const casts = domain?.type === "casting" ? domain.casts : [];
    banners.forEach((el, k) => {
      const cast = casts[k];
      if (!cast || !players[cast.player]) { el.style.display = "none"; return; }
      const two = casts.length > 1, left = k % 2 === 0;
      const reveal = Math.min(1, cast.elapsed / 0.2);
      el.style.display = "";
      el.style.left = two ? (left ? "5%" : "auto") : "50%";
      el.style.right = two && !left ? "5%" : "auto";
      el.style.top = two ? `${[30, 18, 54, 42][k]}%` : "22%";
      el.style.fontSize = casts.length > 2 ? "0.78em" : "";
      el.style.transform = `${two ? "" : "translateX(-50%) "}rotate(-9deg) translateX(${(1 - reveal) * (left ? -140 : 140)}px)`;
      el.style.opacity = reveal;
      el.style.setProperty("--c", hexOf(state, cast.player));
      setTxt(el.querySelector("em"), DOMAIN_NAMES[players[cast.player].classId] || "");
      const lore = window.StickLore?.of(players[cast.player].classId);
      setTxt(el.querySelector("small"), String(players[cast.player].name || "").toUpperCase() + (lore ? " — „" + lore.domain + "”" : ""));
      el.querySelector("small").style.color = hexOf(state, cast.player);
    });
    vignetteEl.style.opacity = paused ? "1" : domain?.type === "active" ? "0.45" : "0";
    cam.hurt = Math.max(0, cam.hurt - dt * 1.6);
    hurtEl.style.opacity = String(cam.hurt * 0.8);
    lights.sort((a, b) => b.i - a.i);
    fxLights.forEach((l, k) => {
      const L = lights[k];
      if (L) { l.position.set(L.x, L.y + 0.3, L.z); l.color.set(L.color); l.intensity = L.i; } else l.intensity = 0;
    });
    updatePools(paused ? 0 : dt);
    updateParticles(paused ? dt * 0.15 : dt);
    updateFloaters(dt);
    cam.flash = Math.max(0, cam.flash - dt);
    flashEl.style.opacity = String(Math.min(1, cam.flash * 1.6));
    flashEl.style.background = cam.flashColor;
    renderer.render(scene, camera);
    return camRes;
  }
  function clearFx() {
    parts.length = 0;
    for (const m of [...wallMeshes.values(), ...hazMeshes.values(), ...markMeshes.values()]) godFx.remove(m.g);
    wallMeshes.clear(); hazMeshes.clear(); markMeshes.clear();
    for (const f of floaters) f.el.remove();
    floaters.length = 0;
    cam.hurt = 0; cam.flash = 0; cam.shake = 0;
  }

  window.Arena3D = { render, onEvent, mouseMove, touchLook, opts, clearFx, TEAM_HEX, get me() { return ctxMe; } };
})();
