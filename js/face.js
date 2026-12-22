// Paints the face (eyes, brows, makeup, lips, expressions) onto a canvas that is
// projected onto the front of the head. All drawing happens in metres, y up.
import * as THREE from 'three';
import { FACE } from './body.js';
import { mix, rgba, shade, rng, lerp } from './util.js';
import { heartPath, starPath } from './tex.js';

const S = FACE.PX / (2 * FACE.W);
const EX = 0.042, EY = -0.011, MY = -0.075;
const FX = 1.19, FY = 1.047, FB = 0.0085;   // face layout map (see FacePainter.ctxOf)
const SKIN_BASE = '#f6d7c6';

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

// ---- small drawing helpers (current transform is metres) ----
function bez(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
}
function sample(p0, p1, p2, p3, n) { const a = []; for (let i = 0; i <= n; i++) a.push(bez(p0, p1, p2, p3, i / n)); return a; }
function normals(pts) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    return [-ty / l, tx / l];
  });
}
// Filled stroke with thickness tf(s) on the left side (offIn pushes the base inward).
function band(ctx, pts, tf, offIn = 0) {
  const N = normals(pts), n = pts.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) { const s = i / (n - 1); ctx.lineTo(pts[i][0] - N[i][0] * offIn, pts[i][1] - N[i][1] * offIn); void s; }
  for (let i = n - 1; i >= 0; i--) { const s = i / (n - 1), t = tf(s); ctx.lineTo(pts[i][0] + N[i][0] * t, pts[i][1] + N[i][1] * t); }
  ctx.closePath();
}
function centered(ctx, pts, tf) {
  const N = normals(pts), n = pts.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) { const t = tf(i / (n - 1)) / 2; ctx.lineTo(pts[i][0] + N[i][0] * t, pts[i][1] + N[i][1] * t); }
  for (let i = n - 1; i >= 0; i--) { const t = tf(i / (n - 1)) / 2; ctx.lineTo(pts[i][0] - N[i][0] * t, pts[i][1] - N[i][1] * t); }
  ctx.closePath();
}
function soft(ctx, x, y, rx, ry, rot, col, a, hard = 0.35) {
  if (a <= 0.003) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(hard, rgba(col, a * 0.75)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function lash(ctx, x, y, ang, len, bw, curl) {
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  const tx = x + dx * len + nx * curl * len, ty = y + dy * len + ny * curl * len;
  const mx = x + dx * len * 0.55 + nx * curl * len * 0.25, my = y + dy * len * 0.55 + ny * curl * len * 0.25;
  ctx.beginPath(); ctx.moveTo(x - nx * bw, y - ny * bw);
  ctx.quadraticCurveTo(mx - nx * bw * 0.35, my - ny * bw * 0.35, tx, ty);
  ctx.quadraticCurveTo(mx + nx * bw * 0.35, my + ny * bw * 0.35, x + nx * bw, y + ny * bw);
  ctx.closePath(); ctx.fill();
}
function sparkle(ctx, x, y, r, col) {
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.fill();
}

const EYES = {
  round: { w: 0.0235, h: 0.0195, oc: 0.0022, ic: -0.0035, u: [1.32, 1.3], l: [1.0, 1.08] },
  big: { w: 0.026, h: 0.0215, oc: 0.002, ic: -0.0035, u: [1.32, 1.32], l: [1.06, 1.12] },
  almond: { w: 0.025, h: 0.0165, oc: 0.0042, ic: -0.003, u: [1.2, 1.32], l: [0.86, 0.92] },
  droopy: { w: 0.0245, h: 0.0185, oc: -0.0042, ic: -0.0005, u: [1.38, 1.12], l: [0.86, 1.0] },
  cat: { w: 0.025, h: 0.0168, oc: 0.0085, ic: -0.0045, u: [1.05, 1.38], l: [0.78, 0.88] },
};
function eyeGeom(E) {
  const { w, h, oc, ic, u, l } = E;
  const I = [-w, ic], O = [w, oc];
  const up = [I, [-0.58 * w, ic + h * u[0]], [0.5 * w, oc + h * u[1] * 0.96], O];
  const lo = [O, [0.52 * w, oc - h * l[0]], [-0.56 * w, ic - h * l[1]], I];
  return { I, O, up, lo, w, h };
}
function eyePath(ctx, G) {
  ctx.beginPath(); ctx.moveTo(...G.I);
  ctx.bezierCurveTo(...G.up[1], ...G.up[2], ...G.up[3]);
  ctx.bezierCurveTo(...G.lo[1], ...G.lo[2], ...G.lo[3]);
  ctx.closePath();
}

const BROWS = {
  soft: { p: [[0.018, 0.028], [0.044, 0.038], [0.067, 0.029]], t: [0.0034, 0.0028, 0.001] },
  straight: { p: [[0.017, 0.029], [0.042, 0.032], [0.064, 0.0285]], t: [0.0038, 0.0034, 0.0016] },
  arch: { p: [[0.018, 0.026], [0.05, 0.043], [0.067, 0.03]], t: [0.0034, 0.0026, 0.001] },
  thick: { p: [[0.016, 0.028], [0.042, 0.034], [0.066, 0.029]], t: [0.0054, 0.0044, 0.0018] },
  thin: { p: [[0.019, 0.029], [0.045, 0.038], [0.066, 0.03]], t: [0.0017, 0.0013, 0.0006] },
  worried: { p: [[0.018, 0.036], [0.04, 0.035], [0.064, 0.026]], t: [0.0034, 0.0028, 0.0011] },
};
const LIPS = {
  natural: { w: 0.0118, hu: 0.0034, hl: 0.0048, bow: 0.36 },
  full: { w: 0.0128, hu: 0.0045, hl: 0.0062, bow: 0.42 },
  small: { w: 0.0088, hu: 0.003, hl: 0.0042, bow: 0.32 },
  heart: { w: 0.0102, hu: 0.0047, hl: 0.0053, bow: 0.7 },
  wide: { w: 0.0145, hu: 0.0032, hl: 0.0046, bow: 0.3 },
};

export class FacePainter {
  constructor(scale = 1) {
    this.k = scale;
    const mk = () => { const c = document.createElement('canvas'); c.width = Math.round(FACE.PX * scale); c.height = Math.round(FACE.PY * scale); return c; };
    this.open = mk(); this.closed = mk(); this.rough = mk();
    this.texOpen = new THREE.CanvasTexture(this.open); this.texClosed = new THREE.CanvasTexture(this.closed);
    this.texRough = new THREE.CanvasTexture(this.rough);
    for (const t of [this.texOpen, this.texClosed]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
    // the face UVs run top-down (glTF): canvas row 0 is the top of the face
    for (const t of [this.texOpen, this.texClosed, this.texRough]) t.flipY = false;
  }
  ctxOf(c, fill = null) {
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(0, 0, c.width, c.height); }
    // The painter's layout was drawn for the old face; map it onto the doll's face (measured on the face texture):
    // eyes wider apart (x * FX), and the features moved to the doll's heights (y * FY + FB).
    ctx.setTransform(S * this.k * FX, 0, 0, -S * this.k * FY, (FACE.PX / 2) * this.k, (FACE.PY / 2) * this.k - S * this.k * FB);
    return ctx;
  }
  draw(mk, skin) {
    if (skin) this.skin = skin;
    mk = { ...MK_DEFAULT, ...mk };
    // the face is its own surface: it carries the skin tone under the features (the skin mesh has no face there)
    paint(this.ctxOf(this.open, this.skin || SKIN_BASE), mk, false);
    paint(this.ctxOf(this.closed, this.skin || SKIN_BASE), mk, true);
    paintRough(this.ctxOf(this.rough), mk);
    this.texOpen.needsUpdate = true; this.texClosed.needsUpdate = true; this.texRough.needsUpdate = true;
  }
}

function sides(ctx, f) { for (const s of [1, -1]) { ctx.save(); ctx.scale(s, 1); f(s); ctx.restore(); } }

function paint(ctx, mk, blink) {
  const ex = mk.extras || [];
  // base tone work
  if (ex.includes('contour')) sides(ctx, () => { soft(ctx, 0.086, -0.055, 0.016, 0.036, 0.2, '#8a5a4a', 0.16, 0.2); soft(ctx, 0.07, -0.062, 0.02, 0.008, -0.5, '#8a5a4a', 0.1); });
  if (ex.includes('highlight')) {
    soft(ctx, 0, -0.024, 0.0035, 0.018, 0, '#ffffff', 0.32, 0.3);
    sides(ctx, () => soft(ctx, 0.05, -0.024, 0.016, 0.007, -0.25, '#ffffff', 0.28));
    soft(ctx, 0, -0.091, 0.005, 0.0025, 0, '#ffffff', 0.25);
  }
  blush(ctx, mk);
  if (ex.includes('nose')) soft(ctx, 0, -0.045, 0.008, 0.0055, 0, mk.blushC, 0.45);
  // eyes
  sides(ctx, (s) => {
    shadow(ctx, mk);
    brow(ctx, mk);
    const closed = blink ? 'blink' : (mk.expr === 'wink' && s === 1) ? 'happy' : null;
    eye(ctx, mk, s, closed);
  });
  nose(ctx);
  mouth(ctx, mk);
  extras(ctx, mk);
}

function blush(ctx, mk) {
  const a = mk.blushA ?? 0.5, c = mk.blushC;
  switch (mk.blush) {
    case 'round': sides(ctx, () => soft(ctx, 0.054, -0.041, 0.02, 0.015, 0, c, a)); break;
    case 'lifted': sides(ctx, () => soft(ctx, 0.063, -0.035, 0.024, 0.011, 0.38, c, a)); break;
    case 'tipsy': sides(ctx, () => soft(ctx, 0.043, -0.03, 0.024, 0.01, 0.08, c, a * 1.05)); soft(ctx, 0, -0.04, 0.012, 0.006, 0, c, a * 0.6); break;
    case 'sunburn': soft(ctx, 0, -0.038, 0.078, 0.013, 0, c, a * 0.9, 0.5); break;
    case 'heart': sides(ctx, () => {
      soft(ctx, 0.054, -0.041, 0.018, 0.013, 0, c, a * 0.5);
      ctx.save(); ctx.translate(0.054, -0.041); ctx.scale(1, -1); ctx.fillStyle = rgba(shade(c, -0.08), Math.min(0.85, a + 0.2)); heartPath(ctx, 0, 0, 0.0055); ctx.fill(); ctx.restore();
    }); break;
    default:
  }
}

function shadow(ctx, mk) {
  const G = eyeGeom(EYES[mk.eye] || EYES.round), c1 = mk.shC1, c2 = mk.shC2;
  ctx.save(); ctx.translate(EX, EY);
  const lidPts = [0.15, 0.4, 0.65, 0.88].map((t) => bez(...G.up, t));
  const wash = (col, a, lift = 0.0055, rx = 0.0105, ry = 0.0075) => lidPts.forEach(([x, y]) => soft(ctx, x, y + lift, rx, ry, 0, col, a));
  switch (mk.shadow) {
    case 'wash': wash(c1, 0.42); break;
    case 'gradient': lidPts.forEach(([x, y], i) => soft(ctx, x, y + 0.005 + i * 0.0008, 0.0105, 0.0075 + i * 0.0006, 0, mix(c1, c2, i / 3), 0.4 + i * 0.07)); break;
    case 'outerV': wash(c1, 0.35); soft(ctx, G.w * 0.9, G.h * 0.55, 0.009, 0.0095, -0.4, c2, 0.62); soft(ctx, G.w * 0.85, -G.h * 0.35, 0.008, 0.005, 0, c2, 0.35); break;
    case 'smoky': wash(c1, 0.3, 0.008, 0.012, 0.009); lidPts.forEach(([x, y]) => soft(ctx, x, y + 0.002, 0.009, 0.007, 0, c2, 0.5)); [0.3, 0.6, 0.9].forEach((t) => { const [x, y] = bez(...G.lo, 1 - t); soft(ctx, x, y - 0.0015, 0.008, 0.004, 0, c2, 0.4); }); break;
    case 'under': wash(c1, 0.22); [0.25, 0.5, 0.75].forEach((t) => { const [x, y] = bez(...G.lo, t); soft(ctx, x, y - 0.003, 0.01, 0.0045, 0, c1, 0.5); }); break;
    case 'glitter': {
      wash(c1, 0.4);
      const R = rng(5);
      for (let i = 0; i < 26; i++) { const [x, y] = bez(...G.up, 0.1 + R() * 0.85); const yy = y + 0.002 + R() * 0.007; ctx.fillStyle = rgba(i % 3 ? '#ffffff' : '#ffe9a8', 0.85); ctx.beginPath(); ctx.arc(x, yy, 0.00028 + R() * 0.0004, 0, 7); ctx.fill(); }
      sparkle(ctx, G.w * 0.5, G.h * 1.05, 0.0016, 'rgba(255,255,255,0.9)');
      break;
    }
    default:
  }
  ctx.restore();
}

function brow(ctx, mk) {
  const col = mk.browC;
  if (mk.brow === 'maro') { soft(ctx, 0.027, 0.041, 0.0075, 0.0042, 0.1, col, 0.95, 0.7); return; }
  const B = BROWS[mk.brow] || BROWS.soft, [p0, p1, p2] = B.p;
  const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20, u = 1 - t; pts.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]); }
  const tf = (s) => (s < 0.5 ? lerp(B.t[0], B.t[1], s * 2) : lerp(B.t[1], B.t[2], (s - 0.5) * 2));
  const g = ctx.createLinearGradient(p0[0], 0, p2[0], 0);
  g.addColorStop(0, rgba(col, 0.5)); g.addColorStop(0.3, rgba(col, 0.92)); g.addColorStop(1, rgba(col, 0.85));
  ctx.fillStyle = g; centered(ctx, pts, tf); ctx.fill();
  if (mk.brow === 'thick') {
    ctx.strokeStyle = rgba(col, 0.45); ctx.lineWidth = 0.00035;
    for (let i = 0; i < 14; i++) { const t = i / 13, [x, y] = pts[Math.round(t * 20)], a = lerp(1.5, 0.4, t); ctx.beginPath(); ctx.moveTo(x - 0.001 * Math.cos(a), y - 0.0022); ctx.lineTo(x + 0.0016 * Math.cos(a), y + 0.0024); ctx.stroke(); }
  }
}

