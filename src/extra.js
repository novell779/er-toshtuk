// Спутники-мамыты, новые враги (ведьмы, копейщики), тарзанка, защита, достижения, переход-тоннель
import * as THREE from 'three';
import { Char, hasChar } from './chars.js';
import { U } from './engine.js';
import { glowM } from './nature.js';
import { halo, Blob, Orb, tint, spearMesh, holdSpear } from './entities.js';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const hit = (p, x0, x1, y0, y1) => p.x + .32 > x0 && p.x - .32 < x1 && p.y + 1.7 > y0 && p.y < y1;

// ============================================================ достижения
export const ACH = [
  ['first', '⚔', 'Первый удар', 'Победите первого врага'],
  ['wolf15', '🐺', 'Гроза волков', 'Победите 15 волков — стая теперь обходит вас стороной'],
  ['witch8', '🧹', 'Ведьмы боятся', 'Сбейте 8 летающих ведьм'],
  ['spear12', '🛡', 'Сломанные копья', 'Победите 12 копейщиков'],
  ['parry10', '✨', 'Стальная стена', 'Отразите 10 ударов в самый миг удара'],
  ['giant', '⛰', 'Күн-Кулак повержен', 'Одолейте великана'],
  ['giantOne', '💪', 'На одном дыхании', 'Одолейте Күн-Кулака, ни разу не погибнув в бою'],
  ['kok', '🌿', 'Див повержен', 'Одолейте Көк-Дөө'],
  ['kokOne', '👑', 'Батыр без страха', 'Одолейте Көк-Дөө, ни разу не погибнув в бою'],
  ['flood', '🧗', 'Быстрее кислоты', 'Выберитесь из рушащегося логова'],
  ['floodOne', '🔥', 'Ни шагу назад', 'Выберитесь из логова, ни разу не погибнув'],
  ['friends', '🤝', 'Верные мамыты', 'Получите дар Чалкуйрука и соберите мамытов Желтамана и Көрөгөча'],
  ['petals', '🌸', 'Память сердца', 'Соберите все три лепестка'],
  ['orbs400', '✦', 'Собиратель огней', 'Соберите 400 огоньков души'],
  ['end', '🏡', 'Домой', 'Пройдите игру'],
];
const LIM = { wolf: [15, 'wolf15'], witch: [8, 'witch8'], spear: [12, 'spear12'], parry: [10, 'parry10'] };
export function unlock(g, id) {
  const s = g.save; s.ach ??= {}; if (s.ach[id]) return; const a = ACH.find(q => q[0] === id); if (!a) return; s.ach[id] = Date.now(); g.persist();
  (g.achQ ??= []).push(a); if (!g.achBusy) showAch(g);
}
async function showAch(g) {
  g.achBusy = true; const e = document.querySelector('#ach');
  while (g.achQ.length) { const [, ic, t, d] = g.achQ.shift(); e.innerHTML = `<div class="ic">${ic}</div><div><small>Достижение</small><b>${t}</b><span>${d}</span></div>`; g.snd('petal'); e.classList.add('on'); await new Promise(r => setTimeout(r, 4200)); e.classList.remove('on'); await new Promise(r => setTimeout(r, 700)); }
  g.achBusy = false;
}
export function stat(g, k, n = 1) { const s = g.save; s.st ??= {}; s.st[k] = (s.st[k] || 0) + n; if (LIM[k] && s.st[k] >= LIM[k][0]) unlock(g, LIM[k][1]); else g.persist(); }
export function achHTML(save) { const a = save.ach || {}; return `<div class="achs">${ACH.map(([id, ic, t, d]) => `<div class="${a[id] ? '' : 'off'}"><i>${ic}</i><p><b>${t}</b><span>${d}</span></p></div>`).join('')}</div>`; }

