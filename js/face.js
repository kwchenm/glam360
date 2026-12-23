// Paints the chibi's face (Gemini eye and mouth art, brows, makeup, stickers) onto a
// canvas that is projected onto the front of the head. Drawing is in metres, y up.
import * as THREE from 'three';
import { FACE_AREA } from './chibi.js';
import { ASSET } from './assets.js';
import { mix, rgba, shade, rng, lerp, clamp, smooth, hex2rgb, lum } from './util.js';
import { heartPath, starPath } from './tex.js';

export const OPT = {
  eye: [['round', '圓眼'], ['big', '大眼'], ['almond', '杏眼'], ['droopy', '下垂眼'], ['cat', '貓眼']],
  brow: [['soft', '柳葉眉'], ['straight', '一字眉'], ['arch', '挑眉'], ['thick', '野生眉'], ['thin', '細眉'], ['worried', '無辜眉'], ['maro', '麻呂眉']],
  shadow: [['none', '無'], ['wash', '單色暈染'], ['gradient', '漸層'], ['outerV', '眼尾加深'], ['smoky', '煙燻'], ['under', '下眼影'], ['glitter', '亮片']],
  liner: [['none', '無'], ['natural', '內眼線'], ['wing', '上揚'], ['cat', '貓眼線'], ['puppy', '下垂'], ['smoky', '暈染']],
  lash: [['none', '無'], ['natural', '自然'], ['curl', '捲翹'], ['doll', '娃娃'], ['manga', '漫畫']],
  iris: [['natural', '自然'], ['big', '大直徑'], ['ring', '星環'], ['star', '星光'], ['heart', '愛心'], ['duo', '雙色瞳'], ['cat', '貓瞳']],
  blush: [['none', '無'], ['round', '圓形'], ['lifted', '斜刷'], ['tipsy', '微醺'], ['sunburn', '曬傷'], ['heart', '愛心']],
  lip: [['natural', '自然'], ['full', '豐唇'], ['small', '小巧'], ['heart', 'M 字唇'], ['wide', '微笑唇']],
  lipFin: [['gloss', '水光'], ['matte', '霧面'], ['gradient', '咬唇'], ['shimmer', '亮片']],
  expr: [['smile', '微笑'], ['grin', '開心'], ['wink', '眨眼'], ['pout', '嘟嘴'], ['cat', '貓嘴'], ['o', '驚訝'], ['cool', '酷']],
  extras: [['aegyo', '臥蠶'], ['highlight', '打亮'], ['contour', '修容'], ['mole', '淚痣'], ['lipmole', '唇下痣'], ['freckle', '雀斑'], ['nose', '鼻頭紅'], ['gems', '亮鑽'], ['heart', '愛心貼'], ['star', '星星貼'], ['lines', '害羞線']],
};
export const PALETTE = {
  skin: ['#fbe4d8', '#f6d7c6', '#f1c9ae', '#eab996', '#dda57e', '#c98d65', '#b07450', '#8d5a3b', '#6e4329', '#4f2f1d'],
  brow: ['#2b1d18', '#3d2a22', '#5a3d2e', '#7a5640', '#9a7658', '#6b6460', '#c9a27a', '#8a4b3a'],
  shadow: ['#f2b8b5', '#f4c7a1', '#e8a0a0', '#d98c7a', '#c98a6b', '#b8706a', '#a5617e', '#8c5a8c', '#7a6aa8', '#c4b0d6', '#e8c46a', '#d9a066', '#9a6a4a', '#5a3a3a', '#3a2a2e', '#8fb8d8', '#a8d0b0', '#f7e3e8'],
  liner: ['#1d1416', '#3a2620', '#5a3a2a', '#6b2a3a', '#2a3a6b', '#8a5a9a', '#c9a24a'],
  iris: ['#3b2418', '#5a3a26', '#7a4e2e', '#a0703a', '#c99a5a', '#6a7a8a', '#4a6a9a', '#7ab0d8', '#5a8a5a', '#9ac08a', '#8a6ab0', '#d68aa8', '#c04a4a', '#e0b84a'],
  blush: ['#f7a8b0', '#f48c9a', '#f59a84', '#f7b08a', '#e88aa8', '#d86a7a', '#e07a6a', '#c98aa8', '#f3a6c8'],
  lip: ['#e8a090', '#d98880', '#e07a7a', '#f06a6a', '#e0456a', '#c8304a', '#a8243a', '#8a2a4a', '#b0506a', '#d0708a', '#f08aa0', '#c06a5a', '#a04a3a', '#7a3a3a', '#e88a5a', '#ff7a6a'],
};

