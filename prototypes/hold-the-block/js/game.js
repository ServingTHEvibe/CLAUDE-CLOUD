// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does brawling, arcade gunplay and civilian rescue through one block feel like a big-budget action movie?
// Date: 2026-12-09
'use strict';

// ---- Built to be checked (the starter's hooks, kept) -------------------------------------
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value }); // live: tune.speed is CONFIG.speed.value
const STEP = 1 / 60;
const W = 1280, H = 720;
const PIXEL = false;
const FONT = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif';
const TITLE = 'Hold the Block';
const CONTROLS = [
  'WASD / arrows: move  ·  Shift: sprint  ·  Space: dodge',
  'Mouse: look (click to capture)  ·  Z / X: turn camera',
  'Left mouse / J: punch (tap 3x for a combo)',
  'Hold right mouse / K: aim  ·  then left mouse / J: fire  ·  R: reload',
  'E: talk / rescue  ·  P: pause  ·  M: mute  ·  Enter: skip scene',
];
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 };
const CHEAP = params.get('render') === 'cheap';
let seed;
function rng() { // mulberry32; every gameplay random call reads this, never Math.random
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const events = [];

// ---- Screen: WebGL underneath, the HUD canvas on top --------------------------------------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const glCanvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: !CHEAP, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = tune.exposure;
renderer.outputColorSpace = THREE.SRGBColorSpace;
if (!CHEAP) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
const scene3 = new THREE.Scene();
scene3.background = new THREE.Color(0x040914);
scene3.fog = new THREE.FogExp2(0x0b1a33, 0.03);
const camera = new THREE.PerspectiveCamera(60, W / H, 0.08, 260);
function fit() {
  const k = Math.min(innerWidth / W, innerHeight / H);
  const r = k * (devicePixelRatio || 1);
  canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
  for (const c of [canvas, glCanvas]) {
    c.style.width = Math.round(W * k) + 'px'; c.style.height = Math.round(H * k) + 'px';
    c.style.top = Math.max(0, Math.floor((innerHeight - H * k) / 2)) + 'px';
    c.style.left = Math.max(0, Math.floor((innerWidth - W * k) / 2)) + 'px';
  }
  ctx.setTransform(r, 0, 0, r, 0, 0);
  renderer.setPixelRatio(CHEAP ? 0.5 : Math.min(devicePixelRatio || 1, 1.5));
  renderer.setSize(Math.round(W * k), Math.round(H * k), false);
}
addEventListener('resize', fit); fit();
function text(s, x, y, size, c, align = 'center', weight = 'bold') {
  ctx.fillStyle = c; ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align;
  ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function shadowText(s, x, y, size, c, align = 'center', weight = 'bold') {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 6; text(s, x, y, size, c, align, weight); ctx.restore();
}

// ---- Input: keys by position, mouse buttons as Mouse0 / Mouse2 -----------------------------
const down = new Set(), hit = new Set();
const pressed = code => hit.has(code);
addEventListener('keydown', e => {
  startAudio();
  if (!e.repeat) { down.add(e.code); hit.add(e.code); }
  if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());
let pointerLocked = false, lastMouse = -99;
canvas.addEventListener('mousedown', e => {
  startAudio();
  const code = 'Mouse' + e.button; down.add(code); hit.add(code);
  if (scene === 'play' && !pointerLocked && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* no lock: keys still work */ } }
});
addEventListener('mouseup', e => down.delete('Mouse' + e.button));
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointerlockchange', () => { pointerLocked = document.pointerLockElement === canvas; });
addEventListener('mousemove', e => {
  if (!pointerLocked || scene !== 'play') return;
  cam.yaw -= e.movementX * tune.mouse_sens; cam.pitch += e.movementY * tune.mouse_sens;
  cam.pitch = Math.max(-0.6, Math.min(1.1, cam.pitch)); lastMouse = state ? state.t : 0;
});

// ---- Audio: rain bed, punches, shots, the laser tone, a heartbeat ---------------------------
let audio = null, muted = false;
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)();
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume;
    out.connect(ac.destination); audio = { ac, out };
    try { // rain: filtered noise, looped
      const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      let v = 0; for (let i = 0; i < len; i++) { v = v * 0.6 + ((i * 7919 % 1000) / 500 - 1) * 0.4 * (((i * 104729) % 997) / 997); d[i] = v; }
      audio.noise = buf;
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
      const g = ac.createGain(); g.gain.value = 0.12; src.connect(lp).connect(g).connect(out); src.start();
      audio.rain = g;
    } catch (_) { /* a check's fake audio may not do buffers */ }
  }
  if (audio.ac.state === 'suspended' && audio.ac.resume) audio.ac.resume();
}
function setMuted(m) { muted = m; if (audio) audio.out.gain.value = m ? 0 : tune.volume; }
addEventListener('tune', () => setMuted(muted));
function tone(freq, dur, type = 'square', vol = 0.3, slide = 0) {
  if (!audio || muted) return;
  try {
    const t = audio.ac.currentTime, o = audio.ac.createOscillator(), g = audio.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur);
  } catch (_) { /* ignore */ }
}
function noiseHit(dur, freq, vol, type = 'bandpass') {
  if (!audio || muted || !audio.noise) return;
  try {
    const t = audio.ac.currentTime, s = audio.ac.createBufferSource(), f = audio.ac.createBiquadFilter(), g = audio.ac.createGain();
    s.buffer = audio.noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(audio.out); s.start(t, (t * 13) % 1.5); s.stop(t + dur);
  } catch (_) { /* ignore */ }
}
const SFX = {
  punch: () => { noiseHit(0.12, 900, 0.9); tone(90, 0.12, 'sine', 0.6, 0.5); },
  whiff: () => noiseHit(0.1, 2400, 0.25, 'highpass'),
  shot: () => { noiseHit(0.25, 1200, 1.0, 'lowpass'); tone(70, 0.2, 'sine', 0.8, 0.4); },
  eshot: () => { noiseHit(0.22, 700, 0.5, 'lowpass'); tone(60, 0.18, 'sine', 0.35, 0.5); },
  hurt: () => { tone(120, 0.2, 'sawtooth', 0.25, 0.5); noiseHit(0.15, 400, 0.5); },
  laser: () => tone(660, 0.5, 'sine', 0.07, 1.8),
  click: () => tone(1800, 0.03, 'square', 0.1),
  reload: () => { tone(500, 0.05, 'square', 0.12); setTimeout(() => tone(300, 0.06, 'square', 0.12), 120); },
  pickup: () => { tone(660, 0.12, 'triangle', 0.25); tone(990, 0.2, 'triangle', 0.2); },
  checkpoint: () => { tone(392, 0.6, 'triangle', 0.18); tone(494, 0.6, 'triangle', 0.14); tone(587, 0.8, 'triangle', 0.12); },
  door: () => tone(140, 0.5, 'sawtooth', 0.08, 0.6),
  powerdown: () => tone(220, 1.4, 'sawtooth', 0.2, 0.15),
  ko: () => { tone(80, 0.4, 'sine', 0.6, 0.4); noiseHit(0.3, 300, 0.5); },
  beat: k => tone(55, 0.18, 'sine', 0.35 * k, 0.7),
};

// ---- The world --------------------------------------------------------------------------
const built = WORLD.build(scene3, CHEAP);
const LT = built.L, DOORS = built.doors;
const muzzleSprite = WORLD.halo(0, -10, 0, 0xffc070, 0.9);
const fx = []; // tracers, sparks, lasers: short-lived visual pieces
const tracerMat = new THREE.LineBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
const laserMat = new THREE.LineBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending });
function line(a, b, mat, life) {
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(b.x, b.y, b.z)]);
  const l = new THREE.Line(g, mat); scene3.add(l); fx.push({ obj: l, life, max: life }); return l;
}
function spark(p, color, size = 0.5, life = 0.12) {
  const s = WORLD.halo(p.x, p.y, p.z, color, size); fx.push({ obj: s, life, max: life, sprite: true });
}

// ---- Cast ------------------------------------------------------------------------------
function newModel(kind) { const h = ACTORS.makeHuman(kind); scene3.add(h.root); return h; }
const V = (x, y, z) => ({ x, y, z });
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const turnTo = (f, g, k) => f + angDiff(f, g) * Math.min(1, k);
const dxz = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const inBox = (p, b) => p.x >= b[0] && p.x <= b[1] && p.z >= b[2] && p.z <= b[3] && (b[4] === undefined || (p.y >= b[4] && p.y <= b[5]));

// encounters: where they start, what spawns, where the family waits, where the threat stays
const ENC_DEFS = [
  {
    id: 'stair', name: 'Stairwell',
    trigger: p => (p.z < 0.6 && p.x < 0.1 && p.x > -8 && p.y < 4.6) || WORLD.zoneAt(p).name === 'lobby',
    leash: [-8.4, 0.2, -8.3, 8.3], hold: [V(-1.6, 4, 6.9), V(-2.3, 4, 7.3)],
    waves: [[['runner', -1.5, 2, -6.6], ['runner', -6.2, 0, 2.6], ['runner', -4.6, 0, 5.6]]], advance: [0],
  },
  {
    id: 'court', name: 'Courtyard',
    trigger: p => WORLD.zoneAt(p).name === 'courtyard' && p.x < -9.6,
    leash: [-34.5, -7.9, -14.4, 22.5], hold: [V(-5.4, 0, 5.8), V(-4.4, 0, 6.3)],
    waves: [
      [['shooter', -28, 0, 14], ['shooter', -30.5, 0, 1.2], ['shooter', -22, 0, -10.5], ['runner', -24, 0, 6], ['runner', -30, 0, 9]],
      [['shooter', -33, 0, 17], ['shooter', -33, 0, -8], ['shooter', -32, 0, 10.5], ['runner', -32.5, 0, 4]],
    ],
    advance: [1],
    spots: [[-30, 13], [-30.5, 5.5], [-29, -2.6], [-23.5, -6.5], [-20.5, -12.6], [-13, -9.5], [-24, 18], [-17, 17.5], [-12.5, 16], [-21, 1.2], [-19, 5], [-26.5, 12.5], [-33, 10], [-33, -4]],
  },
  {
    id: 'store', name: 'Corner store',
    trigger: p => (WORLD.zoneAt(p).name === 'sidewalk' && p.z < -16.4) || WORLD.zoneAt(p).name === 'store',
    leash: [-42.5, -7.9, -30.3, -14.2], hold: [V(-26.2, 0, -12.3), V(-25.2, 0, -12.6)],
    waves: [
      [['shooter', -25.7, 0, -26], ['shooter', -22.8, 0, -27.6], ['shooter', -19.6, 0, -27.2], ['runner', -28.3, 0, -24]],
      [['brute', -40.5, 0, -17], ['runner', -40, 0, -15.3], ['runner', -41, 0, -18.8], ['shooter', -38, 0, -16.5]],
    ],
    advance: [0],
    spots: [[-25.7, -27.6], [-25.7, -22.6], [-22.8, -28.6], [-22.8, -24.2], [-19.6, -27.2], [-28.3, -27.6], [-28.3, -21.4]],
  },
];
const CIV_DEFS = [
  { id: 'pearl', name: 'Ms. Pearl', kind: 'pearl', enc: 'court', at: V(-20, 0.45, 21.2), f: Math.PI, safe: V(-20, 0.45, 22.1), hide: true,
    ask: 'Dre! I can\'t get up these steps with my hip!', go: ['Dre', 'Ms. Pearl, inside. Lock the door.'], thanks: ['Ms. Pearl', 'Bless you, baby. Now go get that girl out of here.'], prompt: 'E: get Ms. Pearl inside' },
  { id: 'junior', name: 'Junior', kind: 'junior', enc: 'court', at: V(-18, 0, 1.25), f: 0, safe: V(-6.2, 0, 6.2), hide: false,
    ask: 'Dre! I\'m stuck behind the car!', go: ['Dre', 'Junior, lobby. Run, don\'t stop.'], thanks: ['Junior', 'Okay okay okay!'], prompt: 'E: send Junior to the lobby' },
  { id: 'rosa', name: 'Rosa', kind: 'rosa', enc: 'store', at: V(-16.7, 0, -22.3), f: -Math.PI / 2, safe: V(-19, 0, -34), wait: V(-18, 0, -28.7), hide: false,
    ask: 'Help! I\'m behind the counter!', go: ['Dre', 'Rosa, stay low. Back door.'], thanks: ['Rosa', 'Mr. Ortiz! I\'m coming!'], prompt: 'E: get Rosa to the back door' },
];
const PICKUP_DEFS = [
  { id: 'ammo-lobby', kind: 'ammo', at: V(-3.7, 0, 6.4) },
  { id: 'ammo-court', kind: 'ammo', at: V(-11.3, 0, -9.8) },
  { id: 'med-court', kind: 'med', at: V(-31.8, 0, 20.5) },
  { id: 'ammo-store', kind: 'ammo', at: V(-28.7, 0, -29.4) },
  { id: 'med-side', kind: 'med', at: V(-9.5, 0, -15.3) },
];
const CHECKPOINTS = [
  { id: 0, name: 'Apartment 3B', at: V(4.4, 4, 4.2), f: Math.PI / 2, test: () => false },
  { id: 1, name: 'Top of the stairs', at: V(-1.5, 4, 2.4), f: Math.PI, test: p => state.flags.nia && state.flags.kev && WORLD.zoneAt(p).name === 'hallway' && p.z < 3.2 },
  { id: 2, name: 'Lobby door', at: V(-6.6, 0, 4), f: -Math.PI / 2, test: p => enc('stair').cleared && P.hasGun && WORLD.zoneAt(p).name === 'lobby' && p.x < -5.4 },
  { id: 3, name: 'Sidewalk', at: V(-26, 0, -15.3), f: Math.PI, test: p => enc('court').cleared && WORLD.zoneAt(p).name === 'sidewalk' },
];

