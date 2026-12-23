// The wardrobe: every item, its default colourway, style tags and how its geometry is built.
// build(ctx) returns parts: { geo, mat, bone, pair, upright, pivot }.
import * as THREE from 'three';
import { BODY, HEAD, LIMB, POSE, footInfo, soleY } from './body.js';
import {
  TAU, V3, shell, pleats, folds, aline, trim, sleeve, legTube, lastShape, soleGeo, heelGeo, bowGeo, buttonGeo, onBody, rbox, shapeGeo,
  stampGeo, neckLoop, drapePath, strap, beads, chain, merge, ball, xform, torus, tube, revolve, Profile, surf, mirrorX, smoothPath,
} from './garments.js';
import { lerp, smooth, clamp } from './util.js';

export const SLOTS = [
  ['top', '上衣'], ['bottom', '下身'], ['dress', '洋裝'], ['outer', '外套'], ['legwear', '襪子'], ['shoes', '鞋子'],
  ['hat', '帽子'], ['hairacc', '髮飾'], ['ear', '耳環'], ['neck', '項鍊'], ['glasses', '眼鏡'], ['bag', '包包'],
].map(([id, name]) => ({ id, name }));
export const TAGS = {
  sweet: '甜美', elegant: '優雅', casual: '休閒', street: '街頭', office: '通勤', school: '學院', sporty: '運動', party: '派對', luxe: '奢華', french: '法式',
  cute: '可愛', cool: '酷帥', y2k: 'Y2K', retro: '復古', forest: '森林系', ballet: '芭蕾', chinese: '東方', xmas: '聖誕', beach: '度假', winter: '冬日',
};

// Shared state while one outfit is being built (set by the dresser).
export const BUILD = { H: 0, P: 0, sleeveR: 0, legR: 0, ties: [] };
export function resetBuild(shoe = null, ties = []) { Object.assign(BUILD, { H: shoe?.H || 0, P: shoe?.P || 0, sleeveR: 0, legR: 0, ties }); }

const A = Math.abs;
const pt = (geo, mat = 'main', bone = 'body', pair = false, extra = {}) => (geo ? { geo, mat, bone, pair, ...extra } : null);
function arms(o, mat = 'main') {
  const off = Math.max(o.off ?? 0.006, BUILD.sleeveR ? BUILD.sleeveR + 0.004 : 0);
  const s = sleeve({ ...o, off });
  BUILD.sleeveR = Math.max(BUILD.sleeveR, off + (o.puff || 0) + (o.loose || 0) * 0.007);
  return [pt(s.up, mat, 'sh', true), pt(s.fore, mat, 'el', true)];
}
// The chibi thighs are wider than its hips, so a tube that starts above the hip joint
// is drawn in at the top to sit inside the hip shell instead of poking out of it.
const tucked = (flare) => (d) => (flare ? flare(d) : 0) - 0.02 * smooth(0.078, 0.04, d);
function legs(o, mat = 'main', track = true, env = null) {
  const to = o.to ?? 0.76;
  if (o.from < 0 && track) o = { ...o, from: 0, flare: tucked(o.flare) };
  if (track && to > 0.4) { let m = 0; for (let d = Math.max(0.4, o.from ?? 0); d <= to; d += 0.04) m = Math.max(m, o.flare ? o.flare(d) : 0); BUILD.legR = Math.max(BUILD.legR, (o.off || 0) + m); }
  const l = legTube(o);
  if (env && l.thigh) for (const [s, sx] of [['L', 1], ['R', -1]]) stampGeo(env, l.thigh, [BODY.hipX * sx, BODY.hipY, 0], POSE.stand.j['hip' + s]);
  return [pt(l.thigh, mat, 'hip', true), pt(l.shin, mat, 'kn', true)];
}
const btnRow = (env, ys, phi = 0, r = 0.0048) => merge(ys.map((y) => onBody(env, buttonGeo(r), y, phi, 0.002)));
const foreBand = (y0, y1, off) => revolve(LIMB.fore, { t0: LIMB.fore.tAtY(y0), t1: LIMB.fore.tAtY(y1), off, nu: 24, nv: 6, zr: 0.98 });
const upBand = (y0, y1, off) => revolve(LIMB.upper, { t0: LIMB.upper.tAtY(y0), t1: LIMB.upper.tAtY(y1), off, nu: 24, nv: 6, zr: 0.98 });

// Necklines: y of the top edge as a function of phi (0 = centre front).
const NL = {
  crew: (p) => lerp(1.328, 1.348, smooth(0.15, 1.3, A(p))),
  high: (p) => lerp(1.342, 1.354, smooth(0, 1.4, A(p))),
  scoop: (p) => lerp(1.248, 1.338, smooth(0, 1.25, A(p))),
  v: (p) => lerp(1.205, 1.338, Math.min(1, A(p) / 0.95)),
  square: (p) => lerp(1.228, 1.33, smooth(0.5, 0.78, A(p))),
  boat: (p) => lerp(1.322, 1.336, smooth(0, 1.6, A(p))),
  sweet: (p) => 1.205 + 0.022 * Math.exp(-(((A(p) - 0.42) / 0.2) ** 2)) - 0.012 * Math.exp(-((p / 0.09) ** 2)),
  tube: (p) => 1.208 + 0.004 * Math.cos(p),
  off: (p) => 1.238 + 0.004 * Math.cos(p),
};
const DW = 1.035;
const waistDrape = (wy = DW, k = 1) => (y) => k * smooth(wy + 0.025, wy - 0.025, y);
const skirtFlare = (wy, k, p = 1) => (y) => k * Math.pow(Math.max(0, wy - y), p);

function shirtCollar(env, frontY = 1.29, o = {}) {
  const { mat = 'main', open = 0.06, point = 0.34, low = 1.262, back = 1.322 } = o;
  const top = (p) => 1.372 - (1.372 - frontY - 0.008) * Math.exp(-((p / 0.42) ** 2));
  const hem = (p) => { const a = A(p); return a < point ? lerp(top(open) - 0.012, low, clamp((a - open) / (point - open), 0, 1)) : lerp(low, back, smooth(point, 1.25, a)); };
  const flap = shell(env, { top, hem, open, off: 0, gap: 0.0035, nv: 12, nu: 64 });
  const stand = shell(env, { top: 1.378, hem: 1.352, open: 0.36, off: 0, gap: 0.003, nv: 4, nu: 48, stamp: false });
  return [pt(flap.geo, mat), pt(stand.geo, mat)];
}
function hood(env) {
  const pts = [];
  for (let i = 0; i <= 30; i++) { const t = i / 30, phi = lerp(0.62, TAU - 0.62, t); pts.push(env.at(1.335 + 0.03 * Math.sin(t * Math.PI), phi, 0.024)); }
  return tube(pts, { nr: 10, w: (s) => { const k = 1 - 0.55 * A(2 * s - 1) ** 3; return [0.03 * k, 0.02 * k]; }, ref: (p, j, out) => out.set(p.x, 0.4, p.z).normalize() });
}
function strings(env) {
  return merge([1, -1].map((sg) => {
    const a = env.at(1.318, sg * 0.22, 0.006), pts = drapePath(env, [a, a.clone().add(V3(sg * 0.004, -0.06, 0.006)), a.clone().add(V3(sg * 0.006, -0.13, 0.004))], 0.006, 16), e = pts[pts.length - 1];
    return merge([chain(pts, 0.0021), ball(0.0034, 0.008, 0.0034, e.x, e.y - 0.004, e.z, 8)]);
  }));
}

function item(id, slot, name, tags, def, build, extra = {}) {
  return { id, slot, name, tags, c1: def.c1, c2: def.c2 ?? def.c1, pat: def.pat || 'solid', fin: def.fin || 'cotton', build, ...extra };
}

