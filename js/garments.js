// Garment geometry. Shells wrap the torso (and both legs below the hips) and stack
// in layers; sleeves and leg tubes follow the limbs; shoes are built on a foot last.
// Every function returns geometry in the space of the bone it is attached to.
import * as THREE from 'three';
import { BODY, torsoBump, frontK, looseAB, LIMB, footInfo, soleY } from './body.js';
import { surf, revolve, tube, merge, ball, xform, torus, smoothPath, Profile, buildGrid, mirrorX } from './geo.js';
import { TILE, cnv, heartPath, starPath } from './tex.js';
import { clamp, lerp, smooth, smax } from './util.js';

export const TAU = Math.PI * 2;
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const F = (v) => (typeof v === 'function' ? v : () => v);
const wrap = (p) => ((p % TAU) + TAU) % TAU;

// ---------- body cross-section in polar form (phi = 0 is the front, +x is her left) ----------
const DY = 0.0025, NYL = 601;
const AB = new Map();
function abLut(loose) {
  const key = Math.round(clamp(loose, 0, 1) * 20);
  let t = AB.get(key);
  if (!t) {
    t = { a: new Float32Array(NYL), b: new Float32Array(NYL) };
    for (let i = 0; i < NYL; i++) { const [a, b] = looseAB(i * DY, key / 20); t.a[i] = a; t.b[i] = b; }
    AB.set(key, t);
  }
  return t;
}
function ab(y, loose) {
  const t = abLut(loose), f = clamp(y / DY, 0, NYL - 1.001), i = Math.floor(f), k = f - i;
  return [lerp(t.a[i], t.a[i + 1], k), lerp(t.b[i], t.b[i + 1], k)];
}
export function bodyRho(y, phi, loose = 0) {
  const [a, b0] = ab(y, loose), c = Math.cos(phi), s = Math.sin(phi);
  const b = c > 0 ? b0 * lerp(1, frontK(y), smooth(0.78, 0.84, y)) : b0;
  const r = 1 / Math.sqrt((s / a) ** 2 + (c / b) ** 2);
  if (y < 0.79) return r;
  const tb = torsoBump(y, phi, loose) * smooth(0.79, 0.83, y);
  return r + (c >= 0 ? tb : -tb);
}

// Arc length down the body outline, so rows are spaced evenly over the shoulders too.
const SL = (() => {
  const s = new Float32Array(NYL), rr = (y) => { const [a, b] = ab(y, 0); return (a + b) / 2; };
  let acc = 0;
  for (let i = NYL - 2; i >= 0; i--) { acc += Math.hypot(DY, rr(i * DY) - rr((i + 1) * DY)); s[i] = acc; }
  return s;
})();
function sOfY(y) { const f = clamp(y / DY, 0, NYL - 1.001), i = Math.floor(f), k = f - i; return lerp(SL[i], SL[i + 1], k); }
function yOfS(v) {
  if (v >= SL[0]) return 0;
  if (v <= 0) return (NYL - 1) * DY;
  let lo = 0, hi = NYL - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (SL[m] > v) lo = m; else hi = m; }
  return (lo + (SL[lo] - v) / (SL[lo] - SL[hi])) * DY;
}

// ---------- layering envelope: the outermost radius worn so far, on a (y, phi) grid ----------
export class Env {
  constructor() { this.D = 0.005; this.NY = 300; this.NP = 72; this.g = new Float32Array(this.NY * this.NP); }
  rho(y, phi) {
    const iy = Math.floor(y / this.D), ip = Math.floor((wrap(phi) / TAU) * this.NP);
    let m = 0;
    for (let a = 0; a < 2; a++) {
      const yy = iy + a; if (yy < 0 || yy >= this.NY) continue;
      for (let b = 0; b < 2; b++) { const v = this.g[yy * this.NP + ((ip + b) % this.NP)]; if (v > m) m = v; }
    }
    return m;
  }
  put(y, phi, r) {
    const iy = Math.round(y / this.D); if (iy < 0 || iy >= this.NY) return;
    const k = iy * this.NP + (Math.round((wrap(phi) / TAU) * this.NP) % this.NP);
    if (r > this.g[k]) this.g[k] = r;
  }
  outer(y, phi) { return Math.max(this.rho(y, phi), bodyRho(y, phi)); }
  at(y, phi, off = 0) { const r = this.outer(y, phi) + off; return V3(r * Math.sin(phi), y, r * Math.cos(phi)); }
  clear(p, off = 0.005) {
    const phi = Math.atan2(p.x, p.z), r = Math.hypot(p.x, p.z), need = this.outer(p.y, phi) + off;
    if (r < need) { const k = need / Math.max(r, 1e-6); p.x *= k; p.z *= k; }
    return p;
  }
}

