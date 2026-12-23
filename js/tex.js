// Fabric patterns drawn on canvas, procedural normal maps and the material presets.
import * as THREE from 'three';
import { mix, shade, rng, lum } from './util.js';
import { ASSET } from './assets.js';

export const TILE = 0.06; // metres per UV unit used by garment geometry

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

// Texture cache with reference counts, so unused colourways are freed.
const cache = new Map();
function getTex(key, make) {
  let e = cache.get(key);
  if (!e) {
    e = { tex: make(), refs: 0, t: 0 };
    cache.set(key, e);
    if (cache.size > 40) {
      const free = [...cache.entries()].filter(([, v]) => v.refs <= 0).sort((p, q) => p[1].t - q[1].t);
      for (const [k, v] of free.slice(0, cache.size - 40)) { v.tex.dispose(); cache.delete(k); }
    }
  }
  e.t = performance.now();
  return e;
}
function patternTex(pat, c1, c2) {
  return getTex(`p|${pat}|${c1}|${c2}`, () => {
    const s = pat === 'peony' && !ASSET.tiles[pat] ? 512 : 256, cv = cnv(s), ctx = cv.getContext('2d');
    paintPattern(ctx, pat, c1, c2, s);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const r = TILE / (PAT[pat]?.size || 0.06); t.repeat.set(r, r);
    return t;
  });
}

// ---- normal maps from height fields ----
function heightToNormal(h, s, strength) {
  const cv = cnv(s), ctx = cv.getContext('2d'), img = ctx.createImageData(s, s), d = img.data;
  const H = (x, y) => h[((y + s) % s) * s + ((x + s) % s)];
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), k = (y * s + x) * 4;
    d[k] = (-dx / l * 0.5 + 0.5) * 255; d[k + 1] = (dy / l * 0.5 + 0.5) * 255; d[k + 2] = (1 / l * 0.5 + 0.5) * 255; d[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}
const NMAPS = {};
export function normalMap(kind) {
  if (NMAPS[kind]) return NMAPS[kind];
  const s = 128, h = new Float32Array(s * s), R = rng(kind.length * 31);
  let strength = 2, size = 0.02;
  if (kind === 'knit') {
    size = 0.024;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const cx = x % 16 - 8, cy = (y + (Math.abs(cx) * 0.9)) % 16;
      h[y * s + x] = Math.sin((cy / 16) * Math.PI) * (1 - Math.abs(cx) / 9) + (Math.abs(cx) < 1 ? -0.6 : 0);
    }
    strength = 3;
  } else if (kind === 'sequin') {
    size = 0.018; strength = 6;
    const cell = 16;
    for (let cyi = 0; cyi < s / cell; cyi++) for (let cxi = 0; cxi < s / cell; cxi++) {
      const tx = (R() - 0.5) * 2.2, ty = (R() - 0.5) * 2.2, ox = (cyi % 2) * cell / 2;
      for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
        const px = (cxi * cell + x + ox) % s, py = cyi * cell + y, dx = x - cell / 2, dy = y - cell / 2;
        if (dx * dx + dy * dy < (cell / 2 - 1) ** 2) h[py * s + px] = 1 + (dx * tx + dy * ty) * 0.08;
      }
    }
  } else if (kind === 'fur') {
    size = 0.03; strength = 4;
    for (let k = 0; k < 900; k++) {
      const x0 = R() * s | 0, y0 = R() * s | 0, r = 2 + R() * 4;
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const dd = (x * x + y * y) / (r * r); if (dd < 1) h[((y0 + y + s) % s) * s + ((x0 + x + s) % s)] += (1 - dd) * 0.5; }
    }
  } else if (kind === 'leather') {
    size = 0.05; strength = 1.5;
    for (let k = 0; k < s * s; k++) h[k] = R() * 0.3;
    for (let k = 0; k < 300; k++) { const x0 = R() * s | 0, y0 = R() * s | 0; for (let q = 0; q < 6; q++) h[((y0 + q) % s) * s + ((x0 + q * 2) % s)] -= 0.5; }
  } else if (kind === 'denim') {
    size = 0.012; strength = 1.6;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) h[y * s + x] = ((x + y) % 8 < 4 ? 1 : 0) + R() * 0.2;
  } else if (kind === 'hair') {
    size = 1; strength = 1.2;
    const col = Array.from({ length: s }, () => R());
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) h[y * s + x] = col[x] * 0.7 + Math.sin(x * 0.9) * 0.1;
  }
  const t = new THREE.CanvasTexture(heightToNormal(h, s, strength));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const r = kind === 'hair' ? 1 : TILE / size; t.repeat.set(r, r);
  NMAPS[kind] = t;
  return t;
}