// ============================== TOPS ==============================
const TOPS = [
  item('tee', 'top', 'T恤', ['casual', 'street', 'sporty'], { c1: '#ffffff', c2: '#e0456a' }, ({ env }) => {
    const s = shell(env, { top: NL.crew, hem: 0.93, off: 0.007, loose: 0.6, drape: (y) => 0.6 * smooth(1.12, 1.0, y) });
    return [pt(s.geo), pt(trim(s.top, 0.0032, 0.8)), ...arms({ len: 'short', off: 0.007, loose: 0.6 })];
  }),
  item('breton', 'top', '條紋海軍衫', ['french', 'casual', 'beach'], { c1: '#fbf8f2', c2: '#2a3a66', pat: 'stripe' }, ({ env }) => {
    const s = shell(env, { top: NL.boat, hem: 0.93, off: 0.007, loose: 0.6, drape: (y) => 0.5 * smooth(1.12, 1.0, y) });
    return [pt(s.geo), ...arms({ len: 'three', off: 0.007, loose: 0.5 })];
  }),
  item('offsh', 'top', '露肩上衣', ['sweet', 'french', 'beach'], { c1: '#fff4ec', c2: '#e88aa0' }, ({ env }) => {
    const s = shell(env, { top: NL.off, hem: 0.99, off: 0.007, loose: 0.45, drape: (y) => 0.5 * smooth(1.12, 1.02, y) });
    const fr = shell(env, { top: (p) => NL.off(p) + 0.012, hem: (p) => NL.off(p) - 0.048, off: 0.007, gap: 0.003, nv: 10, radial: folds(30, 0.006, 1), flare: (y, p, v) => 0.012 * v });
    return [pt(s.geo), pt(fr.geo), ...arms({ len: 'short', start: -0.012, puff: 0.012, off: 0.007 })];
  }, { tuck: true }),
  item('cami', 'top', '細肩帶背心', ['sweet', 'party', 'beach'], { c1: '#f6d6dc', c2: '#ffffff', fin: 'satin' }, ({ env }) => {
    const s = shell(env, { top: (p) => lerp(1.2, 1.218, smooth(0, 0.5, A(p))), hem: 0.99, off: 0.0055, loose: 0.35 });
    const lace = shell(env, { top: (p) => lerp(1.204, 1.222, smooth(0, 0.5, A(p))), hem: (p) => lerp(1.186, 1.204, smooth(0, 0.5, A(p))), off: 0, gap: 0.002, nv: 4, radial: folds(40, 0.003, 1), stamp: false });
    const st = strap(env, [[0.072, 1.212, 0.105], [0.082, 1.3, 0.045], [0.084, 1.335, -0.02], [0.074, 1.22, -0.085]], 0.0022, 0.0022, 0.003, 32);
    return [pt(s.geo), pt(lace.geo, 'acc'), pt(st), pt(mirrorX(st))];
  }, { tuck: true, accFin: 'sheer' }),
  item('turtle', 'top', '高領毛衣', ['winter', 'elegant', 'french', 'office'], { c1: '#efe2d0', c2: '#d9c4a8', fin: 'knit' }, ({ env }) => {
    const s = shell(env, { top: 1.432, hem: 0.93, off: 0.008, loose: 0.7, drape: (y) => 0.5 * smooth(1.12, 1.0, y) });
    const fold = shell(env, { top: 1.428, hem: 1.372, off: 0.016, gap: 0.004, nv: 8 });
    return [pt(s.geo), pt(fold.geo), pt(trim(s.hem, 0.0045, 0.6)), ...arms({ len: 'long', off: 0.008, loose: 0.6, cuff: 0.004 })];
  }),
  item('shirt', 'top', '白襯衫', ['office', 'school', 'french'], { c1: '#ffffff', c2: '#f4f1ec' }, ({ env }) => {
    const s = shell(env, { top: (p) => lerp(1.285, 1.348, smooth(0, 1.1, A(p))), hem: 0.985, off: 0.0065, loose: 0.45 });
    return [pt(s.geo), ...shirtCollar(env, 1.285), pt(btnRow(env, [1.24, 1.17, 1.1, 1.03]), 'acc'), ...arms({ len: 'long', off: 0.0065, loose: 0.45, cuff: 0.003 })];
  }, { tuck: true }),
  item('ruffle', 'top', '荷葉邊襯衫', ['elegant', 'office', 'french'], { c1: '#fffaf4', c2: '#f4e6d8', fin: 'satin' }, ({ env }) => {
    const s = shell(env, { top: NL.high, hem: 0.985, off: 0.0065, loose: 0.5 });
    const bib = shell(env, { arc: [-0.32, 0.32], top: 1.33, hem: 1.12, off: 0, gap: 0.003, nu: 24, nv: 20, radial: (p, y) => 0.011 * (0.5 + 0.5 * Math.sin(y * 170)) * (1 - A(p) / 0.34), stamp: false });
    const neck = shell(env, { top: 1.388, hem: 1.348, off: 0.004, gap: 0.004, nv: 6, flare: (y, p, v) => 0.012 * v, radial: folds(22, 0.006, 1) });
    return [pt(s.geo), pt(bib.geo), pt(neck.geo), ...arms({ len: 'long', off: 0.0065, loose: 0.5, bell: 0.035 })];
  }, { tuck: true }),
  item('puff', 'top', '泡泡袖上衣', ['french', 'sweet', 'elegant'], { c1: '#fff8ee', c2: '#f08aa0' }, ({ env }) => {
    const s = shell(env, { top: NL.square, hem: 0.985, off: 0.0065, loose: 0.45, radial: folds(18, 0.0015, 1) });
    return [pt(s.geo), pt(trim(s.top, 0.0022, 0.7), 'acc'), pt(onBody(env, bowGeo(0.7), 1.215, 0, 0.004), 'acc'), ...arms({ len: 'short', puff: 0.022, off: 0.0065 })];
  }, { tuck: true }),
  item('crop', 'top', '短版上衣', ['y2k', 'street', 'sporty'], { c1: '#f7d9e3', c2: '#1d1d22', fin: 'knit' }, ({ env }) => {
    const s = shell(env, { top: NL.square, hem: 1.1, off: 0.005, loose: 0.2 });
    return [pt(s.geo), pt(trim(s.hem, 0.003, 0.6)), pt(trim(s.top, 0.0025, 0.6)), ...arms({ len: 'short', off: 0.005 })];
  }),
  item('tube', 'top', '平口上衣', ['party', 'beach', 'y2k'], { c1: '#e0456a', c2: '#ffffff', fin: 'satin' }, ({ env }) => {
    const s = shell(env, { top: NL.tube, hem: 1.06, off: 0.0045, loose: 0.2, radial: (p, y, v) => 0.004 * Math.exp(-((p / 0.12) ** 2)) * Math.sin(v * Math.PI) });
    return [pt(s.geo), pt(onBody(env, bowGeo(0.8), 1.2, 0, 0.004))];
  }),
  item('sailor', 'top', '水手服', ['school', 'cute'], { c1: '#ffffff', c2: '#2a3a66' }, ({ env }) => {
    const v = (p) => lerp(1.2, 1.35, smooth(0, 0.95, A(p)));
    const s = shell(env, { top: v, hem: 0.985, off: 0.0065, loose: 0.5 });
    const col = shell(env, { top: (p) => v(p) + 0.003, hem: (p) => { const a = A(p); return a < 1.3 ? v(a) - lerp(0.004, 0.062, smooth(0, 1.0, a)) : lerp(v(1.3) - 0.062, 1.165, smooth(1.9, 2.2, a)); }, open: 0.02, off: 0, gap: 0.004, nv: 12 });
    const bow = xform(bowGeo(1.15), { p: [0, 1.198, 0], r: [0.15, 0, 0] });
    const bp = env.at(1.196, 0, 0.012);
    return [pt(s.geo), pt(col.geo, 'acc'), pt(trim(col.hem, 0.0016, 0.4)), pt(bow.translate(0, 0, bp.z), 'rib'), ...arms({ len: 'short', off: 0.0065, loose: 0.4 }), pt(upBand(-0.082, -0.1, 0.0115), 'acc', 'sh', true)];
  }, { tuck: true, ribbon: '#c8304a' }),
  item('sportbra', 'top', '運動背心', ['sporty', 'street', 'y2k'], { c1: '#2b2b30', c2: '#ff7aa2' }, ({ env }) => {
    const s = shell(env, { top: NL.scoop, hem: 1.13, off: 0.004, loose: 0.1 });
    const band = shell(env, { top: 1.148, hem: 1.122, off: 0, gap: 0.002, nv: 4, stamp: false });
    return [pt(s.geo), pt(band.geo, 'acc'), pt(trim(s.top, 0.0022, 0.6), 'acc')];
  }),
  item('hoodie', 'top', '帽T', ['street', 'sporty', 'casual', 'winter'], { c1: '#d9d2e9', c2: '#ffffff' }, ({ env }) => {
    const s = shell(env, { top: NL.high, hem: 0.87, off: 0.012, loose: 0.95, drape: (y) => 0.8 * smooth(1.15, 1.0, y), pull: (r, y) => r - 0.008 * smooth(0.9, 0.87, y) });
    const pocket = shell(env, { arc: [-0.72, 0.72], top: 1.01, hem: 0.905, off: 0, gap: 0.004, nu: 20, nv: 8, stamp: false });
    return [pt(s.geo), pt(trim(s.hem, 0.006, 0.7)), pt(pocket.geo), pt(hood(env)), pt(strings(env), 'acc'), ...arms({ len: 'long', off: 0.01, loose: 0.9, cuff: 0.006 })];
  }),
  item('ccardi', 'top', '短版針織衫', ['french', 'sweet', 'casual'], { c1: '#f4d6c8', c2: '#fffaf0', fin: 'knit' }, ({ env }) => {
    const s = shell(env, { top: NL.v, hem: 1.07, off: 0.007, loose: 0.3 });
    return [pt(s.geo), pt(trim(s.top, 0.003, 0.7)), pt(trim(s.hem, 0.0035, 0.7)), pt(btnRow(env, [1.17, 1.125, 1.085], 0, 0.0045), 'pearl'), ...arms({ len: 'long', off: 0.007, loose: 0.5, cuff: 0.004 })];
  }),
];