export const MK_DEFAULT = {
  eye: 'round', brow: 'soft', browC: '#4a3226', shadow: 'gradient', shC1: '#f4c7a1', shC2: '#c98a6b',
  liner: 'wing', linerC: '#2b1a18', lash: 'curl', iris: 'natural', irisC: '#5a3a26', irisC2: '#a0703a',
  blush: 'round', blushC: '#f48c9a', blushA: 0.5, lip: 'natural', lipFin: 'gloss', lipC: '#e0456a',
  extras: ['aegyo', 'highlight'], expr: 'smile',
};


// ---- where things sit on the head (head space, metres) ----
const S = FACE_AREA.PX / (2 * FACE_AREA.halfW);
const EX = 0.116, EY = -0.078;          // iris centres
const IR = 0.0415;                      // iris height, half
const MY = -0.186, BY = 0.022, NY = -0.138;
const MOUTH_K = 0.00042;                // metres per mouth-art pixel

// ---- small drawing helpers (current transform is metres, y up) ----
function soft(ctx, x, y, rx, ry, rot, col, a, hard = 0.35) {
  if (a <= 0.003) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(hard, rgba(col, a * 0.75)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function dot(ctx, x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function sparkle(ctx, x, y, r, col) {
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.fill();
}
// A tapered stroke along a quadratic curve: thick at p0, pointed at p1.
function flick(ctx, p0, c, p1, w) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w;
  ctx.beginPath(); ctx.moveTo(p0[0] + nx, p0[1] + ny);
  ctx.quadraticCurveTo(c[0] + nx * 0.4, c[1] + ny * 0.4, p1[0], p1[1]);
  ctx.quadraticCurveTo(c[0] - nx * 0.4, c[1] - ny * 0.4, p0[0] - nx, p0[1] - ny);
  ctx.closePath(); ctx.fill();
}
function sides(ctx, f) { for (const s of [1, -1]) { ctx.save(); ctx.scale(s, 1); f(s); ctx.restore(); } }
// Draw part of a picture upright, centred on (x, y) with the given anchor inside it.
function stamp(ctx, img, sx, sy, sw, sh, x, y, ax, ay, kx, ky, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, -1);
  ctx.drawImage(img, sx, sy, sw, sh, -ax * kx, -ay * ky, sw * kx, sh * ky);
  ctx.restore();
}

// ---- the Gemini eye art, recoloured ----
const NAMES = () => Object.keys(ASSET.eyeInfo.eyes);
const TINTS = new Map();
function tinted(irisC, irisC2, lineC) {
  const key = irisC + irisC2 + lineC;
  if (TINTS.has(key)) return TINTS.get(key);
  const src = ASSET.eyes, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
  const data = x.getImageData(0, 0, c.width, c.height), d = data.data;
  const dark = hex2rgb(mix(irisC, '#14060a', 0.66)), mid = hex2rgb(mix(irisC, '#ffffff', 0.04)), light = hex2rgb(mix(irisC2, '#ffffff', 0.34)), line = hex2rgb(lineC);
  const [CW, CH] = ASSET.eyeInfo.cell;
  NAMES().forEach((n, i) => {
    const e = ASSET.eyeInfo.eyes[n], ox = (i % 4) * CW, oy = Math.floor(i / 4) * CH;
    const ix = e.iris ? (CW - e.w) / 2 + e.iris[0] : -999, iy = e.iris ? (CH - e.h) / 2 + e.iris[1] : -999;
    const rx = e.iris ? e.iris[2] : 1, ry = e.iris ? e.iris[3] : 1;
    for (let v = 0; v < CH; v++) {
      for (let u = 0; u < CW; u++) {
        const k = ((oy + v) * c.width + ox + u) * 4;
        if (!d[k + 3]) continue;
        const lum = 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2];
        const q = Math.hypot((u - ix) / rx, (v - iy) / ry);
        if (q < 1.04) {
          if (lum > 196) continue;                 // highlights and stars stay white
          const t = clamp((lum - 28) / 150, 0, 1), a = t < 0.5 ? dark : mid, b = t < 0.5 ? mid : light, f = t < 0.5 ? t * 2 : t * 2 - 1;
          const w = 1 - smooth(0.97, 1.04, q);
          for (let j = 0; j < 3; j++) d[k + j] = lerp(d[k + j], lerp(a[j], b[j], f), w);
        } else if (lum < 95) {
          const f = 0.55 + lum / 120;
          for (let j = 0; j < 3; j++) d[k + j] = lerp(d[k + j], line[j] * f, 0.72);
        }
      }
    }
  });
  x.putImageData(data, 0, 0);
  if (TINTS.size > 5) TINTS.delete(TINTS.keys().next().value);
  TINTS.set(key, c);
  return c;
}
const mouthTints = new Map();
function mouthArt(lipC) {
  if (mouthTints.has(lipC)) return mouthTints.get(lipC);
  const src = ASSET.mouths, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
  const data = x.getImageData(0, 0, c.width, c.height), d = data.data;
  const line = hex2rgb(mix(lipC, '#2a0610', 0.6));
  for (let k = 0; k < d.length; k += 4) {
    const lum = 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2];
    if (d[k + 3] && lum < 62) { d[k] = line[0]; d[k + 1] = line[1]; d[k + 2] = line[2]; }
  }
  x.putImageData(data, 0, 0);
  if (mouthTints.size > 5) mouthTints.delete(mouthTints.keys().next().value);
  mouthTints.set(lipC, c);
  return c;
}

