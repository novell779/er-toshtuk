// Лазание по отвесным скалам: зацепы с золотыми метками, переходы, прыжки, осыпающиеся зацепы, подъём на край.
// Камера уходит за спину героя, герой поворачивается лицом к скале.
import * as THREE from 'three';
import { RNG } from './nature.js';
import { U } from './engine.js';
export const HANG = { reach: 1.5, leap: 3.2, moveT: .36, leapT: .5, off: 2.25, step: 1.15 };
export const CLIMB = { reach: 1.85, leap: 4.2, moveT: .34, leapT: .55, mantleT: .7, grab: 1.35, crumbleT: 1.1, faceZ: 2.3 };
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
let markTex;
function mark() { // золотой знак-тамга
  if (markTex) return markTex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 10;
  g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * 11, r = 44 * (1 - t * .8); const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  for (const [x, y] of [[64, 8], [120, 64], [64, 120], [8, 64]]) { g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.closePath(); g.fillStyle = '#fff'; g.fill(); }
  return markTex = new THREE.CanvasTexture(c);
}
export class Climbing {
  constructor(game) { this.g = game; this.faces = []; }
  build(defs, grp, th, hangs = []) {
    this.faces = []; this.hangs = []; this.knobs = []; const lm = new THREE.MeshStandardMaterial({ color: new THREE.Color(th.rock).multiplyScalar(1.9), flatShading: true, roughness: .85 });
    const mm = new THREE.MeshBasicMaterial({ map: mark(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color('#ffc861').multiplyScalar(2.2), fog: false }), cm = mm.clone(); cm.color = new THREE.Color('#ff5a2a').multiplyScalar(2.2); const em = mm.clone(); em.map = null;
    const pg = new THREE.PlaneGeometry(.55, .55); const markMat = mm;
    for (const [x0, x1, y0, y1, o = {}] of defs) {
      const R = RNG(x0 * 13 | 0), f = { x0, x1, y0, y1, holds: [], z: CLIMB.faceZ + (o.z || 0) };
      const cols = Math.max(2, Math.round((x1 - x0 - .8) / 1.25) + 1), gapAt = o.gap ?? (y1 - y0 > 8 ? y0 + (y1 - y0) * R.r(.45, .6) : -99);
      for (let y = y0 + 1.95, r = 0; y < y1 - .9; y += R.r(1.05, 1.35), r++) {
        if (Math.abs(y - gapAt) < .75) continue; // пустой пояс: только прыжком
        for (let c = 0; c < cols; c++) { if ((r + c) % 2 && R() < .35) continue; const x = x0 + .4 + (x1 - x0 - .8) * (cols > 1 ? c / (cols - 1) : .5) + R.r(-.22, .22); f.holds.push({ x, y: y + R.r(-.15, .15), crumble: y > y0 + 3 && R() < (o.crumble ?? .14) }); }
      }
      for (let c = 0; c < cols; c++) f.holds.push({ x: x0 + .4 + (x1 - x0 - .8) * (cols > 1 ? c / (cols - 1) : .5), y: y1 - .12, top: true });
      grp.add(cliffMesh(f, th, R));
      for (const h of f.holds) {
        const g = new THREE.Group(), w = h.top ? (x1 - x0) / Math.max(2, cols) * .95 : R.r(.55, .75), lz = f.z + .5;
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(w, .16, .42, 3, 1, 1), lm); const pa = ledge.geometry.attributes.position;
        for (let i = 0; i < pa.count; i++) pa.setXYZ(i, pa.getX(i) * (1 + R.r(-.08, .08)), pa.getY(i) + (pa.getY(i) > 0 ? R.r(-.03, .03) : R.r(-.06, .02)), pa.getZ(i) * (1 + R.r(-.15, .1)));
        ledge.geometry.computeVertexNormals(); ledge.position.set(0, -.1, 0); ledge.rotation.z = R.r(-.08, .08); ledge.castShadow = ledge.receiveShadow = true; g.add(ledge);
        const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(h.crumble ? '#ff5a2a' : '#ffc24a').multiplyScalar(2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); h.mat = gm; const rm = (h.crumble ? cm : mm).clone();
        const edge = new THREE.Mesh(new THREE.BoxGeometry(w * .92, .03, .035), gm); edge.position.set(0, -.02, .2); g.add(edge);
        for (const dx of [-.3, .12, .33]) if (R() < .75) { const dr = new THREE.Mesh(new THREE.BoxGeometry(.022, R.r(.08, .22), .02), gm); dr.position.set(dx * w, -.1 - dr.geometry.parameters.height / 2, .21); g.add(dr); }
        g.position.set(h.x, h.y, lz); g.rotation.y = R.r(-.1, .1); grp.add(g); h.k = g;
        if (!h.top && R() < .55) { const m = new THREE.Mesh(pg, rm); m.scale.setScalar(.75); m.position.set(h.x + R.r(-.3, .3), h.y + .38, f.z + .42); grp.add(m); h.rune = m; }
        h.m = edge;
      }
      this.faces.push(f);
    }
    // навесы для виса: каменная плита, снизу золотые кольца
    for (const [x0, x1, y] of hangs) {
      const R = RNG(x0 * 7 + y | 0), f = { hang: true, x0, x1, y, holds: [] }, n = Math.max(2, Math.round((x1 - x0 - 1) / HANG.step) + 1);
      for (let i = 0; i < n; i++) f.holds.push({ x: x0 + .5 + (x1 - x0 - 1) * i / (n - 1) + (i && i < n - 1 ? R.r(-.15, .15) : 0), y: y - .05 });
      grp.add(slabMesh(f, th, R));
      for (const h of f.holds) {
        const g = new THREE.Group(), gm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc24a').multiplyScalar(2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); h.mat = gm;
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, .32, 6), lm); peg.position.y = -.1; g.add(peg);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(.17, .04, 6, 16), new THREE.MeshStandardMaterial({ color: '#e8b23a', metalness: .8, roughness: .35, emissive: '#6a3c00', emissiveIntensity: .5, flatShading: true })); ring.position.y = -.38; g.add(ring);
        const glow = new THREE.Mesh(new THREE.TorusGeometry(.17, .016, 4, 16), gm); glow.position.set(0, -.38, .05); g.add(glow);
        g.position.set(h.x, y, 0); grp.add(g); h.k = g; h.m = glow;
      }
      this.faces.push(f); this.hangs.push(f);
    }
    // подсветка выбранного следующего зацепа
    this.cur = new THREE.Mesh(new THREE.RingGeometry(.28, .36, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0c0').multiplyScalar(2), transparent: true, depthWrite: false, fog: false })); this.cur.visible = false; grp.add(this.cur);
  }
  near(f, x, y) { let b = null, d = 1e9; for (const h of f.holds) { if (h.gone) continue; const q = Math.hypot(h.x - x, h.y - y); if (q < d) { d = q; b = h; } } return [b, d]; }
  // попытка схватиться
  tryGrab(p, inp, jp) {
    if (p.climb || p.frozen || p.dashT > 0 || (this.cool || 0) > 0) return false;
    for (const f of this.hangs) {
      if (p.ground || p.x < f.x0 - .3 || p.x > f.x1 + .3 || p.y + 1.75 < f.y - .6 || p.y > f.y) continue;
      let b = null, d = 1e9; for (const o of f.holds) { const q = Math.abs(o.x - p.x); if (q < d) { d = q; b = o; } }
      if (b && d < 1.4) { this.startHang(p, f, b); return true; }
    }
    for (const f of this.faces) {
      if (f.hang) continue;
      if (p.x < f.x0 - 1.1 || p.x > f.x1 + 1.1 || p.y > f.y1 + .2 || p.y + 3.4 < f.y0) continue;
      const [h, d] = this.near(f, p.x + p.face * .3, p.y + 1.95); if (!h) continue;
      const toward = (p.x < f.x0 && (p.face > 0 || inp.x > .3)) || (p.x > f.x1 && (p.face < 0 || inp.x < -.3)) || (p.x >= f.x0 && p.x <= f.x1);
      if (!toward) continue;
      if ((inp.y > .5 || jp) && d < CLIMB.grab + (p.ground ? .6 : 0)) { this.start(p, f, h, p.ground ? 'jumpgrab' : 'grab'); return true; }
      if (!p.ground && d < 1.0 && p.vy < 6) { this.start(p, f, h, 'grab'); return true; }
    }
    return false;
  }
  start(p, f, h, how) {
    p.climb = { f, h, from: { x: p.x, y: p.y }, to: h, t: 0, T: how === 'jumpgrab' ? .42 : .22, mode: 'move', z0: 0, z: 0, hang: 0, dir: 0, ct: 0 }; p.vx = p.vy = 0; p.ground = false; p.dashT = 0;
    this.g.snd('grab'); this.g.dust(h.x, h.y, 3); this.g.ui.hint(this.g.inp.touch ? 'Стик: лезть по золотым знакам · прыжок + стик: прыжок к знаку · рывок: спрыгнуть' : 'W A S D: лезть по знакам · пробел + направление: прыжок к знаку · K: спрыгнуть', 1);
  }
  startHang(p, f, h) {
    p.climb = { hang: true, f, h, from: { x: p.x, y: p.y }, to: h, t: 0, T: .2, mode: 'move', z: 0, dir: p.face || 1, ct: 0 }; p.vx = p.vy = 0; p.ground = false; p.dashT = 0;
    this.g.snd('grab'); this.g.dust(h.x, h.y - .3, 3); this.g.ui.hint(this.g.inp.touch ? 'Вис: стик влево-вправо — перехват · прыжок + стик — к дальнему кольцу · рывок — отпустить' : 'Вис: A / D — перехват · пробел + направление — к дальнему кольцу · K или S — отпустить', 1);
  }
  hangStep(p, inp, h, jp, dp) {
    const c = p.climb, f = c.f; c.t += h; c.ct += h; this.cool = 0; p.vx = p.vy = 0; p.ground = false;
    if (c.mode !== 'idle') {
      const k = Math.min(1, c.t / c.T), e = ease(k), dip = c.mode === 'leap' ? Math.sin(k * Math.PI) * .45 : Math.sin(k * Math.PI) * .1;
      p.x = c.from.x + (c.to.x - c.from.x) * e; p.y = c.from.y + (c.to.y - HANG.off - c.from.y) * e - dip;
      if (k >= 1) { c.h = c.to; c.mode = 'idle'; c.ct = 0; if (c.wasLeap) { this.g.snd('grab'); this.g.dust(c.h.x, c.h.y - .3, 5); this.g.eng.shake = Math.max(this.g.eng.shake, .15); } c.wasLeap = false; }
      this.pick = null; return;
    }
    const H = c.h; p.y = H.y - HANG.off; p.x = H.x;
    const ix = inp.x, s = Math.abs(ix) > .45 ? Math.sign(ix) : 0; let cand = null;
    if (s) { let best = 1e9; const lim = jp ? HANG.leap : HANG.reach; for (const o of f.holds) { const dx = (o.x - H.x) * s; if (dx < .3 || dx > lim) continue; if (dx < best) { best = dx; cand = o; } } if (jp && cand) { for (const o of f.holds) { const dx = (o.x - H.x) * s; if (dx > (cand.x - H.x) * s && dx <= HANG.leap) cand = o; } } }
    this.pick = cand;
    const off = () => { p.climb = null; this.cool = .4; p.z = 0; };
    if (dp || inp.y < -.5) { off(); return; }
    if (jp) {
      if (cand) { c.mode = 'leap'; c.wasLeap = true; c.t = 0; c.T = HANG.leapT; c.from = { x: p.x, y: p.y }; c.to = cand; c.dir = p.face = s; this.g.snd('double'); return; }
      off(); if (s) { p.vx = s * 7.4; p.vy = 6.5; p.face = s; this.g.snd('jump'); } return;
    }
    if (cand) { c.mode = 'move'; c.t = 0; c.T = HANG.moveT; c.from = { x: p.x, y: p.y }; c.to = cand; c.dir = p.face = s; c.alt = !c.alt; this.g.snd('step'); }
  }
  release(p, how, dir = 0) {
    const c = p.climb; if (!c) return; p.climb = null; this.cool = .35; p.z = c.z;
    if (how === 'mantle') { p.x = c.h.x; p.y = c.f.y1 + .02; p.ground = true; p.vy = 0; p.zBack = c.z; return; }
    const f = c.f, side = dir ? dir : (p.x - f.x0 < f.x1 - p.x ? -1 : 1), ex = side < 0 ? f.x0 - .5 : f.x1 + .5;
    if (how === 'jumpoff') { p.x = ex; p.vx = side * 7; p.vy = 10.5; p.face = side; p.cut = false; p.zBack = c.z; this.g.snd('jump'); return; }
    // спуск вниз по скале и шаг в сторону
    p.slideDown = { x: ex, y0: f.y0, z: c.z }; p.zBack = c.z;
  }
  canJumpOff(f, side) { const x = side < 0 ? f.x0 - .55 : f.x1 + .55; return !this.g.w.wallAt(x, this.g.p.y, 1.7); }
  // каждый шаг физики, пока герой на скале
  step(p, inp, h, jp, dp) {
    if (p.climb.hang) return this.hangStep(p, inp, h, jp, dp);
    const c = p.climb; c.t += h; c.ct += h; const f = c.f; this.cool = 0;
    if (c.mode !== 'idle') {
      const k = Math.min(1, c.t / c.T), e = ease(k), lift = c.mode === 'leap' ? Math.sin(k * Math.PI) * .7 : c.mode === 'move' ? Math.sin(k * Math.PI) * .12 : 0;
      p.x = c.from.x + (c.to.x - c.from.x) * e; const fy = c.from.y + (c.to.y - 2.02 - c.from.y) * e; p.y = fy + lift;
      if (c.mode === 'mantle') { p.y = c.from.y + (f.y1 - c.from.y) * Math.min(1, k * 1.6); p.x = c.from.x; }
      if (k >= 1) { if (c.mode === 'mantle') { this.g.snd('land'); this.release(p, 'mantle'); return; } c.h = c.to; c.mode = 'idle'; c.ct = 0; if (c.wasLeap) { this.g.snd('grab'); this.g.dust(c.h.x, c.h.y, 6); this.g.eng.shake = Math.max(this.g.eng.shake, .18); } c.wasLeap = false; }
    }
    const H = c.h; c.z += (f.z + 1.0 - c.z) * Math.min(1, h * 9); p.vx = p.vy = 0; p.ground = false;
    if (H.crumble && c.mode === 'idle') { H.shake = (H.shake || 0) + h; if (H.shake > CLIMB.crumbleT && !H.gone) { H.gone = true; H.k.visible = false; if (H.rune) H.rune.visible = false; this.g.snd('crumble'); this.g.dust(H.x, H.y, 10); this.g.eng.shake = .3; this.release(p, 'drop'); this.cool = .6; } }
    if (!p.climb) return;
    // выбор следующего зацепа по направлению
    const ix = inp.x, iy = inp.y, mag = Math.hypot(ix, iy); let cand = null;
    if (mag > .45) { const dx = ix / mag, dy = iy / mag, lim = jp ? CLIMB.leap : CLIMB.reach; let best = 1e9; for (const o of f.holds) { if (o === H || o.gone) continue; const vx = o.x - H.x, vy = o.y - H.y, d = Math.hypot(vx, vy); if (d > lim || d < .3) continue; const cos = (vx * dx + vy * dy) / d; if (cos < .55) continue; const s = d * (2.2 - cos * 1.2); if (s < best) { best = s; cand = o; } } }
    this.pick = c.mode === 'idle' ? cand : null;
    if (c.mode !== 'idle') return;
    if (dp) return this.release(p, 'drop');
    if (H.top && iy > .5 && Math.abs(ix) < .6) { c.mode = 'mantle'; c.t = 0; c.T = CLIMB.mantleT; c.from = { x: p.x, y: p.y }; c.to = H; this.g.snd('jump'); return; }
    if (jp) {
      if (cand) { c.mode = 'leap'; c.wasLeap = true; c.t = 0; c.T = CLIMB.leapT * (.7 + Math.hypot(cand.x - H.x, cand.y - H.y) / CLIMB.leap * .45); c.from = { x: p.x, y: p.y }; c.to = cand; c.dir = Math.sign(cand.x - H.x) || 1; this.g.snd('double'); return; }
      const side = Math.abs(ix) > .4 ? Math.sign(ix) : 0; if (side && this.canJumpOff(f, side)) return this.release(p, 'jumpoff', side);
      if (iy < -.5) return this.release(p, 'drop');
      return;
    }
    if (cand && Math.hypot(cand.x - H.x, cand.y - H.y) <= CLIMB.reach) { c.mode = 'move'; c.t = 0; c.T = CLIMB.moveT; c.from = { x: p.x, y: p.y }; c.to = cand; c.dir = Math.sign(cand.x - H.x) || (c.dir ? -c.dir : 1); this.g.snd('step'); return; }
    if (iy < -.5 && !cand && H.y - f.y0 < 3.2) return this.release(p, 'drop');
  }
  // спуск после «спрыгнуть»
  slide(p, h) { const s = p.slideDown; p.y = Math.max(s.y0, p.y - 7 * h); p.vx = p.vy = 0; if (Math.random() < .5) this.g.dust(p.x, p.y + 1.6, 1); if (p.y <= s.y0 + .01) { p.x += (s.x - p.x) * Math.min(1, h * 14); if (Math.abs(p.x - s.x) < .05) { p.slideDown = null; p.ground = true; } } }
  view(dt) {
    const p = this.g.p, t = U.time.value;
    for (const f of this.faces) for (const h of f.holds) { if (!h.m || h.gone) continue; const d = Math.hypot(h.x - p.x, h.y - p.y - (f.hang ? 2.6 : 1.5)), k = Math.max(0, 1 - d / 7); const o = .25 + k * .75 + Math.sin(t * 3 + h.x * 2 + h.y) * .06; h.mat.opacity = o; if (h.rune) h.rune.material.opacity = o * .7; if (h.crumble && h.shake) { h.k.position.x = h.x + Math.sin(t * 70) * .03 * Math.min(1, h.shake * 2); } }
    const c = this.pick; this.cur.visible = !!(c && p.climb); if (c) { if (p.climb.hang) this.cur.position.set(c.x, c.y - .38, .3); else this.cur.position.set(c.x, c.y + .05, p.climb.f.z + .78); this.cur.scale.setScalar(1 + Math.sin(t * 8) * .08); }
  }
}