// ============================== BOTTOMS ==============================
const pantsTop = (env, top = 0.995, off = 0.0075, drape = 0) => shell(env, { top, hem: (p) => 0.777 - 0.025 * Math.pow(A(Math.sin(p)), 1.5), off, drape, gap: 0.0012, nv: 22 });
const BOTTOMS = [
  item('pleat', 'bottom', '百褶裙', ['school', 'cute', 'y2k'], { c1: '#2f3a5a', c2: '#a83a4a', pat: 'plaid' }, ({ env }) => {
    const s = shell(env, { top: 1.005, hem: 0.7, off: 0.009, drape: 1, flare: aline(0.99, 0.13), radial: pleats(28, 0.012, 0.985), nv: 30 });
    const wb = shell(env, { top: 1.008, hem: 0.982, off: 0, gap: 0.002, nv: 4, stamp: false });
    return [pt(s.geo), pt(wb.geo)];
  }),
  item('aline', 'bottom', 'A字裙', ['casual', 'french', 'office'], { c1: '#c9a27a', c2: '#3a2a22' }, ({ env }) => {
    const s = shell(env, { top: 1.025, hem: 0.6, off: 0.009, drape: 1, flare: aline(1.01, 0.2), radial: folds(7, 0.006, 1.6), nv: 30 });
    return [pt(s.geo), pt(trim(s.top, 0.0035, 0.6)), pt(btnRow(env, [0.97, 0.9, 0.83], 0, 0.0055), 'acc')];
  }),
  item('circle', 'bottom', '傘狀長裙', ['elegant', 'french', 'sweet'], { c1: '#e8a0b4', c2: '#ffffff', fin: 'satin' }, ({ env }) => {
    const s = shell(env, { top: 1.025, hem: 0.36, off: 0.009, drape: 1, flare: aline(1.02, 0.34, 1.05), radial: folds(10, 0.03, 1.2), nv: 36 });
    return [pt(s.geo), pt(trim(s.top, 0.004, 0.6))];
  }),
  item('pencil', 'bottom', '窄裙', ['office', 'elegant'], { c1: '#2b2b33', c2: '#c9a27a' }, ({ env }) => {
    const s = shell(env, { top: 1.03, hem: 0.5, off: 0.008, drape: 1, flare: (y) => -0.014 * smooth(0.82, 0.5, y), nv: 30 });
    return [pt(s.geo), pt(trim(s.top, 0.0035, 0.6))];
  }, { narrow: true }),
  item('tier', 'bottom', '蛋糕裙', ['forest', 'sweet', 'beach'], { c1: '#f4ead8', c2: '#c98a6b' }, ({ env }) => {
    const t1 = shell(env, { top: 1.02, hem: 0.79, off: 0.009, drape: 1, flare: aline(1.0, 0.08), nv: 14 });
    const t2 = shell(env, { top: 0.81, hem: 0.57, off: 0.012, drape: 1, flare: (y) => 0.02 + 0.13 * (0.81 - y), radial: folds(12, 0.012, 1), nv: 14 });
    const t3 = shell(env, { top: 0.59, hem: 0.34, off: 0.014, drape: 1, flare: (y) => 0.05 + 0.16 * (0.59 - y), radial: folds(16, 0.016, 1, 1), nv: 14 });
    return [pt(t1.geo), pt(t2.geo), pt(t3.geo)];
  }),
  item('tulle', 'bottom', '紗裙', ['ballet', 'sweet', 'party'], { c1: '#f6c9d6', c2: '#f6c9d6', fin: 'sheer' }, ({ env }) => {
    const slip = shell(env, { top: 1.02, hem: 0.72, off: 0.009, drape: 1, flare: aline(1.0, 0.1), nv: 16 });
    const L = [0, 1, 2].map((k) => shell(env, { top: 1.02, hem: 0.46 - k * 0.02, off: 0.012, gap: 0.006, drape: 1, flare: aline(1.0, 0.15 + k * 0.025), radial: folds(13 + k * 3, 0.012, 1, k * 1.7), nv: 26 }));
    return [pt(slip.geo, 'acc'), ...L.map((s) => pt(s.geo))];
  }, { accFin: 'satin' }),
  item('jeans', 'bottom', '牛仔褲', ['casual', 'street'], { c1: '#4a6fa5', c2: '#e0b050', pat: 'denim' }, ({ env }) => {
    const L = legs({ from: -0.06, to: 0.745, off: 0.0075, flare: (d) => 0.004 * smooth(0.55, 0.74, d) }, 'main', true);
    const s = pantsTop(env, 0.995, 0.0075);
    const wb = shell(env, { top: 0.998, hem: 0.972, off: 0, gap: 0.0015, nv: 4, stamp: false });
    return [pt(s.geo), pt(wb.geo), pt(onBody(env, buttonGeo(0.005), 0.985, 0, 0.003), 'metal'), ...L];
  }),
  item('wide', 'bottom', '寬褲', ['office', 'french', 'casual'], { c1: '#d8c8b0', c2: '#8a6a4a' }, ({ env }) => {
    const L = legs({ from: -0.06, to: 0.755, off: 0.01, flare: (d) => 0.008 + 0.05 * smooth(0, 0.72, d) }, 'main', true);
    const s = pantsTop(env, 1.035, 0.009);
    return [pt(s.geo), pt(trim(s.top, 0.004, 0.6)), ...L];
  }, { overShoes: true }),
  item('shorts', 'bottom', '牛仔短褲', ['beach', 'casual', 'y2k'], { c1: '#8fb0d8', c2: '#f4f1ec', pat: 'denim' }, ({ env }) => {
    const fl = (d) => 0.004 + 0.035 * Math.max(0, d);
    const L = legs({ from: -0.06, to: 0.1, off: 0.009, flare: fl }, 'main', true);
    const s = pantsTop(env, 0.985, 0.0085);
    return [pt(s.geo), ...L, ...legs({ from: 0.074, to: 0.104, off: 0.0135, flare: fl }, 'main', false)];
  }),
  item('flare', 'bottom', '喇叭褲', ['retro', 'y2k', 'street'], { c1: '#7a4e2e', c2: '#e8c46a', fin: 'velvet' }, ({ env }) => {
    const L = legs({ from: -0.06, to: 0.76, off: 0.0075, flare: (d) => 0.002 + 0.07 * Math.pow(smooth(0.42, 0.76, d), 1.2) }, 'main', true);
    const s = pantsTop(env, 1.02, 0.0075);
    return [pt(s.geo), pt(trim(s.top, 0.0035, 0.6)), ...L];
  }, { overShoes: true }),
  item('jogger', 'bottom', '縮口運動褲', ['sporty', 'street', 'casual'], { c1: '#b9b2a6', c2: '#ffffff' }, ({ env }) => {
    const L = legs({ from: -0.06, to: 0.74, off: 0.012, flare: (d) => 0.014 * smooth(0, 0.25, d) - 0.012 * smooth(0.64, 0.72, d) }, 'main', true);
    const s = pantsTop(env, 1.0, 0.012);
    const cord = merge([1, -1].map((sg) => chain(drapePath(env, [env.at(0.99, sg * 0.12, 0.006), env.at(0.93, sg * 0.14, 0.008), env.at(0.89, sg * 0.13, 0.008)], 0.007, 12), 0.0018)));
    return [pt(s.geo), pt(trim(s.top, 0.006, 0.6)), ...L, ...legs({ from: 0.705, to: 0.745, off: 0.0065 }, 'main', false), pt(cord, 'acc')];
  }),
  item('suspender', 'bottom', '吊帶裙', ['cute', 'school', 'forest'], { c1: '#3a4a6a', c2: '#e8c46a' }, ({ env }) => {
    const s = shell(env, { top: 1.065, hem: 0.66, off: 0.009, drape: 1, flare: aline(1.04, 0.16), radial: folds(8, 0.008, 1.5), nv: 30 });
    const st = strap(env, [[0.07, 1.06, 0.11], [0.072, 1.2, 0.13], [0.08, 1.31, 0.05], [0.07, 1.335, -0.03], [0.04, 1.2, -0.11], [-0.05, 1.065, -0.1]], 0.009, 0.0018, 0.004, 60);
    const btn = merge([1, -1].map((sg) => onBody(env, buttonGeo(0.006), 1.052, sg * 0.55, 0.003)));
    return [pt(s.geo), pt(st), pt(mirrorX(st)), pt(btn, 'metal')];
  }),
  item('mermaid', 'bottom', '魚尾裙', ['party', 'luxe', 'elegant'], { c1: '#2a2440', c2: '#e8c46a', fin: 'sequin' }, ({ env }) => {
    const s = shell(env, { top: 1.03, hem: 0.06, off: 0.008, drape: 1, flare: (y) => -0.012 * smooth(0.85, 0.5, y) + 0.16 * Math.pow(smooth(0.5, 0.06, y), 1.4), radial: (p, y) => 0.025 * smooth(0.45, 0.06, y) * (0.5 + 0.5 * Math.sin(p * 9)), nv: 44 });
    return [pt(s.geo)];
  }, { narrow: true }),
];

// ============================== DRESSES ==============================
const DRESSES = [
  item('sundress', 'dress', '小洋裝', ['sweet', 'casual', 'beach'], { c1: '#fff3ea', c2: '#f08aa0', pat: 'floral' }, ({ env }) => {
    const s = shell(env, { top: NL.square, hem: 0.64, off: 0.007, loose: 0.3, drape: waistDrape(), flare: skirtFlare(DW, 0.24), radial: (p, y) => smooth(DW, DW - 0.1, y) * 0.014 * (0.5 + 0.5 * Math.sin(p * 8)), nv: 52 });
    return [pt(s.geo), pt(trim(s.top, 0.0025, 0.7), 'acc'), pt(onBody(env, bowGeo(1.0), DW, Math.PI, 0.006), 'acc'), ...arms({ len: 'short', puff: 0.016, off: 0.007 })];
  }),
  item('slip', 'dress', '緞面吊帶裙', ['elegant', 'party', 'luxe'], { c1: '#b9a7e6', c2: '#ffffff', fin: 'satin' }, ({ env }) => {
    const s = shell(env, { top: (p) => lerp(1.19, 1.214, smooth(0, 0.6, A(p))), hem: 0.4, off: 0.006, loose: 0.35, drape: (y) => 0.85 * smooth(1.18, 1.0, y), flare: (y) => 0.07 * Math.max(0, 0.95 - y), radial: folds(9, 0.008, 1.3), nv: 52 });
    const st = strap(env, [[0.07, 1.205, 0.11], [0.08, 1.3, 0.045], [0.082, 1.335, -0.02], [0.07, 1.22, -0.09]], 0.002, 0.002, 0.003, 32);
    return [pt(s.geo), pt(st), pt(mirrorX(st))];
  }),
  item('gown', 'dress', '平口晚禮服', ['party', 'luxe', 'elegant'], { c1: '#c8304a', c2: '#e8c46a', fin: 'satin' }, ({ env }) => {
    const s = shell(env, { top: NL.sweet, hem: 0.03, off: 0.005, loose: 0.15, drape: waistDrape(1.03), flare: skirtFlare(1.03, 0.36, 0.85), radial: (p, y, v) => smooth(1.0, 0.85, y) * 0.03 * Math.pow(v, 1.2) * (0.5 + 0.5 * Math.sin(p * 11)), nv: 64, nu: 84 });
    return [pt(s.geo)];
  }),
  item('princess', 'dress', '公主蓬蓬裙', ['cute', 'sweet', 'party'], { c1: '#f4b8cc', c2: '#ffffff' }, ({ env }) => {
    const fl = skirtFlare(1.04, 0.3, 0.75);
    const net = shell(env, { top: 0.62, hem: 0.465, off: 0.006, drape: 1, flare: (y, p, v) => fl(y) + 0.02 + 0.008 * v, radial: folds(20, 0.008, 1), nv: 8 });
    const s = shell(env, { top: NL.sweet, hem: 0.5, off: 0.006, loose: 0.2, drape: waistDrape(1.04), flare: fl, radial: (p, y) => smooth(1.02, 0.9, y) * 0.02 * (0.5 + 0.5 * Math.sin(p * 10)), nv: 48 });
    return [pt(net.geo, 'acc'), pt(s.geo), pt(onBody(env, bowGeo(1.3), 1.04, 0, 0.006)), ...arms({ len: 'short', start: -0.012, puff: 0.026, off: 0.006 })];
  }, { accFin: 'sheer' }),
  item('qipao', 'dress', '旗袍', ['chinese', 'elegant', 'luxe'], { c1: '#b8243a', c2: '#e8c46a', pat: 'peony', fin: 'satin' }, ({ env }) => {
    const base = { off: 0.005, loose: 0.2, drape: (y) => smooth(0.95, 0.85, y), flare: (y) => -0.006 * smooth(0.8, 0.4, y), top: 1.352, hem: 0.24, nu: 44, nv: 56 };
    const d = (y) => 0.1 * smooth(0.76, 0.72, y);
    const front = shell(env, { ...base, arcFn: (y) => [-Math.PI / 2 + d(y), Math.PI / 2 - d(y)] });
    const back = shell(env, { ...base, arcFn: (y) => [Math.PI / 2 + d(y), 1.5 * Math.PI - d(y)] });
    const col = shell(env, { top: 1.425, hem: 1.352, open: 0.06, off: 0.006, gap: 0.003, nv: 6 });
    const curve = []; for (let i = 0; i <= 20; i++) { const t = i / 20; curve.push(env.at(1.352 - 0.13 * Math.pow(t, 0.7), -1.25 * t, 0.002)); }
    const frogs = merge([0.25, 0.55, 0.85].map((t) => { const p = curve[Math.round(t * 20)]; return ball(0.0045, 0.0045, 0.0045, p.x, p.y, p.z, 8); }));
    return [pt(front.geo), pt(back.geo), pt(col.geo), pt(trim(col.top, 0.0022, 0.8), 'acc'), pt(trim(curve, 0.0022, 0.8), 'acc'), pt(frogs, 'acc'), ...arms({ len: 'cap', off: 0.005 })];
  }, { narrow: true }),
  item('shirtdress', 'dress', '襯衫洋裝', ['office', 'french', 'casual'], { c1: '#bcd4e6', c2: '#ffffff', pat: 'vstripe' }, ({ env }) => {
    const s = shell(env, { top: (p) => lerp(1.27, 1.348, smooth(0, 1.1, A(p))), hem: 0.55, off: 0.0065, loose: 0.45, drape: waistDrape(DW, 0.8), flare: skirtFlare(1.0, 0.12), nv: 48 });
    const parts = [pt(s.geo), ...shirtCollar(env, 1.27)];
    const belt = shell(env, { top: DW + 0.016, hem: DW - 0.014, off: 0, gap: 0.003, nv: 4, stamp: false });
    return [...parts, pt(btnRow(env, [1.22, 1.15, 1.08, 0.97, 0.88, 0.79, 0.7], 0, 0.0045), 'acc'), pt(belt.geo), ...arms({ len: 'elbow', off: 0.0065, loose: 0.4 })];
  }),
  item('knitdress', 'dress', '針織洋裝', ['winter', 'casual', 'french'], { c1: '#c9a27a', c2: '#f4ead8', fin: 'knit' }, ({ env }) => {
    const s = shell(env, { top: 1.432, hem: 0.55, off: 0.008, loose: 0.35, drape: (y) => 0.7 * smooth(0.95, 0.85, y), flare: (y) => 0.02 * Math.max(0, 0.85 - y), nv: 52 });
    const fold = shell(env, { top: 1.428, hem: 1.372, off: 0.016, gap: 0.004, nv: 8 });
    return [pt(s.geo), pt(fold.geo), ...arms({ len: 'long', off: 0.008, loose: 0.5, cuff: 0.004 })];
  }),
  item('mgown', 'dress', '魚尾禮服', ['luxe', 'party'], { c1: '#2a2f5a', c2: '#e8c46a', fin: 'sequin' }, ({ env }) => {
    const s = shell(env, { top: NL.off, hem: 0.03, off: 0.005, loose: 0.15, drape: (y) => smooth(0.95, 0.85, y), flare: (y) => -0.01 * smooth(0.85, 0.5, y) + 0.17 * Math.pow(smooth(0.48, 0.04, y), 1.3), radial: (p, y) => 0.03 * smooth(0.42, 0.04, y) * (0.5 + 0.5 * Math.sin(p * 9)), nv: 64 });
    return [pt(s.geo), ...arms({ len: 'short', start: -0.012, off: 0.005 })];
  }, { narrow: true }),
  item('hanfu', 'dress', '漢服襦裙', ['chinese', 'elegant', 'forest'], { c1: '#f4c4d4', c2: '#ffffff' }, ({ env }) => {
    const ru = shell(env, { top: NL.v, hem: 1.12, off: 0.007, loose: 0.5 });
    const skirt = shell(env, { top: 1.19, hem: 0.03, off: 0.009, drape: 1, loose: 0.6, flare: (y) => 0.16 * Math.pow(Math.max(0, 1.16 - y), 0.9), radial: folds(14, 0.02, 1.1), nv: 56 });
    const sash = shell(env, { top: 1.2, hem: 1.155, off: 0, gap: 0.003, nv: 6 });
    const tails = merge([1, -1].map((sg) => strap(env, [[sg * 0.012, 1.17, 0.14], [sg * 0.02, 1.0, 0.17], [sg * 0.026, 0.8, 0.22]], 0.008, 0.0015, 0.006, 24)));
    return [pt(ru.geo, 'acc'), pt(skirt.geo), pt(sash.geo, 'rib'), pt(trim(ru.top, 0.006, 0.35), 'rib'), pt(onBody(env, bowGeo(1.3), 1.178, 0, 0.006), 'rib'), pt(tails, 'rib'), ...arms({ len: 'long', off: 0.008, loose: 0.8, bell: 0.09 }, 'acc')];
  }, { ribbon: '#c8304a' }),
  item('xmasdress', 'dress', '聖誕洋裝', ['xmas', 'cute', 'party'], { c1: '#b3202e', c2: '#ffffff', fin: 'velvet' }, ({ env }) => {
    const s = shell(env, { top: NL.scoop, hem: 0.62, off: 0.007, loose: 0.3, drape: waistDrape(), flare: skirtFlare(DW, 0.26), radial: (p, y) => smooth(DW, DW - 0.1, y) * 0.012 * (0.5 + 0.5 * Math.sin(p * 7)), nv: 50 });
    const belt = shell(env, { top: DW + 0.018, hem: DW - 0.016, off: 0, gap: 0.003, nv: 4 });
    return [pt(s.geo), pt(trim(s.hem, 0.013, 0.8), 'acc'), pt(trim(s.top, 0.009, 0.8), 'acc'), pt(belt.geo, 'black'), pt(onBody(env, rbox(0.032, 0.026, 0.005, 0.004), DW, 0, 0.003), 'metal'),
      ...arms({ len: 'long', off: 0.007, loose: 0.4 }), pt(foreBand(-0.17, -0.212, 0.016), 'acc', 'el', true)];
  }, { accFin: 'fur' }),
];