// eye shape -> which art, stretch and outer-corner tilt; `corner` is the outer lash tip from the iris
const SHAPES = {
  round: { art: 'round', sx: 1, sy: 1, rot: 0, corner: [0.055, 0.02] },
  big: { art: 'round', sx: 1.1, sy: 1.1, rot: 0, corner: [0.061, 0.022] },
  almond: { art: 'cat', sx: 1.0, sy: 0.88, rot: -0.1, corner: [0.058, 0.014] },
  droopy: { art: 'droopy', sx: 1, sy: 1, rot: 0, corner: [0.062, 0.004] },
  cat: { art: 'cat', sx: 1, sy: 0.98, rot: 0.06, corner: [0.062, 0.03] },
};

// side: +1 is the doll's left eye (picture right), -1 the other. kind: null | 'closed' | 'wink'
function eye(ctx, mk, side, kind, skin) {
  const info = ASSET.eyeInfo, [CW, CH] = info.cell, shape = SHAPES[mk.eye] || SHAPES.round;
  const art = mk.iris === 'star' && shape.art === 'round' ? 'sparkle' : shape.art;
  const suffix = side > 0 ? '_R' : '_L';
  const name = kind ? (kind === 'wink' ? 'wink_R' : 'closed' + suffix) : art + suffix;
  const i = NAMES().indexOf(name), e = info.eyes[name], base = info.eyes[art + suffix];
  const k = IR / base.iris[3], sx = (i % 4) * CW, sy = Math.floor(i / 4) * CH;
  const x = side * EX, y = EY;
  const two = mk.iris === 'duo' && side < 0;
  const irisC = two ? mk.irisC2 : mk.irisC;
  const irisC2 = two || mk.iris === 'natural' || mk.iris === 'cat' || mk.iris === 'duo' ? irisC : mk.irisC2;
  // on deep skin the closed-eye line goes near black, or it disappears
  const line = kind && lum(skin || '#f6d7c6') < 0.3 ? '#0d0503' : mk.liner === 'none' ? '#3a2420' : mk.linerC;
  const eyes = tinted(irisC, irisC2, line);
  const ax = e.iris ? (CW - e.w) / 2 + e.iris[0] : CW / 2, ay = e.iris ? (CH - e.h) / 2 + e.iris[1] : CH / 2;
  const py = e.iris ? y : y - 0.006, kx = k * shape.sx, ky = k * shape.sy, rot = shape.rot * side;
  // lid shading multiplies with the skin colour, the eye itself is painted on top
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  stamp(ctx, ASSET.lids, sx, sy, CW, CH, x, py, ax, ay, kx, ky, rot);
  ctx.restore();
  stamp(ctx, eyes, sx, sy, CW, CH, x, py, ax, ay, kx, ky, rot);
  if (kind) return;
  // iris effects
  const rx = IR * shape.sx * (base.iris[2] / base.iris[3]), ry = IR * shape.sy;
  if (mk.iris === 'big') { ctx.strokeStyle = rgba(mix(irisC, '#10040a', 0.6), 0.9); ctx.lineWidth = 0.0055; ctx.beginPath(); ctx.ellipse(x, y, rx * 1.01, ry * 1.01, 0, 0, Math.PI * 2); ctx.stroke(); }
  if (mk.iris === 'ring') for (let j = 0; j < 16; j++) { const a = (j / 16) * Math.PI * 2; dot(ctx, x + Math.cos(a) * rx * 0.74, y + Math.sin(a) * ry * 0.74, 0.0019, 'rgba(255,255,255,0.85)'); }
  if (mk.iris === 'cat') { ctx.fillStyle = mix(irisC, '#08020a', 0.82); ctx.beginPath(); ctx.ellipse(x, y, rx * 0.16, ry * 0.66, 0, 0, Math.PI * 2); ctx.fill(); dot(ctx, x - 0.012, y + 0.018, 0.008, 'rgba(255,255,255,0.95)'); }
  if (mk.iris === 'star' && art !== 'sparkle') sparkle(ctx, x - 0.011, y + 0.016, 0.016, 'rgba(255,255,255,0.96)');
  if (mk.iris === 'heart') { ctx.save(); ctx.translate(x - 0.012, y + 0.015); ctx.scale(1, -1); ctx.fillStyle = 'rgba(255,236,245,0.97)'; heartPath(ctx, 0, 0, 0.0115); ctx.fill(); ctx.restore(); }
}

