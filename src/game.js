// Главный файл: сборка уровня, цикл, герой, сюжет
import * as THREE from 'three';
import { Engine, Particles, Ambient, U } from './engine.js';
import { THEMES, HERO, ATTACK, VISION, CAM } from './config.js';
import { T } from './texts.js';
export const MAXHP = 6; // огни души героя
import { LEVELS } from './levels.js';
import { World, newPlayer, stepPlayer } from './physics.js';
import { buildNature, buildBackdrop, makeDeco, makeLiquid, rockMat, glowM, RNG, terrain } from './nature.js';
import { loadChars, Char , hasChar } from './chars.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Climbing } from './climb.js';
import { attachSword } from './sword.js';
import { Orb, Petal, Check, Spikes, Drip, Wisp, Wolf, Servant, Giant, Kok, Blob, halo } from './entities.js';
import { Ally, Witch, Spearman, Rope, makeShield, unlock, stat, achHTML, ACH, tunnel } from './extra.js';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), wait = ms => new Promise(r => setTimeout(r, ms));
const ET = { wisp: Wisp, wolf: Wolf, servant: Servant, witch: Witch, spear: Spearman };
const GUARD = { max: 3, regen: 1.1, parry: .2 }; // защита: 3 заряда, парирование — первые 0.2 с
class Game {
  constructor() {
    this.eng = new Engine(document.querySelector('#game')); this.inp = new Input(); this.inp.mount(document.querySelector('#touch')); this.au = new Audio(); this.ui = new UI(this); this.inp.any = () => this.ui.tap(); this.inp.pausePressed = () => this.pause(); this.inp.onTouch = () => this.ui.hud(this.state === 'play');
    this.state = 'boot'; this.save = { un: 1, pet: [], lvl: 1, cp: 0, dbl: false, dash: false, vis: false, orbs: 0 }; try { Object.assign(this.save, JSON.parse(localStorage.getItem('toshtuk3d') || '{}')); } catch (e) {}
    addEventListener('pointerdown', () => this.au.start()); addEventListener('keydown', e => { this.au.start(); if (e.code === 'F1') { e.preventDefault(); this.debug = !this.debug; if (!this.debug) this.ui.dbg(''); } });
    this.ETw = Witch; document.querySelector('#pause').onclick = () => this.pause(); this.acc = 0; this.last = 0; this.hp = MAXHP; this.stop = 0;
  }
  snd(k) { this.au.play(k); }
  persist() { try { localStorage.setItem('toshtuk3d', JSON.stringify(this.save)); } catch (e) {} }
  async boot() {
    const ready = (async () => { await loadChars(p => this.ui.load(p)); this.initHero(); await this.load(2, 0, true); })(); ready.catch(e => { console.error(e); this.ui.dbg('Ошибка загрузки: ' + e.message); });
    requestAnimationFrame(t => this.loop(t)); await this.ui.intro(ready); this.toMenu(true);
  }
  initHero() {
    this.hero = new Char('hero', { rim: '#ffc27a', rimK: .75, glow: 2.4 }); this.hero.show('swordhand', false); this.hero.show('swordback', false); this.sword = attachSword(this.hero, { h: 2.22 }); this.eng.scene.add(this.hero.g); this.hHalo = halo('#ffae2a', 1.9, .42); this.eng.scene.add(this.hHalo); this.aura = halo('#ffcf8a', 5, .10); this.eng.scene.add(this.aura);
    this.fx = new Particles(this.eng.scene, 900, true); this.sm = new Particles(this.eng.scene, 260, false);
    // след меча
    const g = new THREE.RingGeometry(.75, 2.1, 26, 1, -1.25, 2.5); this.slashM = new THREE.ShaderMaterial({ uniforms: { k: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p; uniform float k; void main(){ float r=length(p),a=atan(p.y,p.x); float s=a/2.5+.5; float hd=1.2-k*1.9; float w=smoothstep(hd-.15,hd+.05,s)*smoothstep(hd+.85,hd+.1,s); float e=smoothstep(.8,1.9,r)*smoothstep(2.1,1.98,r); gl_FragColor=vec4(mix(vec3(1.,.6,.15),vec3(1.,.95,.8),e)*2.2,w*e*(1.-k*k));}' });
    this.slash = new THREE.Mesh(g, this.slashM); this.slash.visible = false; this.slash.renderOrder = 6; this.eng.scene.add(this.slash);
    this.shield = makeShield(); this.eng.scene.add(this.shield); this.guard = GUARD.max; this.blockT = 0;
    this.wings = new THREE.Group(); for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(.12, 1.1 + i * .12, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2a0').multiplyScalar(1.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(q * (.5 + i * .14), .35 + i * .12, 0); m.rotation.z = -q * (1.9 - i * .2); this.wings.add(m); } this.eng.scene.add(this.wings); this.wT = 0;
  }
  // ============================================================ сборка уровня
  async load(n, cp = 0, menu = false) {
    this.n = n; const L = LEVELS[n], th = this.th = THEMES[n], eng = this.eng; if (this.grp) { eng.scene.remove(this.grp); this.grp.traverse(o => { o.geometry?.dispose?.(); }); }
    const grp = this.grp = new THREE.Group(); eng.scene.add(grp); eng.lights = []; eng.applyTheme(th); this.ents = []; this.liquids = []; this.trigs = []; this.checks = []; this.hidden = []; this.fan = []; this.bn = []; this.npc = {}; this.moving = []; this.crumb = []; this.ropes = []; this.allies = []; this.trail = []; this.flood = null; this.gate = null; this.boss = null; this.deco = []; this.amb = []; this.fx?.clear(); this.sm?.clear(); this.seq = (this.seq || 0) + 1; eng.zoomT = eng.zoom = 1; eng.offY = 0; this.visT = 0; this.visCd = 0; U.vision.value = 0; this.ui.boss(null); this.focus = null;
    const w = this.w = new World(), pcs = [], path = [], cls = [], hgs = []; let minY = 1e9, x0 = 1e9, x1 = -1e9, maxY = -1e9; const R = RNG(n * 31 + 5); let wt = 0; const seen = (x, y) => { path.push([x, y]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); };
    const add = e => { this.ents.push(e); return e; }; this.add = add; let ci = 0;
    for (const d of L.data) {
      const [t, a, b, c, e, f] = d;
      if (t === 'G') { w.addSolid(a, b, e ?? -14, c); pcs.push({ top: [[a, c], [b, c]], bottom: e ?? -14 }); for (let x = a; x <= b; x += 4) seen(x, c); }
      if (t === 'H') { w.addHill(a, b ?? -14); pcs.push({ top: a, bottom: b ?? -14 }); a.forEach(p => seen(p[0], p[1])); }
      if (t === 'P') { w.addSolid(a - c / 2, a + c / 2, b - .75, b, { nowall: true, oneway: !!e }); pcs.push({ top: [[a - c / 2 - .15, b], [a + c / 2 + .15, b]], taper: true, depth: 1.2 + c * .3, zf: 1.5, zb: -1.7 }); seen(a, b); }
      if (t === 'W') { w.addSolid(a, a + b, c, e); pcs.push({ top: [[a, e], [a + b, e]], bottom: c, wall: true, zf: 2.3, zb: -5, bare: e - c > 60, seed: a }); }
      if (t === 'Hg') { hgs.push([a, b, c]); w.addSolid(a - .5, b + .5, c, c + 1.4, { nowall: true }); seen((a + b) / 2, c - 2.6); }
      if (t === 'Cl') { cls.push([a, b, c, e, f || {}]); const pc = pcs.find(q => q.wall && q.top[0][0] <= a + .01 && q.top[1][0] >= b - .01); if (pc) { pc.climb = true; pc.bare = true; } }
      if (t === 'Mv') { const s = w.addSolid(a - c / 2, a + c / 2, b - .6, b, { nowall: true }); const g = new THREE.Group(); grp.add(g); pcs.push({ top: [[-c / 2, 0], [c / 2, 0]], taper: true, depth: 1.5, zf: 1.3, zb: -1.4, parent: g, bare: true }); const gl = new THREE.Mesh(new THREE.TorusGeometry(.4, .05, 5, 18), glowM(th.rays, 1.8)); gl.rotation.x = 1.57; gl.position.y = .05; g.add(gl); this.moving.push({ s, g, x: a, y: b, w: c, dx: e, dy: f, T: d[6], t: R() * 6 }); seen(a, b); seen(a + e, b + f); }
      if (t === 'Cr') { const s = w.addSolid(a - c / 2, a + c / 2, b - .5, b, { nowall: true }); const g = new THREE.Group(); g.position.set(a, b, 0); grp.add(g); pcs.push({ top: [[-c / 2, 0], [c / 2, 0]], taper: true, depth: 1, zf: 1.1, zb: -1.2, parent: g, bare: true }); const o = { s, g, t: 0, st: 0, x: a, y: b }; s.touch = () => { if (!o.st) { o.st = 1; o.t = .62; this.snd('crumble'); } }; this.crumb.push(o); seen(a, b); }
      if (t === 'Hd') { const s = w.addSolid(a - c / 2, a + c / 2, b - .5, b, { nowall: true, on: false, hid: true }); const m = new THREE.Mesh(terrain([[-c / 2, 0], [c / 2, 0]], { taper: true, depth: 1, zf: 1.1, zb: -1.2, th }), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fe4ff').multiplyScalar(1.1), transparent: true, opacity: .0, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(a, b, 0); grp.add(m); this.hidden.push({ s, m }); seen(a, b); }
      if (t === 'Up') { w.drafts.push({ x0: a, x1: b, y0: c, y1: e }); this.fan.push({ x0: a, x1: b, y0: c, y1: e }); this.draft(a, b, c, e); seen((a + b) / 2, (c + e) / 2); }
      if (t === 'Pool') { const m = makeLiquid(a, b, c, th.liquid); grp.add(m); this.liquids.push({ x0: a, x1: b, y: c }); eng.lights.push({ x: (a + b) / 2, y: c + 2, z: 2, color: th.liquid === 'lava' ? '#ff7a2a' : th.liquid === 'acid' ? '#6aff8a' : '#6ab8ff', i: th.liquid === 'water' ? 6 : 26, d: 16 }); }
      if (t === 'Bn') this.bounce(a, b, c);
      if (t === 'Ck') { const k = new Check(this, a, b, ci++); this.checks.push(k); add(k); }
      if (t === 'O') add(new Orb(this, a, b, false));
      if (t === 'E') add(new ET[a](this, b, c, e, f));
      if (t === 'Pet') { if (menu || !this.save.pet.includes(c)) add(new Petal(this, a, b, c)); seen(a, b); }
      if (t === 'Sp') add(new Spikes(this, a, b, c)); if (t === 'Drip') add(new Drip(this, a, b, c));
      if (t === 'Tr') this.trigs.push({ x: a, y: b, id: c }); if (t === 'Th') this.trigs.push({ x: a, y: b, w: c, h: e, hint: f });
      if (t === 'Npc') this.addNpc(a, b, c); if (t === 'Deco') this.addDeco(a, b, c, w, pcs);
      if (t === 'Fl') this.flood = { y: a, y0: a, on: false, x0: 129, x1: b || 157, top: c || 82 };
      if (t === 'Rp') { this.ropes.push(new Rope(this, a, b, c)); seen(a, b - c); }
    }
    w.minY = minY - 26; this.bounds = [x0 - 12, x1 + 12, minY, maxY, path]; await wait(0);
    buildNature(grp, th, pcs, n, eng.high); this.climb = new Climbing(this); this.climb.build(cls, grp, th, hgs); await wait(0); this.back = buildBackdrop(eng.scene, grp, th, n, this.bounds, n, eng.high);
    this.ambient = new Ambient(grp, th.dust, eng.high ? 520 : 240);
    if (this.flood) { const F = this.flood; F.m = makeLiquid(F.x0, F.x1, 0, 'acid', 40); F.m.position.y = F.y; grp.add(F.m); F.l = { x: 143, y: F.y + 2, z: 3, color: '#6aff8a', i: 40, d: 20 }; eng.lights.push(F.l); }
    // птиц нет: все персонажи — только модели Hunyuan
    if (n === 1 && !menu && !cp) { this.jel = new Char(hasChar('witch') ? 'witch' : 'jelmoguz', { rim: '#ffcf4a', scale: 1.8, glow: 3 }); this.jel.g.position.set(2.5, 87, -3.2); grp.add(this.jel.g); this.fly = new Char('horse', { rim: '#ffe0a0', rimK: 1 }); grp.add(this.fly.g); this.flyT = 0; } else { this.jel = this.fly = null; }
    const p = this.p = newPlayer(...L.start); this.cp = cp; if (cp && this.checks[cp]) { p.x = this.checks[cp].x; p.y = this.checks[cp].y + .05; this.checks.slice(0, cp + 1).forEach(c => c.light(this, true)); this.trigs.forEach(t => { if (t.x < p.x - 3 && n !== 4) t.done = !['giant', 'kok'].includes(t.id); }); }
    p.calm = !!L.calm; this.abil(); this.hp = MAXHP; this.tumar = true; this.safe = { x: p.x, y: p.y }; this.dead = false; this.atkT = 9; this.atkN = 0; this.inv = 0; this.hero.show('swordhand', false); this.hero.show('swordback', false); this.afterKill = 0;
    if (n === 4 && cp) { const bt = this.trigs.find(t => t.id === 'kok'); if (p.x > 130) { bt.done = true; this.startFlood(); } else this.trigs.forEach(t => { if (t.x < p.x - 3) t.done = true; }); }
    if (n === 2 && p.x > 200) { this.trigs.find(t => t.id === 'giant').done = true; if (this.npc.skorohod) this.npc.skorohod.s = 'idle'; }
    this.guard = GUARD.max; this.blockT = 0; p.rope = null;
    if (!menu) { const s = this.save; if ((n === 2 && s.dash && p.x > 190) || n > 2) this.join('skorohod', true); if ((n === 3 && s.vis && p.x > 60) || n > 3) this.join('zorkiy', true); }
    eng.snap(p.x, p.y); this.ui.hp(this.hp, this.tumar); this.ui.petals(this.save.pet); this.ui.orbs(this.save.orbs); eng.r.compile(eng.scene, eng.cam);
  }
  abil() { const p = this.p, s = this.save; p.dbl = s.dbl || this.n > 1; p.dash = s.dash || this.n > 2; this.hasVis = s.vis || this.n > 3; if (this.n === 5) { p.dash = true; } }
  draft(x0, x1, y0, y1) {
    const c = new THREE.Color(this.th.rays), m = new THREE.ShaderMaterial({ uniforms: { t: U.time, c: { value: c } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v; uniform float t; uniform vec3 c; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ float s=n(vec2(v.x*9.+sin(v.y*9.+t*2.)*.5,v.y*${((y1 - y0) * .22).toFixed(1)}-t*2.6)); float e=smoothstep(0.,.3,v.x)*smoothstep(1.,.7,v.x)*smoothstep(1.,.75,v.y)*smoothstep(0.,.12,v.y); gl_FragColor=vec4(c,e*(.06+.42*smoothstep(.5,.9,s)));}` });
    for (const z of [-1.2, 0, .9]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 1, y1 - y0), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); o.renderOrder = 4; this.grp.add(o); }
  }
  bounce(x, y, v) {
    const g = new THREE.Group(), th = this.th, cap = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 8, 0, 6.3, 0, 1.6).scale(1, .55, .95), new THREE.MeshStandardMaterial({ color: th.flower[0], emissive: th.flower[0], emissiveIntensity: .55, flatShading: true })), st = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, .7, 8), new THREE.MeshStandardMaterial({ color: '#e8dccb', flatShading: true })); cap.position.y = .25; st.position.y = .05; cap.castShadow = true; g.add(cap, st);
    for (let i = 0; i < 7; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(.13, 8), glowM('#fff3d0', 1.6)); const a = i * .9; d.position.set(Math.cos(a) * .7, .62 + Math.sin(i * 2) * .1, Math.abs(Math.sin(a)) * .75 + .2); d.lookAt(d.position.clone().multiplyScalar(2)); g.add(d); } g.add(halo(th.flower[0], 4, .28)); g.position.set(x, y, 0); this.grp.add(g); const b = { x, y: y + .45, r: 1.1, v, hit: 0, g, s: 0 }; this.w.bounces.push(b); this.bn.push(b); this.eng.lights.push({ x, y: y + 1, z: 1.5, color: th.flower[0], i: 8, d: 8 });
  }
  addNpc(id, x, y) {
    const o = { skorohod: { rim: '#ffc27a' }, zorkiy: { rim: '#ffd98a' }, bektoro: { rim: '#ff9ac8', rimK: .45, ghost: .1, glow: .55 } }[id]; const c = new Char(id, o); c.g.position.set(x, y, id === 'bektoro' ? 0 : -.4); this.grp.add(c.g); this.npc[id] = { c, x, y, s: id === 'skorohod' ? 'kneel' : id === 'zorkiy' ? 'look' : 'offer', dir: -1 }; if (id === 'bektoro') { c.g.add(halo('#ff9ac8', 4, .09)); this.eng.lights.push({ x: x - 1, y: y + 2, z: 2, color: '#ffc0d8', i: 5, d: 8 }); }
    if (id === 'zorkiy') this.trigs.push({ x: x - 2.5, y, id: 'zorkiy' });
  }
  // спутник-мамыт: идёт следом и сражается своей силой (вчетверо сильнее, чем дал герою)
  join(kind, quiet) {
    if (kind === 'horse') { const f = this.save.friends ??= []; if (!f.includes(kind)) { f.push(kind); this.persist(); } if (f.length >= 3) unlock(this, 'friends'); const h = this.npc.horse; if (h) h.leave = 0; return; } // тулпар дарит силу и улетает — не спутник
    if (this.allies.some(a => a.kind === kind)) return; const n = this.npc[kind], p = this.p; let x = p.x - p.face * 2, y = p.y;
    if (n) { x = n.x; y = n.y; this.grp.remove(n.c.g); delete this.npc[kind]; }
    const a = new Ally(this, kind, x, kind === 'horse' ? y + 4 : y); this.allies.push(a); this.ents.push(a);
    const f = this.save.friends ??= []; if (!f.includes(kind)) { f.push(kind); this.persist(); } if (f.length >= 3) unlock(this, 'friends');
    if (!quiet) this.ui.cap({ horse: 'Чалкуйрук летит рядом. Он сам сражается — его прыжок вчетверо сильнее', skorohod: 'Желтаман теперь бежит рядом. Его рывок вчетверо сильнее вашего', zorkiy: 'Көрөгөч идёт с вами. Его Взор бьёт врагов светом издалека' }[kind], 5200);
  }
  enemyDown(e) { if (e.ar) return; unlock(this, 'first'); const k = e.kind || (e instanceof Wolf ? 'wolf' : e instanceof Servant ? 'spear' : e instanceof Wisp ? 'wisp' : ''); if (k) stat(this, k); }
  addDeco(k, x, z, w, pcs) {
    const y = w.groundAt(x, 200, 400), th = this.th;
    if (k === 'horse') { const c = new Char('horse', { rim: '#ffe0a0', rimK: 1.1, ghost: .25 }); c.g.position.set(x, y, -1.5); this.grp.add(c.g); this.npc.horse = { c, x, y, quad: true, dir: -1 }; c.g.add(halo('#ffe0a0', 7, .25)); this.eng.lights.push({ x, y: y + 2, z: 1, color: '#ffe0a0', i: 14 }); return; }
    if (k === 'deer') { const c = new Char('deer', { rim: '#bfe8ff', rimK: 1.4, ghost: .55, glow: 2.6, noShadow: true }); c.g.position.set(x, y, z); this.grp.add(c.g); this.npc['deer' + x] = { c, x, y, quad: true, dir: -1, graze: true }; this.eng.lights.push({ x, y: y + 2, z: z + 1.5, color: '#a8dcff', i: 9 }); return; }
    if (k === 'statue') { const d = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.25, .6, 8), new THREE.MeshStandardMaterial({ color: th.rock, flatShading: true })); d.position.set(x, y + .25, z); d.receiveShadow = true; this.grp.add(d); if (hasChar('akstone')) { const c = new Char('akstone', { rimK: .25 }); c.mats.forEach(m => m.color.multiplyScalar(.72)); c.g.position.set(x, y + .55, z); c.g.rotation.y = -.3; this.grp.add(c.g); c.glow.color.setScalar(0); this.eng.lights.push({ x, y: y + 3, z: z + 2.5, color: '#cfd6ff', i: 12 }); return; } const sm = new THREE.MeshStandardMaterial({ color: '#9a96a8', roughness: .95, flatShading: true }), fig = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(.26, .62, 2.1, 9, 3), sm); body.position.y = 1.05; const head = new THREE.Mesh(new THREE.IcosahedronGeometry(.3, 1), sm); head.position.y = 2.42; const veil = new THREE.Mesh(new THREE.ConeGeometry(.42, 1.1, 9), sm); veil.position.y = 2.15; fig.add(body, veil, head); fig.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); fig.position.set(x, y + .55, z); fig.rotation.y = .3; this.grp.add(fig); this.eng.lights.push({ x, y: y + 3, z: z + 2.5, color: '#cfd6ff', i: 12 }); return; } // окаменевшая Ак-Ченем — простая каменная фигура в платке (без знака чекпоинта)
    if (k === 'konok' && hasChar('konokstone')) { const c = new Char('konokstone', { rimK: .25 }); c.g.position.set(x, y - .05, z - .4); c.g.rotation.y = -.35; this.grp.add(c.g); c.glow.color.setScalar(0); this.konok = c; return this.konokTree = [x, y, z]; }
    if (k === 'konok') { const c = new Char('konokbai', { stone: 0, rimK: .4 }); c.show('swordhand', false); c.show('swordback', false); c.mats.forEach(m => m.color.set('#8a6a48')); c.g.scale.setScalar(1.5); c.g.position.set(x, y - .4, z - .4); c.g.rotation.y = -.35; this.grp.add(c.g); c.glow.color.setScalar(.0); c.human(.9, { state: 'fall' }); c.human(1, { state: 'fall' }); this.konok = c; return this.konokTree = [x, y, z]; }
    if (k === 'gate') { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, 10, 6), new THREE.MeshStandardMaterial({ color: '#1c2a26', flatShading: true, emissive: '#3aff7a', emissiveIntensity: .15 })); m.position.set(0, 5, -3 + i * 1.5); g.add(m); } g.position.set(x, y, 0); this.grp.add(g); this.gate = { g, s: w.addSolid(x - .3, x + .3, y, y + 10), y }; return; }
    const yy = k === 'yurt' ? Math.min(...[-2.2, -1.1, 0, 1.1, 2.2].map(d => w.groundAt(x + d, y + .5, 1)).filter(v => v > y - 3)) - .12 : y; // юрта стоит на самой низкой точке под собой
    const d = makeDeco(k, x, yy, z, th, RNG(x * 7 | 0)); this.grp.add(d.g); this.eng.lights.push(...d.lights);
  }
  spawnBoss(id) { if (this.boss) return; this.bossDeaths = 0; if (id === 'giant') this.boss = new Giant(this, 176, 24, [158, 186]); else this.boss = new Kok(this, 120, 17, [98, 129]); this.ents.push(this.boss); }
  // ============================================================ меню
  async toMenu(first) {
    const go = async () => { if (!first) { await this.ui.fade(true); await this.load(2, 0, true); } this.state = 'menu'; this.ui.hud(false); this.ui.boss(null); this.au.music('m_menu'); this.p.x = -1.4; this.p.y = this.w.groundAt(-1.4, 20, 30); this.p.face = 1; const ka = document.querySelector('#keyart'); ka.querySelector('img').src = 'assets/keyart.jpg'; ka.hidden = false; this.menuHorse ??= null; const c = new Char('horse', { rim: '#ffe0a0', rimK: .8 }); c.g.position.set(-4.4, this.w.groundAt(-4.4, 20, 9), -1.6); this.grp.add(c.g); this.npc.mh = { c, quad: true, dir: 1, graze: false, x: -4.4 }; this.eng.snap(1.0, 7.4); this.eng.zoom = this.eng.zoomT = .62; this.mainMenu(); await this.ui.fade(false, 700); };
    await go();
  }
  mainMenu() {
    const s = this.save, has = s.lvl > 1 || s.cp > 0, it = []; if (has) it.push([T.cont + ': ' + T.names[s.lvl], () => this.play(s.lvl, s.cp)]);
    it.push([T.start, () => { if (has) this.ui.menu([['Да, начать заново', () => this.fresh()], [T.back, () => this.mainMenu()]], { sub: 'Прогресс будет сброшен' }); else this.fresh(); }], [T.levels, () => this.levelMenu()], [`Достижения · ${Object.keys(s.ach || {}).length}/${ACH.length}`, () => this.achMenu(() => this.mainMenu())], [T.ctl, () => this.controls(() => this.mainMenu())], [T.sound[+this.au.on], b => { b.textContent = T.sound[+this.au.toggle()]; }], [T.quality[+this.eng.high], b => { this.eng.setQuality(!this.eng.high); b.textContent = T.quality[+this.eng.high]; }], [T.full, () => this.fullscreen()]); this.ui.menu(it);
  }
  achMenu(back) { this.ui.menu([[T.back, back]], { sub: `Достижения · ${Object.keys(this.save.ach || {}).length} из ${ACH.length}`, cls: 'dim', html: achHTML(this.save) }); }
  levelMenu() { const cards = [1, 2, 3, 4, 5].map(i => { const b = THEMES[i].bg; return [T.names[i], () => this.play(i, 0), i > this.save.un, `linear-gradient(160deg, ${b[2]}, ${b[1]} 55%, ${b[0]})`, i > this.save.un ? 'Уровень ' + i + ' · закрыт' : 'Уровень ' + i + ' · ' + T.namesRu[i]]; }); this.ui.menu(cards.concat([[T.back, () => this.mainMenu()]]), { sub: T.levels, cards: true }); }
  fresh() { Object.assign(this.save, { pet: [], lvl: 1, cp: 0, dbl: false, dash: false, vis: false, orbs: 0 }); this.persist(); this.play(1, 0); }
  async play(n, cp = 0) {
    const wasMenu = this.state === 'menu'; this.state = 'load'; this.ui.hideMenu(); this.snd('dash'); await tunnel(wasMenu ? '#ffd27a' : (this.th?.rays || '#ffd27a'), THEMES[n].rays, 1300); await this.ui.fade(true, 0); document.querySelector('#tun').style.display = 'none'; document.querySelector('#keyart').hidden = true; this.ui.loading(true, T.names[n], T.tips[(Math.random() * T.tips.length) | 0]); this.au.music(THEMES[n].music); const ld = this.load(n, cp); if (n === 1 && !cp) await Promise.all([ld, this.ui.scene(T.prologue, ['prologue1', 'prologue2'])]); else await ld;
    this.ui.loading(false); this.save.lvl = n; this.save.cp = cp; this.save.un = Math.max(this.save.un, n); this.persist(); this.eng.snap(this.p.x, this.p.y); if (n === 1 && !cp) this.p.slow = 13; this.state = 'play'; this.ui.hud(true); this.inp.k.clear(); this.ui.fade(false, 0); await tunnel(THEMES[n].rays, THEMES[n].bg[2], 1100, true); this.ui.title(n);
  }
  // весь экран: стандарт + webkit (iPad); на iPhone Safari не даёт — показываем, как скрыть панель
  fullscreen() {
    const d = document.documentElement, D = document; if (D.fullscreenElement || D.webkitFullscreenElement) return (D.exitFullscreen || D.webkitExitFullscreen).call(D);
    const rq = d.requestFullscreen || d.webkitRequestFullscreen, help = () => { const h = document.getElementById('fsh'); h.firstChild.innerHTML = T.fsIos + `<button>${T.back}</button>`; h.hidden = false; h.querySelector('button').onclick = () => { h.hidden = true; }; }; // подсказка поверх игры, меню не трогаем
    if (!rq || !(D.fullscreenEnabled || D.webkitFullscreenEnabled)) return help();
    try { const r = rq.call(d, { navigationUI: 'hide' }); if (r?.then) r.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(help); setTimeout(() => { if (!(D.fullscreenElement || D.webkitFullscreenElement)) help(); }, 1500); } catch (e) { help(); } // браузер молча отказал — тоже подсказка
  }
  controls(back) { const t = T.keys.map(([a, b, c]) => `<tr><td>${a}</td><td><kbd>${b}</kbd></td><td><kbd>${c}</kbd></td></tr>`).join(''); this.ui.menu([[T.back, back]], { sub: T.ctl, cls: 'dim', html: `<table class="keys">${t}</table>` }); }
  pause() {
    if (this.state === 'play') { this.state = 'pause'; this.au.duck(.35); this.ui.menu([[T.resume, () => this.pause()], [T.restart, () => { this.au.duck(1); this.play(this.n, 0); }], [T.ctl, () => this.controls(() => { this.state = 'play'; this.pause(); })], ['Достижения', () => this.achMenu(() => { this.state = 'play'; this.pause(); })], [T.sound[+this.au.on], b => { b.textContent = T.sound[+this.au.toggle()]; }], [T.quality[+this.eng.high], b => { this.eng.setQuality(!this.eng.high); b.textContent = T.quality[+this.eng.high]; }], [T.menu, () => { this.au.duck(1); this.ui.hideMenu(); this.toMenu(); }]], { sub: T.pause, cls: 'dim' }); }
    else if (this.state === 'pause') { this.state = 'play'; this.au.duck(1); this.ui.hideMenu(); }
  }
  // ============================================================ герой
  heal(n) { this.hp = Math.min(MAXHP, this.hp + n); this.ui.hp(this.hp, this.tumar); this.snd('heal'); }
  orb() { this.save.orbs++; if (this.save.orbs >= 400) unlock(this, 'orbs400'); this.snd('orb'); this.ui.orbs(this.save.orbs); if (this.save.orbs % 12 === 0 && this.hp < MAXHP) this.heal(1); }
  setCheck(i) { if (i >= this.cp) { this.cp = i; this.save.cp = i; this.save.lvl = this.n; this.persist(); } this.tumar = true; if (this.hp < MAXHP) this.heal(1); else this.ui.hp(this.hp, true); }
  hurt(fx, n = 1, pit) {
    const p = this.p; if (this.dead || this.state !== 'play' || (!pit && (this.inv > 0 || p.dashT > 0 || p.frozen || p.climb || p.slideDown))) return;
    if (!pit && this.blocking && (Math.sign(fx - p.x) === p.face || Math.abs(fx - p.x) < .4)) { // удар принят на щит
      if (this.binv > 0) return; this.binv = .45; const parry = this.blockT < GUARD.parry; this.shF = 1; this.eng.shake = Math.max(this.eng.shake, parry ? .45 : .25); this.snd('hit'); this.stop = parry ? .12 : .05;
      this.fx.burst(p.x + p.face * .9, p.y + 1.1, .5, parry ? 40 : 16, { color: parry ? '#fff4c8' : '#ffc060', speed: parry ? 9 : 5, size: .3 });
      if (parry) { stat(this, 'parry'); for (const e of this.ents) if (e.enemy && !e.gone && Math.abs(e.x - p.x) < 4.2 && Math.abs(e.y - p.y) < 3) { if (e.ar) { if (!['leap', 'charge', 'rush', 'sleep', 'intro'].includes(e.s)) e.st('rest', 1.4); } else { e.stun = 1.1; e.kx = p.face * 9; } } this.ui.cap('Парирование!', 900); return; }
      this.guard -= 1; p.vx = -p.face * 4; if (this.guard < 1) { this.blocking = false; p.stun = .45; this.ui.hint('Щит сломан — отдышитесь, он восстановится'); } return;
    }
    this.dropRope(); this.hp -= n; this.ui.hp(Math.max(0, this.hp), this.tumar); this.inv = HERO.invuln; this.hero.flash(); this.eng.shake = .6; this.snd('hurt'); this.fx.burst(p.x, p.y + 1, .4, 24, { color: '#ffb030', speed: 6, size: .3 }); document.querySelector('#hurt').animate([{ opacity: .8 }, { opacity: 0 }], 500);
    if (!pit) { p.stun = HERO.stun; p.vx = Math.sign(p.x - fx || 1) * HERO.hurtX; p.vy = HERO.hurtY; p.ground = false; p.ride = null; this.stop = .06; } if (this.hp <= 0 && !pit && this.tumar) { this.tumar = false; this.hp = 3; this.ui.hp(this.hp, false); this.inv = 2.2; this.eng.shake = 1; this.snd('heal'); this.fx.burst(p.x, p.y + 1, .4, 70, { color: '#ffe08a', speed: 9, size: .4, life: 1.2 }); this.ui.hint(T.tumar); } else if (this.hp <= 0) this.die(); else if (this.hp === 1 && !this.warn) { this.warn = true; this.ui.hint('Душа слабеет. Ищите золотые огоньки'); }
  }
  async die() { if (this.dead) return; this.dead = true; const sq = this.seq; this.p.frozen = true; this.snd('die'); for (let i = 0; i < 40; i++) this.fx.emit(this.p.x + rnd(-.5, .5), this.p.y + rnd(0, 1.8), 0, { color: '#ffc04a', vy: rnd(1, 4), life: rnd(.6, 1.5), size: .25, wob: 1 }); await wait(900); await this.ui.fade(true, 400); if (sq !== this.seq) return; this.respawn(); await this.ui.fade(false, 500); }
  respawn() {
    this.dropRope(); this.deaths = (this.deaths || 0) + 1; if (this.boss?.active) this.bossDeaths = (this.bossDeaths || 0) + 1; if (this.flood?.on) this.floodDeaths = (this.floodDeaths || 0) + 1; this.rockT = 2.5;
    const p = this.p, c = this.checks[this.cp], keep = { dbl: p.dbl, dash: p.dash, calm: p.calm }; Object.assign(p, newPlayer(c ? c.x : LEVELS[this.n].start[0], c ? c.y + .05 : LEVELS[this.n].start[1]), keep); this.hp = MAXHP; this.tumar = true; this.ui.hp(MAXHP, true); this.dead = false; this.inv = 1.2; this.safe = { x: p.x, y: p.y };
    this.ents.forEach(e => { if (e.enemy) e.reset(); if (e.kill && !e.enemy) e.kill(this); if (e.summoned) { e.gone = true; e.c.g.visible = false; } }); if (this.boss && !this.boss.gone) { this.ui.boss(null); this.au.music(this.th.music); const t = this.trigs.find(t => ['giant', 'kok'].includes(t.id)); if (t) t.done = false; this.arenaOff(); this.focus = null; this.eng.zoomT = 1; }
    if (this.flood?.on) this.flood.y = p.y - 11; this.climb?.faces.forEach(f => f.holds.forEach(o => { o.shake = 0; if (o.gone) { o.gone = false; o.k.visible = true; if (o.m) o.m.visible = true; } })); this.crumb.forEach(o => { o.st = 0; o.s.on = true; o.g.visible = true; o.g.position.set(o.x, o.y, 0); }); this.trail.length = 0; this.allies.forEach(a => { a.x = p.x - p.face * 1.5; a.y = p.y + (a.kind === 'horse' ? 4 : 0); a.act = null; }); this.guard = GUARD.max; this.blocking = false; this.eng.snap(p.x, p.y); this.inp.k.clear();
  }
  async pit() { if (this.pitting || this.dead) return; this.pitting = true; const sq = this.seq; this.hurt(0, 1, true); if (!this.dead) { this.p.frozen = true; await this.ui.fade(true, 220); if (sq === this.seq) { Object.assign(this.p, { x: this.safe.x, y: this.safe.y + .05, vx: 0, vy: 0, ground: false, ride: null, frozen: false, dashT: 0 }); this.inv = 1.2; this.eng.snap(this.p.x, this.p.y); } await this.ui.fade(false, 260); } this.pitting = false; }
  // тарзанка: схватиться в прыжке, раскачаться стрелками, прыжок — отпустить с разгона
  ropeGrab(p) {
    if (p.ground || this.ropeCd > 0 || !this.ropes.length) return false; const hx = p.x, hy = p.y + 1.5;
    for (const r of this.ropes) { const dx = Math.sin(r.th), dy = -Math.cos(r.th), s = cl((hx - r.ax) * dx + (hy - r.ay) * dy, 1.6, r.L), qx = r.ax + dx * s, qy = r.ay + dy * s; if (Math.hypot(hx - qx, hy - qy) < .95) { p.rope = { r, s }; r.held = true; r.w = (p.vx * Math.cos(r.th) + p.vy * Math.sin(r.th)) / s; p.vx = p.vy = 0; p.dashT = 0; this.snd('step'); this.fx.burst(qx, qy, .3, 10, { color: '#ffd27a', speed: 3 }); return true; } }
    return false;
  }
  ropeStep(p, ctl, h, jpc) {
    const R = p.rope, r = R.r; r.w += (-(33 / R.s) * Math.sin(r.th) + (ctl.x || 0) * 10 / R.s * Math.cos(r.th)) * h; r.w *= Math.exp(-h * .12); r.th += r.w * h; if (Math.abs(r.th) > 1.35) { r.th = Math.sign(r.th) * 1.35; r.w *= -.25; }
    R.s = cl(R.s - (ctl.y || 0) * 2.5 * h, 1.6, r.L); p.x = r.ax + Math.sin(r.th) * R.s; p.y = r.ay - Math.cos(r.th) * R.s - 1.55; p.vx = p.vy = 0; p.ground = false; if (Math.abs(ctl.x) > .2) p.face = Math.sign(ctl.x); p.ev.length = 0; p.prevJump = !!ctl.jump;
    if (jpc) { const vt = r.w * R.s; p.vx = vt * Math.cos(r.th) * 1.1 + (ctl.x || 0) * 2.5; p.vy = Math.max(6.5, vt * Math.sin(r.th) + 8); r.held = false; p.rope = null; this.ropeCd = .35; p.jumps = p.dbl ? 1 : 0; p.airDash = true; p.cut = false; p.face = Math.sign(p.vx) || p.face; this.snd('jump'); this.wT = .4; }
  }
  dropRope() { const p = this.p; if (p?.rope) { p.rope.r.held = false; p.rope = null; this.ropeCd = .5; } }
  attack() {
    this.atkT = 0; this.atkN++; this.hitSet = new Set(); this.snd('slash'); const p = this.p; if (!p.ground) p.vy = Math.max(p.vy, 1.2);
  }
  strike() {
    const p = this.p, x0 = p.face > 0 ? p.x - .2 : p.x - ATTACK.reach, x1 = p.face > 0 ? p.x + ATTACK.reach : p.x + .2, y0 = p.y - .25, y1 = p.y + ATTACK.high;
    for (const e of this.ents) if (e.enemy && !e.gone && !this.hitSet.has(e)) { const b = e.box(); if (x1 > b[0] && x0 < b[1] && y1 > b[2] && y0 < b[3] && e.damage(ATTACK.dmg, p.x)) { this.hitSet.add(e); this.stop = ATTACK.stop; this.eng.shake = Math.max(this.eng.shake, .32); this.snd('hit'); p.vx = -p.face * 2.2; if (!p.ground) p.vy = Math.max(p.vy, 4.5); } }
  }
  dust(x, y, n) { for (let i = 0; i < n; i++) this.sm.emit(x + rnd(-.6, .6), y + .1, rnd(-.6, .8), { color: this.th.rock, vx: rnd(-2, 2), vy: rnd(.3, 2), life: rnd(.4, .9), size: .5, grow: 1.2, a: .45, drag: 2 }); }
  smoke(x, y, n) { for (let i = 0; i < n; i++) this.sm.emit(x + rnd(-.6, .6), y + rnd(-.6, .6), rnd(-.4, .4), { color: '#171320', vx: rnd(-2, 2), vy: rnd(0, 3), life: rnd(.5, 1.1), size: .9, grow: 1, a: .7, drag: 2 }); }
  // ============================================================ кадр
  loop(t) {
    requestAnimationFrame(t => this.loop(t)); let dt = Math.min(.05, (t - this.last) / 1000 || .016); this.last = t; if (!this.hero || !this.p) return; this.frame(dt); this.eng.render();
    if (this.debug) this.ui.dbg(`FPS ${this.eng.fps | 0}  вызовы ${this.eng.r.info.render.calls}  тр ${(this.eng.r.info.render.triangles / 1000) | 0}k  x ${this.p.x.toFixed(1)} y ${this.p.y.toFixed(1)}  scale ${this.eng.scaleQ.toFixed(2)}`);
  }
  frame(dt) {
    this.inp.poll(); const run = this.state === 'play' || this.state === 'cut'; let gd = dt; if (this.state === 'pause') gd = 0; if (this.stop > 0) { this.stop -= dt; gd = dt * .04; }
    const p = this.p;
    if (run && gd > 0) { this.acc += gd; const h = 1 / 120; while (this.acc >= h) { this.acc -= h; this.step(h); } } if (this.state === 'menu') this.worldStep(dt);
    if (this.state !== 'pause') this.view(gd || 0, dt);
    this.eng.follow(this.state === 'menu' ? { x: 1.7, y: 7.2, face: 0, vx: Math.sin(U.time.value * .2) * 2, vy: 0 } : p, dt, this.focus); this.eng.update(dt, p); U.hero.value.set(p.x, p.y, 0); this.ambient?.update(this.eng.target, innerHeight * this.eng.r.getPixelRatio()); this.back.sky.material.uniforms.off.value.set(this.eng.target.x, this.eng.target.y); this.back.sky.material.uniforms.asp.value = this.eng.cam.aspect; const ph = innerHeight * this.eng.r.getPixelRatio(); this.fx.update(gd, ph); this.sm.update(gd, ph);
  }
  worldStep(h) {
    for (const r of this.ropes) r.update(h);
    for (const m of this.moving) { m.t += h; const k = .5 - .5 * Math.cos(m.t / m.T * 6.2832), nx = m.x + m.dx * k, ny = m.y + m.dy * k, s = m.s; s.dx = nx - m.w / 2 - s.x0; s.dy = ny - s.y1; s.x0 += s.dx; s.x1 += s.dx; s.y0 += s.dy; s.y1 += s.dy; m.g.position.set(nx, ny, 0); }
    for (const o of this.crumb) { if (o.st === 1) { o.t -= h; o.g.position.x = o.x + Math.sin(o.t * 90) * .05; if (o.t < 0) { o.st = 2; o.t = 3.2; o.s.on = false; o.v = 0; this.dust(o.x, o.y, 8); this.snd('rock'); } } else if (o.st === 2) { o.t -= h; o.v += 25 * h; o.g.position.y -= o.v * h; if (o.t < 2) o.g.visible = false; if (o.t < 0) { o.st = 0; o.s.on = true; o.g.visible = true; o.g.position.set(o.x, o.y, 0); this.fx.burst(o.x, o.y, 0, 12, { color: this.th.rays, speed: 2 }); } } }
  }
  step(h) {
    const p = this.p, i = this.inp; this.worldStep(h);
    // защита: держать ПКМ / кнопку щита. Медленный шаг, без удара и рывка
    const wantB = i.block && this.state === 'play' && !this.dead && !p.climb && !p.rope && !p.slideDown && p.dashT <= 0 && !p.calm && !p.frozen;
    if (wantB && !this.blocking && this.guard >= 1 && this.atkT > .15) { this.blocking = true; this.blockT = 0; this.snd('ui'); } if (!wantB) this.blocking = false;
    if (this.blocking) this.blockT += h; else this.guard = Math.min(GUARD.max, this.guard + h / GUARD.regen); this.binv = (this.binv || 0) - h; this.ropeCd = (this.ropeCd || 0) - h;
    let ctl = this.state === 'play' && !this.dead ? i : { x: 0, jump: false, dash: false }; if (this.blocking) ctl = { x: i.x * .3, y: 0, jump: i.jump, dash: false };
    if ((this.trT = (this.trT || 0) + h) > 1 / 30) { this.trT = 0; this.trail.push([p.x, p.y, p.ground || p.climb ? 1 : 0]); if (this.trail.length > 90) this.trail.shift(); } const wasF = p.frozen; if (this.state === 'cut' && this.walkTo !== undefined) { const d = this.walkTo - p.x; ctl.x = Math.abs(d) > .25 ? Math.sign(d) : 0; }
    const jpc = !!ctl.jump && !this.cjp, dpc = !!ctl.dash && !this.cdp; this.cjp = !!ctl.jump; this.cdp = !!ctl.dash; this.inp.climbing = !!p.climb; this.climb.cool = Math.max(0, (this.climb.cool || 0) - h);
    if (p.climb) { this.climb.step(p, ctl, h, jpc, dpc); p.ev.length = 0; p.prevJump = !!ctl.jump; p.prevDash = !!ctl.dash; }
    else if (p.slideDown) { this.climb.slide(p, h); p.ev.length = 0; p.prevJump = !!ctl.jump; }
    else if (p.rope) { this.ropeStep(p, ctl, h, jpc); }
    else if (this.state === 'play' && !this.dead && this.climb.tryGrab(p, ctl, jpc && !p.ground)) { p.ev.length = 0; p.prevJump = !!ctl.jump; }
    else if (this.state === 'play' && !this.dead && this.ropeGrab(p)) { p.ev.length = 0; p.prevJump = !!ctl.jump; }
    else stepPlayer(p, ctl, this.w, h);
    for (const e of p.ev) {
      if (e === 'jump') { this.snd('jump'); this.dust(p.x, p.y, 4); } if (e === 'walljump') { this.snd('jump'); this.dust(p.x - p.face * .4, p.y + .8, 5); }
      if (e === 'double') { this.snd('double'); this.wT = .55; this.dblT = .4; this.fx.burst(p.x, p.y + .3, 0, 18, { color: '#ffe2a0', speed: 4, size: .25, flat: .4 }); }
      if (e === 'land') { if (p.landV > 5) { this.snd('land'); this.dust(p.x, p.y, Math.min(12, p.landV * .8)); } if (p.landV > 14) this.eng.shake = Math.max(this.eng.shake, .3); if (p.slow) { p.slow = 0; } }
      if (e === 'dash') { this.snd('dash'); this.fx.burst(p.x, p.y + .9, 0, 16, { color: '#ffd08a', speed: 5, size: .25 }); } if (e === 'bounce') { this.snd('bounce'); this.fx.burst(p.x, p.y, 0, 18, { color: this.th.flower[0], speed: 5 }); }
    }
    this.atkT += h; this.inv -= h; this.visCd -= h;
    if (this.state !== 'play' || this.dead) { this.entStep(h); return; }
    if (i.attack && !this.pa && this.atkT > ATTACK.cd && p.dashT <= 0 && !p.calm && !p.frozen && !this.blocking && !p.rope) this.attack(); this.pa = i.attack; if (this.atkT > .05 && this.atkT < ATTACK.active + .05) this.strike();
    if (i.vision && !this.pv && this.hasVis && this.visCd <= 0) { this.visT = VISION.time; this.visCd = VISION.cd; this.snd('vision'); this.fx.burst(p.x, p.y + 1.6, 0, 40, { color: '#8fe6ff', speed: 10, size: .3, life: .9 }); } this.pv = i.vision;
    if (this.visT > 0) { this.visT -= h; if (this.visT <= 0) this.snd('visionoff'); } const on = this.visT > 0; for (const d of this.hidden) d.s.on = on;
    // безопасное место
    if (p.ground && !p.ride?.hid && !p.ride?.touch && !this.moving.some(m => m.s === p.ride) && (this.sT = (this.sT || 0) + h) > .25) { const g1 = this.w.groundAt(p.x - .9, p.y, .6), g2 = this.w.groundAt(p.x + .9, p.y, .6); if (Math.abs(g1 - p.y) < .9 && Math.abs(g2 - p.y) < .9 && !this.ents.some(e => e instanceof Spikes && p.x > e.x0 - 1 && p.x < e.x1 + 1 && Math.abs(p.y - e.y) < 1)) this.safe = { x: p.x, y: p.y }; this.sT = 0; }
    if (p.y < this.w.minY) this.pit(); for (const l of this.liquids) if (p.x > l.x0 - .5 && p.x < l.x1 + .5 && p.y < l.y - .4 && p.y > l.y - 6) { this.snd('splash'); this.fx.burst(p.x, l.y, 0, 30, { color: this.th.liquid === 'lava' ? '#ff8a2a' : '#8affb0', speed: 7, vy: 4, g: 14 }); this.pit(); break; }
    if (this.flood?.on) { const F = this.flood; F.y += (p.y - F.y > 17 ? 4.6 : p.y - F.y > 11 ? 2.8 : 1.9) * h; F.y = Math.min(F.y, F.top); if (p.x > F.x0 && p.x < F.x1 && p.y + .3 < F.y && !this.dead) { this.hp = 0; this.ui.hp(0); this.die(); }
      // логово рушится: камни падают туда, куда бежит герой (красная метка — успейте увернуться)
      if ((this.rockT = (this.rockT ?? 2) - h) < 0 && !p.climb && !p.rope && p.y > 22) { this.rockT = rnd(1.1, 1.9); const tx = p.x + p.vx * .9 + rnd(-1.2, 1.2), gy = this.w.groundAt(tx, p.y + 2, 4); if (gy > p.y - 6) { this.add(new Blob(this, tx + rnd(-.3, .3), p.y + 15, tx, gy, { T: 1.25, r: .7, c: '#8dff4a', rock: true })); this.snd('crumble'); } } }
    this.entStep(h);
    for (const t of this.trigs) if (!t.done) { if (t.hint) { if (p.x > t.x && p.x < t.x + t.w && p.y > t.y - 1 && p.y < t.y + t.h) { t.done = true; this.ui.hint(T.hint[t.hint][this.inp.touch ? 0 : 1]); } } else if (Math.abs(p.x - t.x) < 1.2 && p.y > t.y - 1.5 && p.y < t.y + 6) { t.done = true; this.story(t.id, t); } }
  }
  entStep(h) { for (const e of this.ents) if (!e.dead) e.update(h, this); if (this.ents.some(e => e.dead)) this.ents = this.ents.filter(e => !e.dead); }
  view(gd, dt) {
    const p = this.p, H = this.hero, t = U.time.value; this.dblT = Math.max(0, (this.dblT || 0) - gd);
    let st = 'idle'; if (this.state !== 'menu') { if (this.dead) st = 'dead'; else if (p.stun > 0) st = 'hurt'; else if (p.dashT > 0) st = 'dash'; else if (p.slow && !p.ground) st = 'dive'; else if (!p.ground && p.wall && p.vy < 0.5 && (this.inp.x || 0) * p.wall > .2) st = 'wall'; else if (this.dblT > 0 && !p.ground) st = 'double'; else if (!p.ground && p.coy < .02) st = p.vy > 1 ? 'jump' : 'fall'; else if (Math.abs(p.vx) > .6) st = 'run'; }
    const at = this.atkT / .26, armed = this.atkT < 1.3 && this.state !== 'menu'; if (this.sword) this.sword.visible = !(p.climb || p.slideDown || p.rope) || this.state === 'menu';
    const onCl = p.climb || p.slideDown || p.rope, hg = !!p.climb?.hang || !!p.rope; if (onCl && this.state !== 'menu') st = hg ? 'hang' : 'climb'; const tz = p.climb ? p.climb.z : p.slideDown ? p.slideDown.z : 0; this.hz = (this.hz || 0) + (tz - (this.hz || 0)) * Math.min(1, dt * (tz ? 8 : 5));
    H.human(gd, { state: st, speed: Math.abs(p.vx), vy: p.vy, k: 1 - this.dblT / .4, atk: at < 1 && !onCl && !this.blocking ? at : undefined, atkN: this.atkN, block: this.blocking && this.state === 'play', cm: p.climb ? p.climb.mode : 'slide', ck: p.climb ? Math.min(1, p.climb.t / p.climb.T) : 0, cs: p.climb?.dir || 1, alt: p.climb?.alt }); H.g.position.set(p.x, p.y, this.hz);
    if (onCl && !hg) { const tg = H.yaw >= 0 ? Math.PI : -Math.PI; H.yaw += (tg - H.yaw) * Math.min(1, (gd || .001) * 10); H.g.rotation.y = H.yaw; } else H.turn(st === 'wall' ? p.wall : p.face, gd || .001, this.state === 'menu' ? .95 : .42, 16); this.climb?.view(dt); H.g.visible = !(this.inv > 0 && this.inv < 1.1 && !this.dead && Math.sin(t * 42) > .35 && this.state === 'play');
    H.g.rotation.x = 0; if (st === 'run' && Math.sin(H.ph) * (this.ls || 0) < 0) { this.snd('step'); this.sm.emit(p.x - p.face * .2, p.y + .06, .2, { color: this.th.top, vx: -p.face, vy: .6, life: .4, size: .28, grow: 1, a: .3 }); } if (st === 'run') this.ls = Math.sin(H.ph);
    const k = this.hp / 5; H.glow.color.setScalar((.35 + 2.0 * k + Math.sin(t * 3) * .15) * (onCl ? .3 : 1)); const bx = p.x - Math.sin(H.yaw) * .36, by = p.y + (st === 'kneel' ? 1 : 1.5); this.hHalo.position.set(bx, by, this.hz + (onCl ? .3 : -.05)); this.hHalo.material.opacity = (.12 + .4 * k) * (onCl ? .35 : 1); this.aura.position.set(p.x, p.y + 1.1, -.6); this.eng.heroLight.position.set(bx - (onCl ? 0 : p.face * .5), by + .5, this.hz + (onCl ? 1.1 : -.9)); this.eng.heroLight.intensity = (1 + 4 * k + Math.sin(t * 7) * .25) * (onCl ? .25 : 1);
    if (gd && (Math.abs(p.vx) > 3 || Math.abs(p.vy) > 4) && Math.random() < .75) this.fx.emit(bx + rnd(-.1, .1), by + rnd(-.3, .2), -.1, { color: '#ffb02a', vx: -p.vx * .12, vy: rnd(0, .8), life: .7, size: .26 * (.4 + k), a: .8 });
    if (p.dashT > 0) for (let i = 0; i < 3; i++) this.fx.emit(p.x, p.y + rnd(.2, 1.7), rnd(-.3, .3), { color: '#ffd08a', vx: -p.dashDir * 3, life: .4, size: .4 });
    if (p.draft && Math.random() < .5) this.fx.emit(p.x + rnd(-1, 1), p.y - .5, rnd(-.5, .5), { color: this.th.rays, vy: 7, life: .6, size: .16 });
    // щит из света
    this.shF = Math.max(0, (this.shF || 0) - dt * 4); this.shK = (this.shK || 0) + ((this.blocking ? 1 : 0) - (this.shK || 0)) * Math.min(1, dt * 14); const shv = this.shK > .02 || this.shF > .02; this.shield.visible = shv && this.state === 'play';
    if (shv) { this.shield.position.set(p.x + p.face * .5, p.y + 1.05, .55); this.shield.scale.set(p.face * .95, 1.15, 1); this.shield.material.uniforms.k.value = this.shK * (.35 + .65 * this.guard / GUARD.max); this.shield.material.uniforms.f.value = this.shF; }
    // меч
    const sk = this.atkT / .2; this.slash.visible = sk < 1 && this.state === 'play'; if (this.slash.visible) { this.slashM.uniforms.k.value = cl(sk, 0, 1); this.slash.position.set(p.x + p.face * .25, p.y + 1.05, .45); const f = this.atkN % 3 === 1 ? -1 : 1; this.slash.scale.set(p.face, f * (this.atkN % 3 === 2 ? .45 : 1), 1); this.slash.rotation.x = this.atkN % 3 === 2 ? -.5 : -.12; }
    this.wT = Math.max(0, this.wT - gd); const wk = Math.sin(Math.min(1, this.wT / .55) * 3.14); this.wings.visible = wk > .01; this.wings.position.set(p.x - p.face * .25, p.y + 1.1, -.35); this.wings.rotation.y = p.face * .5; this.wings.children.forEach((m, i) => { m.material.opacity = wk * .75; m.scale.setScalar(.5 + wk * .7); });
    // Взор
    const v = this.visT > 0 ? 1 : 0; U.vision.value += (v - U.vision.value) * Math.min(1, dt * 5); const bl = this.visT > 0 && this.visT < VISION.warn ? (Math.sin(t * 26) > 0 ? .3 : 1) : 1; for (const d of this.hidden) { d.m.material.opacity = U.vision.value * .62 * bl + .035 * (.5 + .5 * Math.sin(t * 2 + d.m.position.x)); if (Math.random() < .03) this.fx.emit(d.m.position.x + rnd(-1.2, 1.2), d.m.position.y + .1, 0, { color: '#8fe6ff', vy: .7, life: 1, size: .12 }); }
    for (const b of this.bn) { if (b.hit) { b.hit = 0; b.s = 1; } b.s *= Math.exp(-dt * 5); const q = Math.sin(b.s * 14) * b.s * .35; b.g.scale.set(1 + q * .6, 1 - q, 1 + q * .6); }
    for (const f of this.fan) if (Math.random() < .4) this.fx.emit(rnd(f.x0, f.x1), rnd(f.y0, f.y1 - 2), rnd(-1, 1), { color: this.th.rays, vy: rnd(4, 8), life: .9, size: .12, wob: .8 });
    for (const id in this.npc) { const n = this.npc[id]; if (n.leave !== undefined) { const L = n.leave += dt, c = n.c, P = c.g.position; c.g.rotation.order = 'ZYX'; // разбег галопом с раскрывающимися крыльями → толчок → полёт с сильными взмахами
        if (L < 1.05) { n.vx = Math.min(9, (n.vx || 0) + dt * 8.5); c.quad(dt, { state: L < .25 ? 'crouch' : 'gallop', speed: n.vx, flap: .15 + L * .7 }); c.turn(1, dt, .25, 7); P.x += dt * n.vx; if (Math.random() < .5) this.dust(P.x - .8, P.y, 1); }
        else { const u = L - 1.05; if (!n.up) { n.up = 1; this.dust(P.x, P.y, 8); this.snd('jump'); } c.quad(dt, { state: 'fly', flap: 1.6, fw: u < 1 ? 12 : 9 }); c.turn(1, dt, .3, 3); n.vx += dt * 3; P.x += dt * n.vx; P.y += dt * (u < .6 ? 8.5 : 4.5 + u * 1.5); c.g.rotation.z += ((u < 1.2 ? .38 : .15) - c.g.rotation.z) * (1 - Math.exp(-dt * 6)); }
        if (L > 6) { this.grp.remove(c.g); delete this.npc[id]; } continue; } if (n.quad) { n.c.quad(dt, { state: 'idle', graze: n.graze && Math.sin(t * .25) > -.2 }); n.c.turn(n.dir, dt, n.graze ? .2 : .55, 3); } else { if (n.s !== 'kneel' && this.state !== 'menu') n.dir = p.x > n.x ? 1 : -1; n.c.human(dt, { state: n.s }); n.c.turn(n.dir, dt, .6, 5); } }
    for (const a of this.amb) { a.t += dt * .22; const T = this.eng.target; a.h.hawk(dt); const x = T.x * .75 + Math.cos(a.t) * a.r * 1.4, y = T.y * .9 + 7 + Math.sin(a.t * 2) * 2; a.h.g.position.set(x, y, a.z + Math.sin(a.t) * 4); a.h.g.rotation.set(0, Math.atan2(-Math.sin(a.t), Math.cos(a.t) * .4), 0); }
    if (this.statue && this.n === 3) this.statue.end(0);
    if (this.jel) { this.jel.human(dt, { state: 'talk' }); const j = this.jel.g; if (this.p.y < 84 && j.position.y < 120) { j.position.y += dt * 6; } j.rotation.y = -.5; if (this.fly) { this.flyT += dt; this.fly.quad(dt, { state: 'fly', flap: 1 }); const q = cl((this.flyT - 3.6) / 3, 0, 1); this.fly.g.position.set(p.x - 3.4 - q * 3, p.y + 2.2 + Math.sin(this.flyT * 2) * .5 + q * q * 26, -2.6); this.fly.g.rotation.y = .75; this.fly.g.rotation.x = .25 - q * .6; if (Math.random() < .5) this.fx.emit(this.fly.g.position.x + rnd(-1, 1), this.fly.g.position.y + 1.5, -2, { color: '#ffe2a0', vy: 2, life: 1, size: .2 }); if (q >= 1) { this.grp.remove(this.fly.g); this.fly = null; } } }
    if (this.flood?.m) { const F = this.flood; F.m.position.y = F.y; F.l.y = F.y + 2; F.l.x = cl(p.x, F.x0, F.x1); if (F.on && Math.random() < .7) this.fx.emit(cl(p.x + rnd(-10, 10), F.x0, F.x1), F.y, rnd(-1, 2), { color: '#8dff6a', vy: rnd(1, 4), life: 1, size: .25, wob: 1 }); }
    if (this.n === 5 && this.npc.bektoro && Math.random() < .3) { const b = this.npc.bektoro; this.fx.emit(b.x + rnd(-1, 1), b.y + rnd(0, 2.4), rnd(-.5, .5), { color: '#ffb0d0', vy: .5, life: 1.6, size: .16, wob: .6 }); }
    // кнопки
    this.ui.abil('d', p.dash && this.state !== 'menu', cl(p.dashCd / HERO.dashCd, 0, 1)); this.ui.abil('v', !!this.hasVis && !p.calm, cl(this.visCd / VISION.cd, 0, 1)); this.ui.abil('a', !p.calm, 0); this.ui.abil('b', !p.calm && this.state !== 'menu', 1 - this.guard / GUARD.max);
  }
  // ============================================================ сюжет
  arena(x0, x1, y) { this.arenaOff(); this.arS = [this.w.addSolid(x0 - 1, x0, y - 2, y + 30, { nowall: true }), this.w.addSolid(x1, x1 + 1, y - 2, y + 30, { nowall: true })]; this.arF = [x0, x1].map(x => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 14), new THREE.ShaderMaterial({ uniforms: { t: U.time, c: { value: new THREE.Color(this.th.rays) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v; uniform float t; uniform vec3 c; void main(){ float e=1.-abs(v.x-.5)*2.; gl_FragColor=vec4(c*1.5,e*e*(1.-v.y)*(.35+.2*sin(v.y*30.-t*5.)));}' })); m.position.set(x, y + 7, 0); this.grp.add(m); return m; }); this.snd('gate'); }
  arenaOff() { if (this.arS) { this.w.solids = this.w.solids.filter(s => !this.arS.includes(s)); this.arF.forEach(m => this.grp.remove(m)); this.arS = null; } }
  async cut(fn, foc, z = .72) { const p = this.p, sq = this.seq; this.state = 'cut'; this.ui.hud(false); this.focus = foc || null; this.eng.zoomT = z; p.frozen = true; if (foc && Math.abs(foc.x - p.x) > .3) p.face = Math.sign(foc.x - p.x); await wait(450); await fn(); if (sq !== this.seq) return false; this.focus = null; this.eng.zoomT = 1; p.frozen = false; this.state = 'play'; this.inp.k.clear(); this.ui.hud(true); return true; }
  async sc(lines, keys, title) { const p = this.p; this.state = 'cut'; p.frozen = true; this.ui.hud(false); this.au.duck(.6); await this.ui.scene(lines, keys, title); this.au.duck(1); p.frozen = false; this.state = 'play'; this.ui.hud(true); this.inp.k.clear(); }
  async story(id, tr) {
    const p = this.p, ui = this.ui;
    if (id === 'horse') { await this.cut(async () => { await ui.dialog(T.dlg.horse); this.save.dbl = true; this.persist(); this.abil(); this.snd('petal'); this.fx.burst(p.x, p.y + 1, 0, 60, { color: '#ffe2a0', speed: 8, life: 1.4, size: .35 }); this.wT = .55; await wait(900); }, { x: 87, y: 32.2 }); ui.hint(T.hint.dbl[this.inp.touch ? 0 : 1]); this.join('horse'); }
    if (id === 'next') { if (this.n === 1) { this.cut(async () => { ui.cap(T.cap.steppe); this.walkTo = p.x + 6; p.frozen = false; await wait(2400); this.walkTo = undefined; }, null, 1).then(() => this.play(2)); } else this.leave(this.n + 1); }
    if (id === 'next4') this.leave(5);
    if (id === 'giant') { this.spawnBoss('giant'); this.arena(152.5, 189, 24); this.au.music('m_boss'); this.eng.zoomT = 1.18; await this.cut(async () => { await wait(500); this.boss.wake(); await wait(1500); }, { x: 170, y: 25 }, 1.05); this.eng.zoomT = 1.18; ui.hint(T.hint.legs[0]); }
    if (id === 'statue') await this.sc([T.cap.statue], ['statue']); if (id === 'konok') await this.sc([T.cap.konok], ['konok']); if (id === 'komuz') { ui.cap(T.cap.komuz, 5000); this.snd('komuz'); }
    if (id === 'zorkiy') { const z = this.npc.zorkiy; z.s = 'talk'; await this.cut(async () => { await ui.dialog(T.dlg.zorkiy); this.save.vis = true; this.persist(); this.abil(); this.snd('vision'); z.s = 'look'; this.fx.burst(z.x, z.y + 1.5, 0, 50, { color: '#8fe6ff', speed: 7, life: 1.2 }); await wait(700); }, { x: 61, y: 18.2 }); this.visCd = 0; ui.hint(T.hint.vision[this.inp.touch ? 0 : 1]); this.join('zorkiy'); }
    if (id === 'kok') { this.spawnBoss('kok'); this.arena(95, 132.5, 17); this.au.music('m_boss'); await this.cut(async () => { await wait(500); this.boss.wake(); await wait(1800); }, { x: 115, y: 18 }, 1.05); this.eng.zoomT = 1.18; ui.hint(T.hint.kok[0]); }
    if (id === 'escaped') { unlock(this, 'flood'); if (!this.floodDeaths) unlock(this, 'floodOne'); this.flood.on = false; this.snd('gate'); ui.cap(T.cap.noexit, 5200); this.au.music('m_4'); }
    if (id.startsWith('echo')) { const i = +id[4]; ui.cap(T.echo[i], 7500); this.snd('komuz'); } // голос Бекторо — только субтитры, без картинок
    if (id === 'final') this.finale();
  }
  async leave(n) { this.state = 'cut'; this.walkTo = this.p.x + 6; this.ui.hud(false); await wait(900); this.walkTo = undefined; this.play(n); }
  bossDown(b) { this.ui.boss(null); this.stop = .3; this.ents.forEach(e => { if (e.kill && !e.enemy) e.kill(this); if (e.summoned && !e.gone) e.die(); }); this.eng.zoomT = 1; this.au.music(this.th.music, 3); }
  async bossGone(b) {
    this.arenaOff(); const p = this.p, ui = this.ui; for (let i = 0; i < 5; i++) this.ents.push(new Orb(this, b.x + rnd(-2, 2), b.y + 1 + rnd(0, 1.5), i < 3)); await wait(1400);
    unlock(this, b instanceof Giant ? 'giant' : 'kok'); if (!this.bossDeaths) unlock(this, b instanceof Giant ? 'giantOne' : 'kokOne');
    if (b instanceof Giant) { const s = this.npc.skorohod; this.walkTo = undefined; const near = async () => { while (Math.abs(p.x - s.x) > 5 || this.state !== 'play' || this.dead) await wait(150); s.s = 'talk'; this.fx.burst(s.x, s.y + 1, 0, 30, { color: '#ffd08a', speed: 6 }); await this.cut(async () => { await ui.dialog(T.dlg.skorohod); this.save.dash = true; this.persist(); this.abil(); this.snd('dash'); s.s = 'idle'; this.fx.burst(p.x, p.y + 1, 0, 50, { color: '#ffd08a', speed: 9, life: 1.2 }); await wait(700); }, { x: 187, y: 24.2 }); ui.hint(T.hint.dash[this.inp.touch ? 0 : 1]); this.join('skorohod'); }; near(); }
    else { await wait(600); await this.sc([T.cap.kok, T.cap.alive], ['kokdown']); this.startFlood(); }
  }
  startFlood() { this.floodDeaths = 0; this.rockT = 3; const g = this.gate; if (g && g.s.on) { g.s.on = false; this.snd('gate'); this.eng.shake = 1; const q = () => { g.g.position.y -= .14; if (g.g.position.y > g.y - 11) requestAnimationFrame(q); }; q(); } const sq = this.seq; const go = async () => { while (this.p.x < 136 && sq === this.seq) await wait(120); if (sq !== this.seq) return; this.ui.hint(T.hint.flood[0]); this.snd('roar'); this.eng.shake = 1; this.au.music('m_boss'); this.w.addSolid(131, 132, 14, 30); this.flood.y = Math.max(12, this.p.y - 9); this.flood.on = true; }; go(); }
  async getPetal(i) { const s = this.save; if (!s.pet.includes(i)) s.pet.push(i); this.persist(); this.ui.petals(s.pet); this.snd('petal'); if ([1, 2, 3].every(k => s.pet.includes(k))) unlock(this, 'petals'); this.state = 'cut'; this.p.frozen = true; this.ui.hud(false); this.ui.cap(T.cap.memory, 1400); await wait(1500); this.au.duck(.5); await this.ui.scene(T.petals[i][1], ['petal' + i], T.petals[i][0]); this.au.duck(1); this.p.frozen = false; this.state = 'play'; this.ui.hud(true); this.inp.k.clear(); }
  async finale() {
    const p = this.p, b = this.npc.bektoro, sq = this.seq; this.state = 'cut'; this.ui.hud(false); this.focus = { x: 119.4, y: 38.6 }; this.eng.zoomT = .66; this.walkTo = 118.4; p.frozen = false; await wait(1600); this.walkTo = undefined; p.frozen = true; p.face = 1; b.s = 'talk';
    await this.ui.dialog(T.dlg.final, ev => { if (ev === 'flower') { b.s = 'offer'; this.snd('petal'); const run = () => { if (this.fl > 260 || sq !== this.seq) return; this.fl = (this.fl || 0) + 1; for (let i = 0; i < 1; i++) { const a = rnd(0, 6.28), r = rnd(2, 4); this.fx.emit(b.x - .5 + Math.cos(a) * r, b.y + 1.2 + Math.sin(a) * r, .4, { color: i ? '#ff9ac0' : '#ffe0a0', vx: -Math.cos(a) * r * 1.3, vy: -Math.sin(a) * r * 1.3, life: .8, size: .13, drag: .2 }); } requestAnimationFrame(run); }; this.fl = 0; run(); const h = halo('#ffc0d8', 1.1, .3); h.position.set(b.x - .55, b.y + 1.25, .5); this.grp.add(h); } });
    this.focus = null; this.eng.zoomT = 1.35; this.walkTo = p.x + 16; p.frozen = false; b.s = 'idle'; await wait(2600); await this.ui.fade(true, 1800, true); this.walkTo = undefined; unlock(this, 'end'); await this.ui.scene([T.end.join(' ')], ['end']); await this.ui.end([]); this.save.lvl = 1; this.save.cp = 0; this.save.un = 5; this.persist(); this.toMenu();
  }
}
const g = new Game(); window.__g = g; g.boot();
{ const b = document.getElementById('fs'), sync = () => b.classList.toggle('on', !!(document.fullscreenElement || document.webkitFullscreenElement));
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) b.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); g.fullscreen(); b.blur(); }); document.addEventListener('fullscreenchange', sync); document.addEventListener('webkitfullscreenchange', sync); }
// отладка: прогнать n кадров с заданными кнопками
window.__sim = (n, keys = '') => { g.inp.k = new Set(keys); for (let i = 0; i < n; i++) g.frame(1 / 60); g.inp.k.clear(); };