// ============================== OUTER ==============================
const OUTER = [
  item('denimjk', 'outer', '牛仔外套', ['casual', 'street', 'y2k'], { c1: '#6f90c0', c2: '#e0b050', pat: 'denim' }, ({ env }) => {
    const s = shell(env, { top: (p) => lerp(1.3, 1.35, smooth(0.2, 1.1, A(p))), hem: 0.99, open: 0.2, off: 0.02, loose: 0.75, nv: 40 });
    const flaps = merge([0.42, -0.42].map((ph) => onBody(env, rbox(0.048, 0.02, 0.004, 0.004), 1.19, ph, 0.002)));
    return [pt(s.geo), pt(trim(s.hem, 0.006, 0.6)), ...shirtCollar(env, 1.3, { open: 0.22, point: 0.5, low: 1.24, back: 1.3 }), pt(flaps), pt(merge([btnRow(env, [1.25, 1.17, 1.09, 1.02], 0.24, 0.0045), btnRow(env, [1.19], 0.42, 0.004), btnRow(env, [1.19], -0.42, 0.004)]), 'metal'),
      ...arms({ len: 'long', off: 0.017, loose: 0.7, cuff: 0.006 })];
  }),
  item('cardi', 'outer', '針織開襟衫', ['french', 'sweet', 'casual', 'school'], { c1: '#f2e6d0', c2: '#fffaf0', fin: 'knit' }, ({ env }) => {
    const s = shell(env, { top: (p) => lerp(1.16, 1.345, smooth(0.08, 1.0, A(p))), hem: 0.9, open: 0.07, off: 0.016, loose: 0.7, drape: (y) => 0.5 * smooth(1.1, 1.0, y), nv: 44 });
    return [pt(s.geo), pt(trim(s.top, 0.004, 0.6)), pt(trim(s.hem, 0.0045, 0.6)), pt(btnRow(env, [1.12, 1.05, 0.98], 0.12, 0.005), 'pearl'), ...arms({ len: 'long', off: 0.014, loose: 0.7, cuff: 0.005 })];
  }),
  item('blazer', 'outer', '西裝外套', ['office', 'elegant', 'french'], { c1: '#2b2b33', c2: '#e8c46a' }, ({ env }) => {
    const s = shell(env, { top: (p) => lerp(1.29, 1.348, smooth(0.25, 1.1, A(p))), hem: 0.84, open: 0.25, off: 0.022, loose: 0.8, drape: (y) => 0.6 * smooth(1.08, 0.98, y), nv: 48 });
    const lap = shell(env, { top: (p) => lerp(1.3, 1.375, smooth(0.25, 1.2, A(p))), hem: (p) => { const a = A(p); return a < 0.75 ? lerp(1.1, 1.3, (a - 0.25) / 0.5) : lerp(1.3, 1.33, smooth(0.75, 1.2, a)); }, open: 0.25, off: 0, gap: 0.003, nv: 12 });
    const flaps = merge([0.9, -0.9].map((ph) => onBody(env, rbox(0.06, 0.018, 0.004, 0.003), 0.93, ph, 0.002)));
    return [pt(s.geo), pt(lap.geo), pt(flaps), pt(btnRow(env, [1.0, 0.94], 0.27, 0.0055), 'metal'), ...arms({ len: 'long', off: 0.02, loose: 0.7 })];
  }),
  item('trench', 'outer', '風衣', ['french', 'office', 'elegant'], { c1: '#c9ab7f', c2: '#3a2a22' }, ({ env }) => {
    const s = shell(env, { top: (p) => lerp(1.25, 1.35, smooth(0.2, 1.1, A(p))), hem: 0.42, open: 0.18, off: 0.024, loose: 0.85, drape: (y) => 0.85 * smooth(1.1, 0.98, y), flare: (y) => 0.1 * Math.max(0, 0.95 - y), radial: folds(6, 0.008, 1.5), nv: 56 });
    const belt = shell(env, { top: 1.05, hem: 1.015, open: 0.18, off: 0, gap: 0.003, nv: 4, stamp: false });
    const tie = strap(env, [env.at(1.03, 0.25, 0.006), env.at(0.95, 0.3, 0.012), env.at(0.86, 0.26, 0.012)], 0.012, 0.0025, 0.01, 16);
    return [pt(s.geo), pt(belt.geo), pt(tie), ...shirtCollar(env, 1.25, { open: 0.2, point: 0.55, low: 1.2, back: 1.29 }), pt(merge([btnRow(env, [1.2, 1.12], 0.3, 0.006), btnRow(env, [1.2, 1.12], -0.3, 0.006)]), 'acc'),
      ...arms({ len: 'long', off: 0.02, loose: 0.8 }), pt(foreBand(-0.16, -0.18, 0.026), 'main', 'el', true)];
  }),
  item('biker', 'outer', '皮衣外套', ['cool', 'street', 'y2k'], { c1: '#1d1a1c', c2: '#c0c4cc', fin: 'leather' }, ({ env }) => {
    const s = shell(env, { top: (p) => lerp(1.28, 1.35, smooth(0.2, 1.1, A(p))), hem: 0.985, open: 0.14, off: 0.018, loose: 0.5, nv: 40 });
    const zip = merge([1, -1].map((sg) => trim(drapePath(env, [env.at(1.28, sg * 0.15, 0.002), env.at(0.99, sg * 0.15, 0.002)], 0.003, 24), 0.0018, 1)));
    return [pt(s.geo), ...shirtCollar(env, 1.28, { open: 0.15, point: 0.55, low: 1.22, back: 1.3 }), pt(zip, 'silver'), pt(trim(s.hem, 0.005, 0.6)), ...arms({ len: 'long', off: 0.016, loose: 0.45, cuff: 0.004 })];
  }),
  item('tweed', 'outer', '小香風外套', ['french', 'elegant', 'luxe'], { c1: '#f5efe6', c2: '#2a2a2a', pat: 'hound' }, ({ env }) => {
    const s = shell(env, { top: (p) => lerp(1.3, 1.345, smooth(0.25, 1.0, A(p))), hem: 1.06, open: 0.25, off: 0.017, loose: 0.6, nv: 36 });
    return [pt(s.geo), pt(trim(s.top, 0.0035, 0.6), 'acc'), pt(trim(s.hem, 0.0035, 0.6), 'acc'), pt(trim(s.side0, 0.0035, 0.6), 'acc'), pt(trim(s.side1, 0.0035, 0.6), 'acc'), pt(btnRow(env, [1.25, 1.17, 1.09], 0.28, 0.0055), 'pearl'), ...arms({ len: 'three', off: 0.015, loose: 0.5 })];
  }),
  item('furcoat', 'outer', '毛絨大衣', ['luxe', 'winter', 'elegant'], { c1: '#f2e8dc', c2: '#c9a27a', fin: 'fur' }, ({ env }) => {
    const s = shell(env, { top: (p) => lerp(1.24, 1.36, smooth(0.2, 1.1, A(p))), hem: 0.55, open: 0.2, off: 0.034, loose: 1, drape: (y) => 0.9 * smooth(1.15, 1.0, y), flare: (y) => 0.05 * Math.max(0, 1.0 - y), nv: 52 });
    const col = shell(env, { top: (p) => lerp(1.25, 1.39, smooth(0.2, 1.2, A(p))), hem: (p) => lerp(1.05, 1.31, smooth(0.2, 0.9, A(p))), open: 0.2, off: 0, gap: 0.006, nv: 14 });
    return [pt(s.geo), pt(col.geo), ...arms({ len: 'long', off: 0.022, loose: 1 })];
  }),
  item('puffer', 'outer', '羽絨外套', ['winter', 'street', 'sporty'], { c1: '#f4f0ea', c2: '#2b2b30', fin: 'satin' }, ({ env }) => {
    const q = (p, y) => 0.016 * Math.pow(A(Math.sin(((1.45 - y) * Math.PI) / 0.075)), 0.55);
    const s = shell(env, { top: 1.415, hem: 0.88, off: 0.03, loose: 1, drape: (y) => 0.7 * smooth(1.12, 1.0, y), radial: q, nv: 60 });
    const zip = trim(drapePath(env, [env.at(1.41, 0, 0.0), env.at(0.885, 0, 0.0)], 0.002, 30), 0.0022, 1);
    return [pt(s.geo), pt(zip, 'silver'), ...arms({ len: 'long', off: 0.026, loose: 0.9, cuff: 0.01 })];
  }),
];