// liner flicks and extra lashes around the eye art
function lashes(ctx, mk) {
  const shape = SHAPES[mk.eye] || SHAPES.round, [dx, dy] = shape.corner;
  const O = [EX + dx, EY + dy], col = mk.liner === 'none' ? '#3a2420' : mk.linerC;
  ctx.fillStyle = col;
  const tip = (lx, ly, w) => flick(ctx, [O[0] - 0.012, O[1] + 0.002], [O[0] + lx * 0.5, O[1] + ly * 0.2], [O[0] + lx, O[1] + ly], w);
  if (mk.liner === 'wing') tip(0.017, 0.011, 0.004);
  if (mk.liner === 'cat') { tip(0.028, 0.019, 0.0055); flick(ctx, [EX - 0.052, EY + 0.006], [EX - 0.058, EY + 0.001], [EX - 0.063, EY - 0.006], 0.0028); }
  if (mk.liner === 'puppy') tip(0.015, -0.011, 0.004);
  if (mk.liner === 'smoky') { soft(ctx, O[0], O[1] + 0.004, 0.022, 0.012, 0.5, col, 0.55); soft(ctx, EX + 0.02, EY - 0.047, 0.035, 0.007, 0.1, col, 0.45); }
  const up = { curl: [[0.55, 0.012], [0.85, 0.015]], doll: [[0.35, 0.012], [0.62, 0.015], [0.9, 0.017], [1.2, 0.014]], manga: [[0.45, 0.02], [0.8, 0.024], [1.15, 0.019]] }[mk.lash] || [];
  const w = mk.lash === 'manga' ? 0.0042 : 0.0026;
  for (const [a, len] of up) {
    const bx = EX + 0.052 * shape.sx * Math.cos(a), by = EY + 0.05 * shape.sy * Math.sin(a) + (shape.art === 'droopy' ? -0.008 : 0);
    flick(ctx, [bx, by], [bx + Math.cos(a - 0.2) * len * 0.6, by + Math.sin(a - 0.2) * len * 0.6], [bx + Math.cos(a - 0.45) * len, by + Math.sin(a - 0.45) * len + len * 0.3], w);
  }
  if (mk.lash === 'doll' || mk.lash === 'manga') for (const a of [-0.55, -0.9, -1.25]) {
    const bx = EX + 0.044 * shape.sx * Math.cos(a), by = EY + 0.045 * shape.sy * Math.sin(a);
    flick(ctx, [bx, by], [bx + Math.cos(a) * 0.005, by + Math.sin(a) * 0.005], [bx + Math.cos(a + 0.3) * 0.011, by + Math.sin(a + 0.3) * 0.011], 0.0016);
  }
}

