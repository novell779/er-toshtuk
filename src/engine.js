// Рендер: камера, свет, туман, свечение, цветокоррекция, частицы
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { CAM } from './config.js';
export const U = { time: { value: 0 }, hero: { value: new THREE.Vector3() }, vision: { value: 0 } };
// мягкий «воздушный» туман вместо стандартного
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fd = smoothstep(fogNear, fogFar, vFogDepth); fd = 1.0 - pow(1.0 - fd, 2.4);
 gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fd * 0.94);
#endif`;
const Grade = {
  uniforms: { tDiffuse: { value: null }, time: U.time, vig: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) }, vision: U.vision, fade: { value: 0 }, sat: { value: 1.12 } },
  vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time,vig,vision,sat; uniform vec3 tint; varying vec2 v;
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
  void main(){ vec2 c=v-.5; float r=dot(c,c);
   vec3 col=texture2D(tDiffuse,v).rgb; if(!(col.r>=0.&&col.g>=0.&&col.b>=0.)) col=vec3(.02);
   #ifdef CHROMA
   col.r=texture2D(tDiffuse,v+c*r*.010).r; col.b=texture2D(tDiffuse,v-c*r*.010).b;
   #endif
   col*=.92; col=aces(col); float l=dot(col,vec3(.3,.59,.11)); col=mix(vec3(l),col,sat);
   col=mix(col,col*vec3(.72,1.0,1.22)+vec3(0.,.02,.06)*(1.-r),vision*.75);
   col*=1.-r*1.05*vig; col=pow(col,vec3(1./2.2)); col+=(h(v*900.+time)-.5)*.018;
   gl_FragColor=vec4(col*tint,1.); }`,
};
// лучи света от солнца сквозь листву и скалы (радиальное размытие ярких мест)
const Rays = {
  uniforms: { tDiffuse: { value: null }, lp: { value: new THREE.Vector2(.63, .64) }, k: { value: .55 }, col: { value: new THREE.Color(1, .9, .7) } },
  vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 lp; uniform float k; uniform vec3 col; varying vec2 v;
  float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){ vec3 base=texture2D(tDiffuse,v).rgb; vec2 d=(v-lp)*.42/24.; vec2 uv=v-d*hs(gl_FragCoord.xy); float il=1.; vec3 acc=vec3(0.);
   for(int i=0;i<24;i++){ uv-=d; vec3 s=min(texture2D(tDiffuse,clamp(uv,0.,1.)).rgb,vec3(1.6)); float l=dot(s,vec3(.3,.59,.11)); acc+=s*smoothstep(.9,1.6,l)*il; il*=.93; }
   float fall=smoothstep(1.25,.0,length((v-lp)*vec2(1.6,1.)));
   gl_FragColor=vec4(base+acc/24.*k*fall*col*1.6,1.); }`,
};
export class Engine {
  constructor(el) {
    this.mobile = matchMedia('(pointer: coarse)').matches;
    let q = null; try { q = localStorage.getItem('toshtuk_q'); } catch (e) {}
    this.high = q === null ? !this.mobile : q === '1';
    const r = this.r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; el.appendChild(r.domElement);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(CAM.fov, 16 / 9, .5, 260);
    this.scene.fog = new THREE.Fog(0x000000, 20, 90);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.camera.left = -19; s.camera.right = 19; s.camera.top = 15; s.camera.bottom = -15; s.camera.near = 1; s.camera.far = 70; s.bias = -.0006; s.normalBias = .05;
    this.scene.add(this.sun, this.sun.target);
    this.heroLight = new THREE.PointLight(0xffb13a, 10, 9, 1.7); this.scene.add(this.heroLight);
    this.rim = new THREE.DirectionalLight(0xffffff, .9); this.scene.add(this.rim, this.rim.target);
    this.pool = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 13, 1.6); this.scene.add(l); return l; });
    this.lights = []; // {x,y,z,color,i}
    this.target = new THREE.Vector3(); this.pos = new THREE.Vector3(0, 0, CAM.dist); this.shake = 0; this.zoom = 1; this.zoomT = 1; this.lookX = 0; this.offY = 0;
    this.fps = 60; this.slowT = 0; this.scaleQ = 1; this.setup(); addEventListener('resize', () => this.resize());
  }
  setup() {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.high ? 4 : 0 });
    this.comp = new EffectComposer(this.r, rt); this.comp.addPass(new RenderPass(this.scene, this.cam));
    this.rays = new ShaderPass(Rays); this.rays.enabled = this.high; this.comp.addPass(this.rays);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .5, .7, .82); const hp = this.bloom.materialHighPassFilter; if (hp) hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); texel = (texel.r >= 0. && texel.g >= 0. && texel.b >= 0.) ? min(texel, vec4(40.)) : vec4(0.);'); this.comp.addPass(this.bloom);
    this.grade = new ShaderPass(Grade); if (this.high) { this.grade.material.defines = { CHROMA: 1 }; } this.grade.uniforms.time = U.time; this.grade.uniforms.vision = U.vision; this.grade.renderToScreen = true; this.comp.addPass(this.grade);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(this.high ? 2048 : 1024, this.high ? 2048 : 1024); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    if (this.theme) this.applyTheme(this.theme); this.resize();
  }
  setQuality(h) { this.high = h; try { localStorage.setItem('toshtuk_q', h ? '1' : '0'); } catch (e) {} this.setup(); }
  resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), pr = Math.min(devicePixelRatio || 1, this.high ? 1.75 : 1.35) * this.scaleQ;
    this.r.setPixelRatio(pr); this.r.setSize(w, h); this.comp.setPixelRatio(pr); this.comp.setSize(w, h); if (!this.high) this.bloom.setSize(w * pr * .5, h * pr * .5);
    this.cam.aspect = w / h; this.cam.fov = this.cam.aspect < 1.2 ? CAM.fov * 1.35 : CAM.fov; this.cam.updateProjectionMatrix();
  }
  applyTheme(t) {
    this.theme = t; const c = x => new THREE.Color(x);
    this.scene.fog.color = c(t.fog); this.scene.fog.near = t.near; this.scene.fog.far = t.far; this.scene.background = c(t.fog);
    this.hemi.color = c(t.sky); this.hemi.groundColor = c(t.ground); this.hemi.intensity = t.hemi; this.sun.color = c(t.sun); this.sun.intensity = t.sunI; this.rim.color = c(t.rays); this.bloom.strength = t.bloom; if (this.rays) { this.rays.uniforms.col.value = c(t.rays); this.rays.uniforms.k.value = t.raysK ?? .6; }
  }
  snap(x, y) { this.target.set(x, y, 0); this.lookX = 0; this.pos.set(x, y + CAM.up, CAM.dist); this.place(0); }
  follow(p, dt, foc) {
    // лазание: камера за спину и снизу; кат-сцены: мягкий облёт
    this.ck = (this.ck || 0) + (((p.climb && !p.climb.hang) || p.slideDown ? 1 : 0) - (this.ck || 0)) * Math.min(1, dt * 2.6); this.cine = (this.cine || 0) + ((foc ? 1 : 0) - (this.cine || 0)) * Math.min(1, dt * 1.2); this.cineT = foc ? (this.cineT || 0) + dt : 0;
    this.lookX += ((p.climb ? 0 : p.face * CAM.look + p.vx * .16) - this.lookX) * Math.min(1, dt * 1.5);
    let tx = p.x + this.lookX, ty = p.y + (p.vy < -9 ? -2.4 : 0) + this.offY;
    if (foc) { tx = foc.x; ty = foc.y; }
    if (p.climb) ty = p.y + 1.1; const soft = foc ? 1.5 : 1, kx = 1 - Math.exp(-dt * 4.2 / soft), ky = 1 - Math.exp(-dt * (p.vy < -9 ? 6.5 : 3.2) / soft);
    this.target.x += (tx - this.target.x) * kx; this.target.y += (ty - this.target.y) * ky;
    this.zoom += (this.zoomT - this.zoom) * Math.min(1, dt * 1.6); this.place(dt);
  }
  place(dt) {
    this.shake = Math.max(0, this.shake - dt * 1.6); const s = this.shake * this.shake * .55, t = U.time.value;
    const sx = Math.sin(t * 61) * s, sy = Math.cos(t * 73) * s, dr = Math.sin(t * .35) * .12;
    const ck = this.ck || 0, cn = this.cine || 0, ct = this.cineT || 0, orb = Math.sin(ct * .32) * 2.6 * cn, dol = 1 - .14 * cn * Math.min(1, ct * .25);
    this.cam.position.set(this.target.x - this.lookX * .22 + sx + dr + orb + ck * 3.6, this.target.y + CAM.up + .9 + sy + Math.sin(t * .5) * .06 - ck * 2.3 - cn * .5, CAM.dist * this.zoom * (1 - ck * .28) * dol);
    this.cam.lookAt(this.target.x + sx + orb * .25 + ck * .4, this.target.y + CAM.up - .3 + sy + ck * 1.5 + cn * .2, 0); this.cam.rotation.z += Math.sin(t * 47) * s * .03;
  }
  update(dt, hero) {
    U.time.value += dt; const T = this.target; if (this.rays) this.rays.uniforms.lp.value.set(.5 + .22 / this.cam.aspect, .66);
    this.sun.target.position.set(T.x, T.y, -2); this.sun.position.set(T.x - 12, T.y + 26, 16); this.rim.position.set(T.x + 8, T.y + 10, -18); this.rim.target.position.set(T.x, T.y, 0);
    // три ближайших огня
    const L = this.lights.filter(l => l.on !== false).map(l => [Math.hypot(l.x - T.x, l.y - T.y), l]).sort((a, b) => a[0] - b[0]);
    this.pool.forEach((p, i) => { const e = L[i]; if (e && e[0] < 22) { const l = e[1]; p.position.set(l.x, l.y, l.z ?? 1.2); p.color.set(l.color); p.intensity = (l.i ?? 8) * (1 + Math.sin(U.time.value * 5 + l.x) * .12) * Math.min(1, (22 - e[0]) / 5); p.distance = l.d ?? 12; } else p.intensity = 0; });
    this.fps += (1 / Math.max(dt, .001) - this.fps) * .05;
    if (this.fps < 40) this.slowT += dt; else this.slowT = Math.max(0, this.slowT - dt); // плавно снижаем разрешение на слабых телефонах
    if (this.slowT > 2.5 && this.scaleQ > .6) { this.scaleQ -= .15; this.slowT = 0; this.resize(); }
  }
  render() { if (this._w !== innerWidth || this._h !== innerHeight) { this._w = innerWidth; this._h = innerHeight; this.resize(); } if (innerWidth > 4) this.comp.render(); }
}
// ---------------------------------------------------------------- частицы
const PV = `attribute float size; attribute vec4 pc; varying vec4 vc; uniform float ph; void main(){ vc=pc; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=size*ph/-m.z; gl_Position=projectionMatrix*m; }`;
export class Particles {
  constructor(scene, n = 700, add = true) {
    this.n = n; this.i = 0; const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3).fill(-9999); this.s = new Float32Array(n); this.c = new Float32Array(n * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1)); g.setAttribute('pc', new THREE.BufferAttribute(this.c, 4));
    this.d = Array.from({ length: n }, () => ({ l: 0 }));
    this.ph = { value: 600 };
    const m = new THREE.ShaderMaterial({ uniforms: { ph: this.ph }, vertexShader: PV, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fragmentShader: `varying vec4 vc; void main(){ float d=length(gl_PointCoord-.5); float a=${add ? 'pow(max(0.,1.-d*2.),2.2)' : 'smoothstep(.5,.15,d)*.8'}; if(a<.01) discard; gl_FragColor=vec4(vc.rgb*${add ? '1.8' : '1.'},a*vc.a);} ` });
    this.o = new THREE.Points(g, m); this.o.frustumCulled = false; this.o.renderOrder = 5; scene.add(this.o); this.col = new THREE.Color();
  }
  emit(x, y, z, o = {}) {
    const i = this.i = (this.i + 1) % this.n, d = this.d[i]; d.l = d.L = o.life ?? .8; d.vx = o.vx ?? 0; d.vy = o.vy ?? 0; d.vz = o.vz ?? 0; d.g = o.g ?? 0; d.dr = o.drag ?? 1; d.s = o.size ?? .2; d.w = o.wob ?? 0; d.a = o.a ?? 1; d.grow = o.grow ?? 0;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.col.set(o.color ?? '#ffffff'); this.c[i * 4] = this.col.r; this.c[i * 4 + 1] = this.col.g; this.c[i * 4 + 2] = this.col.b;
  }
  burst(x, y, z, n, o = {}) { const sp = o.speed ?? 5; for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, v = sp * (.3 + Math.random() * .7); this.emit(x, y, z, { ...o, vx: Math.cos(a) * v + (o.vx || 0), vy: Math.sin(a) * v * (o.flat ?? 1) + (o.vy || 0), vz: (Math.random() - .5) * v, life: (o.life ?? .7) * (.5 + Math.random() * .7), size: (o.size ?? .22) * (.5 + Math.random()) }); } }
  update(dt, h) {
    this.ph.value = h * 1.45;
    for (let i = 0; i < this.n; i++) {
      const d = this.d[i]; if (d.l <= 0) { if (this.s[i]) { this.s[i] = 0; this.p[i * 3 + 1] = -9999; } continue; }
      d.l -= dt; const k = Math.max(0, d.l / d.L), q = Math.exp(-dt * d.dr); d.vx *= q; d.vy = d.vy * q - d.g * dt; d.vz *= q;
      this.p[i * 3] += (d.vx + Math.sin(d.l * 6 + i) * d.w) * dt; this.p[i * 3 + 1] += d.vy * dt; this.p[i * 3 + 2] += d.vz * dt; this.s[i] = d.s * (d.grow ? 1 + (1 - k) * d.grow : Math.min(1, k * 1.6)); this.c[i * 4 + 3] = d.a * Math.min(1, k * 2);
    }
    const a = this.g.attributes; a.position.needsUpdate = a.size.needsUpdate = a.pc.needsUpdate = true;
  }
  clear() { for (const d of this.d) d.l = 0; }
}
// воздушная пыль / угли / лепестки вокруг камеры
export class Ambient {
  constructor(scene, kind, n) {
    const K = { ember: ['#ff8a2a', '#ffd27a', .9, 1.4], pollen: ['#fff0b0', '#bfe0ff', .12, .5], petal: ['#ffc6da', '#ffe79a', -.55, 1], spore: ['#7dff9a', '#d8ffa0', .35, .7] }[kind];
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n * 4), c = new Float32Array(n * 3), a = new THREE.Color(K[0]), b = new THREE.Color(K[1]), q = new THREE.Color();
    for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 44; p[i * 3 + 1] = Math.random() * 28; p[i * 3 + 2] = -14 + Math.random() * 24; s[i * 4] = Math.random(); s[i * 4 + 1] = Math.random(); s[i * 4 + 2] = Math.random(); s[i * 4 + 3] = .05 + Math.random() * .11; q.lerpColors(a, b, Math.random()); q.toArray(c, i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('rnd', new THREE.BufferAttribute(s, 4)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.u = { time: U.time, c: { value: new THREE.Vector3() }, ph: { value: 600 }, v: { value: K[2] }, w: { value: K[3] } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 rnd; attribute vec3 color; varying vec4 vc; uniform float time,ph,v,w; uniform vec3 c; void main(){ vec3 p=position; p.y+=time*v*(.5+rnd.x); p.x+=sin(time*(.3+rnd.y*.6)+rnd.z*6.28)*w+time*.25; p.z+=cos(time*.4+rnd.x*6.28)*.5;
       p.x=mod(p.x-c.x+22.,44.)-22.+c.x; p.y=mod(p.y-c.y+14.,28.)-14.+c.y; vec4 m=modelViewMatrix*vec4(p,1.); gl_PointSize=rnd.w*ph/-m.z*(1.+smoothstep(2.,8.,p.z)*1.6); float tw=.55+.45*sin(time*(1.+rnd.y*3.)+rnd.z*6.28); vc=vec4(color,tw*(p.z>4.?.35:.9)); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec4 vc; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),1.8); gl_FragColor=vec4(vc.rgb*1.5,a*vc.a); }`
    });
    this.o = new THREE.Points(g, m); this.o.frustumCulled = false; this.o.renderOrder = 4; scene.add(this.o);
  }
  update(t, h) { this.u.c.value.copy(t); this.u.ph.value = h * 1.45; }
}