// ============================== LEGWEAR ==============================
const sockFoot = () => lastShape({ H: BUILD.H, P: BUILD.P, toe: 'round', off: 0.0018, top: 1, len: 1, back: 0.0018, nu: 28, nv: 30 });
const LEGWEAR = [
  item('ankle', 'legwear', '短襪', ['casual', 'sporty', 'school'], { c1: '#ffffff', c2: '#e0456a' }, () => [pt(sockFoot(), 'main', 'an', true), ...legs({ from: 0.69, to: 0.79, off: 0.0025, flare: (d) => 0.0025 * smooth(0.71, 0.69, d) })]),
  item('frill', 'legwear', '蕾絲短襪', ['cute', 'sweet', 'school'], { c1: '#ffffff', c2: '#ffffff' }, () => {
    const fr = revolve(LIMB.shin, { t0: LIMB.shin.tAtY(-0.296), t1: LIMB.shin.tAtY(-0.326), off: 0.004, nu: 40, nv: 6, flare: (v) => 0.013 * v, radial: (th, v) => 0.22 * v * (0.5 + 0.5 * Math.sin(th * 14)) });
    return [pt(sockFoot(), 'main', 'an', true), ...legs({ from: 0.69, to: 0.79, off: 0.0025 }), pt(fr, 'acc', 'kn', true)];
  }, { accFin: 'sheer' }),
  item('crew', 'legwear', '中筒襪', ['school', 'street', 'casual'], { c1: '#ffffff', c2: '#2a3a66' }, () => [pt(sockFoot(), 'main', 'an', true), ...legs({ from: 0.54, to: 0.79, off: 0.0028, flare: (d) => 0.002 * smooth(0.57, 0.54, d) })], { }),
  item('knee', 'legwear', '過膝襪', ['school', 'cute', 'y2k'], { c1: '#1d1d22', c2: '#ffffff' }, () => [pt(sockFoot(), 'main', 'an', true), ...legs({ from: 0.2, to: 0.79, off: 0.0026, flare: (d) => 0.002 * smooth(0.24, 0.2, d) })]),
  item('tights', 'legwear', '褲襪', ['office', 'elegant', 'winter', 'french'], { c1: '#2a2226', c2: '#2a2226', fin: 'sheer' }, ({ env }) => {
    const L = legs({ from: -0.06, to: 0.79, off: 0.0018 }, 'main', true, env);
    const s = shell(env, { top: 1.0, hem: (p) => 0.777 - 0.025 * Math.pow(A(Math.sin(p)), 1.5), off: 0.0018, gap: 0.0008, nv: 16 });
    return [pt(s.geo), pt(sockFoot(), 'main', 'an', true), ...L];
  }),
  // keeps the old id 'fishnet' so shared looks still open
  item('fishnet', 'legwear', '蝴蝶結長襪', ['cute', 'y2k', 'party'], { c1: '#ffffff', c2: '#ff5f95' }, () => [
    pt(sockFoot(), 'main', 'an', true), ...legs({ from: 0.43, to: 0.79, off: 0.0028 }),
    pt(bowGeo(1.5).translate(0, -0.066, 0.056), 'acc', 'kn', true),
  ]),
  item('loose', 'legwear', '泡泡襪', ['y2k', 'school'], { c1: '#ffffff', c2: '#ffffff', fin: 'knit' }, () => [pt(sockFoot(), 'main', 'an', true), ...legs({ from: 0.45, to: 0.79, off: 0.004, flare: (d) => 0.006 + 0.012 * smooth(0.48, 0.62, d) * Math.pow(A(Math.sin((d - 0.45) * 46)), 0.7) + 0.004 * smooth(0.5, 0.75, d) })]),
  item('warmer', 'legwear', '暖腿套', ['ballet', 'winter', 'y2k'], { c1: '#f2c4cf', c2: '#ffffff', fin: 'knit' }, () => legs({ from: 0.44, to: 0.74, off: 0.006, flare: (d) => 0.006 + 0.007 * Math.pow(A(Math.sin((d - 0.44) * 40)), 0.7) })),
];

// ============================== SHOES ==============================
const OFF = 0.004;
function footTop(s, { H = 0, P = 0, toe = 'round', len = 1.03, off = OFF, top = 1.05 } = {}) {
  const Fi = footInfo(toe, len);
  return { y: soleY(s, H, P) - off + Fi.h(s) * top + off * 2, z: Fi.z(s) + off * s ** 3, w: Fi.w(s) + off };
}
function shoeParts(o) {
  const { H = 0, P = 0, toe = 'round', mask = null, t = 0.007, heel = null, wedge = false, len = 1.03, shaft = null, soleMat = 'acc', heelMat = null, shaftFlare = 0.004 } = o;
  const parts = [pt(lastShape({ H, P, toe, off: OFF, len, top: 1.05 }), 'main', 'an', true, { mask })];
  parts.push(pt(soleGeo({ H, P, toe, len, off: OFF, t, wedge }), soleMat, 'an', true));
  if (heel && !wedge) parts.push(pt(heelGeo({ H, P, toe, len, off: OFF, t, kind: heel }), heelMat || soleMat, 'an', true));
  if (shaft != null) {
    const sOff = Math.max(0.008, BUILD.legR + 0.004);
    parts.push(...legs({ from: shaft, to: 0.79, off: sOff, flare: (d) => shaftFlare * smooth(0.78, shaft, d) }, 'main', false));
    // closes the gap between the shaft and the foot of the boot
    parts.push(pt(new THREE.CylinderGeometry(0.0308, 0.0298, 0.044, 24, 1, true).translate(0, -0.023, 0), 'main', 'an', true));
  }
  return parts;
}
function laces(o = {}, ss = [0.36, 0.43, 0.5, 0.57]) {
  return merge(ss.map((s) => { const f = footTop(s, o); return ball(f.w * 0.62, 0.0016, 0.0032, 0, f.y + 0.001, f.z, 10); }));
}
const shoe = (id, name, tags, def, o, extraParts = null) => item(id, 'shoes', name, tags, def, () => [...shoeParts(o), ...(extraParts ? extraParts(o) : [])], { shoe: { H: o.H || 0, P: o.P || 0, t: o.t ?? 0.007, lift: (o.H || 0) + OFF + (o.t ?? 0.007) } });
const SHOES = [
  shoe('sneaker', '小白鞋', ['casual', 'sporty', 'street', 'school'], { c1: '#ffffff', c2: '#f4f1ec' }, { mask: 'sneaker', t: 0.016 }, (o) => [pt(laces(o), 'acc', 'an', true)]),
  shoe('mary', '瑪莉珍鞋', ['cute', 'school', 'sweet', 'retro'], { c1: '#1d1a1c', c2: '#1d1a1c', fin: 'leather' }, { H: 0.03, mask: 'mary', heel: 'block' }, (o) => {
    const f = footTop(0.425, o); return [pt(ball(0.0035, 0.0035, 0.0035, f.w * 0.9, f.y - 0.012, f.z, 8), 'metal', 'an', true)];
  }),
  shoe('pump', '尖頭高跟鞋', ['office', 'elegant', 'party', 'luxe'], { c1: '#f2c2b5', c2: '#2a2226', fin: 'leather' }, { H: 0.085, toe: 'point', mask: 'pump', heel: 'stiletto', t: 0.005 }),
  shoe('sandal', '綁帶涼跟鞋', ['party', 'beach', 'luxe'], { c1: '#e8c77a', c2: '#e8c77a', fin: 'satin' }, { H: 0.075, toe: 'square', mask: 'sandal', heel: 'stiletto', t: 0.005 }, () => [pt(torus(0.0275, 0.0024, 0, 0.004, -0.003, Math.PI / 2, 0, 0, 28).scale(1, 1, 1.12), 'main', 'an', true)]),
  shoe('loafer', '樂福鞋', ['school', 'office', 'french', 'retro'], { c1: '#4a2e22', c2: '#2a1d18', fin: 'leather' }, { H: 0.022, mask: 'loafer', heel: 'block', t: 0.008 }, (o) => {
    const pts = [], s = 0.49, Fi = footInfo('round', 1.03);
    for (let i = 0; i <= 16; i++) { const th = lerp(-1.3, 1.3, i / 16), w = Fi.w(s) + OFF + 0.0015, h = Fi.h(s) * 1.05 + OFF * 2 + 0.003, yb = soleY(s, o.H, 0) - OFF; const sn = Math.sin(th), cs = Math.cos(th); pts.push(V3(w * Math.sign(sn) * A(sn) ** 0.8, yb + h / 2 + (h / 2) * cs ** 0.9, Fi.z(s))); }
    return [pt(tube(pts, { nr: 6, w: () => [0.0045, 0.0012], ref: (p, j, out) => out.set(p.x, p.y + 0.04, 0).normalize() }), 'acc', 'an', true)];
  }),
  shoe('ankleboot', '短靴', ['cool', 'french', 'winter', 'street'], { c1: '#1d1a1c', c2: '#1d1a1c', fin: 'leather' }, { H: 0.055, heel: 'block', t: 0.008, shaft: 0.64 }),
  shoe('kneeboot', '長靴', ['elegant', 'winter', 'luxe', 'cool'], { c1: '#5a3a26', c2: '#2a1d18', fin: 'leather' }, { H: 0.06, heel: 'block', t: 0.008, shaft: 0.41, shaftFlare: 0.007 }),
  shoe('flat', '芭蕾平底鞋', ['ballet', 'french', 'sweet'], { c1: '#f4c4d4', c2: '#e8a0b4', fin: 'satin' }, { mask: 'flat', t: 0.005 }, (o) => {
    const f = footTop(0.66, o); return [pt(xform(bowGeo(0.5), { p: [0, f.y + 0.003, f.z + 0.004], r: [-0.9, 0, 0] }), 'main', 'an', true)];
  }),
  shoe('platform', '厚底鞋', ['y2k', 'street', 'cool'], { c1: '#1d1a1c', c2: '#1d1a1c', fin: 'leather' }, { H: 0.075, P: 0.04, mask: 'mary', heel: 'block', t: 0.01, soleMat: 'black' }),
  shoe('combat', '馬丁靴', ['cool', 'street', 'y2k', 'winter'], { c1: '#1d1a1c', c2: '#e8c46a', fin: 'leather' }, { H: 0.025, P: 0.008, t: 0.013, heel: 'block', shaft: 0.6, soleMat: 'black' }, (o) => [pt(laces(o, [0.3, 0.37, 0.44, 0.51]), 'black', 'an', true)]),
  shoe('slide', '涼拖鞋', ['beach', 'casual'], { c1: '#f4ead8', c2: '#c98a6b' }, { mask: 'slide', t: 0.012 }),
];