function eye(ctx, mk, side, closed) {
  const G = eyeGeom(EYES[mk.eye] || EYES.round), liner = mk.linerC, ex = mk.extras || [];
  ctx.save(); ctx.translate(EX, EY);
  if (closed) { closedEye(ctx, G, mk, closed); ctx.restore(); return; }
  const half = mk.expr === 'cool';
  // white
  eyePath(ctx, G); ctx.fillStyle = '#fffaf7'; ctx.fill();
  ctx.save(); eyePath(ctx, G); ctx.clip();
  iris(ctx, G, mk, side);
  const g = ctx.createLinearGradient(0, G.h * 1.15, 0, G.h * 0.05);
  g.addColorStop(0, 'rgba(70,30,40,0.55)'); g.addColorStop(1, 'rgba(70,30,40,0)');
  ctx.fillStyle = g; ctx.fillRect(-G.w * 1.3, -G.h * 1.6, G.w * 2.6, G.h * 3.2);
  if (half) { ctx.fillStyle = 'rgba(0,0,0,0)'; }
  ctx.restore();
  const up = sample(...G.up, 26), lo = sample(...G.lo, 20);
  // crease (double eyelid)
  if (!half) {
    ctx.strokeStyle = 'rgba(120,62,62,0.42)'; ctx.lineWidth = 0.00045; ctx.beginPath();
    const N = normals(up);
    for (let i = 4; i <= 24; i++) { const k = 0.0034 + 0.0006 * Math.sin((i / 26) * Math.PI); ctx.lineTo(up[i][0] + N[i][0] * k, up[i][1] + N[i][1] * k); }
    ctx.stroke();
  }
  // half-lidded "cool" look: a skin-free lid line lower on the iris
  if (half) {
    ctx.save(); eyePath(ctx, G); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0)';
    ctx.restore();
  }
  // lower lid line
  ctx.fillStyle = rgba(mix(liner, '#8a5a50', 0.35), 0.75);
  band(ctx, lo.slice(0, 14), (s) => 0.0007 * (1 - s) + 0.0002, 0.0002); ctx.fill();
  // lash line + liner
  const thick = { none: 0.9, natural: 1, wing: 1.15, cat: 1.4, puppy: 1.1, smoky: 1.35 }[mk.liner] ?? 1;
  ctx.fillStyle = mk.liner === 'none' ? mix(liner, '#3a2420', 0.3) : liner;
  band(ctx, up, (s) => (0.00085 + s * 0.0011) * thick, 0.00025); ctx.fill();
  const O = G.O, P8 = bez(...G.up, 0.8);
  const wing = (ang, len, wid) => {
    ctx.beginPath(); ctx.moveTo(P8[0], P8[1] + 0.0016 * wid); ctx.lineTo(O[0] + Math.cos(ang) * len, O[1] + Math.sin(ang) * len);
    ctx.lineTo(O[0] - 0.0004, O[1] - 0.0007); ctx.closePath(); ctx.fill();
  };
  if (mk.liner === 'wing') wing(0.42, 0.0072, 1);
  if (mk.liner === 'cat') { wing(0.5, 0.011, 1.4); ctx.beginPath(); ctx.moveTo(G.I[0] + 0.002, G.I[1] + 0.0008); ctx.lineTo(G.I[0] - 0.0022, G.I[1] - 0.0016); ctx.lineTo(G.I[0] + 0.002, G.I[1] - 0.0004); ctx.fill(); }
  if (mk.liner === 'puppy') wing(-0.32, 0.0062, 1);
  if (mk.liner === 'smoky') { up.forEach(([x, y], i) => { if (i % 4 === 0) soft(ctx, x, y + 0.0014, 0.0035, 0.0022, 0, liner, 0.35); }); lo.slice(0, 12).forEach(([x, y], i) => { if (i % 3 === 0) soft(ctx, x, y - 0.001, 0.003, 0.0016, 0, liner, 0.3); }); }
  // lashes
  ctx.fillStyle = mix(liner, '#000000', 0.2);
  const N = normals(up);
  const L = { none: [], natural: [[0.64, 0.0028], [0.76, 0.0034], [0.87, 0.004], [0.97, 0.0042]],
    curl: [[0.42, 0.003], [0.52, 0.0034], [0.62, 0.0039], [0.72, 0.0045], [0.81, 0.005], [0.89, 0.0056], [0.97, 0.0058]],
    doll: [[0.3, 0.0034], [0.39, 0.0038], [0.48, 0.0043], [0.57, 0.0048], [0.66, 0.0054], [0.75, 0.006], [0.83, 0.0064], [0.9, 0.0066], [0.97, 0.0064]],
    manga: [[0.55, 0.005], [0.72, 0.0062], [0.86, 0.0072], [0.98, 0.0066]] }[mk.lash] || [];
  const bw = mk.lash === 'manga' ? 0.00062 : 0.00028;
  for (const [t, len] of L) {
    const i = Math.round(t * 26), [x, y] = up[i], [nx, ny] = N[i];
    const ang = Math.atan2(ny, nx) - (t - 0.25) * 0.85;
    const off = (0.00085 + t * 0.0011) * thick * 0.8;
    lash(ctx, x + nx * off, y + ny * off, ang, len, bw, 0.28);
  }
  const LL = { doll: [[0.2, 0.0022], [0.32, 0.0026], [0.44, 0.0028], [0.56, 0.0024], [0.68, 0.002]], manga: [[0.22, 0.0032], [0.38, 0.0036], [0.55, 0.003]], curl: [[0.2, 0.0016], [0.32, 0.0018]] }[mk.lash] || [];
  const NL = normals(lo);
  ctx.fillStyle = rgba(mix(liner, '#000000', 0.1), 0.85);
  for (const [t, len] of LL) {
    const i = Math.round(t * 20), [x, y] = lo[i], [nx, ny] = NL[i];
    lash(ctx, x, y, Math.atan2(ny, nx) + (0.6 - t) * 0.4, len, mk.lash === 'manga' ? 0.0005 : 0.00022, -0.2);
  }
  // aegyo-sal
  if (ex.includes('aegyo')) {
    [0.25, 0.45, 0.65].forEach((t) => { const [x, y] = bez(...G.lo, t); soft(ctx, x, y - 0.0028, 0.0075, 0.0026, 0, '#ffffff', 0.32); });
    ctx.strokeStyle = 'rgba(150,90,90,0.28)'; ctx.lineWidth = 0.00045; ctx.beginPath();
    for (let i = 3; i <= 17; i++) { const [x, y] = lo[i]; ctx.lineTo(x, y - 0.0052 + 0.0008 * Math.sin((i / 20) * Math.PI)); }
    ctx.stroke();
  }
  ctx.restore();
}