function shadow(ctx, mk) {
  const c1 = mk.shC1, c2 = mk.shC2, y = EY + 0.05;
  switch (mk.shadow) {
    case 'wash': soft(ctx, EX, y, 0.07, 0.03, 0, c1, 0.62); break;
    case 'gradient': soft(ctx, EX - 0.034, y - 0.002, 0.038, 0.026, 0, c1, 0.6); soft(ctx, EX + 0.004, y + 0.004, 0.042, 0.03, 0, mix(c1, c2, 0.5), 0.62); soft(ctx, EX + 0.04, y - 0.002, 0.04, 0.03, 0, c2, 0.7); break;
    case 'outerV': soft(ctx, EX, y, 0.066, 0.028, 0, c1, 0.5); soft(ctx, EX + 0.052, EY + 0.032, 0.03, 0.034, -0.4, c2, 0.8); soft(ctx, EX + 0.046, EY - 0.036, 0.026, 0.014, 0, c2, 0.5); break;
    case 'smoky': soft(ctx, EX, y - 0.004, 0.072, 0.038, 0, c1, 0.55); soft(ctx, EX + 0.006, EY + 0.04, 0.056, 0.024, 0, c2, 0.72); soft(ctx, EX + 0.012, EY - 0.047, 0.048, 0.013, 0, c2, 0.55); break;
    case 'under': soft(ctx, EX, y, 0.064, 0.026, 0, c1, 0.3); soft(ctx, EX + 0.004, EY - 0.052, 0.05, 0.016, 0, c1, 0.78); break;
    case 'glitter': {
      soft(ctx, EX, y, 0.068, 0.03, 0, c1, 0.58);
      const R = rng(5);
      for (let i = 0; i < 24; i++) dot(ctx, EX + (R() - 0.5) * 0.1, EY + 0.045 + R() * 0.022, 0.0012 + R() * 0.0016, i % 3 ? 'rgba(255,255,255,0.9)' : 'rgba(255,233,168,0.95)');
      sparkle(ctx, EX + 0.05, EY + 0.058, 0.009, 'rgba(255,255,255,0.95)');
      break;
    }
    default:
  }
}