// ============================== HEAD: hats & hair accessories (skull space) ==============================
const RX = HEAD.rx, RY = HEAD.ry, RZ = HEAD.rz;
// a point over the head, far enough out to sit on top of the hair, not inside it
const hs = (phi, th, vol = 0.14) => { vol += 0.15; const zf = Math.cos(phi) > 0 ? 0.93 : 1.04; return V3(RX * (1 + vol) * Math.sin(th) * Math.sin(phi), RY * (1 + vol) * Math.cos(th), RZ * zf * (1 + vol) * Math.sin(th) * Math.cos(phi)); };
const rev = (pts, o = {}) => revolve(new Profile(pts), { nu: 44, nv: 26, ...o });
const hatX = (g, { rx = 0, rz = 0, y = 0, x = 0, z = 0 } = {}) => xform(g, { p: [x, y, z], r: [rx, 0, rz] });
function band(pts, w, d, ref) { return tube(pts, { nr: 8, w: () => [w, d], ref: ref || ((p, j, out) => out.set(p.x, p.y, p.z).normalize()) }); }
function overArc(w = 0.009, d = 0.005, tilt = -0.42, a0 = -1.3, a1 = 1.3, r = [0.131, 0.158]) {
  const pts = [];
  for (let i = 0; i <= 32; i++) { const a = lerp(a0, a1, i / 32); pts.push(V3(Math.sin(a) * r[0], Math.cos(a) * r[1], 0).applyAxisAngle(V3(1, 0, 0), tilt).add(V3(0, 0, 0.012))); }
  return band(pts, w, d, (p, j, out) => out.set(0, 0, 0).subVectors(p, V3(0, 0, 0.012)).normalize());
}
const orient = (g, pos, dir, spin = 0) => { const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), dir.clone().normalize()); if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), spin)); g.applyQuaternion(q); return g.translate(pos.x, pos.y, pos.z); };
const orientUp = (g, pos, dir) => { g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize())); return g.translate(pos.x, pos.y, pos.z); };
const HCen = V3(0, 0, -0.003);
const HATS = [
  item('beret', 'hat', '貝雷帽', ['french', 'retro', 'winter'], { c1: '#b8243a', c2: '#1d1a1c' }, () => {
    const g = merge([ball(0.13, 0.045, 0.126, 0, 0, 0, 32), torus(0.104, 0.007, 0, -0.018, 0, Math.PI / 2, 0, 0, 40), ball(0.005, 0.012, 0.005, 0, 0.048, 0, 8)]);
    return [pt(hatX(g, { y: 0.112, x: 0.012, rx: -0.25, rz: -0.22 }), 'main', 'skull')];
  }),
  item('bucket', 'hat', '漁夫帽', ['street', 'casual', 'y2k'], { c1: '#f4ead8', c2: '#1d1a1c' }, () => [pt(hatX(rev([[0.168, 0], [0.167, 0.05], [0.158, 0.096], [0.13, 0.116], [0.06, 0.124], [0.045, 0.126], [0.026, 0.165], [0.02, 0.176]], { zr: 1.08 }), { rx: -0.12 }), 'main', 'skull')]),
  item('straw', 'hat', '草編大帽', ['beach', 'french', 'forest'], { c1: '#e8cf9a', c2: '#1d1a1c', pat: 'straw' }, () => {
    const t = { rx: -0.2, rz: 0.06 };
    return [pt(hatX(rev([[0.17, 0], [0.169, 0.06], [0.16, 0.1], [0.12, 0.12], [0.06, 0.126], [0.05, 0.128], [0.045, 0.2], [0.038, 0.262], [0.034, 0.27]], { zr: 1.06, nu: 56 }), t), 'main', 'skull'),
      pt(hatX(rev([[0.088, 0.125], [0.086, 0.1265], [0.06, 0.1285], [0.058, 0.128]], { zr: 1.06, off: 0.002, nv: 6 }), t), 'acc', 'skull')];
  }),
  item('cap', 'hat', '棒球帽', ['sporty', 'street', 'casual'], { c1: '#ffffff', c2: '#2a3a66' }, () => {
    const crown = rev([[0.152, 0], [0.15, 0.05], [0.135, 0.095], [0.1, 0.118], [0.05, 0.126], [0.03, 0.127]], { zr: 1.08 });
    const bill = surf((th, v, u) => { const U = (u - 0.5) * 2, x = U * 0.09 * (1 - 0.25 * v), z0 = 1.08 * Math.sqrt(Math.max(0, 0.1265 ** 2 - x * x)); return [x, 0.034 - 0.01 * v - 0.012 * U * U, z0 - 0.002 + v * 0.085]; }, 20, 8);
    return [pt(hatX(merge([crown, ball(0.008, 0.005, 0.008, 0, 0.153, 0, 8)]), { rx: -0.08 }), 'main', 'skull'), pt(hatX(bill, { rx: -0.08 }), 'acc', 'skull')];
  }),
  item('beanie', 'hat', '毛線帽', ['winter', 'street', 'casual'], { c1: '#e0456a', c2: '#ffffff', fin: 'knit' }, () => [pt(hatX(rev([[0.15, 0], [0.148, 0.05], [0.132, 0.096], [0.1, 0.12], [0.05, 0.127], [0.014, 0.128], [0.01, 0.136], [-0.03, 0.137], [-0.034, 0.124]], { zr: 1.08 }), { rx: -0.3, y: 0.012 }), 'main', 'skull')]),
  item('santa', 'hat', '聖誕帽', ['xmas', 'cute'], { c1: '#c8202e', c2: '#ffffff', fin: 'velvet' }, () => {
    const cone = rev([[0.3, 0], [0.27, 0.012], [0.2, 0.05], [0.12, 0.095], [0.06, 0.124], [0.045, 0.127]], { zr: 1.06 });
    const p = cone.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0.12) { const t = (y - 0.12) / 0.18; p.setXYZ(i, p.getX(i) + 0.16 * t * t, y - 0.07 * t * t, p.getZ(i) - 0.04 * t); } }
    cone.computeVertexNormals();
    const fur = rev([[0.075, 0.122], [0.07, 0.138], [0.05, 0.146], [0.03, 0.142], [0.024, 0.126]], { zr: 1.06 });
    const t = { rx: -0.2 };
    return [pt(hatX(cone, t), 'main', 'skull'), pt(hatX(merge([fur, ball(0.026, 0.026, 0.026, 0.16, 0.23, -0.04, 16)]), t), 'acc', 'skull')];
  }, { accFin: 'fur' }),
  item('fedora', 'hat', '紳士帽', ['retro', 'cool', 'french'], { c1: '#3a2a22', c2: '#1d1a1c' }, () => {
    const t = { rx: -0.1 };
    return [pt(hatX(rev([[0.168, 0], [0.165, 0.03], [0.17, 0.06], [0.164, 0.1], [0.12, 0.116], [0.06, 0.122], [0.05, 0.123], [0.046, 0.19], [0.05, 0.214], [0.054, 0.218]], { zr: 1.1 }), t), 'main', 'skull'),
      pt(hatX(rev([[0.085, 0.1195], [0.083, 0.121], [0.06, 0.1235], [0.058, 0.123]], { zr: 1.1, off: 0.002, nv: 6 }), t), 'acc', 'skull')];
  }),
];
function tieSpots() {
  if (BUILD.ties.length) return BUILD.ties.map((t) => ({ p: t, dir: t.clone().sub(HCen).normalize(), big: false }));
  return [{ p: hs(Math.PI, 1.22, 0.16), dir: V3(0, 0.2, -1), big: true }];
}
function flowerGeo(r = 0.011) {
  const petals = [], n = 5;
  for (let k = 0; k < n; k++) { const a = (k / n) * TAU; petals.push(xform(ball(r, r * 0.62, r * 0.32, 0, 0, 0, 10), { p: [Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, 0], r: [0, 0, a] })); }
  return { petals: merge(petals), center: ball(r * 0.4, r * 0.4, r * 0.3, 0, 0, r * 0.2, 8) };
}
const HAIRACC = [
  item('bow', 'hairacc', '蝴蝶結', ['sweet', 'cute', 'school'], { c1: '#e0456a', c2: '#ffffff', fin: 'satin' }, () => [pt(merge(tieSpots().map((s) => orient(bowGeo(s.big ? 1.9 : 1.1), s.p, s.dir))), 'main', 'skull')]),
  item('headband', 'hairacc', '髮箍', ['elegant', 'school', 'french'], { c1: '#1d1a1c', c2: '#e8c46a', fin: 'velvet' }, () => [pt(overArc(0.012, 0.008), 'main', 'skull')]),
  item('pearlclip', 'hairacc', '珍珠髮夾', ['elegant', 'sweet', 'french'], { c1: '#fbf3ea', c2: '#e8c46a' }, () => [pt(merge([0, 1, 2, 3].map((k) => { const p = hs(0.78 + k * 0.13, 0.6 + k * 0.1, 0.17); return ball(0.0068, 0.0068, 0.0068, p.x, p.y, p.z, 12); })), 'main', 'skull')], { solid: 'pearl' }),
  item('catears', 'hairacc', '貓耳髮箍', ['cute', 'y2k', 'cool'], { c1: '#1d1a1c', c2: '#f4a6c0' }, () => {
    const ears = [], inner = [];
    for (const sg of [1, -1]) {
      const p = hs(sg * 1.05, 0.62, 0.12), dir = V3(sg * 0.62, 1, 0.08);
      ears.push(orientUp(new THREE.ConeGeometry(0.024, 0.052, 20).scale(1, 1, 0.45), p.clone().add(V3(0, 0.014, 0)), dir));
      inner.push(orientUp(new THREE.ConeGeometry(0.015, 0.035, 20).scale(1, 1, 0.35), p.clone().add(V3(0, 0.01, 0.008)), dir));
    }
    return [pt(merge([overArc(0.0055, 0.0032), ...ears]), 'main', 'skull'), pt(merge(inner), 'acc', 'skull')];
  }),
  item('tiara', 'hairacc', '公主皇冠', ['party', 'luxe', 'cute'], { c1: '#e9c77b', c2: '#ff9ec4' }, () => {
    const arc = [], spikes = [], gems = [];
    for (let i = 0; i <= 24; i++) arc.push(hs(lerp(-1.05, 1.05, i / 24), 0.55, 0.16));
    for (let k = 0; k < 7; k++) {
      const phi = lerp(-0.9, 0.9, k / 6), p = hs(phi, 0.55, 0.16), h = 0.034 - A(k - 3) * 0.006, dir = p.clone().sub(HCen).normalize().add(V3(0, 0.9, 0));
      spikes.push(orientUp(new THREE.ConeGeometry(0.0075, h, 8).translate(0, h / 2, 0), p, dir));
      const tip = p.clone().add(dir.clone().normalize().multiplyScalar(h));
      gems.push(ball(k === 3 ? 0.007 : 0.0042, k === 3 ? 0.007 : 0.0042, k === 3 ? 0.007 : 0.0042, tip.x, tip.y, tip.z, 10));
    }
    return [pt(merge([band(arc, 0.004, 0.0022), ...spikes]), 'main', 'skull'), pt(merge(gems), 'gem', 'skull')];
  }, { solid: 'metal' }),
  item('flowers', 'hairacc', '花環', ['forest', 'beach', 'sweet'], { c1: '#f7b2c4', c2: '#f2c94c' }, () => {
    const P = [], C = [], L = [];
    for (let k = 0; k < 10; k++) {
      const phi = -Math.PI + ((k + 0.5) / 10) * TAU, p = hs(phi, 0.8, 0.17), dir = p.clone().sub(HCen).normalize();
      const f = flowerGeo(k % 3 === 0 ? 0.014 : 0.011);
      P.push(orient(f.petals, p, dir, k)); C.push(orient(f.center, p, dir));
      const q = hs(phi + 0.31, 0.82, 0.17); L.push(orient(ball(0.012, 0.005, 0.002, 0, 0, 0, 8), q, q.clone().sub(HCen), 0.6));
    }
    return [pt(merge(P), 'main', 'skull'), pt(merge(C), 'acc', 'skull'), pt(merge(L), 'leaf', 'skull')];
  }),
  item('scrunchie', 'hairacc', '大腸圈', ['casual', 'y2k', 'sporty'], { c1: '#f4c4d4', c2: '#ffffff', fin: 'satin' }, () => {
    const ruffled = (R, r) => { const g = new THREE.TorusGeometry(R, r, 10, 36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), k = 1 + 0.12 * Math.sin(a * 12); const rr = Math.hypot(x, y), cR = R, dx = x / rr, dy = y / rr; const off = (rr - cR) * k; p.setXY(i, dx * (cR + off), dy * (cR + off)); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
    if (!BUILD.ties.length) return [pt(xform(ruffled(0.027, 0.009), { p: [0, -0.19, 0], r: [Math.PI / 2, 0, 0] }), 'main', 'elR')];
    return [pt(merge(BUILD.ties.map((t) => orient(ruffled(0.017, 0.009), t, t.clone().sub(HCen)))), 'main', 'skull')];
  }),
  item('antlers', 'hairacc', '麋鹿角髮箍', ['xmas', 'cute'], { c1: '#8a5a3a', c2: '#c8202e' }, () => {
    const br = [];
    for (const sg of [1, -1]) {
      const b = hs(sg * 0.5, 0.42, 0.15), m = b.clone().add(V3(sg * 0.022, 0.05, -0.004)), t = b.clone().add(V3(sg * 0.05, 0.1, -0.012));
      br.push(tube(smoothPath([b, m, t], 14), { nr: 8, w: (s) => [0.0065 * (1 - s * 0.5), 0.0065 * (1 - s * 0.5)] }));
      br.push(tube(smoothPath([m, m.clone().add(V3(sg * 0.026, 0.018, 0.004)), m.clone().add(V3(sg * 0.036, 0.04, 0.006))], 10), { nr: 8, w: (s) => [0.005 * (1 - s * 0.5), 0.005 * (1 - s * 0.5)] }));
      br.push(tube(smoothPath([m.clone().add(V3(0, 0.025, -0.003)), m.clone().add(V3(-sg * 0.012, 0.05, -0.006))], 8), { nr: 8, w: (s) => [0.0042 * (1 - s * 0.5), 0.0042 * (1 - s * 0.5)] }));
    }
    return [pt(merge(br), 'main', 'skull'), pt(overArc(0.006, 0.0035), 'acc', 'skull')];
  }),
];

// ============================== EARRINGS (skull space, left side mirrored) ==============================
const LOBE = V3(0.099, -0.036, -0.008);
const pair = (g) => merge([g, mirrorX(g)]);
const EAR = [
  item('pearl', 'ear', '珍珠耳環', ['elegant', 'french', 'office'], { c1: '#fbf3ea', c2: '#e8c46a' }, () => [pt(pair(ball(0.0062, 0.0062, 0.0062, LOBE.x + 0.002, LOBE.y - 0.002, LOBE.z, 14)), 'main', 'skull')], { solid: 'pearl' }),
  item('hoops', 'ear', '大圈耳環', ['street', 'cool', 'y2k', 'beach'], { c1: '#e9c77b', c2: '#e9c77b' }, () => [pt(pair(torus(0.017, 0.0017, LOBE.x + 0.003, LOBE.y - 0.016, LOBE.z, 0, Math.PI / 2, 0, 36)), 'main', 'skull')], { solid: 'metal' }),
  item('drops', 'ear', '垂墜耳環', ['party', 'luxe', 'elegant'], { c1: '#e9c77b', c2: '#7ab0d8' }, () => {
    const c = chain([LOBE.clone().add(V3(0.003, -0.002, 0)), LOBE.clone().add(V3(0.004, -0.022, 0))], 0.0009);
    const gem = xform(shapeGeo('drop', 0.0085, 0.005), { p: [LOBE.x + 0.004, LOBE.y - 0.032, LOBE.z], r: [0, Math.PI / 2, 0] });
    return [pt(pair(merge([c, ball(0.003, 0.003, 0.003, LOBE.x + 0.003, LOBE.y - 0.002, LOBE.z, 8)])), 'main', 'skull'), pt(pair(gem), 'gem', 'skull')];
  }, { solid: 'metal' }),
  item('hearts', 'ear', '愛心耳環', ['cute', 'sweet', 'y2k'], { c1: '#ff7aa2', c2: '#e9c77b' }, () => {
    const h = xform(shapeGeo('heart', 0.0085, 0.004), { p: [LOBE.x + 0.004, LOBE.y - 0.018, LOBE.z], r: [0, Math.PI / 2, 0] });
    return [pt(pair(h), 'main', 'skull'), pt(pair(chain([LOBE.clone().add(V3(0.003, -0.001, 0)), LOBE.clone().add(V3(0.004, -0.011, 0))], 0.0009)), 'metal', 'skull')];
  }, { solid: 'gem' }),
  item('stars', 'ear', '星星耳環', ['y2k', 'cute', 'party'], { c1: '#e9c77b', c2: '#e9c77b' }, () => [pt(pair(merge([xform(shapeGeo('star', 0.0095, 0.003), { p: [LOBE.x + 0.004, LOBE.y - 0.016, LOBE.z], r: [0, Math.PI / 2, 0] }), chain([LOBE.clone().add(V3(0.003, -0.001, 0)), LOBE.clone().add(V3(0.004, -0.008, 0))], 0.0009)])), 'main', 'skull')], { solid: 'metal' }),
  item('bells', 'ear', '聖誕鈴鐺', ['xmas', 'cute'], { c1: '#e9c77b', c2: '#c8202e' }, () => [
    pt(pair(merge([ball(0.0065, 0.0065, 0.0065, LOBE.x + 0.004, LOBE.y - 0.014, LOBE.z, 12), chain([LOBE.clone().add(V3(0.003, -0.001, 0)), LOBE.clone().add(V3(0.004, -0.008, 0))], 0.0009)])), 'main', 'skull'),
    pt(pair(xform(bowGeo(0.32), { p: [LOBE.x + 0.006, LOBE.y - 0.006, LOBE.z], r: [0, Math.PI / 2, 0] })), 'gem', 'skull')], { solid: 'metal' }),
];

// ============================== NECK (body space) ==============================
const NECK = [
  item('pearls', 'neck', '珍珠項鍊', ['elegant', 'french', 'office', 'luxe'], { c1: '#fbf3ea', c2: '#e8c46a' }, ({ env }) => [pt(beads(neckLoop(env, 1.372, 1.255, 0.0075, 140), 0.0052), 'main')], { solid: 'pearl' }),
  item('choker', 'neck', '絲絨頸鍊', ['cool', 'y2k', 'party', 'retro'], { c1: '#1d1a1c', c2: '#e9c77b', fin: 'velvet' }, () => [
    pt(torus(0.0415, 0.0055, 0, 1.362, -0.001, Math.PI / 2, 0, 0, 48), 'main'), pt(xform(shapeGeo('heart', 0.0085, 0.0034), { p: [0, 1.344, 0.052] }), 'metal')]),
  item('heartneck', 'neck', '愛心項鍊', ['sweet', 'cute', 'casual'], { c1: '#e9c77b', c2: '#ff7aa2' }, ({ env }) => {
    const p = env.at(1.224, 0, 0.008);
    return [pt(chain(neckLoop(env, 1.37, 1.235, 0.005, 140), 0.001), 'main'), pt(xform(shapeGeo('heart', 0.011, 0.0045), { p: [p.x, p.y, p.z] }), 'gem')];
  }, { solid: 'metal' }),
  item('layered', 'neck', '疊戴金鍊', ['street', 'luxe', 'cool'], { c1: '#e9c77b', c2: '#e9c77b' }, ({ env }) => {
    const p = env.at(1.205, 0, 0.008), q = env.at(1.288, 0, 0.006);
    return [pt(merge([chain(neckLoop(env, 1.372, 1.3, 0.005, 120), 0.0009), chain(neckLoop(env, 1.372, 1.215, 0.006, 140), 0.0016),
      new THREE.CylinderGeometry(0.0085, 0.0085, 0.0022, 20).rotateX(Math.PI / 2).translate(p.x, p.y, p.z), xform(shapeGeo('star', 0.006, 0.002), { p: [q.x, q.y, q.z] })]), 'main')];
  }, { solid: 'metal' }),
  item('scarf', 'neck', '針織圍巾', ['winter', 'casual', 'french'], { c1: '#c8304a', c2: '#f4ead8', fin: 'knit' }, ({ env }) => {
    const loop = []; for (let i = 0; i <= 48; i++) { const phi = -Math.PI + (i / 48) * TAU; loop.push(env.at(1.372 + 0.006 * Math.cos(phi), phi, 0.022)); }
    const ends = merge([[0.3, 0], [0.42, 0.02]].map(([ph, dz]) => strap(env, [env.at(1.35, ph, 0.03), env.at(1.25, ph + 0.05, 0.03 + dz), env.at(1.08, ph + 0.08, 0.026 + dz)], 0.03, 0.007, 0.02, 24)));
    return [pt(tube(loop, { nr: 12, w: () => [0.026, 0.017], ref: (p, j, out) => out.set(p.x, 0, p.z).normalize() })), pt(ends)];
  }),
  item('bowtie', 'neck', '領結', ['school', 'cute', 'retro'], { c1: '#c8304a', c2: '#ffffff', fin: 'satin' }, ({ env }) => { const p = env.at(1.33, 0, 0.012); return [pt(xform(bowGeo(1.0), { p: [p.x, p.y, p.z] }))]; }),
];

// ============================== GLASSES (skull space) ==============================
const EYE = V3(0.042, -0.011, 0.104);
function frameParts(outline, r, tinted) {
  const L = outline.map((p) => V3(p[0] + EYE.x, p[1] + EYE.y, EYE.z));
  L.push(L[0].clone());
  const frame = tube(L, { nr: 8, w: () => [r, r], ref: (q, j, out) => out.set(0, 0, 1) }), shp = new THREE.Shape(outline.map((p) => new THREE.Vector2(p[0], p[1])));
  const lens = new THREE.ShapeGeometry(shp, 12).translate(EYE.x, EYE.y, EYE.z - 0.0005);
  const xmax = Math.max(...outline.map((p) => p[0])), xmin = Math.min(...outline.map((p) => p[0]));
  const temple = tube(smoothPath([V3(EYE.x + xmax, EYE.y + 0.004, EYE.z - 0.002), V3(0.094, -0.006, 0.06), V3(0.1, -0.008, 0.0), V3(0.098, -0.022, -0.025)], 16), { nr: 6, w: () => [r * 0.85, r * 0.85] });
  const bridge = tube(smoothPath([V3(EYE.x + xmin, EYE.y + 0.005, EYE.z + 0.001), V3(0, EYE.y + 0.009, EYE.z + 0.005), V3(-(EYE.x + xmin), EYE.y + 0.005, EYE.z + 0.001)], 10), { nr: 6, w: () => [r * 0.8, r * 0.8] });
  return [pt(merge([pair(merge([frame, temple])), bridge]), 'main', 'skull'), pt(pair(lens), tinted ? 'tint' : 'lens', 'skull')];
}
const ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU));
const GLASSES = [
  item('round', 'glasses', '圓框眼鏡', ['school', 'retro', 'french'], { c1: '#c9a24a', c2: '#ffffff' }, () => frameParts(ring(40, (t) => [Math.cos(t) * 0.02, Math.sin(t) * 0.02]), 0.0014, false), { solid: 'metal' }),
  item('cateye', 'glasses', '貓眼墨鏡', ['cool', 'party', 'retro', 'beach'], { c1: '#1d1a1c', c2: '#3a2a2e' }, () => frameParts(ring(48, (t) => { const c = Math.cos(t), s = Math.sin(t), lift = c > 0 && s > 0 ? Math.pow(c * s, 1.4) * 0.016 : 0; return [c * 0.024 + lift * 0.3, s * 0.0155 + lift]; }), 0.0026, true), { solid: 'plastic' }),
  item('heartsg', 'glasses', '愛心墨鏡', ['y2k', 'cute', 'beach'], { c1: '#ff7aa2', c2: '#ff9ec4' }, () => {
    const s = new THREE.Shape(), r = 0.021;
    s.moveTo(0, -r * 0.9); s.bezierCurveTo(-r * 1.3, r * 0.1, -r * 0.6, r * 1.0, 0, r * 0.35); s.bezierCurveTo(r * 0.6, r * 1.0, r * 1.3, r * 0.1, 0, -r * 0.9);
    return frameParts(s.getSpacedPoints(48).slice(0, -1).map((v) => [v.x, v.y + 0.002]), 0.0024, true);
  }, { solid: 'plastic' }),
  item('square', 'glasses', '粗框眼鏡', ['street', 'office', 'cool'], { c1: '#2a1d18', c2: '#ffffff' }, () => frameParts(ring(48, (t) => { const c = Math.cos(t), s = Math.sin(t), k = 6; return [Math.sign(c) * A(c) ** (2 / k) * 0.024, Math.sign(s) * A(s) ** (2 / k) * 0.016]; }), 0.0032, false), { solid: 'plastic' }),
];