// Alpha mask for fishnet legwear.
let NET = null;
export function netAlpha() {
  if (NET) return NET;
  const s = 128, cv = cnv(s), x = cv.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, s, s); x.strokeStyle = '#fff'; x.lineWidth = 10;
  x.beginPath();
  for (const k of [-1, 0, 1]) { x.moveTo(k * s, 0); x.lineTo(k * s + s, s); x.moveTo(k * s + s, 0); x.lineTo(k * s, s); }
  x.stroke();
  NET = new THREE.CanvasTexture(cv); NET.wrapS = NET.wrapT = THREE.RepeatWrapping; NET.repeat.set(TILE / 0.022, TILE / 0.022);
  return NET;
}

// ---- materials ----
export function clothMat() {
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.85 });
  m.userData.spec = {};
  return m;
}

// Apply colour / pattern / finish to a garment material in place.
export function applyCloth(m, { c1 = '#ffffff', c2 = '#333333', pat = 'solid', fin = 'cotton' }) {
  const old = m.userData.spec || {};
  if (old.key) { const e = cache.get(old.key); if (e) e.refs--; }
  let key = null;
  if (hasPattern(pat)) {
    key = `p|${pat}|${c1}|${c2}`;
    const e = patternTex(pat, c1, c2); e.refs++;
    m.map = e.tex; m.color.set('#ffffff');
  } else { m.map = null; m.color.set(c1); }
  m.roughness = 0.86; m.metalness = 0; m.sheen = 0.35; m.sheenRoughness = 0.8; m.sheenColor.set(shade(c1, 0.3));
  m.clearcoat = 0; m.clearcoatRoughness = 0.3; m.iridescence = 0; m.normalMap = null; m.transparent = false; m.opacity = 1; m.depthWrite = true;
  m.normalScale.set(1, 1);
  switch (fin) {
    case 'satin': m.roughness = 0.34; m.sheen = 1; m.sheenRoughness = 0.28; m.sheenColor.set(shade(c1, 0.55)); break;
    case 'velvet': m.roughness = 0.95; m.sheen = 1; m.sheenRoughness = 0.42; m.sheenColor.set(shade(c1, 0.5)); if (!m.map) m.color.set(shade(c1, -0.12)); break;
    case 'leather': m.roughness = 0.4; m.sheen = 0; m.clearcoat = 0.6; m.clearcoatRoughness = 0.35; m.normalMap = normalMap('leather'); m.normalScale.set(0.4, 0.4); break;
    case 'knit': m.roughness = 0.96; m.sheen = 0.6; m.sheenRoughness = 0.7; m.normalMap = normalMap('knit'); m.normalScale.set(0.9, 0.9); break;
    case 'sequin': m.roughness = 0.24; m.metalness = 0.6; m.sheen = 0; m.iridescence = 0.3; m.normalMap = normalMap('sequin'); m.normalScale.set(1.2, 1.2); break;
    case 'sheer': m.roughness = 0.6; m.sheen = 0.8; m.sheenRoughness = 0.5; m.transparent = true; m.opacity = 0.55; m.depthWrite = false; break;
    case 'fur': m.roughness = 1; m.sheen = 1; m.sheenRoughness = 0.9; m.sheenColor.set(shade(c1, 0.6)); m.normalMap = normalMap('fur'); m.normalScale.set(1.3, 1.3); break;
    default: if (pat === 'denim') { m.normalMap = normalMap('denim'); m.normalScale.set(0.5, 0.5); }
  }
  const prog = `${!!m.map}|${!!m.normalMap}|${m.transparent}|${m.iridescence > 0}|${m.clearcoat > 0}`;
  if (old.prog !== prog) m.needsUpdate = true;
  m.userData.spec = { c1, c2, pat, fin, key, prog };
  return m;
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

// Free a garment material and its share of the pattern cache.
export function releaseCloth(m) {
  const k = m.userData.spec?.key;
  if (k) { const e = cache.get(k); if (e) e.refs--; }
  m.dispose();
}

const SOLID = {
  metal: { metalness: 1, roughness: 0.22 },
  pearl: { roughness: 0.18, sheen: 1, sheenColor: '#ffd9ea', sheenRoughness: 0.3, clearcoat: 1, iridescence: 0.7 },
  gem: { roughness: 0.04, metalness: 0.15, clearcoat: 1, iridescence: 0.4, envMapIntensity: 2.2 },
  patent: { roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 },
  plastic: { roughness: 0.35, clearcoat: 0.4 },
  rubber: { roughness: 0.82 },
  matte: { roughness: 0.85, sheen: 0.3, sheenRoughness: 0.8 },
  glass: { roughness: 0.05, transparent: true, opacity: 0.45, depthWrite: false, clearcoat: 1 },
};
export function solidMat(kind, color) {
  const o = { ...SOLID[kind] }, m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide });
  for (const [k, v] of Object.entries(o)) { if (k === 'sheenColor') m.sheenColor.set(v); else m[k] = v; }
  m.color.set(color);
  m.userData.kind = kind;
  return m;
}
export function setSolid(m, color) { m.color.set(color); if (m.userData.kind === 'matte') m.sheenColor.set(shade(color, 0.3)); }

export { cnv, heartPath, starPath, flower };