// brow outlines: inner end, bend, outer end (metres) and thickness at each
const BROWS = {
  soft: { p: [[0.068, 0.016], [0.118, 0.036], [0.162, 0.018]], t: [0.0085, 0.007, 0.0025] },
  straight: { p: [[0.066, 0.02], [0.114, 0.026], [0.158, 0.019]], t: [0.0092, 0.0082, 0.004] },
  arch: { p: [[0.068, 0.012], [0.13, 0.05], [0.164, 0.02]], t: [0.0082, 0.0064, 0.0025] },
  thick: { p: [[0.064, 0.016], [0.114, 0.03], [0.16, 0.018]], t: [0.013, 0.0108, 0.0045] },
  thin: { p: [[0.07, 0.018], [0.12, 0.036], [0.162, 0.02]], t: [0.0042, 0.0032, 0.0015] },
  worried: { p: [[0.068, 0.034], [0.11, 0.028], [0.158, 0.01]], t: [0.0082, 0.0068, 0.0027] },
};
function brow(ctx, mk, skin) {
  const close = Math.abs(lum(mk.browC) - lum(skin || '#f6d7c6')) < 0.16;
  const col = close ? mix(mk.browC, '#050201', 0.6) : mk.browC;
  if (mk.brow === 'maro') { soft(ctx, 0.088, BY + 0.008, 0.02, 0.012, 0.1, col, 0.95, 0.72); return; }
  const B = BROWS[mk.brow] || BROWS.soft, [p0, p1, p2] = B.p, up = [], down = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20, u = 1 - t, x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], y = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
    const w = (t < 0.5 ? lerp(B.t[0], B.t[1], t * 2) : lerp(B.t[1], B.t[2], t * 2 - 1)) / 2;
    up.push([x, y + w]); down.push([x, y - w]);
  }
  ctx.fillStyle = rgba(col, 0.88); ctx.beginPath();
  for (const p of up) ctx.lineTo(...p);
  for (const p of down.reverse()) ctx.lineTo(...p);
  ctx.closePath(); ctx.fill();
  if (mk.brow === 'thick') { ctx.strokeStyle = rgba(col, 0.55); ctx.lineWidth = 0.0016; for (let i = 2; i < 20; i += 3) { ctx.beginPath(); ctx.moveTo(up[i][0] - 0.003, up[i][1] - 0.006); ctx.lineTo(up[i][0] + 0.003, up[i][1] + 0.003); ctx.stroke(); } }
}

function blush(ctx, mk) {
  const a = mk.blushA ?? 0.5, c = mk.blushC;
  switch (mk.blush) {
    case 'round': sides(ctx, () => soft(ctx, 0.152, -0.157, 0.046, 0.032, 0, c, a)); break;
    case 'lifted': sides(ctx, () => soft(ctx, 0.166, -0.14, 0.056, 0.026, 0.4, c, a)); break;
    case 'tipsy': sides(ctx, () => soft(ctx, 0.128, -0.137, 0.052, 0.024, 0.08, c, a * 1.05)); soft(ctx, 0, NY - 0.004, 0.03, 0.015, 0, c, a * 0.6); break;
    case 'sunburn': soft(ctx, 0, -0.142, 0.205, 0.032, 0, c, a * 0.9, 0.55); break;
    case 'heart': sides(ctx, () => {
      soft(ctx, 0.152, -0.157, 0.042, 0.03, 0, c, a * 0.5);
      ctx.save(); ctx.translate(0.152, -0.157); ctx.scale(1, -1); ctx.fillStyle = rgba(shade(c, -0.08), Math.min(0.85, a + 0.2)); heartPath(ctx, 0, 0, 0.0145); ctx.fill(); ctx.restore();
    }); break;
    default:
  }
}

function mouth(ctx, mk, skin) {
  const e = mk.expr, info = ASSET.mouthInfo, [CW, CH] = info.cell;
  const art = { smile: 'smile', grin: 'grin', wink: 'tongue', pout: 'pout', cat: 'cat', o: 'o', cool: 'smile' }[e] || 'smile';
  const names = Object.keys(info.mouths), i = names.indexOf(art);
  const L = { natural: [1, 1], full: [1.04, 1.55], small: [0.82, 0.85], heart: [0.92, 1.2], wide: [1.2, 1] }[mk.lip] || [1, 1];
  const open = art === 'grin' || art === 'o', y = open ? MY - 0.006 : art === 'tongue' ? MY - 0.008 : MY;
  const dark = lum(skin || '#f6d7c6') < 0.45, c = mk.lipC, fin = mk.lipFin;
  // lip colour under the mouth line
  if (!open && art !== 'tongue') {
    const yy = y - (art === 'pout' ? 0 : 0.016);
    // on deep skin the lips need a lighter, stronger colour to read
    soft(ctx, 0, yy, 0.032 * L[0], 0.0125 * L[1], 0, dark ? mix(c, '#ff9aa8', 0.45) : c, dark ? 0.95 : fin === 'matte' ? 0.72 : fin === 'gradient' ? 0.85 : 0.55, fin === 'gradient' ? 0.1 : 0.45);
    if (mk.lip === 'heart') { soft(ctx, -0.009, y + 0.006, 0.01, 0.007, 0, c, 0.6); soft(ctx, 0.009, y + 0.006, 0.01, 0.007, 0, c, 0.6); }
  }
  const sx = (i % 3) * CW, sy = Math.floor(i / 3) * CH;
  stamp(ctx, mouthArt(c), sx, sy, CW, CH, e === 'cool' ? 0.008 : 0, y, CW / 2, CH / 2, MOUTH_K * L[0], MOUTH_K * (open ? L[0] : 1), e === 'cool' ? 0.12 : 0);
  if (fin === 'gloss' || fin === 'gradient') soft(ctx, 0.009, open ? y - 0.013 : y - 0.0175, 0.008 * L[0], 0.0034, 0.2, '#ffffff', 0.85, 0.55);
  if (fin === 'shimmer') { const R = rng(9); for (let k = 0; k < 9; k++) dot(ctx, (R() - 0.5) * 0.044 * L[0], y - 0.016 + (R() - 0.5) * 0.012, 0.0011, 'rgba(255,255,255,0.9)'); }
}