function iris(ctx, G, mk, side) {
  const big = mk.iris === 'big' || mk.iris === 'ring';
  const rx = 0.0146 * (big ? 1.1 : 1), ry = 0.0172 * (big ? 1.08 : 1), cx = 0.0004, cy = -0.0016;
  const c = mk.iris === 'duo' && side === -1 ? mk.irisC2 : mk.irisC, c2 = mk.iris === 'duo' ? c : mk.irisC2;
  const g = ctx.createLinearGradient(0, cy + ry, 0, cy - ry);
  g.addColorStop(0, mix(c, '#000000', 0.6)); g.addColorStop(0.45, c); g.addColorStop(1, mk.iris === 'natural' || mk.iris === 'cat' ? mix(c, '#ffffff', 0.35) : mix(c2, '#ffffff', 0.25));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgba(mix(c, '#ffffff', 0.5), 0.22); ctx.lineWidth = 0.00025;
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * rx * 0.35, cy + Math.sin(a) * ry * 0.35); ctx.lineTo(cx + Math.cos(a) * rx * 0.88, cy + Math.sin(a) * ry * 0.88); ctx.stroke(); }
  ctx.strokeStyle = mix(c, '#000000', big ? 0.75 : 0.55); ctx.lineWidth = big ? 0.0016 : 0.0009;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = mix(c, '#000000', 0.78);
  ctx.beginPath();
  if (mk.iris === 'cat') ctx.ellipse(cx, cy, 0.0018, 0.0098, 0, 0, Math.PI * 2); else ctx.ellipse(cx, cy, 0.0055, 0.0068, 0, 0, Math.PI * 2);
  ctx.fill();
  soft(ctx, cx, cy - ry * 0.62, rx * 0.72, ry * 0.32, 0, mix(c2, '#ffffff', 0.55), 0.55, 0.4);
  if (mk.iris === 'ring') { ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rx * 0.78, cy + Math.sin(a) * ry * 0.78, 0.00035, 0, 7); ctx.fill(); } }
  // highlights (keep them on the same screen side for both eyes)
  const hx = -0.0052 * side;
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  if (mk.iris === 'star') sparkle(ctx, cx + hx, cy + 0.0062, 0.0046, 'rgba(255,255,255,0.96)');
  else if (mk.iris === 'heart') { ctx.save(); ctx.translate(cx + hx, cy + 0.006); ctx.scale(1, -1); ctx.fillStyle = 'rgba(255,240,248,0.96)'; heartPath(ctx, 0, 0, 0.0034); ctx.fill(); ctx.restore(); }
  else { ctx.beginPath(); ctx.ellipse(cx + hx, cy + 0.0066, 0.0039, 0.0046, 0.3 * side, 0, Math.PI * 2); ctx.fill(); }
  ctx.beginPath(); ctx.arc(cx - hx * 1.05, cy - 0.0062, 0.0016, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(cx + hx * 0.2, cy - 0.0028, 0.0008, 0, 7); ctx.fill();
}