// ---------- torso shells ----------
// top/hem: y (or fn of phi). drape: 0 hugs the body, 1 hangs straight down from the widest point.
// flare(y, phi, v) and radial(phi, y, v) add radius; open leaves a gap at the front.
export function shell(env, o = {}) {
  const top = F(o.top ?? 1.3), hem = F(o.hem ?? 1.0), drape = F(o.drape ?? 0);
  const { off = 0.008, gap = 0.004, loose = 0, flare = null, radial = null, pull = null, nu = 72, nv = 44, open = 0, arc = null, arcFn = null, uvC = 0.8, stamp = true } = o;
  const th0 = arc ? arc[0] : open > 0 ? open : -Math.PI, thl = arc ? arc[1] - arc[0] : open > 0 ? TAU - 2 * open : TAU;
  const closed = !arc && !arcFn && !(open > 0);
  const cols = nu + 1, rows = nv + 1, n = cols * rows;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), Ys = new Float32Array(n), Rs = new Float32Array(n), Ps = new Float32Array(n);
  for (let i = 0; i < cols; i++) {
    const u = i / nu;
    let phi = th0 + u * thl, pn = phi > Math.PI ? phi - TAU : phi;
    const sT = sOfY(top(pn)), sH = sOfY(hem(pn));
    let cm = 0;
    for (let j = 0; j < rows; j++) {
      const v = j / nv, y = yOfS(lerp(sT, sH, v));
      if (arcFn) { const [a0, a1] = arcFn(y); phi = a0 + u * (a1 - a0); pn = phi > Math.PI ? phi - TAU : phi; }
      const br = bodyRho(y, phi, loose), er = env ? env.rho(y, phi) : 0;
      // Own shape first (body + drape + flare), then sit over whatever is already worn there.
      let r = br + off;
      const d = drape(y);
      if (d > 0) { cm = Math.max(cm, r); r = lerp(r, cm, d); } else cm = r;
      if (pull) r = pull(r, y, pn, v);
      if (flare) r += flare(y, pn, v);
      r = Math.max(r, br + 0.002, er + gap);
      if (radial) r += radial(pn, y, v);
      const k = j * cols + i;
      pos[k * 3] = r * Math.sin(phi); pos[k * 3 + 1] = y; pos[k * 3 + 2] = r * Math.cos(phi);
      uv[k * 2] = ((pn + Math.PI) / TAU) * (uvC / TILE); uv[k * 2 + 1] = y / TILE;
      Ys[k] = y; Rs[k] = r; Ps[k] = phi;
    }
  }
  if (env && stamp) {
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < nv; j++) {
        const a = j * cols + i, b = a + cols, m = Math.max(1, Math.ceil(Math.abs(Ys[a] - Ys[b]) / env.D));
        for (let q = 0; q <= m; q++) { const t = q / m; env.put(lerp(Ys[a], Ys[b], t), lerp(Ps[a], Ps[b], t), lerp(Rs[a], Rs[b], t)); }
      }
    }
  }
  const geo = buildGrid(pos, cols, rows, { closedU: closed, uvs: uv, flip: true });
  const P = (k) => V3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  const row = (j) => { const a = []; for (let i = 0; i < cols; i++) a.push(P(j * cols + i)); return a; };
  const col = (i) => { const a = []; for (let j = 0; j < rows; j++) a.push(P(j * cols + i)); return a; };
  return { geo, top: row(0), hem: row(nv), side0: col(0), side1: col(nu), closed };
}

// Common radial modulations.
export const pleats = (n, a, y0 = 99) => (phi, y, v) => a * (0.35 + 0.65 * v) * (1 - Math.abs(((phi / TAU) * n % 1 + 1) % 1 * 2 - 1)) * smooth(y0, y0 - 0.04, y);
export const folds = (n, a, p = 1.4, ph = 0) => (phi, y, v) => a * Math.pow(v, p) * (0.5 + 0.5 * Math.sin(phi * n + ph));
export const aline = (y0, k, p = 1) => (y) => k * Math.pow(Math.max(0, y0 - y), p);