// ---- State -------------------------------------------------------------------------------
let scene, state, P;
const cam = { yaw: Math.PI / 2, pitch: 0.18, dist: 3.2, shoulder: 0.5, shake: 0, fov: 60 };
const models = { player: null, nia: null, kev: null, ortiz: null };
const enc = id => state.encs.find(e => e.id === id);

function reset() {
  seed = Number(params.get('seed')) || CONFIG.seed;
  for (const e of (state ? state.enemies : [])) scene3.remove(e.model.root);
  for (const c of (state ? state.civs : [])) scene3.remove(c.model.root);
  for (const p of (state ? state.pickups : [])) if (p.mesh) scene3.remove(p.mesh);
  state = {
    t: 0, score: 0, gained: '', time: 0,
    enemies: [], civs: [], pickups: [], family: [], encs: [], cp: null, cpIndex: 0,
    flags: { nia: false, kev: false, blackout: false, storeOpen: false, won: false },
    lines: [], line: null, hint: null, prompt: '', toast: null, hitstop: 0, flash: 0, marker: 0,
    stats: { kos: 0, shots: 0, hits: 0, deaths: 0, saved: 0 },
    cut: { t: 0, on: true, fired: {} }, trail: [], exitT: 0, beat: 0, lockedMsgT: 0,
  };
  if (!models.player) {
    models.player = newModel('dre'); models.nia = newModel('nia'); models.kev = newModel('kev'); models.ortiz = newModel('ortiz');
  }
  P = state.player = {
    pos: V(4.4, 4, 4.2), f: Math.PI / 2, hp: tune.player_hp, state: 'move', st: 0, combo: -1, comboT: 9, queued: false, which: 0, landed: false,
    dodgeCd: 0, dodgeDir: { x: 0, z: 1 }, hurtT: 99, stagger: 0, hasGun: false, mag: 0, reserve: 0, fireCd: 0, reloadT: 0,
    aiming: false, crouch: 0, phase: 0, speed: 0, adren: 0, r: 0.34, model: models.player, deadT: 0, aimK: 0, firedT: 9, father: 0, guardK: 0,
  };
  state.family = [
    { id: 'nia', name: 'Nia', model: models.nia, pos: V(8.0, 4, 6.9), f: Math.PI / 2, mode: 'idle', r: 0.22, phase: 0, speed: 0, path: null, repath: 0, stuck: 0, holdI: 0, holding: false },
    { id: 'kev', name: 'Kev', model: models.kev, pos: V(9.3, 4, 2.4), f: Math.PI / 2, mode: 'idle', r: 0.3, phase: 0, speed: 0, path: null, repath: 0, stuck: 0, holdI: 1 },
  ];
  state.ortiz = { pos: V(-18.8, 0, -27.9), f: 0, model: models.ortiz, phase: 0, speed: 0, holding: false };
  state.encs = ENC_DEFS.map(d => ({ id: d.id, d, active: false, cleared: false, wave: -1 }));
  for (const c of CIV_DEFS) state.civs.push(makeCiv(c));
  for (const p of PICKUP_DEFS) state.pickups.push(makePickup(p.kind, p.at, p.id));
  for (const d of Object.values(DOORS)) { WORLD.setDoor(d, false); d.t = 0; }
  setBlackout(false);
  cam.yaw = Math.PI / 2; cam.pitch = 0.18;
  saveCheckpoint(0, true);
}
function makeCiv(def) {
  const m = newModel(def.kind);
  return { def, id: def.id, name: def.name, model: m, pos: { ...def.at }, f: def.f, pinned: true, rescued: false, safe: false, r: 0.28, phase: 0, speed: 0, path: null, repath: 0, asked: false };
}
function makePickup(kind, at, id) {
  const g = new THREE.Group();
  if (kind === 'pistol') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.26), new THREE.MeshStandardMaterial({ color: 0x1a1a1c, metalness: 0.8, roughness: 0.3 })); g.add(b);
    const gr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.06), b.material); gr.position.set(0, -0.08, -0.08); g.add(gr);
  } else if (kind === 'ammo') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.2), new THREE.MeshStandardMaterial({ color: 0x3a4a2a, roughness: 0.6 })); g.add(b);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.04, 0.21), new THREE.MeshStandardMaterial({ color: 0xf2c230, emissive: 0x7a5a10 })); g.add(s);
  } else {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.2), new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 })); g.add(b);
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.21, 0.16), new THREE.MeshStandardMaterial({ color: 0xd02020, emissive: 0x500000 })); g.add(c1);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.21, 0.05), c1.material); g.add(c2);
  }
  const halo = WORLD.halo(0, 0, 0, kind === 'med' ? 0xff6060 : 0x7fe8ff, 0.9); scene3.remove(halo); g.add(halo);
  g.position.set(at.x, at.y + 0.35, at.z); scene3.add(g);
  return { id, kind, pos: { ...at }, mesh: g, taken: false };
}
function setBlackout(on) {
  state.flags.blackout = on;
  LT.aptLamp.intensity = on ? 2.5 : 16; LT.aptLamp.color.setHex(on ? 0xff9a40 : 0xffc070); // a candle after the cut
  LT.tv.material.map = on ? LT.tvOff : LT.tv.userData.on || (LT.tv.userData.on = LT.tv.material.map);
  LT.tv.material.needsUpdate = true;
  LT.porch.forEach(m => m.emissiveIntensity = on ? 2.2 : 0.05);
  LT.porchA.intensity = on ? 14 : 0; LT.porchB.intensity = on ? 14 : 0;
}

// ---- Dialogue, hints, toasts --------------------------------------------------------------
function say(who, txt, dur = 3.0) { state.lines.push({ who, txt, dur: Math.max(dur, 1.2 + txt.length * 0.045), at: state.t }); }
function bark(who, txt) { if (state.lines.length < 2) say(who, txt, 1.8); }
function hint(txt, dur = 5) { state.hint = { txt, t: dur }; }
function toast(txt) { state.toast = { txt, t: 2.6 }; }

// ---- Checkpoints: a snapshot of what matters, restored on a retry -------------------------
function saveCheckpoint(i, quiet) {
  const c = CHECKPOINTS[i];
  state.cpIndex = i;
  state.cp = {
    i, flags: { ...state.flags }, hasGun: P.hasGun, mag: P.hasGun ? tune.mag_size : 0, reserve: P.hasGun ? Math.max(P.reserve, tune.mag_size * 2) : 0, // a retry always starts with a fair load
    encs: state.encs.map(e => ({ id: e.id, cleared: e.cleared })),
    civs: state.civs.map(c2 => ({ id: c2.id, rescued: c2.rescued, safe: c2.safe, pos: { ...c2.pos } })),
    pickups: state.pickups.filter(p => !p.taken).map(p => ({ id: p.id, kind: p.kind, pos: { ...p.pos } })),
    time: state.time, stats: { ...state.stats },
  };
  events.push({ type: 'checkpoint', id: i });
  if (!quiet) { toast('CHECKPOINT · ' + c.name); SFX.checkpoint(); }
}
function loadCheckpoint() {
  const s = state.cp, c = CHECKPOINTS[s.i];
  for (const e of state.enemies) scene3.remove(e.model.root);
  state.enemies = [];
  for (const p of state.pickups) if (p.mesh) scene3.remove(p.mesh);
  state.pickups = s.pickups.map(p => makePickup(p.kind, p.pos, p.id));
  Object.assign(state.flags, s.flags);
  for (const e of state.encs) { const k = s.encs.find(x => x.id === e.id); e.cleared = k.cleared; e.active = false; e.wave = -1; }
  for (const civ of state.civs) {
    const k = s.civs.find(x => x.id === civ.id);
    const e = enc(civ.def.enc);
    if (e.cleared || (civ.id === 'rosa' && false)) { civ.rescued = k.rescued; civ.safe = k.safe; civ.pos = { ...k.pos }; civ.pinned = !k.rescued; }
    else { civ.rescued = false; civ.safe = false; civ.pinned = true; civ.pos = { ...civ.def.at }; civ.f = civ.def.f; civ.asked = false; }
    civ.path = null; civ.model.root.visible = true;
  }
  Object.assign(P, {
    pos: { ...c.at }, f: c.f, hp: tune.player_hp, state: 'move', st: 0, combo: -1, comboT: 9, queued: false, hurtT: 99, stagger: 0,
    hasGun: s.hasGun, mag: s.mag, reserve: s.reserve, fireCd: 0, reloadT: 0, deadT: 0, aiming: false, adren: 0, dodgeCd: 0,
  });
  state.stats = { ...s.stats, deaths: state.stats.deaths };
  state.time = s.time;
  state.flags.storeOpen = false; state.flags.won = false;
  const back = { x: -Math.sin(c.f), z: -Math.cos(c.f) };
  state.family.forEach((f, i) => {
    f.pos = V(c.at.x + back.x * (1.3 + i * 0.7) + (i ? 0.5 : -0.3) * back.z, c.at.y, c.at.z + back.z * (1.3 + i * 0.7) - (i ? 0.5 : -0.3) * back.x);
    if (WORLD.overlaps(f.pos.x, f.pos.y, f.pos.z, 0.3) || WORLD.groundAt(f.pos.x, f.pos.z, f.pos.y + 0.3) === -Infinity) f.pos = { ...c.at };
    f.mode = state.flags.nia && state.flags.kev ? 'follow' : 'idle'; f.path = null; f.stuck = 0; f.holding = false;
  });
  state.ortiz.pos = V(-18.8, 0, -27.9); state.ortiz.holding = false;
  state.trail = []; state.lines = []; state.line = null; state.exitT = 0; state.hitstop = 0;
  cam.yaw = c.f; cam.pitch = 0.2; cam.dist = 0.5; placeCamera(0); // no stale frame from where Dre fell
  doorsFromState();
  for (const d of Object.values(DOORS)) d.t = d.open ? 1 : 0;
  events.push({ type: 'reload', id: s.i });
  toast('RETRY · ' + c.name);
}

// ---- Gates: they read state, not order -----------------------------------------------------
function doorsFromState() {
  const want = {
    apt: state.flags.nia && state.flags.kev,
    lobby: enc('stair').cleared && P.hasGun,
    gate: enc('court').cleared && civ('pearl').rescued && civ('junior').rescued,
    back: state.flags.storeOpen,
  };
  for (const [k, v] of Object.entries(want)) if (DOORS[k].open !== v) { WORLD.setDoor(DOORS[k], v); if (v) { SFX.door(); events.push({ type: 'door', id: k }); } }
}
const civ = id => state.civs.find(c => c.id === id);

