// The screen behind the menu: backdrop, the doll, framing, touch and sparkles.
import { clamp, rng } from './util.js';
import { cnv, starPath } from './tex.js';
import { image } from './assets.js';
import { DOLL, Doll } from './doll.js';

export const BGS = [
  { id: 'blush', name: '粉霧攝影棚', top: '#fbe8ed', bot: '#efc0cc', ring: '#ff8fb3' },
  { id: 'cream', name: '奶油白', top: '#fffaf3', bot: '#ecd8c6', ring: '#e7b88c' },
  { id: 'sky', name: '晴空', top: '#bfdfff', bot: '#f7fbff', ring: '#77b6ff' },
  { id: 'sakura', name: '櫻花季', top: '#ffdce7', bot: '#fff6f9', ring: '#ff9fc2' },
  { id: 'night', name: '紅毯之夜', top: '#240b15', bot: '#4f1a2e', ring: '#ffd27a' },
  { id: 'xmas', name: '聖誕雪夜', top: '#123229', bot: '#2b5a45', ring: '#ff5d5d' },
  { id: 'beach', name: '海島度假', top: '#79d0e6', bot: '#fff0d4', ring: '#ffb56b' },
  { id: 'candy', name: '甜點屋', top: '#ffd3e4', bot: '#fff1e6', ring: '#ff8fb3' },
];
export const BG = Object.fromEntries(BGS.map((b) => [b.id, b]));
// Where the floor of each backdrop (assets/bg) begins, from the bottom of the picture.
const FLOOR = { blush: 0.37, cream: 0.35, sky: 0.4, sakura: 0.42, night: 0.27, xmas: 0.3, beach: 0.36, candy: 0.36 };
const PICTURES = new Map();
export function picture(id) {
  if (!PICTURES.has(id)) PICTURES.set(id, image(`bg/${id}.webp`).catch(() => null));
  return PICTURES.get(id);
}

// What each view shows, in doll pixels: centre height, then the height and width to fit.
export const FOCUS = {
  full: { y: 648, h: 1250, w: 600 }, upper: { y: 390, h: 730, w: 600 }, face: { y: 318, h: 500, w: 470 },
  torso: { y: 555, h: 760, w: 540 }, feet: { y: 1085, h: 420, w: 420 }, mid: { y: 850, h: 800, w: 540 },
};

export function fit(rect, focus, zoom = 1) {
  const f = FOCUS[focus] || FOCUS.full;
  return { s: Math.min(rect.h / f.h, rect.w / f.w) / zoom, x: DOLL.cx, y: f.y };
}

// Fill the view with the backdrop without distorting it, its floor close to the doll's feet.
export function drawBg(ctx, W, H, rect, id, pic) {
  const b = BG[id] || BGS[0];
  const full = fit(rect, 'full'), feet = rect.y + rect.h / 2 + (DOLL.floor - full.y) * full.s;
  if (!pic) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, b.top); g.addColorStop(1, b.bot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    return;
  }
  const f = 1 - (FLOOR[id] ?? 0.36), at = clamp((feet - 0.012 * H) / H, 0.2, 0.92);
  const cover = Math.max(W / pic.width, H / pic.height);
  const s = Math.min(cover * 1.3, Math.max(cover, (at * H) / (pic.height * f), ((1 - at) * H) / (pic.height * (1 - f))));
  const w = pic.width * s, h = pic.height * s;
  ctx.drawImage(pic, (W - w) / 2, clamp(at * H - h * f, H - h, 0), w, h);
}