// Thin piping / ribbon along a list of points (ref: radial outward).
export function trim(pts, r = 0.004, flat = 1) {
  return tube(pts, { nr: 8, w: () => [r, r * flat], ref: (p, j, out) => out.set(p.x, 0, p.z).normalize() });
}
// Shift every point of an edge outward and downward a little (for ruffles under a hem).
export function ruffle(env, y0, len, o = {}) {
  const { n = 16, amp = 0.012, flare = 0.03, off = 0.006, open = 0 } = o;
  return shell(env, { top: y0 + 0.004, hem: y0 - len, off, drape: 1, open, nv: 10, flare: (y, phi, v) => flare * v, radial: (phi, y, v) => amp * v * (0.5 + 0.5 * Math.sin(phi * n)), stamp: true });
}

// ---------- sleeves (upper-arm and forearm space) ----------
const UP = LIMB.upper, FO = LIMB.fore, TH = LIMB.thigh, SN = LIMB.shin;
// One smooth outline over a joint, so a sleeve or trouser leg has no crease where the
// upper and lower limb profiles cross. a is in the upper bone's space, b in the lower one's.
function jointPair(A, B, L, w = 0.028, k = 0.006) {
  const a0 = A.at(0).y, a1 = A.at(1).y, b0 = B.at(0).y, b1 = B.at(1).y;
  const rA = (d) => (-d <= a0 && -d >= a1 ? A.at(A.tAtY(-d)).r : 0);
  const rB = (d) => (L - d <= b0 && L - d >= b1 ? B.at(B.tAtY(L - d)).r : 0);
  const pts = [], N = 70;
  for (let i = 0; i <= N; i++) { const p = A.at(i / N); if (-p.y >= L - w) break; pts.push([p.y, p.r]); }
  for (let d = L - w; d <= L + w + 1e-9; d += 0.004) pts.push([-d, smax(rA(d), rB(d), k)]);
  for (let i = 0; i <= N; i++) { const p = B.at(i / N); if (L - p.y <= L + w + 0.002) continue; pts.push([p.y - L, p.r]); }
  return { a: new Profile(pts), b: new Profile(pts.map(([y, r]) => [y + L, r])), L, end: -pts[pts.length - 1][0] };
}
const LEGJ = jointPair(TH, SN, BODY.thigh), ARMJ = jointPair(UP, FO, BODY.upper);
const inset = (d, L, e0, e1) => 0.0022 * (1 - smooth(L + e0, L + e1, d));
export function sleeve(o = {}) {
  const { len = 'short', off = 0.006, puff = 0, bell = 0, loose = 0, start = 0, cuff = 0 } = o;
  const upEnd = { cap: -0.035, short: -0.1, elbow: -0.22, three: -0.272, long: -0.272 }[len] ?? -0.1;
  const res = {};
  const shortish = len === 'cap' || len === 'short';
  const J = ARMJ;
  res.up = revolve(J.a, {
    t0: start ? J.a.tAtY(start) : 0, t1: J.a.tAtY(upEnd), off, nu: 28, nv: 24, zr: 0.98,
    // looseness fades out at the top, so the sleeve closes over the shoulder
    flare: (v) => loose * 0.007 * smooth(0, 0.22, v) + puff * Math.pow(Math.sin(Math.PI * clamp(v * 1.06, 0, 1)), 0.75) + (shortish ? 0.006 * v * v + bell * v * v : 0) + (len === 'elbow' ? bell * v * v : 0),
  });
  if (len === 'three' || len === 'long') {
    const end = len === 'three' ? -0.11 : -0.212;
    res.fore = revolve(J.b, { t0: J.b.tAtY(0.017), t1: J.b.tAtY(end), off, nu: 28, nv: 24, zr: 0.98, flare: (v, y) => loose * 0.007 + bell * v * v * v - cuff * smooth(0.85, 1, v) - inset(J.L - y, J.L, 0.008, 0.022) });
  }
  return res;
}