// ---- Navigation for anyone who walks --------------------------------------------------------
function navTo(a, target, speed, dt, stop = 0.3) {
  const d = dxz(a.pos, target);
  if (d < stop && Math.abs(target.y - a.pos.y) < 0.8) { a.speed = 0; return true; }
  a.repath = (a.repath || 0) - dt;
  if (a.repath <= 0 || (a.lastTarget && dxz(a.lastTarget, target) > 1.5)) {
    a.repath = 0.4 + rng() * 0.25; a.lastTarget = { ...target };
    a.direct = Math.abs(target.y - a.pos.y) < 0.6 && WORLD.walkable(a.pos, target, a.r * 0.9);
    a.path = a.direct ? null : WORLD.path(a.pos, target); a.pi = 0;
  }
  let goal = target;
  if (!a.direct && a.path) {
    while (a.pi < a.path.length - 1 && dxz(a.path[a.pi], a.pos) < 0.5 && Math.abs(a.path[a.pi].y - a.pos.y) < 0.7) a.pi++;
    a.pull = ((a.pull || 0) + 1) % 4;
    if (a.pull === 0 && a.pi < a.path.length - 1 && WORLD.walkable(a.pos, a.path[a.pi + 1], a.r * 0.9)) a.pi++;
    goal = a.path[a.pi];
  }
  const gx = goal.x - a.pos.x, gz = goal.z - a.pos.z, gd = Math.hypot(gx, gz) || 1;
  const stepLen = Math.min(speed * dt, Math.max(gd, 0.001));
  const before = { x: a.pos.x, z: a.pos.z };
  WORLD.move(a.pos, gx / gd * stepLen, gz / gd * stepLen, a.r);
  const moved = dxz(before, a.pos);
  a.speed = moved / dt;
  a.f = turnTo(a.f, Math.atan2(gx, gz), 10 * dt);
  a.stuck = moved < speed * dt * 0.2 ? (a.stuck || 0) + dt : 0;
  if (a.stuck > 0.6) { a.repath = 0; a.direct = false; }
  a.phase = (a.phase || 0) + moved * 2.6 / (a.model ? a.model.s : 1);
  return false;
}

// ---- Enemies --------------------------------------------------------------------------
function spawn(kind, x, y, z, e) {
  const hp = tune[kind + '_hp'];
  const en = { kind, pos: V(x, y, z), f: 0, hp, max: hp, state: 'idle', st: 0, cd: rng() * 0.6, model: newModel(kind), enc: e, r: kind === 'brute' ? 0.45 : 0.34,
    kb: { x: 0, z: 0 }, dead: false, deadT: 0, phase: 0, speed: 0, home: V(x, y, z), slot: rng() * Math.PI * 2, shots: 0, spot: null, hurt: 0, los: false, lostT: 0 };
  en.f = Math.atan2(P.pos.x - x, P.pos.z - z);
  state.enemies.push(en); return en;
}
function attackers() { return state.enemies.filter(e => !e.dead && (e.state === 'windup' || e.state === 'strike')).length; }
function aimers() { return state.enemies.filter(e => !e.dead && (e.state === 'aim' || e.state === 'fire')).length; }
function chestOf(p, crouch) { return V(p.x, p.y + (crouch > 0.5 ? 0.85 : 1.3), p.z); }
function playerVisibleFrom(from) {
  const c = chestOf(P.pos, P.crouch);
  if (WORLD.sees(from, c)) return true;
  return P.crouch < 0.5 && WORLD.sees(from, V(P.pos.x, P.pos.y + 1.65, P.pos.z));
}
function damagePlayer(dmg, from, melee) {
  if (P.state === 'dead' || state.flags.won) return false;
  if (P.state === 'dodge' && P.st < tune.dodge_iframes) { events.push({ type: 'dodged' }); return false; }
  P.hp -= dmg; P.hurtT = 0; state.flash = Math.min(1, state.flash + 0.5 + dmg / 40); cam.shake = Math.max(cam.shake, melee ? 0.25 : 0.12);
  SFX.hurt(); events.push({ type: 'hurt', dmg });
  if (melee && P.state !== 'dodge') { P.stagger = 0.22; if (P.state === 'punch') { P.state = 'move'; } const a = Math.atan2(P.pos.x - from.x, P.pos.z - from.z); WORLD.move(P.pos, Math.sin(a) * 0.35, Math.cos(a) * 0.35, P.r); }
  if (P.hp <= 0) {
    P.hp = 0; P.state = 'dead'; P.deadT = 0; state.stats.deaths++; events.push({ type: 'death' });
    say('Nia', 'DADDY!', 1.6);
  }
  return true;
}
function hurtEnemy(e, dmg, kind, from) {
  if (e.dead) return;
  e.hp -= dmg; e.hurt = 0.18; state.marker = 0.2;
  const ko = e.hp <= 0;
  const armored = e.kind === 'brute' && kind !== 'hook' && kind !== 'head';
  if (!ko && !armored) {
    e.state = 'stun'; e.st = 0;
    const a = Math.atan2(e.pos.x - from.x, e.pos.z - from.z), k = kind === 'hook' ? tune.knockback : kind === 'bullet' || kind === 'head' ? 1.2 : 1.4;
    e.kb.x = Math.sin(a) * k; e.kb.z = Math.cos(a) * k;
  }
  if (ko) {
    e.dead = true; e.deadT = 0; e.state = 'down'; state.stats.kos++; SFX.ko(); events.push({ type: 'ko', kind: e.kind, enc: e.enc.id });
    if (e.kind === 'shooter' && rng() < 0.75) state.pickups.push(makePickup('ammo', V(e.pos.x, e.pos.y, e.pos.z), 'drop' + state.t.toFixed(2)));
    if (P.hasGun && P.mag + P.reserve < 6 && e.kind === 'shooter') state.pickups.push(makePickup('ammo', V(e.pos.x + 0.3, e.pos.y, e.pos.z), 'drop2' + state.t.toFixed(2)));
  }
}
function updateEnemy(e, dt) {
  if (e.dead) { e.deadT += dt; return; }
  e.st += dt; e.cd -= dt; e.hurt = Math.max(0, e.hurt - dt);
  if (e.kb.x || e.kb.z) {
    WORLD.move(e.pos, e.kb.x * dt, e.kb.z * dt, e.r);
    e.kb.x *= Math.pow(0.02, dt); e.kb.z *= Math.pow(0.02, dt);
    if (Math.hypot(e.kb.x, e.kb.z) < 0.05) e.kb.x = e.kb.z = 0;
  }
  if (e.state === 'stun') { if (e.st >= tune.hitstun) { e.state = e.kind === 'shooter' ? 'rest' : 'chase'; e.st = 0; e.cd = Math.max(e.cd, 0.35); } return; }
  const inLeash = inBox(P.pos, e.enc.d.leash);
  const dead = P.state === 'dead';
  const d = dxz(e.pos, P.pos), dy = Math.abs(e.pos.y - P.pos.y);
  e.speed = 0;
  if (dead) { e.state = 'idle'; return; }
  if (e.kind === 'shooter') return updateShooter(e, dt, d, inLeash);
  // runners and the brute: close in, wind up where you can see it, swing
  const range = e.kind === 'brute' ? 1.9 : 1.35, spd = tune[e.kind + '_speed'];
  if (!inLeash && e.state !== 'strike' && e.state !== 'recover') { e.state = 'return'; }
  if (e.state === 'return') {
    if (inLeash) { e.state = 'chase'; return; }
    navTo(e, e.home, spd * 0.7, dt, 0.6); return;
  }
  if (e.state === 'idle') { e.state = 'chase'; e.st = 0; }
  if (e.state === 'chase') {
    if (d < range && dy < 0.8 && e.cd <= 0 && attackers() < tune.max_attackers) {
      e.state = 'windup'; e.st = 0; events.push({ type: 'windup', kind: e.kind });
      if (e.kind === 'brute' && rng() < 0.5) bark('Static brute', 'Come here, rapper!');
      return;
    }
    // wait your turn in a ring around Dre instead of stacking up
    const crowd = attackers() >= tune.max_attackers && e.state === 'chase';
    const ringR = crowd ? 2.6 : 0.95;
    const tgt = d < 4 ? V(P.pos.x + Math.sin(e.slot) * ringR, P.pos.y, P.pos.z + Math.cos(e.slot) * ringR) : P.pos;
    navTo(e, tgt, d < 4 ? spd * 0.6 : spd, dt, 0.25);
    if (d < 4) e.f = turnTo(e.f, Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z), 12 * dt);
    e.slot += dt * 0.4;
    return;
  }
  if (e.state === 'windup') {
    e.f = turnTo(e.f, Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z), (e.kind === 'brute' ? 4 : 8) * dt);
    if (e.st >= tune[e.kind + '_windup']) { e.state = 'strike'; e.st = 0; e.struck = false; }
    return;
  }
  if (e.state === 'strike') {
    if (!e.struck && e.st > 0.08) {
      e.struck = true;
      const a = Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z);
      if (d < range + 0.35 && dy < 0.9 && Math.abs(angDiff(e.f, a)) < 1.0) damagePlayer(tune[e.kind + '_dmg'], e.pos, true);
      else { SFX.whiff(); events.push({ type: 'enemy-miss' }); }
    }
    if (e.st > (e.kind === 'brute' ? 0.35 : 0.2)) { e.state = 'recover'; e.st = 0; }
    return;
  }
  if (e.state === 'recover') {
    if (e.st > (e.kind === 'brute' ? 0.7 : 0.45)) { e.state = 'chase'; e.st = 0; e.cd = tune[e.kind === 'brute' ? 'runner_cooldown' : 'runner_cooldown'] * (0.7 + rng() * 0.6); }
  }
}
function updateShooter(e, dt, d, inLeash) {
  const eye = V(e.pos.x, e.pos.y + 1.45, e.pos.z);
  const range = tune.shooter_range;
  e.los = d < range && playerVisibleFrom(eye);
  const faceP = () => { e.f = turnTo(e.f, Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z), 8 * dt); };
  if (e.state === 'idle') { e.state = 'move'; e.st = 0; e.spot = null; }
  if (d < 2.4 && e.state !== 'fire') { // too close: back off
    const a = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
    WORLD.move(e.pos, Math.sin(a) * tune.shooter_speed * dt, Math.cos(a) * tune.shooter_speed * dt, e.r); faceP();
    e.speed = tune.shooter_speed; e.phase += tune.shooter_speed * dt * 2.6;
    if (e.state === 'aim') { e.state = 'rest'; e.st = 0; }
    return;
  }
  if (e.state === 'move') {
    if (!e.spot || e.st > 6) e.spot = pickSpot(e);
    if (!e.spot) { e.state = 'rest'; e.st = 0; return; }
    const there = navTo(e, e.spot, tune.shooter_speed, dt, 0.4);
    if ((there || e.st > 5) && inLeash) {
      if (e.los && aimers() < 3) { e.state = 'aim'; e.st = 0; SFX.laser(); events.push({ type: 'laser' }); }
      else if (e.st > 1.5) { e.spot = pickSpot(e); e.st = 0.5; }
    }
    if (there && !inLeash) { e.state = 'rest'; e.st = 0; }
    return;
  }
  if (e.state === 'rest') {
    faceP();
    if (e.st > tune.shooter_rest * (0.8 + rng() * 0.05)) {
      if (e.los && aimers() < 3 && rng() < 0.7) { e.state = 'aim'; e.st = 0; SFX.laser(); events.push({ type: 'laser' }); }
      else { e.state = 'move'; e.st = 0; e.spot = pickSpot(e); }
    }
    return;
  }
  if (e.state === 'aim') {
    faceP();
    if (!e.los) { e.lostT += dt; if (e.lostT > 0.5) { e.state = 'move'; e.st = 0; e.spot = pickSpot(e); e.lostT = 0; } return; }
    e.lostT = 0;
    if (e.st >= tune.shooter_windup) { e.state = 'fire'; e.st = 0; e.shots = 0; }
    return;
  }
  if (e.state === 'fire') {
    faceP();
    if (e.st >= 0.17) {
      e.st = 0; e.shots++;
      const gun = muzzleOf(e.model, e.pos, e.f);
      let pHit = tune.shooter_hit * (1 - Math.min(0.6, d / range * 0.5));
      if (Math.hypot(P.vx || 0, P.vz || 0) > 3) pHit *= 0.55;
      if (!e.los) pHit = 0;
      const target = chestOf(P.pos, P.crouch);
      SFX.eshot(); flashAt(gun);
      if (rng() < pHit && damagePlayer(tune.shooter_dmg, e.pos, false)) { line(gun, target, tracerMat, 0.06); events.push({ type: 'enemy-hit' }); }
      else {
        const miss = V(target.x + (rng() - 0.5) * 1.6, target.y + (rng() - 0.3) * 1.2, target.z + (rng() - 0.5) * 1.6);
        line(gun, miss, tracerMat, 0.05); spark(miss, 0xffd08a, 0.3, 0.08); events.push({ type: 'enemy-miss' });
      }
      if (e.shots >= tune.shooter_burst) { e.state = rng() < 0.5 ? 'move' : 'rest'; e.st = 0; e.spot = e.state === 'move' ? pickSpot(e) : e.spot; }
    }
  }
}
function pickSpot(e) {
  const spots = e.enc.d.spots; if (!spots) return null;
  let best = null, bs = -1e9;
  for (const [x, z] of spots) {
    const s = V(x, 0, z); s.y = WORLD.groundAt(x, z, 1); if (s.y === -Infinity) continue;
    const d = dxz(s, P.pos);
    let score = -Math.abs(d - 12) - dxz(s, e.pos) * 0.15 + rng() * 3;
    if (state.enemies.some(o => o !== e && !o.dead && o.spot && dxz(o.spot, s) < 2)) score -= 20;
    if (!inBox(s, e.enc.d.leash)) continue;
    if (WORLD.sees(V(s.x, 1.45, s.z), chestOf(P.pos, 0))) score += 6;
    if (score > bs) { bs = score; best = s; }
  }
  return best;
}
const _v = new THREE.Vector3();
function muzzleOf(model, pos, f) {
  if (model && model.armR) { model.armR.hand.getWorldPosition(_v); return V(_v.x + Math.sin(f) * 0.2, _v.y, _v.z + Math.cos(f) * 0.2); }
  return V(pos.x + Math.sin(f) * 0.6, pos.y + 1.4, pos.z + Math.cos(f) * 0.6);
}
function flashAt(p) { LT.muzzle.position.set(p.x, p.y, p.z); LT.muzzle.intensity = 30; muzzleSprite.position.set(p.x, p.y, p.z); muzzleSprite.material.opacity = 1; }