// The doll standing on its shadow. v = { s, x, y } places doll pixel (x, y) at the rect's middle.
// turn squeezes her sideways (1 .. -1), which reads as a spin.
export function drawDoll(ctx, rect, v, doll, ring, breath = 0, turn = 1) {
  const ox = rect.x + rect.w / 2 - v.x * v.s, oy = rect.y + rect.h / 2 - v.y * v.s;
  const fx = ox + DOLL.cx * v.s, fy = oy + DOLL.floor * v.s;
  ctx.save();
  ctx.translate(fx, fy - 4 * v.s); ctx.scale(1, 0.2);
  const r = 190 * v.s, g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, 'rgba(60,24,40,0.34)'); g.addColorStop(0.7, 'rgba(60,24,40,0.14)'); g.addColorStop(1, 'rgba(60,24,40,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 7 * v.s; ctx.strokeStyle = ring; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(0, 0, 215 * v.s, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (!doll) return;
  const k = 1 + breath;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.save(); ctx.translate(fx, 0); ctx.scale(Math.abs(turn) < 0.06 ? 0.06 : turn, 1);
  ctx.drawImage(doll, -DOLL.cx * v.s, fy - DOLL.floor * v.s * k, DOLL.w * v.s, DOLL.h * v.s * k);
  ctx.restore();
}
// How far round she is, t seconds into the two turns of the runway.
const SPIN = 1.7;
export const turnAt = (t) => (t >= SPIN ? 1 : Math.cos(Math.PI * 4 * (1 - (1 - t / SPIN) ** 2.4)));

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.doll = new Doll(1.5);
    this.view = { zoom: 1, px: 0, py: 0, s: 0, x: DOLL.cx, y: FOCUS.full.y };
    this.focusId = 'full'; this.rect = { x: 0, y: 0, w: 1, h: 1 }; this.snap = false; this.drag = false;
    this.closed = false; this.t = 0; this.show = null;
    this.fx = new Sparkles();
    this.bgId = null; this.bg = null;
    this.setBg('blush');
    this.bindInput(canvas);
  }
  setBg(id) {
    const b = BG[id] || BGS[0];
    if (b.id === this.bgId) return;
    this.bgId = b.id; this.bg = null;
    picture(b.id).then((im) => { if (im && this.bgId === b.id) this.bg = im; });
  }
  setFocus(id) { if (!FOCUS[id]) return; this.focusId = id; this.view.zoom = 1; this.view.px = this.view.py = 0; }
  // Anything but the plain full view: the game then offers a way back.
  get away() { return this.focusId !== 'full' || this.view.zoom < 0.98 || this.view.zoom > 1.02; }
  // The runway: two turns, camera flashes and confetti. calm = confetti only.
  runway(calm = false) {
    this.setFocus('full');
    this.show = { t: calm ? SPIN : 0, flashes: calm ? [] : [0.15, 0.7, 1.25, 1.75].map((at, i) => ({ at, x: DOLL.cx + (i % 2 ? 1 : -1) * (250 + 40 * i), y: 230 + 130 * i })) };
    this.fx.confetti(calm ? 40 : 90);
  }
  setRect(x, y, w, h) { this.rect = { x, y, w: Math.max(1, w), h: Math.max(1, h) }; }
  setDPR(x) { this.dpr = x; this.resize(); }
  resize() {
    const c = this.canvas, w = Math.round(c.clientWidth * this.dpr), h = Math.round(c.clientHeight * this.dpr);
    if (w && h && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; }
  }
  update(dt) {
    this.t += dt;
    const v = this.view, want = fit(this.rect, this.focusId, v.zoom), k = this.snap || !v.s ? 1 : 1 - Math.exp(-dt * 8);
    v.s += (want.s - v.s) * k;
    v.x += (clamp(want.x + v.px, 170, 790) - v.x) * k;
    v.y += (clamp(want.y + v.py, 120, 1200) - v.y) * k;
    this.fx.update(dt);
    if (this.show && (this.show.t += dt) > 2.6) this.show = null;
  }
  render() {
    const ctx = this.ctx, d = this.dpr, W = this.canvas.width / d, H = this.canvas.height / d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    drawBg(ctx, W, H, this.rect, this.bgId, this.bg);
    drawDoll(ctx, this.rect, this.view, this.doll.picture(this.closed), BG[this.bgId].ring, 0.0035 * Math.sin(this.t * 2.1), this.show ? turnAt(this.show.t) : 1);
    for (const f of this.show?.flashes || []) this.fx.flash(ctx, this.rect, this.view, f, this.show.t - f.at);
    this.fx.draw(ctx, this.rect, this.view);
  }
  // One still at w x h with the figure framed inside rect; the live view is untouched.
  capture(w, h, rect, { focus = 'full', zoom = 1 } = {}) {
    const out = cnv(w, h), ctx = out.getContext('2d');
    drawBg(ctx, w, h, rect, this.bgId, this.bg);
    drawDoll(ctx, rect, fit(rect, focus, zoom), this.doll.picture(false), BG[this.bgId].ring);
    return out;
  }
  bindInput(el) {
    const pts = new Map();
    let last = null, pinch = 0, tapT = 0;
    const zoom = (f) => { this.view.zoom = clamp(this.view.zoom * f, 0.4, 1.35); if (this.view.zoom >= 0.98) this.view.px = this.view.py = 0; };
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      this.drag = true; last = [e.clientX, e.clientY];
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
      const now = performance.now();
      if (now - tapT < 300 && pts.size === 1) this.onDoubleTap?.();
      else if (pts.size === 1) this.tap(e.clientX, e.clientY);
      tapT = now;
    });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch > 0 && d > 0) zoom(pinch / d);
        pinch = d; return;
      }
      const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY];
      // close up, a drag looks around; in the full view there is nothing to move
      if (this.view.zoom < 0.98 || this.focusId !== 'full') { this.view.px -= dx / this.view.s; this.view.py -= dy / this.view.s; }
      this.view.px = clamp(this.view.px, -310, 310);
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size === 0) this.drag = false; pinch = 0; if (pts.size === 1) last = [...pts.values()][0]; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  }
  // A few sparkles where the doll is touched.
  tap(cx, cy) {
    const r = this.canvas.getBoundingClientRect(), v = this.view, R = this.rect;
    const x = v.x + (cx - r.left - (R.x + R.w / 2)) / v.s, y = v.y + (cy - r.top - (R.y + R.h / 2)) / v.s;
    if (x > 250 && x < 710 && y > 80 && y < 1240) this.fx.pop(x, y, '#fff2a8', 40, 8);
  }
}