// ---------- leg tubes: d = distance down the leg from the hip joint ----------
export function legTube(o = {}) {
  const { from = -0.06, to = 0.76, off = 0.006, flare = null, nu = 26, zr = 0.95 } = o;
  const res = {}, J = LEGJ, KN = J.L;
  if (from < KN + 0.01) {
    const t0 = from <= -J.a.at(0).y ? 0 : J.a.tAtY(-from), t1 = J.a.tAtY(-Math.min(to, KN + 0.022));
    res.thigh = revolve(J.a, { t0, t1, off, nu, nv: 32, zr, flare: flare ? (v, y) => flare(-y) : null });
  }
  if (to > KN) {
    const t0 = J.b.tAtY(KN - Math.max(from, KN - 0.022)), t1 = to >= J.end - 0.001 ? 1 : J.b.tAtY(KN - to);
    res.shin = revolve(J.b, { t0, t1, off, nu, nv: 32, zr, flare: (v, y) => (flare ? flare(KN - y) : 0) - inset(KN - y, KN, 0.012, 0.03) });
  }
  return res;
}

// Record a limb garment (in bone space) in the layering grid so later shells wrap over it.
const _sm = new THREE.Matrix4(), _sv = new THREE.Vector3(), _sq = new THREE.Quaternion(), _se = new THREE.Euler(), _s1 = new THREE.Vector3(1, 1, 1);
export function stampGeo(env, geo, pos, rot = [0, 0, 0]) {
  _sm.compose(_sv.set(...pos).clone(), _sq.setFromEuler(_se.set(...rot)), _s1);
  const p = geo.attributes.position, n = p.count, Y = new Float32Array(n), P = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { _sv.fromBufferAttribute(p, i).applyMatrix4(_sm); Y[i] = _sv.y; P[i] = Math.atan2(_sv.x, _sv.z); R[i] = Math.hypot(_sv.x, _sv.z); }
  const idx = geo.index.array, D = env.D, dP = TAU / env.NP, wp = (x) => x - TAU * Math.round(x / TAU);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2], pa = P[a], pb = pa + wp(P[b] - pa), pc = pa + wp(P[c] - pa);
    const ya = Y[a], yb = Y[b], yc = Y[c], det = (pb - pa) * (yc - ya) - (pc - pa) * (yb - ya);
    env.put(ya, pa, R[a]); env.put(yb, pb, R[b]); env.put(yc, pc, R[c]);
    if (Math.abs(det) < 1e-12) continue;
    const y0 = Math.min(ya, yb, yc), y1 = Math.max(ya, yb, yc), p0 = Math.min(pa, pb, pc), p1 = Math.max(pa, pb, pc);
    for (let iy = Math.ceil(y0 / D); iy * D <= y1; iy++) {
      const y = iy * D;
      for (let ip = Math.ceil(p0 / dP); ip * dP <= p1; ip++) {
        const ph = ip * dP, u = ((ph - pa) * (yc - ya) - (pc - pa) * (y - ya)) / det, v = ((pb - pa) * (y - ya) - (ph - pa) * (yb - ya)) / det;
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        env.put(y, ph, R[a] + u * (R[b] - R[a]) + v * (R[c] - R[a]));
      }
    }
  }
}