function extras(ctx, mk) {
  const ex = mk.extras || [];
  if (ex.includes('freckle')) { const R = rng(13); ctx.fillStyle = 'rgba(150,88,66,0.55)'; for (let i = 0; i < 30; i++) { const x = (R() - 0.5) * 0.36, y = -0.125 - R() * 0.045; if (Math.abs(x) < 0.028) continue; dot(ctx, x, y, 0.0014 + R() * 0.0014, ctx.fillStyle); } }
  if (ex.includes('mole')) dot(ctx, EX + 0.04, EY - 0.066, 0.0031, '#4a2c25');
  if (ex.includes('lipmole')) dot(ctx, 0.042, MY - 0.022, 0.0028, '#4a2c25');
  if (ex.includes('lines')) { ctx.strokeStyle = 'rgba(232,82,110,0.8)'; ctx.lineWidth = 0.0028; ctx.lineCap = 'round'; sides(ctx, () => { for (let i = 0; i < 3; i++) { const x = 0.13 + i * 0.015; ctx.beginPath(); ctx.moveTo(x, -0.165); ctx.lineTo(x + 0.009, -0.145); ctx.stroke(); } }); }
  if (ex.includes('gems')) {
    const cols = ['#d6ecff', '#ffd6ea', '#ffffff'];
    sides(ctx, () => [[0.158, -0.118, 0.0058], [0.178, -0.103, 0.0044], [0.186, -0.126, 0.007]].forEach(([x, y, r], i) => {
      ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.lineTo(x + r, y); ctx.lineTo(x, y - r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(110,110,170,0.6)'; ctx.lineWidth = 0.0009; ctx.stroke();
      dot(ctx, x - r * 0.25, y + r * 0.3, r * 0.25, '#ffffff');
    }));
  }
  if (ex.includes('heart')) { ctx.save(); ctx.translate(0.168, -0.168); ctx.scale(1, -1); ctx.fillStyle = '#ff5f95'; heartPath(ctx, 0, 0, 0.0165); ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.0022; ctx.stroke(); dot(ctx, -0.0055, -0.0045, 0.0027, 'rgba(255,255,255,0.85)'); ctx.restore(); }
  if (ex.includes('star')) { ctx.fillStyle = '#ffcf4a'; starPath(ctx, -0.172, -0.118, 0.017); ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.0022; ctx.stroke(); dot(ctx, -0.175, -0.114, 0.0028, 'rgba(255,255,255,0.85)'); }
}

function paint(ctx, mk, blink, skin) {
  const ex = mk.extras || [];
  if (ex.includes('contour')) sides(ctx, () => soft(ctx, 0.198, -0.185, 0.045, 0.085, 0.3, '#a9674f', 0.22, 0.2));
  if (ex.includes('highlight')) {
    soft(ctx, 0, -0.1, 0.01, 0.036, 0, '#ffffff', 0.4, 0.3);
    sides(ctx, () => soft(ctx, 0.148, -0.128, 0.034, 0.015, 0.25, '#ffffff', 0.42));
    soft(ctx, 0, -0.232, 0.018, 0.008, 0, '#ffffff', 0.3);
  }
  blush(ctx, mk);
  if (ex.includes('nose')) soft(ctx, 0, NY + 0.004, 0.024, 0.018, 0, mk.blushC, 0.55);
  // button nose
  soft(ctx, 0.004, NY - 0.012, 0.014, 0.006, 0, '#c9756a', 0.3);
  dot(ctx, -0.005, NY + 0.005, 0.0032, 'rgba(255,255,255,0.5)');
  sides(ctx, () => shadow(ctx, mk));
  for (const s of [1, -1]) eye(ctx, mk, s, blink ? 'closed' : mk.expr === 'wink' && s === 1 ? 'wink' : null, skin);
  if (!blink) sides(ctx, (s) => { if (!(mk.expr === 'wink' && s === 1)) lashes(ctx, mk); });
  if (ex.includes('aegyo')) sides(ctx, () => soft(ctx, EX, EY - 0.056, 0.038, 0.009, 0, '#ffffff', 0.55));
  sides(ctx, () => brow(ctx, mk, skin));
  mouth(ctx, mk, skin);
  extras(ctx, mk);
}

export class FacePainter {
  constructor(scale = 1) {
    this.k = scale;
    const mk = () => { const c = document.createElement('canvas'); c.width = Math.round(FACE_AREA.PX * scale); c.height = Math.round(FACE_AREA.PY * scale); return c; };
    this.open = mk(); this.closed = mk();
    this.texOpen = new THREE.CanvasTexture(this.open); this.texClosed = new THREE.CanvasTexture(this.closed);
    for (const t of [this.texOpen, this.texClosed]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
  }
  // The whole picture starts as plain skin, so it meets the rest of the head without an edge.
  ctxOf(c, skin) {
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = skin; ctx.fillRect(0, 0, c.width, c.height);
    const k = S * this.k;
    ctx.setTransform(k, 0, 0, -k, (FACE_AREA.PX / 2) * this.k, (FACE_AREA.PY / 2) * this.k + FACE_AREA.cy * k);
    return ctx;
  }
  draw(mk, skin = '#f6d7c6') {
    mk = { ...MK_DEFAULT, ...mk };
    paint(this.ctxOf(this.open, skin), mk, false, skin);
    paint(this.ctxOf(this.closed, skin), mk, true, skin);
    this.texOpen.needsUpdate = true; this.texClosed.needsUpdate = true;
  }
}

// Small cropped previews for the makeup picker: [x0, x1, y0, y1] in head space.
const REG = { eye: [0.04, 0.2, -0.15, 0.012], brow: [0.045, 0.185, -0.03, 0.08], lip: [-0.062, 0.062, -0.235, -0.14], cheek: [0.02, 0.22, -0.23, -0.04], face: [-0.2, 0.2, -0.27, 0.085] };
let prevPainter = null;
export function makeupPreview(out, mk, skin, region) {
  prevPainter = prevPainter || new FacePainter(0.5);
  const p = prevPainter;
  paint(p.ctxOf(p.open, skin), { ...MK_DEFAULT, ...mk }, false, skin);
  const [x0, x1, y0, y1] = REG[region] || REG.face, k = S * p.k;
  const px = (x) => (FACE_AREA.PX / 2) * p.k + x * k, py = (y) => (FACE_AREA.PY / 2) * p.k - (y - FACE_AREA.cy) * k;
  const o = out.getContext('2d'), sw = px(x1) - px(x0), sh = py(y0) - py(y1), side = Math.max(sw, sh);
  o.fillStyle = skin; o.fillRect(0, 0, out.width, out.height);
  o.drawImage(p.open, (px(x0) + px(x1)) / 2 - side / 2, (py(y0) + py(y1)) / 2 - side / 2, side, side, 0, 0, out.width, out.height);
}
