// Клавиатура, сенсор (стик + 4 кнопки), геймпад
export class Input {
  constructor() {
    this.k = new Set(); this.x = 0; this.y = 0; this.sy = 0; this.climbing = false; this.jump = this.attack = this.dash = this.vision = this.down = false; this.touch = matchMedia('(pointer: coarse)').matches; this.st = null; this.tb = {}; this.any = null; this.pausePressed = null; this.enabled = true;
    // ПК: две раскладки сразу — «стрелки + Z/X/C» (как в Hollow Knight) и «WASD + пробел/мышь» (как в Ori)
    const M = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'j', KeyZ: 'j', KeyK: 'j', KeyW: 'u', ArrowUp: 'u', KeyS: 'n', ArrowDown: 'n', KeyJ: 'a', KeyX: 'a', KeyC: 'd', KeyL: 'd', ShiftLeft: 'd', ShiftRight: 'd', KeyE: 'v', KeyF: 'v', KeyV: 'v', Tab: 'v', KeyQ: 'b', KeyI: 'b' };
    addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') this.pausePressed?.(); if (M[e.code]) { if (!e.repeat) this.k.add(M[e.code]); if (this.enabled || e.code === 'Tab') e.preventDefault(); } if (!e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ')) this.any?.(); });
    addEventListener('keyup', e => { if (M[e.code]) this.k.delete(M[e.code]); }); addEventListener('blur', () => { this.k.clear(); this.mouse = this.rmb = false; });
    // мышь: левая — удар, правая — защита (держать)
    addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.target.tagName === 'CANVAS') { if (e.button === 0) this.mouse = true; if (e.button === 2) this.rmb = true; } if (e.pointerType === 'touch' && !this.touch) { this.touch = true; this.onTouch?.(); } }); addEventListener('pointerup', e => { if (e.button === 0) this.mouse = false; if (e.button === 2) this.rmb = false; });
    addEventListener('contextmenu', e => { if (e.target.tagName === 'CANVAS') e.preventDefault(); });
  }
  mount(el) { // сенсорные кнопки
    el.innerHTML = `<div id="stick"><i></i></div><button class="tb j" data-b="j"></button><button class="tb a" data-b="a"></button><button class="tb d" data-b="d"></button><button class="tb v" data-b="v"></button><button class="tb b" data-b="b"></button>`;
    const ic = { b: '<path d="M12 2l8 3v6c0 5.5-3.6 9.6-8 11-4.4-1.4-8-5.5-8-11V5z" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 6v12M8 10h8" stroke="currentColor" stroke-width="1.8"/>',j: '<path d="M12 4l7 8h-4v8H9v-8H5z"/>', a: '<path d="M4 20l3-3m-1-3l4 4M8 15L19 4l1 1L9 16z" fill="none" stroke="currentColor" stroke-width="2"/>', d: '<path d="M3 8h8M3 12h6M3 16h8M12 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2"/>', v: '<path d="M2 12q10-11 20 0q-10 11-20 0z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.2"/>' };
    el.querySelectorAll('.tb').forEach(b => {
      b.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor">${ic[b.dataset.b]}</svg>`; const k = b.dataset.b;
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.k.add(k); b.classList.add('on'); }); const up = () => { this.k.delete(k); b.classList.remove('on'); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    });
    const s = el.querySelector('#stick'), n = s.firstChild; let id = null, ox = 0, oy = 0;
    s.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; s.setPointerCapture(id); ox = e.clientX; oy = e.clientY; n.style.left = ox + 'px'; n.style.top = oy + 'px'; s.classList.add('on'); });
    s.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let d = Math.max(-60, Math.min(60, e.clientX - ox)); let dy = Math.max(-60, Math.min(60, e.clientY - oy)); this.st = Math.abs(d) < 12 ? 0 : Math.max(-1, Math.min(1, d / 42)); this.sy = Math.abs(dy) < 14 ? 0 : Math.max(-1, Math.min(1, -dy / 42)); n.style.setProperty('--dx', d + 'px'); n.style.setProperty('--dy', dy + 'px'); });
    const end = e => { if (e.pointerId !== id) return; id = null; this.st = null; this.sy = 0; s.classList.remove('on'); n.style.setProperty('--dx', '0px'); n.style.setProperty('--dy', '0px'); n.style.left = n.style.top = ''; }; s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
  }
  poll() {
    const k = this.k; let x = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0); if (this.st !== null) x = this.st; let y = (k.has('u') ? 1 : 0) - (k.has('n') ? 1 : 0); if (this.st !== null) y = this.sy; let j = k.has('j'), a = k.has('a') || !!this.mouse, d = k.has('d'), v = k.has('v'), bl = k.has('b') || !!this.rmb;
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
    if (gp) { const gx = gp.axes[0]; if (Math.abs(gx) > .25) x = gx; if (Math.abs(gp.axes[1]) > .35) y = -gp.axes[1]; const B = i => gp.buttons[i]?.pressed; if (B(12)) y = 1; if (B(13)) y = -1; if (B(14)) x = -1; if (B(15)) x = 1; j ||= B(0); a ||= B(2); d ||= B(1) || B(7); v ||= B(3); bl ||= B(4) || B(6); if (B(0) && !this._g) this.any?.(); this._g = B(0); if (B(9) && !this._p) this.pausePressed?.(); this._p = B(9); }
    this.x = x; this.y = y; this.jump = j; this.attack = a; this.dash = d; this.vision = v; this.block = bl;
  }
}