// ---------- shoes (ankle space: ankle at the origin, toes toward +z) ----------
export function lastShape({ H = 0, P = 0, toe = 'round', off = 0.004, top = 1, len = 1.03, nu = 32, nv = 36, back = 0.004 } = {}) {
  const Fi = footInfo(toe, len);
  return surf((th, v) => {
    const s = 0.5 - 0.5 * Math.cos(Math.PI * v);
    const k = Math.min(1, Math.sqrt(Math.min(s, 1 - s) / 0.012));   // closed ends
    const w = (Fi.w(s) + off) * k, h0 = Fi.h(s) * top + off * 2, h = h0 * k, yb = soleY(s, H, P) - off;
    const sn = Math.sin(th), cs = Math.cos(th);
    const x = w * Math.sign(sn) * Math.pow(Math.abs(sn), 0.8);
    const y = yb + h0 / 2 + (h / 2) * Math.sign(cs) * Math.pow(Math.abs(cs), cs < 0 ? 0.25 : 0.9);
    const z = Fi.z(s) - back * (1 - s) ** 3 + off * s ** 3;
    return [x, y, z, th / TAU + 0.5, s];
  }, nu, nv, { flip: true });
}
export const floorY = (H, off, t) => -(BODY.ankleH + H) - off - t;
export function soleGeo({ H = 0, P = 0, toe = 'round', len = 1.03, off = 0.004, t = 0.007, wedge = false, edge = 0.0025 } = {}) {
  const Fi = footInfo(toe, len), floor = floorY(H, off, t);
  return surf((th, v) => {
    const s = v, cap = Math.sqrt(smooth(0, 0.05, s) * smooth(1, 0.95, s));
    const w = (Fi.w(s) + off + edge) * cap;
    const topY = soleY(s, H, P) - off + 0.002;
    let botY = topY - t;
    if (wedge) botY = Math.min(botY, lerp(floor, botY, smooth(0.62, 0.8, s)));
    else if (P > 0) botY = lerp(botY, floor, smooth(0.3, 0.48, s));
    const sn = Math.sin(th), cs = Math.cos(th), yc = (topY + botY) / 2, hh = Math.max(0.0005, (topY - botY) / 2);
    const x = w * Math.sign(sn) * Math.pow(Math.abs(sn), 0.3);
    const y = yc + hh * Math.sign(cs) * Math.pow(Math.abs(cs), 0.3);
    const z = Fi.z(s) - (off + edge) * (1 - s) ** 2 + (off + edge) * s ** 3;
    return [x, y, z, th / TAU + 0.5, s * 3];
  }, 24, 40, { flip: true });
}
export function heelGeo({ H = 0, P = 0, toe = 'round', len = 1.03, off = 0.004, t = 0.007, kind = 'stiletto' } = {}) {
  const Fi = footInfo(toe, len), s = 0.075, zc = Fi.z(s) + 0.004;
  const yTop = soleY(s, H, P) - off - t + 0.003, floor = floorY(H, off, t), h = yTop - floor;
  if (h < 0.006) return null;
  const pts = kind === 'block'
    ? [[yTop + 0.001, 0], [yTop, 0.017], [floor + 0.004, 0.0155], [floor, 0.015], [floor - 0.0005, 0]]
    : kind === 'kitten' ? [[yTop + 0.001, 0], [yTop, 0.011], [floor + 0.006, 0.006], [floor, 0.0058], [floor - 0.0005, 0]]
      : [[yTop + 0.001, 0], [yTop, 0.0115], [yTop - h * 0.35, 0.0068], [floor + 0.006, 0.0043], [floor, 0.0043], [floor - 0.0005, 0]];
  const g = revolve(new Profile(pts), { nu: 16, nv: 14, zr: kind === 'block' ? 1.15 : 1.05 });
  return g.translate(0, 0, zc);
}
const MASKS = {};
export function shoeMask(kind) {
  if (!kind) return null;
  if (MASKS[kind]) return MASKS[kind];
  const W = 128, H = 128, c = cnv(W, H), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  const cut = (fn) => { x.fillStyle = '#000'; for (let py = 0; py < H; py++) { const s = 1 - (py + 0.5) / H, w = fn(s); if (w > 0) x.fillRect((0.5 - w) * W, py, w * 2 * W, 1); } };
  const keep = (s0, s1, w = 0.5) => { x.fillStyle = '#fff'; x.fillRect((0.5 - w) * W, (1 - s1) * H, 2 * w * W, (s1 - s0) * H); };
  const vamp = (w, s1, rr) => (s) => (s < s1 ? w * smooth(0, 0.13, s) * (s > s1 - rr ? Math.sqrt(Math.max(0, 1 - ((s - (s1 - rr)) / rr) ** 2)) : 1) : 0);
  if (kind === 'pump') cut(vamp(0.3, 0.7, 0.14));
  if (kind === 'mary') { cut(vamp(0.3, 0.68, 0.13)); keep(0.4, 0.45); }
  if (kind === 'flat') cut(vamp(0.33, 0.66, 0.14));
  if (kind === 'loafer') cut(vamp(0.27, 0.52, 0.12));
  if (kind === 'sneaker') cut(vamp(0.16, 0.38, 0.1));
  if (kind === 'sandal') { cut(() => 0.37); keep(0, 0.07); keep(0.74, 0.81); keep(0.5, 0.55, 0.5); }
  if (kind === 'slide') { cut(() => 0.37); keep(0.46, 0.66); }
  const t = new THREE.CanvasTexture(c);
  MASKS[kind] = t;
  return t;
}

