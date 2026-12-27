// Физика без графики (её же использует проверка проходимости уровней)
import { HERO as H } from './config.js';
export class World {
  constructor() { this.solids = []; this.hills = []; this.drafts = []; this.bounces = []; this.vision = false; this.minY = -30; }
  addSolid(x0, x1, y0, y1, o = {}) { const s = { x0, x1, y0, y1, on: true, dx: 0, dy: 0, oneway: false, ...o }; this.solids.push(s); return s; }
  addHill(pts, bottom) {
    const h = { pts, x0: pts[0][0], x1: pts[pts.length - 1][0], bottom }; this.hills.push(h);
    this.addSolid(h.x0, h.x0 + .25, bottom, pts[0][1] - .02); this.addSolid(h.x1 - .25, h.x1, bottom, pts[pts.length - 1][1] - .02); return h;
  }
  hillY(h, x) { const p = h.pts; for (let i = 0; i < p.length - 1; i++) if (x <= p[i + 1][0]) { const t = (x - p[i][0]) / (p[i + 1][0] - p[i][0]); return p[i][1] + (p[i + 1][1] - p[i][1]) * t; } return p[p.length - 1][1]; }
  groundAt(x, y, up = 1.2) { // ближайшая опора под точкой
    let b = -1e9;
    for (const s of this.solids) if (s.on && x >= s.x0 && x <= s.x1 && s.y1 <= y + up && s.y1 > b) b = s.y1;
    for (const h of this.hills) if (x >= h.x0 && x <= h.x1) { const q = this.hillY(h, x); if (q <= y + up && q > b) b = q; }
    return b;
  }
  wallAt(x, y, h) { for (const s of this.solids) if (s.on && !s.oneway && x > s.x0 && x < s.x1 && y + h > s.y0 && y < s.y1 - .4) return true; return false; }
}
export function newPlayer(x, y) {
  return { x, y, vx: 0, vy: 0, ground: false, wall: 0, coy: 0, buf: 0, jumps: 0, dashT: 0, dashCd: 0, dashDir: 1, airDash: true, lock: 0, face: 1, stun: 0, ride: null, dbl: false, dash: false, calm: false, ev: [], prevJump: false, prevDash: false, draft: false, slow: 0, landV: 0, frozen: false, cut: false };
}
export function stepPlayer(p, inp, w, dt) {
  p.ev.length = 0;
  const jp = inp.jump && !p.prevJump, dp = inp.dash && !p.prevDash; p.prevJump = inp.jump; p.prevDash = inp.dash;
  let mx = p.frozen ? 0 : inp.x; const js = p.frozen ? false : jp, ds = p.frozen ? false : dp;
  p.coy -= dt; p.buf -= dt; p.lock -= dt; p.dashCd -= dt; p.stun -= dt; if (js) p.buf = H.buffer;
  if (p.ride && p.ride.on) { p.x += p.ride.dx; p.y += p.ride.dy; }
  const run = p.calm ? H.calmRun : H.run;
  if (p.stun > 0 || p.lock > 0) mx *= p.lock > 0 ? 0 : .2;
  if (ds && p.dash && p.dashCd <= 0 && p.stun <= 0 && (p.ground || p.airDash)) {
    p.dashT = H.dashTime; p.dashCd = H.dashCd; p.dashDir = Math.abs(inp.x) > .2 ? Math.sign(inp.x) : (p.wall && !p.ground ? -p.wall : p.face); p.face = p.dashDir; if (!p.ground) p.airDash = false; p.ev.push('dash');
  }
  if (p.dashT > 0) { p.dashT -= dt; p.vx = p.dashDir * H.dashSpeed; p.vy = 0; if (p.dashT <= 0) p.vx = p.dashDir * run; }
  else {
    const target = mx * run, a = (p.ground ? H.accel : H.airAccel) * dt;
    if (Math.abs(target - p.vx) <= a) p.vx = target; else p.vx += Math.sign(target - p.vx) * a;
    if (Math.abs(mx) > .15) p.face = Math.sign(mx);
    p.vy -= (p.vy > 0 ? H.gravity : H.fallGravity) * dt;
    if (p.wall && !p.ground && p.vy < -H.wallSlide && mx * p.wall > .2) p.vy = -H.wallSlide;
    const mf = p.slow || H.maxFall; if (p.vy < -mf) p.vy = -mf;
    p.draft = false;
    for (const d of w.drafts) if (p.x > d.x0 - .2 && p.x < d.x1 + .2 && p.y > d.y0 - 1.5 && p.y < d.y1) { p.draft = true; const top = d.y1 - p.y; const tv = Math.min(10.5, 2.5 + top * 2.2); p.vy += (tv - p.vy) * Math.min(1, dt * 7); p.jumps = p.dbl ? 1 : 0; p.airDash = true; }
    if (p.vy > 0 && !inp.jump && p.cut) { p.vy *= H.jumpCut; p.cut = false; }
    if (p.buf > 0 && p.stun <= 0 && !p.frozen) {
      if (p.ground || p.coy > 0) { p.vy = H.jump; p.buf = 0; p.coy = 0; p.ground = false; p.ride = null; p.cut = true; p.ev.push('jump'); }
      else if (p.wall) { p.vx = -p.wall * H.wallJumpX; p.vy = H.wallJumpY; p.face = -p.wall; p.lock = H.wallLock; p.buf = 0; p.cut = true; p.jumps = p.dbl ? 1 : 0; p.airDash = true; p.ev.push('walljump'); }
      else if (p.jumps > 0 && js) { p.jumps--; p.vy = H.doubleJump; p.buf = 0; p.cut = true; p.ev.push('double'); }
    }
  }
  const hw = H.halfW, hh = H.height, was = p.ground, px = p.x, py = p.y;
  // --- X
  p.x += p.vx * dt; p.wall = 0;
  for (const s of w.solids) {
    if (!s.on || s.oneway || p.y + hh <= s.y0 + .02 || p.y >= s.y1 - .02) continue;
    if (p.x + hw > s.x0 && p.x - hw < s.x1) {
      if (was && s.y1 - p.y <= .32) { p.y = s.y1; continue; }
      if (px < (s.x0 + s.x1) / 2) { p.x = s.x0 - hw; if (p.vx > 0) p.vx = 0; } else { p.x = s.x1 + hw; if (p.vx < 0) p.vx = 0; }
    }
  }
  for (const s of w.solids) {
    if (!s.on || s.oneway || s.nowall || p.y + hh * .75 <= s.y0 || p.y + hh * .35 >= s.y1) continue;
    if (Math.abs(p.x + hw - s.x0) < .06) p.wall = 1; else if (Math.abs(p.x - hw - s.x1) < .06) p.wall = -1;
  }
  // --- Y
  const vy0 = p.vy; p.y += p.vy * dt; p.ground = false; let ride = null;
  for (const s of w.solids) {
    if (!s.on || p.x + hw - .04 <= s.x0 || p.x - hw + .04 >= s.x1) continue;
    if (p.vy <= 0 && py >= s.y1 - .12 - Math.max(0, s.dy) && p.y <= s.y1 + (was && s.dy < 0 ? .06 : 0)) { p.y = s.y1; p.ground = true; ride = s; }
    else if (!s.oneway && p.vy > 0 && py + hh <= s.y0 + .1 && p.y + hh >= s.y0) { p.y = s.y0 - hh; p.vy = 0; }
  }
  for (const h of w.hills) {
    if (p.x < h.x0 || p.x > h.x1) continue;
    const g = w.hillY(h, p.x), g0 = w.hillY(h, Math.min(h.x1, Math.max(h.x0, px)));
    if (p.vy <= 0 && py >= g0 - .45 && p.y <= g + (was ? .34 : .0)) { p.y = g; p.ground = true; ride = null; }
  }
  p.ride = ride;
  if (p.ground) {
    if (!was) { p.landV = -vy0; p.ev.push('land'); }
    p.vy = Math.min(0, p.vy) < 0 ? -.5 : 0; p.coy = H.coyote; p.jumps = p.dbl ? 1 : 0; p.airDash = true; p.cut = false;
    if (ride && ride.touch) ride.touch();
  }
  for (const b of w.bounces) if (p.vy < 0 && Math.abs(p.x - b.x) < b.r && p.y < b.y + .35 && py > b.y - .6 && p.y > b.y - .9) { p.vy = b.v; p.y = b.y + .36; p.ground = false; p.ride = null; p.cut = false; p.jumps = p.dbl ? 1 : 0; p.airDash = true; p.ev.push('bounce'); b.hit = 1; }
}