// ---- Dre ------------------------------------------------------------------------------
const PUNCHES = ['jab', 'cross', 'hook'];
function fatherMode() {
  const nia = state.family[0];
  return state.flags.nia && nia.mode === 'follow' && !state.encs.some(e => e.active) && dxz(nia.pos, P.pos) < 3.6;
}
function softTarget(maxD, cone) {
  let best = null, bs = 1e9;
  for (const e of state.enemies) {
    if (e.dead) continue;
    const d = dxz(e.pos, P.pos); if (d > maxD || Math.abs(e.pos.y - P.pos.y) > 1.2) continue;
    const a = Math.abs(angDiff(P.f, Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z)));
    if (a > cone) continue;
    const s = d + a * 1.5; if (s < bs) { bs = s; best = e; }
  }
  return best;
}
function updatePlayer(dt, ctl) {
  P.hurtT += dt; P.dodgeCd -= dt; P.fireCd -= dt; P.firedT += dt; P.stagger = Math.max(0, P.stagger - dt);
  P.adren = Math.max(0, P.adren - dt / Math.max(1, tune.shake_time));
  if (P.state === 'dead') { P.deadT += dt; if (P.deadT > 1.8) { scene = 'over'; events.push({ type: 'over' }); } return; }
  // health creeps back after a break from damage, up to a cap
  if (P.hurtT > tune.regen_delay && P.hp < tune.player_hp * tune.regen_cap / 100) P.hp = Math.min(tune.player_hp * tune.regen_cap / 100, P.hp + tune.regen_rate * dt);
  const fwd = { x: Math.sin(cam.yaw), z: Math.cos(cam.yaw) }, right = { x: -Math.cos(cam.yaw), z: Math.sin(cam.yaw) };
  let wx = fwd.x * ctl.mz + right.x * ctl.mx, wz = fwd.z * ctl.mz + right.z * ctl.mx;
  const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
  P.aiming = ctl.aim && P.hasGun && P.state !== 'dodge' && P.stagger <= 0;
  P.aimK += ((P.aiming ? 1 : 0) - P.aimK) * Math.min(1, dt * 12);
  P.father += ((fatherMode() ? 1 : 0) - P.father) * Math.min(1, dt * 3);
  const combat = state.enemies.some(e => !e.dead && dxz(e.pos, P.pos) < 9);
  P.guardK += ((combat ? 1 : 0) - P.guardK) * Math.min(1, dt * 6);
  P.vx = 0; P.vz = 0;

  // dodge
  if (ctl.dodge && P.dodgeCd <= 0 && (P.state === 'move' || (P.state === 'punch' && P.st > 0.1)) && P.stagger <= 0) {
    P.state = 'dodge'; P.st = 0; P.dodgeCd = tune.dodge_time + tune.dodge_cooldown;
    P.dodgeDir = wl > 0.1 ? { x: wx / Math.max(wl, 1e-6) * Math.min(1, wl), z: wz / Math.max(wl, 1e-6) * Math.min(1, wl) } : { x: -Math.sin(P.f), z: -Math.cos(P.f) };
    const dl = Math.hypot(P.dodgeDir.x, P.dodgeDir.z) || 1; P.dodgeDir.x /= dl; P.dodgeDir.z /= dl;
    P.f = Math.atan2(P.dodgeDir.x, P.dodgeDir.z); SFX.whiff(); events.push({ type: 'dodge' });
  }
  if (P.state === 'dodge') {
    P.st += dt; const k = 1 - P.st / tune.dodge_time * 0.5;
    WORLD.move(P.pos, P.dodgeDir.x * tune.dodge_speed * k * dt, P.dodgeDir.z * tune.dodge_speed * k * dt, P.r);
    P.vx = P.dodgeDir.x * tune.dodge_speed; P.vz = P.dodgeDir.z * tune.dodge_speed;
    if (P.st >= tune.dodge_time) { P.state = 'move'; P.st = 0; }
    return;
  }
  // reload
  if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) { const n = Math.min(tune.mag_size - P.mag, P.reserve); P.mag += n; P.reserve -= n; } }
  if (ctl.reload && P.hasGun && P.reloadT <= 0 && P.mag < tune.mag_size && P.reserve > 0) { P.reloadT = tune.reload_time; SFX.reload(); }
  // fire
  if (P.aiming && ctl.attack && P.state === 'move') {
    if (P.reloadT > 0) { /* still reloading */ }
    else if (P.mag <= 0) {
      if (P.reserve > 0) { P.reloadT = tune.reload_time; SFX.reload(); }
      else { SFX.click(); hint('Out of ammo. Use your fists, and grab the ammo gunmen drop.', 3); }
    } else if (P.fireCd <= 0) fire();
  }
  // punch: tap for a 3-hit combo; a tap during a swing is kept for the next one
  P.comboT += dt;
  if (ctl.attack && !P.aiming && P.stagger <= 0) {
    if (P.state === 'move') startPunch(P.comboT < tune.combo_window && P.combo < 2 ? P.combo + 1 : 0);
    else if (P.state === 'punch') P.queued = true;
  }
  if (P.state === 'punch') {
    const dur = tune[PUNCHES[P.which] + '_time'];
    P.st += dt; const p = P.st / dur;
    if (P.lunge > 0 && p < 0.45) { const l = Math.min(P.lunge, 4.5 * dt); P.lunge -= l; WORLD.move(P.pos, Math.sin(P.f) * l, Math.cos(P.f) * l, P.r); }
    if (!P.landed && p >= 0.4) { P.landed = true; landPunch(); }
    if (p >= 1) {
      P.state = 'move'; P.st = 0; P.comboT = 0;
      if (P.queued && P.combo < 2) startPunch(P.combo + 1);
      else if (P.combo >= 2) P.comboT = 9;
    }
    return;
  }
  if (P.stagger > 0) return;
  // move
  let sp = ctl.sprint && !P.aiming ? tune.sprint_speed : tune.walk_speed;
  if (P.aiming) sp *= 0.55;
  if (!ctl.sprint) sp *= 1 - (1 - tune.father_speed) * P.father;
  const mvx = wx * sp, mvz = wz * sp;
  const before = { x: P.pos.x, z: P.pos.z };
  if (wl > 0.05) WORLD.move(P.pos, mvx * dt, mvz * dt, P.r);
  const moved = dxz(before, P.pos);
  P.vx = (P.pos.x - before.x) / dt; P.vz = (P.pos.z - before.z) / dt;
  P.speed = moved / dt; P.phase += moved * 2.6;
  if (P.aiming) P.f = turnTo(P.f, cam.yaw, tune.turn_rate * 1.5 * dt);
  else if (wl > 0.05) P.f = turnTo(P.f, Math.atan2(wx, wz), tune.turn_rate * dt);
  // drop into cover beside anything waist-high when standing still
  const still = wl < 0.05 && !P.aiming;
  P.crouch += (((still && nearCover()) ? 1 : 0) - P.crouch) * Math.min(1, dt * 8);
}
function nearCover() {
  for (const s of WORLD.solids) {
    if (!s.on || s.y1 < P.pos.y + 0.75 || s.y1 > P.pos.y + 1.7 || s.y0 > P.pos.y + 0.3) continue;
    const cx = Math.max(s.x0, Math.min(P.pos.x, s.x1)), cz = Math.max(s.z0, Math.min(P.pos.z, s.z1));
    if (Math.hypot(P.pos.x - cx, P.pos.z - cz) < 0.75) return true;
  }
  return false;
}
function startPunch(i) {
  P.state = 'punch'; P.st = 0; P.combo = i; P.which = i; P.landed = false; P.queued = false; P.lunge = 0;
  const t = softTarget(3.4, 1.9);
  if (t) {
    P.f = Math.atan2(t.pos.x - P.pos.x, t.pos.z - P.pos.z);
    const d = dxz(t.pos, P.pos) - t.r - 0.5; if (d > 0) P.lunge = Math.min(d, 1.4);
  }
  events.push({ type: 'punch', which: PUNCHES[i] });
}
function landPunch() {
  const kind = PUNCHES[P.which];
  const dmg = tune[kind + '_dmg'];
  let any = false;
  for (const e of state.enemies) {
    if (e.dead) continue;
    const d = dxz(e.pos, P.pos) - e.r;
    if (d > tune.punch_range || Math.abs(e.pos.y - P.pos.y) > 1.0) continue;
    const a = Math.abs(angDiff(P.f, Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z)));
    if (a > tune.punch_arc * Math.PI / 360) continue;
    hurtEnemy(e, dmg, kind, P.pos); any = true;
    spark(V(e.pos.x, e.pos.y + 1.4 * e.model.s, e.pos.z), 0xfff0d0, 0.7, 0.1);
  }
  if (any) { SFX.punch(); state.hitstop = tune.hitstop * (kind === 'hook' ? 2 : 1); cam.shake = Math.max(cam.shake, kind === 'hook' ? 0.22 : 0.1); events.push({ type: 'punch-hit', which: kind }); }
  else { SFX.whiff(); events.push({ type: 'punch-miss', which: kind }); }
}
function camForward() {
  return { x: Math.sin(cam.yaw) * Math.cos(cam.pitch), y: -Math.sin(cam.pitch), z: Math.cos(cam.yaw) * Math.cos(cam.pitch) };
}
function fire() {
  P.mag--; P.fireCd = tune.fire_interval; P.firedT = 0; state.stats.shots++;
  SFX.shot(); cam.shake = Math.max(cam.shake, 0.08); cam.pitch -= 0.02;
  const o = { x: camera.position.x, y: camera.position.y, z: camera.position.z }, d = camForward();
  // walls first, then every enemy's head and body
  const wallT = WORLD.ray(o, d, 80, true);
  let best = null, bt = wallT, head = false;
  const sphereT = (c, r) => {
    const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
    const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - cc;
    if (disc < 0) return Infinity; const t = -b - Math.sqrt(disc); return t > 0 ? t : Infinity;
  };
  for (const e of state.enemies) {
    if (e.dead) continue; const s = e.model.s;
    const th = sphereT(V(e.pos.x, e.pos.y + 1.66 * s, e.pos.z), 0.17 * s);
    if (th < bt) { bt = th; best = e; head = true; }
    for (const [h, r] of [[1.25, 0.3], [0.95, 0.3], [0.55, 0.22]]) { const tb = sphereT(V(e.pos.x, e.pos.y + h * s, e.pos.z), r * s * (e.kind === 'brute' ? 1.2 : 1)); if (tb < bt) { bt = tb; best = e; head = false; } }
  }
  if (!best) { // arcade aim assist: a near miss on a visible enemy still lands
    let ba = tune.aim_assist;
    for (const e of state.enemies) {
      if (e.dead) continue;
      const c = V(e.pos.x, e.pos.y + 1.1 * e.model.s, e.pos.z), v = { x: c.x - o.x, y: c.y - o.y, z: c.z - o.z }, L = Math.hypot(v.x, v.y, v.z);
      if (L > 40) continue;
      const a = Math.acos(Math.max(-1, Math.min(1, (v.x * d.x + v.y * d.y + v.z * d.z) / L)));
      if (a < ba && WORLD.sees(V(P.pos.x, P.pos.y + 1.45, P.pos.z), c)) { ba = a; best = e; bt = L; head = false; }
    }
  }
  const gun = muzzleOf(P.model, P.pos, P.f);
  flashAt(gun);
  const end = bt < Infinity ? V(o.x + d.x * bt, o.y + d.y * bt, o.z + d.z * bt) : V(o.x + d.x * 60, o.y + d.y * 60, o.z + d.z * 60);
  line(gun, end, tracerMat, 0.05);
  if (best) {
    state.stats.hits++;
    hurtEnemy(best, head ? tune.head_dmg : tune.pistol_dmg, head ? 'head' : 'bullet', P.pos);
    spark(end, head ? 0xff4040 : 0xffe0a0, head ? 0.8 : 0.5, 0.12);
    events.push({ type: 'shot-hit', head });
  } else { if (bt < Infinity) spark(end, 0xffd08a, 0.3, 0.08); events.push({ type: 'shot-miss' }); }
}