// ---------- small details ----------
export function bowGeo(s = 1) {
  const loop = (sg) => xform(new THREE.TorusGeometry(0.012, 0.0046, 8, 22), { p: [sg * 0.0165 * s, 0.001 * s, 0], r: [0, 0, sg * 0.22], s: [1.35 * s, 0.85 * s, 0.55 * s] });
  const tail = (sg) => xform(ball(0.0055, 0.017, 0.0022, 0, 0, 0, 10), { p: [sg * 0.009 * s, -0.017 * s, -0.001 * s], r: [0, 0, sg * 0.42], s: [s, s, s] });
  return merge([loop(1), loop(-1), tail(1), tail(-1), ball(0.0065 * s, 0.0075 * s, 0.0055 * s, 0, 0, 0.001 * s, 12)]);
}
export function buttonGeo(r = 0.005) { return ball(r, r, r * 0.45, 0, 0, 0, 10); }
// Put a detail on the outer surface at (y, phi), facing outward.
export function onBody(env, geo, y, phi, off = 0.002, tilt = 0, spin = 0) {
  const p = env.at(y, phi, off);
  return xform(geo, { p: [p.x, p.y, p.z], r: [tilt, phi, spin], order: 'YXZ' });
}
export function rbox(w, h, d, r = 0.01) {
  const s = new THREE.Shape(), x0 = -w / 2, y0 = -h / 2, b = Math.min(0.004, d * 0.3);
  s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  s.lineTo(x0 + w, y0 + h - r); s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
  s.lineTo(x0 + r, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return extrude(s, d, b);
}
export function shapeGeo(kind, size, depth = 0.004) {
  const s = new THREE.Shape();
  if (kind === 'heart') {
    const r = size;
    s.moveTo(0, -r * 0.9); s.bezierCurveTo(-r * 1.3, r * 0.1, -r * 0.6, r * 1.0, 0, r * 0.35); s.bezierCurveTo(r * 0.6, r * 1.0, r * 1.3, r * 0.1, 0, -r * 0.9);
  } else if (kind === 'star') {
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + Math.PI / 2, rr = k % 2 ? size * 0.45 : size; const px = Math.cos(a) * rr, py = Math.sin(a) * rr; if (k) s.lineTo(px, py); else s.moveTo(px, py); }
    s.closePath();
  } else if (kind === 'drop') {
    s.moveTo(0, size); s.bezierCurveTo(size * 0.2, size * 0.4, size * 0.75, -size * 0.2, 0, -size); s.bezierCurveTo(-size * 0.75, -size * 0.2, -size * 0.2, size * 0.4, 0, size);
  } else { s.absarc(0, 0, size, 0, TAU, false); }
  return extrude(s, depth, Math.min(depth * 0.45, size * 0.25));
}
function extrude(shape, d, b) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.0002, d - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -Math.max(0.0002, d - 2 * b) / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TILE, uv.getY(i) / TILE);
  g.computeVertexNormals();
  return g;
}
// A closed loop around the neck/chest: back at yBack, lowest at the front at yFront.
export function neckLoop(env, yBack, yFront, off = 0.006, n = 64, p = 1.6) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const phi = -Math.PI + (i / n) * TAU, y = lerp(yBack, yFront, Math.pow((1 + Math.cos(phi)) / 2, p));
    pts.push(env.at(y, phi, off));
  }
  return pts;
}
// Smooth a few control points and keep every sample outside the worn layers.
export function drapePath(env, ctrl, off = 0.006, n = 48) {
  return smoothPath(ctrl.map((c) => (Array.isArray(c) ? V3(...c) : c)), n).map((p) => env.clear(p, off));
}
export function strap(env, ctrl, w = 0.006, d = 0.0018, off = 0.006, n = 48) {
  const pts = drapePath(env, ctrl, off, n);
  return tube(pts, { nr: 8, w: () => [w, d], ref: (p, j, out) => out.set(p.x, 0, p.z).normalize() });
}
export function beads(pts, r, gapK = 2.05, seg = 8) {
  const out = [], step = r * gapK;
  let next = 0, acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = a.distanceTo(b);
    while (next <= acc + L) { const p = a.clone().lerp(b, L > 0 ? (next - acc) / L : 0); out.push(ball(r, r, r, p.x, p.y, p.z, seg)); next += step; }
    acc += L;
  }
  return merge(out);
}
export function chain(pts, r = 0.0016) {
  return tube(pts, { nr: 6, w: () => [r, r] });
}
export { merge, ball, xform, torus, tube, revolve, Profile, surf, smoothPath, heartPath, starPath, mirrorX };