// ============================================================ защита: щит из света перед героем
export function makeShield() {
  const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1.35, 28, 1, -1.15, 2.3), new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, f: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 p; uniform float k,f; void main(){ float r=length(p); float e=smoothstep(.9,1.1,r)*smoothstep(1.35,1.2,r); float a=atan(p.y,p.x); float s=.6+.4*sin(a*18.+r*9.); gl_FragColor=vec4(mix(vec3(1.,.75,.3),vec3(1.,1.,.9),f)*2.,e*(k*.55*s+f*.9));}' }));
  m.renderOrder = 7; m.visible = false; return m;
}

// ============================================================ спутники
const ALLY = {
  horse: { name: 'Чалкуйрук', rim: '#ffe0a0', cd: 5.5 },
  skorohod: { name: 'Желтаман', rim: '#ffc27a', cd: 3.4, lag: 14 },
  zorkiy: { name: 'Көрөгөч', rim: '#9fe8ff', cd: 2.4, lag: 26 },
};
export class Ally {
  constructor(g, kind, x, y) {
    this.g = g; this.kind = kind; this.x = x; this.y = y; this.ally = true; const o = ALLY[kind]; this.o = o; this.cd = 1.5; this.face = 1; this.act = null; this.t = 0;
    const model = kind === 'horse' ? (hasChar('tulpar') ? 'tulpar' : 'horse') : kind; this.quad = kind === 'horse' && model === 'horse';
    this.c = new Char(model, { rim: o.rim, rimK: .9, glow: 2.4, noShadow: kind === 'horse' }); if (kind === 'horse') this.c.g.scale.setScalar(.95); g.grp.add(this.c.g); this.h = halo(o.rim, kind === 'horse' ? 5 : 3, .18); this.c.g.add(this.h); this.h.position.y = 1.2;
    g.fx.burst(x, y + 1, 0, 30, { color: o.rim, speed: 5, life: 1 });
  }
  target(dt) { // где быть: по следу героя
    const g = this.g, p = g.p, tr = g.trail;
    if (this.kind === 'horse') return { x: p.x - p.face * 3.2, y: p.y + 3.6 + Math.sin(this.t * 1.7) * .4, air: true };
    const q = tr[Math.max(0, tr.length - 1 - this.o.lag)] || [p.x, p.y, 1]; return { x: q[0] - p.face * (this.kind === 'zorkiy' ? 2.3 : 1.3), y: q[1], air: !q[2] };
  }
  foe(R, ground) {
    let best = null, bd = R; for (const e of this.g.ents) if (e.enemy && !e.gone && !e.ally) { if (e.s === 'sleep' || e.s === 'intro') continue; const d = Math.hypot(e.x - this.x, (e.y - this.y) * 1.6); if (d < bd && (!ground || e.gr !== false)) { bd = d; best = e; } }
    return best;
  }
  hurtFoe(e, d) { const dd = e.max >= 12 ? 1 : d; if (e.damage(dd, this.x)) { this.g.fx.burst(e.x, e.y + 1, .5, 20, { color: this.o.rim, speed: 7, size: .3 }); if (e.gone && !e.ar) this.g.enemyDown?.(e); } }
  update(dt, g) {
    this.t += dt; this.cd -= dt; const p = g.p; let st = 'idle', T = this.target(dt), spd = 0;
    if (Math.hypot(T.x - this.x, T.y - this.y) > 26) { this.x = T.x; this.y = T.y; }
    const fight = !p.calm && g.state === 'play' && !g.dead;
    if (this.act) { this.act.t += dt; this.actStep(dt, g); }
    else {
      const px = this.x; this.x += (T.x - this.x) * Math.min(1, dt * (this.kind === 'horse' ? 3 : 6)); this.y += (T.y - this.y) * Math.min(1, dt * (this.kind === 'horse' ? 3 : 10)); spd = Math.abs(this.x - px) / Math.max(dt, 1e-4);
      if (Math.abs(this.x - px) > .002) this.face = Math.sign(this.x - px); else this.face = p.x > this.x ? 1 : -1;
      st = T.air && this.kind !== 'horse' ? 'jump' : spd > .8 ? 'run' : 'idle';
      if (fight && this.cd <= 0) this.start(g);
    }
    if (this.act) st = this.act.st || st;
    const c = this.c; c.g.position.set(this.x, this.y, this.kind === 'horse' ? -1.4 : -.7);
    if (this.kind === 'horse') { c.quad(dt, { state: 'fly', flap: this.act ? 1.6 : 1 }); c.turn(this.face, dt, .35, 4); c.g.rotation.x = this.act?.st === 'dive' ? .45 : .12; if (!this.quad) { c.g.position.y += Math.sin(this.t * 3.4) * .22; c.g.rotation.z = Math.sin(this.t * 3.4 + 1) * .05; } if (Math.random() < .4) g.fx.emit(this.x + rnd(-1, 1), this.y + 1.4, -1.4, { color: '#ffe2a0', vy: 1.5, life: .9, size: .18 }); }
    else { c.human(dt, { state: st, speed: Math.max(2, spd), vy: 0 }); c.turn(this.face, dt, .45, 10); }
    this.h.material.opacity = .14 + (this.act ? .25 : 0);
  }
  // сила спутника — та же, что он дал герою, но вчетверо сильнее
  start(g) {
    if (this.kind === 'skorohod') { const e = this.foe(15); if (!e) return; const d = Math.sign(e.x - this.x) || 1; this.act = { k: 'dash', t: 0, x0: this.x, x1: e.x + d * 4, y: this.y, d, hit: new Set(), st: 'dash' }; this.face = d; g.snd('dash'); this.cd = this.o.cd; }
    else if (this.kind === 'zorkiy') { const e = this.foe(19); if (!e) return; this.act = { k: 'aim', t: 0, e, st: 'look' }; this.face = Math.sign(e.x - this.x) || 1; this.cd = this.o.cd; }
    else { const e = this.foe(14); if (!e || e.ar) return; this.act = { k: 'dive', t: 0, x0: this.x, y0: this.y, e, tx: e.x, ty: e.y, st: 'dive' }; this.face = Math.sign(e.x - this.x) || 1; g.snd('double'); this.cd = this.o.cd; }
  }
  actStep(dt, g) {
    const a = this.act;
    if (a.k === 'dash') { // рывок Желтамана: 4 рывка героя за раз, сквозь всех врагов на пути
      const q = Math.min(1, a.t / .42), px = this.x; this.x = a.x0 + (a.x1 - a.x0) * q; for (let i = 0; i < 3; i++) g.fx.emit(this.x - a.d * rnd(0, 1.5), this.y + rnd(.2, 1.7), -.6, { color: '#ffd08a', vx: -a.d * 3, life: .4, size: .38 });
      for (const e of g.ents) if (e.enemy && !e.gone && !a.hit.has(e)) { const b = e.box(); if (Math.max(px, this.x) > b[0] && Math.min(px, this.x) < b[1] && this.y + 1.6 > b[2] && this.y < b[3]) { a.hit.add(e); this.hurtFoe(e, 3); } }
      if (q >= 1) this.act = null;
    } else if (a.k === 'aim') { // Көрөгөч видит врага издалека и бьёт стрелой света
      if (a.t > .35 && !a.shot) { a.shot = 1; const e = a.e; if (!e.gone) { g.add(new Bolt(g, this.x + this.face * .5, this.y + 1.6, e, this)); g.snd('vision'); } }
      if (a.t > .7) this.act = null;
    } else if (a.k === 'dive') { // Чалкуйрук: двойной прыжок вчетверо — взмыть и обрушиться копытами
      const e = a.e; if (!e.gone) { a.tx = e.x; a.ty = e.y; } const q = Math.min(1, a.t / .75); const up = Math.sin(q * Math.PI) * 4;
      this.x = a.x0 + (a.tx - a.x0) * q; this.y = a.y0 + (a.ty + .4 - a.y0) * q * q + up * (1 - q);
      if (q >= 1 && !a.boom) { a.boom = 1; g.eng.shake = Math.max(g.eng.shake, .7); g.snd('stomp'); g.dust(this.x, a.ty, 22); g.fx.burst(this.x, a.ty + .5, 0, 50, { color: '#ffe2a0', speed: 9, size: .35, life: 1 }); for (const f of g.ents) if (f.enemy && !f.gone && Math.abs(f.x - this.x) < 3.4 && Math.abs(f.y - a.ty) < 3) this.hurtFoe(f, 4); }
      if (a.t > 1.2) this.act = null;
    }
  }
  remove() { this.g.grp.remove(this.c.g); }
}
class Bolt {
  constructor(g, x, y, e, from) { this.g = g; this.x = x; this.y = y; this.e = e; this.from = from; this.o = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.4, 5).rotateZ(Math.PI / 2), glowM('#bff2ff', 3)); this.o.add(halo('#9fe8ff', 1.6, .6)); g.grp.add(this.o); this.t = 0; }
  update(dt, g) {
    const e = this.e; this.t += dt; if (e.gone || this.t > 1.5) return this.kill(g); const b = e.box(), tx = (b[0] + b[1]) / 2, ty = (b[2] + b[3]) / 2, dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
    if (d < .6) { this.from.hurtFoe(e, 3); return this.kill(g); } const s = 32 * dt / d; this.x += dx * s; this.y += dy * s; this.o.position.set(this.x, this.y, .3); this.o.rotation.z = Math.atan2(dy, dx); g.fx.emit(this.x, this.y, .3, { color: '#9fe8ff', life: .3, size: .2 });
  }
  kill(g) { this.dead = true; g.grp.remove(this.o); }
}