// ---- Family: follow Dre, fall back when a fight starts, run when the door opens ------------
function updateFamily(dt) {
  const t = state.trail, last = t[t.length - 1];
  if (!last || dxz(last, P.pos) > 0.9 || Math.abs(last.y - P.pos.y) > 0.4) { t.push({ ...P.pos }); if (t.length > 60) t.shift(); }
  const active = state.encs.find(e => e.active);
  for (const f of state.family) {
    if (f.mode === 'idle' || f.mode === 'out') { f.speed = 0; continue; }
    let target, stop, speed = tune.family_speed;
    f.holding = false;
    if (state.flags.storeOpen && !state.flags.won) f.mode = 'flee';
    else if (active) f.mode = 'hold';
    else f.mode = 'follow';
    if (f.mode === 'flee') { target = f.id === 'nia' ? V(-18.5, 0, -33.6) : V(-19.6, 0, -34.4); stop = 0.4; speed *= 1.25; }
    else if (f.mode === 'hold') { target = active.d.hold[f.holdI]; stop = 0.35; speed *= 1.2; }
    else {
      const fm = P.father > 0.5 && f.id === 'nia';
      if (fm) { // walk at Dre's left side and take his hand
        target = V(P.pos.x + Math.cos(P.f) * 0.5 - Math.sin(P.f) * 0.12, P.pos.y, P.pos.z - Math.sin(P.f) * 0.5 - Math.cos(P.f) * 0.12);
        if (!WORLD.walkable(P.pos, target, 0.15)) target = P.pos;
        stop = 0.12; speed = Math.max(speed, P.speed * 1.15 + 0.5);
      } else { target = P.pos; stop = tune.family_follow + (f.id === 'kev' ? 0.8 : 0); }
    }
    const was = { ...f.pos };
    const arrived = navTo(f, target, speed, dt, stop);
    if (f.mode === 'follow' && f.id === 'nia' && P.father > 0.5 && dxz(f.pos, target) < 0.35) { f.holding = true; f.f = turnTo(f.f, P.f, 8 * dt); }
    if (arrived && f.mode === 'follow') f.f = turnTo(f.f, Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z), 4 * dt);
    if (f.mode === 'flee' && arrived) f.mode = 'out';
    // never lose them: stuck or far behind, they catch up along Dre's trail
    // only jump when the player can't see it happen (or they are very far, or on another floor)
    const unseen = !WORLD.sees(camera.position, V(f.pos.x, f.pos.y + 1.0, f.pos.z), false);
    const far = (dxz(f.pos, P.pos) > 16 && unseen) || dxz(f.pos, P.pos) > 26 || (Math.abs(f.pos.y - P.pos.y) > 3 && unseen);
    f.stuckT = (!arrived && dxz(was, f.pos) < 0.01) ? (f.stuckT || 0) + dt : 0;
    if ((f.mode === 'follow' && (far || f.stuckT > 2.5)) || (f.mode !== 'follow' && f.stuckT > 4)) {
      const k = f.mode === 'follow' ? t[Math.max(0, t.length - 4)] : target;
      if (k) { events.push({ type: 'family-catchup', id: f.id, from: { ...f.pos }, to: { ...k }, why: far ? 'far' : 'stuck', mode: f.mode }); f.pos = { ...k }; f.stuckT = 0; f.path = null; f.repath = 0; }
    }
  }
}
function updateCivs(dt) {
  for (const c of state.civs) {
    if (c.safe && c.def.hide) { c.model.root.visible = false; continue; }
    if (c.pinned) {
      const e = enc(c.def.enc);
      if (e.active && !c.asked && dxz(c.pos, P.pos) < 18) { c.asked = true; say(c.name, c.def.ask, 2.6); }
      continue;
    }
    if (c.safe) { c.speed = 0; continue; }
    let target = c.def.safe;
    if (c.id === 'rosa' && !state.flags.storeOpen) target = c.def.wait;
    const there = navTo(c, target, 4.6, dt, 0.4);
    if (there && target === c.def.safe) { c.safe = true; state.stats.saved++; events.push({ type: 'civ-safe', id: c.id }); say(...c.def.thanks); }
  }
}

// ---- Encounters --------------------------------------------------------------------------
function updateEncounters() {
  for (const e of state.encs) {
    if (!e.active && !e.cleared && P.state !== 'dead' && e.d.trigger(P.pos)) startEncounter(e);
    if (!e.active) continue;
    const alive = state.enemies.filter(x => x.enc === e && !x.dead).length;
    if (e.wave < e.d.waves.length - 1 && alive <= e.d.advance[e.wave]) { e.wave++; spawnWave(e); }
    else if (e.wave === e.d.waves.length - 1 && alive === 0) clearEncounter(e);
  }
}
function startEncounter(e) {
  e.active = true; e.wave = 0; spawnWave(e);
  events.push({ type: 'encounter-start', id: e.id });
  if (e.id === 'stair') {
    say('Dre', 'Kev. Keep her up here. Count to fifty.', 2.4);
    say('Static runner', 'Look who it is! The rapper!', 2);
    hint('Left mouse / J: punch. Tap 3 times for jab, cross, hook.\nSpace: dodge when they wind up (arm back, red flash).', 9);
  } else if (e.id === 'court') {
    say('Static gunman', 'Nobody leaves the block tonight!', 2.2);
    hint('Hold right mouse / K: aim. Left mouse / J: fire. Headshots drop them fast.\nRed laser = a shot is coming. Stand still by a car or wall to take cover, or dodge.', 10);
  } else if (e.id === 'store') {
    say('Mr. Ortiz', 'Dre! They\'re in my store! Back door, this way!', 2.6);
  }
}
function spawnWave(e) {
  for (const [k, x, y, z] of e.d.waves[e.wave]) spawn(k, x, y, z, e);
  if (e.wave === 1 && e.id === 'court') { say('Kev', 'More of \'em coming over the fence!', 2); }
  if (e.wave === 1 && e.id === 'store') {
    state.flags.storeOpen = true; state.ortiz.holding = true;
    say('Mr. Ortiz', 'Back door\'s open! I got it, GO!', 2.4);
    say('Static brute', 'Where you running, Dre?!', 2);
    hint('Get out the back door: Nia and Kev are already running. Or stand and fight.', 6);
    LT.backDoor.intensity = 16; LT.alleyLamp.material.emissiveIntensity = 3;
  }
}
function clearEncounter(e) {
  e.active = false; e.cleared = true; P.adren = 1;
  events.push({ type: 'encounter-clear', id: e.id });
  if (e.id === 'stair') {
    const last = state.enemies.filter(x => x.enc === e).sort((a, b) => b.deadT - a.deadT).pop() || { pos: P.pos };
    const g = V(last.pos.x, last.pos.y, last.pos.z);
    state.pickups.push(makePickup('pistol', g, 'pistol'));
    say('Kev', 'Dre! He dropped his piece!', 2);
    say('Nia', 'Daddy? Are the bad men gone?', 2.2);
    say('Dre', 'They gone, baby. Come here. Hold my hand.', 2.6);
  } else if (e.id === 'court') {
    say('Kev', 'Gate\'s open! Ortiz is waving us over!', 2.4);
    say('Dre', 'Nia, eyes on me. We almost there.', 2.4);
  }
}

