// PROTOTYPE - NOT FOR PRODUCTION
// The Marigold block: geometry, collision, walk surfaces, navigation graph, lights, rain.
// Every box is both what you see and what you bump into; walk surfaces carry the heights
// (floors and stair ramps), so stairs, doors and backtracking all run on the same data.
'use strict';
const WORLD = (() => {
  const solids = [], floors = [], doors = {}, updaters = [];
  const buckets = new Map(); // material -> geometries to merge
  let scene, MAT;

  // ---------- building blocks ----------
  function box(x0, y0, z0, x1, y1, z1, mat, o = {}) {
    if (x0 > x1) [x0, x1] = [x1, x0];
    if (y0 > y1) [y0, y1] = [y1, y0];
    if (z0 > z1) [z0, z1] = [z1, z0];
    let s = null;
    if (o.solid !== false) {
      s = { x0, y0, z0, x1, y1, z1, on: true, see: !!o.see, nocam: !!o.nocam };
      solids.push(s);
    }
    if (mat && o.render !== false) {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed();
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      worldUV(g, o.tile || 2);
      if (!buckets.has(mat)) buckets.set(mat, []);
      buckets.get(mat).push(g);
    }
    return s;
  }
  function worldUV(g, tile) { // texture by world position, so brick and pavers never stretch
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / tile, z / tile);
      else if (ax > 0.5) uv.setXY(i, z / tile, y / tile);
      else uv.setXY(i, x / tile, y / tile);
    }
  }
  function mergeAll() {
    for (const [mat, list] of buckets) {
      let n = 0; list.forEach(g => n += g.attributes.position.count);
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      let o = 0;
      for (const g of list) {
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2);
        o += g.attributes.position.count; g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = !mat.transparent;
      scene.add(m);
    }
    buckets.clear();
  }
  function floor(x0, z0, x1, z1, h0, h1 = h0, axis = null, nav = 1.0) {
    floors.push({ x0, z0, x1, z1, h0, h1, axis, nav });
  }
  function plane(w, h, mat, x, y, z, ry = 0, rx = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); scene.add(m); return m;
  }
  function std(color, o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.8, metalness: 0 }, o)); }

  // ---------- queries ----------
  function floorH(f, x, z) {
    if (!f.axis) return f.h0;
    const t = f.axis === 'z' ? (z - f.z0) / (f.z1 - f.z0) : (x - f.x0) / (f.x1 - f.x0);
    return f.h0 + (f.h1 - f.h0) * Math.min(1, Math.max(0, t));
  }
  function groundAt(x, z, y) { // highest walk surface under (x,z) that a step from y can reach
    let best = -Infinity;
    for (const f of floors) {
      if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
      const h = floorH(f, x, z);
      if (h <= y + 0.55 && h > best) best = h;
    }
    return best;
  }
  const STEP_UP = 0.5, BODY = 1.75;
  function blocks(s, y) { return s.on && s.y1 > y + STEP_UP && s.y0 < y + BODY; }
  function collide(p, r) { // push a circle out of every wall at its height
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (const s of solids) {
        if (!blocks(s, p.y)) continue;
        if (p.x < s.x0 - r || p.x > s.x1 + r || p.z < s.z0 - r || p.z > s.z1 + r) continue;
        const cx = Math.max(s.x0, Math.min(p.x, s.x1)), cz = Math.max(s.z0, Math.min(p.z, s.z1));
        let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2); p.x += dx / d * (r - d); p.z += dz / d * (r - d);
        } else { // centre inside: leave by the nearest face
          const pen = [p.x - s.x0, s.x1 - p.x, p.z - s.z0, s.z1 - p.z];
          const k = pen.indexOf(Math.min(...pen));
          if (k === 0) p.x = s.x0 - r; else if (k === 1) p.x = s.x1 + r; else if (k === 2) p.z = s.z0 - r; else p.z = s.z1 + r;
        }
        moved = true;
      }
      if (!moved) break;
    }
  }
  function overlaps(x, y, z, r) {
    for (const s of solids) {
      if (!blocks(s, y)) continue;
      const cx = Math.max(s.x0, Math.min(x, s.x1)), cz = Math.max(s.z0, Math.min(z, s.z1));
      if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true;
    }
    return false;
  }
  // Move a body by (dx,dz): slide on walls, follow floors and stairs, never step off into nothing.
  function move(p, dx, dz, r) {
    const ox = p.x, oz = p.z, oy = p.y;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
    for (let i = 0; i < n; i++) {
      const px = p.x, pz = p.z, py = p.y;
      p.x += dx / n; p.z += dz / n;
      collide(p, r);
      const g = groundAt(p.x, p.z, p.y);
      if (g === -Infinity || g < p.y - 0.7) { p.x = px; p.z = pz; p.y = py; continue; }
      p.y = g;
      if (overlaps(p.x, p.y, p.z, r * 0.9)) { p.x = px; p.z = pz; p.y = py; }
    }
    return Math.hypot(p.x - ox, p.z - oz) > 1e-4 || p.y !== oy;
  }
  // Ray against boxes: the nearest hit distance along a unit direction, or Infinity.
  function ray(o, d, maxT, bullets = false, camera = false) {
    let best = maxT;
    for (const s of solids) {
      if (!s.on || (bullets && s.see) || (camera && s.nocam)) continue;
      let t0 = 0, t1 = best, ok = true;
      for (const [oa, da, a0, a1] of [[o.x, d.x, s.x0, s.x1], [o.y, d.y, s.y0, s.y1], [o.z, d.z, s.z0, s.z1]]) {
        if (Math.abs(da) < 1e-9) { if (oa < a0 || oa > a1) { ok = false; break; } continue; }
        let ta = (a0 - oa) / da, tb = (a1 - oa) / da; if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 < best) best = t0;
    }
    return best < maxT ? best : Infinity;
  }
  function sees(a, b, bullets = true) { // line of sight between two points
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }; const L = Math.hypot(d.x, d.y, d.z);
    if (L < 1e-6) return true; d.x /= L; d.y /= L; d.z /= L;
    return ray(a, d, L - 0.05, bullets) === Infinity;
  }
  // Can a body walk straight from a to b? (stairs and ramps included, no gaps, no walls)
  function walkable(a, b, r = 0.32) {
    const L = Math.hypot(b.x - a.x, b.z - a.z); const n = Math.max(1, Math.ceil(L / 0.3));
    let y = a.y;
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const g = groundAt(x, z, y);
      if (g === -Infinity || Math.abs(g - y) > 0.45) return false;
      y = g;
      if (overlaps(x, y, z, r)) return false;
    }
    return Math.abs(y - b.y) < 0.6;
  }

  // ---------- navigation graph (built once, doors gate edges) ----------
  const nodes = [], hash = new Map();
  const hkey = (x, z) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
  function buildNav() {
    const saved = Object.values(doors).map(d => [d, d.solid.on]);
    saved.forEach(([d]) => d.solid.on = false); // edges are made with every door open...
    for (const f of floors) {
      const sp = f.nav; if (!sp) continue;
      for (let x = f.x0 + sp / 2; x < f.x1; x += sp) for (let z = f.z0 + sp / 2; z < f.z1; z += sp) {
        const y = groundAt(x, z, Math.max(f.h0, f.h1) + 0.05);
        if (y === -Infinity || overlaps(x, y, z, 0.36)) continue;
        if (near(x, y, z, sp * 0.45)) continue;
        const n = { i: nodes.length, x, y, z, e: [] }; nodes.push(n);
        const k = hkey(x, z); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(n);
      }
    }
    for (const a of nodes) for (const b of around(a.x, a.z)) {
      if (b.i <= a.i) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d > 1.95 || Math.abs(a.y - b.y) > 0.9) continue;
      if (!walkable(a, b, 0.3)) continue;
      const door = Object.values(doors).find(dr => segBox(a, b, dr.solid)) || null; // ...and remember which door each crosses
      a.e.push({ n: b, c: d, door }); b.e.push({ n: a, c: d, door });
    }
    saved.forEach(([d, on]) => d.solid.on = on);
  }
  function near(x, y, z, r) { return around(x, z).some(n => Math.abs(n.y - y) < 0.5 && Math.hypot(n.x - x, n.z - z) < r); }
  function around(x, z) {
    const out = [], cx = Math.floor(x / 2), cz = Math.floor(z / 2);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = hash.get(`${cx + i},${cz + j}`); if (l) out.push(...l); }
    return out;
  }
  function segBox(a, b, s) {
    const e = 0.05; let t0 = 0, t1 = 1;
    for (const [oa, da, a0, a1] of [[a.x, b.x - a.x, s.x0 - e, s.x1 + e], [a.z, b.z - a.z, s.z0 - e, s.z1 + e]]) {
      if (Math.abs(da) < 1e-9) { if (oa < a0 || oa > a1) return false; continue; }
      let ta = (a0 - oa) / da, tb = (a1 - oa) / da; if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return false;
    }
    return a.y + 1 > s.y0 && a.y < s.y1;
  }
  function nearestNode(p) {
    let list = around(p.x, p.z).filter(n => Math.abs(n.y - p.y) < 1.2);
    if (!list.length) list = nodes.filter(n => Math.abs(n.y - p.y) < 1.2);
    if (!list.length) list = nodes;
    list.sort((a, b) => (a.x - p.x) ** 2 + (a.z - p.z) ** 2 + (a.y - p.y) ** 2 * 4 - ((b.x - p.x) ** 2 + (b.z - p.z) ** 2 + (b.y - p.y) ** 2 * 4));
    for (let i = 0; i < Math.min(8, list.length); i++) if (walkable(p, list[i])) return list[i];
    return list[0];
  }
  function path(from, to) { // A* over the graph; closed doors cut their edges
    const s = nearestNode(from), g = nearestNode(to);
    if (!s || !g) return null;
    if (s === g) return [{ x: to.x, y: to.y, z: to.z }];
    const open = [s], came = new Map(), gs = new Map([[s, 0]]), fs = new Map([[s, dist(s, g)]]), closed = new Set();
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (fs.get(open[i]) < fs.get(open[bi])) bi = i;
      const c = open.splice(bi, 1)[0];
      if (c === g) {
        const out = [{ x: to.x, y: to.y, z: to.z }]; let k = c;
        while (k) { out.unshift(k); k = came.get(k); }
        return out;
      }
      closed.add(c);
      for (const e of c.e) {
        if (e.door && e.door.solid.on) continue;
        if (closed.has(e.n)) continue;
        const t = gs.get(c) + e.c;
        if (!gs.has(e.n) || t < gs.get(e.n)) {
          came.set(e.n, c); gs.set(e.n, t); fs.set(e.n, t + dist(e.n, g));
          if (!open.includes(e.n)) open.push(e.n);
        }
      }
    }
    return null;
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

  // ---------- zones (camera distance, rain, names) ----------
  const ZONES = [
    { name: 'apartment', inside: true, x0: -0.2, x1: 10.2, z0: -0.2, z1: 8.2, y0: 3, y1: 7 },
    { name: 'hallway', inside: true, x0: -3.2, x1: 0.2, z0: 0, z1: 8.2, y0: 3, y1: 7 },
    { name: 'stairwell', inside: true, x0: -8, x1: 0.2, z0: -8.2, z1: 0, y0: -1, y1: 7 },
    { name: 'lobby', inside: true, x0: -8.3, x1: -3, z0: 0, z1: 7.2, y0: -1, y1: 3.6 },
    { name: 'store', inside: true, x0: -30, x1: -16, z0: -30, z1: -20, y0: -1, y1: 3.6 },
    { name: 'courtyard', inside: false, x0: -34.4, x1: -8, z0: -14, z1: 22.4, y0: -1, y1: 12 },
    { name: 'sidewalk', inside: false, x0: -42, x1: -8, z0: -20, z1: -14, y0: -1, y1: 12 },
    { name: 'alley', inside: false, x0: -24, x1: -12, z0: -38, z1: -30, y0: -1, y1: 12 },
  ];
  function zoneAt(p) {
    for (const z of ZONES) if (p.x >= z.x0 && p.x <= z.x1 && p.z >= z.z0 && p.z <= z.z1 && p.y >= z.y0 && p.y <= z.y1) return z;
    return ZONES[5];
  }

  // ---------- the level ----------
  const L = {}; // lights and animated props the game drives
  function build(sc, cheap) {
    scene = sc;
    const tex = {
      brick: TEX.brick(), brickTan: TEX.brick([150, 112, 80]), asphalt: TEX.asphalt(), concrete: TEX.concrete(),
      side: TEX.concrete('#6c6d70'), wood: TEX.wood(), tile: TEX.tile(), paper: TEX.wallpaper(), paper2: TEX.wallpaper('#5b4a63'),
    };
    MAT = {
      brick: std(0xffffff, { map: tex.brick, roughness: 0.9 }),
      brickTan: std(0xffffff, { map: tex.brickTan, roughness: 0.9 }),
      wet: std(0x8a8f99, { map: tex.asphalt, roughness: 0.18, metalness: 0.35 }),
      pavers: std(0x9aa0a8, { map: tex.concrete, roughness: 0.22, metalness: 0.3 }),
      side: std(0xa0a2a6, { map: tex.side, roughness: 0.25, metalness: 0.25 }),
      concrete: std(0x9c9ea4, { map: tex.concrete, roughness: 0.95 }),
      stairs: std(0x777a82, { map: tex.concrete, roughness: 0.9 }),
      wood: std(0xffffff, { map: tex.wood, roughness: 0.55 }),
      tile: std(0xffffff, { map: tex.tile, roughness: 0.3 }),
      paper: std(0xffffff, { map: tex.paper, roughness: 0.95 }),
      paper2: std(0xffffff, { map: tex.paper2, roughness: 0.95 }),
      ceiling: std(0x8d8a85, { roughness: 1 }),
      dark: std(0x1a1c22, { roughness: 0.7 }),
      metal: std(0x2b2e33, { roughness: 0.35, metalness: 0.8 }),
      rail: std(0x15171a, { roughness: 0.4, metalness: 0.9 }),
      couch: std(0x3d4f73, { roughness: 0.95 }),
      cushion: std(0xb07a3a, { roughness: 0.95 }),
      counter: std(0xd7cfc0, { roughness: 0.4 }),
      cabinet: std(0x6b4a32, { roughness: 0.6 }),
      fridge: std(0xdfe3e6, { roughness: 0.3, metalness: 0.2 }),
      bed: std(0xd4508a, { roughness: 0.95 }), sheet: std(0xf0e6d0, { roughness: 1 }),
      carRed: std(0x7a1218, { roughness: 0.25, metalness: 0.6 }), carBlue: std(0x1d3550, { roughness: 0.25, metalness: 0.6 }),
      carGlass: std(0x0c121c, { roughness: 0.05, metalness: 0.9 }), tire: std(0x0c0c0d, { roughness: 0.9 }),
      dumpster: std(0x22553a, { roughness: 0.6, metalness: 0.4 }),
      planter: std(0x6e6a62, { roughness: 0.9 }), leaf: std(0x2f5a2a, { roughness: 0.9 }),
      shelf: std(0xb9bcc0, { roughness: 0.5, metalness: 0.5 }),
      goods: [std(0xd23b2b), std(0xf2c230), std(0x2d6fd2), std(0x38a24a), std(0xf08a2a)],
      door: std(0x5a3424, { roughness: 0.7 }), doorGreen: std(0x1f3b2e, { roughness: 0.6 }),
      white: std(0xe8e6df, { roughness: 0.8 }),
      ambulance: std(0xe9ece6, { roughness: 0.35, metalness: 0.2 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x223044, roughness: 0.04, metalness: 0.9, transparent: true, opacity: 0.45, emissive: 0x000000 }),
    };
    const M = MAT;

    // ===== Apartment 3B (2nd floor, floor at 4.0) =====
    box(-0.15, 3.8, 0, 10, 4.0, 8, M.wood);                    // floor
    box(-3.2, 6.6, -0.2, 10.2, 6.8, 8.2, M.ceiling);          // ceiling over apt + hall
    box(0, 3.8, -0.2, 10.2, 6.8, 0, M.paper);                  // south wall
    box(0, 3.8, 8, 10.2, 6.8, 8.2, M.paper);                   // north wall
    box(10, 3.8, -0.2, 10.2, 6.8, 8.2, M.paper);               // east wall (windows)
    box(-0.1, 4.0, 0, 0.1, 6.8, 5.2, M.paper);                 // west wall south of the door
    box(-0.1, 4.0, 6.6, 0.1, 6.8, 8, M.paper);                 // west wall north of the door
    box(-0.1, 6.2, 5.2, 0.1, 6.8, 6.6, M.paper);               // lintel
    // Nia's room
    box(6, 4.0, 4.4, 7.0, 6.6, 4.6, M.paper2); box(8.2, 4.0, 4.4, 10, 6.6, 4.6, M.paper2); box(7.0, 6.2, 4.4, 8.2, 6.6, 4.6, M.paper2);
    box(5.9, 4.0, 4.4, 6.1, 6.6, 8, M.paper2);
    box(8.6, 4.0, 6.1, 9.95, 4.45, 7.95, M.bed); box(8.6, 4.45, 6.1, 9.95, 4.55, 7.95, M.sheet, { solid: false });
    box(6.3, 4.0, 7.3, 7.1, 4.5, 7.9, M.cushion);                // toy chest
    // living room
    box(2.0, 4.0, 0.35, 4.4, 4.5, 1.3, M.couch); box(2.0, 4.5, 0.35, 4.4, 5.0, 0.6, M.couch); box(2.1, 4.5, 0.6, 4.3, 4.65, 1.25, M.cushion, { solid: false });
    box(2.6, 4.0, 1.9, 3.8, 4.42, 2.6, M.cabinet);              // coffee table
    box(2.3, 4.0, 3.55, 4.1, 4.55, 3.95, M.cabinet);            // TV stand
    box(2.5, 4.55, 3.7, 3.9, 5.4, 3.8, M.dark, { solid: false }); // TV body
    L.tv = plane(1.3, 0.75, new THREE.MeshBasicMaterial({ map: TEX.tv(true) }), 3.2, 4.97, 3.69, Math.PI);
    L.tvOff = TEX.tv(false);
    box(0.3, 4.0, 7.3, 3.6, 4.95, 8, M.counter); box(0.3, 4.0, 7.3, 3.6, 4.85, 7.95, M.cabinet, { solid: false });
    box(3.7, 4.0, 7.25, 4.6, 5.9, 8, M.fridge);
    plane(0.5, 0.4, new THREE.MeshStandardMaterial({ map: TEX.drawing(), roughness: 1 }), 4.15, 5.3, 7.24, Math.PI);
    box(4.8, 4.0, 2.2, 5.8, 4.75, 3.2, M.cabinet);              // dining table
    box(9.4, 4.0, 0.4, 9.95, 5.9, 1.6, M.cabinet);              // bookshelf
    // windows on the east wall, rain on the glass
    const rw = new THREE.MeshBasicMaterial({ map: TEX.rainWindow() });
    plane(1.3, 1.9, rw, 9.99, 5.3, 2.4, -Math.PI / 2); plane(1.3, 1.9, rw, 9.99, 5.3, 6.6, -Math.PI / 2);
    // ===== Hallway (floor 4.0) =====
    box(-3, 3.8, 0, 0.15, 4.0, 8, M.wood);
    box(-3.2, 3.8, 0, -3, 6.8, 8.2, M.concrete);
    box(-3.2, 3.8, 8, 0, 6.8, 8.2, M.concrete);
    for (const z of [2.2, 6.8]) plane(1.1, 2.1, M.door, -2.99, 5.05, z, Math.PI / 2); // neighbors' doors
    // ===== Stair shaft =====
    box(0.1, 0, -8.2, 0.3, 6.8, 0, M.concrete);                // east
    box(-8, 0, -8.2, 0.3, 6.8, -8, M.concrete);                // south
    box(-8, 6.8, -8.2, 0.3, 7.0, 0, M.ceiling);
    box(-5, 0, -5, -3, 6.8, 0, M.concrete);                    // central wall between the flights
    box(-3, 0, -5, 0.1, 1.8, 0, M.stairs);                     // mass under flight 1
    box(-8, 0, -8, 0.1, 2.0, -5, M.stairs);                    // landing
    for (let i = 0; i < 10; i++) { // the visible steps
      const z0 = -5 + i * 0.5; box(-3, 1.8, z0, 0.1, 2.0 + (i + 1) * 0.2, z0 + 0.5, M.stairs, { solid: false });
      const z1 = -5 + i * 0.5; box(-8, 0, z1, -5, 2.0 - i * 0.2, z1 + 0.5, M.stairs, { solid: false });
    }
    floor(-3, -5, 0, 0, 2, 4, 'z', 0.9);                       // flight 1: 4.0 at the hall down to 2.0
    floor(-8, -8, 0, -5, 2, 2, null, 0.9);                     // landing
    floor(-8, -5, -5, 0, 2, 0, 'z', 0.9);                      // flight 2: 2.0 down to the lobby
    box(-0.05, 2.9, -5, 0.05, 3.0, 0, M.rail, { solid: false }); box(-7.95, 1.0, -5, -7.85, 1.1, 0, M.rail, { solid: false });
    L.exitSign = plane(0.6, 0.25, new THREE.MeshBasicMaterial({ color: 0xff2a2a }), -6.5, 3.3, 0.05, 0);
    // ===== Lobby (ground) =====
    box(-8, -0.2, 0, -3, 0, 7, M.tile);
    box(-8, 3.6, 0, -3, 3.8, 7.2, M.ceiling);
    box(-8, 0, 7, -3, 3.8, 7.2, M.concrete);
    box(-3.2, 0, 0, -3, 3.8, 7.2, M.concrete);
    box(-7.0, 0.9, 6.7, -4.8, 2.0, 7.0, M.metal);               // mailboxes
    box(-7.7, 0, 0.6, -7.1, 0.48, 2.4, M.cabinet);              // bench
    floor(-0.15, 0, 10, 8, 4, 4, null, 0.9);                   // apt
    floor(-3, 0, 0.15, 8, 4, 4, null, 0.9);                    // hall
    floor(-8.35, 0, -3, 7, 0, 0, null, 0.9);                   // lobby

    // ===== Building A facade (x = -8) =====
    box(-8.3, 0, -8.2, -8, 10, 3, M.brick); box(-8.3, 0, 5, -8, 10, 22.4, M.brick); box(-8.3, 2.6, 3, -8, 10, 5, M.brick);
    box(-8.6, 9.8, -8.2, -8, 10.4, 22.4, M.concrete, { solid: false }); // cornice
    box(-8.9, 2.6, 2.6, -8, 2.8, 5.4, M.concrete, { solid: false });   // awning over the lobby door
    plane(12, 6, new THREE.MeshStandardMaterial({ map: TEX.muralStill(), roughness: 0.6 }), -8.31, 3.6, 14, -Math.PI / 2);
    plane(4, 6, new THREE.MeshStandardMaterial({ map: TEX.muralPortrait(), roughness: 0.6 }), -8.31, 4.6, -4.2, -Math.PI / 2);
    // windows: mostly dark in the blackout, a few candle-lit
    L.candles = [];
    for (const wy of [5.0, 8.0]) for (let wz = -6; wz <= 21; wz += 3) {
      if (wy === 5 && wz > 7 && wz < 21) continue; // the mural
      if (wy === 5 && wz > -7 && wz < -1) continue;
      const lit = ((wz * 7 + wy * 3) % 5) === 0;
      const m = new THREE.MeshStandardMaterial({ color: 0x0a0f1a, roughness: 0.1, metalness: 0.8, emissive: lit ? 0xffa040 : 0x000000, emissiveIntensity: lit ? 0.7 : 0 });
      plane(1.1, 1.5, m, -8.32, wy, wz, -Math.PI / 2); if (lit) L.candles.push(m);
    }
    // ===== Courtyard =====
    box(-34.4, -0.2, -14, -8, 0, 22.4, M.pavers, { tile: 3 });
    floor(-34, -14, -8, 22, 0, 0, null, 1.3);
    // rowhouses to the north with stoops and porch lanterns
    box(-34.4, 0, 22.4, -8, 8, 22.8, M.brickTan);
    L.porch = [];
    for (const c of [-30, -20, -12]) {
      box(c - 1.2, 0, 20.0, c + 1.2, 0.22, 20.7, M.concrete, { solid: false }); box(c - 1.2, 0, 20.7, c + 1.2, 0.45, 22.4, M.concrete, { solid: false });
      floor(c - 1.2, 20.0, c + 1.2, 20.7, 0.22); floor(c - 1.2, 20.7, c + 1.2, 22.4, 0.45);
      box(c - 1.3, 0.45, 20.7, c - 1.22, 1.4, 22.4, M.rail, { solid: false }); box(c + 1.22, 0.45, 20.7, c + 1.3, 1.4, 22.4, M.rail, { solid: false });
      plane(1.2, 2.2, M.doorGreen, c, 1.55, 22.39, Math.PI);
      for (const s of [-1, 1]) {
        const lm = new THREE.MeshStandardMaterial({ color: 0xffd090, emissive: 0xffb347, emissiveIntensity: 2.2 });
        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.22), lm); lantern.position.set(c + s * 0.95, 2.55, 22.25); scene.add(lantern);
        L.porch.push(lm); halo(c + s * 0.95, 2.55, 22.1, 0xffb347, 1.3);
      }
      for (const wx of [c - 2.6, c + 2.6]) for (const wy of [2.2, 5.4]) {
        const lit = (Math.abs(wx * 3 + wy) | 0) % 3 === 0;
        plane(1.0, 1.4, new THREE.MeshStandardMaterial({ color: 0x0a0f1a, roughness: 0.1, metalness: 0.8, emissive: lit ? 0xff9a3a : 0, emissiveIntensity: 0.6 }), wx, wy, 22.39, Math.PI);
      }
    }
    // west: low wall and iron fence onto the avenue
    box(-34.4, 0, -14, -34, 1.1, 22.4, M.concrete); box(-34.4, 1.1, -14, -34, 3.0, 22.4, null, { render: false });
    for (let z = -13.8; z < 22.4; z += 0.45) box(-34.24, 1.1, z, -34.16, 2.4, z + 0.05, M.rail, { solid: false });
    box(-34.3, 2.35, -14, -34.1, 2.45, 22.4, M.rail, { solid: false });
    // south wall with the gate
    box(-42, 0, -14.3, -28, 3.2, -14, M.brick); box(-24, 0, -14.3, -8, 3.2, -14, M.brick);
    box(-8.3, 0, -20, -8, 4, -14, M.brick);
    // cover: cars, dumpster, planters, a low wall
    car(-18, 2.95, 'x', M.carRed); car(-28.1, 9, 'z', M.carBlue);
    box(-12.2, 0, -12.6, -10.4, 1.5, -11.2, M.dumpster); box(-12.3, 1.5, -12.7, -10.3, 1.6, -11.1, M.dark, { solid: false });
    planter(-22, -4); planter(-13.5, 12); planter(-25, 16);
    box(-31, 0, -1.6, -27, 1.0, -1.0, M.concrete);
    box(-17, 0, -8.4, -15, 0.48, -7.9, M.cabinet, { solid: false });
    box(-26.1, 0, -9.1, -25.9, 3.2, -8.9, M.rail); box(-26.6, 3.0, -9.3, -25.4, 3.8, -9.2, M.white, { solid: false }); // hoop
    box(-15.1, 0, -3.1, -14.9, 5.2, -2.9, M.rail);              // courtyard lamp post
    // puddles
    for (const [x, z, rr] of [[-20, 8, 2.2], [-14, -6, 1.6], [-26, 2, 1.8], [-31, 14, 1.5], [-11, 2, 1.2], [-23, -11, 1.7], [-28, -17, 2.0], [-17, -17, 1.4], [-19, -33, 1.6]]) {
      const pm = new THREE.Mesh(new THREE.CircleGeometry(rr, 24), new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.02, metalness: 0.95 }));
      pm.rotation.x = -Math.PI / 2; pm.scale.y = 0.6; pm.position.set(x, 0.012, z); scene.add(pm);
    }
    // ===== Avenue, sidewalk, the stalled ambulance =====
    box(-60, -0.25, -40, -34.4, -0.02, 26, M.wet, { solid: false, tile: 4 });
    box(-42, -0.2, -20, -8, 0, -14.3, M.side, { tile: 2 });
    floor(-42, -20, -8, -14, 0, 0, null, 1.3);
    box(-42.3, 0, -20, -42, 3, -14, null, { render: false });
    for (let z = -38; z <= 24; z += 14) streetlight(-37.5, z);
    for (let i = 0; i < 5; i++) { // the far side of the avenue
      const z = -36 + i * 14; box(-60, 0, z, -50, 9 + (i % 2) * 4, z + 12, M.brick, { solid: false });
      for (let wy = 2; wy < 9; wy += 3) plane(1, 1.4, new THREE.MeshStandardMaterial({ color: 0x0a0f1a, emissive: i % 2 ? 0xffb050 : 0x000000, emissiveIntensity: 0.5 }), -49.98, wy, z + 6, Math.PI / 2);
    }
    ambulance(-39.8, -10.5);
    // ===== Ortiz Corner Market =====
    box(-30, -0.2, -30.3, -16, 0, -19.8, M.tile);
    floor(-30, -30.3, -16, -19.8, 0, 0, null, 0.9);
    box(-30, 3.6, -30.2, -16, 3.8, -20, M.ceiling);
    box(-30.2, 0, -30.2, -30, 3.8, -20, M.concrete); box(-16, 0, -30.2, -15.8, 3.8, -20, M.concrete);
    box(-30.2, 0, -30.2, -19, 3.8, -30, M.concrete); box(-17, 0, -30.2, -15.8, 3.8, -30, M.concrete); box(-19, 2.4, -30.2, -17, 3.8, -30, M.concrete);
    // front: brick sills, big windows that bullets pass, door gap
    box(-30.2, 0, -20.2, -29.6, 3.8, -20, M.brick); box(-16.4, 0, -20.2, -15.8, 3.8, -20, M.brick);
    box(-29.6, 0, -20.2, -24.2, 0.9, -20, M.brick); box(-22, 0, -20.2, -16.4, 0.9, -20, M.brick);
    box(-29.6, 3.0, -20.2, -16.4, 3.8, -20, M.brick); box(-24.2, 2.6, -20.2, -22, 3.0, -20, M.brick);
    box(-29.6, 0.9, -20.15, -24.2, 3.0, -20.05, M.glass, { see: true }); box(-22, 0.9, -20.15, -16.4, 3.0, -20.05, M.glass, { see: true });
    L.glass = M.glass;
    box(-42, 0, -30.2, -30.2, 8, -20.2, M.brickTan); box(-15.8, 0, -30.2, -8, 8, -20.2, M.brick); box(-30.2, 3.8, -30.2, -15.8, 8, -20.2, M.brick);
    plane(5.4, 1.4, M.dark, -36, 1.6, -20.21, Math.PI); plane(5.4, 1.2, new THREE.MeshStandardMaterial({ map: TEX.sign('SUDS & DUDS', 'LAUNDROMAT · CLOSED', '#2a2440'), roughness: 0.6 }), -36, 3.2, -20.21, Math.PI);
    plane(4.5, 1.0, new THREE.MeshStandardMaterial({ map: TEX.sign('FRESH CUTZ', 'BARBER', '#401a1a'), roughness: 0.6 }), -12, 3.2, -20.21, Math.PI);
    const signMat = new THREE.MeshStandardMaterial({ map: TEX.sign('ORTIZ CORNER MARKET', 'GROCERY · DELI · OPEN LATE'), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0.0 });
    signMat.emissiveMap = signMat.map; signMat.emissiveIntensity = 0.9; L.sign = signMat;
    plane(9, 1.7, signMat, -23, 4.7, -20.22, Math.PI);
    plane(1.2, 1.7, new THREE.MeshStandardMaterial({ map: TEX.poster(['BLOCK', 'PARTY', 'SAT 8PM'], '#8a2a5a'), roughness: 0.8 }), -17.2, 1.9, -20.21, Math.PI);
    // interior: coolers glowing on the generator, aisles, the counter
    L.coolers = [];
    for (let z = -29.3; z < -21; z += 2.1) {
      box(-30, 0, z, -29.2, 2.2, z + 2.0, M.shelf);
      const cm = new THREE.MeshStandardMaterial({ color: 0x7fe8ff, emissive: 0x7fe8ff, emissiveIntensity: 0.8, roughness: 0.1 });
      plane(1.8, 1.8, cm, -29.18, 1.15, z + 1.0, Math.PI / 2); L.coolers.push(cm);
    }
    for (const [x0, z0, z1] of [[-27.4, -28, -22.6], [-24.8, -28, -23.4], [-21.6, -28.4, -24.6]]) {
      box(x0, 0, z0, x0 + 0.8, 1.7, z1, M.shelf);
      for (let k = 0; k < 3; k++) for (let z = z0 + 0.2; z < z1 - 0.3; z += 0.55) {
        const g = M.goods[(Math.abs(Math.round(z * 3 + k * 7 + x0)) % 5)];
        box(x0 - 0.05, 0.25 + k * 0.5, z, x0 + 0.85, 0.55 + k * 0.5, z + 0.35, g, { solid: false });
      }
    }
    box(-19.4, 0, -23.2, -17.4, 1.1, -21.2, M.counter); box(-19.0, 1.1, -22.8, -18.4, 1.4, -22.2, M.metal, { solid: false });
    // back door and alley
    box(-24, -0.2, -38, -12, 0, -29.8, M.wet, { tile: 3 });
    floor(-24, -38, -12, -29.8, 0, 0, null, 1.1);
    box(-24.2, 0, -38.2, -11.8, 4, -38, M.brick); box(-24.2, 0, -38, -24, 4, -30, M.brick); box(-12, 0, -38, -11.8, 4, -30, M.brick);
    box(-15.4, 0, -36.5, -13.0, 1.5, -35.2, M.dumpster);
    L.alleyLamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.3), new THREE.MeshStandardMaterial({ color: 0xffd090, emissive: 0xffb347, emissiveIntensity: 0.2 }));
    L.alleyLamp.position.set(-18, 2.7, -30.35); scene.add(L.alleyLamp);

    // ===== Doors =====
    doors.apt = door(-0.08, 4.0, 5.2, 0.08, 6.2, 6.6, M.door, 'swing', { hx: 0, hz: 5.2, dir: 1 });
    doors.lobby = door(-8.3, 0, 3, -8.0, 2.6, 5, M.doorGreen, 'swing', { hx: -8.15, hz: 3, dir: -1 });
    doors.gate = door(-28, 0, -14.3, -24, 2.6, -14.0, null, 'slide', { dx: -3.9 });
    doors.back = door(-19, 0, -30.2, -17, 2.4, -30.0, M.doorGreen, 'swing', { hx: -17, hz: -30.1, dir: -1 });

    mergeAll();
    lights(cheap);
    rain();
    buildNav();
    return { MAT, L, doors };
  }

  function car(cx, cz, axis, paint) {
    const [hx, hz] = axis === 'x' ? [2.1, 0.95] : [0.95, 2.1];
    box(cx - hx, 0.25, cz - hz, cx + hx, 0.95, cz + hz, paint, { solid: false });
    const [ix, iz] = axis === 'x' ? [1.2, 0.85] : [0.85, 1.2];
    box(cx - ix, 0.95, cz - iz, cx + ix, 1.45, cz + iz, MAT.carGlass, { solid: false });
    box(cx - hx, 0, cz - hz, cx + hx, 1.45, cz + hz, null, { render: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.25, 14), MAT.tire);
      if (axis === 'x') { w.rotation.x = Math.PI / 2; w.position.set(cx + sx * 1.35, 0.34, cz + sz * 0.9); }
      else { w.rotation.z = Math.PI / 2; w.position.set(cx + sx * 0.9, 0.34, cz + sz * 1.35); }
      scene.add(w);
    }
  }
  function planter(cx, cz) {
    box(cx - 1, 0, cz - 1, cx + 1, 0.9, cz + 1, MAT.planter);
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + (i % 2) * 0.15, 0), MAT.leaf);
      b.position.set(cx + Math.cos(i * 1.3) * 0.5, 1.1 + (i % 3) * 0.2, cz + Math.sin(i * 1.3) * 0.5); scene.add(b);
    }
  }
  const glowTex = () => (WORLD._glow ||= TEX.glow());
  function halo(x, y, z, color, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
    s.position.set(x, y, z); s.scale.set(size, size, 1); scene.add(s); return s;
  }
  const streaks = [];
  function streak(x, z, color, len, width) { // a long wet-road reflection, turned toward the camera each frame
    if (!WORLD._streak) WORLD._streak = TEX.streak();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, len), new THREE.MeshBasicMaterial({ map: WORLD._streak, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.55 }));
    m.geometry.translate(0, -len / 2, 0); m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.02, z); scene.add(m); streaks.push(m); return m;
  }
  const lampSpots = [];
  function streetlight(x, z) {
    box(x - 0.1, 0, z - 0.1, x + 0.1, 6.6, z + 0.1, MAT.rail, { solid: false });
    box(x - 0.08, 6.5, z - 0.06, x + 2.1, 6.6, z + 0.06, MAT.rail, { solid: false });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.35), new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xffb347, emissiveIntensity: 3 }));
    head.position.set(x + 2.0, 6.45, z); scene.add(head);
    halo(x + 2.0, 6.35, z, 0xffb347, 3.2);
    lampSpots.push([x + 2.0, 6.3, z]);
    streak(x + 2.0, z, 0xffb347, 9, 1.1);
  }
  function ambulance(cx, cz) {
    box(cx - 1.2, 0.35, cz - 3, cx + 1.2, 2.9, cz + 3, MAT.ambulance, { solid: false });
    box(cx - 1.21, 1.3, cz - 3, cx + 1.21, 1.55, cz + 3, new THREE.MeshStandardMaterial({ color: 0xc81e1e }), { solid: false });
    const bars = [];
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.3), new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff2020, emissiveIntensity: 3 }));
      m.position.set(cx + s * 0.6, 3.0, cz + 2.6); scene.add(m); bars.push(m);
    }
    L.ambBars = bars; L.ambHalo = halo(cx, 3.1, cz + 2.6, 0xff2a2a, 3);
    L.redStreak = streak(cx, cz + 2.6, 0xff2a2a, 10, 1.4);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14), MAT.tire);
      w.rotation.z = Math.PI / 2; w.position.set(cx + sx * 1.1, 0.42, cz + sz * 2); scene.add(w);
    }
  }
  function door(x0, y0, z0, x1, y1, z1, mat, kind, o) {
    const s = box(x0, y0, z0, x1, y1, z1, null, { render: false });
    let mesh, pivot = new THREE.Group();
    if (kind === 'slide') { // an iron gate of bars
      const g = new THREE.Group();
      for (let x = x0 + 0.1; x < x1; x += 0.25) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, y1 - y0, 0.05), MAT.rail); b.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2); g.add(b); }
      for (const y of [y0 + 0.2, y1 - 0.1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.08, 0.06), MAT.rail); b.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); g.add(b); }
      pivot.add(g); mesh = g;
    } else {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
      mesh.position.set((x0 + x1) / 2 - o.hx, (y0 + y1) / 2, (z0 + z1) / 2 - o.hz);
      pivot.position.set(o.hx, 0, o.hz); pivot.add(mesh);
    }
    scene.add(pivot);
    return { solid: s, kind, o, pivot, open: false, t: 0 };
  }
  function setDoor(d, open) { d.open = open; d.solid.on = !open; }

  // ---------- lights ----------
  function lights(cheap) {
    scene.add(new THREE.HemisphereLight(0x3a5a9a, 0x0a0e18, 0.9));
    const moon = new THREE.DirectionalLight(0x7f9fe0, 0.55);
    moon.position.set(-30, 40, 30); moon.target.position.set(-18, 0, 0); scene.add(moon, moon.target);
    if (!cheap) {
      moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
      const c = moon.shadow.camera; c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 1; c.far = 120;
      moon.shadow.bias = -0.0008;
    }
    L.moon = moon;
    const pt = (col, i, x, y, z, d = 16) => { const l = new THREE.PointLight(col, i, d, 2); l.position.set(x, y, z); scene.add(l); return l; };
    for (const [x, y, z] of lampSpots) {
      if (z < -30 || z > 30) continue;
      const s = new THREE.SpotLight(0xffb347, 260, 28, 0.85, 0.5, 2); s.position.set(x, y, z); s.target.position.set(x + 1.5, 0, z); scene.add(s, s.target);
    }
    L.courtLamp = pt(0xffb347, 90, -15, 5.0, -3, 20);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.5), new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xffb347, emissiveIntensity: 3 }));
    ch.position.set(-15, 5.25, -3); scene.add(ch); halo(-15, 5.1, -3, 0xffb347, 2.6); streak(-15, -3, 0xffb347, 7, 1.0);
    L.porchA = pt(0xffa040, 14, -20, 2.5, 21.2, 10); L.porchB = pt(0xffa040, 14, -30, 2.5, 21.2, 10);
    L.aptLamp = pt(0xffc070, 16, 5, 6.2, 3.5, 12);
    L.exitRed = pt(0xff2a2a, 8, -6.5, 3.1, 0.6, 10);
    L.stairBulb = pt(0xdfe6ff, 16, -4, 5.8, -6.5, 14);
    L.cooler = pt(0x7fe8ff, 10, -28.5, 2.0, -25, 10);
    L.storeLight = pt(0xffe0b0, 9, -21, 3.3, -25, 12);
    L.ambRed = pt(0xff2020, 50, -39.8, 3.3, -7.8, 26);
    L.backDoor = pt(0xffb347, 0, -18, 2.6, -31.2, 10);
    L.muzzle = pt(0xffc070, 0, 0, 0, 0, 8);
    L.flash = new THREE.SpotLight(0xe8f0ff, 0, 14, 0.5, 0.6, 2); scene.add(L.flash, L.flash.target); // Kev's phone light
  }

  // ---------- rain ----------
  let rainMesh, rainPos, rainN;
  function rain() {
    rainN = 2600; rainPos = new Float32Array(rainN * 6);
    for (let i = 0; i < rainN; i++) seedDrop(i, 0, 0, true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    rainMesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9fb6e0, transparent: true, opacity: 0.32 }));
    rainMesh.frustumCulled = false; scene.add(rainMesh);
  }
  let rs = 3;
  const rr = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; }; // visual only
  function seedDrop(i, cx, cz, anyY) {
    const x = cx + (rr() - 0.5) * 44, z = cz + (rr() - 0.5) * 44, y = anyY ? rr() * 14 : 12 + rr() * 3;
    rainPos.set([x, y, z, x + 0.03, y + 0.5, z + 0.05], i * 6);
  }
  function update(dt, cam, t) {
    if (rainMesh) {
      const cx = cam.position.x, cz = cam.position.z;
      rainMesh.visible = !zoneAt(cam.position).inside;
      for (let i = 0; i < rainN; i++) {
        const k = i * 6; rainPos[k + 1] -= 16 * dt; rainPos[k + 4] -= 16 * dt;
        if (rainPos[k + 1] < 0 || Math.abs(rainPos[k] - cx) > 24 || Math.abs(rainPos[k + 2] - cz) > 24) seedDrop(i, cx, cz, false);
      }
      rainMesh.geometry.attributes.position.needsUpdate = true;
    }
    for (const s of streaks) { // reflections run from the light toward the viewer
      s.rotation.y = Math.atan2(cam.position.x - s.position.x, cam.position.z - s.position.z) + Math.PI;
    }
    const strobe = (Math.sin(t * 9) > 0.2 ? 1 : 0) * (0.6 + 0.4 * Math.sin(t * 31));
    if (L.ambRed) {
      L.ambRed.intensity = 10 + 60 * strobe;
      L.ambBars.forEach((b, i) => b.material.emissiveIntensity = (i ? strobe : 1 - strobe) * 3 + 0.2);
      L.ambHalo.material.opacity = 0.3 + 0.7 * strobe; L.redStreak.material.opacity = 0.2 + 0.6 * strobe;
      L.glass.emissive.setRGB(0.55 * strobe, 0.02 * strobe, 0.02 * strobe); // red emergency light in the store windows
    }
    L.candles.forEach((m, i) => m.emissiveIntensity = 0.5 + 0.25 * Math.sin(t * 7 + i * 2.3) * Math.sin(t * 3.1 + i));
    for (const d of Object.values(doors)) {
      d.t += ((d.open ? 1 : 0) - d.t) * Math.min(1, dt * 4);
      if (d.kind === 'slide') d.pivot.position.x = d.o.dx * d.t;
      else d.pivot.rotation.y = d.o.dir * d.t * 1.7;
    }
  }

  return { build, update, groundAt, move, collide, ray, sees, walkable, path, nearestNode, zoneAt, setDoor, overlaps, halo,
    get doors() { return doors; }, get solids() { return solids; }, get nodes() { return nodes; }, L, ZONES };
})();
