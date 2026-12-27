// Интерфейс поверх 3D (обычный HTML)
import { T } from './texts.js';
const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms));
export class UI {
  constructor(g) {
    this.g = g; this.tapQ = null; $('#tap').addEventListener('pointerdown', e => { e.preventDefault(); this.tap(); });
    document.querySelectorAll('.frame').forEach(f => { for (const c of ['tl', 'tr', 'bl', 'br']) f.insertAdjacentHTML('beforeend', `<svg class="c ${c}"><use href="#corner"/></svg>`); });
    this.por = {}; for (const n of ['hero', 'skorohod', 'zorkiy', 'bektoro', 'horse']) { const i = new Image(); i.src = `assets/p_${n}.png`; this.por[n] = i; }
  }
  loading(on, title = '', tip = '') { const e = $('#load'); if (on) { e.querySelector('span').textContent = title; e.querySelector('p').textContent = tip; } e.classList.toggle('on', on); }
  tap() { if (this.tapQ) { const f = this.tapQ; this.tapQ = null; f(); } }
  waitTap() { return new Promise(r => this.tapQ = r); }
  load(p) { $('#bar i').style.width = (p * 100) + '%'; }
  // «Made by Belgi»
  async intro(ready) {
    const v = $('#logo video'), t0 = performance.now(); $('#logo').classList.add('go'); try { await v.play(); } catch (e) { $('#logo').classList.add('still'); }
    const art = $('#keyart img').decode().catch(() => {}); // картинка меню должна быть готова до ухода логотипа, иначе мелькает 3D-сцена
    await Promise.all([wait(4700), ready, Promise.race([art, wait(15000)])]); $('#logo').classList.add('out'); await wait(900); $('#logo').remove();
  }
  hud(on) { $('#hud').hidden = !on; $('#touch').hidden = !(on && this.g.inp.touch); }
  hp(n, tumar) { if (tumar !== undefined) this.tm = tumar; $('#hp').innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('') + `<b class="tumar ${this.tm ? 'on' : ''}" title="Тумар — оберег, спасает от смерти один раз за уровень"></b>`; $('#hp').classList.toggle('low', n <= 1); const m = $('#soul .med svg'); if (m) m.style.opacity = .35 + n / 6 * .65; }
  orbs(n) { $('#orbs b').textContent = n; }
  petals(a) { $('#pet').innerHTML = [1, 2, 3].map(i => `<i class="${a.includes(i) ? 'on' : ''}"></i>`).join(''); }
  abil(k, vis, cd) { const b = document.querySelector('.tb.' + k); b.hidden = !vis; b.style.setProperty('--cd', cd); const s = $('#ab-' + k); s.hidden = !vis || this.g.inp.touch; s.style.setProperty('--cd', cd); }
  boss(k, name) { if (name) $('#boss b').textContent = name; if (k === null) { $('#boss').classList.remove('on'); return; } $('#boss').classList.add('on'); $('#boss i').style.width = Math.max(0, k * 100) + '%'; }
  hint(t) { const e = $('#hint'); e.textContent = t; e.classList.add('on'); clearTimeout(this.ht); this.ht = setTimeout(() => e.classList.remove('on'), 4600); }
  cap(t, ms = 3800) { const e = $('#cap'); e.textContent = t; e.classList.add('on'); clearTimeout(this.ct); this.ct = setTimeout(() => e.classList.remove('on'), ms); }
  async fade(on, ms = 450, white) { const e = $('#fade'); e.style.background = white ? '#fff6ea' : '#000'; e.style.transitionDuration = ms + 'ms'; e.classList.toggle('on', on); await wait(ms + 20); }
  async title(n) { const e = $('#ttl'); e.innerHTML = `<small>Уровень ${n}</small><span>${T.names[n]}</span><svg viewBox="0 0 200 20"><path d="M0 10h70m60 0h70M100 2l8 8-8 8-8-8zM84 10q-8-9-12 0 4 6 8 0M116 10q8-9 12 0-4 6-8 0" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`; e.classList.add('on'); await wait(2600); e.classList.remove('on'); }
  async type(el, s) { el.textContent = ''; let skip = false; const p = new Promise(r => { this.tapQ = () => { skip = true; r(); }; }); for (let i = 0; i < s.length && !skip; i++) { el.textContent += s[i]; if (i % 3 === 0) this.g.snd('text'); await wait(26); } el.textContent = s; this.tapQ = null; }
  async dialog(lines, onEv) {
    const d = $('#dlg'); d.hidden = false; $('#tap').hidden = false;
    for (const [w, s, ev] of lines) { d.className = 'frame ' + (w || 'note'); d.querySelector('b').textContent = T.who[w] || ''; const im = d.querySelector('.por img'), pr = this.por[w]; d.querySelector('.por').style.display = pr && pr.naturalWidth ? '' : 'none'; if (pr) im.src = pr.src; if (ev) onEv?.(ev); await this.type(d.querySelector('p'), s); d.classList.add('wait'); await this.waitTap(); d.classList.remove('wait'); }
    d.hidden = true; $('#tap').hidden = true;
  }
  async memory(title, lines, cls = '') {
    const m = $('#mem'); m.className = cls; m.hidden = false; $('#tap').hidden = false; m.querySelector('h2').textContent = title; const p = m.querySelector('div'); p.innerHTML = ''; await wait(50); m.classList.add('on'); await wait(700);
    for (const s of lines) { const e = document.createElement('p'); p.append(e); await this.type(e, s); await Promise.race([this.waitTap(), wait(3200)]); this.tapQ = null; }
    m.classList.add('wait'); await this.waitTap(); m.classList.remove('on', 'wait'); $('#tap').hidden = true; await wait(700); m.hidden = true;
  }
  // сюжетная сцена: картинка assets/sc_<ключ>.jpg (или видео sc_<ключ>.mp4, если ключ в T.scVideo) с медленным наездом и текстом внизу
  async scene(lines, imgs = [], title = '') {
    const m = $('#scn'), pic = m.querySelector('.pic'), tx = m.querySelector('p'); m.querySelector('h2').textContent = title; m.hidden = false; tx.textContent = '';
    if (!m.dataset.t) { m.dataset.t = 1; m.addEventListener('pointerdown', e => { e.preventDefault(); this.tap(); }); }
    const show = k => { [...pic.children].forEach(c => { c.classList.add('old'); setTimeout(() => c.remove(), 1000); }); if ((T.scVideo || []).includes(k)) { const v = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, autoplay: true, loop: true, src: `assets/sc_${k}.mp4` }); pic.append(v); v.play().catch(() => {}); } else { const im = new Image(); im.src = `assets/sc_${k}.jpg`; pic.append(im); } pic.classList.remove('kb'); void pic.offsetWidth; pic.classList.add('kb'); };
    await wait(30); m.classList.add('on');
    for (let i = 0; i < lines.length; i++) { if (imgs[i]) show(imgs[i]); await wait(i ? 300 : 800); await this.type(tx, lines[i]); m.classList.add('wait'); await Promise.race([this.waitTap(), wait(5200)]); this.tapQ = null; m.classList.remove('wait'); }
    m.classList.remove('on'); await wait(800); m.hidden = true; pic.innerHTML = '';
  }
  async black(lines) { const m = $('#blk'); m.hidden = false; $('#tap').hidden = false; for (const s of lines) { m.innerHTML = ''; const e = document.createElement('p'); e.textContent = s; m.append(e); await wait(40); e.classList.add('on'); await Promise.race([this.waitTap(), wait(3600)]); this.tapQ = null; e.classList.remove('on'); await wait(450); } m.hidden = true; $('#tap').hidden = true; }
  menu(items, o = {}) { // items: [текст, функция, выключено]
    const m = $('#menu'); m.hidden = false; m.className = o.cls || ''; const L = m.querySelector('nav'); L.innerHTML = ''; L.classList.toggle('cards', !!o.cards); m.querySelector('header').hidden = !!o.sub; m.querySelector('h3').textContent = o.sub || ''; m.querySelector('h3').hidden = !o.sub;
    if (o.html) L.insertAdjacentHTML('beforeend', o.html);
    items.forEach(([t, f, off, bg, sm]) => { const b = document.createElement('button'); b.textContent = t; if (sm) b.insertAdjacentHTML('afterbegin', `<small>${sm}</small>`); if (bg) b.style.setProperty('--bgc', bg); b.disabled = !!off; b.onclick = () => { this.g.snd('ui'); f(b); }; L.append(b); }); const f = L.querySelector('button:not(:disabled)'); if (f && !this.g.inp.touch) f.focus({ preventScroll: true });
  }
  hideMenu() { $('#menu').hidden = true; }
  async end(lines) { const m = $('#blk'); m.hidden = false; m.className = 'light'; for (const s of lines) { m.innerHTML = ''; const e = document.createElement('p'); e.textContent = s; m.append(e); await wait(40); e.classList.add('on'); await wait(4200); e.classList.remove('on'); await wait(700); } m.innerHTML = `<p class="on fin">${T.endTitle}<small>${T.thanks}</small><em>Made by Belgi</em></p>`; $('#tap').hidden = false; await wait(1500); await this.waitTap(); $('#tap').hidden = true; m.hidden = true; m.className = ''; }
  dbg(s) { $('#dbg').textContent = s; }
}