function closedEye(ctx, G, mk, kind) {
  const liner = mk.liner === 'none' ? '#3a2420' : mk.linerC, w = G.w;
  const pts = kind === 'happy' ? sample([-w, G.I[1] - 0.001], [-w * 0.45, 0.0075], [w * 0.45, 0.0075], [w, G.O[1] - 0.001], 20)
    : sample([-w, G.I[1]], [-w * 0.4, -0.0055], [w * 0.45, -0.005], [w, G.O[1]], 20);
  ctx.fillStyle = liner; centered(ctx, pts, (s) => 0.0011 + s * 0.0008); ctx.fill();
  const N = normals(pts);
  ctx.fillStyle = mix(liner, '#000000', 0.2);
  const dir = kind === 'happy' ? 1 : -1;
  for (const t of [0.55, 0.72, 0.88, 0.98]) {
    const i = Math.round(t * 20), [x, y] = pts[i], [nx, ny] = N[i];
    const a = Math.atan2(ny * dir, nx * dir) - (t - 0.3) * 0.7 * dir;
    lash(ctx, x, y, a, 0.0028 + t * 0.0016, 0.00026, 0.2 * dir);
  }
  if ((mk.extras || []).includes('aegyo') && kind !== 'happy') [0.3, 0.5, 0.7].forEach((t) => soft(ctx, lerp(-w, w, t), -0.0068, 0.007, 0.0024, 0, '#ffffff', 0.25));
}