// ---- Interactions, pickups, checkpoints, gates, the way out --------------------------------
function updateWorldRules(dt, ctl) {
  state.prompt = '';
  // talk to family in the apartment
  const nia = state.family[0], kev = state.family[1];
  let near = null, nd = 1.9;
  const consider = (what, pos, label) => { const d = dxz(pos, P.pos); if (d < nd && Math.abs(pos.y - P.pos.y) < 1) { nd = d; near = { what, label }; } };
  if (!state.flags.nia) consider('nia', nia.pos, 'E: talk to Nia');
  if (!state.flags.kev) consider('kev', kev.pos, 'E: talk to Kev');
  for (const c of state.civs) if (c.pinned && enc(c.def.enc).active || (c.pinned && enc(c.def.enc).cleared)) consider(c, c.pos, c.def.prompt);
  if (near) {
    state.prompt = near.label;
    if (ctl.interact) {
      if (near.what === 'nia') {
        state.flags.nia = true; nia.mode = 'follow'; events.push({ type: 'talk', id: 'nia' });
        say('Nia', 'Daddy, it\'s so dark.', 1.8); say('Dre', 'I know. I got you. Stay right with me, okay?', 2.4);
        if (!state.flags.kev) hint('Now find Kev by the window.', 4);
      } else if (near.what === 'kev') {
        state.flags.kev = true; kev.mode = 'follow'; events.push({ type: 'talk', id: 'kev' });
        say('Kev', 'Dre, there\'s dudes in the stairwell. Static jackets.', 2.4); say('Dre', 'Then we go through \'em. Keep her behind me.', 2.4);
        if (!state.flags.nia) hint('Find Nia in her room.', 4);
      } else {
        const c = near.what; c.pinned = false; c.rescued = true; c.path = null; c.repath = 0;
        events.push({ type: 'rescue', id: c.id }); say(...c.def.go);
      }
    }
  }
  // pickups: walk over them
  for (const p of state.pickups) {
    if (p.taken) continue;
    p.mesh.rotation.y += dt * 2; p.mesh.position.y = p.pos.y + 0.35 + Math.sin(state.t * 3 + p.pos.x) * 0.05;
    if (dxz(p.pos, P.pos) < 0.9 && Math.abs(p.pos.y - P.pos.y) < 1) {
      if (p.kind === 'med' && P.hp >= tune.player_hp) continue;
      if (p.kind === 'ammo' && !P.hasGun) continue;
      p.taken = true; scene3.remove(p.mesh); SFX.pickup(); events.push({ type: 'pickup', kind: p.kind });
      if (p.kind === 'pistol') {
        P.hasGun = true; P.mag = tune.mag_size; P.reserve = tune.reserve_start;
        say('Dre', 'Never wanted to touch one of these.', 2.2);
        hint('Pistol: hold right mouse / K to aim, left mouse / J to fire, R to reload.', 7);
      } else if (p.kind === 'ammo') { P.reserve += tune.ammo_pickup; toast('+' + tune.ammo_pickup + ' ROUNDS'); }
      else { P.hp = Math.min(tune.player_hp, P.hp + 50); toast('+50 HEALTH'); }
    }
  }
  state.pickups = state.pickups.filter(p => !p.taken);
  // checkpoints: before each fight, once
  for (const c of CHECKPOINTS) if (c.id > state.cpIndex && c.test(P.pos)) saveCheckpoint(c.id);
  doorsFromState();
  // a locked door says why
  state.lockedMsgT -= dt;
  const nearDoor = (d, r) => dxz(P.pos, { x: (d.solid.x0 + d.solid.x1) / 2, z: (d.solid.z0 + d.solid.z1) / 2 }) < r && Math.abs(P.pos.y - d.solid.y0) < 1.2;
  if (state.lockedMsgT <= 0) {
    if (!DOORS.apt.open && nearDoor(DOORS.apt, 2)) { hint(state.flags.nia ? 'Get Kev first.' : 'Not leaving without Nia.', 2.5); state.lockedMsgT = 3; }
    if (!DOORS.lobby.open && nearDoor(DOORS.lobby, 2)) { hint(!enc('stair').cleared ? 'Deal with these dudes first.' : 'Not going out there with just my hands. Grab that pistol.', 3); state.lockedMsgT = 3.5; }
    if (!DOORS.gate.open && nearDoor(DOORS.gate, 2.5)) {
      const need = [];
      if (!enc('court').cleared) need.push('clear the courtyard'); if (!civ('pearl').rescued) need.push('get Ms. Pearl inside'); if (!civ('junior').rescued) need.push('get Junior to safety');
      hint('Gate\'s locked: ' + need.join(', ') + '.', 3); state.lockedMsgT = 3.5;
    }
  }
  // the way out
  if (!state.flags.won && state.flags.storeOpen && P.pos.z < -30.6 && WORLD.zoneAt(P.pos).name === 'alley') {
    state.exitT += dt;
    const fam = state.family.every(f => f.pos.z < -30.4);
    const rosa = civ('rosa');
    if (!rosa.rescued) { if (state.exitT < dt * 1.5) hint('Rosa is still behind the counter!', 3); }
    else if (fam || state.exitT > 3) {
      if (!fam) state.family.forEach((f, i) => { f.pos = V(-18.5 - i, 0, -33.6); f.mode = 'out'; });
      win();
    }
  } else state.exitT = 0;
}
function win() {
  state.flags.won = true; state.stats.saved = state.civs.filter(c => c.rescued).length;
  events.push({ type: 'win' });
  for (const e of state.enemies) if (!e.dead) e.state = 'idle';
  say('Dre', 'We out. We out.', 1.8);
  say('Nia', 'Daddy, your hands are shaking.', 2.2);
  say('Dre', 'Just cold, baby. Just cold.', 2.6);
  state.winT = 0;
}

// ---- The intro: home, rain, then the lights go ---------------------------------------------
const CUT_LEN = 16;
const CUT_EVENTS = [
  [0.3, () => say('TV', '...day six of the Marigold heat wave, and the grid is straining—', 2.8)],
  [3.2, () => { state.cut.flicker = true; }],
  [4.2, () => { state.cut.flicker = false; setBlackout(true); SFX.powerdown(); events.push({ type: 'blackout' }); }],
  [4.6, () => say('Ms. Pearl (across the courtyard)', 'Y\'all lose power too?!', 2.2)],
  [6.8, () => say('Mr. Ortiz (from the store)', 'Whole block\'s out! I got the generator going!', 2.6)],
  [9.4, () => say('Junior (from a stoop)', 'Ma! The lights!', 1.6)],
  [11.0, () => say('Kev', 'Dre... that ain\'t a normal outage. The Static been cutting lines all week.', 3.2)],
  [14.2, () => say('Dre', 'Nia? Where you at, baby girl?', 1.8)],
];
const CUT_SHOTS = [ // camera keyframes: [t, pos, look]
  [0, [6.8, 5.5, 0.9], [3.2, 4.9, 3.6]],
  [4.5, [5.6, 5.3, 2.0], [3.2, 4.8, 3.7]],
  [8, [7.5, 5.6, 1.2], [9.8, 5.3, 2.4]],
  [12, [6.5, 5.5, 3.2], [9.2, 5.2, 2.4]],
  [16, [2.4, 5.7, 4.2], [5.5, 5.0, 4.4]],
];
function updateCut(dt) {
  const c = state.cut; c.t += dt;
  CUT_EVENTS.forEach((ev, i) => { if (!c.fired[i] && c.t >= ev[0]) { c.fired[i] = true; ev[1](); } });
  if (c.flicker) LT.aptLamp.intensity = rng() < 0.5 ? 0.5 : 16;
  if (pressed('Enter') || c.t >= CUT_LEN) endCut(c.t < CUT_LEN);
}
function endCut(skipped) {
  const c = state.cut;
  if (skipped) { CUT_EVENTS.forEach((ev, i) => { if (!c.fired[i]) { c.fired[i] = true; ev[1](); } }); state.lines = state.lines.slice(-1); state.line = null; }
  c.on = false; c.flicker = false; setBlackout(true);
  cam.yaw = P.f; cam.pitch = 0.2;
  events.push({ type: 'cut-end', skipped });
  hint('WASD / arrows: move. Mouse or Z / X: look.\nFind Nia in her room and Kev at the window. E to talk.', 9);
}

// ---- Objective text -------------------------------------------------------------------------
function objective() {
  if (state.flags.won) return 'You held the block.';
  if (!state.flags.nia || !state.flags.kev) return [!state.flags.nia && 'Find Nia', !state.flags.kev && 'Find Kev'].filter(Boolean).join(' · ');
  const s = enc('stair'), c = enc('court'), st = enc('store');
  if (!s.cleared) return s.active ? `Fight through the stairwell (${aliveIn(s)} left)` : 'Head down the stairs';
  if (!P.hasGun) return 'Pick up the pistol';
  if (!c.cleared || !civ('pearl').rescued || !civ('junior').rescued) {
    if (!c.active && !c.cleared) return 'Get out to the courtyard';
    const parts = []; if (!c.cleared) parts.push(`Gunmen: ${aliveIn(c)}`);
    if (!civ('pearl').rescued) parts.push('Rescue Ms. Pearl (stoop)'); if (!civ('junior').rescued) parts.push('Rescue Junior (behind the red car)');
    return parts.join(' · ');
  }
  if (!st.active && !st.cleared && !state.flags.storeOpen) return 'Get to Ortiz Corner Market';
  if (!state.flags.storeOpen) return `Clear the store (${aliveIn(st)} left)` + (civ('rosa').rescued ? '' : ' · Rescue Rosa (counter)');
  return 'Out the back door with your family' + (civ('rosa').rescued ? '' : ' · Rescue Rosa (counter)');
}
const aliveIn = e => state.enemies.filter(x => x.enc === e && !x.dead).length;

// ---- Step ----------------------------------------------------------------------------------
function controls() {
  const k = c => down.has(c);
  return {
    mx: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0),
    mz: (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0),
    sprint: k('ShiftLeft') || k('ShiftRight'),
    aim: k('KeyK') || k('Mouse2'),
    attack: pressed('KeyJ') || pressed('Mouse0'),
    dodge: pressed('Space'), interact: pressed('KeyE'), reload: pressed('KeyR'),
  };
}
function playStep(dt) {
  state.t += dt;
  if (state.hitstop > 0) { state.hitstop -= dt; return; }
  if (state.cut.on) { updateCut(dt); placeCamera(dt); updateLines(dt); return; }
  if (!state.flags.won) state.time += dt;
  const ctl = controls();
  if (state.flags.won) { ctl.mx = ctl.mz = 0; ctl.attack = ctl.dodge = false; state.winT += dt; if (state.winT > 6.5) { scene = 'results'; events.push({ type: 'results' }); } }
  // camera keys and the keyboard lock-on while aiming
  if (down.has('KeyZ')) cam.yaw += tune.key_turn * dt;
  if (down.has('KeyX')) cam.yaw -= tune.key_turn * dt;
  if (P.aiming && state.t - lastMouse > 1.0) {
    const t = lockTarget();
    if (t) {
      const pv = V(P.pos.x, P.pos.y + 1.55, P.pos.z), c = V(t.pos.x, t.pos.y + 1.2 * t.model.s, t.pos.z);
      const yaw = Math.atan2(c.x - pv.x, c.z - pv.z), pitch = Math.atan2(pv.y - c.y, dxz(c, pv));
      cam.yaw = turnTo(cam.yaw, yaw, 5 * dt); cam.pitch += (pitch - cam.pitch) * Math.min(1, 5 * dt);
    }
  } else if (!P.aiming && state.t - lastMouse > 1.5 && ctl.mz > 0 && P.speed > 0.5) {
    cam.yaw = turnTo(cam.yaw, P.f, 1.4 * dt); // drift behind Dre when walking forward with no mouse
  }
  updatePlayer(dt, ctl);
  placeCamera(dt);
  for (const e of state.enemies) updateEnemy(e, dt);
  separate();
  updateFamily(dt);
  updateCivs(dt);
  if (state.ortiz.holding) { // Mr. Ortiz props the back door, waving them through
    navTo(state.ortiz, V(-16.3, 0, -30.9), 3, dt, 0.2); state.ortiz.f = Math.PI;
  }
  updateEncounters();
  updateWorldRules(dt, ctl);
  updateLines(dt);
  state.flash = Math.max(0, state.flash - dt * 1.6); state.marker = Math.max(0, state.marker - dt);
  if (state.hint) { state.hint.t -= dt; if (state.hint.t <= 0) state.hint = null; }
  if (state.toast) { state.toast.t -= dt; if (state.toast.t <= 0) state.toast = null; }
  // heartbeat under the fights, faster when hurt
  const fight = state.encs.some(e => e.active);
  state.beat -= dt;
  if (fight && state.beat <= 0) { const k = 1 - P.hp / tune.player_hp; SFX.beat(0.4 + k); state.beat = 0.95 - 0.45 * k; }
  if (audio && audio.rain) audio.rain.gain.value = WORLD.zoneAt(P.pos).inside ? 0.05 : 0.14;
}
function lockTarget() {
  let best = null, bs = 1e9;
  const pv = V(P.pos.x, P.pos.y + 1.45, P.pos.z);
  for (const e of state.enemies) {
    if (e.dead) continue; const d = dxz(e.pos, P.pos); if (d > 30) continue;
    const a = Math.abs(angDiff(cam.yaw, Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z))); if (a > 1.2) continue;
    if (!WORLD.sees(pv, V(e.pos.x, e.pos.y + 1.2, e.pos.z))) continue;
    const s = a * 6 + d * 0.15; if (s < bs) { bs = s; best = e; }
  }
  return best;
}
function separate() { // bodies never overlap
  const bodies = [P, ...state.enemies.filter(e => !e.dead), ...state.family.filter(f => f.mode !== 'out')];
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const a = bodies[i], b = bodies[j];
    if (Math.abs(a.pos.y - b.pos.y) > 1) continue;
    if ((a === P && b.holding) || (b === P && a.holding)) continue;
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), m = a.r + b.r;
    if (d >= m || d < 1e-6) continue;
    const push = (m - d) / 2, nx = dx / d, nz = dz / d;
    const wa = a === P ? 0.3 : 1, wb = b === P ? 0.3 : 1;
    WORLD.move(a.pos, -nx * push * wa, -nz * push * wa, a.r); WORLD.move(b.pos, nx * push * wb, nz * push * wb, b.r);
  }
}
function updateLines(dt) {
  // lines that waited too long are stale: a taunt from the stairwell never plays in the courtyard
  while (state.lines.length && state.t - state.lines[0].at > 7 && !state.cut.on) state.lines.shift();
  if (!state.line && state.lines.length) { state.line = state.lines.shift(); state.line.t = 0; }
  if (state.line && state.lines.length > 2) state.line.dur = Math.min(state.line.dur, state.line.t + 0.8); // hurry when lines pile up
  if (state.line) { state.line.t += dt; if (state.line.t >= state.line.dur) state.line = null; }
}

