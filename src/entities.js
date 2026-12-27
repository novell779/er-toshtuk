// Враги, боссы, опасности, предметы
import * as THREE from 'three';
import { Char, hasChar } from './chars.js';
import { U } from './engine.js';
import { glowM, makeDeco, RNG } from './nature.js';
import { GIANT, KOK } from './config.js';
import { T } from './texts.js';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const hit = (p, x0, x1, y0, y1) => p.x + .32 > x0 && p.x - .32 < x1 && p.y + 1.7 > y0 && p.y < y1;
const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
export function halo(color, s, a = .6) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.scale.setScalar(s); return m; }
// ================= предметы
export class Orb {
  constructor(g, x, y, heal) { this.g = g; this.x = x; this.y = y; this.heal = heal; this.o = new THREE.Group(); this.m = new THREE.Mesh(Orb.geo ??= new THREE.OctahedronGeometry(.13, 1), heal ? glowM('#ffd24a', 2.6) : glowM('#ffe9b0', 2.2)); this.o.add(this.m, halo(heal ? '#ffb02a' : '#ffd98a', heal ? 1.7 : 1.0, .5)); this.o.position.set(x, y, 0); g.grp.add(this.o); this.t = Math.random() * 6; this.vx = 0; this.vy = heal ? 4 : 0; if (heal) this.o.scale.setScalar(1.3); }
  update(dt, g) {
    this.t += dt; const p = g.p, dx = p.x - this.x, dy = p.y + 1 - this.y, d = Math.hypot(dx, dy);
    if (this.heal) { this.vy *= .94; this.y += this.vy * dt; }
    if (d < 2.6) { const k = (2.9 - d) * 6 * dt; this.x += dx / d * k * 2; this.y += dy / d * k * 2; }
    this.o.position.set(this.x, this.y + Math.sin(this.t * 2.4) * .12, 0); this.m.rotation.y = this.t * 2;
    if (d < .75) { this.dead = true; g.grp.remove(this.o); g.fx.burst(this.x, this.y, .3, 10, { color: '#ffd98a', speed: 3, size: .22, life: .5 }); if (this.heal) g.heal(1); else g.orb(); }
  }
}
export class Petal {
  constructor(g, x, y, i) { this.g = g; this.x = x; this.y = y; this.i = i; this.o = new THREE.Group(); const s = new THREE.Shape(); s.moveTo(0, -.5); s.bezierCurveTo(.5, -.2, .42, .4, 0, .55); s.bezierCurveTo(-.42, .4, -.5, -.2, 0, -.5); const ge = new THREE.ShapeGeometry(s, 8); const p = ge.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, p.getX(k) ** 2 * .9 - p.getY(k) ** 2 * .2); this.m = new THREE.Mesh(ge, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff8fb8').multiplyScalar(1.7), side: THREE.DoubleSide, fog: false })); this.o.add(this.m, halo('#ff9ac0', 4.5, .5), halo('#ffe0a0', 1.6, .6)); g.grp.add(this.o); g.eng.lights.push(this.l = { x, y, z: 1.5, color: '#ff9ac0', i: 18 }); }
  update(dt, g) {
    const t = U.time.value; this.o.position.set(this.x, this.y + Math.sin(t * 1.6) * .18, 0); this.m.rotation.set(Math.sin(t) * .3, t * .9, .3);
    if (Math.random() < .3) g.fx.emit(this.x + rnd(-.5, .5), this.y + rnd(-.5, .5), rnd(-.3, .3), { color: '#ffb0d0', vy: .6, life: 1.2, size: .14, wob: .6 });
    if (Math.hypot(g.p.x - this.x, g.p.y + .9 - this.y) < 1.2) { this.dead = true; this.l.on = false; g.grp.remove(this.o); g.fx.burst(this.x, this.y, .5, 40, { color: '#ff9ac0', speed: 5, life: 1.2, size: .3 }); g.getPetal(this.i); }
  }
}
export class Check {
  constructor(g, x, y, i) { this.x = x; this.y = y; this.i = i; const d = makeDeco('check', x, y, -1.75, g.th, RNG(i * 7 + 3)); d.g.scale.setScalar(.82); g.grp.add(d.g); this.gm = d.g.userData.glow; this.lit = false; this.c0 = new THREE.Color(g.th.rays); this.h = halo(g.th.rays, 4, 0); this.h.position.set(x, y + 1.4, -1.1); g.grp.add(this.h); }
  light(g, quiet) { this.lit = true; this.gm.color.copy(this.c0).multiplyScalar(2.2); this.h.material.opacity = .38; g.eng.lights.push({ x: this.x, y: this.y + 1.6, z: -1.3, color: g.th.rays, i: 4, d: 8 }); if (!quiet) { g.fx.burst(this.x, this.y + 1.5, -.8, 34, { color: g.th.rays, speed: 4, vy: 2, life: 1.2, size: .25 }); g.snd('check'); } }
  update(dt, g) { if (!this.lit && Math.abs(g.p.x - this.x) < 1.3 && g.p.y > this.y - .6 && g.p.y < this.y + 3) { this.light(g); g.setCheck(this.i); } }
}
// ================= опасности
export class Spikes {
  constructor(g, x, y, w) { this.x0 = x - w / 2; this.x1 = x + w / 2; this.y = y; if (!w) { this.skip = true; return; } const n = Math.ceil(w * 5), R = RNG(x * 3 | 0), geos = new THREE.ConeGeometry(.14, .8, 5), m = new THREE.MeshStandardMaterial({ color: new THREE.Color(g.th.rock).multiplyScalar(.8), flatShading: true, emissive: g.th.flower[0], emissiveIntensity: .22 }); const im = new THREE.InstancedMesh(geos, m, n), M = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const o = new THREE.Object3D(); o.position.set(this.x0 + R() * w, y + .25, R.r(-1.1, .9)); o.rotation.set(R.r(-.35, .35), 0, R.r(-.35, .35)); o.scale.setScalar(R.r(.7, 1.3)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.castShadow = true; g.grp.add(im); }
  update(dt, g) { if (!this.skip && hit(g.p, this.x0 + .1, this.x1 - .1, this.y - .2, this.y + .55)) g.hurt(this.x0 + (this.x1 - this.x0) / 2); }
}
export class Drip { // падающие сталактиты
  constructor(g, x, y, gy) { this.x = x; this.y0 = this.y = y; this.gy = gy; this.o = new THREE.Mesh(new THREE.ConeGeometry(.45, 2, 6).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: g.th.rock, flatShading: true })); this.o.castShadow = true; this.o.position.set(x, y, 0); g.grp.add(this.o); this.s = 0; this.t = 0; this.v = 0; }
  update(dt, g) {
    const p = g.p; if (this.s === 0 && Math.abs(p.x - this.x) < 2.2 && p.y < this.y && p.y > this.gy - 1.5) { this.s = 1; this.t = .5; g.snd('crumble'); }
    if (this.s === 1) { this.t -= dt; this.o.position.x = this.x + Math.sin(this.t * 80) * .05; if (Math.random() < .5) g.dust(this.x, this.y - 1, 1); if (this.t < 0) { this.s = 2; this.v = 0; } }
    if (this.s === 2) { this.v += 34 * dt; this.y -= this.v * dt; this.o.position.set(this.x, this.y, 0); if (hit(p, this.x - .4, this.x + .4, this.y - 1.1, this.y + .8)) g.hurt(this.x); if (this.y < this.gy + .8) { this.s = 3; this.t = 5; this.o.visible = false; g.dust(this.x, this.gy, 14); g.snd('rock'); g.eng.shake = Math.max(g.eng.shake, .35); } }
    if (this.s === 3 && (this.t -= dt) < 0 && Math.abs(p.x - this.x) > 8) { this.s = 0; this.y = this.y0; this.o.position.set(this.x, this.y, 0); this.o.visible = true; }
  }
}
export class Wave {
  constructor(g, x, y, dir, o) { Object.assign(this, { x, y, dir, v: o.v, h: o.h, x0: o.x0, x1: o.x1, c: o.c }); this.o = new THREE.Group(); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(.3, o.h * (1.5 - Math.abs(i - 2) * .25), 5), glowM(o.c, 1.5)); m.position.set((i - 2) * .22, o.h * .4, (i % 2 - .5) * .9); this.o.add(m); } this.o.add(halo(o.c, 3, .5)); g.grp.add(this.o); this.l = { x, y: y + .5, z: 1, color: o.c, i: 10, d: 7 }; g.eng.lights.push(this.l); }
  update(dt, g) { this.x += this.dir * this.v * dt; this.o.position.set(this.x, this.y, 0); this.l.x = this.x; g.fx.emit(this.x, this.y + .3, rnd(-.8, .8), { color: this.c, vy: rnd(1, 4), life: .5, size: .3 }); if (hit(g.p, this.x - .35, this.x + .35, this.y, this.y + this.h * .85)) g.hurt(this.x); if (this.x < this.x0 || this.x > this.x1) this.kill(g); }
  kill(g) { this.dead = true; this.l.on = false; g.grp.remove(this.o); }
}
export class Blob { // летящий камень / сгусток
  constructor(g, x, y, tx, ty, o) { Object.assign(this, { x, y, t: 0, T: o.T, r: o.r, c: o.c, rock: o.rock, gy: ty }); this.vx = (tx - x) / o.T; this.G = 18; this.vy = (ty - y) / o.T + .5 * this.G * o.T; this.o = new THREE.Mesh(new THREE.IcosahedronGeometry(o.r, 1), o.rock ? new THREE.MeshStandardMaterial({ color: '#6f6b70', flatShading: true, emissive: '#ff9a20', emissiveIntensity: .12 }) : glowM(o.c, 1.7)); if (!o.rock) this.o.add(halo(o.c, o.r * 5, .5)); this.o.castShadow = true; g.grp.add(this.o); this.mk = halo('#ff5040', 1.4, .5); this.mk.position.set(tx, ty + .15, .5); g.grp.add(this.mk); }
  update(dt, g) { this.vy -= this.G * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.o.position.set(this.x, this.y, 0); this.o.rotation.x += dt * 5; this.o.rotation.z -= dt * 4; this.mk.material.opacity = .35 + Math.sin(U.time.value * 20) * .25; g.fx.emit(this.x, this.y, 0, { color: this.rock ? '#8a7a66' : this.c, life: .4, size: this.r * .7, a: .5 }); if (hit(g.p, this.x - this.r * .8, this.x + this.r * .8, this.y - this.r * .8, this.y + this.r * .8)) { g.hurt(this.x); this.kill(g); } else if (this.vy < 0 && this.y < this.gy + this.r * .5) { g.snd('rock'); g.eng.shake = Math.max(g.eng.shake, .3); this.kill(g); } }
  kill(g) { this.dead = true; g.grp.remove(this.o); g.grp.remove(this.mk); this.rock ? g.dust(this.x, this.y, 12) : g.fx.burst(this.x, this.y, 0, 18, { color: this.c, speed: 5, size: .3 }); }
}
export class Geyser {
  constructor(g, x, y, c) { this.x = x; this.y = y; this.c = c; this.t = 0; this.o = new THREE.Mesh(new THREE.CylinderGeometry(.55, .8, 6, 9, 1, true).translate(0, 3, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6), transparent: true, opacity: .75, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); this.o.scale.y = .01; this.h = halo(c, 2.4, .6); this.h.position.set(0, .2, .6); const G = this.grp = new THREE.Group(); G.add(this.o, this.h); G.position.set(x, y, 0); g.grp.add(G); }
  update(dt, g) { this.t += dt; if (this.t < .8) { this.h.material.opacity = .4 + Math.sin(this.t * 30) * .3; if (Math.random() < .4) g.fx.emit(this.x + rnd(-.5, .5), this.y, 0, { color: this.c, vy: 3, life: .5 }); } else { if (!this.b) { this.b = 1; g.snd('splash'); } const k = Math.min(1, (this.t - .8) * 8) * cl((1.7 - this.t) * 4, 0, 1); this.o.scale.set(1, Math.max(.01, k), 1); for (let i = 0; i < 2; i++) g.fx.emit(this.x + rnd(-.5, .5), this.y + rnd(0, 5) * k, rnd(-.4, .4), { color: this.c, vy: 6, life: .5, size: .3 }); if (k > .4 && hit(g.p, this.x - .55, this.x + .55, this.y, this.y + 5.5)) g.hurt(this.x); } if (this.t > 1.8) this.kill(g); }
  kill(g) { this.dead = true; g.grp.remove(this.grp); }
}
// ================= враги
export function tint(c, col, k = 1) { const t = new THREE.Color(col); c.mats.forEach(m => m.color.lerp(m.color.clone().multiply(t), k)); } // перекраска модели (материалы у каждого персонажа свои)
export function spearMesh() { const o = new THREE.Group(); const s = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.2, 5).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6a4a2a' })); const tip = new THREE.Mesh(new THREE.ConeGeometry(.1, .4, 5).rotateZ(-Math.PI / 2).translate(1.25, 0, 0), glowM('#ffcf7a', 1.8)); o.add(s, tip); return o; }
// копьё в правой руке: в покое — остриём вверх, при замахе — над плечом остриём к цели, в выпаде — вперёд; после броска рука пуста, пока не «возьмёт» новое
export function holdSpear(e, dt) {
  const h = e.held; if (!h) return; const hb = e.c.b.handR || e.c.b.foreR; if (!hb) return;
  if (e.s === 'throw') e.thrown = true; if (e.s === 'walk' && e.cool <= 1.0) e.thrown = false;
  const show = e.c.g.visible && !e.gone && !(e.s === 'throw' || (e.s === 'walk' && e.thrown)); h.visible = show; if (!show) return;
  const want = e.s === 'wind' ? (e.mode === 'throw' ? .22 : .05) : e.s === 'lunge' ? 0 : e.s === 'rec' ? .3 : 1.35; e.ha = (e.ha ?? 1.35) + (want - (e.ha ?? 1.35)) * (1 - Math.exp(-dt * 14));
  e.c.g.updateMatrixWorld(true); hb.getWorldPosition(h.position); h.position.z += .15; h.scale.x = e.dir; h.rotation.z = e.ha * e.dir; const back = e.s === 'wind' && e.mode === 'throw' ? .25 : e.s === 'lunge' ? -.5 : 0; h.position.x -= Math.cos(e.ha) * e.dir * back;
}
class Enemy {
  constructor(g, name, x, y, a, b, hp, o) { this.g = g; this.x = this.x0 = x; this.y = this.y0 = y; this.a = a ?? x - 3; this.b2 = b ?? x + 3; this.hp = this.max = hp; this.c = new Char(name, o); g.grp.add(this.c.g); this.dir = -1; this.s = 'walk'; this.t = 0; this.cool = 0; this.vy = 0; this.enemy = true; this.kx = 0; this.stun = 0; }
  st(s, t = 0) { this.s = s; this.t = t; }
  near(p, dx, dy) { return Math.abs(p.x - this.x) < dx && Math.abs(p.y - this.y) < dy; }
  box() { return [this.x - .5, this.x + .5, this.y, this.y + 1.7]; }
  damage(d, from) { if (this.gone || this.inv > 0) return false; this.inv = .2; this.hp -= d; this.c.flash(); this.kx = Math.sign(this.x - from) * 7; this.stun = .25; const g = this.g; g.fx.burst(this.x, this.y + 1, .5, 14, { color: this.col, speed: 6, size: .28 }); if (this.hp <= 0) this.die(); return true; }
  die() { const g = this.g; this.gone = true; this.c.g.visible = false; g.fx.burst(this.x, this.y + .9, 0, 46, { color: this.col, speed: 7, size: .4, life: 1.1, vy: 2 }); g.smoke(this.x, this.y + .8, 10); g.snd('enemydie'); if (g.hp < 6 && Math.random() < .75) g.add(new Orb(g, this.x, this.y + 1, true)); else for (let i = 0; i < 2; i++) g.add(new Orb(g, this.x + (i - .5) * .8, this.y + 1.2, false)); g.enemyDown?.(this); }
  reset() { if (this.gone && !this.noResp) return; this.x = this.x0; this.y = this.y0; this.hp = this.max; this.s = 'walk'; this.kx = 0; }
  update(dt, g) { if (this.gone) return; if (Math.abs(g.p.x - this.x) > 34) { this.c.g.visible = false; return; } this.c.g.visible = true; this.inv = (this.inv || 0) - dt; this.stun -= dt; this.cool -= dt; this.t -= dt; this.x = cl(this.x + this.kx * dt, this.a - (this.far || .5), this.b2 + (this.far || .5)); this.kx *= Math.exp(-dt * 7); this.ai(dt, g); this.c.g.position.set(this.x, this.y, 0); }
  ground(dt, g) { const q = g.w.groundAt(this.x, this.y, .9); if (q > this.y - 2) { this.vy -= 30 * dt; this.y += this.vy * dt; if (this.y <= q) { this.y = q; this.vy = 0; this.gr = true; } else this.gr = false; } }
}
export class Wisp extends Enemy {
  constructor(g, x, y, a, b) { const w = hasChar('witch'); super(g, w ? 'witch' : 'wisp', x, y + .3, a, b, 2, w ? { rim: '#ffb070', rimK: .9, ghost: .06, scale: .9, glow: 2.2 } : { rim: '#b9a0ff', rimK: 1.2, ghost: .5, scale: .95, glow: 2.2 }); this.col = '#b9a0ff'; this.by = y + .3; this.ph = Math.random() * 6; }
  ai(dt, g) { const p = g.p, chase = this.near(p, 6.5, 4); this.ph += dt; if (chase && this.stun <= 0) { this.dir = p.x > this.x ? 1 : -1; this.x = cl(this.x + this.dir * 3.4 * dt, this.a, this.b2); this.by += cl(p.y - .1 - this.by, -1, 1) * dt * 1.4; this.by = cl(this.by, this.y0 - .4, this.y0 + 2.6); } else { this.x += this.dir * 1.2 * dt; if (this.x < this.a) this.dir = 1; if (this.x > this.b2) this.dir = -1; this.by += (this.y0 - this.by) * dt; } this.y = this.by + Math.sin(this.ph * 2) * .16; this.c.human(dt, { state: 'ghost', k: chase ? 1 : 0 }); this.c.turn(this.dir, dt, .5, 5); if (Math.random() < .25) g.fx.emit(this.x + rnd(-.3, .3), this.y + rnd(.1, 1), -.2, { color: '#8d7ad0', vy: .4, life: .9, size: .28, a: .5 }); if (this.stun <= 0 && hit(p, this.x - .42, this.x + .42, this.y + .4, this.y + 1.7)) g.hurt(this.x); }
}
export class Wolf extends Enemy {
  constructor(g, x, y, a, b) { super(g, 'wolf', x, y, a, b, 4, { rim: '#ff5a3a', rimK: .8, scale: 1.12, glow: 2.6 }); this.col = '#ff5a3a'; this.far = 4; }
  box() { return [this.x - .9, this.x + .9, this.y, this.y + 1.5]; }
  edge(g) { const nx = this.x + this.dir * 1.1; return nx < this.a - 4 || nx > this.b2 + 4 || g.w.groundAt(nx, this.y + .5, 1.2) < this.y - .6; }
  ai(dt, g) {
    // патруль рысью → замечает, припадает и рычит → галоп → прыжок-бросок с пастью вперёд → приземление с проскальзыванием
    const p = g.p, dx = p.x - this.x, sees = Math.abs(dx) < 10 && Math.abs(p.y - this.y) < 2.6; let a = { state: 'trot', speed: 1.9 }; this.ground(dt, g);
    if (this.stun > 0) { a = { state: 'land' }; if (this.s === 'pounce') this.st('land', .3); }
    else switch (this.s) {
      case 'walk': this.x += this.dir * 1.9 * dt; if (this.x < this.a) this.dir = 1; if (this.x > this.b2) this.dir = -1; if (sees && this.cool <= 0) { this.dir = Math.sign(dx) || this.dir; this.st('growl', .55); g.snd('growl'); } break;
      case 'growl': a = { state: 'growl', k: Math.min(1, (.55 - this.t) / .18) }; this.dir = Math.sign(dx) || this.dir; if (this.t < 0) this.st('chase', 1.5); break;
      case 'chase': {
        if (this.t > .25 && Math.sign(dx) !== this.dir && Math.abs(dx) > 1) this.dir = Math.sign(dx);
        this.x += this.dir * 8.6 * dt; a = { state: 'gallop', speed: 8.6 }; if (Math.random() < .35) g.dust(this.x - this.dir * .7, this.y, 1);
        if ((Math.abs(dx) < 4.8 && Math.sign(dx) === this.dir) || this.t < 0) { this.st('pounce'); this.pt = 0; this.vy = 7.4; this.px = this.dir * 9.5; g.snd('growl'); }
        if (this.edge(g)) { this.st('land', .35); this.px = this.dir * 3; }
        break;
      }
      case 'pounce': this.pt += dt; if (this.edge(g)) this.px *= Math.exp(-dt * 10); this.x += this.px * dt; a = { state: 'pounce', k: Math.min(1, this.pt / .5) }; if ((this.gr && this.pt > .15) || this.pt > 1.2) { this.st('land', .4); g.dust(this.x, this.y, 5); } break;
      case 'land': if (this.edge(g)) this.px = 0; this.x += (this.px || 0) * dt; this.px = (this.px || 0) * Math.exp(-dt * 8); a = { state: 'land' }; if (Math.abs(this.px) > 2 && Math.random() < .5) g.dust(this.x + this.dir * .5, this.y, 1); if (this.t < 0) { this.st('walk'); this.cool = 1.0; this.px = 0; } break;
    }
    this.x = cl(this.x, this.a - 4, this.b2 + 4); // в погоне может выбежать за участок патруля, но не дальше 4 м и не с обрыва
    this.c.quad(dt, a); this.c.turn(this.dir, dt, .3, this.s === 'chase' || this.s === 'pounce' ? 14 : 7);
    const big = this.s === 'pounce'; if (this.stun <= 0 && hit(p, this.x - (big ? .95 : .75), this.x + (big ? .95 : .75), this.y + .1, this.y + (big ? 1.5 : 1.15))) g.hurt(this.x);
  }
}
export class Servant extends Enemy {
  constructor(g, x, y, a, b) { const sp = hasChar('spearman'); super(g, sp ? 'spearman' : 'servant', x, y, a, b, 5, { rim: '#7dff8a', rimK: .7, scale: sp ? .96 : 1.06, glow: 2.4 }); this.col = '#74ff52'; if (sp) { tint(this.c, '#9fd49a', .6); this.held = spearMesh(); g.grp.add(this.held); } } // слуга дива — та же модель копейщика, зеленоватая, бьёт выпадом
  die() { super.die(); if (this.held) this.held.visible = false; }
  ai(dt, g) {
    const p = g.p; let a = { state: 'idle', spear: 0 }; this.ground(dt, g); let reach = 1.0;
    if (this.stun > 0) a = { state: 'hurt' };
    else switch (this.s) {
      case 'walk': this.x += this.dir * 1.5 * dt; a = { state: 'run', speed: 1.9, spear: 0 }; if (this.x < this.a) this.dir = 1; if (this.x > this.b2) this.dir = -1; if (this.near(p, 5.5, 2.2)) { this.dir = p.x > this.x ? 1 : -1; if (this.cool <= 0) { this.st('wind', .38); } } break;
      case 'wind': a = { state: 'idle', spear: -.8 }; if (this.t < 0) { this.st('lunge', .34); g.snd('slash'); } break;
      case 'lunge': this.x = cl(this.x + this.dir * 10.5 * dt, this.a, this.b2); a = { state: 'idle', spear: 1 }; reach = 1.75; if (this.t < 0) { this.st('rec', .55); this.cool = 1.0; } break;
      case 'rec': a = { state: 'idle', spear: .2 }; if (this.t < 0) this.st('walk'); break;
    }
    this.c.human(dt, a); this.c.turn(this.dir, dt, .35, 9); holdSpear(this, dt); if (this.stun > 0) return;
    if (hit(p, this.x - .4, this.x + .4, this.y, this.y + 1.6) || (this.s === 'lunge' && hit(p, Math.min(this.x, this.x + this.dir * reach), Math.max(this.x, this.x + this.dir * reach), this.y + .5, this.y + 1.1))) g.hurt(this.x);
  }
}
// ================= боссы
// дождь из камней / капель кислоты по всей арене, с безопасным окном рядом с героем
function rockRain(g, b, c, rock, K = 1) {
  const p = g.p, gap = cl(p.x + rnd(-3, 3), b.ar[0], b.ar[1]), y = b.y0, x0 = b.ar[0] - 2, x1 = b.ar[1] + 2;
  for (let x = x0 + rnd(0, 1.2); x < x1; x += rock ? 2.7 : 2.5) if (Math.abs(x - gap) > 1.7) { const T = rnd(1.0, 1.6) * K; g.add(new Blob(g, x, y + 15, x + rnd(-.2, .2), y, { T, r: rock ? .62 : .36, c, rock })); }
}
class Boss extends Enemy {
  constructor(g, name, x, y, hp, o, ar) { super(g, name, x, y, ar[0], ar[1], hp, o); this.ar = ar; this.active = false; this.noResp = true; this.kn = {}; this.q = []; }
  damage(d, from) { if (!this.active || this.gone || this.inv > 0 || this.s === 'intro') return false; this.inv = .42; this.hp -= d; this.c.fl = .32; const g = this.g; g.fx.burst(cl(g.p.x + g.p.face * 1.4, this.x - 1.5, this.x + 1.5), g.p.y + 1.1, 1, 16, { color: this.col, speed: 7, size: .32 }); g.ui.boss(this.hp / this.max); if (this.hp <= 0) { this.gone = true; this.death = 2.4; g.snd('roar'); g.bossDown(this); } return true; }
  reset() { if (this.gone) return; this.x = this.x0; this.y = this.y0; this.hp = this.max; this.active = false; this.s = 'sleep'; this.c.g.rotation.z = 0; }
  k(n, v, dt, r = 8) { const c = this.kn[n] || 0; return this.kn[n] = c + (v - c) * Math.min(1, dt * r); }
  update(dt, g) {
    if (this.gone) { if (this.death > 0) { this.death -= dt; const q = 1 - this.death / 2.4; this.c.human(dt, { state: 'dead' }); this.c.g.position.set(this.x, this.y - q * q * 1.5, -q); if (Math.random() < .8) g.fx.burst(this.x + rnd(-1.5, 1.5), this.y + rnd(0, 4), 1, 3, { color: this.col, speed: 4, size: .5, vy: 2, life: 1.2 }); g.eng.shake = Math.max(g.eng.shake, .35); if (this.death <= 0) { this.c.g.visible = false; g.fx.burst(this.x, this.y + 2, 0, 120, { color: this.col, speed: 14, size: .6, life: 1.6, vy: 3 }); g.smoke(this.x, this.y + 2, 30); g.snd('stomp'); g.bossGone(this); } } return; }
    this.inv = (this.inv || 0) - dt; this.t -= dt; if (Math.abs(g.p.x - this.x) < 45) this.ai(dt, g);
  }
}
export class Giant extends Boss {
  constructor(g, x, y, ar) { super(g, 'kunkulak', x, y, GIANT.hp, { scale: 1.65, rim: '#ffcf8a', rimK: .5, glow: 2.2 }, ar); this.col = '#ffb52e'; this.s = 'sleep'; }
  box() { return [this.x - 1.5, this.x + 1.5, this.y, this.y + 2.6]; }
  wake() { this.active = true; this.st('intro', 1.8); this.g.snd('roar'); this.g.ui.boss(1, T.boss.giant); }
  ai(dt, g) {
    const p = g.p, K = this.hp <= GIANT.angryAt ? .76 : 1; let a = { state: 'idle' }, thr = 0, sl = 0, st = 0; if (this.s !== 'rush' && this.s !== 'sleep') this.dir = p.x > this.x ? 1 : -1;
    const next = () => { if (!this.q.length) { if (this.did) { this.did = false; this.st('rest', 2.2); return; } this.q = ['throw', 'stomp', 'rush', 'quake'].concat(K < 1 ? ['leap'] : []).sort(() => Math.random() - .5); this.did = true; } const n = this.q.shift(); if (n === 'throw') { this.st('tw', .6 * K); } else if (n === 'quake') { this.st('qw', .8 * K); g.snd('growl'); } else if (n === 'leap') this.st('lw', .6 * K); else if (n === 'stomp') this.st('sw', .7 * K); else { this.rd = p.x > this.x ? 1 : -1; this.st('rw', .75 * K); g.snd('growl'); } };
    switch (this.s) {
      case 'sleep': a.state = 'sit'; break;
      case 'intro': a = { state: 'idle' }; sl = this.t > .6 ? 1 : 0; if (this.t < 0) this.st('walk', .8); break;
      case 'walk': { const w = cl(p.x + (this.x > p.x ? 4.5 : -4.5), this.ar[0], this.ar[1]) - this.x; if (Math.abs(w) > .3) { this.x += Math.sign(w) * 2.1 * dt; a = { state: 'run', speed: 2.1 }; } if (this.t < 0) next(); break; }
      case 'tw': thr = 1; if (this.t < 0) { this.st('thr', 0); this.n = K < 1 ? 4 : 3; this.tt = 0; } break;
      case 'thr': this.tt -= dt; thr = this.tt < .18 ? 1 : 0; if (this.tt < 0 && this.n > 0) { this.n--; this.tt = .5 * K; g.snd('throw'); const tx = cl(p.x + p.vx * .5 + rnd(-.6, .6), this.ar[0] - 4, this.ar[1] + 4); g.add(new Blob(g, this.x + this.dir * 1.4, this.y + 5, tx, this.y, { T: 1.05, r: .75, c: '#b09070', rock: true })); } if (this.n <= 0 && this.tt < -.3) this.st('walk', .6); break;
      case 'sw': st = 1; if (this.t < 0) { g.eng.shake = .9; g.snd('stomp'); g.dust(this.x, this.y, 24); const o = { v: 8.4, h: .95, x0: this.ar[0] - 5, x1: this.ar[1] + 5, c: '#ffb04a' }; g.add(new Wave(g, this.x - 1.6, this.y, -1, o)); g.add(new Wave(g, this.x + 1.6, this.y, 1, o)); if (K < 1 && !this.dblS) { this.dblS = true; this.st('sw', .5); } else { this.dblS = false; this.st('walk', .9); } } break;
      case 'rw': a = { state: 'idle' }; sl = .5; this.dir = this.rd; if (Math.random() < .4) g.dust(this.x - this.rd, this.y, 2); if (this.t < 0) this.st('rush', 3); break;
      case 'rush': this.x += this.rd * 10.5 * dt; a = { state: 'run', speed: 8 }; this.dir = this.rd; if (Math.random() < .6) g.dust(this.x - this.rd, this.y, 2); g.eng.shake = Math.max(g.eng.shake, .22); if (this.x > this.ar[1] || this.x < this.ar[0] || this.t < 0) { this.x = cl(this.x, this.ar[0], this.ar[1]); g.eng.shake = .9; g.snd('stomp'); this.st('stun', .9); } break;
      case 'stun': a.state = 'hurt'; if (this.t < 0) next(); break;
      case 'rest': a.state = 'kneel'; if (this.t < 0) this.st('walk', .5); break;
      // камнепад: удар кулаками в землю — с потолка падают камни, между ними есть окно
      case 'qw': sl = 1; st = this.t < .2 ? 1 : 0; if (this.t < 0) { g.eng.shake = 1.1; g.snd('stomp'); g.snd('roar'); g.dust(this.x, this.y, 30); rockRain(g, this, '#b09070', true, K); this.st('walk', 1.3 * K); } break;
      // прыжок великана на героя с ударными волнами
      case 'lw': a.state = 'kneel'; if (this.t < 0) { this.st('leap', 1.05); this.lx = this.x; this.tx = cl(p.x, this.ar[0], this.ar[1]); g.snd('jump'); this.lt = 0; } break;
      case 'leap': { this.lt += dt / 1.05; const q = Math.min(1, this.lt); this.x = this.lx + (this.tx - this.lx) * q; this.y = this.y0 + Math.sin(q * Math.PI) * 7; a.state = q < .5 ? 'jump' : 'fall'; if (q > .55 && hit(p, this.x - 1.3, this.x + 1.3, this.y, this.y + 3)) g.hurt(this.x); if (q >= 1) { this.y = this.y0; g.eng.shake = 1.2; g.snd('stomp'); g.dust(this.x, this.y, 30); const o = { v: 8.8, h: 1.0, x0: this.ar[0] - 5, x1: this.ar[1] + 5, c: '#ffb04a' }; g.add(new Wave(g, this.x - 1.6, this.y, -1, o)); g.add(new Wave(g, this.x + 1.6, this.y, 1, o)); this.st('rest', 1.4); } break; }
    }
    a.throwK = this.k('thr', thr, dt, 10); a.slamK = this.k('sl', sl, dt, 6); a.stompK = this.k('st', st, dt, 12); this.c.human(dt * (a.state === 'run' ? .55 : 1), a); this.c.turn(this.dir, dt, .5, 7); this.c.g.position.set(this.x, this.y, -.2); this.c.glow.color.setScalar(this.s === 'rest' || this.s === 'stun' ? 3.4 + Math.sin(U.time.value * 9) : this.s === 'sleep' ? .5 : 1.9);
    if (this.active && (this.s === 'rush' || this.s === 'rw' || this.s === 'walk') && hit(p, this.x - 1.1, this.x + 1.1, this.y, this.y + 4)) g.hurt(this.x);
  }
}
export class Kok extends Boss {
  constructor(g, x, y, ar) { super(g, 'kokdoo', x, y, KOK.hp, { scale: 1.5, rim: '#8dff9a', rimK: .2, glow: 2.4 }, ar); this.col = '#7dff4a'; this.s = 'sleep'; this.ph = 1; }
  box() { return [this.x - 1.35, this.x + 1.35, this.y, this.y + 4]; }
  wake() { this.active = true; this.ph = 1; this.st('intro', 2); this.g.snd('roar'); this.g.ui.boss(1, T.boss.kok); }
  damage(d, f) { if (this.s === 'leap') return false; return super.damage(d, f); }
  ai(dt, g) {
    const p = g.p; let a = { state: 'idle' }, thr = 0, sl = 0, sw; const ph = this.hp <= KOK.p3 ? 3 : this.hp <= KOK.p2 ? 2 : 1, K = [0, .9, .74, .6][ph];
    if (ph > this.ph) { this.ph = ph; this.st('roar', 1.5); g.snd('roar'); g.eng.shake = .9; g.fx.burst(this.x, this.y + 3, 0, 70, { color: this.col, speed: 12, size: .5, life: 1.3 }); }
    if (!['leap', 'sleep', 'swing', 'cw', 'charge'].includes(this.s)) this.dir = p.x > this.x ? 1 : -1;
    const next = () => { const d = Math.abs(p.x - this.x); const L = ph === 1 ? (d < 4.2 ? ['swipe', 'swipe', 'blob'] : ['blob', 'walk', 'charge']) : ph === 2 ? (d < 4.2 ? ['swipe', 'leap', 'blob'] : ['leap', 'blob', 'summon', 'rain', 'charge']) : (d < 4.2 ? ['swipe', 'leap', 'gey', 'rain'] : ['gey', 'leap', 'blob', 'summon', 'rain', 'charge']); let n = L[Math.random() * L.length | 0]; if (n === this.last && L.length > 1) n = L[(L.indexOf(n) + 1) % L.length]; this.last = n; if (n === 'swipe') this.st('wind', .55 * K); else if (n === 'blob') { this.st('blob', 0); this.n = ph + 3; this.tt = .35; } else if (n === 'leap') { this.st('lw', .5 * K); } else if (n === 'summon') this.st('sum', .8); else if (n === 'gey') { this.st('gey', 2.2); this.n = 4 + ph; this.tt = .2; } else if (n === 'rain') { this.st('rain', 1.0); g.snd('roar'); } else if (n === 'charge') { this.rd = p.x > this.x ? 1 : -1; this.st('cw', .7 * K); g.snd('growl'); } else this.st('walk', 1.1); };
    switch (this.s) {
      case 'sleep': a.state = 'sit'; break;
      case 'intro': case 'roar': sl = .8; if (this.t < 0) this.st('walk', .7); break;
      case 'walk': { const w = p.x - this.x; if (Math.abs(w) > 2.6) { this.x = cl(this.x + Math.sign(w) * (2.7 + ph * .6) * dt, this.ar[0], this.ar[1]); a = { state: 'run', speed: 2.6 + ph * .5 }; } if (this.t < 0) next(); break; }
      case 'wind': sw = -1; if (this.t < 0) { this.st('swing', .28); g.snd('slash'); g.snd('growl'); } break;
      case 'swing': sw = 1; this.x = cl(this.x + this.dir * 5 * dt, this.ar[0], this.ar[1]); if (hit(p, Math.min(this.x, this.x + this.dir * 3.6), Math.max(this.x, this.x + this.dir * 3.6), this.y + .2, this.y + 2.0)) g.hurt(this.x); for (let i = 0; i < 2; i++) g.fx.emit(this.x + this.dir * rnd(1.5, 3.4), this.y + rnd(.4, 1.8), .8, { color: this.col, life: .35, size: .4 }); if (this.t < 0) { if (ph > 1 && !this.combo) { this.combo = 1; this.dir = p.x > this.x ? 1 : -1; this.st('wind', .3); } else { this.combo = 0; this.st('rest', 1.0 * K); } } break;
      case 'blob': this.tt -= dt; thr = this.tt < .25 ? 1 : 0; if (this.tt < 0 && this.n > 0) { this.n--; this.tt = .45 * K; g.snd('throw'); g.add(new Blob(g, this.x + this.dir * 1.6, this.y + 4.4, cl(p.x + p.vx * .5 + rnd(-.8, .8), this.ar[0] - 3, this.ar[1] + 3), this.y, { T: .95, r: .42, c: '#8dff4a' })); } if (this.n <= 0 && this.tt < -.3) this.st('rest', 1.0 * K); break;
      case 'lw': a.state = 'kneel'; if (this.t < 0) { this.st('leap', .95); this.lx = this.x; this.tx = cl(p.x, this.ar[0], this.ar[1]); g.snd('jump'); this.lt = 0; } break;
      case 'leap': { this.lt += dt / .95; const q = Math.min(1, this.lt); this.x = this.lx + (this.tx - this.lx) * q; this.y = this.y0 + Math.sin(q * Math.PI) * 6.5; a.state = q < .5 ? 'jump' : 'fall'; if (q > .55 && hit(p, this.x - 1.1, this.x + 1.1, this.y, this.y + 2.5)) g.hurt(this.x); if (q >= 1) { this.y = this.y0; g.eng.shake = 1; g.snd('stomp'); g.dust(this.x, this.y, 24); const o = { v: 9.2, h: 1.15, x0: this.ar[0] - 4, x1: this.ar[1] + 4, c: '#7dff4a' }; g.add(new Wave(g, this.x - 1.3, this.y, -1, o)); g.add(new Wave(g, this.x + 1.3, this.y, 1, o)); this.st('rest', 1.25 * K); } break; }
      case 'sum': sl = 1; if (this.t < 0) { const n = g.ents.filter(e => e.summoned && !e.gone).length; for (let i = n; i < (ph > 2 ? 3 : 2); i++) { const w = ph > 2 && g.ETw ? new g.ETw(g, cl(this.x + (i ? 5 : -5), this.ar[0], this.ar[1]), this.y0, this.ar[0] - 2, this.ar[1] + 2) : new Wisp(g, cl(this.x + (i ? 5 : -5), this.ar[0], this.ar[1]), this.y0 + .6, this.ar[0] - 2, this.ar[1] + 2); w.summoned = true; g.add(w); g.fx.burst(w.x, w.y + 1, 0, 24, { color: '#b9a0ff', speed: 5 }); } this.st('rest', .8); } break;
      case 'gey': sl = .6; this.tt -= dt; if (this.tt < 0 && this.n > 0) { this.n--; this.tt = .32; g.add(new Geyser(g, cl(p.x + (this.n % 2 ? rnd(-3.5, 3.5) : p.vx * .25), this.ar[0] - 3, this.ar[1] + 3), this.y0, '#8dff4a')); } if (this.t < 0) this.st('rest', .8); break;
      case 'rest': a.state = 'kneel'; if (this.t < 0) this.st('walk', .5 * K); break;
      // ядовитый дождь: руки вверх, с потолка падают капли кислоты
      case 'rain': sl = 1; thr = 1; if (Math.random() < .5) g.fx.emit(this.x + rnd(-1, 1), this.y + rnd(3, 5), 0, { color: this.col, vy: 6, life: .6, size: .3 }); if (this.t < 0) { g.eng.shake = .7; rockRain(g, this, '#8dff4a', false, K); this.st('rest', 1.2 * K); } break;
      // таран: разбег через арену; в стену — оглушён, сверху сыплется кислота
      case 'cw': a.state = 'kneel'; this.dir = this.rd; if (Math.random() < .5) g.dust(this.x - this.rd, this.y, 2); if (this.t < 0) this.st('charge', 2.4); break;
      case 'charge': this.dir = this.rd; this.x += this.rd * 11 * dt; a = { state: 'run', speed: 9 }; if (Math.random() < .6) g.fx.emit(this.x - this.rd * 1.2, this.y + rnd(.3, 2), 0, { color: this.col, life: .5, size: .4 }); g.eng.shake = Math.max(g.eng.shake, .2); if (hit(p, this.x - 1.2, this.x + 1.2, this.y, this.y + 3.5)) g.hurt(this.x); if (this.x > this.ar[1] || this.x < this.ar[0] || this.t < 0) { this.x = cl(this.x, this.ar[0], this.ar[1]); g.eng.shake = 1; g.snd('stomp'); g.dust(this.x, this.y, 20); if (ph > 1) rockRain(g, this, '#8dff4a', false, K); this.st('rest', 1.5 * K); } break;
    }
    a.throwK = this.k('thr', thr, dt, 10); a.slamK = this.k('sl', sl, dt, 6); if (sw !== undefined) a.swipeK = this.k('sw', sw, dt, sw > 0 ? 22 : 8); else this.kn.sw = -1; this.c.human(dt * (a.state === 'run' ? .6 : 1), a); this.c.turn(this.dir, dt, .5, 8); this.c.g.position.set(this.x, this.y, -.2);
  }
}