function nose(ctx) {
  soft(ctx, 0.0035, -0.0505, 0.0042, 0.0022, 0, '#b06a62', 0.26);
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(-0.0012, -0.0445, 0.0012, 0, 7); ctx.fill();
}

function lipPaths(L, cl, mode) {
  const { w, hu, hl, bow } = L, y = MY, path = new Path2D();
  if (mode === 'upper') {
    path.moveTo(-w, y + cl);
    path.bezierCurveTo(-w * 0.62, y + cl + hu * 0.55, -w * 0.48, y + hu * 1.06, -w * bow * 0.5, y + hu);
    path.quadraticCurveTo(0, y + hu * 0.66, w * bow * 0.5, y + hu);
    path.bezierCurveTo(w * 0.48, y + hu * 1.06, w * 0.62, y + cl + hu * 0.55, w, y + cl);
    path.quadraticCurveTo(0, y - 0.0009, -w, y + cl);
  } else if (mode === 'lower') {
    path.moveTo(-w, y + cl);
    path.quadraticCurveTo(0, y - 0.0009, w, y + cl);
    path.bezierCurveTo(w * 0.78, y - hl * 1.22, -w * 0.78, y - hl * 1.22, -w, y + cl);
  } else {
    path.moveTo(-w, y + cl); path.quadraticCurveTo(0, y - 0.0009, w, y + cl);
  }
  return path;
}