// рельефная скала: слои породы, трещины, мох; уступы-зацепы выступают из камня
const _h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const _n = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (_h(X, Y) * (1 - a) + _h(X + 1, Y) * a) * (1 - b) + (_h(X, Y + 1) * (1 - a) + _h(X + 1, Y + 1) * a) * b; };
function cliffMesh(f, th, R) {
  const x0 = f.x0 - .45, x1 = f.x1 + .45, y0 = f.y0 - .3, y1 = f.y1 + .1, st = .3, nx = Math.ceil((x1 - x0) / st), ny = Math.ceil((y1 - y0) / st), sd = f.x0 * 1.7;
  const pos = [], col = [], idx = [], rk = new THREE.Color(th.rock).multiplyScalar(1.55), dk = new THREE.Color(th.rock2).multiplyScalar(1.4), ms = new THREE.Color(th.grass[0]).lerp(new THREE.Color(th.grass[1]), .35), q = new THREE.Color();
  const Z = (x, y) => {
    const fb = _n(x * .7 + sd, y * .7) * .5 + _n(x * 1.6, y * 1.6 + sd) * .3 + _n(x * 3.4 + sd, y * 3.4) * .2;
    const strata = Math.abs(Math.sin(y * 2.3 + _n(x * .4 + sd, y * .5) * 4)) ** 3 * .16, crack = Math.max(0, .5 - Math.abs(_n(x * 2.2 + sd, y * .35) - .5) * 6) * .22;
    let z = fb * .55 - strata - crack; for (const h of f.holds) { const dx = (x - h.x) / .55, dy = (y - h.y + .12) / .3; z += .28 * Math.exp(-(dx * dx + dy * dy)); }
    const e = Math.min(1, (x - x0) / .7, (x1 - x) / .7, (y1 - y) / .4); return f.z + .15 + z * Math.max(0, e);
  };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (x1 - x0) * i / nx + (i && i < nx ? (_h(i, j + sd) - .5) * .12 : 0), y = y0 + (y1 - y0) * j / ny + (j && j < ny ? (_h(j, i + sd) - .5) * .1 : 0), z = Z(x, y);
    const up = Z(x, y + .15) - z, n = _n(x * 1.3 + sd, y * 1.1), band = .5 + .5 * Math.sin(y * 2.3 + _n(x * .4 + sd, y * .5) * 4);
    q.copy(rk).lerp(dk, Math.min(1, Math.max(0, (.18 - z + f.z) * 1.6 + n * .3))).multiplyScalar(.82 + band * .3);
    if (up < -.02 && n > .5) q.lerp(ms, Math.min(1, (n - .5) * 3)); if (y > f.y1 - .5) q.lerp(ms, .55);
    pos.push(x, y, z); col.push(q.r, q.g, q.b);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .9 })); m.receiveShadow = true; m.castShadow = true; return m;
}