// ============================== BAGS ==============================
const crossStrap = (env, w = 0.005, d = 0.0015) => strap(env, [[0.105, 1.335, -0.01], [0.07, 1.27, 0.1], [-0.02, 1.13, 0.13], [-0.11, 1.0, 0.11], [-0.14, 0.95, 0.07], [-0.16, 1.0, -0.02], [-0.1, 1.15, -0.11], [0.06, 1.28, -0.1], [0.105, 1.335, -0.01]], w, d, 0.007, 96);
function hipBag(env, g, y = 0.925, phi = -0.82, off = 0.028) { const p = env.at(y, phi, off); return xform(g, { p: [p.x, p.y, p.z], r: [0, phi, 0] }); }
function chainLinks(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i += 1) { const a = pts[i], b = pts[i + 1], m = a.clone().add(b).multiplyScalar(0.5), dir = b.clone().sub(a); const g = new THREE.TorusGeometry(0.0042, 0.0012, 6, 10).scale(1.3, 1, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), dir.normalize())); if (i % 2) g.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(dir, Math.PI / 2)); out.push(g.translate(m.x, m.y, m.z)); }
  return merge(out);
}
const BAGS = [
  item('crossbody', 'bag', '斜背小包', ['casual', 'street', 'sweet'], { c1: '#c9a27a', c2: '#3a2a22', fin: 'leather' }, ({ env }) => {
    return [pt(crossStrap(env), 'acc'), pt(hipBag(env, merge([rbox(0.12, 0.085, 0.034, 0.014), xform(rbox(0.12, 0.04, 0.006, 0.01), { p: [0, 0.024, 0.018] })])), 'main', 'body', false, { rigid: true }), pt(hipBag(env, ball(0.004, 0.004, 0.003, 0, 0.006, 0.022, 8)), 'metal')];
  }),
  item('handbag', 'bag', '手提包', ['elegant', 'office', 'luxe'], { c1: '#e8d2c0', c2: '#8a5a3a', fin: 'leather' }, () => {
    const body = rbox(0.15, 0.105, 0.06, 0.014).translate(0, -0.1, 0), handle = new THREE.TorusGeometry(0.038, 0.0042, 8, 24, Math.PI).translate(0, -0.05, 0);
    return [pt(body, 'main', 'wrR', false, { upright: true, pivot: [0, -0.07, 0.012] }), pt(handle, 'acc', 'wrR', false, { upright: true, pivot: [0, -0.07, 0.012] }), pt(ball(0.005, 0.005, 0.003, 0, -0.07, 0.031, 8), 'metal', 'wrR', false, { upright: true, pivot: [0, -0.07, 0.012] })];
  }),
  item('backpack', 'bag', '後背包', ['school', 'sporty', 'casual'], { c1: '#f4c4d4', c2: '#ffffff' }, ({ env }) => {
    const zb = -(env.outer(1.1, Math.PI) + 0.046);
    const body = xform(rbox(0.2, 0.25, 0.09, 0.03), { p: [0, 1.1, zb], r: [0, Math.PI, 0] }), pocket = xform(rbox(0.14, 0.09, 0.03, 0.014), { p: [0, 1.04, zb - 0.055], r: [0, Math.PI, 0] });
    const st = strap(env, [[0.065, 1.21, zb + 0.03], [0.09, 1.3, -0.03], [0.1, 1.28, 0.06], [0.115, 1.17, 0.085], [0.13, 1.05, 0.03], [0.1, 1.0, zb + 0.04]], 0.011, 0.003, 0.006, 40);
    return [pt(body, 'main', 'body', false, { rigid: true }), pt(pocket, 'acc', 'body', false, { rigid: true }), pt(merge([st, mirrorX(st)]), 'acc')];
  }),
  item('chainbag', 'bag', '菱格鏈條包', ['luxe', 'party', 'elegant'], { c1: '#1d1a1c', c2: '#3a3438', pat: 'argyle', fin: 'leather' }, ({ env }) => {
    const pts = drapePath(env, [[0.105, 1.335, -0.01], [0.07, 1.27, 0.1], [-0.02, 1.13, 0.13], [-0.11, 1.0, 0.11], [-0.14, 0.95, 0.07], [-0.16, 1.0, -0.02], [-0.1, 1.15, -0.11], [0.06, 1.28, -0.1], [0.105, 1.335, -0.01]], 0.007, 120);
    return [pt(chainLinks(pts), 'metal'), pt(hipBag(env, rbox(0.13, 0.085, 0.036, 0.01)), 'main', 'body', false, { rigid: true }), pt(hipBag(env, xform(rbox(0.024, 0.016, 0.004, 0.004), { p: [0, 0.012, 0.02] })), 'metal')];
  }),
  item('heartbag', 'bag', '愛心包', ['cute', 'y2k', 'sweet'], { c1: '#e0456a', c2: '#e9c77b', fin: 'leather' }, ({ env }) => [pt(crossStrap(env, 0.004, 0.0015), 'acc'), pt(hipBag(env, shapeGeo('heart', 0.055, 0.03)), 'main', 'body', false, { rigid: true })]),
  item('basket', 'bag', '草編籃子包', ['beach', 'forest', 'french'], { c1: '#e8cf9a', c2: '#c8304a', pat: 'straw' }, () => {
    const o = { upright: true, pivot: [0, -0.07, 0.012] };
    const body = rev([[-0.06, 0.0001], [-0.06, 0.058], [-0.13, 0.06], [-0.18, 0.052], [-0.182, 0.0001]], { zr: 0.7, nu: 32, nv: 12 });
    return [pt(body, 'main', 'wrR', false, o), pt(new THREE.TorusGeometry(0.052, 0.004, 8, 24, Math.PI).translate(0, -0.06, 0), 'main', 'wrR', false, o), pt(xform(bowGeo(0.9), { p: [0.03, -0.075, 0.042] }), 'acc', 'wrR', false, o)];
  }, { accFin: 'satin' }),
];

export const ITEMS = [...TOPS, ...BOTTOMS, ...DRESSES, ...OUTER, ...LEGWEAR, ...SHOES, ...HATS, ...HAIRACC, ...EAR, ...NECK, ...GLASSES, ...BAGS];
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const bySlot = (slot) => ITEMS.filter((i) => i.slot === slot);
