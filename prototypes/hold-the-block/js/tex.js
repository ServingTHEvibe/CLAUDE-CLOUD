// PROTOTYPE - NOT FOR PRODUCTION
// Every texture in Hold the Block is painted here in code: brick, wet asphalt, murals, signs.
'use strict';
const TEX = (() => {
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; // art-only noise, never gameplay
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  function make(c, repeat) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return t;
  }
  function noise(g, w, h, n, a, light) {
    for (let i = 0; i < n; i++) {
      g.fillStyle = light ? `rgba(255,255,255,${r() * a})` : `rgba(0,0,0,${r() * a})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
  }
  function brick(base = [118, 52, 38]) {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#3a3330'; g.fillRect(0, 0, 256, 256);
    const bh = 16, bw = 48;
    for (let row = 0; row < 16; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let x = -bw; x < 256 + bw; x += bw) {
        const k = 0.75 + r() * 0.4;
        g.fillStyle = `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`;
        g.fillRect(x + off + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    noise(g, 256, 256, 2500, 0.25); noise(g, 256, 256, 600, 0.08, true);
    // rain streaks running down the wall
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(r() * 256, 0, 2, 256); }
    return make(c, true);
  }
  function asphalt() {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#2a2c31'; g.fillRect(0, 0, 256, 256);
    noise(g, 256, 256, 6000, 0.35); noise(g, 256, 256, 2500, 0.1, true);
    // dark wet patches
    for (let i = 0; i < 10; i++) {
      const gr = g.createRadialGradient(r() * 256, r() * 256, 2, r() * 256, r() * 256, 40 + r() * 50);
      gr.addColorStop(0, 'rgba(5,8,14,0.45)'); gr.addColorStop(1, 'rgba(5,8,14,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    }
    return make(c, true);
  }
  function concrete(tint = '#5a5c62') {
    const [c, g] = canvas(256, 256);
    g.fillStyle = tint; g.fillRect(0, 0, 256, 256);
    noise(g, 256, 256, 5000, 0.2); noise(g, 256, 256, 2000, 0.07, true);
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256);
    return make(c, true);
  }
  function wood() {
    const [c, g] = canvas(256, 256);
    for (let i = 0; i < 8; i++) {
      const k = 0.8 + r() * 0.3;
      g.fillStyle = `rgb(${110 * k | 0},${72 * k | 0},${44 * k | 0})`; g.fillRect(0, i * 32, 256, 31);
      for (let j = 0; j < 40; j++) { g.fillStyle = 'rgba(40,20,10,0.25)'; g.fillRect(r() * 256, i * 32 + r() * 30, 30 + r() * 60, 1); }
    }
    return make(c, true);
  }
  function tile() {
    const [c, g] = canvas(256, 256);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 2 ? '#c9c4b8' : '#5d6670'; g.fillRect(x * 32, y * 32, 32, 32);
    }
    noise(g, 256, 256, 3000, 0.15);
    return make(c, true);
  }
  function wallpaper(col = '#4c5a4a') {
    const [c, g] = canvas(128, 128);
    g.fillStyle = col; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,240,200,0.07)'; g.lineWidth = 6;
    for (let x = 0; x < 128; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
    noise(g, 128, 128, 800, 0.1);
    return make(c, true);
  }
  function muralStill() { // "WE STILL HERE", sunflowers over a sunrise
    const [c, g] = canvas(1024, 512);
    const sky = g.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#1d3b7a'); sky.addColorStop(0.55, '#e0624a'); sky.addColorStop(1, '#f6b04a');
    g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#ffd25e'; g.beginPath(); g.arc(512, 360, 140, Math.PI, 0); g.fill();
    for (let i = 0; i < 18; i++) {
      const a = Math.PI + i * Math.PI / 17; g.strokeStyle = 'rgba(255,220,120,0.6)'; g.lineWidth = 10;
      g.beginPath(); g.moveTo(512 + Math.cos(a) * 160, 360 + Math.sin(a) * 160); g.lineTo(512 + Math.cos(a) * 260, 360 + Math.sin(a) * 260); g.stroke();
    }
    g.fillStyle = '#20402a'; g.fillRect(0, 380, 1024, 132);
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 115, y = 300 + (i % 3) * 30;
      g.strokeStyle = '#2f6b33'; g.lineWidth = 10; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, 512); g.stroke();
      for (let p = 0; p < 14; p++) {
        const a = p / 14 * Math.PI * 2; g.fillStyle = '#f2c230';
        g.beginPath(); g.ellipse(x + Math.cos(a) * 34, y + Math.sin(a) * 34, 22, 10, a, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#4a2a12'; g.beginPath(); g.arc(x, y, 26, 0, Math.PI * 2); g.fill();
    }
    g.font = 'bold 110px Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif';
    g.textAlign = 'center'; g.lineWidth = 12; g.strokeStyle = '#1a1020'; g.fillStyle = '#fff4dc';
    g.strokeText('WE STILL HERE', 512, 130); g.fillText('WE STILL HERE', 512, 130);
    g.font = 'bold 34px sans-serif'; g.fillStyle = '#fff4dc'; g.fillText('MARIGOLD AVE · SINCE 1962', 512, 185);
    noise(g, 1024, 512, 9000, 0.22);
    return make(c);
  }
  function muralPortrait() { // a woman's profile wrapped in gold rays and a crown of braids
    const [c, g] = canvas(512, 768);
    g.fillStyle = '#16243f'; g.fillRect(0, 0, 512, 768);
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * Math.PI * 2; g.strokeStyle = i % 2 ? '#f2a93b' : '#c84a3a'; g.lineWidth = 16;
      g.beginPath(); g.moveTo(256, 330); g.lineTo(256 + Math.cos(a) * 600, 330 + Math.sin(a) * 600); g.stroke();
    }
    g.fillStyle = '#3b2216';
    g.beginPath(); g.moveTo(170, 560); g.bezierCurveTo(150, 420, 180, 250, 270, 230);
    g.bezierCurveTo(330, 225, 360, 280, 352, 320); g.lineTo(380, 360); g.lineTo(350, 372);
    g.bezierCurveTo(360, 400, 340, 420, 330, 440); g.bezierCurveTo(320, 480, 300, 500, 300, 560); g.closePath(); g.fill();
    g.fillStyle = '#120a08';
    for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(200 + i * 18, 220 - Math.sin(i / 6 * Math.PI) * 40, 26, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#f2c230'; g.fillRect(150, 560, 220, 200);
    g.font = 'bold 54px Impact, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#16243f'; g.fillText('MAMA JUNE', 260, 640);
    g.font = 'bold 28px sans-serif'; g.fillText('fed this block', 260, 690);
    noise(g, 512, 768, 6000, 0.25);
    return make(c);
  }
  function sign(text, sub, bg = '#0d2a1d', fg = '#fff1c8') {
    const [c, g] = canvas(1024, 192);
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 192);
    g.strokeStyle = '#f2c230'; g.lineWidth = 8; g.strokeRect(8, 8, 1008, 176);
    g.font = 'bold 92px Impact, "Arial Narrow Bold", sans-serif'; g.textAlign = 'center'; g.fillStyle = fg;
    g.fillText(text, 512, 112);
    if (sub) { g.font = 'bold 34px sans-serif'; g.fillStyle = '#f2c230'; g.fillText(sub, 512, 165); }
    return make(c);
  }
  function poster(lines, bg) {
    const [c, g] = canvas(256, 360);
    g.fillStyle = bg; g.fillRect(0, 0, 256, 360);
    g.fillStyle = '#fff'; g.textAlign = 'center';
    lines.forEach((l, i) => { g.font = `bold ${i ? 28 : 44}px Impact, sans-serif`; g.fillText(l, 128, 70 + i * 60); });
    noise(g, 256, 360, 1500, 0.3);
    return make(c);
  }
  function drawing() { // Nia's crayon drawing of the family on the fridge
    const [c, g] = canvas(256, 200);
    g.fillStyle = '#f6f1e4'; g.fillRect(0, 0, 256, 200);
    g.lineWidth = 5; g.strokeStyle = '#6e1f2b';
    const person = (x, h, col) => {
      g.strokeStyle = col; g.beginPath(); g.arc(x, 150 - h, 14, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(x, 164 - h); g.lineTo(x, 190 - h * 0.3); g.stroke();
    };
    person(70, 90, '#6e1f2b'); person(130, 40, '#d4508a'); person(190, 70, '#2f8a4a');
    g.fillStyle = '#f2c230'; g.beginPath(); g.arc(220, 35, 22, 0, 7); g.fill();
    g.font = 'bold 26px "Comic Sans MS", cursive'; g.fillStyle = '#2a3b8a'; g.fillText('ME DADDY KEV', 20, 30);
    return make(c);
  }
  function glow() {
    const [c, g] = canvas(128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); return t;
  }
  function streak() { // a wet-road reflection streak: bright near the lamp, fading toward the viewer
    const [c, g] = canvas(64, 256);
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    const side = g.createLinearGradient(0, 0, 64, 0);
    side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(0.5, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = side; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 30; i++) { g.clearRect(0, r() * 256, 64, 2 + r() * 4); }
    return new THREE.CanvasTexture(c);
  }
  function rainWindow() {
    const [c, g] = canvas(128, 256);
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#0d1f3d'); gr.addColorStop(1, '#1d2f55');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(255,180,90,${0.2 + r() * 0.5})`; g.beginPath(); g.arc(r() * 128, 150 + r() * 100, 2 + r() * 5, 0, 7); g.fill(); }
    for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(200,220,255,0.25)'; g.fillRect(r() * 128, r() * 256, 1.5, 6 + r() * 20); }
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.strokeRect(0, 0, 128, 256); g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 256); g.moveTo(0, 128); g.lineTo(128, 128); g.stroke();
    return make(c);
  }
  function tv(on) {
    const [c, g] = canvas(256, 144);
    if (!on) { g.fillStyle = '#050608'; g.fillRect(0, 0, 256, 144); return make(c); }
    g.fillStyle = '#1f6b3a'; g.fillRect(0, 0, 256, 144);
    g.fillStyle = '#c98a4a'; g.fillRect(0, 90, 256, 54);
    g.fillStyle = '#fff'; g.font = 'bold 18px sans-serif'; g.fillText('HEAT WAVE DAY 6 · 97°F', 10, 24);
    g.fillStyle = '#d33'; g.fillRect(0, 120, 256, 24); g.fillStyle = '#fff'; g.fillText('POWER GRID STRAINED', 10, 138);
    return make(c);
  }
  function stripe() { // Static crew mark: a white zigzag
    const [c, g] = canvas(64, 64);
    g.clearRect(0, 0, 64, 64); g.strokeStyle = '#f4f4f4'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(6, 14); g.lineTo(30, 30); g.lineTo(18, 34); g.lineTo(58, 52); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function patchD() {
    const [c, g] = canvas(64, 64);
    g.fillStyle = '#6e1f2b'; g.fillRect(0, 0, 64, 64);
    g.font = 'bold 54px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = '#e8c06a'; g.fillText('D', 32, 52);
    g.strokeStyle = '#efe3c2'; g.lineWidth = 3; g.strokeRect(3, 3, 58, 58);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  return { brick, asphalt, concrete, wood, tile, wallpaper, muralStill, muralPortrait, sign, poster, drawing, glow, streak, rainWindow, tv, stripe, patchD };
})();
