// Мир: скалы, острова, трава, деревья с листвой, руины, фон. Всё — настоящая 3D-геометрия.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U } from './engine.js';
import { SpriteInst, hasSpr } from './sprites.js';
// нарисованные деревья/трава: какой лист и подкраска под свет уровня
const SPT = { fire: '#f2cfc0', steppe: '#e4e6f4', urum: '#e2d8ee', lair: '#b4d6c8', tree: '#ffffff' };
// веса травы по порядку листа grass_live: ковыль, высокая, низкая, маки, эдельвейс, луговые, папоротник, куст, рогоз, сухая, тюльпаны, полоска
const GW = { steppe: [5, 3, 3, .5, .4, .5, .7, .6, 1, 5, .5, 2], urum: [2, 4, 4, .7, .6, 1, 1.6, 1, 1.2, 1.5, .5, 3], tree: [2, 4, 4, .8, .7, 1.2, 1.5, 1, 1, 1.5, .7, 3.5],
  // grass_dark: огненная трава, пепельная, грибы, папоротник, терновник, сухой рогоз, ядовитый мох, кристаллы
  fire: [5, 4, 0, .3, 1.5, 1, 0, 1.2], lair: [0, 2, 1.2, 3, 1, 2, 2, 0] };
// trees_dead: обугленное, мёртвое кривое, болотное, тёмная ель
const TW = { fire: [3, 3, 0, .3], lair: [0, 1.5, 3, 3] };
const isDark = th => th.name === 'fire' || th.name === 'lair';
function sprSet(th, wind) {
  const d = isDark(th), tn = d && hasSpr('trees_dead') ? 'trees_dead' : !d && hasSpr('trees_live') ? 'trees_live' : null, gn = d ? 'grass_dark' : 'grass_live';
  return { st: tn && new SpriteInst(tn, { wind }), sg: hasSpr(gn) ? new SpriteInst(gn, { wind: .09 }) : null, tint: C(SPT[th.name] || '#fff') };
}
export function RNG(s) { let a = s >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.pick = l => l[Math.floor(f() * l.length)]; return f; }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(X, Y) * (1 - a) + hash(X + 1, Y) * a) * (1 - b) + (hash(X, Y + 1) * (1 - a) + hash(X + 1, Y + 1) * a) * b; };
const C = h => new THREE.Color(h);
function geo(pos, col, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (idx) g.setIndex(idx); g.computeVertexNormals(); return g; }
// плоские грани: разворачиваем индексы
function flat(g) { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; }
export const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, flatShading: true });
// рисованная текстура камня (assets/rock.jpg), трипланарно по мировым координатам; цвет темы остаётся из вершин
const rockT = { value: new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1) }; rockT.value.needsUpdate = true;
new THREE.TextureLoader().load('assets/rock.jpg', t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; rockT.value = t; }, undefined, () => {});
export function stoneify(m, k = 1) {
  m.onBeforeCompile = s => {
    s.uniforms.rockT = rockT; s.uniforms.rK = { value: k };
    s.vertexShader = 'varying vec3 vWP, vWN;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 wp = vec4(transformed, 1.); mat3 nm = mat3(modelMatrix);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp; nm = nm * mat3(instanceMatrix);
      #endif
      vWP = (modelMatrix * wp).xyz; vWN = normalize(nm * objectNormal); }`);
    s.fragmentShader = 'uniform sampler2D rockT; uniform float rK; varying vec3 vWP, vWN;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 bw = pow(abs(vWN), vec3(4.)); bw /= dot(bw, vec3(1.)); float sc = .16;
        vec3 tx = texture2D(rockT, vWP.zy * sc).rgb * bw.x + texture2D(rockT, vWP.xz * sc).rgb * bw.y + texture2D(rockT, vWP.xy * sc).rgb * bw.z;
        tx = clamp((tx - .5) * 1.7 + .5, 0., 1.); float side = 1. - bw.y * step(0., vWN.y), kk = rK * (1. - (1. - side) * .55);
        diffuseColor.rgb *= mix(vec3(1.), tx * 2., kk) * (1. + .55 * rK * side); }`);
  };
  m.customProgramCacheKey = () => 'stone' + k; return m;
}
stoneify(rockMat);
// ---------------------------------------------------------------- земля
export function terrain(top, o) {
  // top: [[x,y]..], o: {bottom | depth(u), zf, zb, taper, th(theme), seed, wall}
  const th = o.th, x0 = top[0][0], x1 = top[top.length - 1][0], W = x1 - x0, zf = o.zf ?? 2.2, zb = o.zb ?? -4.6, sd = o.seed ?? x0 * 3.1;
  const Y = x => { for (let i = 0; i < top.length - 1; i++) if (x <= top[i + 1][0]) { const t = (x - top[i][0]) / (top[i + 1][0] - top[i][0]); return top[i][1] + (top[i + 1][1] - top[i][1]) * t; } return top[top.length - 1][1]; };
  const nx = Math.max(3, Math.ceil(W / .95)), cap = o.wall ? 400 : 26, maxD = o.depth ?? Math.min(cap, Math.max(1, ...top.map(p => p[1] - o.bottom))), rows = o.taper ? 4 : Math.max(3, Math.ceil(maxD / 1.6));
  const pos = [], col = [], idx = [], ct = C(th.top), cr = C(th.rock), cd = C(th.rock2), cg = C(th.grass[1]), q = new THREE.Color();
  // профиль (z) сверху: зад → перёд, потом лицевые ряды вниз, потом задние ряды вверх
  const tops = [zb, (zb - 1) / 2, -.9, .9, zf * .72], nT = tops.length, P = nT + rows * 2;
  for (let i = 0; i <= nx; i++) {
    const u = i / nx, x = x0 + W * u, y = Y(x), e = Math.min(u, 1 - u) * W, edge = Math.max(0, 1 - e / .9);
    const dep = o.taper ? maxD * (.35 + .65 * Math.pow(Math.sin(Math.PI * Math.min(.97, Math.max(.03, u))), .7)) * (.75 + .5 * noise(x * .9 + sd, 3)) : Math.min(cap, y - o.bottom);
    for (let j = 0; j < P; j++) {
      let X = x, yy, z, n = noise(x * .55 + sd, j * .9), n2 = noise(x * 1.3 + sd, j * 1.7 + 9);
      if (j < nT) {
        z = tops[j]; yy = y; if (j === 0) { yy += o.taper ? -.1 - n * .25 : (n - .2) * .9 * (o.wall ? .2 : 1); z += (n2 - .5) * .9; } else if (j === 1) yy += o.taper ? 0 : (n - .35) * .28; if (j === nT - 1) { yy -= .06 + n * .16; z += (n2 - .5) * .35; }
        z *= 1 - edge * .16; if (edge && (j === 0 || j === nT - 1)) yy -= edge * .12;
        q.copy(ct).lerp(cg, .25 + n * .4); if (j === nT - 1) q.lerp(cr, .35); q.multiplyScalar(.8 + n2 * .4);
      } else {
        const f = j < nT + rows, k = f ? j - nT + 1 : P - j, t = k / rows;
        yy = o.taper ? y - Math.max(.25, dep * t) : y - (k === 1 ? .42 + n * .5 : .6 + (dep - .6) * Math.pow((k - 1) / (rows - 1), 1.25)); const tp = o.taper ? 1 - Math.pow(t, 1.3) * .88 : 1 + t * .10;
        z = o.climb && f ? zf + (n - .5) * .22 : (f ? zf : zb) * tp + (n - .5) * (o.taper ? .5 : 1.5) * (f ? 1 : .6) + (f && !o.taper ? (k % 2 ? .25 : -.1) : 0); if (f && k === 1) z = zf * 1.02 + (n - .5) * (o.climb ? .1 : .35);
        if (o.taper) X += ((x0 + x1) / 2 - x) * Math.pow(t, 1.6) * .55;
        else X += (n2 - .5) * .12 * (i > 0 && i < nx ? 3 : 1);
        const dk = o.wall ? .15 + n * .45 : Math.min(1, (y - yy) / (o.taper ? maxD * 1.1 : 9)); q.copy(cr).lerp(cd, Math.pow(dk, .8)).multiplyScalar(.75 + n2 * .55); if (k === 1) q.lerp(ct, .35 * n);
        if (n > .66 && k < 4) q.lerp(C(th.grass[0]), .45);
      }
      pos.push(X, yy, z); col.push(q.r, q.g, q.b);
    }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < P; j++) { const a = i * P + j, b = i * P + (j + 1) % P, c = a + P, d = b + P; if ((i + j) % 2) idx.push(a, b, c, b, d, c); else idx.push(a, b, d, a, d, c); }
  for (const s of [0, nx]) { // торцы
    const o0 = s * P, front = k => k === 0 ? o0 + nT - 1 : o0 + nT + k - 1, back = k => k === 0 ? o0 : o0 + P - k;
    for (let j = 0; j < nT - 2; j++) s ? idx.push(o0, o0 + j + 1, o0 + j + 2) : idx.push(o0, o0 + j + 2, o0 + j + 1);
    for (let k = 0; k < rows; k++) { const a = back(k), b = front(k), c = back(k + 1), d = front(k + 1); s ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  }
  // концы острых островов слегка опускаем
  return flat(geo(pos, col, idx));
}
// ---------------------------------------------------------------- ветер
function windify(m, amt, hero) {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    s.uniforms.uT = U.time; s.uniforms.uH = U.hero;
    s.vertexShader = 'uniform float uT; uniform vec3 uH;\n' + s.vertexShader.replace('#include <project_vertex>', `
     vec4 mvPosition=vec4(transformed,1.);
     #ifdef USE_INSTANCING
      mvPosition=instanceMatrix*mvPosition; float wl=${hero ? 'max(0.,position.y)' : '.5'};
      float wv=sin(uT*1.7+mvPosition.x*.55+mvPosition.z*.8)+.5*sin(uT*3.9+mvPosition.x*1.9);
      mvPosition.x+=wv*wl*${amt.toFixed(3)}; mvPosition.y+=${hero ? '0.' : `cos(uT*2.3+mvPosition.x*1.3)*${(amt * .4).toFixed(3)}`};
      ${hero ? 'vec2 dh=mvPosition.xy-uH.xy; float pz=abs(mvPosition.z-uH.z); float b=smoothstep(1.1,.0,length(vec2(dh.x,pz*.8)))*smoothstep(1.6,.2,abs(dh.y)); mvPosition.x+=sign(dh.x+.001)*b*wl*.7; mvPosition.y-=b*wl*.45;' : ''}
     #endif
     mvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition;`);
  };
  return m;
}
function tuft(h, n, w, bend, R, spread = .16) {
  const p = [], c = [], id = [];
  for (let i = 0; i < n; i++) {
    const a = R() * 6.28, x = (R() - .5) * spread * 2, z = (R() - .5) * spread * 2, hh = h * R.r(.6, 1.1), bx = Math.cos(a) * bend * R.r(.4, 1.1), bz = Math.sin(a) * bend * .6, o = p.length / 3, wx = Math.cos(a + 1.5) * w, wz = Math.sin(a + 1.5) * w;
    p.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x - wx * .7 + bx * .35, hh * .55, z - wz * .7 + bz * .35, x + wx * .7 + bx * .35, hh * .55, z + wz * .7 + bz * .35, x + bx, hh, z + bz);
    for (const k of [.28, .28, .7, .7, 1.15]) c.push(k, k, k); id.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  const g = geo(p, c, id); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, .25); return g;
}
const grassM = windify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), .20, true);
const leafM = windify(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0 }), .07, false);
export const glowM = (c, k = 1.5) => new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(k) });
export class Inst { // копилка экземпляров
  constructor(g, m, o = {}) { this.g = g; this.m = m; this.l = []; this.o = o; }
  add(x, y, z, s = 1, ry = 0, c = null, rx = 0, rz = 0, sy = null) { this.l.push([x, y, z, s, ry, c, rx, rz, sy]); }
  build(grp, chunk = 26) {
    const by = new Map(); for (const e of this.l) { const k = Math.floor(e[0] / chunk); if (!by.has(k)) by.set(k, []); by.get(k).push(e); }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), V = new THREE.Vector3();
    for (const L of by.values()) {
      const im = new THREE.InstancedMesh(this.g, this.m, L.length);
      L.forEach((e, i) => { E.set(e[6], e[4], e[7]); Q.setFromEuler(E); S.set(e[3], e[8] ?? e[3], e[3]); V.set(e[0], e[1], e[2]); im.setMatrixAt(i, M.compose(V, Q, S)); if (e[5]) im.setColorAt(i, e[5]); });
      im.castShadow = !!this.o.cast; im.receiveShadow = !!this.o.recv; im.computeBoundingSphere(); im.boundingSphere.radius += 1; grp.add(im);
    }
  }
}
// ---------------------------------------------------------------- ветви и деревья
function tubeGeo(pts, rad, seg, col, colTip) {
  const p = [], c = [], id = [], up = new THREE.Vector3(0, 0, 1), T = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), q = new THREE.Color();
  pts.forEach((v, i) => {
    T.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize(); X.crossVectors(up, T); if (X.lengthSq() < .01) X.set(1, 0, 0); X.normalize(); Z.crossVectors(T, X);
    for (let k = 0; k < seg; k++) { const a = k / seg * 6.283, r = rad[i] * (1 + .18 * Math.sin(k * 2.4 + i * 1.7)); p.push(v.x + (X.x * Math.cos(a) + Z.x * Math.sin(a)) * r, v.y + (X.y * Math.cos(a) + Z.y * Math.sin(a)) * r, v.z + (X.z * Math.cos(a) + Z.z * Math.sin(a)) * r); q.copy(col).lerp(colTip || col, i / (pts.length - 1)).multiplyScalar(.75 + .5 * hash(k, i)); c.push(q.r, q.g, q.b); }
  });
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; id.push(a, b, a + seg, b, b + seg, a + seg); }
  return flat(geo(p, c, id));
}
export function makeTree(seed, o) { // → {trunk, leaves:[[x,y,z,s]]}
  const R = RNG(seed), parts = [], leaves = [], col = C(o.trunk), tip = C(o.trunk).lerp(C(o.leaf[0]), .12), H = o.h ?? 4.5;
  function br(p, d, len, r, lv) {
    const n = 5, pts = [p.clone()], rad = [r]; let q = p.clone(), dir = d.clone();
    for (let i = 1; i <= n; i++) { dir.x += R.r(-.28, .28) + (o.lean || 0) * .12; dir.z += R.r(-.22, .22); dir.y += lv ? R.r(-.12, .2) : R.r(-.02, .12); dir.normalize(); q = q.clone().addScaledVector(dir, len / n); pts.push(q); rad.push(r * (1 - .62 * i / n)); }
    if (lv === 0) { rad[0] *= 1.7; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + R(), e = new THREE.Vector3(Math.cos(a) * r * 3.4, -.12, Math.sin(a) * r * 2.6); parts.push(tubeGeo([p.clone().add(new THREE.Vector3(0, r * 1.6, 0)), p.clone().addScaledVector(e, .5).add(new THREE.Vector3(0, r * .35, 0)), p.clone().add(e)], [r * .7, r * .45, r * .08], 5, col)); } }
    parts.push(tubeGeo(pts, rad, lv === 0 ? 8 : 5, col, tip));
    if (lv >= 1) for (let i = 2; i <= n; i++) clump(pts[i], lv === 1 ? .8 : .62);
    if (lv < 2) { const m = lv === 0 ? 5 : 3; for (let k = 0; k < m; k++) { const i = lv === 0 ? 2 + (k % 4) : 2 + k; const a = lv === 0 ? k / m * 6.28 + R.r(-.5, .5) : R() * 6.28; br(pts[Math.min(n, i)].clone(), new THREE.Vector3(Math.cos(a) * 1.0, R.r(.15, .7), Math.sin(a) * .75).normalize(), len * R.r(.45, .7), rad[Math.min(n, i)] * .72, lv + 1); } }
  }
  function clump(p, s) { const n = Math.round((o.dens ?? 1) * 11); for (let i = 0; i < n; i++) { const a = R() * 6.28, b = R() * 3.14, r = s * Math.pow(R(), .5) * (H / 4.5); const y = Math.cos(b) * r * .62; leaves.push([p.x + Math.sin(b) * Math.cos(a) * r, p.y + y, p.z + Math.sin(b) * Math.sin(a) * r, R.r(.7, 1.3), y / r]); } }
  br(new THREE.Vector3(0, -.1, 0), new THREE.Vector3(R.r(-.2, .2), 1, 0), H * .62, H * .055, 0);
  return { trunk: mergeGeometries(parts), leaves };
}
const leafG = (() => { const g = geo([0, 0, 0, -.13, .16, .03, .13, .16, .03, 0, .36, -.02], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [0, 2, 1, 1, 2, 3]); g.deleteAttribute('color'); const N = g.attributes.normal; for (let i = 0; i < 4; i++) N.setXYZ(i, 0, .8, .6); return g; })();
// ---------------------------------------------------------------- мелкие формы
function rock(R, s, col, sq = 1) { const g = new THREE.IcosahedronGeometry(s, 1), p = g.attributes.position; const key = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); key[k] ??= .72 + R() * .5; p.setXYZ(i, p.getX(i) * key[k], p.getY(i) * key[k] * sq, p.getZ(i) * key[k]); } paint(g, col, R); g.computeVertexNormals(); g.deleteAttribute('uv'); return g; }
function paint(g, col, R, j = .25) { if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, a = new Float32Array(n * 3), q = new THREE.Color(); for (let i = 0; i < n; i += 3) { q.copy(col).multiplyScalar(1 - j + R() * j * 2); for (let k = 0; k < 3; k++) q.toArray(a, (i + k) * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g; }
function box(w, h, d, x, y, z, col, R, jit = .06, rz = 0) { let g = new THREE.BoxGeometry(w, h, d, 2, Math.max(1, Math.round(h / .8)), 1).toNonIndexed(); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i); p.setXYZ(i, a + (hash(a * 9 + x, b * 7 + c) - .5) * jit * 2, b + (hash(b * 5 + x, a * 3 + c) - .5) * jit * 2, c + (hash(c * 5 + y, b * 3 + a) - .5) * jit * 2); } g.rotateZ(rz); g.translate(x, y, z); return paint(g, col, R); }
function mushroom(R, cap, stem, glow) { const a = paint(new THREE.CylinderGeometry(.05, .09, .5, 6).translate(0, .25, 0), C(stem), R, .1), b = paint(new THREE.SphereGeometry(.3, 8, 5, 0, 6.28, 0, 1.6).scale(1, .75, 1).translate(0, .42, 0), C(cap), R, .12); return mergeGeometries([a, b]); }
function spiralPts(r, n = 26) { const a = []; for (let i = 0; i < n; i++) { const t = i / n; a.push(new THREE.Vector3(Math.cos(t * 13) * r * (1 - t * .85), Math.sin(t * 13) * r * (1 - t * .85), 0)); } return a; }
// ---------------------------------------------------------------- сборка уровня