// ---- Drawing: poses, camera, HUD ----------------------------------------------------------
function poseAll(t) {
  const A = ACTORS;
  // Dre
  {
    const h = P.model; A.rest(h);
    h.root.position.set(P.pos.x, P.pos.y, P.pos.z); h.root.rotation.y = P.f;
    if (P.state === 'dead') { A.down(h, P.deadT * 2); }
    else if (P.state === 'dodge') A.roll(h, P.st / tune.dodge_time);
    else {
      const amt = Math.min(1, P.speed / tune.sprint_speed);
      A.gait(h, P.phase, amt, t);
      if (P.crouch > 0.02) A.crouch(h, P.crouch);
      if (P.aimK > 0.05) A.aim(h, cam.pitch, P.aimK);
      else if (P.state === 'punch') { A.guard(h, 1); A.punch(h, P.which, P.st / tune[PUNCHES[P.which] + '_time']); }
      else if (P.guardK > 0.02) A.guard(h, P.guardK);
      if (P.father > 0.02 && P.aimK < 0.5 && P.state !== 'punch') { // father: guard down, hand out to Nia, eyes on her
        const k = P.father * (1 - P.guardK);
        h.armL.sh.rotation.x = h.armL.sh.rotation.x * (1 - k) + 0.05 * k; h.armL.sh.rotation.z = h.armL.sh.rotation.z * (1 - k) + 0.32 * k; h.armL.el.rotation.x *= (1 - k);
        h.neck.rotation.y = 0.55 * k; h.neck.rotation.x = 0.35 * k; h.torso.rotation.x += 0.08 * k;
      }
      if (P.hurtT < 0.25) A.hitReact(h, 1 - P.hurtT / 0.25);
      if (P.adren > 0.01) { // steady voice, shaking hands
        const a = P.adren;
        for (const arm of [h.armL, h.armR]) { arm.hand.rotation.z = Math.sin(t * 47 + (arm === h.armL ? 1 : 0)) * 0.22 * a; arm.hand.rotation.x = Math.sin(t * 39) * 0.15 * a; arm.el.rotation.x += Math.sin(t * 33) * 0.05 * a; }
      }
    }
    h.gun.visible = P.hasGun && (P.aimK > 0.3 || P.firedT < 1.2);
    h.root.visible = cam.dist > 0.55 || state.cut.on;
  }
  // enemies
  for (const e of state.enemies) {
    const h = e.model; A.rest(h); h.root.position.set(e.pos.x, e.pos.y, e.pos.z); h.root.rotation.y = e.f;
    if (e.dead) { A.down(h, e.deadT * 2.5); continue; }
    A.gait(h, e.phase, Math.min(1, e.speed / 5), t + e.slot);
    if (e.kind === 'shooter') {
      if (e.state === 'aim' || e.state === 'fire') { h.armR.sh.rotation.x = -1.5; h.armR.el.rotation.x = -0.05; h.armL.sh.rotation.x = -1.3; h.armL.sh.rotation.z = -0.5; h.armL.el.rotation.x = -0.4; if (e.state === 'fire' && e.st < 0.06) h.armR.sh.rotation.x -= 0.25; }
      else { h.armR.sh.rotation.x = -0.7; h.armR.el.rotation.x = -0.6; }
    } else if (e.state === 'windup') A.windup(h, e.kind, Math.min(1, e.st / tune[e.kind + '_windup']));
    else if (e.state === 'strike' || e.state === 'recover') A.strike(h, e.kind, e.state === 'strike' ? Math.min(1, e.st / 0.15) : 1);
    else if (e.kind === 'runner') A.guard(h, 0.7);
    if (e.state === 'stun' || e.hurt > 0) A.hitReact(h, e.state === 'stun' ? 1 - e.st / tune.hitstun : e.hurt / 0.18);
  }
  // family and neighbors
  for (const f of state.family) {
    const h = f.model; A.rest(h); h.root.position.set(f.pos.x, f.pos.y, f.pos.z); h.root.rotation.y = f.f;
    h.root.visible = true;
    A.gait(h, f.phase, Math.min(1, f.speed / 6), t + (f.id === 'kev' ? 1 : 0));
    if (f.mode === 'idle' && f.id === 'nia' && !state.flags.nia) A.cower(h, 1, t);
    if (f.mode === 'hold' && f.speed < 0.3) A.cower(h, 1, t);
    if (f.holding) { h.armR.sh.rotation.x = -0.25; h.armR.sh.rotation.z = -0.75; h.armR.el.rotation.x = -0.2; h.neck.rotation.x = -0.25; h.neck.rotation.y = -0.4; }
    if (f.id === 'kev' && WORLD.zoneAt(f.pos).inside && f.mode !== 'hold') { h.armR.sh.rotation.x = -1.1; h.armR.el.rotation.x = -0.4; }
  }
  // Kev's phone light in the dark building
  const kev = state.family[1];
  if (state.flags.blackout && WORLD.zoneAt(kev.pos).inside && WORLD.zoneAt(kev.pos).name !== 'store') {
    LT.flash.intensity = 40; LT.flash.position.set(kev.pos.x + Math.sin(kev.f) * 0.3, kev.pos.y + 1.3, kev.pos.z + Math.cos(kev.f) * 0.3);
    LT.flash.target.position.set(kev.pos.x + Math.sin(kev.f) * 4, kev.pos.y + 0.4, kev.pos.z + Math.cos(kev.f) * 4);
  } else LT.flash.intensity = 0;
  for (const c of state.civs) {
    const h = c.model; if (!h.root.visible) continue;
    A.rest(h); h.root.position.set(c.pos.x, c.pos.y, c.pos.z); h.root.rotation.y = c.f;
    A.gait(h, c.phase, Math.min(1, c.speed / 6), t);
    if (c.pinned || (c.rescued && !c.safe && c.speed < 0.2)) A.cower(h, 1, t);
  }
  const o = state.ortiz, h = o.model; A.rest(h); h.root.position.set(o.pos.x, o.pos.y, o.pos.z); h.root.rotation.y = o.f;
  A.gait(h, o.phase, Math.min(1, o.speed / 6), t);
  if (o.holding) { h.armL.sh.rotation.x = -1.4; h.armL.sh.rotation.z = 0.6; h.armR.sh.rotation.x = -2.6 + Math.sin(t * 8) * 0.4; h.armR.el.rotation.x = -0.6; }
  else { h.armL.sh.rotation.x = -0.8; h.armL.el.rotation.x = -1; h.armR.sh.rotation.x = -0.8; h.armR.el.rotation.x = -1; }
  if (DOORS.back.open) DOORS.back.pivot.rotation.y = -1.7 * DOORS.back.t;
}
function placeCamera(dt) {
  if (state.cut.on) {
    const t = state.cut.t; let i = 0; while (i < CUT_SHOTS.length - 2 && t > CUT_SHOTS[i + 1][0]) i++;
    const a = CUT_SHOTS[i], b = CUT_SHOTS[i + 1], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), e = k * k * (3 - 2 * k);
    camera.position.set(...a[1].map((v, j) => v + (b[1][j] - v) * e));
    camera.lookAt(...a[2].map((v, j) => v + (b[2][j] - v) * e));
    cam.dist = 3; return;
  }
  const inside = WORLD.zoneAt(P.pos).inside;
  const want = P.aimK > 0.5 ? tune.cam_dist_aim : inside ? tune.cam_dist_inside : tune.cam_dist;
  const crouchY = P.state === 'dead' ? 0.6 : 1.6 - 0.45 * P.crouch;
  const piv = V(P.pos.x, P.pos.y + crouchY, P.pos.z);
  const right = { x: -Math.cos(cam.yaw), z: Math.sin(cam.yaw) };
  // the shoulder offset pulls in first if a wall is beside Dre
  let sh = tune.cam_shoulder * (0.6 + 0.6 * P.aimK);
  const sd = { x: right.x, y: 0, z: right.z };
  const st = WORLD.ray(piv, sd, sh + 0.25, false, true); if (st < Infinity) sh = Math.max(0, st - 0.25);
  const sp = V(piv.x + right.x * sh, piv.y, piv.z + right.z * sh);
  const f = camForward(), back = { x: -f.x, y: -f.y, z: -f.z };
  // sweep a small cluster of rays, so the camera never slips past a door jamb or a corner
  const up = { x: -Math.sin(cam.pitch) * Math.sin(cam.yaw), y: Math.cos(cam.pitch), z: -Math.sin(cam.pitch) * Math.cos(cam.yaw) };
  let hitT = Infinity;
  for (const [a, b] of [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.16], [0, -0.16]]) {
    const o = V(sp.x + right.x * a + up.x * b, sp.y + up.y * b, sp.z + right.z * a + up.z * b);
    hitT = Math.min(hitT, WORLD.ray(o, back, want + 0.3, false, true));
  }
  const maxD = hitT < Infinity ? Math.max(0.12, hitT - 0.3) : want;
  // snap in when a wall comes between, ease out when it clears
  cam.dist = maxD < cam.dist ? maxD : Math.min(maxD, cam.dist + 4 * dt);
  // back against a wall: rise and look over Dre's shoulder instead of pressing into the wall
  if (cam.dist < 0.9) {
    // probe straight up from both the pivot and the camera's own spot, so a door lintel is never entered
    const cp = V(sp.x + back.x * cam.dist, sp.y + back.y * cam.dist, sp.z + back.z * cam.dist);
    const upT = Math.min(WORLD.ray(sp, { x: 0, y: 1, z: 0 }, 1.2, false, true), WORLD.ray(cp, { x: 0, y: 1, z: 0 }, 1.2, false, true));
    const lift = Math.min(upT - 0.3, (0.9 - cam.dist) * 0.8);
    if (lift > 0) sp.y += lift;
  }
  const shake = cam.shake; cam.shake = Math.max(0, cam.shake - dt * 1.2);
  const tt = state.t * 60;
  camera.position.set(sp.x + back.x * cam.dist + Math.sin(tt * 1.7) * shake * 0.3, sp.y + back.y * cam.dist + Math.sin(tt * 2.3) * shake * 0.3, sp.z + back.z * cam.dist);
  camera.lookAt(sp.x + f.x * 10, sp.y + f.y * 10, sp.z + f.z * 10);
  const fov = 60 - 14 * P.aimK; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
