// Share pictures (story card, before/after, two friends side by side) and saving files
// wherever the page runs.
import { ITEM } from './items.js';
import { styleName, normalize } from './looks.js';
import { compose, fetchLook } from './doll.js';
import { BG, drawBg, drawDoll, fit, picture } from './stage.js';
import { t, nm, lang, sans } from './i18n.js';
import { qr } from './qr.js';

const INK = '#2a1620', CHERRY = '#e8336f';
export const inArtifact = () => typeof window.claude?.use === 'function';
let dlP = null;
// Resolve the platform's downloads capability once, without blocking anything.
export function prepareDownloads() {
  if (!dlP) dlP = inArtifact() ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null);
  return dlP;
}
// 'saved' | 'declined' | 'fallback' (caller shows the file for a long-press save).
export async function saveBlob(blob, filename) {
  if (inArtifact()) {
    const d = await Promise.race([prepareDownloads(), new Promise((r) => setTimeout(() => r(null), 1500))]);
    if (!d) return 'fallback';
    try { await d.save({ filename, data: blob }); return 'saved'; } catch (e) { return /declin|cancel|abort/i.test(String(e?.code || e?.name || e?.message)) ? 'declined' : 'fallback'; }
  }
  try {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return 'saved';
  } catch { return 'fallback'; }
}
const SERIF = '"Playfair Display", Georgia, serif', SITE = 'kwchenm.github.io/glam360';
export const W = 1080, H = 1920;
const font = (weight, size) => `${weight} ${size}px ${sans()}`;
// Web fonts load only the characters asked for, so ask for the ones about to be drawn.
export async function fontsReady(text = '') {
  const family = { ja: '"Noto Sans JP"', ko: '"Noto Sans KR"' }[lang] || '"Noto Sans TC"';
  try { await Promise.race([Promise.all([...['500', '700', '900'].map((w) => document.fonts.load(`${w} 48px ${family}`, text)), document.fonts.load('italic 800 48px "Playfair Display"', 'Glam360 S+ABCD')]), new Promise((r) => setTimeout(r, 1800))]); } catch { /* fonts are optional */ }
}
function rrect(x, X, Y, w, h, r) { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); }
function star(x, cx, cy, r, fill) {
  x.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  x.closePath(); x.fillStyle = fill; x.fill();
}
function heart(x, cx, cy, r, fill) {
  x.beginPath(); x.moveTo(cx, cy + r * 0.9);
  x.bezierCurveTo(cx - r * 1.7, cy - r * 0.2, cx - r * 0.8, cy - r * 1.3, cx, cy - r * 0.35);
  x.bezierCurveTo(cx + r * 0.8, cy - r * 1.3, cx + r * 1.7, cy - r * 0.2, cx, cy + r * 0.9);
  x.fillStyle = fill; x.fill();
}
// One line of text, made smaller until it fits.
function line(x, text, X, Y, max, weight, size, color, align = 'left') {
  x.fillStyle = color; x.textAlign = align; x.textBaseline = 'alphabetic';
  let n = size; x.font = font(weight, n);
  while (n > size * 0.55 && x.measureText(text).width > max) x.font = font(weight, --n);
  x.fillText(text, X, Y); x.textAlign = 'left';
}
// Break text into lines: between words, or between any two Chinese or Japanese characters.
function wrap(x, text, max, rows) {
  const bits = text.match(/[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+\s*|\s+/g) || [], out = [''];
  for (const b of bits) {
    const last = out[out.length - 1];
    // closing marks never start a line
    if (last && x.measureText((last + b).trimEnd()).width > max && !/^[，。！？、」』）…·,.!?)]/.test(b)) out.push(b); else out[out.length - 1] = last + b;
  }
  if (out.length > rows) { let s = out[rows - 1].trimEnd(); while (s && x.measureText(s + '…').width > max) s = [...s].slice(0, -1).join(''); out.length = rows; out[rows - 1] = s + '…'; }
  return out.map((s) => s.trim());
}
function para(x, text, X, Y, max, rows, weight, size, color, lead = 1.36) {
  x.font = font(weight, size);
  let n = size, ls = wrap(x, text, max, 99);
  while (ls.length > rows && n > size * 0.72) { x.font = font(weight, --n); ls = wrap(x, text, max, 99); }
  if (ls.length > rows) ls = wrap(x, text, max, rows);
  x.fillStyle = color; ls.forEach((l, i) => x.fillText(l, X, Y + i * n * lead));
}
function logo(x, X, Y) {
  x.save(); x.shadowColor = 'rgba(42,22,32,0.22)'; x.shadowBlur = 30; x.shadowOffsetY = 8;
  rrect(x, X, Y, 460, 168, 36); x.fillStyle = 'rgba(255,250,251,0.95)'; x.fill(); x.restore();
  x.fillStyle = INK; x.font = `italic 800 88px ${SERIF}`; x.textAlign = 'left'; x.fillText('Glam', X + 26, Y + 88);
  const w = x.measureText('Glam').width; x.fillStyle = CHERRY; x.fillText('360', X + 26 + w, Y + 88);
  line(x, t('card.brand'), X + 30, Y + 138, 400, 700, 32, INK);
}
function medal(x, cx, cy, r, grade) {
  const top = grade[0] === 'S', g = x.createLinearGradient(cx, cy - r, cx, cy + r);
  if (top) { g.addColorStop(0, '#ffe9a8'); g.addColorStop(1, '#e8a52c'); } else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ffdbe6'); }
  x.save(); x.shadowColor = 'rgba(42,22,32,0.28)'; x.shadowBlur = 26; x.shadowOffsetY = 8;
  x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = g; x.fill(); x.restore();
  x.lineWidth = r * 0.07; x.strokeStyle = top ? '#fff6d8' : CHERRY; x.beginPath(); x.arc(cx, cy, r * 0.86, 0, 7); x.stroke();
  x.fillStyle = top ? '#6b3a00' : CHERRY; x.font = `italic 800 ${Math.round(r * (grade.length > 1 ? 0.95 : 1.15))}px ${SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(grade, cx - r * 0.05, cy + r * 0.06); x.textAlign = 'left'; x.textBaseline = 'alphabetic';
}
function qrBox(x, X, Y, size, link) {
  const m = qr(link), n = m.length, k = Math.floor(size / (n + 7)), pad = (size - k * n) / 2;
  rrect(x, X, Y, size, size, 18); x.fillStyle = '#ffffff'; x.fill();
  x.fillStyle = '#1d0f16';
  m.forEach((row, j) => row.forEach((on, i) => { if (on) x.fillRect(Math.round(X + pad) + i * k, Math.round(Y + pad) + j * k, k, k); }));
}
// The white label at the bottom of every card: what is on the left differs, the QR code does not.
function label(x, h) {
  const top = H - h - 48;
  x.save(); x.shadowColor = 'rgba(42,22,32,0.18)'; x.shadowBlur = 40; x.shadowOffsetY = 10;
  rrect(x, 48, top, W - 96, h, 44); x.fillStyle = 'rgba(255,255,255,0.96)'; x.fill(); x.restore();
  return top;
}
const QR = 330, LEFT = 96, RIGHT = W - 88;
function footer(x, bottom, link, theme) {
  if (link) {
    qrBox(x, RIGHT - QR, bottom - QR - 62, QR, link);
    line(x, t('card.scan'), RIGHT - QR / 2, bottom - 26, QR + 10, 700, 28, INK, 'center');
  }
  theme.colors.forEach((c, i) => { x.beginPath(); x.arc(LEFT + 16 + i * 44, bottom - 92, 15, 0, 7); x.fillStyle = c; x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(42,22,32,0.18)'; x.stroke(); });
  line(x, SITE, LEFT, bottom - 30, W - 2 * LEFT - QR - 40, 700, 32, '#7a5866');
}
function decorate(x, { frame = 'none', sticker = 'none' } = {}, bottom, pair = false) {
  const spots = [[92, 330, 1], [985, 420, 1.2], [70, 640, 0.8], [1010, 760, 0.8], [96, 980, 1.2], [975, 1080, 1], [180, 480, 0.6], [900, 590, 0.6]].filter(([X, y]) => y < bottom - 40 && (!pair || X < 100 || X > 970)); // two dolls leave only the edges free
  if (sticker === 'hearts') spots.forEach(([a, b, k], i) => heart(x, a, b, 38 * k, i % 2 ? '#ff8fb3' : '#e8336f'));
  if (sticker === 'stars') spots.forEach(([a, b, k], i) => star(x, a, b, 44 * k, i % 2 ? '#fff0b8' : '#f2b33d'));
  if (sticker === 'snow') spots.forEach(([a, b, k]) => {
    x.save(); x.translate(a, b); x.strokeStyle = '#ffffff'; x.lineWidth = 6 * k; x.lineCap = 'round'; x.shadowColor = 'rgba(60,90,140,0.55)'; x.shadowBlur = 10;
    for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -46 * k); x.moveTo(-14 * k, -40 * k); x.lineTo(0, -26 * k); x.lineTo(14 * k, -40 * k); x.stroke(); }
    x.restore();
  });
  if (frame === 'gold') {
    const g = x.createLinearGradient(0, 0, W, H); ['#fbe7a8', '#c98f1e', '#fff3c4', '#b87a12', '#fbe7a8'].forEach((c, i) => g.addColorStop(i / 4, c));
    x.strokeStyle = g; x.lineWidth = 22; x.strokeRect(11, 11, W - 22, H - 22); x.lineWidth = 4; x.strokeRect(32, 32, W - 64, H - 64);
  } else if (frame === 'lace') {
    x.fillStyle = '#ffffff';
    for (let i = 0; i <= 27; i++) for (const y of [0, H]) { x.beginPath(); x.arc(i * 40, y, 26, 0, 7); x.fill(); }
    for (let i = 0; i <= 48; i++) for (const X of [0, W]) { x.beginPath(); x.arc(X, i * 40, 26, 0, 7); x.fill(); }
    x.strokeStyle = '#ff9fc2'; x.lineWidth = 5; x.setLineDash([2, 14]); x.lineCap = 'round'; x.strokeRect(12, 12, W - 24, H - 24); x.setLineDash([]);
  } else if (frame === 'film') {
    x.fillStyle = '#1d1a1c'; x.fillRect(0, 0, 40, H); x.fillRect(W - 40, 0, 40, H);
    x.fillStyle = '#fffafb'; for (let y = 16; y < H; y += 56) for (const X of [9, W - 31]) { rrect(x, X, y, 22, 32, 6); x.fill(); }
  }
}
async function dollOf(look) { await fetchLook(look); return compose(look, { scale: 1.5 }); }
// A look in its backdrop, as a w x h picture with the doll framed inside rect.
async function scene(look, w, h, rect, bg = look.bg) {
  const [doll, pic] = await Promise.all([dollOf(look), picture(bg)]);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  drawBg(x, w, h, rect, bg, pic); drawDoll(x, rect, fit(rect, 'full'), doll, BG[bg].ring);
  return c;
}
function sheet() { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }
// The words that dare a friend to answer, by how good the look is.
export function hook(score, egg) {
  if (egg) return t('hook.egg');
  return t(score.total >= 90 ? 'hook.top' : score.total >= 70 ? 'hook.mid' : 'hook.low', { score: score.total, title: score.title });
}
const eggName = (score, egg) => (egg ? nm('egg', egg) : score.title);

// 1080 x 1920: the doll, her grade, the pieces, a dare and the QR code.
export async function storyCard({ look, theme, score, egg, link, nick, deco }) {
  const name = nick ? t('card.by', { nick }) : '', title = eggName(score, egg), dare = hook(score, egg);
  const pieces = Object.values(look.items).map((s) => ITEM[s.id] && nm('item', s.id, ITEM[s.id].name)).filter(Boolean).join(' · ');
  await fontsReady([name, title, dare, pieces, styleName(look), nm('theme', theme.id), t('card.theme'), t('card.brand'), t('card.scan'), t('unit.points')].join(''));
  const h = 640, [c, x] = sheet(), top = H - h - 48;
  x.drawImage(await scene(look, W, H, { x: 0, y: 214, w: W, h: top - 214 - 6 }), 0, 0);
  decorate(x, deco, top);
  logo(x, 48, 54); medal(x, W - 156, 150, 96, score.grade);
  label(x, h);
  line(x, `${t('card.theme')} · ${nm('theme', theme.id)}`, LEFT, top + 68, 560, 700, 32, CHERRY);
  line(x, styleName(look), LEFT, top + 142, 590, 900, 60, INK);
  x.textAlign = 'right'; x.fillStyle = CHERRY; x.font = `italic 800 140px ${SERIF}`;
  x.font = font(700, 34); const uw = x.measureText(t('unit.points')).width; x.fillText(t('unit.points'), RIGHT, top + 150);
  x.font = `italic 800 140px ${SERIF}`; x.fillText(String(score.total), RIGHT - uw - 14, top + 150); x.textAlign = 'left';
  for (let i = 0; i < 5; i++) star(x, LEFT + 20 + i * 48, top + 196, 20, i < score.stars ? '#f2b33d' : '#ecd9df');
  line(x, title, LEFT + 266, top + 208, 600, 900, 34, egg ? '#b77a00' : INK);
  const lw = RIGHT - QR - 40 - LEFT;
  para(x, pieces, LEFT, top + 282, lw, 3, 500, 27, '#7a5866');
  para(x, dare, LEFT, top + 420, lw, 2, 900, 42, CHERRY);
  if (name) line(x, name, LEFT + 200, H - 48 - 82, lw - 200, 700, 28, INK);
  footer(x, H - 48, link, theme);
  return c;
}

// The same girl before: bare face, T-shirt, track pants and slippers.
export const beforeLook = (look) => normalize({
  skin: look.skin, hair: { style: 'lob', bangs: 'air', base: '#4a3226', streak: 'none' }, bg: 'cream',
  mk: { eye: look.mk.eye, brow: 'soft', shadow: 'none', liner: 'none', lash: 'none', iris: 'natural', blush: 'none', lip: 'natural', lipC: '#d98880', expr: 'smile', extras: [] },
  items: { top: { id: 'tee', c1: '#ffffff' }, bottom: { id: 'jogger', c1: '#b9b2a6' }, shoes: { id: 'slide' } },
});
function tag(x, text, cx, y, bg, fg) {
  x.font = font(900, 36); const w = Math.min(x.measureText(text).width + 60, 450);
  rrect(x, cx - w / 2, y, w, 66, 33); x.fillStyle = bg; x.fill();
  line(x, text, cx, y + 46, w - 44, 900, 36, fg, 'center');
}
// Two halves side by side, each doll in her own backdrop.
async function halves(x, a, b, top) {
  const w = W / 2, rect = { x: 0, y: 318, w, h: top - 318 - 10 };
  const [l, r] = await Promise.all([scene(a, w, H, rect), scene(b, w, H, rect)]);
  x.drawImage(l, 0, 0); x.drawImage(r, w, 0);
  x.fillStyle = '#ffffff'; x.fillRect(w - 5, 0, 10, H);
}
export async function changeCard({ look, theme, score, egg, link, deco }) {
  const title = eggName(score, egg), dare = t('hook.change', { theme: nm('theme', theme.id) });
  await fontsReady([title, dare, nm('theme', theme.id), t('card.theme'), t('card.brand'), t('card.scan'), t('card.before'), t('card.after'), t('unit.points')].join(''));
  const h = 480, [c, x] = sheet(), top = H - h - 48, lw = RIGHT - QR - 40 - LEFT;
  await halves(x, beforeLook(look), look, top);
  decorate(x, deco, top, true);
  logo(x, 48, 54); medal(x, W - 156, 150, 96, score.grade);
  tag(x, t('card.before'), W / 4, 244, 'rgba(255,255,255,0.92)', INK); tag(x, t('card.after'), (W * 3) / 4, 244, CHERRY, '#ffffff');
  label(x, h);
  line(x, `${t('card.theme')} · ${nm('theme', theme.id)}`, LEFT, top + 70, lw, 700, 32, CHERRY);
  line(x, `${score.total} ${t('unit.points')} · ${title}`, LEFT, top + 140, lw, 900, 48, INK);
  para(x, dare, LEFT, top + 230, lw, 3, 900, 42, CHERRY);
  footer(x, H - 48, link, theme);
  return c;
}
// me and rival: { look, nick, score, grade }
export async function duoCard({ me, rival, theme, link, deco }) {
  const win = me.score === rival.score ? t('duo.tie') : t('duo.win', { nick: me.score > rival.score ? me.nick : rival.nick });
  await fontsReady([win, me.nick, rival.nick, nm('theme', theme.id), t('duo.title'), t('duo.dare'), t('card.theme'), t('card.brand'), t('card.scan'), t('unit.points')].join(''));
  const h = 480, [c, x] = sheet(), top = H - h - 48, lw = RIGHT - QR - 40 - LEFT;
  await halves(x, rival.look, me.look, top);
  decorate(x, deco, top, true);
  logo(x, 48, 54);
  [[rival, W / 4], [me, (W * 3) / 4]].forEach(([p, cx]) => tag(x, p.nick, cx, 244, 'rgba(255,255,255,0.92)', INK));
  medal(x, W / 2 - 92, top - 76, 62, rival.grade); medal(x, W / 2 + 92, top - 76, 62, me.grade);
  label(x, h);
  line(x, `${t('duo.title')} · ${nm('theme', theme.id)}`, LEFT, top + 70, lw, 700, 32, CHERRY);
  x.font = `italic 800 92px ${SERIF}`; x.fillStyle = INK; x.fillText(`${rival.score} : ${me.score}`, LEFT, top + 168);
  line(x, win, LEFT, top + 232, lw, 900, 40, INK);
  para(x, t('duo.dare'), LEFT, top + 296, lw, 2, 700, 32, CHERRY);
  footer(x, H - 48, link, theme);
  return c;
}
export const toBlob = (c, type = 'image/png', q) => new Promise((r) => c.toBlob(r, type, q));

// ---------- the 3 second makeover clip ----------
const CLIP = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
export const canRecord = () => typeof MediaRecorder === 'function' && !!HTMLCanvasElement.prototype.captureStream && CLIP.some((m) => MediaRecorder.isTypeSupported(m));
export async function changeClip({ look, theme, score, egg }, onStep = () => {}) {
  const w = 720, h = 1280, type = CLIP.find((m) => MediaRecorder.isTypeSupported(m)), rect = { x: 0, y: 150, w, h: 940 }, before = beforeLook(look);
  const title = eggName(score, egg), words = nm('theme', theme.id);
  const [a, b, pa, pb] = await Promise.all([dollOf(before), dollOf(look), picture(before.bg), picture(look.bg), fontsReady(title + words + t('card.before') + t('unit.points'))]);
  const layer = (bg, pic) => { const c = document.createElement('canvas'); c.width = w; c.height = h; drawBg(c.getContext('2d'), w, h, rect, bg, pic); return c; };
  const ba = layer(before.bg, pa), bb = layer(look.bg, pb), c = document.createElement('canvas'), v = fit(rect, 'full');
  c.width = w; c.height = h;
  const x = c.getContext('2d'), SWAP = 1.3, END = 3.2;
  const bits = Array.from({ length: 70 }, (_, i) => ({ x: Math.random() * w, y: -Math.random() * 700, s: 420 + Math.random() * 300, r: 6 + Math.random() * 8, c: ['#ff7aa2', '#ffd27a', '#ffffff', '#c4b0d6'][i % 4] }));
  const draw = (s) => {
    const on = s >= SWAP;
    // she turns faster and faster, then the new look stands out of the flash
    const turn = on ? (s < SWAP + 0.5 ? Math.cos(Math.PI * 2 * (1 - (1 - (s - SWAP) / 0.5) ** 2)) : 1) : s < 0.5 ? 1 : Math.cos(Math.PI * 4 * ((s - 0.5) / 0.8) ** 2);
    x.drawImage(on ? bb : ba, 0, 0); drawDoll(x, rect, v, on ? b : a, BG[on ? look.bg : before.bg].ring, 0, turn);
    if (on) for (const p of bits) { x.fillStyle = p.c; x.fillRect(p.x, p.y + (s - SWAP) * p.s, p.r, p.r * 1.5); }
    const f = 1 - Math.abs(s - SWAP) / 0.28; if (f > 0) { x.fillStyle = `rgba(255,255,255,${f})`; x.fillRect(0, 0, w, h); }
    if (!on) tag(x, t('card.before'), w / 2, 70, 'rgba(255,255,255,0.92)', INK);
    else if (s > SWAP + 0.35) {
      rrect(x, 40, h - 178, w - 80, 138, 32); x.fillStyle = 'rgba(255,255,255,0.95)'; x.fill();
      line(x, `${words} · ${score.total} ${t('unit.points')} · ${title}`, w / 2, h - 118, w - 140, 900, 38, INK, 'center');
      line(x, SITE, w / 2, h - 66, w - 140, 700, 28, CHERRY, 'center');
      medal(x, w - 100, 110, 66, score.grade);
    }
  };
  draw(0);
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 5e6 }), parts = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const done = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = () => no(new Error('recording failed')); });
  rec.start(250);
  const t0 = performance.now();
  await new Promise((ok) => { const step = () => { const s = (performance.now() - t0) / 1000; draw(Math.min(s, END)); onStep(Math.min(1, s / END)); if (s < END) setTimeout(step, 1000 / 30); else ok(); }; step(); });
  rec.stop(); await done;
  const mime = type.split(';')[0];
  return { blob: new Blob(parts, { type: mime }), ext: mime === 'video/mp4' ? 'mp4' : 'webm' };
}