// Twinkles that drift around the doll and a burst when something changes. Doll coordinates.
export class Sparkles {
  constructor() {
    this.sprites = new Map();
    const R = rng(2);
    this.a = Array.from({ length: 16 }, () => ({ x: DOLL.cx + (R() - 0.5) * 760, y: R() * 1200, s: R() * 6, v: 14 + R() * 22, r: 8 + R() * 14 }));
    this.b = []; this.c = [];
    this.t = 0;
  }
  confetti(n) {
    const colors = ['#ff7aa2', '#ffd27a', '#9ad0e0', '#c4b0d6', '#ffffff', '#e8336f'];
    for (let i = 0; i < n; i++) this.c.push({ x: DOLL.cx + (Math.random() - 0.5) * 820, y: 40 - Math.random() * 620, vx: (Math.random() - 0.5) * 60, vy: 330 + Math.random() * 260, a: Math.random() * 6, va: (Math.random() - 0.5) * 12, w: 10 + Math.random() * 12, c: colors[i % colors.length] });
  }
  // A camera flash, one soft burst of light.
  flash(ctx, rect, v, f, t) {
    if (t < 0 || t > 0.3) return;
    const x = rect.x + rect.w / 2 + (f.x - v.x) * v.s, y = rect.y + rect.h / 2 + (f.y - v.y) * v.s, r = 230 * v.s, g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save(); ctx.globalAlpha = 1 - t / 0.3; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
  }
  sprite(color) {
    if (this.sprites.has(color)) return this.sprites.get(color);
    const c = cnv(64), x = c.getContext('2d');
    x.translate(32, 32);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 31); g.addColorStop(0, color); g.addColorStop(0.3, color + '66'); g.addColorStop(1, color + '00');
    x.fillStyle = g; x.fillRect(-32, -32, 64, 64);
    x.fillStyle = '#ffffff'; starPath(x, 0, 0, 30, 4, 0.14); x.fill();
    this.sprites.set(color, c);
    return c;
  }
  pop(x, y, color = '#ffc2dc', spread = 90, n = 22) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, e = 60 + Math.random() * 190, life = 0.6 + Math.random() * 0.5;
      this.b.push({ x: x + Math.cos(a) * spread * 0.5, y: y + Math.sin(a) * spread * 0.5, vx: Math.cos(a) * e, vy: Math.sin(a) * e - 90, life, max: life, r: 10 + Math.random() * 18, c: color });
    }
    if (this.b.length > 140) this.b.splice(0, this.b.length - 140);
  }
  update(dt) {
    this.t += dt;
    for (const p of this.a) { p.y -= p.v * dt; if (p.y < 40) p.y = 1240; }
    for (const p of this.b) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt; p.vx *= 0.97; }
    this.b = this.b.filter((p) => p.life > 0);
    for (const p of this.c) { p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; }
    if (this.c.length) this.c = this.c.filter((p) => p.y < 1300);
  }
  draw(ctx, rect, v) {
    const ox = rect.x + rect.w / 2 - v.x * v.s, oy = rect.y + rect.h / 2 - v.y * v.s;
    ctx.save();
    const put = (p, color, r, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.drawImage(this.sprite(color), ox + (p.x - r) * v.s, oy + (p.y - r) * v.s, r * 2 * v.s, r * 2 * v.s);
    };
    for (const p of this.a) { const tw = Math.max(0, Math.sin(this.t * 2.2 + p.s)) ** 3; if (tw > 0.02) put(p, '#ffd9ec', p.r, tw * 0.85); }
    for (const p of this.b) { const k = Math.max(0, p.life / p.max); put(p, p.c, p.r * (0.5 + k * 0.5), Math.min(1, k * 1.8)); }
    ctx.globalAlpha = 1;
    for (const p of this.c) {
      ctx.save(); ctx.translate(ox + p.x * v.s, oy + p.y * v.s); ctx.rotate(p.a); ctx.scale(1, Math.cos(p.a * 2));
      ctx.fillStyle = p.c; ctx.fillRect((-p.w / 2) * v.s, (-p.w / 3) * v.s, p.w * v.s, p.w * 0.66 * v.s); ctx.restore();
    }
    ctx.restore();
  }
}