// ============================================================ новые враги
class Foe {
  constructor(g, name, x, y, a, b, hp, o) { this.g = g; this.x = this.x0 = x; this.y = this.y0 = y; this.a = a ?? x - 4; this.b2 = b ?? x + 4; this.hp = this.max = hp; this.c = new Char(name, o); g.grp.add(this.c.g); this.dir = -1; this.s = 'idle'; this.t = 0; this.cool = 1; this.enemy = true; this.kx = 0; this.stun = 0; }
  damage(d, from) { if (this.gone || this.inv > 0) return false; this.inv = .2; this.hp -= d; this.c.flash(); this.kx = Math.sign(this.x - from) * 6; this.stun = .3; this.g.fx.burst(this.x, this.y + 1, .5, 14, { color: this.col, speed: 6, size: .28 }); if (this.hp <= 0) this.die(); return true; }
  die() { const g = this.g; this.gone = true; this.c.g.visible = false; g.fx.burst(this.x, this.y + .9, 0, 46, { color: this.col, speed: 7, size: .4, life: 1.1, vy: 2 }); g.smoke(this.x, this.y + .8, 10); g.snd('enemydie'); if (g.hp < 6 && Math.random() < .6) g.add(new Orb(g, this.x, this.y + 1, true)); else for (let i = 0; i < 3; i++) g.add(new Orb(g, this.x + (i - 1) * .7, this.y + 1.2, false)); g.enemyDown?.(this); }
  reset() { if (this.gone) return; this.x = this.x0; this.y = this.y0; this.hp = this.max; this.s = 'idle'; this.kx = 0; }
  update(dt, g) { if (this.gone) return; if (Math.abs(g.p.x - this.x) > 36) { this.c.g.visible = false; return; } this.c.g.visible = true; this.inv = (this.inv || 0) - dt; this.stun -= dt; this.cool -= dt; this.t -= dt; this.x = cl(this.x + this.kx * dt, this.a - 1, this.b2 + 1); this.kx *= Math.exp(-dt * 7); this.ai(dt, g); this.c.g.position.set(this.x, this.y, 0); }
}
// летающая ведьма (жез кемпир): кружит сверху, швыряет сгустки, пикирует
export class Witch extends Foe {
  constructor(g, x, y, a, b) { const m = hasChar('witch') ? 'witch' : 'wisp'; super(g, m, x, y + 3.5, a, b, 3, { rim: '#d07aff', rimK: 1.3, ghost: m === 'wisp' ? .45 : .08, glow: 2.6, scale: m === 'wisp' ? 1.05 : 1.08 }); this.col = '#c070ff'; if (m === 'witch') tint(this.c, '#b48cff', .55); /* сильная ведьма (мечет сгустки) — та же модель, тёмно-фиолетовая */ this.fy = y + 3.5; this.gy = y; this.ph = Math.random() * 6; this.kind = 'witch'; }
  box() { return [this.x - .55, this.x + .55, this.y, this.y + 1.8]; }
  ai(dt, g) {
    const p = g.p, near = Math.abs(p.x - this.x) < 13 && Math.abs(p.y - this.gy) < 9; this.ph += dt;
    if (this.s === 'dive') { const q = Math.min(1, 1 - this.t / .7); this.x += (this.tx - this.x) * Math.min(1, dt * 5); this.y = this.dy0 + (this.ty - this.dy0) * Math.sin(q * Math.PI); if (this.stun <= 0 && hit(p, this.x - .5, this.x + .5, this.y, this.y + 1.6)) g.hurt(this.x); if (this.t < 0) { this.s = 'idle'; this.cool = 1.6; } }
    else if (this.stun <= 0) {
      if (near) { this.dir = p.x > this.x ? 1 : -1; const tx = cl(p.x - this.dir * 3.5 + Math.sin(this.ph) * 2, this.a, this.b2); this.x += cl(tx - this.x, -1, 1) * 4.2 * dt; this.fy += (p.y + 4 - this.fy) * dt * 1.5;
        if (this.cool <= 0) { if (Math.random() < .4) { this.s = 'dive'; this.t = .7; this.dy0 = this.y; this.tx = p.x; this.ty = p.y + .2; g.snd('growl'); } else { g.snd('throw'); g.add(new Blob(g, this.x, this.y + 1, p.x + p.vx * .4, g.w.groundAt(p.x, p.y + 1, 3) > -1e8 ? g.w.groundAt(p.x, p.y + 1, 3) : p.y, { T: .85, r: .38, c: '#c070ff' })); this.cool = 1.9; } } }
      else { this.x += this.dir * 1.6 * dt; if (this.x < this.a) this.dir = 1; if (this.x > this.b2) this.dir = -1; this.fy += (this.y0 - this.fy) * dt; }
      this.y = this.fy + Math.sin(this.ph * 2.2) * .35;
    }
    this.c.human(dt, { state: 'ghost', k: this.s === 'dive' ? 1 : .3 }); this.c.turn(this.dir, dt, .5, 6); if (Math.random() < .35) g.fx.emit(this.x + rnd(-.3, .3), this.y + rnd(0, .4), -.2, { color: '#8a40c0', vy: -.6, life: .9, size: .3, a: .6 });
    if (this.stun <= 0 && this.s !== 'dive' && hit(p, this.x - .4, this.x + .4, this.y + .3, this.y + 1.7)) g.hurt(this.x);
  }
}
// копейщик: держит дистанцию, мечет копья, вблизи — выпад
export class Spearman extends Foe {
  constructor(g, x, y, a, b) { const m = hasChar('spearman') ? 'spearman' : 'servant'; super(g, m, x, y, a, b, 5, { rim: '#ffb04a', rimK: .8, glow: 2.4, scale: m === 'servant' ? 1.1 : 1 }); this.col = '#ffb04a'; this.kind = 'spear'; this.s = 'walk'; if (m === 'spearman') { this.held = spearMesh(); g.grp.add(this.held); this.ha = 1.35; } }
  box() { return [this.x - .5, this.x + .5, this.y, this.y + 1.9]; }
  ai(dt, g) {
    const p = g.p, d = p.x - this.x, ad = Math.abs(d), see = ad < 14 && Math.abs(p.y - this.y) < 3; let a = { state: 'idle', spear: 0 }, reach = 1;
    const q = g.w.groundAt(this.x, this.y + .5, 1); if (q > this.y - 3) this.y += (q - this.y) * Math.min(1, dt * 12);
    if (this.stun > 0) a = { state: 'hurt' };
    else if (this.s === 'wind') { const T = this.mode === 'throw' ? .75 : .4, k = Math.min(1, (T - this.t) / (T * .7)); if (this.mode === 'throw') a = { state: 'idle', jav: k }; else a.spear = -.25 - k * .65; if (this.t < 0) { this.s = this.mode; this.t = this.mode === 'lunge' ? .32 : .25; g.snd('slash'); if (this.mode === 'throw') g.add(new Spear(g, this.x + this.dir * .6, this.y + 1.45, this.dir)); } }
    else if (this.s === 'lunge') { this.x = cl(this.x + this.dir * 10 * dt, this.a, this.b2); a.spear = 1; reach = 1.9; if (this.t < 0) { this.s = 'walk'; this.cool = 1.1; } }
    else if (this.s === 'throw') { a = { state: 'idle', jav: 2 }; if (this.t < 0) { this.s = 'walk'; this.cool = 1.7; } }
    else { if (see) { this.dir = Math.sign(d) || 1; const want = ad < 4 ? -1 : ad > 8 ? 1 : 0; this.x = cl(this.x + this.dir * want * 2.2 * dt, this.a, this.b2); a = want ? { state: 'run', speed: 2.2, spear: 0 } : a; if (this.cool <= 0) { this.mode = ad < 3.2 ? 'lunge' : 'throw'; this.s = 'wind'; this.t = this.mode === 'lunge' ? .4 : .75; } }
      else { this.x += this.dir * 1.4 * dt; a = { state: 'run', speed: 1.6, spear: 0 }; if (this.x < this.a) this.dir = 1; if (this.x > this.b2) this.dir = -1; } }
    this.c.human(dt, a); this.c.turn(this.dir, dt, .35, 9); this.hold(dt); if (this.stun > 0) return;
    if (hit(p, this.x - .4, this.x + .4, this.y, this.y + 1.7) || (this.s === 'lunge' && hit(p, Math.min(this.x, this.x + this.dir * reach), Math.max(this.x, this.x + this.dir * reach), this.y + .5, this.y + 1.2))) g.hurt(this.x);
  }
  hold(dt) { holdSpear(this, dt); }
  die() { super.die(); if (this.held) this.held.visible = false; }
}
class Spear {
  constructor(g, x, y, d) { this.x = x; this.y = y; this.d = d; this.vy = 1.2; this.t = 0; this.o = spearMesh(); this.o.scale.x = d; g.grp.add(this.o); }
  update(dt, g) { this.t += dt; this.vy -= 4 * dt; this.x += this.d * 15 * dt; this.y += this.vy * dt; this.o.position.set(this.x, this.y, .2); this.o.rotation.z = Math.atan2(this.vy, 15) * this.d; if (hit(g.p, this.x - .7, this.x + .7, this.y - .15, this.y + .15)) { g.hurt(this.x - this.d * 3); return this.kill(g); } if (this.t > 1.6 || g.w.wallAt(this.x, this.y - .1, .2)) { g.dust(this.x, this.y, 4); this.kill(g); } }
  kill(g) { this.dead = true; g.grp.remove(this.o); }
}