function mouth(ctx, mk) {
  const e = mk.expr, base = LIPS[mk.lip] || LIPS.natural, c = mk.lipC;
  let L = { ...base }, cl = 0.0016;
  if (e === 'pout') { L = { ...L, w: L.w * 0.72, hu: L.hu * 1.3, hl: L.hl * 1.25 }; cl = 0; }
  if (e === 'cool') cl = 0.0002;
  if (e === 'grin') {
    const w = L.w * 1.08, open = new Path2D();
    open.moveTo(-w, MY + 0.0012); open.quadraticCurveTo(0, MY + 0.0022, w, MY + 0.0012);
    open.bezierCurveTo(w * 0.8, MY - 0.0125, -w * 0.8, MY - 0.0125, -w, MY + 0.0012);
    ctx.fillStyle = '#8c3446'; ctx.fill(open);
    ctx.save(); ctx.clip(open);
    ctx.fillStyle = '#fffaf6'; ctx.fillRect(-w, MY - 0.0016, w * 2, 0.005);
    ctx.fillStyle = '#e8788a'; ctx.beginPath(); ctx.ellipse(0, MY - 0.0095, w * 0.55, 0.0042, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = rgba(c, 0.85); ctx.lineWidth = 0.0016; ctx.stroke(open);
    return;
  }
  if (e === 'o') {
    ctx.fillStyle = '#8c3446'; ctx.beginPath(); ctx.ellipse(0, MY - 0.0018, 0.0042, 0.0054, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(c, 0.9); ctx.lineWidth = 0.0019; ctx.stroke();
    return;
  }
  if (e === 'cat') {
    soft(ctx, 0, MY - 0.0028, 0.0065, 0.0028, 0, c, 0.55);
    ctx.strokeStyle = mix(c, '#3a1018', 0.55); ctx.lineWidth = 0.0007; ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(-0.0078, MY + 0.0014); ctx.quadraticCurveTo(-0.006, MY - 0.0024, -0.0035, MY - 0.0018);
    ctx.quadraticCurveTo(-0.0008, MY - 0.0012, 0, MY + 0.0004); ctx.quadraticCurveTo(0.0008, MY - 0.0012, 0.0035, MY - 0.0018);
    ctx.quadraticCurveTo(0.006, MY - 0.0024, 0.0078, MY + 0.0014); ctx.stroke();
    return;
  }
  const up = lipPaths(L, cl, 'upper'), lo = lipPaths(L, cl, 'lower');
  const fin = mk.lipFin;
  if (fin === 'gradient') {
    ctx.save(); ctx.translate(0, MY - 0.0006); ctx.scale(L.w * 1.05, (L.hu + L.hl) * 0.75);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, rgba(shade(c, -0.12), 1)); g.addColorStop(0.45, rgba(c, 0.8)); g.addColorStop(1, rgba(c, 0.08));
    ctx.restore();
    ctx.save(); ctx.translate(0, MY - 0.0006); ctx.scale(L.w * 1.05, (L.hu + L.hl) * 0.75); ctx.fillStyle = g; ctx.restore();
    // draw with gradient in a scaled space
    for (const p of [up, lo]) {
      ctx.save(); ctx.clip(p); ctx.translate(0, MY - 0.0006); ctx.scale(L.w * 1.05, (L.hu + L.hl) * 0.75);
      ctx.fillStyle = g; ctx.fillRect(-2, -2, 4, 4); ctx.restore();
    }
  } else {
    ctx.fillStyle = shade(c, -0.12); ctx.fill(up);
    ctx.fillStyle = c; ctx.fill(lo);
    if (fin === 'matte') { ctx.save(); ctx.clip(lo); soft(ctx, 0, MY - L.hl * 0.5, L.w * 0.6, L.hl * 0.5, 0, shade(c, 0.12), 0.35); ctx.restore(); }
  }
  ctx.strokeStyle = rgba(mix(c, '#3a1018', 0.55), 0.7); ctx.lineWidth = 0.0006; ctx.stroke(lipPaths(L, cl, 'line'));
  if (fin === 'gloss' || fin === 'shimmer' || fin === 'gradient') {
    soft(ctx, 0.0018, MY - L.hl * 0.48, L.w * 0.32, L.hl * 0.17, 0, '#ffffff', 0.7, 0.55);
    soft(ctx, -0.003, MY + L.hu * 0.6, L.w * 0.16, L.hu * 0.12, 0, '#ffffff', 0.45, 0.5);
  }
  if (fin === 'shimmer') { const R = rng(9); ctx.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.arc((R() - 0.5) * L.w * 1.6, MY + (R() - 0.6) * (L.hu + L.hl), 0.00025, 0, 7); ctx.fill(); } }
  if (cl > 0.001) { ctx.strokeStyle = 'rgba(150,70,70,0.35)'; ctx.lineWidth = 0.00045; for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(s * (L.w + 0.0004), MY + cl - 0.0004); ctx.quadraticCurveTo(s * (L.w + 0.0012), MY + cl + 0.0002, s * (L.w + 0.0009), MY + cl + 0.0012); ctx.stroke(); } }
}

