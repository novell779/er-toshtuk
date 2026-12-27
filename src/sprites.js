// Нарисованные 2D-спрайты (деревья, трава): атласы assets/sp_<лист>.webp + разметка assets/sprites.json.
// Карточки стоят лицом к камере, качаются на ветру, подкрашиваются под палитру уровня.
import * as THREE from 'three';
import { U } from './engine.js';
export const SPR = {}; // имя листа -> { tex, items: [{u, v, w, h, ar}] }
export async function loadSprites() {
  try {
    const meta = await (await fetch('assets/sprites.json')).json(), L = new THREE.TextureLoader();
    await Promise.all(Object.entries(meta).map(([name, items]) => new Promise(res => L.load(`assets/sp_${name}.webp`, tx => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.generateMipmaps = true; SPR[name] = { tex: tx, items }; res(); }, undefined, () => res()))));
  } catch (e) { console.warn('спрайты не загружены', e); }
}
export const hasSpr = n => !!SPR[n];
const mats = {};
function sprMat(name, wind, soft) {
  const k = name + wind + (soft ? 's' : ''); if (mats[k]) return mats[k];
  // дальний план — мягкая прозрачность вместо жёсткого alphaTest (иначе тонкие травинки мерцают без MSAA)
  const m = new THREE.MeshBasicMaterial({ map: SPR[name].tex, alphaTest: soft ? .04 : .42, side: THREE.DoubleSide, transparent: !!soft, depthWrite: !soft });
  m.onBeforeCompile = s => {
    s.uniforms.uT = U.time; s.uniforms.uW = { value: wind };
    s.vertexShader = 'attribute vec4 aRect; uniform float uT, uW;\n' + s.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = aRect.xy + uv * aRect.zw;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n float ph = instanceMatrix[3][0] * .37 + instanceMatrix[3][2] * 1.3; float hh = uv.y * uv.y; transformed.x += (sin(uT * 1.25 + ph) * .6 + sin(uT * 2.9 + ph * 1.7) * .25) * hh * uW;');
  };
  m.customProgramCacheKey = () => 'spr' + k;
  return mats[k] = m;
}
const plane = (() => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0); return g; })();
export class SpriteInst {
  constructor(name, o = {}) { this.name = name; this.o = o; this.list = []; }
  // x, y — точка у основания, h — высота в метрах, i — номер картинки (или случайная), tint — THREE.Color
  add(x, y, z, h, i, tint, flip) { const it = SPR[this.name].items, s = it[((i % it.length) + it.length) % it.length]; this.list.push([x, y, z, h, s, tint, flip]); }
  // w — веса картинок по порядку на листе (необязательно)
  pick(R, w) { const n = SPR[this.name].items.length; if (!w) return Math.floor(R() * n); let s = 0; for (let i = 0; i < n; i++) s += w[i] ?? 1; let r = R() * s; for (let i = 0; i < n; i++) if ((r -= w[i] ?? 1) < 0) return i; return n - 1; }
  build(grp) {
    if (!this.list.length || !SPR[this.name]) return;
    if (this.soft === undefined) { const far = this.list.filter(e => e[2] < -2.6), near = this.list.filter(e => e[2] >= -2.6); if (far.length && near.length) { this.list = far; this.soft = true; const a = this.build(grp); this.list = near; this.soft = false; this.build(grp); return a; } this.soft = !near.length; }
    const n = this.list.length, g = plane.clone(), rect = new Float32Array(n * 4), m = new THREE.InstancedMesh(g, sprMat(this.name, (this.o.wind ?? .06) * (this.soft ? .5 : 1), this.soft), n), M = new THREE.Matrix4(), c = new THREE.Color();
    this.list.forEach(([x, y, z, h, s, tint, flip], i) => { M.makeScale(h * s.ar * (flip ? -1 : 1), h, 1); M.setPosition(x, y, z); m.setMatrixAt(i, M); rect.set([s.u, s.v, s.w, s.h], i * 4); m.setColorAt(i, tint || c.set('#fff')); });
    g.setAttribute('aRect', new THREE.InstancedBufferAttribute(rect, 4)); m.frustumCulled = false; m.renderOrder = (this.o.order ?? 0) - (this.soft ? 1 : 0); grp.add(m); return m;
  }
}