// ============================================================ тарзанка: верёвка-маятник
export class Rope {
  constructor(g, x, y, L) {
    this.g = g; this.ax = x; this.ay = y; this.L = L; this.th = .5 * (Math.random() < .5 ? -1 : 1); this.w = 0; this.rope = true;
    const geo = new THREE.CylinderGeometry(.05, .05, L, 5, 8).translate(0, -L / 2, 0); this.m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#8a6a3a', roughness: .9 })); this.m.position.set(x, y, 0); this.m.castShadow = true; g.grp.add(this.m);
    const k = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), glowM('#ffd27a', 2)); k.position.y = -L; this.m.add(k); const hl = halo('#ffd27a', 1.6, .5); hl.position.y = -L; this.m.add(hl);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.28, .34, 5, 7).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 1, flatShading: true })); beam.position.set(x, y + .2, -.2); g.grp.add(beam);
  }
  end() { return { x: this.ax + Math.sin(this.th) * this.L, y: this.ay - Math.cos(this.th) * this.L }; }
  update(dt) { if (!this.held) { this.w += (-33 / this.L * Math.sin(this.th)) * dt; this.w *= Math.exp(-dt * .25); this.th += this.w * dt; } this.m.rotation.z = this.th; }
}

// ============================================================ переход между уровнями: полёт сквозь тоннель
export async function tunnel(colA, colB, ms = 1700, out = false) {
  const c = document.querySelector('#tun'), x = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight; c.style.display = 'block'; const W = c.width, H = c.height, cx = W / 2, cy = H / 2, t0 = performance.now();
  const A = new THREE.Color(colA), B = new THREE.Color(colB), rgb = (q, a) => { const k = A.clone().lerp(B, q); return `rgba(${k.r * 255 | 0},${k.g * 255 | 0},${k.b * 255 | 0},${a})`; };
  const st = Array.from({ length: 140 }, () => ({ a: Math.random() * 6.283, z: Math.random(), s: rnd(.4, 1.2) }));
  await new Promise(res => {
    let done = false; const fin = () => { if (!done) { done = true; res(); } }; setTimeout(fin, ms + 300); // вкладка в фоне — rAF стоит, не зависаем
    const f = () => {
      if (done) return; const t = Math.min(1, (performance.now() - t0) / ms), q = out ? 1 - t : t, sp = .2 + q * 2.6; x.globalCompositeOperation = 'source-over';
      x.fillStyle = `rgba(4,3,8,${out ? 1 - Math.max(0, (t - .55) / .45) : Math.min(1, q * 2.4)})`; x.clearRect(0, 0, W, H); x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'lighter'; const R = Math.hypot(W, H) * .6;
      for (let i = 0; i < 14; i++) { const z = ((i / 14 + performance.now() / 1000 * sp * .45) % 1), r = R * z * z; x.strokeStyle = rgb(z, (out ? 1 - t : Math.min(1, t * 2)) * .55 * z); x.lineWidth = 2 + z * 22; x.beginPath(); for (let k = 0; k <= 10; k++) { const a = k / 10 * 6.283 + i * .5; const rr = r * (1 + .08 * Math.sin(a * 3 + i)); k ? x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .8) : x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .8); } x.stroke(); }
      for (const s of st) { s.z += .012 * sp * s.s; if (s.z > 1) s.z -= 1; const r0 = R * s.z ** 2.2, r1 = R * (s.z + .03 * sp) ** 2.2; x.strokeStyle = rgb(s.z, s.z * (out ? 1 - t : 1)); x.lineWidth = 1 + s.z * 3; x.beginPath(); x.moveTo(cx + Math.cos(s.a) * r0, cy + Math.sin(s.a) * r0 * .8); x.lineTo(cx + Math.cos(s.a) * r1, cy + Math.sin(s.a) * r1 * .8); x.stroke(); }
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, R * .35 * (.3 + q)); g.addColorStop(0, rgb(1, q * .9)); g.addColorStop(1, rgb(1, 0)); x.fillStyle = g; x.fillRect(0, 0, W, H);
      if (t < 1) requestAnimationFrame(f); else fin();
    }; f();
  });
  if (out) c.style.display = 'none';
}