// нависающая плита: снизу ровная (держит кольца), сверху мох, края рваные, свисают корни
function slabMesh(f, th, R) {
  const x0 = f.x0 - .5, x1 = f.x1 + .5, W = x1 - x0, g = new THREE.BoxGeometry(W, 1.6, 4.6, Math.ceil(W / .45), 3, 9), pa = g.attributes.position, col = [], sd = f.x0 * 2.1;
  const rk = new THREE.Color(th.rock).multiplyScalar(1.5), dk = new THREE.Color(th.rock2).multiplyScalar(1.3), ms = new THREE.Color(th.grass[0]).lerp(new THREE.Color(th.grass[1]), .4), q = new THREE.Color();
  for (let i = 0; i < pa.count; i++) {
    let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); const wx = x + W / 2 + x0, n = _n(wx * .9 + sd, z * .8), e = Math.min(1, (W / 2 - Math.abs(x)) / 1.2);
    if (y < 0) y = -.8 + (z < -.6 || Math.abs(x) > W / 2 - .3 ? n * .5 : 0) + (z > 1.6 ? n * .25 : 0); else y = .8 + n * .7 * e + _n(wx * 2.3, z * 2) * .25;
    x += (_h(i, sd) - .5) * .18; z += (_n(wx * 1.7, z + sd) - .5) * .5; if (Math.abs(pa.getX(i)) > W / 2 - .01) { y *= .55 + n * .3; x += Math.sign(pa.getX(i)) * (n - .3) * .6; }
    pa.setXYZ(i, x, y, z);
    const band = .5 + .5 * Math.sin(y * 5 + n * 4); q.copy(rk).lerp(dk, .35 + band * .4); if (y > .55) q.lerp(ms, Math.min(1, (y - .55) * 2.2)); col.push(q.r, q.g, q.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .9 })); m.position.set((x0 + x1) / 2, f.y + .8, -.5); m.castShadow = m.receiveShadow = true;
  const grp = new THREE.Group(); grp.add(m);
  const vm = new THREE.MeshStandardMaterial({ color: new THREE.Color(th.grass[0]).multiplyScalar(.8), side: THREE.DoubleSide, flatShading: true, roughness: 1 });
  for (let x = x0 + .3; x < x1 - .2; x += R.r(.35, .9)) { if (f.holds.some(h => Math.abs(h.x - x) < .35)) continue; const L = R.r(.4, 1.6), v = new THREE.Mesh(new THREE.PlaneGeometry(.07, L, 1, 3), vm); v.position.set(x, f.y - L / 2 + .02, R() < .5 ? R.r(.6, 1.6) : R.r(-2.4, -1.2)); v.rotation.y = R.r(-.6, .6); grp.add(v); }
  return grp;
}
