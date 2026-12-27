// Персонажи: загрузка GLB, контровой свет, процедурная анимация костей
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { atlas, setKit } from './nature.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MODELS } from './config.js';
import { loadSprites } from './sprites.js';
export const NAMES = ['hero', 'konokbai', 'skorohod', 'zorkiy', 'bektoro', 'kunkulak', 'kokdoo', 'servant', 'wisp', 'wolf', 'horse', 'jelmoguz']; // олень, птицы и статуя Ак-Ченем убраны: в игре только модели Hunyuan (старые остаются запасными)
const lib = {};
export async function loadChars(onp) {
  const L = new GLTFLoader(); let n = 0; const pack = window.MODELS ? await (await fetch(window.MODELS)).json() : null; // на хостинге модели лежат одним файлом
  L.setMeshoptDecoder(MeshoptDecoder);
  const nat = (async () => { try { let g; if (window.NATURE) { const j = await (await fetch(window.NATURE)).json(); g = await L.parseAsync(Uint8Array.from(atob(j.nature), c => c.charCodeAt(0)).buffer, ''); } else g = await L.loadAsync('assets/nature.glb'); setKit(g.scene); } catch (e) { console.warn('набор природы не загружен', e); } })();
  await Promise.all([nat, loadSprites(), ...NAMES.map(async k => { const g = pack ? await L.parseAsync(Uint8Array.from(atob(pack[k]), c => c.charCodeAt(0)).buffer, '') : await L.loadAsync('assets/' + k + '.glb'); lib[k] = g.scene; onp(++n / NAMES.length); }),
    // новые модели — если их ещё нет, игра берёт замену (hasChar)
    ...OPT.map(async k => { try { if (pack && !pack[k]) return; const g = pack ? await L.parseAsync(Uint8Array.from(atob(pack[k]), c => c.charCodeAt(0)).buffer, '') : await L.loadAsync('assets/' + k + '.glb'); lib[k] = g.scene; } catch (e) {} })]);
}
export const OPT = ['witch', 'spearman', 'tulpar', 'konokstone', 'akstone'];
export const hasChar = k => !!lib[k];
// src — материал из файла модели: свои текстуры и цвета сохраняются; 'mat' без текстуры получает общий атлас орнаментов
function mat(src, geo, u, o) {
  const vc = !!geo.attributes.color, map = src.map || (src.name === 'mat' ? atlas() : null);
  if (src.name.startsWith('glow')) { const m = new THREE.MeshBasicMaterial({ vertexColors: vc, fog: false, map: src.map || null, side: src.side }); m.userData.glow = true; m.color.setScalar(o.glow ?? 2.0); if (!vc && src.color && !src.map) { m.userData.base = src.color.clone(); m.color.copy(src.color).multiplyScalar(o.glow ?? 2.0); } return m; }
  const own = src.name !== 'mat', m = new THREE.MeshStandardMaterial({ vertexColors: vc, map, roughness: own ? src.roughness ?? .78 : .78, metalness: own ? Math.min(.6, src.metalness ?? 0) : 0, side: src.side, transparent: src.transparent, alphaTest: src.alphaTest || 0, opacity: src.opacity });
  if (own) { m.color.copy(src.color || m.color); m.normalMap = src.normalMap || null; m.roughnessMap = src.roughnessMap || null; m.metalnessMap = src.metalnessMap || null; m.emissiveMap = src.emissiveMap || null; if (src.emissive) { m.emissive.copy(src.emissive); m.emissiveIntensity = src.emissiveIntensity; } }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = 'uniform vec3 rimC; uniform float rimK,flash,stone,ghost;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', 'if(!(dot(normal,normal)>.25)) normal=vec3(0.,0.,1.);\n#include <normal_fragment_maps>').replace('#include <color_fragment>', '#include <color_fragment>\n float lg=dot(diffuseColor.rgb,vec3(.33)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.29,.33)*(.55+lg*1.2),stone);')
      .replace('#include <opaque_fragment>', 'float rf=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6); outgoingLight+=diffuseColor.rgb*.16; outgoingLight+=rimC*rf*rimK*(.5+.5*clamp(normal.y+normal.x*.3+.5,0.,1.)); outgoingLight=mix(outgoingLight,vec3(1.6,1.3,1.1),flash); outgoingLight+=rimC*ghost*(rf*1.4+.12);\n#include <opaque_fragment>');
  };
  return m;
}
// Имена костей: свои, Mixamo и Blender Rigify/обычные
const ALIAS = { hips: 'hips', pelvis: 'hips', spine: 'spine', spine01: 'spine', spine1: 'spine', chest: 'chest', spine2: 'chest', spine02: 'chest', upperchest: 'chest', neck: 'neck', head: 'head', body: 'body', tail: 'tail', root: 'root' };
for (const [s, L] of [['l', 'L'], ['r', 'R']]) {
  const w = s === 'l' ? 'left' : 'right'; const add = (k, ...v) => v.forEach(q => { ALIAS[w + q] = k + L; ALIAS[q + s] = k + L; });
  add('arm', 'arm', 'upperarm'); add('fore', 'forearm', 'fore', 'lowerarm'); add('hand', 'hand'); add('thigh', 'upleg', 'thigh', 'upperleg'); add('shin', 'shin', 'calf', 'lowerleg'); ALIAS[w + 'leg'] = 'shin' + L; add('foot', 'foot');
  add('wing', 'wing'); add('wtip', 'wtip'); for (const q of ['fArm', 'fLeg', 'bArm', 'bLeg']) ALIAS[q.toLowerCase() + s] = q + L;
}
const boneKey = n => ALIAS[n.replace(/^mixamorig\d*[:_]?/i, '').replace(/^(DEF|ORG|Bip\d*)[-_ ]/i, '').replace(/[\s._:-]/g, '').toLowerCase()];
const AIM = { armL: ['foreL', [.27, -.96, 0]], armR: ['foreR', [-.27, -.96, 0]], foreL: ['handL', [.22, -.97, .1]], foreR: ['handR', [-.22, -.97, .1]] };
const _q = new THREE.Quaternion(), _d = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
export class Char {
  constructor(name, o = {}) {
    if (name === 'horse' && lib.tulpar) name = 'tulpar'; // 3D-тулпар из Hunyuan вместо собранного коня
    this.name = name; this.g = new THREE.Group(); const s = this.s = clone(lib[name]), C = MODELS[name] || {}, wrap = new THREE.Group(); wrap.add(s); this.g.add(wrap); this.b = {}; this.parts = {}; this.cur = {};
    this.u = { rimC: { value: new THREE.Color(o.rim ?? '#ffb060') }, rimK: { value: o.rimK ?? .55 }, flash: { value: 0 }, stone: { value: o.stone ?? 0 }, ghost: { value: o.ghost ?? 0 } };
    const mm = new Map(); s.updateMatrixWorld(true);
    s.traverse(n => {
      if (n.isBone) { const k = boneKey(n.name); if (k && !this.b[k]) this.b[k] = n; }
      if (n.isMesh) { const key = n.material.uuid + (n.geometry.attributes.color ? 1 : 0); if (!mm.has(key)) mm.set(key, mat(n.material, n.geometry, this.u, o)); n.material = mm.get(key); n.castShadow = !o.noShadow; n.receiveShadow = true; n.frustumCulled = false; const gn = (n.name + ' ' + (n.parent?.name || '')).match(/swordhand|swordback|kerchief|eye/i); if (gn) (this.parts[gn[0].toLowerCase()] ??= []).push(n); }
    });
    const all = [...mm.values()], gl = all.filter(m => m.userData.glow); this.mats = all.filter(m => !m.userData.glow); if (!this.mats.length) this.mats = [new THREE.MeshStandardMaterial()];
    this.glow = { color: { setScalar: k => gl.forEach(m => m.userData.base ? m.color.copy(m.userData.base).multiplyScalar(k) : m.color.setScalar(k)) } };
    // поза покоя: кости могут быть повёрнуты как угодно (Mixamo, T-поза) — анимация считается в осях модели
    const rev = new Map(Object.entries(this.b).map(([k, n]) => [n, k])); this.rig = []; const K = new Map();
    s.traverse(n => {
      if (!n.isBone) return; const R = n.getWorldQuaternion(new THREE.Quaternion()), k = rev.get(n), Kp = K.get(n.parent) || new THREE.Quaternion(), Rp = n.parent.getWorldQuaternion(new THREE.Quaternion()); let Kn = Kp;
      if (AIM[k] && !C.keepPose) { const ch = this.b[AIM[k][0]]; if (ch) { const dir = ch.getWorldPosition(_v).sub(n.getWorldPosition(_w)).normalize().clone(), want = new THREE.Vector3(...AIM[k][1]).normalize(); if (dir.angleTo(want) > .35) Kn = new THREE.Quaternion().setFromUnitVectors(dir, want); } }
      K.set(n, Kn); if (k) this.rig.push({ k, n, pre: Kp.clone().multiply(Rp).invert(), post: Kn.clone().multiply(R) });
    });
    // размер: высота модели подгоняется под игру, ступни ставятся на землю
    this.root = this.b.hips || this.b.body; if (this.root) { const m = this.root.parent; this.rp = this.root.position.clone(); this.rq = m.getWorldQuaternion(new THREE.Quaternion()).invert(); this.rs = 1 / m.getWorldScale(new THREE.Vector3()).x; }
    const box = new THREE.Box3().setFromObject(s), h = box.max.y - box.min.y, k = C.height && Math.abs(h / C.height - 1) > .04 ? C.height / h : 1; wrap.scale.setScalar(k * (C.scale ?? 1)); wrap.rotation.y = (C.turn || 0) * Math.PI / 180; wrap.position.y = (C.up || 0) + (k !== 1 || Math.abs(box.min.y) > .2 ? (name === 'hawk' ? 0 : -box.min.y * k * (C.scale ?? 1)) : 0);
    this.rs /= k; this.s0 = s.position.clone();
    if (o.scale) this.g.scale.setScalar(o.scale); this.yaw = Math.PI / 2 - .4; this.t = Math.random() * 9; this.fl = 0;
  }
  show(part, v) { (this.parts[part] || []).forEach(n => n.visible = v); }
  set(k, x = 0, y = 0, z = 0) { const c = this.want[k] ??= [0, 0, 0]; c[0] += x; c[1] += y; c[2] += z; }
  begin() { this.want = {}; this.off = { x: 0, y: 0, z: 0 }; }
  end(dt, rate = 16) {
    const k = 1 - Math.exp(-dt * rate), want = this.want || {}, off = this.off || { x: 0, y: 0, z: 0 };
    for (const r of this.rig) { const w = want[r.k] || [0, 0, 0], c = this.cur[r.k] ??= [0, 0, 0]; for (let i = 0; i < 3; i++) c[i] += (w[i] - c[i]) * k; _d.setFromEuler(_e.set(c[0], c[1], c[2])); r.n.quaternion.copy(r.pre).multiply(_d).multiply(r.post); }
    const c = this.curO ??= { x: 0, y: 0, z: 0 }; for (const a of ['x', 'y', 'z']) c[a] += (off[a] - c[a]) * k;
    if (this.root) this.root.position.copy(this.rp).add(_v.set(c.x, c.y, c.z).multiplyScalar(this.rs).applyQuaternion(this.rq)); else this.s.position.set(this.s0.x, this.s0.y + Math.abs(c.y), this.s0.z);
    this.fl = Math.max(0, this.fl - dt * 6); this.u.flash.value = this.fl;
  }
  flash() { this.fl = .85; }
  turn(dir, dt, lean = .42, rate = 12) { const t = dir > 0 ? Math.PI / 2 - lean : -(Math.PI / 2 - lean); this.yaw += (t - this.yaw) * (1 - Math.exp(-dt * rate)); this.g.rotation.y = this.yaw; }
  // ---------- гуманоид. st: {state, speed, vy, atk (0..1), atkN, ...}
  human(dt, st) {
    this.t += dt; const t = this.t; this.begin(); const S = (...a) => this.set(...a), sin = Math.sin, cos = Math.cos; let rate = 16;
    const br = sin(t * 2.1);
    switch (st.state) {
      case 'run': {
        this.ph = (this.ph || 0) + dt * (st.speed || 7) * 1.72; const p = this.ph, a = Math.min(1, (st.speed || 7) / 6), s = sin(p), c = cos(p); rate = 30;
        S('thighL', -s * .95 * a - .15); S('thighR', s * .95 * a - .15); S('shinL', (.55 + .75 * Math.max(0, c)) * a * 1.15 - .1 * a); S('shinR', (.55 + .75 * Math.max(0, -c)) * a * 1.15 - .1 * a);
        S('footL', -.2 * c); S('footR', .2 * c);
        S('armL', s * .95 * a, 0, .10); S('armR', -s * .95 * a, 0, -.10); S('foreL', -1.25 * a + s * .3); S('foreR', -1.25 * a - s * .3);
        S('spine', .20 * a, s * .16); S('chest', .14 * a, s * .14); S('hips', .06, -s * .12); S('head', -.28 * a, -s * .16); this.off.y = Math.abs(c) * .085 * a - .05; break;
      }
      case 'jump': S('thighL', -.95); S('shinL', 1.25); S('thighR', .15); S('shinR', .55); S('armL', -.6, 0, .5); S('armR', .5, 0, -.6); S('foreL', -.9); S('foreR', -.7); S('spine', .08); S('head', -.2); S('footR', .4); break;
      case 'double': { const q = st.k ?? 0; S('spine', .5 - q * .4); S('thighL', -1.2); S('thighR', -1.0); S('shinL', 1.6); S('shinR', 1.4); S('armL', -.2, 0, 1.6); S('armR', -.2, 0, -1.6); S('foreL', -.3); S('foreR', -.3); break; }
      case 'fall': S('thighL', -.45 + sin(t * 9) * .08); S('thighR', .10 + sin(t * 9 + 2) * .08); S('shinL', .7); S('shinR', .55); S('armL', -.2, 0, 1.35 + sin(t * 11) * .15); S('armR', -.2, 0, -1.35 - sin(t * 11) * .15); S('foreL', -.45); S('foreR', -.45); S('spine', .12); S('head', .12); break;
      case 'dive': S('spine', -.25); S('chest', -.2); S('thighL', -.5 + sin(t * 5) * .2); S('thighR', -.2 - sin(t * 5) * .2); S('shinL', .9); S('shinR', .8); S('armL', -1.2, 0, 1.3 + sin(t * 6) * .25); S('armR', -1.2, 0, -1.3 + sin(t * 6) * .25); S('foreL', -.4); S('foreR', -.4); S('head', .3); this.off.y = 0; break;
      case 'climb': { // лицом к скале: руки на зацепах, колени упираются в камень
        const m = st.cm, q = st.ck ?? 0, sd = st.cs > 0 ? 'R' : 'L', od = sd === 'R' ? 'L' : 'R', w = Math.sin(q * Math.PI); rate = 22;
        const hi = sd === 'R' ? 'L' : 'R'; S('arm' + hi, -2.1, 0, hi === 'L' ? .18 : -.18); S('arm' + (hi === 'L' ? 'R' : 'L'), -1.65, 0, hi === 'L' ? -.22 : .22); S('foreL', -.85); S('foreR', -.85); S('thighL', -.95); S('shinL', 1.3); S('thighR', -.5); S('shinR', 1.0); S('spine', .14); S('chest', .06); S('head', -.3); S('footL', .3); S('footR', .3);
        if (m === 'move') { S('arm' + sd, -.45 * w, 0, (sd === 'R' ? -1 : 1) * .2 * w); S('fore' + sd, .3 * w); S('thigh' + od, -.55 * w); S('shin' + od, .5 * w); S('hips', 0, (sd === 'R' ? 1 : -1) * .14 * w); this.off.y = -.05 * w; }
        else if (m === 'leap') { S('armL', -.35, 0, -.1); S('armR', -.35, 0, .1); S('foreL', .5); S('foreR', .5); S('thighL', .7 - w); S('thighR', .5 - w); S('shinL', -.8 + w * .6); S('shinR', -.6 + w); S('spine', .15 * w); S('head', -.3); }
        else if (m === 'mantle') { S('spine', .7 * q); S('chest', .25 * q); S('armL', 1.3 * q); S('armR', 1.3 * q); S('foreL', .5 * q); S('foreR', .5 * q); S('thighL', -1.1 * q); S('shinL', 1.6 * q); S('head', .4 * q); }
        else if (m === 'slide') { S('armL', .9, 0, .2); S('armR', .9, 0, -.2); S('thighL', -.3); S('thighR', -.3); S('shinL', .5); S('shinR', .5); }
        else { S('spine', -.06 + br * .03); S('thighL', -.95 + sin(t * 1.3) * .06); }
        break;
      }
      case 'hang': { // вис на руках под навесом, лёгкое раскачивание
        const m = st.cm, q = st.ck ?? 0, w = Math.sin(q * Math.PI), sw = sin(t * 2.2) * (m === 'idle' ? .12 : .05), lead = st.alt ? 'L' : 'R'; rate = 20;
        S('armL', -2.95, 0, .18); S('armR', -2.95, 0, -.18); S('foreL', -.12); S('foreR', -.12); S('spine', -.06 + sw * .5); S('head', -.15);
        S('thighL', -.35 + sw * 2.2); S('shinL', .55); S('thighR', -.05 + sw * 2.2); S('shinR', .35); S('footL', .3); S('footR', .3);
        if (m === 'move') { S('arm' + lead, .35 * w); S('fore' + lead, -.4 * w); S('thighL', -.3 * w); S('thighR', .25 * w); }
        if (m === 'leap') { S('thighL', -.8 * w); S('shinL', .9 * w); S('thighR', -.6 * w); S('shinR', .8 * w); S('spine', .15 * w); }
        break;
      }
      case 'wall': S('armL', -2.1, 0, .2); S('armR', -1.6, 0, -.2); S('foreL', -.6); S('foreR', -.9); S('thighL', -1.1); S('thighR', -.45); S('shinL', 1.5); S('shinR', 1.1); S('spine', .12); S('head', -.3, .6); break;
      case 'dash': S('spine', .55); S('chest', .25); S('head', -.6); S('armL', 1.1, 0, .4); S('armR', 1.1, 0, -.4); S('thighL', -1.1); S('shinL', 1.0); S('thighR', .9); S('shinR', .4); rate = 34; break;
      case 'hurt': S('spine', -.5); S('head', -.4); S('armL', -.9, 0, .8); S('armR', -.9, 0, -.8); S('thighL', -.6); S('shinL', .8); S('thighR', .2); break;
      case 'dead': S('spine', .6); S('head', .6); S('thighL', -1.3); S('thighR', -1.0); S('shinL', 2); S('shinR', 1.9); S('armL', -.3, 0, .3); S('armR', -.3, 0, -.3); this.off.y = -.42; break;
      case 'kneel': S('thighL', -1.45); S('shinL', 1.5); S('thighR', .1); S('shinR', 1.45); this.off.y = -.42; S('spine', .2); S('head', .25); S('armL', -.5, 0, .1); S('foreL', -.7); break;
      case 'sit': S('thighL', -1.4, 0, .3); S('thighR', -1.4, 0, -.3); S('shinL', 1.7); S('shinR', 1.7); this.off.y = -.6; S('spine', .15 + br * .02); S('armL', -.5); S('armR', -.5); S('foreL', -.8); S('foreR', -.8); break;
      case 'look': S('armR', -2.0 + sin(t * .9) * .04, 0, -.1); S('foreR', -.25); S('armL', -.15, 0, .15); S('foreL', -.35); S('thighL', -.12); S('thighR', .08); S('shinL', .12); S('head', -.18, 0); S('spine', .04 + br * .02); break; // указывает вдаль
      case 'talk': S('armL', -.35 + sin(t * 2.3) * .25, 0, .25); S('foreL', -1.0 + sin(t * 3.1) * .25); S('armR', -.1 + sin(t * 1.7) * .1, 0, -.12); S('foreR', -.4); S('head', sin(t * 2.6) * .07, sin(t * 1.3) * .12); S('spine', br * .02); break;
      case 'offer': S('armL', -.95, 0, .05); S('armR', -.95, 0, -.05); S('foreL', -.55); S('foreR', -.55); S('head', .22); S('spine', .06 + br * .02); break;
      case 'ghost': S('spine', .25 + sin(t * 2) * .08); S('thighL', .4 + sin(t * 2.6) * .25); S('shinL', .2 + sin(t * 2.6 - 1) * .35); S('thighR', .4 + sin(t * 2.6) * .25); S('shinR', .2 + sin(t * 2.6 - 1) * .35); S('armL', -1.0 + sin(t * 2.2) * .2 - (st.k || 0) * .7, 0, .2); S('armR', -1.0 - sin(t * 2.2) * .2 - (st.k || 0) * .7, 0, -.2); S('foreL', -.5); S('foreR', -.5); S('head', -.2); break;
      default: S('spine', br * .025); S('chest', br * .02); S('armL', .05 + br * .03, 0, .06); S('armR', .05 - br * .03, 0, -.06); S('foreL', -.22); S('foreR', -.22); S('head', sin(t * .7) * .04, sin(t * .5) * .18); this.off.y = br * .008 - .008; S('thighL', -.04, 0, .05); S('thighR', .03, 0, -.05); S('shinL', .06);
    }
    if (st.atk !== undefined && st.atk < 1) { // удар мечом
      const q = st.atk, e = q < .22 ? -(q / .22) : -1 + 2 * Math.min(1, (q - .22) / .28); rate = 40;
      const w = this.want; w.armR = [0, 0, 0]; w.foreR = [0, 0, 0];
      if (st.atkN % 3 === 0) { S('armR', -1.75 + e * 1.35, -.2, -.3); S('foreR', -.5 + (e < 0 ? -.9 : .15)); S('chest', .06 + e * .25, -e * .55); S('spine', e * .16, -e * .25); S('handR', e * .5); }
      else if (st.atkN % 3 === 1) { S('armR', -.75 - e * 1.3, .2, -.35); S('foreR', -.6 + (e > 0 ? .2 : -.5)); S('chest', -e * .25, e * .6); S('spine', -.05, e * .25); }
      else { S('armR', -1.35, 0, -.9 + e * .9); S('foreR', -.25); S('chest', .18, e * .9); S('spine', .12, e * .5); this.off.z = Math.max(0, e) * .12; }
    }
    if (st.block) { // защита: меч поперёк груди, стойка
      const w = this.want; w.armR = [0, 0, 0]; w.foreR = [0, 0, 0]; w.armL = [0, 0, 0]; w.foreL = [0, 0, 0]; rate = Math.max(rate, 30);
      S('armR', -1.45, .35, -.25); S('foreR', -1.25); S('handR', .6); S('armL', -1.05, -.2, .35); S('foreL', -1.15); S('spine', .18); S('chest', .08, -.25); S('head', -.12);
      if (st.state === 'idle') { S('thighL', -.45); S('shinL', .55); S('thighR', .3); S('shinR', .3); this.off.y = -.08; }
    }
    if (st.throwK) { S('armR', -2.9 * st.throwK); S('foreR', -.6 * st.throwK); S('chest', -.3 * st.throwK, .4 * st.throwK); }
    if (st.slamK) { S('armR', -2.7 * st.slamK); S('armL', -2.7 * st.slamK); S('foreR', -.3); S('foreL', -.3); S('spine', -.35 * st.slamK); }
    if (st.stompK) { S('thighR', -1.1 * st.stompK); S('shinR', 1.0 * st.stompK); S('spine', -.15 * st.stompK); S('armL', 0, 0, .5 * st.stompK); S('armR', 0, 0, -.5 * st.stompK); }
    if (st.swipeK !== undefined) { const e = st.swipeK; S('armR', -1.3, 0, -1.0 + e * 1.2); S('foreR', -.3); S('chest', .2, -e * .8 + .4); S('spine', .15, -e * .3); }
    if (st.jav !== undefined) { const k = Math.min(1, st.jav); if (st.jav <= 1) { S('armR', -2.55 * k, 0, -.3 * k); S('foreR', -.2 - .9 * k); S('handR', .5 * k); S('chest', -.16 * k, .5 * k); S('spine', -.1 * k); S('armL', -1.1 * k, 0, .3 * k); S('foreL', -.4 * k); S('thighL', -.45 * k); S('shinL', .35 * k); S('thighR', .3 * k); } else { S('armR', -1.25, 0, -.1); S('foreR', -.1); S('chest', .25, -.4); S('spine', .14); S('armL', .5, 0, .2); S('thighL', -.6); S('shinL', .55); S('thighR', .45); rate = Math.max(rate, 40); } } // метание копья: замах над плечом → бросок
    if (st.spear !== undefined) { const e = st.spear; S('armR', .5 - e * 1.2); S('foreR', -.75 + e * .6); S('chest', .1 * e + (st.lean || 0), .35 - e * .6); S('thighL', -.5 * e); S('shinL', .4 * e); S('thighR', .4 * e); }
    this.end(dt, rate);
  }
  // ---------- четвероногие
  quad(dt, st) {
    this.t += dt; const t = this.t; this.begin(); const S = (...a) => this.set(...a), sin = Math.sin; let rate = 18;
    const cos = Math.cos, pos = v => Math.max(0, v);
    if (st.state === 'trot') { // рысь: диагональные пары ног, спокойная спина
      this.ph = (this.ph || 0) + dt * (2.2 + (st.speed || 2) * 1.6); const p = this.ph; rate = 20;
      S('fArmL', sin(p) * .42); S('bArmR', sin(p) * .38); S('fArmR', sin(p + Math.PI) * .42); S('bArmL', sin(p + Math.PI) * .38);
      S('fLegL', pos(cos(p)) * .7); S('fLegR', pos(-cos(p)) * .7); S('bLegR', -pos(-cos(p)) * .45); S('bLegL', -pos(cos(p)) * .45);
      S('neck', -.05 + sin(p * 2) * .04, sin(t * .7) * .08); S('head', .06); S('tail', .15 + sin(p) * .1, sin(p * .5) * .2); this.off.y = Math.abs(sin(p)) * .035; S('hips', sin(p * 2) * .025);
    } else if (st.state === 'gallop') { // галоп: передние и задние пары почти вместе, спина сгибается-разгибается
      this.ph = (this.ph || 0) + dt * (5 + (st.speed || 8) * .75); const p = this.ph; rate = 26;
      S('fArmL', sin(p) * .8); S('fArmR', sin(p + .45) * .8); S('bArmL', sin(p + 2.5) * .75); S('bArmR', sin(p + 2.9) * .75);
      S('fLegL', pos(cos(p)) * .9); S('fLegR', pos(cos(p + .45)) * .9); S('bLegL', -pos(-cos(p + 2.5)) * .55); S('bLegR', -pos(-cos(p + 2.9)) * .55);
      S('hips', sin(p + 1.2) * .09); S('spine', sin(p + .6) * .1); S('chest', -sin(p + .6) * .08); S('neck', -.12 - sin(p + .3) * .12); S('head', .1); S('tail', .25 + sin(p) * .15); this.off.y = pos(sin(p + .6)) * .13;
    } else if (st.state === 'growl') { // припал и рычит: голова низко, дрожь, хвост напряжён
      const tr = sin(t * 38) * .02; S('hips', .12); S('fArmL', .35); S('fArmR', .3); S('fLegL', .5); S('fLegR', .45); S('bArmL', -.5); S('bArmR', -.45); S('bLegL', .35); S('bLegR', .3);
      S('neck', .3 + tr); S('head', -.25 + tr); S('tail', -.1 + sin(t * 20) * .08); this.off.y = -.12 * (st.k ?? 1) + tr * .5; rate = 14;
    } else if (st.state === 'pounce') { // прыжок-бросок: вытянулся в струну, пасть вперёд
      const k = st.k ?? .5; S('hips', -.32 + k * .55); S('fArmL', -1.05); S('fArmR', -.9); S('fLegL', .25); S('fLegR', .35); S('bArmL', .95); S('bArmR', 1.05); S('bLegL', -.2); S('bLegR', -.25);
      S('spine', -.08); S('neck', -.3 + k * .25); S('head', -.15 + sin(t * 30) * .08 * k); S('tail', .45); rate = 22;
    } else if (st.state === 'land') { // приземление с проскальзыванием
      S('hips', .18); S('fArmL', -.25); S('fArmR', -.35); S('fLegL', .6); S('fLegR', .55); S('bArmL', -.6); S('bArmR', -.5); S('bLegL', .4); S('bLegR', .45); S('neck', .15); S('tail', .3); this.off.y = -.16; rate = 24;
    } else if (st.state === 'run') {
      this.ph = (this.ph || 0) + dt * (st.speed || 6) * (st.k || 1.9); const p = this.ph, g = 1; rate = 30;
      S('fArmL', sin(p) * .9 * g); S('fArmR', sin(p + .6) * .9 * g); S('bArmL', sin(p + 2.6) * .85 * g); S('bArmR', sin(p + 3.1) * .85 * g);
      S('fLegL', Math.max(0, Math.cos(p)) * 1.2); S('fLegR', Math.max(0, Math.cos(p + .6)) * 1.2); S('bLegL', -Math.max(0, -Math.cos(p + 2.6)) * .6 + .1); S('bLegR', -Math.max(0, -Math.cos(p + 3.1)) * .6 + .1);
      S('spine', sin(p + 1) * .13); S('chest', sin(p + 1) * .1); S('neck', -sin(p + .4) * .15); S('tail', .5 + sin(p) * .2); this.off.y = Math.abs(sin(p)) * .11; S('hips', -sin(p + 1) * .12);
    } else if (st.state === 'crouch') { S('fArmL', .7); S('fArmR', .7); S('fLegL', -.9); S('fLegR', -.9); S('bArmL', -.4); S('bArmR', -.4); S('bLegL', .5); S('bLegR', .5); this.off.y = -.18; S('neck', .25); S('head', -.3); S('tail', -.3 + sin(t * 14) * .15); }
    else if (st.state === 'leap') { S('fArmL', -1.2); S('fArmR', -1.0); S('bArmL', 1.0); S('bArmR', 1.1); S('spine', -.15); S('head', .2); S('tail', .6); }
    else if (st.state === 'fly') { S('fArmL', -1.0 + sin(t * 2) * .1); S('fLegL', 1.6); S('fArmR', -.6); S('fLegR', 1.4); S('bArmL', .5); S('bLegL', -.2); S('bArmR', .7); S('bLegR', -.1); S('neck', -.15 + sin(t * 1.6) * .06); S('tail', .5); }
    else { S('neck', sin(t * 1.1) * .06, sin(t * .6) * .15); S('head', sin(t * .9) * .08); S('tail', sin(t * 1.6) * .12, sin(t * 1.1) * .25); S('chest', sin(t * 2) * .012); S('fArmL', sin(t * .4) * .04); if (st.graze) { S('neck', 1.0 + sin(t * .5) * .1); S('head', .4); } }
    if (this.b.wingL) { // f — сила взмахов (0 — сложены, .5 — приоткрыты и подрагивают, 1+ — полёт); взмах с проносом вперёд-назад, чтобы читался сбоку
      const f = st.flap || 0, k = Math.min(1, f), fold = 1 - k; this.wph = (this.wph || 0) + dt * (st.fw || (4 + 4 * k)); const ph = this.wph;
      const a = sin(ph) * (.08 + .95 * k), sw = -cos(ph) * .45 * k, tip = sin(ph - .9) * (.1 + .55 * k);
      S('wingL', sw, .9 * fold, a + .15 + .4 * fold); S('wingR', sw, -.9 * fold, -a - .15 - .4 * fold); S('wtipL', sw * .5, .5 * fold, tip + .1 * fold); S('wtipR', sw * .5, -.5 * fold, -tip - .1 * fold);
    }
    this.end(dt, rate);
  }
  hawk(dt) { this.t += dt; const t = this.t; this.begin(); const gl = Math.sin(t * .5) > .2 ? .25 : 1, a = Math.sin(t * 6) * .6 * gl; this.set('wingL', 0, 0, a + .12); this.set('wingR', 0, 0, -a - .12); this.set('wtipL', 0, 0, Math.sin(t * 6 - 1) * .5 * gl); this.set('wtipR', 0, 0, -Math.sin(t * 6 - 1) * .5 * gl); this.set('tail', Math.sin(t) * .1); this.end(dt); }
}
