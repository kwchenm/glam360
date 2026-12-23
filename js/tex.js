// Fabric patterns drawn on canvas, and the finishes a piece can have.
import { mix, shade, rng, lum } from './util.js';
import { ASSET } from './assets.js';

export const PATTERNS = [
  ['solid', '素色', 1], ['stripe', '橫條紋', 0.06], ['vstripe', '直條紋', 0.06], ['plaid', '格紋', 0.1],
  ['gingham', '格子', 0.05], ['hound', '千鳥格', 0.06], ['dots', '圓點', 0.07], ['floral', '碎花', 0.13],
  ['heart', '愛心', 0.1], ['star', '星星', 0.11], ['leopard', '豹紋', 0.11], ['denim', '丹寧', 0.05],
  ['argyle', '菱格', 0.1], ['peony', '牡丹', 0.17], ['cable', '麻花', 0.08], ['straw', '草編', 0.06],
  // new ones go at the end: share codes store the position in this list
  ['bow', '蝴蝶結', 0.1], ['berry', '草莓', 0.1], ['cloud', '雲朵', 0.11], ['cat', '貓咪', 0.11],
].map(([id, name, size]) => ({ id, name, size }));
export const PAT = Object.fromEntries(PATTERNS.map((p) => [p.id, p]));

export const FINISHES = [
  ['cotton', '棉質'], ['satin', '緞面'], ['velvet', '絲絨'], ['leather', '皮革'],
  ['knit', '針織'], ['sequin', '亮片'], ['sheer', '薄紗'], ['fur', '毛絨'],
].map(([id, name]) => ({ id, name }));

