// Story card image and saving files wherever the page runs.
import { ITEM } from './items.js';
import { styleName } from './looks.js';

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
export async function fontsReady() {
  try { await Promise.race([Promise.all(['700 48px "Noto Sans TC"', '900 48px "Noto Sans TC"', 'italic 800 48px "Playfair Display"'].map((f) => document.fonts.load(f, 'Glam360百變穿搭今日主題分'))), new Promise((r) => setTimeout(r, 1500))]); } catch { /* fonts are optional */ }
}
const SANS = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif', SERIF = '"Playfair Display", Georgia, serif';
function rrect(x, X, Y, W, H, r) { x.beginPath(); x.roundRect ? x.roundRect(X, Y, W, H, r) : x.rect(X, Y, W, H); }
function star(x, cx, cy, r, fill) {
  x.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  x.closePath(); x.fillStyle = fill; x.fill();
}
// 1080 x 1920 card: the doll on top, a white label with the theme, score and pieces below.
export async function storyCard(stage, look, theme, score) {
  await fontsReady();
  const W = 1080, Hh = 1920, panel = 560;
  const shot = stage.capture(W, Hh, { x: 0, y: 232, w: W, h: Hh - 232 - panel - 4 }, { focus: 'full' });
  const c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const x = c.getContext('2d');
  x.drawImage(shot, 0, 0);
  x.save(); x.shadowColor = 'rgba(42,22,32,0.22)'; x.shadowBlur = 30; x.shadowOffsetY = 8;
  rrect(x, 48, 58, 500, 176, 36); x.fillStyle = 'rgba(255,250,251,0.95)'; x.fill(); x.restore();
  x.fillStyle = INK; x.textBaseline = 'alphabetic';
  x.font = `italic 800 92px ${SERIF}`; x.fillText('Glam', 72, 150);
  const gw = x.measureText('Glam').width; x.fillStyle = CHERRY; x.fillText('360', 72 + gw, 150);
  x.fillStyle = INK; x.font = `700 34px ${SANS}`; x.fillText('百變穿搭 · 紙娃娃換裝', 78, 200);
  const top = Hh - panel - 30;
  x.save(); x.shadowColor = 'rgba(42,22,32,0.18)'; x.shadowBlur = 40; x.shadowOffsetY = 10;
  rrect(x, 56, top, W - 112, panel - 26, 44); x.fillStyle = 'rgba(255,255,255,0.95)'; x.fill(); x.restore();
  const L = 104;
  x.fillStyle = CHERRY; x.font = `700 34px ${SANS}`; x.fillText(`今日主題 · ${theme.name}`, L, top + 74);
  x.fillStyle = INK; x.font = `900 66px ${SANS}`; x.fillText(styleName(look), L, top + 160);
  if (score) {
    x.textAlign = 'right'; x.fillStyle = CHERRY; x.font = `italic 800 150px ${SERIF}`; x.fillText(String(score.total), W - 150, top + 170);
    x.font = `700 36px ${SANS}`; x.fillText('分', W - 100, top + 170); x.textAlign = 'left';
    for (let i = 0; i < 5; i++) star(x, L + 22 + i * 52, top + 222, 21, i < score.stars ? '#f2b33d' : '#ecd9df');
    x.fillStyle = INK; x.font = `700 34px ${SANS}`; x.fillText(score.title, L + 280, top + 235);
  }
  const names = Object.values(look.items).map((s) => ITEM[s.id]?.name).filter(Boolean);
  x.fillStyle = '#7a5866'; x.font = `500 32px ${SANS}`;
  const lines = []; let cur = '';
  for (const n of names) { const t = cur ? cur + ' · ' + n : n; if (x.measureText(t).width > W - 2 * L) { lines.push(cur); cur = n; } else cur = t; }
  if (cur) lines.push(cur);
  lines.slice(0, 3).forEach((ln, i) => x.fillText(ln, L, top + 300 + i * 48));
  x.fillStyle = '#b3919c'; x.font = `500 26px ${SANS}`; x.fillText('在 Glam360 打開造型連結，就能一鍵試穿這套穿搭', L, top + panel - 64);
  return c;
}
export const toBlob = (c, type = 'image/png', q) => new Promise((r) => c.toBlob(r, type, q));
