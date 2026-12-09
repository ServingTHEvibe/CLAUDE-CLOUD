// PROTOTYPE - NOT FOR PRODUCTION
// Scripted playtest for Hold the Block: a bot plays the level through window.game (keys and the
// camera yaw a mouse would set) and checks the camera, bodies and progression every step.
// Run: node evidence/playtest.js <scenario> [outdir]   scenarios: full, reload, backtrack, order
const { chromium } = require('playwright');
const path = require('path');
const scenario = process.argv[2] || 'full';
const out = process.argv[3] || path.join(__dirname, 'playtest');
require('fs').mkdirSync(out, { recursive: true });

const BOT = () => {
  const g = game, W = g.WORLD;
  const S = () => g.state, P = () => g.state.player;
  const dxz = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const V = (x, y, z) => ({ x, y, z });
  const R = { camBad: {}, camSamples: {}, famBad: 0, famCatch: 0, famMaxFollow: 0, enemyBad: 0, punches: 0, punchHits: 0, shots: 0, shotHits: 0,
    dodges: 0, deaths: 0, log: [], stall: null, steps: 0, maxStallSec: 0 };
  let path = null, pi = 0, pathT = 0, goalKey = '', lastProgress = 0, progKey = '', tick = 0, mode = { rescueFirst: false, noFight: false, skipRosa: false, goal: null };
  const keys = new Set();
  function hold(k, on) { if (on && !keys.has(k)) { g.hold(k, true); keys.add(k); } if (!on && keys.has(k)) { g.hold(k, false); keys.delete(k); } }
  function releaseAll() { for (const k of [...keys]) hold(k, false); }
  function steer(t) {
    const p = P().pos, key = `${t.x.toFixed(1)},${t.z.toFixed(1)}`;
    pathT -= 1 / 60;
    if (key !== goalKey || pathT <= 0 || !path) { goalKey = key; pathT = 0.6; path = W.walkable(p, t) ? [t] : (W.path(p, t) || [t]); pi = 0; }
    while (pi < path.length - 1 && dxz(path[pi], p) < 0.45) pi++;
    if (pi < path.length - 1 && tick % 3 === 0 && W.walkable(p, path[pi + 1])) pi++;
    const n = path[pi];
    g.cam.yaw = Math.atan2(n.x - p.x, n.z - p.z);
    hold('KeyW', dxz(t, p) > 0.6);
  }
  function enemies() { return S().enemies.filter(e => !e.dead); }
  function sees(a, b) { return W.sees(V(a.x, a.y + 1.45, a.z), V(b.x, b.y + 1.2, b.z)); }
  function fight() {
    const p = P(), E = enemies(); if (!E.length || mode.noFight) return false;
    E.sort((a, b) => dxz(a.pos, p.pos) - dxz(b.pos, p.pos));
    const n = E[0], d = dxz(n.pos, p.pos);
    // dodge a wind-up that is about to land
    const threat = E.find(e => e.state === 'windup' && dxz(e.pos, p.pos) < 2.6 && e.st > g.tune[e.kind + '_windup'] * 0.6);
    if (threat && p.dodgeCd <= 0 && tick % 2 === 0) {
      g.cam.yaw = Math.atan2(p.pos.x - threat.pos.x, p.pos.z - threat.pos.z) + Math.PI; hold('KeyK', false);
      hold('KeyS', true); g.press('Space'); R.dodges++; return true;
    }
    hold('KeyS', false);
    if (d < 2.0 && Math.abs(n.pos.y - p.pos.y) < 1) { // brawl
      hold('KeyK', false); hold('KeyW', false);
      g.cam.yaw = Math.atan2(n.pos.x - p.pos.x, n.pos.z - p.pos.z);
      if (tick % 8 === 0) g.press('KeyJ');
      return true;
    }
    const ammo = p.mag + p.reserve;
    const vis = E.filter(e => dxz(e.pos, p.pos) < 24 && sees(p.pos, e.pos));
    if (p.hasGun && ammo > 0 && vis.length && (vis[0].kind !== 'runner' || dxz(vis[0].pos, p.pos) > 4)) { // shoot
      hold('KeyW', false); hold('KeyK', true);
      if (tick % 13 === 0) g.press('KeyJ');
      return true;
    }
    hold('KeyK', false);
    if (d < 30) { steer(n.pos); return true; }
    return false;
  }
  function goal() {
    const s = S(), p = P(), f = s.flags, enc = id => s.encs.find(e => e.id === id), civ = id => s.civs.find(c => c.id === id);
    if (mode.goal) return mode.goal();
    if (!f.nia) return { at: s.family[0].pos, talk: true };
    if (!f.kev) return { at: s.family[1].pos, talk: true };
    if (!enc('stair').cleared) return { at: V(-5.5, 0, 3) };
    if (!p.hasGun) { const pk = s.pickups.find(k => k.kind === 'pistol'); return pk ? { at: pk.pos } : { at: V(-5.5, 0, 3) }; }
    const court = enc('court');
    if (!court.cleared || !civ('pearl').rescued || !civ('junior').rescued) {
      if (!court.active && !court.cleared) return { at: V(-13, 0, 4) };
      for (const id of ['junior', 'pearl']) if (civ(id).pinned && (mode.rescueFirst || !enemies().some(e => dxz(e.pos, civ(id).pos) < 8) || court.cleared)) return { at: civ(id).pos, talk: true };
      return { at: V(-20, 0, 6) };
    }
    if (!f.storeOpen && !enc('store').active && !enc('store').cleared) return { at: V(-23, 0, -18.5) };
    if (civ('rosa').pinned && !mode.skipRosa && (mode.rescueFirst || f.storeOpen || !enemies().some(e => dxz(e.pos, civ('rosa').pos) < 5))) return { at: civ('rosa').pos, talk: true };
    if (!f.storeOpen) return { at: V(-23, 0, -24) };
    return { at: V(-18, 0, -33.5) };
  }
  function check() {
    const s = S(), p = P(), cam = g.camera.position, zn = W.zoneAt(p.pos).name;
    if (!s.cut.on && g.scene === 'play' && p.state !== 'dead') {
      R.camSamples[zn] = (R.camSamples[zn] || 0) + 1;
      const inside = W.solids.some(b => b.on && !b.nocam && cam.x > b.x0 + 0.02 && cam.x < b.x1 - 0.02 && cam.y > b.y0 + 0.02 && cam.y < b.y1 - 0.02 && cam.z > b.z0 + 0.02 && cam.z < b.z1 - 0.02);
      const head = V(p.pos.x, p.pos.y + 1.5 - 0.45 * p.crouch, p.pos.z);
      const blocked = !W.sees({ x: cam.x, y: cam.y, z: cam.z }, head, false);
      if (inside || blocked) { R.camBad[zn] = (R.camBad[zn] || 0) + 1; if ((R.camBad[zn] | 0) < 4) R.log.push(`camera ${inside ? 'inside wall' : 'view blocked'} in ${zn} at ${cam.x.toFixed(2)},${cam.y.toFixed(2)},${cam.z.toFixed(2)} player ${p.pos.x.toFixed(2)},${p.pos.y.toFixed(2)},${p.pos.z.toFixed(2)} dist ${g.cam.dist.toFixed(2)}`); }
    }
    for (const f of s.family) {
      if (f.mode === 'idle' || f.mode === 'out') continue;
      const gnd = W.groundAt(f.pos.x, f.pos.z, f.pos.y + 0.3);
      if (gnd === -Infinity || Math.abs(gnd - f.pos.y) > 0.6 || W.overlaps(f.pos.x, f.pos.y, f.pos.z, f.r * 0.6)) { R.famBad++; if (R.famBad < 4) R.log.push(`family ${f.id} off floor/in wall at ${JSON.stringify(f.pos)}`); }
      if (f.mode === 'follow') R.famMaxFollow = Math.max(R.famMaxFollow, dxz(f.pos, p.pos));
    }
    for (const e of s.enemies) if (!e.dead && (W.groundAt(e.pos.x, e.pos.z, e.pos.y + 0.3) === -Infinity || W.overlaps(e.pos.x, e.pos.y, e.pos.z, e.r * 0.6))) { R.enemyBad++; if (R.enemyBad < 4) R.log.push(`enemy ${e.kind} in wall at ${JSON.stringify(e.pos)}`); }
    for (const ev of g.events.splice(0)) {
      if (ev.type === 'punch') R.punches++; if (ev.type === 'punch-hit') R.punchHits++;
      if (ev.type === 'shot-hit') { R.shots++; R.shotHits++; } if (ev.type === 'shot-miss') R.shots++;
      if (ev.type === 'family-catchup') { R.famCatch++; R.log.push(`family catch-up ${ev.id} (${ev.why}, ${ev.mode}) from ${ev.from.x.toFixed(1)},${ev.from.y.toFixed(1)},${ev.from.z.toFixed(1)} player ${P().pos.x.toFixed(1)},${P().pos.y.toFixed(1)},${P().pos.z.toFixed(1)}`); }
      if (ev.type === 'death') R.deaths++;
      if (['checkpoint', 'encounter-start', 'encounter-clear', 'door', 'rescue', 'civ-safe', 'pickup', 'win', 'death', 'reload', 'talk', 'blackout', 'cut-end', 'results', 'over'].includes(ev.type)) R.log.push(`t=${s.t.toFixed(1)} ${ev.type}${ev.id !== undefined ? ' ' + ev.id : ''}${ev.kind ? ' ' + ev.kind : ''}`);
    }
    const key = JSON.stringify([s.flags, s.encs.map(e => [e.active, e.cleared, e.wave]), s.civs.map(c => c.rescued), p.hasGun, s.enemies.filter(e => e.dead).length]);
    if (key !== progKey) { progKey = key; lastProgress = s.t; }
    R.maxStallSec = Math.max(R.maxStallSec, s.t - lastProgress);
  }
  function step() {
    tick++; R.steps++;
    const s = S(), p = P();
    if (g.scene === 'play' && !s.cut.on && p.state !== 'dead' && !s.flags.won) {
      if (!fight()) {
        hold('KeyK', false);
        const gl = goal();
        if (gl) {
          steer(gl.at);
          if (gl.talk && dxz(gl.at, p.pos) < 1.5) { hold('KeyW', false); if (tick % 10 === 0) g.press('KeyE'); }
        }
      }
    } else { releaseAll(); if (g.scene === 'over' && tick % 120 === 0 && !mode.stayDown) g.press('KeyR'); }
    g.step(1, false);
    check();
  }
  function run(n, until) { for (let i = 0; i < n; i++) { step(); if (until && until()) return true; } return false; }
  return { R, run, step, mode, releaseAll, hold, P, S };
};

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  pg.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html') + '?manual=1&scene=title' + (process.env.PT_FULL ? '' : '&render=cheap'));
  await pg.waitForFunction(() => window.game);
  await pg.evaluate(`window.BOT = (${BOT.toString()})()`);
  const shot = async name => { await pg.evaluate(() => game.step(1, true)); await pg.screenshot({ path: path.join(out, `${scenario}-${name}.png`) }); };
  const run = (n, cond) => pg.evaluate(([n, c]) => BOT.run(n, c ? new Function('return ' + c) : null), [n, cond || null]);
  const st = () => pg.evaluate(() => { const s = game.state; return { t: +s.t.toFixed(1), scene: game.scene, p: s.player.pos, hp: Math.round(s.player.hp), flags: s.flags, encs: s.encs.map(e => `${e.id}:${e.active ? 'A' : ''}${e.cleared ? 'C' : ''}${e.wave}`), civs: s.civs.map(c => `${c.id}:${c.rescued ? 'R' : ''}${c.safe ? 'S' : ''}`), alive: s.enemies.filter(e => !e.dead).length, cp: s.cpIndex, gun: s.player.hasGun, ammo: s.player.mag + '/' + s.player.reserve, fam: s.family.map(f => f.id + ':' + f.mode) }; });
  const say = async (label) => console.log(label, JSON.stringify(await st()));
  // start: title -> intro -> watch a bit of the intro, then play
  await pg.evaluate(() => { game.press('Enter'); game.step(1, false); });
  await run(60 * 5); await shot('intro');
  await run(60 * 12, 'game.state.cut.on === false');
  const G = c => `(() => { const s = game.state, P = s.player, enc = id => s.encs.find(e => e.id === id), civ = id => s.civs.find(c => c.id === id); return ${c}; })()`;

  if (scenario === 'full' || scenario === 'order' || scenario === 'backtrack') {
    if (scenario === 'order') await pg.evaluate(() => { BOT.mode.rescueFirst = true; });
    await run(60 * 60, G('s.flags.nia && s.flags.kev')); await say('family found');
    await shot('apartment');
    if (scenario === 'order') { // rush the stairwell without fighting, try the locked lobby door
      await pg.evaluate(() => { BOT.mode.noFight = true; BOT.mode.goal = () => ({ at: { x: -7.4, y: 0, z: 4 } }); });
      await run(60 * 12); await say('rushed lobby door (should be locked)');
      console.log('lobby door open?', await pg.evaluate(() => game.doors.lobby.open));
      await pg.evaluate(() => { BOT.mode.noFight = false; BOT.mode.goal = null; });
    }
    await run(60 * 20, G("enc('stair').active")); await run(60 * 2); await shot('stairwell');
    if (scenario === 'backtrack') { // run back up into the apartment mid-fight
      await pg.evaluate(() => { BOT.mode.noFight = true; BOT.mode.goal = () => ({ at: { x: 5, y: 4, z: 4 } }); });
      await run(60 * 15); await say('backtracked to apartment mid-stairwell fight');
      console.log('enemies:', JSON.stringify(await pg.evaluate(() => game.state.enemies.map(e => [e.kind, e.state, e.pos.x.toFixed(1), e.pos.y.toFixed(1), e.pos.z.toFixed(1)]))));
      await pg.evaluate(() => { BOT.mode.noFight = false; BOT.mode.goal = null; });
    }
    await run(60 * 90, G("enc('stair').cleared && P.hasGun")); await say('stair cleared + gun');
    await run(60 * 20, G("enc('court').active")); await run(60 * 3); await shot('courtyard');
    if (scenario === 'backtrack') {
      await run(60 * 40, G("civ('junior').rescued"));
      await pg.evaluate(() => { BOT.mode.noFight = true; BOT.mode.goal = () => ({ at: { x: 5, y: 4, z: 4 } }); });
      await run(60 * 30); await say('backtracked to apartment mid-courtyard');
      await pg.evaluate(() => { BOT.mode.noFight = false; BOT.mode.goal = null; });
    }
    if (scenario === 'order') {
      await run(60 * 6); console.log('gate open early?', await pg.evaluate(() => game.doors.gate.open));
    }
    await run(60 * 150, G("enc('court').cleared && civ('pearl').rescued && civ('junior').rescued")); await say('courtyard done');
    if (scenario === 'backtrack') { // all the way back home and out again: does the family keep up?
      await pg.evaluate(() => { BOT.mode.goal = () => ({ at: { x: 5, y: 4, z: 4 } }); });
      await run(60 * 50, G('P.pos.y > 3.9 && P.pos.x > 1')); await say('back in apartment after courtyard');
      await pg.evaluate(() => { BOT.mode.goal = null; });
    }
    await run(60 * 60, G("enc('store').active")); await run(60 * 2); await shot('store');
    if (scenario === 'order') {
      await pg.evaluate(() => { BOT.mode.skipRosa = true; });
      await run(60 * 120, G('s.flags.storeOpen')); await run(60 * 25); await say('at back door without Rosa (should not win)');
      await pg.evaluate(() => { BOT.mode.skipRosa = false; });
    }
    await run(60 * 120, G('s.flags.storeOpen')); await run(60 * 1); await shot('escape');
    await run(60 * 90, G('s.flags.won')); await say('won'); await run(60 * 2); await shot('win');
    await run(60 * 10, "game.scene === 'results'"); await shot('results');
  }
  if (scenario === 'reload') {
    // die in each fight and retry from its checkpoint; check what came back
    const die = async (label) => {
      await pg.evaluate(() => { BOT.mode.stayDown = true; game.hurt(9999); }); await run(60 * 3, "game.scene === 'over'"); await pg.evaluate(() => { BOT.mode.stayDown = false; });
      await shot('over-' + label);
      const before = await st();
      await pg.evaluate(() => { game.press('KeyR'); game.step(1, false); });
      const after = await st();
      console.log('DIED in', label, '\n  before:', JSON.stringify(before), '\n  after :', JSON.stringify(after));
      const ok = await pg.evaluate(() => { const s = game.state, W = game.WORLD; return s.family.map(f => ({ id: f.id, onFloor: W.groundAt(f.pos.x, f.pos.z, f.pos.y + 0.3) > -Infinity && !W.overlaps(f.pos.x, f.pos.y, f.pos.z, 0.2), d: Math.hypot(f.pos.x - s.player.pos.x, f.pos.z - s.player.pos.z).toFixed(1) })); });
      console.log('  family after reload:', JSON.stringify(ok));
    };
    await run(60 * 60, G('s.flags.nia && s.flags.kev'));
    await run(60 * 30, G("enc('stair').active && s.enemies.filter(e=>e.dead).length >= 1")); await die('stairwell');
    await run(60 * 120, G("enc('stair').cleared && P.hasGun"));
    await run(60 * 120, G("enc('court').wave === 1 && civ('junior').rescued")); await die('courtyard');
    await run(60 * 200, G("enc('court').cleared && civ('pearl').rescued && civ('junior').rescued"));
    await run(60 * 150, G('s.flags.storeOpen')); await run(60 * 2); await die('store-escape');
    await run(60 * 200, G('s.flags.won')); await say('won after reloads');
  }
  const R = await pg.evaluate(() => BOT.R);
  console.log('\nREPORT', scenario, JSON.stringify({ ...R, log: undefined }, null, 0));
  console.log(R.log.join('\n'));
  console.log('page errors:', errs.length ? errs.slice(0, 10).join('\n') : 'none');
  await b.close();
})();
