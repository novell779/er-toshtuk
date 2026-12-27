// Меч Эр Тёштюка: массивный клинок, золотая гарда с завитками «кочкор мүйүз», светящиеся руны.
// Крепится к кости правой руки любой модели героя.
import * as THREE from 'three';
const gold = () => new THREE.MeshStandardMaterial({ color: '#e8b23a', metalness: .85, roughness: .32, emissive: '#6a3c00', emissiveIntensity: .35, flatShading: true });
export function makeSword(o = {}) {
  const L = o.length ?? 1.32, W = o.width ?? .17, g = new THREE.Group();
  // клинок: слегка изогнутый, с долом и скосом к острию
  const sh = new THREE.Shape(), N = 14, pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N, w = W * (t < .78 ? 1 - t * .18 : (1 - t) / .22 * .86), c = Math.sin(t * Math.PI * .5) * .07 * t; pts.push([c + w / 2, t * L], [c - w / 2, t * L]); }
  sh.moveTo(pts[0][0], 0); for (let i = 0; i <= N; i++) sh.lineTo(pts[i * 2][0], pts[i * 2][1]); for (let i = N; i >= 0; i--) sh.lineTo(pts[i * 2 + 1][0], pts[i * 2 + 1][1]);
  const bg = new THREE.ExtrudeGeometry(sh, { depth: .028, bevelEnabled: true, bevelThickness: .016, bevelSize: .022, bevelSegments: 1, steps: 1 }); bg.translate(0, 0, -.014);
  const steel = new THREE.MeshStandardMaterial({ color: '#d9e2ec', metalness: .75, roughness: .22, emissive: '#2a3444', emissiveIntensity: .4, flatShading: true });
  const blade = new THREE.Mesh(bg, steel); blade.castShadow = true; g.add(blade);
  // руны вдоль дола (светятся, как душа героя)
  const rm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc24a').multiplyScalar(2.2), fog: false });
  for (let i = 0; i < 6; i++) { const t = .12 + i * .1, y = t * L, c = Math.sin(t * Math.PI * .5) * .07 * t; for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(.022, .045), rm); r.position.set(c, y, s * .032); r.rotation.z = (i % 2 ? .6 : -.6); r.rotation.y = s < 0 ? Math.PI : 0; g.add(r); } }
  const fl = new THREE.Mesh(new THREE.BoxGeometry(.018, L * .62, .07), new THREE.MeshStandardMaterial({ color: '#8996a8', metalness: .8, roughness: .3 })); fl.position.y = L * .36; g.add(fl);
  // гарда: перекладина + бараньи рога
  const gm = gold(); const bar = new THREE.Mesh(new THREE.BoxGeometry(W * 2.3, .05, .07), gm); bar.position.y = -.02; g.add(bar);
  for (const s of [-1, 1]) {
    const c = []; for (let i = 0; i <= 24; i++) { const t = i / 24, a = t * 4.6, r = .085 * (1 - t * .72); c.push(new THREE.Vector3(s * (W * 1.15 + .02 + Math.sin(a) * r * 1.05), -.02 - .08 * t + Math.cos(a) * r - .085 + .085, 0)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 30, .017, 5), gm); g.add(tube);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.03, .09, 5), gm); tip.position.set(s * W * .55, .07, 0); tip.rotation.z = -s * .35; g.add(tip);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.035, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4a2a').multiplyScalar(1.8) })); gem.position.set(0, -.02, .045); g.add(gem);
  const gem2 = gem.clone(); gem2.position.z = -.045; g.add(gem2);
  // рукоять с кожаной обмоткой и навершие
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(.032, .036, .26, 8), new THREE.MeshStandardMaterial({ color: '#6e1b18', roughness: .8, flatShading: true })); grip.position.y = -.17; g.add(grip);
  for (let i = 0; i < 5; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(.036, .009, 4, 10), gm); w.rotation.x = Math.PI / 2; w.position.y = -.07 - i * .05; g.add(w); }
  const pm = new THREE.Mesh(new THREE.DodecahedronGeometry(.05, 0), gm); pm.position.y = -.33; pm.scale.set(1, 1.2, 1); g.add(pm);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.04, .011, 5, 12), gm); ring.position.y = -.39; g.add(ring);
  // красный шёлковый темляк
  const tas = new THREE.Mesh(new THREE.ConeGeometry(.03, .22, 5, 1, true), new THREE.MeshStandardMaterial({ color: '#b0241e', side: THREE.DoubleSide, roughness: .9 })); tas.position.y = -.52; g.add(tas); g.userData.tassel = tas;
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
  return g;
}
// крепление к руке: рукоять в кулаке, клинок вперёд и чуть вверх
export function attachSword(ch, o = {}) {
  const hand = ch.b.handR || ch.b.foreR; if (!hand) return null;
  const sw = makeSword(o); ch.g.updateMatrixWorld(true);
  const bq = hand.getWorldQuaternion(new THREE.Quaternion()), bs = hand.getWorldScale(new THREE.Vector3()).x, hp = hand.getWorldPosition(new THREE.Vector3());
  const fore = ch.b.foreR ? ch.b.foreR.getWorldPosition(new THREE.Vector3()) : hp.clone().add(new THREE.Vector3(0, .3, 0));
  const down = hp.clone().sub(fore).normalize(), H = o.h ?? 2.2;
  const grip = hp.clone().addScaledVector(down, H * .045); // центр кулака
  const want = new THREE.Vector3(0, o.up ?? .3, 1).normalize(); // в осях модели: вперёд и чуть вверх
  const qm = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), want);
  const tw = new THREE.Quaternion().setFromAxisAngle(want, Math.PI / 2); qm.premultiply(tw); // плоскость клинка вертикально
  const pos = grip.clone().addScaledVector(want, .17 * (o.scale ?? 1)); // кулак сжимает середину рукояти
  hand.add(sw); sw.position.copy(hand.worldToLocal(pos)); sw.quaternion.copy(bq.clone().invert().multiply(qm)); sw.scale.setScalar((o.scale ?? 1) / bs);
  return sw;
}
