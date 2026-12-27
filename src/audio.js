// Музыка (бесшовные петли) и звуковые эффекты
const LEN = { m_menu: 53.3333, m_1: 60, m_2: 62.2222, m_3: 57.1428, m_4: 48, m_boss: 41.7391, m_5: 69.6774 };
export class Audio {
  constructor() { this.on = true; try { this.on = localStorage.getItem('toshtuk_snd') !== '0'; } catch (e) {} this.buf = {}; this.cur = null; this.want = null; }
  start() {
    if (this.c) { this.c.resume(); return; }
    const C = this.c = new (window.AudioContext || window.webkitAudioContext)(); this.master = C.createGain(); this.master.gain.value = this.on ? 1 : 0; const lim = C.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 6; this.master.connect(lim); lim.connect(C.destination);
    this.mus = C.createGain(); this.mus.gain.value = .85; this.mus.connect(this.master); this.fx = C.createGain(); this.fx.gain.value = .55; this.fx.connect(this.master);
    const n = C.createBuffer(1, C.sampleRate, C.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    const L = C.sampleRate * 1.8, ir = C.createBuffer(2, L, C.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < L; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3); } this.rev = C.createConvolver(); this.rev.buffer = ir; const rg = C.createGain(); rg.gain.value = .35; this.rev.connect(rg); rg.connect(this.fx);
    if (this.want) { const w = this.want; this.want = null; this.music(w); }
    document.addEventListener('visibilitychange', () => document.hidden ? C.suspend() : C.resume());
  }
  toggle() { this.on = !this.on; try { localStorage.setItem('toshtuk_snd', this.on ? '1' : '0'); } catch (e) {} if (this.c) this.master.gain.linearRampToValueAtTime(this.on ? 1 : 0, this.c.currentTime + .2); return this.on; }
  async music(name, fade = 1.6) {
    if (this.want === name) return; this.want = name; if (!this.c) return;
    if (!this.buf[name]) { try { const r = await fetch('assets/' + name + '.mp3'); this.buf[name] = await this.c.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn(e); return; } }
    if (this.want !== name) return; const C = this.c, t = C.currentTime;
    if (this.cur) { const o = this.cur; o.g.gain.setValueAtTime(o.g.gain.value, t); o.g.gain.linearRampToValueAtTime(0, t + fade); o.s.stop(t + fade + .1); }
    const s = C.createBufferSource(); s.buffer = this.buf[name]; s.loop = true; s.loopStart = .13; s.loopEnd = Math.min(s.buffer.duration, .13 + LEN[name]); const g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + fade); s.connect(g); g.connect(this.mus); s.start(t, .13); this.cur = { s, g };
  }
  duck(v, t = .5) { if (this.c) this.mus.gain.linearRampToValueAtTime(v * .85, this.c.currentTime + t); }
  tone(f0, f1, d, g = .3, type = 'sine', dl = 0, rev = 0) { const C = this.c, t = C.currentTime + dl, o = C.createOscillator(), a = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a); a.connect(this.fx); if (rev) a.connect(this.rev); o.start(t); o.stop(t + d + .02); }
  nz(lo, hi, d, g = .3, dl = 0, rev = 0, type = 'bandpass') { const C = this.c, t = C.currentTime + dl, s = C.createBufferSource(), f = C.createBiquadFilter(), a = C.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = .9; f.frequency.setValueAtTime(lo, t); f.frequency.exponentialRampToValueAtTime(hi, t + d); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + .012); a.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f); f.connect(a); a.connect(this.fx); if (rev) a.connect(this.rev); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
  pluck(n, g = .3, dl = 0) { const f = 440 * 2 ** ((n - 69) / 12); this.tone(f, f * .999, .9, g, 'triangle', dl, 1); this.tone(f * 2, f * 2, .35, g * .4, 'sine', dl, 1); this.nz(2500, 1200, .03, g * .4, dl); }
  play(k) {
    if (!this.c || !this.on) return; const r = Math.random;
    switch (k) {
      case 'grab': this.nz(900, 300, .12, .3); this.tone(160, 90, .1, .2, 'triangle'); break;
      case 'step': this.nz(300 + r() * 120, 140, .07, .12); break;
      case 'jump': this.nz(500, 1300, .16, .13); this.tone(190, 320, .12, .08, 'triangle'); break;
      case 'double': this.nz(900, 2800, .3, .2, 0, 1); this.pluck(74, .12); this.pluck(81, .1, .05); break;
      case 'land': this.nz(260, 90, .13, .3); this.tone(95, 50, .12, .25); break;
      case 'dash': this.nz(700, 4200, .26, .3, 0, 1); this.tone(300, 900, .2, .06, 'sawtooth'); break;
      case 'slash': this.nz(1800, 5200, .12, .24); this.nz(4200, 1500, .10, .12, .05); break;
      case 'hit': this.nz(1500, 300, .16, .5); this.tone(220, 70, .16, .4, 'square'); this.tone(1400, 900, .08, .1, 'triangle'); break;
      case 'hurt': this.tone(260, 90, .3, .4, 'sawtooth', 0, 1); this.nz(800, 200, .25, .35); break;
      case 'die': this.tone(220, 40, 1.2, .4, 'triangle', 0, 1); this.nz(600, 80, 1, .3, 0, 1); break;
      case 'orb': this.pluck(81 + [0, 3, 5, 7, 10][r() * 5 | 0], .13); break;
      case 'heal': [69, 74, 81].forEach((n, i) => this.pluck(n, .16, i * .06)); break;
      case 'check': [62, 69, 74, 77].forEach((n, i) => this.pluck(n, .2, i * .09)); break;
      case 'petal': [62, 65, 69, 74, 77, 81].forEach((n, i) => this.pluck(n, .22, i * .13)); this.nz(3000, 7000, 1.2, .05, 0, 1); break;
      case 'vision': this.tone(220, 880, .8, .16, 'sine', 0, 1); this.tone(331, 1320, .9, .09, 'sine', .05, 1); this.nz(1000, 6000, .7, .07, 0, 1); break;
      case 'visionoff': this.tone(700, 200, .5, .1, 'sine', 0, 1); break;
      case 'bounce': this.tone(130, 520, .25, .35, 'triangle'); this.nz(300, 900, .15, .2); break;
      case 'enemydie': this.nz(1200, 150, .5, .35, 0, 1); this.tone(400, 60, .5, .25, 'triangle', 0, 1); break;
      case 'growl': this.tone(95, 62, .5, .35, 'sawtooth'); this.nz(220, 120, .45, .4); break;
      case 'stomp': this.tone(85, 28, .7, .9, 'sine', 0, 1); this.nz(300, 60, .5, .7, 0, 1); break;
      case 'throw': this.nz(300, 900, .3, .3); break;
      case 'rock': this.nz(700, 90, .35, .5, 0, 1); this.tone(120, 45, .25, .4); break;
      case 'roar': this.tone(130, 60, 1.3, .5, 'sawtooth', 0, 1); this.tone(137, 64, 1.3, .4, 'square', 0, 1); this.nz(400, 150, 1.2, .5, 0, 1); break;
      case 'crumble': this.nz(900, 200, .4, .25); break;
      case 'splash': this.nz(600, 150, .6, .5, 0, 1); break;
      case 'ui': this.pluck(74, .15); break;
      case 'text': this.nz(2200, 1800, .02, .04); break;
      case 'gate': this.nz(160, 90, 1.1, .6, 0, 1); this.tone(60, 40, 1, .5); break;
      case 'komuz': [69, 67, 65, 64, 65].forEach((n, i) => this.pluck(n, .18, i * .42)); break;
    }
  }
}