// ================================================================ набор природы Quaternius (CC0)
export const KIT = {};
export function setKit(root) {
  for (const n of root.children) { const parts = []; n.updateMatrixWorld(true); n.traverse(o => { if (o.isMesh) { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); parts.push({ g, m: o.material }); } }); if (parts.length) KIT[n.name] = parts; }
}
const KITS = {
  fire: { trees: [['DeadTree_1', .42], ['DeadTree_2', .38], ['DeadTree_3', .34], ['DeadTree_4', .34]], bush: [], plants: [['Fern_1', 1]], flowers: [], grass: [['Grass_Common_Short', .5], ['Grass_Common_Tall', .4]], clover: [['Grass_Common_Short', .35]], grassN: .45 },
  steppe: { trees: [['TwistedTree_1', .36], ['TwistedTree_3', .34], ['CommonTree_1', .7], ['CommonTree_5', .72]], bush: [['Bush_Common', .7], ['Bush_Common_Flowers', .7]], plants: [['Plant_1', .9], ['Fern_1', .8]], flowers: [['Flower_3_Group', .34], ['Flower_4_Group', .3]], grass: [['Grass_Wispy_Tall', .5], ['Grass_Wispy_Short', .55]], grassN: 1.3 },
  urum: { trees: [['CommonTree_2', .68], ['CommonTree_3', .55], ['TwistedTree_2', .32], ['CommonTree_4', .55]], bush: [['Bush_Common_Flowers', .75], ['Bush_Common', .7]], plants: [['Clover_1', .8], ['Plant_7', 1]], flowers: [['Flower_4_Group', .32], ['Flower_3_Group', .34]], grass: [['Grass_Common_Tall', .45], ['Grass_Wispy_Short', .5]], grassN: 1 },
  lair: { trees: [['Pine_1', .62], ['Pine_3', .6], ['DeadTree_2', .36], ['DeadTree_4', .32]], bush: [['Plant_1_Big', .7]], plants: [['Fern_1', 1.1], ['Plant_7_Big', .9]], flowers: [], grass: [['Grass_Common_Tall', .45], ['Grass_Common_Short', .5]], clover: [['Fern_1', .5]], grassN: .8 },
  tree: { trees: [['TwistedTree_4', .34], ['TwistedTree_5', .36], ['CommonTree_1', .7], ['CommonTree_2', .68]], bush: [['Bush_Common_Flowers', .75]], plants: [['Clover_2', .8], ['Plant_7', 1]], flowers: [['Flower_3_Group', .36], ['Flower_4_Group', .34]], grass: [['Grass_Wispy_Tall', .5], ['Grass_Common_Short', .55]], grassN: 1.4 },
};
const _km = new Map();
function kitMat(src, th, kind) {
  const key = src.uuid + th.name + kind; if (_km.has(key)) return _km.get(key);
  const nm = src.name || '', leaf = /Leaves|Leaf|Grass/.test(nm), flower = /Flower/.test(nm), bark = /Bark/.test(nm), rockm = /Rock/.test(nm), mush = /Mushroom/.test(nm);
  const m = new THREE.MeshStandardMaterial({ map: src.map, alphaTest: src.alphaTest || (leaf || flower ? .45 : 0), transparent: false, side: leaf || flower ? THREE.DoubleSide : THREE.FrontSide, roughness: .9, metalness: 0 });
  const tint = new THREE.Color(leaf ? (kind === 'grass' ? th.grass[1] : th.leaf[0]) : bark ? th.trunk : rockm ? th.rock : '#ffffff'), tk = leaf ? .82 : bark ? .45 : rockm ? .55 : 0;
  if (mush && (th.liquid === 'lava' || th.liquid === 'acid')) { m.emissive = new THREE.Color(th.flower[0]); m.emissiveIntensity = .7; m.emissiveMap = src.map; }
  const amp = kind === 'tree' ? .018 : kind === 'grass' || kind === 'flower' ? .12 : kind === 'bush' ? .05 : 0;
  m.onBeforeCompile = s => {
    s.uniforms.uT = U.time; s.uniforms.uH = U.hero; s.uniforms.uTint = { value: tint }; s.uniforms.uTk = { value: tk };
    s.fragmentShader = 'uniform vec3 uTint; uniform float uTk;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float lumi=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(diffuseColor.rgb,uTint*(lumi*1.7+.06),uTk);' + (leaf || flower ? '' : ''))
      .replace('#include <normal_fragment_begin>', leaf || flower ? 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' : '#include <normal_fragment_begin>');
    if (amp) s.vertexShader = 'uniform float uT; uniform vec3 uH;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition=vec4(transformed,1.);
      #ifdef USE_INSTANCING
       mvPosition=instanceMatrix*mvPosition;
      #endif
      float wl=max(0.,position.y); float wv=sin(uT*1.6+mvPosition.x*.5+mvPosition.z*.7)+.5*sin(uT*3.7+mvPosition.x*1.7);
      mvPosition.x+=wv*wl*${amp.toFixed(3)}; mvPosition.z+=cos(uT*1.3+mvPosition.x*.8)*wl*${(amp * .5).toFixed(3)};
      ${kind === 'grass' ? 'vec2 dh=mvPosition.xy-uH.xy; float b=smoothstep(1.1,0.,length(vec2(dh.x,(mvPosition.z-uH.z)*.8)))*smoothstep(1.6,.2,abs(dh.y)); mvPosition.x+=sign(dh.x+.001)*b*wl*.5;' : ''}
      mvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition;`);
  };
  _km.set(key, m); return m;
}
export class KitInst { // экземпляры модели из набора, по кускам уровня
  constructor(name, th, kind, o = {}) { this.parts = KIT[name] || []; this.th = th; this.kind = kind; this.l = []; this.o = o; }
  add(x, y, z, s, ry, c) { this.l.push([x, y, z, s, ry, c]); }
  build(grp, chunk = 60) {
    if (!this.parts.length || !this.l.length) return; const by = new Map(); for (const e of this.l) { const k = Math.floor(e[0] / chunk); if (!by.has(k)) by.set(k, []); by.get(k).push(e); }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    for (const L of by.values()) for (const p of this.parts) {
      const im = new THREE.InstancedMesh(p.g, kitMat(p.m, this.th, this.kind), L.length);
      L.forEach((e, i) => { Q.setFromAxisAngle(Y, e[4]); S.setScalar(e[3]); V.set(e[0], e[1], e[2]); im.setMatrixAt(i, M.compose(V, Q, S)); if (e[5]) im.setColorAt(i, e[5]); });
      im.castShadow = !!this.o.cast; im.receiveShadow = true; im.computeBoundingSphere(); grp.add(im);
    }
  }
}
export function buildNature(grp, th, pieces, seed, high) {
  const R = RNG(seed), inst = {}, rk = C(th.rock).multiplyScalar(1.25), rk2 = C(th.rock2), q = new THREE.Color(), k = high ? 1 : .55;
  const gc0 = C(th.grass[0]), gc1 = C(th.grass[1]);
  inst.grass = new Inst(tuft(.5, 6, .032, .2, R), grassM, { recv: true }); inst.tall = new Inst(tuft(.95, 5, .03, .34, R), grassM); inst.moss = new Inst(tuft(.2, 7, .05, .16, R, .24), grassM, { recv: true });
  // пушистые колоски степи
  const reed = mergeGeometries([tuft(1.05, 4, .018, .28, R, .1), ...[0, 1, 2].map(i => { const g = new THREE.SphereGeometry(.07, 5, 4).scale(1, 2.2, 1).translate(-.1 + i * .12, 1.0 + i * .08, i * .05); paint(g, C('#ffffff'), R, .1); const h = g.toNonIndexed(); h.deleteAttribute('uv'); const c = new Float32Array(h.attributes.position.count * 3).fill(1.2); h.setAttribute('color', new THREE.BufferAttribute(c, 3)); h.computeVertexNormals(); return h; })].map(g => { const h = g.index ? g.toNonIndexed() : g; h.deleteAttribute('uv'); return h; }));
  inst.reed = new Inst(reed, grassM);
  // цветы
  const petals = []; for (let i = 0; i < 5; i++) { const g = geo([0, 0, 0, -.06, .02, .09, .06, .02, .09, 0, .05, .17], new Array(12).fill(1.1), [0, 1, 2, 1, 3, 2]); g.rotateY(i * 1.256); g.translate(0, .42, 0); petals.push(g); }
  const stem = geo([-.012, 0, 0, .012, 0, 0, 0, .42, 0], [.1, .22, .08, .1, .22, .08, .2, .4, .1], [0, 1, 2]);
  inst.flower = new Inst(mergeGeometries([...petals, stem]), grassM);
  inst.mush = new Inst(mushroom(R, '#ffffff', '#cfc0b0'), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, emissive: C(th.flower[0]), emissiveIntensity: th.liquid === 'lava' || th.liquid === 'acid' ? .75 : .35 }));
  const rockGs = [0, 1, 2].map(() => rock(R, .5, rk, .75)); inst.rocks = rockGs.map(g => new Inst(g, rockMat, { cast: true, recv: true }));
  const vine = (() => { const a = []; for (let i = 0; i < 9; i++) { const g = leafG.clone(); g.scale(.8, .8, .8); g.rotateX(2.6); g.rotateY(i * 2.1); g.translate(Math.sin(i * .9) * .05, -i * .2, 0); const N = g.attributes.normal; for (let q = 0; q < N.count; q++) N.setXYZ(q, 0, .7, .7); a.push(g); } return mergeGeometries(a); })();
  inst.vine = new Inst(vine, leafM); inst.leaf = new Inst(leafG, leafM, { cast: high }); const lc = th.leaf.map(C);
  const trunks = [], trees = [0, 1, 2, 3].map(i => makeTree(seed * 7 + i, { trunk: th.trunk, leaf: th.leaf, h: [4.2, 5.4, 3.4, 6.6][i], lean: [.4, -.3, .6, 0][i], dens: (th.name === 'fire' ? .28 : 1) * (high ? 2.1 : .8) }));
  const tInst = trees.map(t => new Inst(t.trunk, rockMat, { cast: true, recv: true }));
  const bushes = [];
  function tree(x, y, z, s, vi, fade = 1) {
    const t = trees[vi], ry = R() * 6.28, c = Math.cos(ry), sn = Math.sin(ry), base = R.pick(lc); tInst[vi].add(x, y, z, s, ry);
    for (const l of t.leaves) { const lx = l[0] * s, lz = l[2] * s; q.copy(base).lerp(R.pick(lc), .35).multiplyScalar((.55 + .5 * (l[4] * .5 + .5)) * (.8 + R() * .4)); inst.leaf.add(x + lx * c + lz * sn, y + l[1] * s, z - lx * sn + lz * c, l[3] * s * .72 * (high ? 1 : 1.6), R() * 6.28, q.clone(), R.r(-1.2, 1.2), R.r(-.8, .8)); }
  }
  function bush(x, y, z, s) { const base = R.pick(lc); for (let i = 0; i < 46 * k; i++) { const a = R() * 6.28, r = s * Math.sqrt(R()), h = R(); q.copy(base).multiplyScalar(.3 + h * .6).lerp(gc1, .3); inst.leaf.add(x + Math.cos(a) * r, y + h * s * .9 * (1 - r / s * .5), z + Math.sin(a) * r * .7, R.r(.7, 1.2), R() * 6.28, q.clone(), R.r(-1, 1), R.r(-1, 1)); } }
  const decor = []; // одиночная геометрия
  const KS = KITS[th.name], useKit = !!(KS && KIT[KS.trees[0][0]]), kt = useKit ? KS.trees.map(([n, s]) => [new KitInst(n, th, 'tree', { cast: true }), s]) : [], kb = useKit ? KS.bush.map(([n, s]) => [new KitInst(n, th, 'bush', { cast: true }), s]) : [], kp = useKit ? KS.plants.map(([n, s]) => [new KitInst(n, th, 'bush'), s]) : [], kf = useKit ? KS.flowers.map(([n, s]) => [new KitInst(n, th, 'flower'), s]) : [], kg = useKit ? KS.grass.map(([n, s]) => [new KitInst(n, th, 'grass'), s]) : [], kc = useKit ? (KS.clover || [['Clover_1', .55], ['Clover_2', .5]]).map(([n, s]) => [new KitInst(n, th, 'grass'), s]) : [], km2 = useKit ? [['Mushroom_Common', .9], ['Mushroom_Laetiporus', .5]].map(([n, s]) => [new KitInst(n, th, 'mush'), s]) : [], kr = useKit ? [['Rock_Medium_1', .3], ['Rock_Medium_2', .35], ['Rock_Medium_3', .28], ['Pebble_Round_1', 1], ['Pebble_Round_3', 1], ['Pebble_Square_2', 1]].map(([n, s]) => [new KitInst(n, th, 'rock', { cast: true }), s]) : [];
  const kadd = (L, x, y, z, sc) => { if (!L.length) return; const [ki, s] = R.pick(L); ki.add(x, y, z, s * sc, R() * 6.28, null); };
  const { st, sg, tint } = sprSet(th, .05), fogC = C(th.fog);
  const stree = (x, y, z, h) => st.add(x, y, z, h, st.pick(R, TW[th.name]), tint.clone().lerp(fogC, Math.min(.45, Math.max(0, (-z - 2.4) * .08))), R() < .5);
  // на склоне ровный низ картинки висел над землёй: утапливаем по уклону, уменьшаем, на крутизне не ставим
  let curY = null; const slopeAt = x => curY ? Math.abs(curY(x + .45) - curY(x - .45)) / .9 : 0;
  const sgrass = (x, y, z, h) => { const sl = slopeAt(x); if (sl > 1.05) return; if (sl > .12) { h *= 1 - Math.min(.45, sl * .45); y -= sl * h * .5 + .04; } sg.add(x, y, z, h, sg.pick(R, GW[th.name]), tint.clone().multiplyScalar(R.r(.86, 1.04)), R() < .5); };
  for (const p of pieces) {
    const g = terrain(p.top, { ...p, th }); p.mesh = new THREE.Mesh(g, p.mat || rockMat); p.mesh.castShadow = p.mesh.receiveShadow = true; if (p.parent) p.parent.add(p.mesh); else grp.add(p.mesh);
    if (p.bare) continue;
    const Y = x => { const t = p.top; for (let i = 0; i < t.length - 1; i++) if (x <= t[i + 1][0]) { const u = (x - t[i][0]) / (t[i + 1][0] - t[i][0]); return t[i][1] + (t[i + 1][1] - t[i][1]) * u; } return t[t.length - 1][1]; };
    curY = Y; const x0 = p.top[0][0] + .15, x1 = p.top[p.top.length - 1][0] - .15, W = x1 - x0, zb = (p.zb ?? -4.6) * .9, zf = (p.zf ?? 2.2) * .68;
    const gy = (x, z) => Y(x) - .03 + (z < -2.4 && !p.taper ? .05 : 0) - (z > 1.1 ? .06 : 0);
    if (!useKit) for (let i = 0; i < W * 15 * th.grassN * k; i++) { const x = R.r(x0, x1), z = R.r(zb, zf), m = noise(x * .4, z * .5 + seed); q.copy(gc0).lerp(gc1, Math.min(1, m * 1.25 + R() * .2)); if (m > .25) inst.grass.add(x, gy(x, z), z, R.r(.55, 1.05) * (.6 + m * .6) * (Math.abs(z) < .7 ? .62 : 1), R() * 6.28, q.clone()); }
    for (let i = 0; i < W * 5 * k * (sg ? .25 : 1); i++) { const x = R.r(x0, x1), z = R() < .5 ? R.r(.8, zf) : R.r(zb, zf); q.copy(gc0).lerp(gc1, R() * .7); inst.moss.add(x, gy(x, z), z, R.r(.7, 1.5), R() * 6.28, q.clone()); }
    if (!useKit) for (let i = 0; i < W * 1.8 * th.grassN * k; i++) { const x = R.r(x0, x1), z = R() < .25 ? R.r(1.0, zf) : R.r(zb, -1.2); q.copy(gc0).lerp(gc1, R.r(.4, 1)); (th.name === 'steppe' && R() < .35 ? inst.reed : inst.tall).add(x, gy(x, z), z, R.r(.7, 1.3) * (z > 0 ? .6 : 1), R() * 6.28, q.clone()); }
    if (!useKit) for (let i = 0; i < W * 1.5 * (th.grassN > .5 ? 1 : .25) * k; i++) { const x = R.r(x0, x1), z = R() < .35 ? R.r(.7, zf) : R.r(zb, -.8); if (noise(x * .7, 40) > .45) inst.flower.add(x, gy(x, z), z, R.r(.6, 1.1), R() * 6.28, C(R.pick(th.flower))); }
    if (useKit) { for (let i = 0; i < W * .25; i++) { const x = R.r(x0, x1), z = R() < .3 ? R.r(1.1, zf) : R.r(zb, -1.2); kadd(km2, x, gy(x, z), z, R.r(.7, 1.3)); } for (let i = 0; i < W * .35; i++) { const x = R.r(x0, x1), z = R() < .25 ? R.r(1.2, zf) : R.r(zb, -1.5); kadd(kr, x, gy(x, z) - .05, z, R.r(.6, z > 0 ? 1 : 2)); } for (let i = 0; i < W * 4.2 * KS.grassN * (high ? 1 : .55); i++) { const x = R.r(x0, x1), z = R() < .55 ? R.r(-1.4, zf) : R.r(zb, -1.4); if (sg) { if (R() < .3) sgrass(x, gy(x, z) - .05, z, z > 0 ? R.r(.38, .68) : R.r(.55, 1.05) * (z < -1.4 ? 1.25 : 1)); } else kadd(kg, x, gy(x, z), z, R.r(.75, 1.25) * (z > .4 ? .72 : 1)); }
      if (sg) for (let i = 0; i < W * .9 * k; i++) { const x = R.r(x0, x1); sgrass(x, Y(x) - .12, (p.zf ?? 2.2) * R.r(.74, .92), R.r(.6, 1.1)); } for (let i = 0; i < W * .7 * KS.grassN * k; i++) { const x = R.r(x0, x1), z = R.r(zb, zf); kadd(kc, x, gy(x, z), z, R.r(.6, 1)); } for (let i = 0; i < W * .55 * k * (KS.flowers.length ? 1 : 0); i++) { const x = R.r(x0, x1), z = R() < .35 ? R.r(.6, zf) : R.r(zb, -1); kadd(kf, x, gy(x, z), z, R.r(.7, 1.2)); } for (let i = 0; i < W * .3 * k; i++) { const x = R.r(x0, x1), z = R() < .3 ? R.r(.8, zf) : R.r(zb, -1); kadd(kp, x + R.r(-1, 1), gy(x, z), z - .3, R.r(.6, 1.1)); } }
    else for (let i = 0; i < W * .35; i++) if (R() < .7) { const x = R.r(x0, x1), z = R() < .3 ? R.r(1.1, zf) : R.r(zb, -1.2), n = 1 + Math.floor(R() * 4); for (let j = 0; j < n; j++) inst.mush.add(x + R.r(-.4, .4), gy(x, z), z + R.r(-.3, .3), R.r(.35, 1.0) * (z > 0 ? .6 : 1), R() * 6, C(R.pick(th.flower)), R.r(-.2, .2), R.r(-.2, .2)); }
    if (!useKit) for (let i = 0; i < W * .4; i++) { const x = R.r(x0, x1), z = R() < .25 ? R.r(1.2, zf) : R.r(zb, -1.5); R.pick(inst.rocks).add(x, gy(x, z) + .02, z, R.r(.3, z > 0 ? .6 : 1.5), R() * 6, null, R.r(-.3, .3)); }
    if (useKit) { for (let i = 0; i < W * .22 * th.trees; i++) if (W > 5 && R() < .75) { const x = R.r(x0 + .6, x1 - .6), z = R.r(zb * .95, -2.6); if (st) stree(x, gy(x, z) - .15, z, R.r(3.8, 6.2)); else kadd(kt, x, gy(x, z) - .1, z, R.r(.8, 1.2)); } for (let i = 0; i < W * .22 * th.trees * k; i++) { const x = R.r(x0, x1), z = R.r(zb, -1.6); kadd(kb.length ? kb : kp, x, gy(x, z), z, R.r(.7, 1.2)); } if (p.taper && W > 2.6 && R() < .3 * th.trees) { const x = R.r(x0 + .5, x1 - .5); if (st) stree(x, Y(x) - .1, -1.0, R.r(2.2, 3)); else kadd(kt, x, Y((x0 + x1) / 2) - .05, -1.0, .45); } }
    else { for (let i = 0; i < W * .28 * th.trees; i++) if (W > 5 && R() < .75) { const x = R.r(x0 + .6, x1 - .6); tree(x, gy(x, -3), R.r(zb * .95, -2.5), R.r(.65, 1.15), Math.floor(R() * 4)); }
    for (let i = 0; i < W * .3 * th.trees * k; i++) { const x = R.r(x0, x1); bush(x, gy(x, -2), R.r(zb, -1.5), R.r(.4, .9)); } }
    if (!useKit && p.taper && W > 2.6 && R() < .38 * th.trees) tree(R.r(x0 + .5, x1 - .5), Y((x0 + x1) / 2) - .05, -1.0, R.r(.32, .5), 2);
    for (let i = 0; i < W * 11 * Math.max(.35, th.grassN) * k * (sg ? .3 : 1); i++) { const x = R.r(x0, x1); q.copy(gc0).lerp(gc1, R.r(.1, .75)); inst.moss.add(x, Y(x) - R.r(.06, .22), (p.zf ?? 2.2) * R.r(.74, 1.0), R.r(.8, 1.7), R() * 6.28, q.clone(), R.r(.3, 1.1)); }
    // свисающие лозы
    for (let i = 0; i < W * (p.taper ? 1.8 : 1.1) * (th.name === 'fire' ? .3 : 1); i++) { const x = R.r(x0, x1); q.copy(gc0).lerp(gc1, R.r(.1, .7)); inst.vine.add(x, Y(x) - R.r(.1, .4), (p.zf ?? 2.2) * .94 + R.r(-.15, .2), R.r(.5, 1.2), R() * 6.28, q.clone()); }
  }
  for (const v of Object.values(inst)) Array.isArray(v) ? v.forEach(i => i.build(grp)) : v.build(grp); tInst.forEach(i => i.build(grp));
  for (const L of [kt, kb, kp, kf, kg, kc, km2, kr]) for (const [ki] of L) ki.build(grp);
  st?.build(grp); sg?.build(grp);
  return { R, tree };
}
// ---------------------------------------------------------------- особые украшения
export function makeDeco(kind, x, y, z, th, R) {
  const g = new THREE.Group(); g.position.set(x, y, z); const rk = C(th.rock).multiplyScalar(1.5), A = [], lights = [];
  const add = (ge, m = rockMat) => { const o = new THREE.Mesh(ge, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  if (kind === 'balbal' || kind === 'check') { // каменное изваяние-балбал
    A.push(box(.9, 2.2, .6, 0, 1.05, 0, rk, R, .1), box(.62, .7, .5, 0, 2.45, 0, rk, R, .08), box(.8, .16, .56, 0, 2.72, .02, rk, R, .04), box(.14, .3, .16, 0, 2.42, .28, rk, R, .02), box(.95, .18, .66, 0, 1.2, 0, rk.clone().multiplyScalar(.8), R, .05));
    add(mergeGeometries(A)); const s = tubeGeo(spiralPts(.26), new Array(26).fill(.028), 4, C('#fff')); const gm = glowM(th.rays, kind === 'check' ? .25 : 1.3); const m = new THREE.Mesh(s, gm); m.position.set(0, .68, .36); g.add(m); g.userData.glow = gm;
    for (const q of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.12, .04, .05), gm); e.position.set(q * .15, 2.5, .27); g.add(e); }
  } else if (kind === 'arch') {
    A.push(box(1.1, 5, 1.2, -2.6, 2.4, 0, rk, R, .12), box(1.1, 4.2, 1.2, 2.6, 2.0, 0, rk, R, .12), box(1.4, .5, 1.5, -2.6, 5, 0, rk, R, .08), box(1.4, .5, 1.5, 2.6, 4.3, 0, rk, R, .08));
    for (let i = 0; i < 7; i++) { const a = Math.PI * (i + .5) / 7; if (i !== 5) A.push(box(.95, .8, 1.1, Math.cos(a) * 2.6, 5 + Math.sin(a) * 1.5, 0, rk, R, .1, a - 1.57)); }
    add(mergeGeometries(A)); banner(g, -2.6, 4.4, .75, R);
  } else if (kind === 'yurt') {
    const w = C('#e6ded0'), red = C('#8f231f'); const wall = paint(new THREE.CylinderGeometry(2.3, 2.3, 1.7, 18, 1, true).translate(0, .85, 0), w, R, .05), roof = paint(new THREE.CylinderGeometry(.5, 2.45, 1.4, 18, 1, true).translate(0, 2.35, 0), w, R, .06), band = paint(new THREE.CylinderGeometry(2.33, 2.33, .3, 18, 1, true).translate(0, 1.45, 0), red, R, .06), b2 = paint(new THREE.CylinderGeometry(2.33, 2.33, .16, 18, 1, true).translate(0, .4, 0), red, R, .06), cap = paint(new THREE.CylinderGeometry(.3, .55, .22, 14).translate(0, 3.1, 0), C('#6b452a'), R, .05), door = box(.9, 1.4, .1, 0, .7, 2.28, C('#6b2a20'), R, .02);
    add(mergeGeometries([wall, roof, band, b2, cap, door].map(q => { const n = q.index ? q.toNonIndexed() : q; n.deleteAttribute('uv'); return n; })), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .9, side: THREE.DoubleSide })); const l = new THREE.Mesh(new THREE.PlaneGeometry(.6, 1.1), glowM('#ffb45a', 1.3)); l.position.set(0, .62, 2.36); g.add(l); lights.push({ x, y: y + 1.2, z: z + 3, color: '#ffb45a', i: 12 });
  } else if (kind === 'chain') { for (let i = 0; i < 12; i++) { const o = new THREE.TorusGeometry(.22, .06, 5, 8); o.rotateY(i % 2 ? 1.57 : 0); o.translate(0, 7 - i * .36, 0); A.push(paint(o, C('#2b3432'), R, .2)); } add(mergeGeometries(A)); }
  return { g, lights };
}
export function banner(g, x, y, z, R) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.8, 2, 1, 8), bannerM()); m.position.set(x, y - 1, z); g.add(m);
}
let _bm; function bannerM() { if (_bm) return _bm; _bm = new THREE.MeshLambertMaterial({ map: atlas(), side: THREE.DoubleSide }); _bm.onBeforeCompile = s => { s.uniforms.uT = U.time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; float k=(1.-uv.y); transformed.z+=sin(uT*2.2+k*4.)*.18*k; transformed.x+=sin(uT*1.6+k*3.)*.10*k;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv=vec2(uv.y*.5,.127+(1.-uv.x)*.215);'); }; return _bm; }
let _at; export function atlas() { if (!_at) { _at = new THREE.TextureLoader().load('assets/atlas.png'); _at.flipY = false; _at.wrapS = THREE.RepeatWrapping; _at.colorSpace = THREE.SRGBColorSpace; _at.anisotropy = 4; } return _at; }
// ---------------------------------------------------------------- жидкости
// рисованные текстуры жидкостей: assets/liq_water.jpg, assets/liq_lava.jpg (пока не загрузились — серый)
const LQ = {}; function liqTex(n) { if (!LQ[n]) { const u = LQ[n] = { value: new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1) }; u.value.needsUpdate = true; new THREE.TextureLoader().load(`assets/liq_${n}.jpg`, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; u.value = t; }, undefined, () => {}); } return LQ[n]; }
export function makeLiquid(x0, x1, y, kind, bottom = 14) {
  // [светлый, пена/кромка, глубина, яркость, своя текстура (1) или тонированная водная (0), скорость течения]
  const K = { lava: ['#ff5a10', '#ffd05a', '#5a1003', 1.55, 1, .018], acid: ['#1c8a4a', '#c8ff7a', '#03281a', 1.0, 0, .03], water: ['#1d5f9a', '#c8f0ff', '#0a2a50', .95, 1, .035], mist: ['#c7a6dc', '#fff0e0', '#8a74b8', .65, 0, .02] }[kind], W = x1 - x0 + 3;
  const m = new THREE.ShaderMaterial({
    uniforms: { t: U.time, a: { value: C(K[0]) }, b: { value: C(K[1]) }, d: { value: C(K[2]) }, g: { value: K[3] }, own: { value: K[4] }, fl: { value: K[5] }, H: { value: bottom }, tx: liqTex(kind === 'lava' ? 'lava' : 'water') }, transparent: kind === 'mist', side: THREE.DoubleSide,
    vertexShader: 'varying vec3 w; varying vec3 l; uniform float t; void main(){ vec3 p=position; l=position; vec4 q=modelMatrix*vec4(p,1.); if(p.y>-.01) q.y+=sin(q.x*.9+t*1.4)*.10+sin(q.x*2.1-t*1.9+q.z)*.05; w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: `varying vec3 w,l; uniform float t,g,H,own,fl; uniform vec3 a,b,d; uniform sampler2D tx;
    vec3 smp(vec2 q){ vec3 s=texture2D(tx,q).rgb; float L=dot(s,vec3(.3,.59,.11)); return mix(mix(a,b,smoothstep(.15,.9,L)), s, own); }
    void main(){ float k=clamp(-l.y/H,0.,1.); bool top=l.y>-.01; vec2 q=top?vec2(w.x,w.z*1.6)*.13:vec2(w.x*.13,w.y*.11);
     vec3 c=mix(smp(q+vec2(t*fl,t*fl*.4)), smp(q*1.63+vec2(-t*fl*.7,t*fl*.55)+.37), .42);
     ${kind === 'lava' ? 'c*=1.+.22*sin(t*1.3+w.x*.45)+.12*sin(t*2.7-w.x*1.1);' : ''}
     c=mix(c,d,pow(k,.6)*.92); float e=smoothstep(-.3,0.,l.y)*step(l.y,-.005); c=mix(c,b,e*.65);
     gl_FragColor=vec4(c*g,${kind === 'mist' ? '.55*(1.-k)' : '1.'}); }`
  });
  const top = new THREE.PlaneGeometry(W, 9, Math.ceil(W), 4).rotateX(-Math.PI / 2).translate(0, 0, -1.6), fr = new THREE.PlaneGeometry(W, bottom, Math.ceil(W), 8).translate(0, -bottom / 2 - .02, 2.0); const M = new THREE.Mesh(mergeGeometries([top, fr]), m); M.position.set((x0 + x1) / 2, y, 0); M.frustumCulled = false; return M;
}
export function makeFall(x, y, z, h, w, kind, gk = 1) { // лава/водопад на фоне
  const K = { lava: ['#ff4a0a', '#ffd870', 1.5], acid: ['#17a050', '#c8ff7a', 1.1], water: ['#6ab8f0', '#f4fbff', .8], mist: ['#d8c8f0', '#ffffff', .8] }[kind];
  const m = new THREE.ShaderMaterial({ uniforms: { t: U.time, a: { value: C(K[0]) }, b: { value: C(K[1]) }, g: { value: K[2] * gk } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v; uniform float t,g; uniform vec3 a,b; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ float s=n(vec2(v.x*9.,v.y*${(h * .5).toFixed(1)}+t*2.2))*.6+n(vec2(v.x*22.,v.y*${(h * .9).toFixed(1)}+t*3.6))*.4; float e=smoothstep(0.,.22,v.x)*smoothstep(1.,.78,v.x); gl_FragColor=vec4(mix(a,b,smoothstep(.45,.8,s))*g,e*(.55+s*.6)*smoothstep(0.,.1,v.y)*smoothstep(1.,.88,v.y)); }` });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y - h / 2, z); return o;
}
// ---------------------------------------------------------------- дальний фон
export const BGS = ['fire', 'steppe', 'urum', 'lair', 'tree']; // нарисованные фоны assets/bg_<тема>.jpg
export function buildBackdrop(scene, grp, th, n, bounds, seed, high) {
  const R = RNG(seed + 99);
  // небо
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { t: U.time, a: { value: C(th.bg[0]) }, b: { value: C(th.bg[1]) }, c: { value: C(th.bg[2]) }, r: { value: C(th.rays) }, off: { value: new THREE.Vector2() }, asp: { value: 1.7 }, map: { value: null }, mk: { value: 0 } }, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,.9999,1.);}',
    fragmentShader: `varying vec2 v; uniform float t,asp,mk; uniform vec3 a,b,c,r; uniform vec2 off; uniform sampler2D map; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;}
    void main(){ vec2 p=vec2((v.x-.5)*asp,v.y); float y=v.y+off.y*.004; vec3 k=mix(c,b,smoothstep(.05,.48,y)); k=mix(k,a,smoothstep(.45,1.05,y));
     float g=exp(-length((p-vec2(.22-off.x*.0006,.62))*vec2(1.,1.25))*3.1); k+=r*g*.4;
     float cl=fb(vec2(p.x*1.6+off.x*.006+t*.008,p.y*3.4)); k=mix(k,mix(b,c,.75),smoothstep(.45,.85,cl)*.5*(1.-mk));
     if(mk>0.){ vec2 q=vec2(.5+(v.x-.5)*asp*.8/1.5+off.x*.0016, clamp(.12+v.y*.8+off.y*.0012,.002,.998)); k=mix(k,texture2D(map,q).rgb,mk); }
     float an=atan(p.x-.22+off.x*.0006,1.1-p.y); float ry=n(vec2(an*14.+t*.05,1.))*n(vec2(an*31.-t*.04,4.)); k+=r*ry*.15*smoothstep(0.,.9,p.y);
     gl_FragColor=vec4(k,1.);} ` }));
  sky.frustumCulled = false; sky.renderOrder = -10; grp.add(sky);
  const painted = BGS.includes(th.name); if (painted) new THREE.TextureLoader().load(`assets/bg_${th.name}.jpg`, tx => { tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.MirroredRepeatWrapping; tx.anisotropy = 4; sky.material.uniforms.map.value = tx; const t0 = performance.now(), f = () => { const k = Math.min(1, (performance.now() - t0) / 900); sky.material.uniforms.mk.value = k * .96; if (k < 1) requestAnimationFrame(f); }; f(); });
  const [bx0, bx1, by0, by1] = bounds, W = bx1 - bx0;
  const mat = stoneify(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), .75);
  const fogC = C(th.fog), dark = C(th.rock2), mid = C(th.rock);
  function ridge(z, base, amp, fr, col, snow) { // гряда
    const s = (-z + 19) * .95, x0 = bx0 - s, x1 = bx1 + s, nx = Math.ceil((x1 - x0) / (2.2 + -z * .05)), p = [], c = [], id = [], rows = 5, q = new THREE.Color();
    for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx; let h = Math.pow(noise(x * fr + z, 1), 1.4) * amp + noise(x * fr * 3.1, z) * amp * .3; const pk = base(x) + h; for (let j = 0; j <= rows; j++) { const t = j / rows, n2 = hash(i, j + z); p.push(x + (n2 - .5) * 2.2, pk - t * t * 70 - (j ? n2 * 1.5 : 0), z + t * (8 - z * .12) * .8 + (n2 - .5) * 3); q.copy(col).multiplyScalar(.75 + n2 * .5); if (snow && t < .35) q.lerp(C(snow), (.8 - t * 1.6) * (n2 > .25 ? 1 : .25)); c.push(q.r, q.g, q.b); } }
    for (let i = 0; i < nx; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j, b = a + rows + 1; id.push(a, a + 1, b, b, a + 1, b + 1); }
    const m = new THREE.Mesh(flat(geo(p, c, id)), mat); m.frustumCulled = false; grp.add(m);
  }
  // нижняя линия мира по x (фон идёт за рельефом)
  const path = bounds[4]; const Yp = x => { let b = path[0], d = 1e9, s = 0, w = 0; for (const p of path) { const k = 1 / (Math.abs(p[0] - x) + 9) ** 2; s += p[1] * k; w += k; } return s / w; };
  const cave = th.name === 'fire' || th.name === 'lair' || th.name === 'steppe' || th.name === 'urum';
  const snow = th.name === 'tree' ? '#fff4f4' : th.name === 'steppe' ? '#cfe6ff' : null;
  if (!painted) ridge(-72, x => Yp(x) - 6, 30, .028, mid.clone().lerp(fogC, .4), snow); ridge(-46, x => Yp(x) - 9, 17, .05, mid.clone()); ridge(-27, x => Yp(x) - 9, 9, .085, mid.clone().lerp(dark, .35)); ridge(-14, x => Yp(x) - 8.5, 5, .13, dark.clone().lerp(mid, .4));
  const A = [], rc = C(th.rock), shapes = [];
  function column(x, y, z, h, r, tip) { const g = new THREE.CylinderGeometry(tip ? r * 1.3 : r * .75, tip ? .05 : r * 1.4, h, 7, Math.ceil(h / 3)); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = .78 + hash(p.getX(i) * 3 + x, Math.round(p.getY(i) * 4) + z) * .5; p.setX(i, p.getX(i) * n); p.setZ(i, p.getZ(i) * n); } g.translate(x, y, z); shapes.push(paint(g.toNonIndexed(), rc.clone().multiplyScalar(.9), R, .25)); }
  for (let x = bx0 - 40; x < bx1 + 40; x += R.r(5, 10)) {
    const z = R.pick([-9, -12, -18, -24, -34]), y = Yp(x);
    if (cave) { const h = R.r(6, 22); column(x, y + 17 + R.r(0, 14) - h / 2 + 6, z, h, R.r(.6, 2.2), true); if (R() < .35) column(x + 3, y + 4, z - 6, 60, R.r(1.2, 3.2), false); }
    if (R() < .5) { const h = R.r(2, 9); column(x + R.r(-3, 3), y - 5 + h / 2, z - 2, h, R.r(.6, 1.6), false); }
  }
  // арки и руины
  for (let x = bx0; x < bx1; x += R.r(22, 38)) if (th.name !== 'fire') { const z = R.pick([-13, -20, -30]), y = Yp(x) - 3, s = R.r(1, 2.2); for (const [w, h, dx, dy] of [[1.2, 7, -3, 3], [1.2, 6, 3, 2.6], [1.2, 5, 9, 2]]) shapes.push(box(w * s, h * s, 1.3 * s, x + dx * s, y + dy * s, z, rc, R, .15)); for (let i = 0; i < 6; i++) { const a = Math.PI * (i + .5) / 6; shapes.push(box(1.1 * s, .8 * s, 1.1 * s, x + Math.cos(a) * 3 * s, y + 6.3 * s + Math.sin(a) * 2 * s, z, rc, R, .1, a - 1.57)); } }
  if (shapes.length) { const m = new THREE.Mesh(mergeGeometries(shapes.map(s => { const n = s.index ? s.toNonIndexed() : s; n.deleteAttribute('uv'); return n; })), mat); m.frustumCulled = false; grp.add(m); }
  // дальние деревья с листвой
  const tr = [0, 1].map(i => makeTree(seed * 3 + i, { trunk: th.trunk, leaf: th.leaf, h: 9 + i * 4, dens: high ? .7 : .4 })), ti = tr.map(t => new Inst(t.trunk, mat)), li = new Inst(leafG, leafM), lc = th.leaf.map(C), q = new THREE.Color();
  const KB = KITS[th.name], bgk = KB && KIT[KB.trees[0][0]] ? KB.trees.map(([n, s]) => [new KitInst(n, th, 'tree'), s]) : null;
  const { st: sb, sg: sgb, tint: stn } = sprSet(th, .03);
  // холмы под дальними деревьями: деревья стоят на земле, а не висят в воздухе
  // основа — нижняя из ближних платформ (сглаженно), чтобы холмы не закрывали фон
  const lowY = x => { let s = 0, w = 0; for (const p of path) { const k = Math.exp(-(((p[0] - x) / 14) ** 2)); s += Math.exp(-p[1] * .35) * k; w += k; } return w > 1e-4 ? -Math.log(s / w) / .35 : Yp(x); };
  const HL = [[-11, 0], [-19, 7.3]], hillY = (x, i) => { const [z, s] = HL[i]; return lowY(x) - (th.name === 'fire' ? 7 : 4.2) + i * 1.8 + noise(x * .045 + s, z) * 3.4 + noise(x * .13 + s, z * 2) * 1.1; };
  if (sb) {
    const top = isDark(th) ? C(th.rock).lerp(C(th.top), .45).multiplyScalar(th.name === 'fire' ? .55 : 1) : C(th.top).lerp(C(th.grass[1]), .35), low = C(th.rock2).lerp(C(th.rock), .4);
    HL.forEach(([z], i) => {
      const p = [], c = [], id = [], x0 = bx0 - 50, x1 = bx1 + 50, nx = Math.ceil((x1 - x0) / 1.6), rows = [[0, 0], [.6, .5], [2, 1.2], [5, 2], [12, 2.6], [40, 3]], q = new THREE.Color(), fk = .2 + i * .22;
      for (let a = 0; a <= nx; a++) { const x = x0 + (x1 - x0) * a / nx, y = hillY(x, i); rows.forEach(([dy, dz], r) => { p.push(x, y - dy, z + dz); q.copy(top).lerp(low, Math.min(1, r / 2.5)).multiplyScalar(.82 + hash(a, r + z) * .2).lerp(fogC, th.name === 'fire' ? fk * .4 : fk); c.push(q.r, q.g, q.b); }); }
      const R6 = rows.length; for (let a = 0; a < nx; a++) for (let r = 0; r < R6 - 1; r++) { const k = a * R6 + r, b = k + R6; id.push(k, k + 1, b, k + 1, b + 1, b); }
      const g = geo(p, c, id); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; grp.add(m);
      if (sgb) for (let x = x0; x < x1; x += R.r(.7, 1.6)) sgb.add(x, hillY(x, i) - .15, z + .3, R.r(1.2, 2.2) * (1 - i * .15), sgb.pick(R, GW[th.name]), stn.clone().lerp(fogC, fk + .1), R() < .5);
    });
    for (let x = bx0 - 30; x < bx1 + 30; x += R.r(5, 10) / Math.max(.6, th.trees)) { const i = R() < .55 ? 0 : 1, z = HL[i][0] - R.r(.2, 1); sb.add(x, hillY(x, i) - .35, z, R.r(7, 11) * (1 - i * .1), sb.pick(R, TW[th.name]), stn.clone().lerp(fogC, .2 + i * .22), R() < .5); }
    sb.build(grp); sgb?.build(grp);
  }
  else if (bgk) { for (let x = bx0 - 30; x < bx1 + 30; x += R.r(6, 12) / Math.max(.6, th.trees)) { const z = R.r(-24, -9), [ki, s] = R.pick(bgk); ki.add(x, Yp(x) - 4.8 + R.r(-1, 2.5), z, s * R.r(1.2, 2), R() * 6.28, null); } bgk.forEach(([ki]) => ki.build(grp, 120)); }
  else if (th.trees > .3) for (let x = bx0 - 30; x < bx1 + 30; x += R.r(7, 14) / Math.max(.6, th.trees)) { const z = R.r(-22, -9), v = R() < .5 ? 0 : 1, s = R.r(.6, 1.25), y = Yp(x) - 4.8 + R.r(-1, 2.5); ti[v].add(x, y, z, s, R() * 6); const b = R.pick(lc); for (const l of tr[v].leaves) if (R() < .95) { q.copy(b).multiplyScalar(.5 + .45 * (l[4] * .5 + .5) + R() * .2); li.add(x + l[0] * s, y + l[1] * s, z + l[2] * s, l[3] * s * 1.75, R() * 6, q.clone(), R.r(-1, 1), R.r(-1, 1)); } }
  ti.forEach(t => t.build(grp, 60)); li.build(grp, 60);
  // особое: дворец, голова дива, мировое дерево
  if (th.name === 'urum') castle(grp, bx0 + W * .62, Yp(bx0 + W * .62) - 2, -62, R, mat), castle(grp, bx0 + W * .12, Yp(bx0) - 4, -70, R, mat);
  if (th.name === 'lair') divHead(grp, bx0 + W * .5, Yp(bx0 + W * .5) + 8, -48, R, mat);
  if (th.name === 'tree') worldTree(grp, bx1 - 22, by1 - 14, -20, R, th, high);
  if (th.name === 'steppe' && !painted) for (let i = 0; i < 3; i++) { const x = bx0 + W * (.15 + i * .33); const d = makeDeco('yurt', x, Yp(x) - 3.5, -17, th, R); d.g.scale.setScalar(1.3); grp.add(d.g); }
  // водопады / лавопады
  if (!painted) for (let x = bx0; x < bx1; x += R.r(16, 30)) { const z = R.r(-26, -11); grp.add(makeFall(x, Yp(x) + R.r(7, 16), z, R.r(20, 34), R.r(1, 2.8), th.liquid)); }
  // лучи света
  const rm = new THREE.ShaderMaterial({ uniforms: { t: U.time, c: { value: C(th.rays).lerp(C('#fff4e0'), .55) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 v; varying float s; void main(){ v=uv; s=modelMatrix[3][0]; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v; varying float s; uniform float t; uniform vec3 c; void main(){ float e=smoothstep(0.,.5,v.x)*smoothstep(1.,.5,v.x); gl_FragColor=vec4(c,e*pow(v.y,1.3)*(.06+.03*sin(t*.6+s)));}' });
  for (let x = bx0 - 10; x < bx1 + 10; x += R.r(7, 15)) { const m = new THREE.Mesh(new THREE.PlaneGeometry(R.r(1.5, 5), 34), rm); m.position.set(x, Yp(x) + 9, R.r(-11, -3)); m.rotation.z = -.35 + R.r(-.06, .06); m.renderOrder = 3; grp.add(m); }
  // слои тумана: медленно плывут у земли и между планами
  const fm = (a, c2) => new THREE.ShaderMaterial({ uniforms: { t: U.time, c: { value: C(th.fog).lerp(C(th.rays), c2) }, a: { value: a } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 v; varying vec3 w; void main(){ v=uv; vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', fragmentShader: 'varying vec2 v; varying vec3 w; uniform float t,a; uniform vec3 c; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ vec2 p=vec2(w.x*.07+t*.035,w.y*.16); float m=n(p)*.6+n(p*2.3+vec2(-t*.05,t*.02))*.4; float e=smoothstep(0.,.35,v.y)*smoothstep(1.,.45,v.y); gl_FragColor=vec4(c,a*e*smoothstep(.3,.75,m)); }' });
  for (const [z, hgt, a, c2, dy] of [[-30, 16, .5, .1, 2], [-16, 11, .42, .2, 0], [-8, 7, .32, .25, -1.5], [3.4, 4.5, .16, .3, -2.2]]) { const m = fm(high ? a : a * .8, c2); for (let x = bx0 - 20; x < bx1 + 20; x += 30) { const o = new THREE.Mesh(new THREE.PlaneGeometry(34, hgt), m); o.position.set(x + 15, Yp(x + 15) + dy, z); o.renderOrder = 2; grp.add(o); } }
  // передний план: тёмные силуэты
  const fg = new THREE.MeshBasicMaterial({ color: C(th.rock2).multiplyScalar(.28) }), fs = [];
  const tuftD = new Inst(tuft(1.5, 7, .06, .6, R, .4), fg), br = new Inst(makeTree(seed + 5, { trunk: th.trunk, leaf: th.leaf, h: 4, dens: 0 }).trunk, fg), rf = new Inst(rock(R, 1.4, dark, .8), fg);
  for (let x = bx0 - 5; x < bx1 + 5; x += R.r(4, 8)) { const y = path.reduce((m, p) => Math.abs(p[0] - x) < 11 ? Math.min(m, p[1]) : m, Yp(x)); for (let i = 0; i < 5; i++) tuftD.add(x + R.r(-1, 1), y - 6.0 + R.r(-.4, .1), R.r(4, 5.2), R.r(.7, 1.2), R() * 6); }
  [tuftD, br, rf].forEach(i => i.build(grp, 40));
  return { sky, Yp };
}
function castle(grp, x, y, z, R, mat) {
  mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false });
  const S = [], col = C('#5f61a0'), w = []; for (let i = 0; i < 26; i++) { const dx = (R() + R() - 1) * 26, h = 10 + (1 - Math.abs(dx) / 26) * 24 * R.r(.5, 1), bw = R.r(3, 6); S.push(box(bw, h, 5, x + dx, y + h / 2, z + R.r(-5, 4), col, R, .15)); if (R() < .6) S.push(paint(new THREE.SphereGeometry(bw * .52, 8, 5, 0, 6.3, 0, 1.57).scale(1, 1.2, 1).translate(x + dx, y + h, z).toNonIndexed(), C('#b59a7a'), R, .15)); for (let k = 0; k < 3; k++) w.push([x + dx + R.r(-bw, bw) * .3, y + h * R.r(.3, .9), z + 5.2]); }
  const m = new THREE.Mesh(mergeGeometries(S.map(s => { s.deleteAttribute('uv'); return s; })), mat); grp.add(m); const wi = new Inst(new THREE.PlaneGeometry(.55, 1.1), glowM('#ffb45a', 2.4)); w.forEach(p => wi.add(...p)); wi.build(grp, 999);
}
function divHead(grp, x, y, z, R, mat) {
  mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false });
  const S = [], c = C('#1d4a40'); const ro = (dx, dy, dz, s, q) => { const g = rock(R, s, c, q); g.translate(x + dx, y + dy, z + dz); S.push(g.index ? g.toNonIndexed() : g); };
  ro(0, 0, 0, 13, 1.15); ro(-7, -6, 6, 6, .9); ro(7, -6, 6, 6, .9); ro(0, -2, 11, 3.6, 1.4); ro(-5, 4.5, 8, 4.2, .4); ro(5, 4.5, 8, 4.2, .4); ro(0, -11, 7, 7, .5);
  for (const q of [-1, 1]) { const pts = [[8, 8], [16, 11], [20, 19], [15, 27]].map(p => new THREE.Vector3(x + q * p[0], y + p[1], z)); S.push(tubeGeo(pts, [4, 3.2, 2.2, .2], 7, c)); }
  grp.add(new THREE.Mesh(mergeGeometries(S.map(s => { s.deleteAttribute('uv'); return s; })), mat)); for (const q of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(1.7, 3), glowM('#9dff4a', 3)); e.scale.set(1.5, .6, 1); e.rotation.z = q * .4; e.position.set(x + q * 5, y + 2.2, z + 12.8); grp.add(e); grp.add(makeFall(x + q * 5, y + 1, z + 13, 22, 1.2, 'acid', .4)); }
}
export function worldTree(grp, x, y, z, R, th, high) {
  const t = makeTree(4242, { trunk: '#8a6248', leaf: th.leaf, h: 34, dens: high ? 2.2 : 1.2 }); const m = new THREE.Mesh(t.trunk, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, emissive: C('#ffb84a'), emissiveIntensity: .10 })); m.position.set(x, y, z); grp.add(m);
  const li = new Inst(leafG, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: C('#ffb84a'), emissiveIntensity: .35 })), q = new THREE.Color(), lc = th.leaf.map(C); for (const l of t.leaves) { q.copy(R.pick(lc)).multiplyScalar(.7 + R() * .5); li.add(x + l[0], y + l[1], z + l[2], l[3] * 2.6, R() * 6, q.clone(), R.r(-1.2, 1.2), R.r(-1, 1)); } li.build(grp, 400);
}