let lastDraw = 0;
function render3D() {
  const now = clock.now(), dt = Math.min(0.1, Math.max(0, now - lastDraw)); lastDraw = now;
  poseAll(state.t);
  if (scene === 'title' || scene === 'figures') titleCamera();
  // lasers: a red line from every shooter taking aim
  for (const e of state.enemies) {
    if (e.dead || e.state !== 'aim') continue;
    const g = muzzleOf(e.model, e.pos, e.f), c = chestOf(P.pos, P.crouch);
    line(g, V(c.x, c.y + Math.sin(state.t * 30) * 0.05, c.z), laserMat, 0.001);
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    const q = fx[i]; q.life -= dt;
    if (q.sprite) q.obj.material.opacity = Math.max(0, q.life / q.max);
    if (q.life <= 0) { scene3.remove(q.obj); if (q.obj.geometry && !q.sprite) q.obj.geometry.dispose(); fx.splice(i, 1); }
  }
  LT.muzzle.intensity *= 0.55; muzzleSprite.material.opacity *= 0.5;
  WORLD.update(dt, camera, state.t);
  if (LT.moon.castShadow) { LT.moon.position.set(P.pos.x - 30, 40, P.pos.z + 30); LT.moon.target.position.set(P.pos.x, 0, P.pos.z); }
  renderer.toneMappingExposure = tune.exposure; renderer.render(scene3, camera);
}
function titleCamera() {
  const t = state.t;
  if (scene === 'figures') { camera.position.set(-18, 1.7, 12.5); camera.lookAt(-18, 1.0, 6); return; }
  camera.position.set(-20 + Math.sin(t * 0.08) * 8, 4.2, -9 + Math.cos(t * 0.08) * 3);
  camera.lookAt(-14, 2.5, 10);
}
function hud() {
  ctx.clearRect(0, 0, W, H);
  if (scene === 'figures') return;
  const g = ctx;
  // vignette, darker when hurt
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  const hurt = Math.max(state.flash, scene === 'play' && P.hp < 35 ? 0.35 + 0.15 * Math.sin(state.t * 6) : 0);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, hurt > 0.01 ? `rgba(120,0,0,${0.45 + hurt * 0.4})` : 'rgba(0,0,0,0.55)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  if (state.cut.on || state.flags.won) { const b = state.cut.on ? 78 : 60; g.fillStyle = '#000'; g.fillRect(0, 0, W, b); g.fillRect(0, H - b, W, b); }
  if (!state.cut.on) {
    // objective
    shadowText('OBJECTIVE', 32, 34, 14, '#ffb347', 'left');
    shadowText(objective(), 32, 56, 21, '#f4efe6', 'left');
    // health
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(30, H - 52, 264, 20);
    const hp = Math.max(0, P.hp / tune.player_hp);
    g.fillStyle = hp < 0.35 ? '#ff2a2a' : '#8e2433'; g.fillRect(32, H - 50, 260 * hp, 16);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(32, H - 50, 260 * hp, 5);
    shadowText('DRE', 32, H - 66, 15, '#ffb347', 'left');
    // ammo
    if (P.hasGun) {
      shadowText(`${P.mag}`, W - 96, H - 46, 34, P.mag ? '#f4efe6' : '#ff5050', 'right');
      shadowText(`/ ${P.reserve}`, W - 32, H - 42, 20, '#b8b2a6', 'right');
      drawPistol(W - 190, H - 52);
      if (P.reloadT > 0) shadowText('RELOADING', W - 32, H - 78, 14, '#ffb347', 'right');
    }
    // crosshair
    if (P.aimK > 0.5) {
      const c = state.marker > 0 ? '#ff4040' : '#f4efe6';
      g.strokeStyle = c; g.lineWidth = 2;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.beginPath(); g.moveTo(W / 2 + dx * 7, H / 2 + dy * 7); g.lineTo(W / 2 + dx * 16, H / 2 + dy * 16); g.stroke(); }
      if (state.marker > 0) { g.beginPath(); g.moveTo(W / 2 - 9, H / 2 - 9); g.lineTo(W / 2 + 9, H / 2 + 9); g.moveTo(W / 2 + 9, H / 2 - 9); g.lineTo(W / 2 - 9, H / 2 + 9); g.stroke(); }
    }
    // incoming-shot warning
    if (state.enemies.some(e => !e.dead && e.state === 'aim')) {
      g.strokeStyle = `rgba(255,40,40,${0.35 + 0.3 * Math.sin(state.t * 18)})`; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);
      shadowText('INCOMING', W / 2, 104, 16, '#ff5050');
    }
    if (state.prompt) {
      g.fillStyle = 'rgba(0,0,0,0.6)'; const w = g.measureText ? 22 * state.prompt.length * 0.5 + 40 : 300;
      g.fillRect(W / 2 - w / 2, H * 0.66 - 18, w, 36); shadowText(state.prompt, W / 2, H * 0.66, 20, '#ffd28a');
    }
    if (state.hint) {
      const ls = state.hint.txt.split('\n'); const a = Math.min(1, state.hint.t);
      g.globalAlpha = a; g.fillStyle = 'rgba(5,10,25,0.72)'; g.fillRect(W / 2 - 400, 84, 800, 18 + ls.length * 26);
      ls.forEach((l, i) => shadowText(l, W / 2, 106 + i * 26, 18, '#e9eef7', 'center', 'normal'));
      g.globalAlpha = 1;
    }
    if (state.toast) { const a = Math.min(1, state.toast.t); g.globalAlpha = a; shadowText(state.toast.txt, W - 32, 40, 20, '#ffb347', 'right'); g.globalAlpha = 1; }
  }
  if (state.line) { // subtitles
    const L = state.line, who = L.who;
    const col = who === 'Dre' ? '#ffb347' : who.startsWith('Static') ? '#ff5a5a' : '#9fd3ff';
    const y = H - (state.cut.on ? 120 : 100);
    shadowText(who.toUpperCase(), W / 2, y - 22, 15, col);
    wrap(L.txt, 66).forEach((l, i) => shadowText(l, W / 2, y + i * 26, 22, '#ffffff', 'center', 'normal'));
  }
  if (state.cut.on) shadowText('Enter: skip', W - 24, H - 30, 14, '#888', 'right', 'normal');
}
function wrap(s, n) { const out = []; let cur = ''; for (const w of s.split(' ')) { if ((cur + ' ' + w).trim().length > n) { out.push(cur.trim()); cur = w; } else cur += ' ' + w; } if (cur.trim()) out.push(cur.trim()); return out; }
function drawPistol(x, y) {
  const g = ctx; g.fillStyle = '#d8d2c6';
  g.fillRect(x, y, 54, 12); g.fillRect(x + 36, y + 10, 12, 20); g.fillRect(x + 48, y + 3, 6, 4);
  g.fillStyle = '#8e2433'; g.fillRect(x + 4, y + 3, 26, 3);
}

// ---- Scenes ----------------------------------------------------------------------------------
let figureModels = null;
function figures() {
  if (figureModels) return;
  const kinds = [['dre', 'Dre'], ['nia', 'Nia'], ['kev', 'Kev'], ['pearl', 'Ms. Pearl'], ['junior', 'Junior'], ['rosa', 'Rosa'], ['ortiz', 'Mr. Ortiz'], ['runner', 'Runner'], ['shooter', 'Shooter'], ['brute', 'Brute']];
  figureModels = kinds.map(([k, n], i) => {
    const h = newModel(k); h.root.position.set(-24.3 + i * 1.4, 0, 6.5); h.root.rotation.y = 0.15; h.name = n;
    if (h.gun) h.gun.visible = k === 'dre' || k === 'shooter';
    return h;
  });
  // hide the level cast for the lineup
  [P.model, ...state.family.map(f => f.model), ...state.civs.map(c => c.model), state.ortiz.model].forEach(m => m.root.position.y = -50);
}
const scenes = {
  figures: {
    update(dt) { state.t += dt; },
    draw() {
      figures();
      for (const h of figureModels) { ACTORS.rest(h); ACTORS.gait(h, 0, 0, state.t); if (h.kind === 'dre') ACTORS.guard(h, 1); if (h.kind === 'shooter') { h.armR.sh.rotation.x = -1.5; h.armR.el.rotation.x = -0.05; } }
      camera.position.set(-18, 1.7, 13); camera.lookAt(-18, 1.0, 6.5);
      scene3.children.filter(o => o.isHemisphereLight).forEach(l => l.intensity = 2.2);
      WORLD.update(1 / 60, camera, state.t);
      renderer.render(scene3, camera);
      ctx.clearRect(0, 0, W, H);
      for (const h of figureModels) {
        _v.set(h.root.position.x, -0.15, h.root.position.z).project(camera);
        shadowText(h.name, (_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H + 10, 16, '#f4efe6');
      }
      shadowText('HOLD THE BLOCK · CAST', W / 2, 40, 24, '#ffb347');
    },
  },
  title: {
    update(dt) { state.t += dt; if (pressed('Enter') || pressed('Space')) { reset(); scene = 'play'; events.push({ type: 'start' }); } },
    draw() {
      render3D(); ctx.clearRect(0, 0, W, H);
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(2,6,16,0.75)'); g.addColorStop(0.6, 'rgba(2,6,16,0.25)'); g.addColorStop(1, 'rgba(2,6,16,0.85)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      shadowText('HOLD THE BLOCK', W / 2, 170, 96, '#ffb347');
      shadowText('One summer blackout. One block. Get your family out.', W / 2, 238, 22, '#e9eef7', 'center', 'normal');
      CONTROLS.forEach((c, i) => shadowText(c, W / 2, 360 + i * 34, 19, '#cfd6e2', 'center', 'normal'));
      shadowText('Enter to start', W / 2, H - 70, 28, '#ffffff');
    },
  },
  play: {
    update(dt) {
      if (pressed('KeyP') || pressed('Escape')) { scene = 'pause'; if (document.exitPointerLock && pointerLocked) document.exitPointerLock(); return; }
      playStep(dt);
    },
    draw() { render3D(); hud(); },
  },
  pause: {
    update() { if (pressed('KeyP') || pressed('Escape') || pressed('Enter')) scene = 'play'; },
    draw() { render3D(); hud(); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H); shadowText('PAUSED', W / 2, H / 2 - 120, 48, '#fff'); CONTROLS.forEach((c, i) => shadowText(c, W / 2, H / 2 - 40 + i * 32, 18, '#cfd6e2', 'center', 'normal')); shadowText('P to resume', W / 2, H - 80, 22, '#ffb347'); },
  },
  over: {
    update(dt) {
      state.t += dt;
      if (pressed('KeyR') || pressed('Enter')) { loadCheckpoint(); scene = 'play'; }
    },
    draw() {
      render3D(); hud(); ctx.fillStyle = 'rgba(10,20,45,0.6)'; ctx.fillRect(0, 0, W, H);
      shadowText('DRE IS DOWN', W / 2, H / 2 - 40, 56, '#ff5050');
      shadowText('Nia needs you. R to try again from: ' + CHECKPOINTS[state.cp.i].name, W / 2, H / 2 + 30, 24, '#e9eef7', 'center', 'normal');
    },
  },
  results: {
    update(dt) { state.t += dt; if (pressed('Enter')) { reset(); scene = 'play'; events.push({ type: 'start' }); } },
    draw() {
      render3D(); ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(2,6,16,0.72)'; ctx.fillRect(0, 0, W, H);
      const s = state.stats, m = Math.floor(state.time / 60), sec = Math.floor(state.time % 60);
      shadowText('YOU HELD THE BLOCK', W / 2, 150, 64, '#ffb347');
      shadowText('Nia, Kev, Rosa and Mr. Ortiz made it out the back.', W / 2, 210, 22, '#e9eef7', 'center', 'normal');
      const rows = [['Time', `${m}:${String(sec).padStart(2, '0')}`], ['Static knocked out', s.kos], ['Neighbors rescued', `${state.civs.filter(c => c.rescued).length} of 3`], ['Accuracy', s.shots ? Math.round(100 * s.hits / s.shots) + '%' : '-'], ['Retries', s.deaths]];
      rows.forEach(([k, v], i) => { shadowText(k, W / 2 - 20, 300 + i * 44, 24, '#cfd6e2', 'right', 'normal'); shadowText(String(v), W / 2 + 20, 300 + i * 44, 26, '#fff', 'left'); });
      state.gained = `Held the block in ${m}:${String(sec).padStart(2, '0')}`;
      shadowText('Enter to play again', W / 2, H - 70, 26, '#ffffff');
    },
  },
};

// ---- Loop: fixed step, frame time clamped (the starter's) -----------------------------------
function step() {
  if (pressed('KeyM')) { setMuted(!muted); hit.delete('KeyM'); }
  scenes[scene].update(STEP); hit.clear();
}
let last, acc = 0, ALPHA = 1;
function tick() {
  const now = clock.now();
  acc += Math.min(now - last, 0.25); last = now;
  while (acc >= STEP) { step(); acc -= STEP; }
  ALPHA = acc / STEP;
  drawFrame();
}
function drawFrame() { scenes[scene].draw(); }
function frame() { tick(); requestAnimationFrame(frame); }
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }

// ---- What a check can read and drive (?manual=1 stops the loop; players never see it) ----
window.game = {
  get scene() { return scene; },
  get state() { return state; },
  press(code) { hit.add(code); },
  hold(code, on) { on ? down.add(code) : down.delete(code); },
  get events() { return events; },
  step(n = 1, draw = true, alpha = 1) {
    for (let i = 0; i < n; i++) step();
    if (draw) { ALPHA = alpha; drawFrame(); }
  },
  // for playtests: jump the scene, teleport, read the camera
  set scene(s) { scene = s; },
  cam, camera, WORLD, loadCheckpoint, saveCheckpoint, tune,
  hurt(d) { damagePlayer(d, state.player.pos, false); },
  get doors() { return DOORS; },
};

reset();
scene = params.get('scene') || 'title';
if (scene === 'play' && params.get('skip') === '1') endCut(true);
last = clock.now(); lastDraw = last;
if (params.get('manual') === '1') drawFrame();
else { requestAnimationFrame(frame); setInterval(timer, 50); }