function extras(ctx, mk) {
  const ex = mk.extras || [];
  if (ex.includes('freckle')) { const R = rng(13); ctx.fillStyle = 'rgba(140,82,62,0.5)'; for (let i = 0; i < 34; i++) { const x = (R() - 0.5) * 0.13, y = -0.03 - R() * 0.024; if (Math.abs(x) < 0.008 && y > -0.04) continue; ctx.beginPath(); ctx.arc(x, y, 0.00045 + R() * 0.0005, 0, 7); ctx.fill(); } }
  if (ex.includes('mole')) { ctx.fillStyle = '#4a2c25'; ctx.beginPath(); ctx.arc(0.0565, -0.0312, 0.00088, 0, 7); ctx.fill(); }
  if (ex.includes('lipmole')) { ctx.fillStyle = '#4a2c25'; ctx.beginPath(); ctx.arc(0.0118, -0.0845, 0.0008, 0, 7); ctx.fill(); }
  if (ex.includes('lines')) { ctx.strokeStyle = 'rgba(226,82,104,0.75)'; ctx.lineWidth = 0.00075; ctx.lineCap = 'round'; sides(ctx, () => { for (let i = 0; i < 3; i++) { const x = 0.047 + i * 0.0048; ctx.beginPath(); ctx.moveTo(x, -0.0445); ctx.lineTo(x + 0.003, -0.0375); ctx.stroke(); } }); }
  if (ex.includes('gems')) {
    const cols = ['#d6ecff', '#ffd6ea', '#ffffff'];
    sides(ctx, () => [[0.05, -0.0318, 0.0014], [0.0565, -0.0275, 0.0011], [0.061, -0.034, 0.0017]].forEach(([x, y, r], i) => {
      ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.lineTo(x + r, y); ctx.lineTo(x, y - r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,120,160,0.45)'; ctx.lineWidth = 0.0002; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - r * 0.25, y + r * 0.3, r * 0.25, 0, 7); ctx.fill();
    }));
  }
  if (ex.includes('heart')) { ctx.save(); ctx.translate(0.061, -0.049); ctx.scale(1, -1); ctx.fillStyle = '#ff5f95'; heartPath(ctx, 0, 0, 0.0042); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(-0.0014, -0.0012, 0.0007, 0, 7); ctx.fill(); ctx.restore(); }
  if (ex.includes('star')) { ctx.fillStyle = '#ffcf4a'; starPath(ctx, -0.071, 0.002, 0.0046); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(-0.0718, 0.003, 0.0008, 0, 7); ctx.fill(); }
}

