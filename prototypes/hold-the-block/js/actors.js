// PROTOTYPE - NOT FOR PRODUCTION
// Every person in Hold the Block: a jointed figure built from shaped parts, posed procedurally.
// Figures face +z; their right side is -x. Arm and leg joints swing on x (negative = forward).
'use strict';
const ACTORS = (() => {
  const mats = new Map();
  function mat(color, o = {}) {
    const k = color + JSON.stringify(o);
    if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85 }, o)));
    return mats.get(k);
  }
  function cap(r, len, m) { const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len), 4, 10); const x = new THREE.Mesh(g, m); x.castShadow = true; return x; }
  function bx(w, h, d, m) { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.castShadow = true; return x; }
  function sph(r, m, ws = 14) { const x = new THREE.Mesh(new THREE.SphereGeometry(r, ws, 10), m); x.castShadow = true; return x; }
  const G = () => new THREE.Group();

  // spec: proportions and outfit for one kind of person
  const SPECS = {
    dre: { s: 1.0, skin: 0x4a2c1d, shirt: 0x2f3136, jacket: 0x6e1f2b, sleeve: 0x4a1620, trim: 0xefe3c2, pants: 0x1c2433, shoe: 0xf2f0ea, sole: 0xb5874a, hair: 0x0e0b0a, beard: true, hood: 0x2f3136, wide: 1.08, patch: true },
    nia: { s: 0.56, skin: 0x5a3422, shirt: 0xd4508a, jacket: 0xf2c230, sleeve: 0xf2c230, pants: 0x6b4fa0, shoe: 0xffffff, sole: 0xd4508a, hair: 0x120b08, puffs: true, backpack: 0x6b4fa0, head: 1.25 },
    kev: { s: 0.96, skin: 0x553222, shirt: 0x1c1c1c, jacket: 0x2f8a4a, sleeve: 0x2f8a4a, trim: 0xf4f4f4, pants: 0x161616, shoe: 0xd33a2a, sole: 0xffffff, hair: 0x0e0b0a, headphones: true, wide: 0.92 },
    pearl: { s: 0.92, skin: 0x3e2418, shirt: 0x9a86c2, jacket: 0x9a86c2, sleeve: 0x9a86c2, pants: 0x9a86c2, shoe: 0x5a4030, sole: 0x2a1a10, hair: 0xb9b6b0, bun: true, glasses: true, skirt: true },
    junior: { s: 0.62, skin: 0x5a3422, shirt: 0xf08a2a, jacket: 0xf08a2a, sleeve: 0xf08a2a, pants: 0x2a4a8a, shoe: 0xffffff, sole: 0x2a2a2a, hair: 0x120b08, cap: 0x2d6fd2, head: 1.2 },
    rosa: { s: 0.94, skin: 0xa8734f, shirt: 0xf0f0ee, jacket: 0x2f6b3a, sleeve: 0xf0f0ee, pants: 0x222833, shoe: 0x2a2a2a, sole: 0xeeeeee, hair: 0x1a100a, ponytail: true, apron: 0x2f6b3a },
    ortiz: { s: 1.0, skin: 0x9a6a48, shirt: 0xeae6dc, jacket: 0xeae6dc, sleeve: 0xeae6dc, pants: 0x3a3a40, shoe: 0x2a1a10, sole: 0x111111, hair: 0x8a8580, mustache: true, apron: 0x5a7a3a, wide: 1.15 },
    runner: { s: 0.98, skin: 0x6a4630, shirt: 0x55585e, jacket: 0x55585e, sleeve: 0x55585e, pants: 0x2a2d33, shoe: 0x111111, sole: 0x666666, hair: 0x111111, beanie: 0x111114, mask: 0x111114, mark: true, wide: 0.95 },
    shooter: { s: 1.0, skin: 0x8a6a50, shirt: 0x3a3f2c, jacket: 0x4a5236, sleeve: 0x4a5236, pants: 0x1e2126, shoe: 0x111111, sole: 0x555555, hair: 0x111111, hoodUp: 0x4a5236, mask: 0x1a1c1e, mark: true, puffer: true, wide: 1.18, gun: true },
    brute: { s: 1.22, skin: 0x5a3a28, shirt: 0x2a2a2c, jacket: 0x34363a, sleeve: null, pants: 0x25282e, shoe: 0x111111, sole: 0x333333, hair: 0x111111, bald: true, mask: 0x8a8a8a, mark: true, wide: 1.35, pipe: true },
  };

  function makeHuman(kind) {
    const sp = SPECS[kind], s = sp.s, w = sp.wide || 1;
    const root = G(), body = G(); root.add(body); // body: offsets for dodge rolls and falls
    const hipH = 0.92 * s;
    const hips = G(); hips.position.y = hipH; body.add(hips);
    const pelvis = bx(0.34 * s * w, 0.16 * s, 0.2 * s, mat(sp.pants)); pelvis.position.y = 0.02 * s; hips.add(pelvis);
    const torso = G(); torso.position.y = 0.08 * s; hips.add(torso);
    const tl = 0.5 * s; // torso length
    // shirt / hoodie core
    const core = bx(0.36 * s * w, tl, 0.22 * s * (sp.puffer ? 1.35 : 1), mat(sp.shirt)); core.position.y = tl / 2; torso.add(core);
    if (sp.jacket !== sp.shirt || kind === 'dre') { // open jacket: two side panels and a back, the hoodie shows down the middle
      const jm = mat(sp.jacket, { roughness: 0.75 });
      for (const sx of [-1, 1]) { const p = bx(0.14 * s * w, tl * 0.98, 0.25 * s, jm); p.position.set(sx * 0.12 * s * w, tl / 2, 0.005); torso.add(p); }
      const back = bx(0.39 * s * w, tl * 0.98, 0.06 * s, jm); back.position.set(0, tl / 2, -0.1 * s); torso.add(back);
      if (sp.trim) { // rib-knit waistband and collar
        const tm = mat(sp.trim);
        const band = bx(0.4 * s * w, 0.05 * s, 0.26 * s, tm); band.position.y = 0.03 * s; torso.add(band);
        const band2 = bx(0.4 * s * w, 0.02 * s, 0.262 * s, mat(sp.jacket)); band2.position.y = 0.035 * s; torso.add(band2);
      }
    }
    if (sp.puffer) for (let i = 0; i < 3; i++) { const r = bx(0.4 * s * w, 0.035 * s, 0.31 * s, mat(0x3a4128)); r.position.y = 0.1 + i * 0.15 * s; torso.add(r); }
    if (sp.apron) { const a = bx(0.3 * s, tl * 0.8, 0.02, mat(sp.apron)); a.position.set(0, tl * 0.4, 0.12 * s); torso.add(a); }
    if (sp.skirt) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.3 * s, 0.55 * s, 12), mat(sp.jacket)); sk.position.y = -0.27 * s; hips.add(sk); }
    if (sp.patch) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), new THREE.MeshStandardMaterial({ map: TEX.patchD(), roughness: 0.9 })); p.position.set(0.13 * s, tl * 0.72, 0.13 * s); torso.add(p); }
    if (sp.mark) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.16 * s, 0.16 * s), new THREE.MeshBasicMaterial({ map: TEX.stripe(), transparent: true })); p.position.set(-0.06 * s, tl * 0.62, (sp.puffer ? 0.16 : 0.115) * s); torso.add(p); }
    if (sp.hood) { // hood bunched behind the neck, drawstrings in front
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.1 * s, 0.05 * s, 8, 14), mat(sp.hood)); h.position.set(0, tl + 0.01, -0.06 * s); h.rotation.x = Math.PI / 2.4; torso.add(h);
      for (const sx of [-1, 1]) { const st = bx(0.012, 0.16 * s, 0.012, mat(0xdcdcdc)); st.position.set(sx * 0.035 * s, tl - 0.1 * s, 0.115 * s); torso.add(st); }
    }
    if (sp.backpack) { const b = bx(0.26 * s, 0.3 * s, 0.14 * s, mat(sp.backpack)); b.position.set(0, tl * 0.55, -0.17 * s); torso.add(b); }
    if (sp.headphones) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.1 * s, 0.022, 8, 16), mat(0x111111)); h.position.set(0, tl + 0.02, 0.01); h.rotation.x = Math.PI / 2; torso.add(h); }

    // neck and head
    const neck = G(); neck.position.y = tl; torso.add(neck);
    const hs = (sp.head || 1) * s;
    const headG = G(); headG.position.y = 0.08 * s; neck.add(headG);
    const nk = cap(0.05 * s, 0.06 * s, mat(sp.skin)); nk.position.y = 0.0; neck.add(nk);
    const head = sph(0.115 * hs, mat(sp.skin)); head.scale.set(0.92, 1.08, 1); head.position.y = 0.1 * hs; headG.add(head);
    const face = (x, y, z, w2, h2, c) => { const m = bx(w2, h2, 0.01, mat(c)); m.position.set(x, y, z); headG.add(m); return m; };
    // eyes
    for (const sx of [-1, 1]) face(sx * 0.04 * hs, 0.12 * hs, 0.104 * hs, 0.028 * hs, 0.016 * hs, 0xf5efe6), face(sx * 0.04 * hs, 0.12 * hs, 0.11 * hs, 0.014 * hs, 0.014 * hs, 0x1a0f08);
    if (!sp.mask) for (const sx of [-1, 1]) face(sx * 0.04 * hs, 0.15 * hs, 0.104 * hs, 0.04 * hs, 0.012 * hs, 0x150d08); // brows
    if (!sp.bald && !sp.beanie && !sp.hoodUp) {
      const hair = sph(0.12 * hs, mat(sp.hair, { roughness: 1 })); hair.scale.set(0.95, 0.72, 1.02); hair.position.set(0, 0.16 * hs, -0.01); headG.add(hair);
    }
    if (sp.beard) { const b = bx(0.2 * s, 0.09 * s, 0.13 * s, mat(sp.hair, { roughness: 1 })); b.position.set(0, 0.03 * s, 0.045 * s); headG.add(b); const lip = face(0, 0.065 * s, 0.112 * s, 0.05 * s, 0.012 * s, 0x2a1810); lip.material = mat(0x2a1810); }
    if (sp.mustache) face(0, 0.07 * hs, 0.11 * hs, 0.08 * hs, 0.022 * hs, sp.hair);
    if (sp.puffs) for (const sx of [-1, 1]) { const p = sph(0.065 * hs, mat(sp.hair, { roughness: 1 })); p.position.set(sx * 0.11 * hs, 0.22 * hs, -0.02); headG.add(p); const bead = sph(0.022 * hs, mat(0xf2c230)); bead.position.set(sx * 0.13 * hs, 0.15 * hs, 0); headG.add(bead); }
    if (sp.bun) { const p = sph(0.06 * hs, mat(sp.hair)); p.position.set(0, 0.2 * hs, -0.08 * hs); headG.add(p); }
    if (sp.glasses) for (const sx of [-1, 1]) { const g = new THREE.Mesh(new THREE.TorusGeometry(0.025 * hs, 0.006, 6, 12), mat(0xc0a060)); g.position.set(sx * 0.04 * hs, 0.12 * hs, 0.112 * hs); headG.add(g); }
    if (sp.ponytail) { const p = cap(0.035 * s, 0.14 * s, mat(sp.hair)); p.position.set(0, 0.14 * s, -0.13 * s); p.rotation.x = 0.5; headG.add(p); }
    if (sp.cap) { const c = sph(0.125 * hs, mat(sp.cap)); c.scale.set(1, 0.55, 1); c.position.y = 0.17 * hs; headG.add(c); const brim = bx(0.12 * hs, 0.015, 0.1 * hs, mat(sp.cap)); brim.position.set(0, 0.17 * hs, -0.14 * hs); headG.add(brim); }
    if (sp.beanie) { const c = sph(0.125 * hs, mat(sp.beanie)); c.scale.set(1, 0.75, 1.02); c.position.y = 0.17 * hs; headG.add(c); }
    if (sp.hoodUp) { const c = sph(0.15 * hs, mat(sp.hoodUp, { side: THREE.DoubleSide })); c.scale.set(1, 1.05, 1.05); c.position.set(0, 0.12 * hs, -0.02); headG.add(c); }
    if (sp.mask) { const m = bx(0.2 * hs, 0.09 * hs, 0.05, mat(sp.mask)); m.position.set(0, 0.05 * hs, 0.09 * hs); headG.add(m); }

    // arms: shoulder -> elbow -> hand
    function arm(side) { // side +1 = left (+x), -1 = right
      const sh = G(); sh.position.set(side * 0.22 * s * w, tl - 0.06 * s, 0); torso.add(sh);
      const ul = 0.27 * s, ll = 0.26 * s;
      const sm = mat(sp.sleeve === undefined ? sp.jacket : (sp.sleeve === null ? sp.skin : sp.sleeve), { roughness: 0.75 });
      const up = cap((sp.puffer ? 0.068 : 0.055) * s * Math.min(w, 1.2), ul - 0.08 * s, sm); up.position.y = -ul / 2; sh.add(up);
      const el = G(); el.position.y = -ul; sh.add(el);
      const lo = cap(0.048 * s * Math.min(w, 1.2), ll - 0.08 * s, sm); lo.position.y = -ll / 2; el.add(lo);
      if (sp.trim) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 0.035 * s, 10), mat(sp.trim)); c.position.y = -ll + 0.05 * s; el.add(c); }
      const hand = G(); hand.position.y = -ll; el.add(hand);
      const fist = sph(0.05 * s, mat(sp.skin)); fist.scale.set(0.9, 1.1, 1); fist.position.y = -0.03 * s; hand.add(fist);
      return { sh, el, hand };
    }
    const armL = arm(1), armR = arm(-1);
    function leg(side) {
      const hp = G(); hp.position.set(side * 0.1 * s * w, hipH, 0); body.add(hp);
      const tl2 = 0.45 * s, sl = 0.43 * s;
      const th = cap(0.075 * s * Math.min(w, 1.2), tl2 - 0.12 * s, mat(sp.pants)); th.position.y = -tl2 / 2; hp.add(th);
      const kn = G(); kn.position.y = -tl2; hp.add(kn);
      const sh = cap(0.062 * s, sl - 0.1 * s, mat(sp.pants)); sh.position.y = -sl / 2; kn.add(sh);
      const ft = G(); ft.position.y = -sl; kn.add(ft);
      const shoe = bx(0.11 * s, 0.08 * s, 0.25 * s, mat(sp.shoe, { roughness: 0.5 })); shoe.position.set(0, -0.01 * s, 0.05 * s); ft.add(shoe);
      const sole = bx(0.115 * s, 0.03 * s, 0.26 * s, mat(sp.sole)); sole.position.set(0, -0.055 * s, 0.05 * s); ft.add(sole);
      return { hp, kn, ft };
    }
    const legL = leg(1), legR = leg(-1);
    let gun = null, pipe = null;
    if (sp.gun || kind === 'dre') {
      gun = G();
      const g1 = bx(0.035, 0.05, 0.2, mat(0x1a1a1c, { metalness: 0.7, roughness: 0.35 })); g1.position.set(0, 0.0, 0.08); gun.add(g1);
      const g2 = bx(0.03, 0.1, 0.05, mat(0x1a1a1c)); g2.position.set(0, -0.06, 0.0); gun.add(g2);
      gun.position.set(0, -0.05 * s, 0.03); gun.rotation.x = -Math.PI / 2; armR.hand.add(gun);
      gun.visible = !!sp.gun;
    }
    if (sp.pipe) { pipe = cap(0.035, 0.85, mat(0x6a6e74, { metalness: 0.8, roughness: 0.4 })); pipe.position.set(0, -0.05, 0.38); pipe.rotation.x = Math.PI / 2; armR.hand.add(pipe); }

    root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return { kind, s, root, body, hips, torso, neck, headG, armL, armR, legL, legR, gun, pipe, hipH };
  }

  // ---------- posing ----------
  const lerp = (a, b, t) => a + (b - a) * t;
  function rest(h) {
    h.body.position.set(0, 0, 0); h.body.rotation.set(0, 0, 0);
    h.hips.position.y = h.hipH; h.hips.rotation.set(0, 0, 0); h.torso.rotation.set(0, 0, 0); h.neck.rotation.set(0, 0, 0); h.headG.rotation.set(0, 0, 0);
    for (const a of [h.armL, h.armR]) { a.sh.rotation.set(0, 0, 0); a.el.rotation.set(0, 0, 0); a.hand.rotation.set(0, 0, 0); }
    for (const l of [h.legL, h.legR]) { l.hp.rotation.set(0, 0, 0); l.kn.rotation.set(0, 0, 0); l.ft.rotation.set(0, 0, 0); l.hp.position.y = h.hipH; }
  }
  // gait: phase advances with distance walked; amt 0..1 is how fast (0 idle, 1 full run)
  function gait(h, phase, amt, t) {
    const sw = Math.sin(phase), sw2 = Math.cos(phase);
    const a = 0.25 + 0.5 * amt;
    h.legL.hp.rotation.x = -sw * a; h.legR.hp.rotation.x = sw * a;
    h.legL.kn.rotation.x = Math.max(0, -sw2) * (0.4 + 0.9 * amt) + 0.05; h.legR.kn.rotation.x = Math.max(0, sw2) * (0.4 + 0.9 * amt) + 0.05;
    h.armL.sh.rotation.x = sw * a * 0.8; h.armR.sh.rotation.x = -sw * a * 0.8;
    h.armL.el.rotation.x = -0.3 - amt * 0.7; h.armR.el.rotation.x = -0.3 - amt * 0.7;
    h.hips.position.y = h.hipH - Math.abs(sw2) * 0.04 * amt * h.s;
    h.torso.rotation.x = 0.06 + 0.22 * amt; h.torso.rotation.y = sw * 0.12 * amt;
    if (amt < 0.05) { // idle breathing
      h.torso.rotation.x = 0.02 + Math.sin(t * 1.8) * 0.015; h.armL.sh.rotation.z = 0.08; h.armR.sh.rotation.z = -0.08;
    }
  }
  function guard(h, k) { // fists up, chin down
    h.armL.sh.rotation.x = lerp(h.armL.sh.rotation.x, -0.55, k); h.armL.sh.rotation.z = lerp(h.armL.sh.rotation.z, -0.25, k); h.armL.el.rotation.x = lerp(h.armL.el.rotation.x, -2.15, k);
    h.armR.sh.rotation.x = lerp(h.armR.sh.rotation.x, -0.45, k); h.armR.sh.rotation.z = lerp(h.armR.sh.rotation.z, 0.25, k); h.armR.el.rotation.x = lerp(h.armR.el.rotation.x, -2.25, k);
    h.neck.rotation.x = lerp(h.neck.rotation.x, 0.15, k); h.torso.rotation.x += 0.12 * k;
  }
  // a punch: which 0 jab (left), 1 cross (right), 2 hook (left); p 0..1 through the swing
  function punch(h, which, p) {
    const ext = p < 0.45 ? p / 0.45 : Math.max(0, 1 - (p - 0.45) / 0.55);
    const e = 1 - (1 - ext) * (1 - ext);
    if (which === 0) {
      h.armL.sh.rotation.x = lerp(-0.55, -1.55, e); h.armL.sh.rotation.z = lerp(-0.25, -0.15, e); h.armL.el.rotation.x = lerp(-2.15, -0.05, e);
      h.torso.rotation.y += 0.25 * e;
    } else if (which === 1) {
      h.armR.sh.rotation.x = lerp(-0.45, -1.6, e); h.armR.sh.rotation.z = lerp(0.25, 0.2, e); h.armR.el.rotation.x = lerp(-2.25, -0.05, e);
      h.torso.rotation.y += -0.55 * e; h.legR.hp.rotation.x -= 0.15 * e;
    } else {
      h.armL.sh.rotation.x = lerp(-0.55, -1.45, e); h.armL.sh.rotation.z = lerp(-0.25, 0.9 * e - 0.25, e); h.armL.el.rotation.x = lerp(-2.15, -1.45, e);
      h.torso.rotation.y += lerp(-0.4, 0.75, p); h.hips.position.y -= 0.06 * e;
    }
  }
  function aim(h, pitch, k) { // pistol up in both hands at eye line
    h.armR.sh.rotation.x = lerp(h.armR.sh.rotation.x, -1.5 - pitch, k); h.armR.sh.rotation.z = lerp(h.armR.sh.rotation.z, 0.12, k); h.armR.el.rotation.x = lerp(h.armR.el.rotation.x, -0.08, k);
    h.armL.sh.rotation.x = lerp(h.armL.sh.rotation.x, -1.45 - pitch, k); h.armL.sh.rotation.z = lerp(h.armL.sh.rotation.z, -0.62, k); h.armL.el.rotation.x = lerp(h.armL.el.rotation.x, -0.35, k);
    h.torso.rotation.y += 0.1 * k; h.neck.rotation.x = lerp(h.neck.rotation.x, pitch * 0.6, k);
  }
  function crouch(h, k) {
    h.hips.position.y -= 0.38 * h.s * k;
    h.legL.hp.rotation.x = lerp(h.legL.hp.rotation.x, -1.2, k); h.legR.hp.rotation.x = lerp(h.legR.hp.rotation.x, -0.9, k);
    h.legL.kn.rotation.x = lerp(h.legL.kn.rotation.x, 1.9, k); h.legR.kn.rotation.x = lerp(h.legR.kn.rotation.x, 1.6, k);
    h.legL.ft.rotation.x = lerp(0, -0.6, k); h.legR.ft.rotation.x = lerp(0, -0.6, k);
    for (const l of [h.legL, h.legR]) l.hp.position.y = h.hips.position.y;
    h.torso.rotation.x += 0.35 * k;
  }
  function cower(h, k, t) { // crouched, arms over the head
    crouch(h, k);
    h.armL.sh.rotation.x = lerp(h.armL.sh.rotation.x, -2.6, k); h.armL.el.rotation.x = lerp(h.armL.el.rotation.x, -1.9, k); h.armL.sh.rotation.z = lerp(0, -0.5, k);
    h.armR.sh.rotation.x = lerp(h.armR.sh.rotation.x, -2.6, k); h.armR.el.rotation.x = lerp(h.armR.el.rotation.x, -1.9, k); h.armR.sh.rotation.z = lerp(0, 0.5, k);
    h.neck.rotation.x = 0.5 * k; h.torso.rotation.z = Math.sin(t * 20) * 0.01 * k;
  }
  function windup(h, kind, p) { // the tell before an enemy attack
    if (kind === 'brute') { h.armR.sh.rotation.x = lerp(0, -2.9, p); h.armR.el.rotation.x = lerp(0, -0.6, p); h.armL.sh.rotation.x = lerp(0, -2.6, p); h.torso.rotation.x = -0.25 * p; }
    else { h.armR.sh.rotation.x = lerp(-0.4, -0.2, p); h.armR.sh.rotation.z = lerp(0, 1.0, p); h.armR.el.rotation.x = lerp(-1.5, -2.2, p); h.torso.rotation.y = -0.6 * p; }
  }
  function strike(h, kind, p) {
    if (kind === 'brute') { h.armR.sh.rotation.x = lerp(-2.9, -0.6, p); h.armL.sh.rotation.x = lerp(-2.6, -0.7, p); h.torso.rotation.x = 0.5 * p; h.hips.position.y -= 0.1 * p; }
    else { h.armR.sh.rotation.x = -1.5; h.armR.sh.rotation.z = lerp(1.0, -0.4, p); h.armR.el.rotation.x = -0.3; h.torso.rotation.y = lerp(-0.6, 0.6, p); }
  }
  function hitReact(h, k) { h.torso.rotation.x -= 0.45 * k; h.neck.rotation.x -= 0.5 * k; h.armL.sh.rotation.x += 0.3 * k; h.armR.sh.rotation.x += 0.3 * k; }
  function down(h, p) { // knocked out: fall backward
    const e = Math.min(1, p);
    h.body.rotation.x = -Math.PI / 2 * e; h.body.position.y = 0.12 * e;
    h.armL.sh.rotation.z = 1.2 * e; h.armR.sh.rotation.z = -1.2 * e; h.legL.kn.rotation.x = 0.4 * e;
  }
  function roll(h, p) { // a low forward roll
    h.body.position.y = Math.sin(p * Math.PI) * 0.25 + (1 - Math.cos(p * Math.PI * 2)) * -0.05;
    h.body.rotation.x = p * Math.PI * 2;
    h.hips.position.y = h.hipH - 0.35 * Math.sin(p * Math.PI);
    for (const l of [h.legL, h.legR]) { l.hp.rotation.x = -1.5 * Math.sin(p * Math.PI); l.kn.rotation.x = 2.1 * Math.sin(p * Math.PI); l.hp.position.y = h.hips.position.y; }
    for (const a of [h.armL, h.armR]) { a.sh.rotation.x = -1.6 * Math.sin(p * Math.PI); a.el.rotation.x = -1.4 * Math.sin(p * Math.PI); }
    // turn about a point at the tucked hip, so the roll stays where Dre is
    const c = h.hipH * 0.55, a = h.body.rotation.x;
    h.body.position.y = c - c * Math.cos(a) - 0.25 * Math.sin(p * Math.PI);
    h.body.position.z = -c * Math.sin(a);
  }

  return { makeHuman, rest, gait, guard, punch, aim, crouch, cower, windup, strike, hitReact, down, roll, SPECS };
})();