function cnv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// --- pattern painters: (ctx, c1 base, c2 accent, s size) ---
const wrapDraw = (s, x, y, r, f) => { for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) if (x + dx > -r && x + dx < s + r && y + dy > -r && y + dy < s + r) f(x + dx, y + dy); };
function flower(ctx, x, y, r, c, centre) {
  ctx.fillStyle = c;
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.36, a, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = centre; ctx.beginPath(); ctx.arc(x, y, r * 0.28, 0, Math.PI * 2); ctx.fill();
}
function heartPath(ctx, x, y, r) {
  ctx.beginPath(); ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.3, y - r * 0.1, x - r * 0.6, y - r * 1.0, x, y - r * 0.35);
  ctx.bezierCurveTo(x + r * 0.6, y - r * 1.0, x + r * 1.3, y - r * 0.1, x, y + r * 0.9); ctx.closePath();
}
function starPath(ctx, x, y, r, n = 5, inner = 0.45) {
  ctx.beginPath();
  for (let k = 0; k < n * 2; k++) { const a = (k / (n * 2)) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? r * inner : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
const PAINT = {
  solid(c, a) { c.fillStyle = a; c.fillRect(0, 0, 256, 256); },
  stripe(c, a, b, s) { c.fillStyle = a; c.fillRect(0, 0, s, s); c.fillStyle = b; c.fillRect(0, 0, s, s / 4); c.fillRect(0, s / 2, s, s / 4); },
  vstripe(c, a, b, s) { c.fillStyle = a; c.fillRect(0, 0, s, s); c.fillStyle = b; c.fillRect(s * 0.35, 0, s * 0.3, s); },
  plaid(c, a, b, s) {
    c.fillStyle = a; c.fillRect(0, 0, s, s);
    c.globalAlpha = 0.55; c.fillStyle = b; c.fillRect(s * 0.34, 0, s * 0.32, s); c.fillRect(0, s * 0.34, s, s * 0.32);
    c.globalAlpha = 0.35; c.fillStyle = shade(a, -0.35); c.fillRect(0, 0, s * 0.12, s); c.fillRect(0, 0, s, s * 0.12);
    c.globalAlpha = 0.8; c.fillStyle = lum(a) > 0.6 ? shade(b, -0.3) : '#f4ede4';
    c.fillRect(s * 0.2, 0, s * 0.02, s); c.fillRect(0, s * 0.2, s, s * 0.02); c.fillRect(s * 0.78, 0, s * 0.012, s); c.fillRect(0, s * 0.78, s, s * 0.012);
    c.globalAlpha = 1;
  },
  gingham(c, a, b, s) {
    c.fillStyle = b; c.fillRect(0, 0, s, s); c.globalAlpha = 0.5; c.fillStyle = a;
    c.fillRect(0, 0, s / 2, s); c.fillRect(0, 0, s, s / 2); c.globalAlpha = 1;
  },
  hound(c, a, b, s) {
    c.fillStyle = a; c.fillRect(0, 0, s, s); c.fillStyle = b;
    const q = s / 2;
    for (const [x0, y0] of [[0, 0], [q, q]]) {
      c.fillRect(x0, y0, q / 2, q / 2);
      c.beginPath(); c.moveTo(x0 + q / 2, y0); c.lineTo(x0 + q, y0); c.lineTo(x0 + q / 2, y0 + q / 2); c.fill();
      c.beginPath(); c.moveTo(x0, y0 + q / 2); c.lineTo(x0 + q / 2, y0 + q / 2); c.lineTo(x0, y0 + q); c.fill();
      c.beginPath(); c.moveTo(x0 + q / 2, y0 + q / 2); c.lineTo(x0 + q, y0 + q / 2); c.lineTo(x0 + q / 2, y0 + q); c.fill();
    }
  },
  dots(c, a, b, s) { c.fillStyle = a; c.fillRect(0, 0, s, s); c.fillStyle = b; for (const [x, y] of [[s / 4, s / 4], [s * 3 / 4, s * 3 / 4]]) { c.beginPath(); c.arc(x, y, s * 0.1, 0, Math.PI * 2); c.fill(); } },
  floral(c, a, b, s) {
    c.fillStyle = a; c.fillRect(0, 0, s, s); const R = rng(7), leaf = mix(b, '#5f8f5a', 0.65), mid = lum(b) > 0.7 ? '#e8b04a' : '#fff6d8';
    for (let k = 0; k < 6; k++) {
      const x = R() * s, y = R() * s, r = s * (0.07 + R() * 0.04);
      wrapDraw(s, x, y, r * 2, (X, Y) => {
        c.fillStyle = leaf; c.beginPath(); c.ellipse(X + r * 1.1, Y + r * 0.6, r * 0.55, r * 0.22, 0.6, 0, Math.PI * 2); c.fill();
        flower(c, X, Y, r, k % 3 === 2 ? mix(b, '#ffffff', 0.45) : b, mid);
      });
    }
  },
  heart(c, a, b, s) { c.fillStyle = a; c.fillRect(0, 0, s, s); c.fillStyle = b; for (const [x, y] of [[s / 4, s / 4], [s * 3 / 4, s * 3 / 4]]) { heartPath(c, x, y, s * 0.1); c.fill(); } },
  star(c, a, b, s) { c.fillStyle = a; c.fillRect(0, 0, s, s); c.fillStyle = b; starPath(c, s / 4, s / 4, s * 0.1); c.fill(); starPath(c, s * 0.75, s * 0.7, s * 0.07); c.fill(); c.beginPath(); c.arc(s * 0.7, s * 0.2, s * 0.02, 0, 7); c.fill(); c.beginPath(); c.arc(s * 0.2, s * 0.8, s * 0.025, 0, 7); c.fill(); },
  leopard(c, a, b, s) {
    c.fillStyle = a; c.fillRect(0, 0, s, s); const R = rng(11), inner = mix(a, b, 0.35);
    for (let k = 0; k < 12; k++) {
      const x = R() * s, y = R() * s, r = s * (0.045 + R() * 0.035);
      wrapDraw(s, x, y, r * 2, (X, Y) => {
        c.fillStyle = inner; c.beginPath(); c.ellipse(X, Y, r, r * 0.8, R() * 3, 0, Math.PI * 2); c.fill();
        c.fillStyle = b;
        for (let q = 0; q < 4; q++) { const ang = q * 1.6 + k; c.beginPath(); c.ellipse(X + Math.cos(ang) * r, Y + Math.sin(ang) * r * 0.8, r * 0.42, r * 0.22, ang + 1.57, 0, Math.PI * 2); c.fill(); }
      });
    }
  },
  denim(c, a, b, s) {
    c.fillStyle = a; c.fillRect(0, 0, s, s); const R = rng(3);
    c.lineWidth = 2;
    for (let k = -s; k < s * 2; k += 5) { c.strokeStyle = R() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,30,0.12)'; c.beginPath(); c.moveTo(k, 0); c.lineTo(k + s, s); c.stroke(); }
    for (let k = 0; k < 900; k++) { c.fillStyle = R() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'; c.fillRect(R() * s, R() * s, 1.5, 3); }
  },
  argyle(c, a, b, s) {
    c.fillStyle = a; c.fillRect(0, 0, s, s); c.fillStyle = b;
    c.beginPath(); c.moveTo(s / 2, 0); c.lineTo(s, s / 2); c.lineTo(s / 2, s); c.lineTo(0, s / 2); c.closePath(); c.fill();
    c.strokeStyle = lum(a) > 0.5 ? shade(a, -0.4) : '#f2ebe0'; c.lineWidth = 2; c.setLineDash([6, 5]);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(s, s); c.moveTo(s, 0); c.lineTo(0, s); c.stroke(); c.setLineDash([]);
  },
  peony(c, a, b, s) {
    c.fillStyle = a; c.fillRect(0, 0, s, s); const R = rng(21), leaf = mix(b, '#3f7a52', 0.6), lite = mix(b, '#ffffff', 0.35);
    c.strokeStyle = shade(a, lum(a) > 0.5 ? -0.08 : 0.08); c.lineWidth = 2;
    for (let k = 0; k < 8; k++) { c.beginPath(); c.arc((k % 4) * s / 4 + s / 8, Math.floor(k / 4) * s / 2 + s / 4, s / 10, 0, Math.PI * 2); c.stroke(); }
    for (const [x, y, r] of [[s * 0.3, s * 0.3, s * 0.15], [s * 0.78, s * 0.75, s * 0.12]]) {
      wrapDraw(s, x, y, r * 2, (X, Y) => {
        c.fillStyle = leaf;
        for (let q = 0; q < 3; q++) { const ang = q * 2.1 + 0.4; c.beginPath(); c.ellipse(X + Math.cos(ang) * r * 1.1, Y + Math.sin(ang) * r * 1.1, r * 0.5, r * 0.2, ang, 0, Math.PI * 2); c.fill(); }
        for (let L = 0; L < 3; L++) {
          c.fillStyle = L % 2 ? lite : b; const rr = r * (1 - L * 0.28);
          for (let q = 0; q < 7; q++) { const ang = (q / 7) * Math.PI * 2 + L; c.beginPath(); c.ellipse(X + Math.cos(ang) * rr * 0.5, Y + Math.sin(ang) * rr * 0.5, rr * 0.48, rr * 0.34, ang, 0, Math.PI * 2); c.fill(); }
        }
        c.fillStyle = '#f2c94c'; c.beginPath(); c.arc(X, Y, r * 0.12, 0, 7); c.fill();
      });
      void R;
    }
  },
  straw(c, a, b, s) {
    c.fillStyle = shade(a, -0.25); c.fillRect(0, 0, s, s);
    const n = 8, w = s / n, dk = shade(a, -0.12), lt = shade(a, 0.16);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const over = (i + j) % 2 === 0;
      const g = over ? c.createLinearGradient(i * w, 0, i * w + w, 0) : c.createLinearGradient(0, j * w, 0, j * w + w);
      g.addColorStop(0, dk); g.addColorStop(0.5, lt); g.addColorStop(1, dk); c.fillStyle = g;
      if (over) c.fillRect(i * w + 1, j * w - w * 0.1, w - 2, w * 1.2); else c.fillRect(i * w - w * 0.1, j * w + 1, w * 1.2, w - 2);
    }
  },
  cable(c, a, b, s) {
    c.fillStyle = a; c.fillRect(0, 0, s, s); const dk = shade(a, -0.18), lt = shade(a, 0.14);
    for (const x0 of [s * 0.25, s * 0.75]) {
      for (let k = 0; k < 2; k++) {
        const y0 = k * s / 2;
        c.fillStyle = dk; c.beginPath(); c.ellipse(x0, y0 + s / 4, s * 0.1, s * 0.16, 0.6, 0, Math.PI * 2); c.fill();
        c.fillStyle = lt; c.beginPath(); c.ellipse(x0 - s * 0.01, y0 + s / 4 - s * 0.02, s * 0.07, s * 0.12, 0.6, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = dk; c.fillRect(x0 - s * 0.16, 0, s * 0.02, s); c.fillRect(x0 + s * 0.14, 0, s * 0.02, s);
    }
  },
};

// The fabric tiles drawn with Gemini (assets/patterns) are stencils: the ink takes the
// second colour over the first. Knit and weave are shading of one colour instead.
const SHADED = new Set(['cable', 'straw']);
const INVERTED = new Set(['plaid']);                  // its large pale squares are the base colour
const BOLD = new Set(['floral', 'heart', 'star', 'peony', 'bow', 'berry', 'cloud', 'cat']);
const hasPattern = (pat) => !!pat && pat !== 'solid' && !!(ASSET.tiles[pat] || PAINT[pat]);
function inked(tile, color) {
  const cv = cnv(tile.width, tile.height), x = cv.getContext('2d');
  x.drawImage(tile, 0, 0);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, cv.width, cv.height);
  return cv;
}
function paintPattern(ctx, pat, c1, c2, s) {
  const tile = ASSET.tiles[pat];
  if (!tile) { PAINT[pat](ctx, c1, c2, s); return; }
  if (SHADED.has(pat)) { ctx.fillStyle = shade(c1, -0.2); ctx.fillRect(0, 0, s, s); ctx.drawImage(inked(tile, shade(c1, 0.12)), 0, 0, s, s); return; }
  const flip = INVERTED.has(pat);
  ctx.fillStyle = flip ? c2 : c1; ctx.fillRect(0, 0, s, s);
  const ink = inked(tile, flip ? c1 : c2), o = BOLD.has(pat) ? s / 170 : 0;
  // outline drawings are thickened so they still read on a small doll
  for (const [dx, dy] of o ? [[0, 0], [o, 0], [-o, 0], [0, o], [0, -o]] : [[0, 0]]) ctx.drawImage(ink, dx, dy, s, s);
}

// Flat sample of a fabric for the picker, tiled at roughly its real scale.
export function patternSwatch(out, pat, c1, c2) {
  const o = out.getContext('2d'), W = out.width, H = out.height;
  if (!hasPattern(pat)) { o.fillStyle = c1; o.fillRect(0, 0, W, H); return; }
  const s = 256, cv = cnv(s);
  paintPattern(cv.getContext('2d'), pat, c1, c2, s);
  const across = Math.max(1, Math.min(3, 0.1 / (PAT[pat]?.size || 0.06)));
  const p = o.createPattern(cv, 'repeat'), k = W / across / s;
  p.setTransform(new DOMMatrix().scale(k, k));
  o.fillStyle = p; o.fillRect(0, 0, W, H);
}

export { cnv, heartPath, starPath, flower, hasPattern, paintPattern };