// Roughness: shiny eyes, glossy lips, gems; everything else satin skin.
function paintRough(ctx, mk) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgb(150,150,150)'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
  const G = eyeGeom(EYES[mk.eye] || EYES.round);
  ctx.fillStyle = 'rgb(38,38,38)';
  sides(ctx, () => { ctx.save(); ctx.translate(EX, EY); eyePath(ctx, G); ctx.fill(); ctx.restore(); });
  const L = LIPS[mk.lip] || LIPS.natural;
  const v = { gloss: 26, shimmer: 30, gradient: 70, matte: 190 }[mk.lipFin] ?? 120;
  ctx.fillStyle = `rgb(${v},${v},${v})`;
  ctx.fill(lipPaths(L, 0.0016, 'upper')); ctx.fill(lipPaths(L, 0.0016, 'lower'));
  if ((mk.extras || []).includes('gems')) { ctx.fillStyle = 'rgb(20,20,20)'; sides(ctx, () => [[0.05, -0.0318], [0.0565, -0.0275], [0.061, -0.034]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 0.0018, 0, 7); ctx.fill(); })); }
}

// Small cropped previews for the makeup picker.
const REG = { eye: [0.004, 0.084, -0.04, 0.05], brow: [0.008, 0.078, 0.0, 0.06], lip: [-0.026, 0.026, -0.1, -0.048], cheek: [-0.002, 0.098, -0.08, 0.016], face: [-0.1, 0.1, -0.13, 0.08] };
let prevPainter = null;
export function makeupPreview(out, mk, skin, region) {
  prevPainter = prevPainter || new FacePainter(0.5);
  const p = prevPainter, ctx = p.ctxOf(p.open);
  paint(ctx, { ...MK_DEFAULT, ...mk }, false);
  const [x0, x1, y0, y1] = REG[region] || REG.face, k = S * p.k;
  const px = (x) => (FACE.PX / 2) * p.k + x * k, py = (y) => (FACE.PY / 2) * p.k - y * k;
  const o = out.getContext('2d'), sw = px(x1) - px(x0), sh = py(y0) - py(y1), side = Math.max(sw, sh);
  o.fillStyle = skin; o.fillRect(0, 0, out.width, out.height);
  o.drawImage(p.open, (px(x0) + px(x1)) / 2 - side / 2, (py(y0) + py(y1)) / 2 - side / 2, side, side, 0, 0, out.width, out.height);
}
