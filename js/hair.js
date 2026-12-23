// Procedural hair: a scalp cap plus many flattened locks grown over the head
// with simple collision against the head, neck and shoulders.
import * as THREE from 'three';
import { HEAD } from './body.js';
import { tube, merge, surf, smoothPath, ball } from './geo.js';
import { rng, smooth, hermite, lerp, hex2rgb, mix } from './util.js';
import { normalMap } from './tex.js';
import { warpGeometry } from './warp.js';
import { warpSkull } from './chibi.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { rx: RX, ry: RY, rz: RZ } = HEAD;

export const HAIR_STYLES = [
  ['long', '長直髮', ['elegant', 'school', 'sweet']], ['wavy', '大波浪', ['elegant', 'party', 'luxe', 'sweet']],
  ['bob', '鮑伯頭', ['french', 'cool', 'office']], ['lob', '內彎中長髮', ['office', 'sweet', 'casual']],
  ['pony', '高馬尾', ['sporty', 'casual', 'street']], ['twin', '雙馬尾', ['cute', 'y2k', 'school']],
  ['bun', '丸子頭', ['ballet', 'casual', 'chinese']], ['buns', '包包頭', ['cute', 'chinese', 'y2k']],
  ['halfup', '公主頭', ['sweet', 'elegant', 'french']], ['braids', '雙麻花辮', ['forest', 'cute', 'school']],
  ['sidebraid', '側邊辮', ['forest', 'french', 'elegant']], ['wolf', '狼尾剪', ['cool', 'street', 'y2k']],
  ['pixie', '精靈短髮', ['cool', 'french', 'sporty']], ['curly', '蓬鬆捲髮', ['retro', 'party', 'forest']],
].map(([id, name, tags]) => ({ id, name, tags }));
export const BANGS = [['air', '空氣瀏海'], ['blunt', '齊瀏海'], ['curtain', '八字瀏海'], ['side', '斜瀏海'], ['none', '無瀏海']].map(([id, name]) => ({ id, name }));
export const HAIR_COLORS = ['#1d1614', '#2e211c', '#4a3226', '#6b4a35', '#8a5a3a', '#a8774f', '#c79a6b', '#e2c49a', '#f1dfc0', '#d9d4cf', '#9a9aa2', '#7a2a2a', '#b0413e', '#d8735a', '#e89ab0', '#f4c4d4', '#b08ad0', '#6a5aa8', '#5a84c4', '#9ad0e0', '#6aa89a', '#2e3a5a'];
export const STREAKS = [['none', '無'], ['ombre', '漸層'], ['inner', '內層挑染'], ['front', '前挑染'], ['tips', '髮尾挑染']].map(([id, name]) => ({ id, name }));

// ---------- scalp & collision ----------
function scalp(phi, th, vol = 0) {
  const zf = Math.cos(phi) > 0 ? 0.93 : 1.04;
  return V(RX * (1 + vol) * Math.sin(th) * Math.sin(phi), RY * (1 + vol) * Math.cos(th), RZ * zf * (1 + vol) * Math.sin(th) * Math.cos(phi));
}
const hairlineT = hermite([0, 0.6, 1.0, 1.35, 1.7, 2.3, Math.PI], [0.98, 1.08, 1.38, 1.6, 1.74, 2.12, 2.28]);

function sdEll(p, c, r) {
  const x = (p.x - c.x) / r.x, y = (p.y - c.y) / r.y, z = (p.z - c.z) / r.z;
  const k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r.x, y / r.y, z / r.z);
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(r.x, r.y, r.z);
}
function sdBox(p, c, b, rad) {
  const qx = Math.abs(p.x - c.x) - b.x, qy = Math.abs(p.y - c.y) - b.y, qz = Math.abs(p.z - c.z) - b.z;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - rad;
}
function sdCap(p, a, b, r) {
  const pa = p.clone().sub(a), ba = b.clone().sub(a), h = Math.max(0, Math.min(1, pa.dot(ba) / ba.dot(ba)));
  return pa.sub(ba.multiplyScalar(h)).length() - r;
}
const HC = V(0, 0, -0.003), HR = V(RX + 0.002, RY + 0.002, RZ * 0.99);
const NA = V(0, -0.09, -0.018), NB = V(0, -0.2, -0.012);
const TC = V(0, -0.41, -0.006), TB = V(0.14, 0.17, 0.05);
function sdf(p) { return Math.min(sdEll(p, HC, HR), sdCap(p, NA, NB, 0.045), sdBox(p, TC, TB, 0.058)); }
const _g = V();
function grad(p) {
  const e = 0.0008, d = (dx, dy, dz) => sdf(V(p.x + dx, p.y + dy, p.z + dz));
  return _g.set(d(e, 0, 0) - d(-e, 0, 0), d(0, e, 0) - d(0, -e, 0), d(0, 0, e) - d(0, 0, -e)).normalize();
}

// Grow one lock from root along dir with gravity, style forces and collision.
function grow(root, dir, o) {
  const { len = 0.3, ds = 0.008, gravity = 1, clear = 0.012, stopY = -9, tie = null, stiff = 0.85, hang = 0.07 } = o;
  const bias = o.bias === 'auto' ? hangBias(root.z > 0.03) : o.bias;
  const p = root.clone(), d = dir.clone().normalize(), pts = [p.clone()];
  let L = 0;
  for (let k = 0; k < 400 && L < len; k++) {
    const nd = d.clone();
    if (tie) {
      const to = tie.clone().sub(p); if (to.length() < 0.01) break;
      nd.lerp(to.normalize(), 0.35);
    } else {
      nd.y -= gravity * (1 - stiff) * (L < 0.04 ? 0.6 : 1);
      if (p.y < -0.3) { nd.x *= 1 - hang; nd.z *= 1 - hang; }
      if (bias) bias(p, nd, L);
    }
    d.copy(nd.normalize());
    p.addScaledVector(d, ds); L += ds;
    const dist = sdf(p) - clear;
    if (dist < 0) { const g = grad(p); p.addScaledVector(g, -dist); d.addScaledVector(g, -d.dot(g)).normalize(); }
    pts.push(p.clone());
    if (p.y < stopY) break;
  }
  return pts;
}
// Long hair: locks in front of the ears fall over the chest, the rest behind the shoulders.
function hangBias(front) {
  return (p, d) => {
    if (p.y > -0.05 || p.y < -0.32) return;
    if (front) { if (p.z < 0.125) d.z += 0.07; } else if (p.z > -0.14) d.z -= 0.07;
  };
}
function tangentDown(phi, th) { return scalp(phi, th + 0.01, 0).sub(scalp(phi, th - 0.01, 0)).normalize(); }
function outward(p, j, out) {
  const head = V(p.x / (RX * RX), (p.y - HC.y) / (RY * RY), (p.z - HC.z) / (RZ * RZ)).normalize();
  const axis = V(p.x, 0, p.z + 0.01); if (axis.lengthSq() < 1e-8) axis.set(0, 0, -1); axis.normalize();
  out.copy(head).lerp(axis, smooth(-0.02, -0.12, p.y)).normalize();
  return out;
}

// ---------- lock bookkeeping ----------
class Locks {
  constructor(seed) { this.R = rng(seed); this.list = []; }
  add(pts, o = {}) {
    if (pts.length < 3) return;
    const { w = 0.016, d = 0.0045, blunt = false, wave = 0, waveF = 22, curl = 0, layer = 0, tag = 'main', flick = 0, inward = 0 } = o;
    // long locks need more points, or two that overlap cross in jagged diamonds
    const n = o.n || Math.min(40, Math.max(20, Math.round(pts.length * 0.5)));
    let P = smoothPath(pts, n);
    if (wave || curl || flick || inward) P = deform(P, { wave, waveF, curl, flick, inward, ph: this.R() * 6.28 });
    this.list.push({ P, w, d, blunt, layer, tag });
  }
  geometry(colors) {
    const geos = [], meta = [];
    for (const L of this.list) {
      const taper = (s) => (L.blunt ? 1 - smooth(0.9, 1, s) * 0.55 : 1 - smooth(0.6, 1, s) * 0.85) * (0.75 + 0.25 * smooth(0, 0.08, s));
      // round, plump locks read as soft cartoon hair; thin flat ones look like planks
      const g = tube(L.P, { nr: 10, w: (s) => [L.w * taper(s), Math.max(L.d * (1 - 0.4 * s), L.w * 0.34 * taper(s))], ref: outward });
      const n = g.attributes.position.count, sArr = new Float32Array(n), uv = g.attributes.uv;
      for (let i = 0; i < n; i++) sArr[i] = uv.getY(i);
      geos.push(g); meta.push({ count: n, s: sArr, ring: ringOf(g), tag: L.tag, layer: L.layer });
    }
    const g = merge(geos);
    g.userData.meta = meta;
    paintColors(g, colors);
    return g;
  }
}
function deform(P, { wave, waveF, curl, flick, inward, ph }) {
  const out = [], n = P.length;
  let len = 0; const acc = [0];
  for (let i = 1; i < n; i++) { len += P[i].distanceTo(P[i - 1]); acc.push(len); }
  for (let i = 0; i < n; i++) {
    const p = P[i].clone(), s = acc[i] / (len || 1), T = P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
    const out2 = V(); outward(p, i, out2);
    const side = V().crossVectors(T, out2).normalize();
    const a = smooth(0.12, 0.35, s);
    if (wave) p.addScaledVector(side, Math.sin(acc[i] * waveF + ph) * wave * a).addScaledVector(out2, Math.cos(acc[i] * waveF * 0.5 + ph) * wave * 0.4 * a);
    if (curl) { const c = smooth(0.65, 1, s), ang = acc[i] * 60 + ph; p.addScaledVector(side, Math.cos(ang) * curl * c).addScaledVector(out2, Math.sin(ang) * curl * c); }
    if (flick) p.addScaledVector(out2, smooth(0.75, 1, s) ** 2 * flick);
    if (inward) { const k = smooth(0.7, 1, s) ** 2; p.addScaledVector(out2, -inward * k); p.y += inward * 0.5 * k; }
    out.push(p);
  }
  return out;
}
// The glossy band that circles the top of cartoon hair (design head space, before the warp).
function ringOf(g) {
  const p = g.attributes.position, out = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), phi = Math.atan2(x, z);
    const y0 = 0.066 + 0.0045 * Math.sin(phi * 17) - 0.008 * Math.cos(phi);
    out[i] = Math.exp(-(((y - y0) / 0.0105) ** 2)) * smooth(0.035, 0.07, Math.hypot(x, z));
  }
  return out;
}
function paintColors(g, c) {
  const meta = g.userData.meta, lin = (h) => { const q = new THREE.Color(h); return [q.r, q.g, q.b]; };
  const shine = lin(mix(c.base, '#ffe9dc', 0.5));
  const base = lin(c.base), tip = lin(c.tip || c.base), st = lin(c.streak || c.base);
  const n = g.attributes.position.count;
  let col = g.attributes.color?.array;
  if (!col || col.length !== n * 3) { col = new Float32Array(n * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  let o = 0;
  const mode = c.mode || 'none';
  meta.forEach((m, li) => {
    const streakLock = (mode === 'inner' && m.tag === 'under') || (mode === 'front' && (m.tag === 'bang' && li % 3 === 0 || m.tag === 'frame'));
    for (let i = 0; i < m.count; i++) {
      const s = m.s[i];
      let k = 0, src = tip;
      if (mode === 'ombre') k = smooth(0.35, 0.95, s);
      if (mode === 'tips') { k = smooth(0.7, 0.9, s); src = st; }
      let r = lerp(base[0], src[0], k), gg = lerp(base[1], src[1], k), b = lerp(base[2], src[2], k);
      if (streakLock) { r = st[0]; gg = st[1]; b = st[2]; }
      const shade = 0.86 + 0.14 * smooth(0, 0.25, s) - (m.tag === 'under' ? 0.1 : 0);
      const h = m.ring[i] * 0.55;
      col[(o + i) * 3] = lerp(r * shade, shine[0], h); col[(o + i) * 3 + 1] = lerp(gg * shade, shine[1], h); col[(o + i) * 3 + 2] = lerp(b * shade, shine[2], h);
    }
    o += m.count;
  });
  g.attributes.color.needsUpdate = true;
}
export function recolorHair(group, colors) {
  group.traverse((m) => {
    if (!m.isMesh) return;
    if (m.geometry.userData.meta) paintColors(m.geometry, colors);
    else if (m.userData.cap) m.material.color.set(mix(colors.base, '#000000', 0.02));
  });
}

// ---------- pieces ----------
function cap(vol = 0.11) {
  return surf((phi, v) => {
    const th = v * hairlineT(Math.abs(phi)), edge = smooth(0.72, 1, v);
    // the chibi head is fuller than the design ellipsoid low down, so reach out there
    const p = scalp(phi, th, vol * (1 - edge) + 0.012 + 0.055 * smooth(1.45, 2.05, th));
    return [p.x, p.y, p.z, (phi / Math.PI) * 9, v];
  }, 48, 22, { flip: true });
}
// Locks along a middle part, from the front of the part over the crown, flowing to each side.
function partLocks(L, o) {
  const { count = 13, len = 0.5, frontStop = 0.4, w = 0.026, opts = {} } = o;
  for (let i = 0; i < count; i++) {
    const s = lerp(-frontStop, 0.75, i / (count - 1)), front = s < 0;
    const phi = front ? 0 : Math.PI, th = Math.max(0.05, Math.abs(s));
    for (const sgn of [1, -1]) {
      // the two sides start across the part from each other, so it closes without a notch
      const r = scalp(phi - sgn * 0.07 * (front ? 1 : -1), th, 0.1);
      const dir = V(sgn, -0.3, front ? 0.12 : -0.35).normalize();
      const pts = grow(r, dir, { len: len * (0.9 + L.R() * 0.2), clear: 0.021 + L.R() * 0.002, bias: o.bias, stopY: o.stopY });
      L.add(pts, { w: w * (0.85 + L.R() * 0.3), d: 0.005, ...opts });
    }
  }
}
function ringLocks(L, o) {
  const { count = 22, th = 0.5, len = 0.5, w = 0.024, skipFront = 0.7, clear = 0.014, opts = {}, tag = 'main', stopY } = o;
  for (let i = 0; i < count; i++) {
    const phi = -Math.PI + ((i + 0.5) / count) * Math.PI * 2;
    if (Math.abs(phi) < skipFront) continue;
    const r = scalp(phi, th, 0.08), dir = tangentDown(phi, th);
    // alternate locks sit a little higher, and the whole ring stays under the parting
    const pts = grow(r, dir, { len: len * (0.88 + L.R() * 0.24), clear: clear - 0.003 + (i % 2) * 0.0035 + L.R() * 0.001, bias: o.bias, stopY });
    L.add(pts, { w: w * (0.85 + L.R() * 0.3), tag, ...opts });
  }
}
function frameLocks(L, o) {
  const { len = 0.4, w = 0.018, opts = {}, stopY, n = 2, ph = 0.62 } = o;
  for (const sgn of [1, -1]) for (let k = 0; k < n; k++) {
    const phi = sgn * (ph + k * 0.18), th = 0.95 + k * 0.08;
    const r = scalp(phi, th, 0.06), dir = tangentDown(phi, th).add(V(sgn * 0.15, 0, 0.12)).normalize();
    const pts = grow(r, dir, { len, clear: 0.016 + k * 0.003, stopY, bias: 'auto' });
    L.add(pts, { w, tag: 'frame', ...opts });
  }
}
function bangs(L, type) {
  if (type === 'none') return;
  const conf = {
    air: { n: 10, span: 0.66, w: 0.019, stop: 0.032, th: 0.6, blunt: false },
    blunt: { n: 15, span: 0.72, w: 0.017, stop: 0.026, th: 0.5, blunt: true },
    curtain: { n: 12, span: 0.7, w: 0.016, stop: 0, th: 0.48, blunt: false },
    side: { n: 12, span: 0.75, w: 0.017, stop: 0.012, th: 0.5, blunt: false },
  }[type];
  for (let i = 0; i < conf.n; i++) {
    const t = conf.n === 1 ? 0.5 : i / (conf.n - 1), phi = lerp(-conf.span, conf.span, t);
    let th = conf.th + Math.abs(phi) * 0.25;
    const r = scalp(phi, th * 0.75, 0.09);
    let dir = V(Math.sin(phi) * 0.25, -0.25, 1).normalize(), stopY = conf.stop - Math.abs(phi) * 0.02, sway = 0;
    if (type === 'curtain') { sway = Math.sign(phi || 0.01) * 0.55; stopY = 0.02 - Math.abs(phi) * 0.046; }
    if (type === 'side') { sway = -0.55; stopY = conf.stop + 0.012 - (1 - t) * 0.02; }
    if (type === 'air') stopY += (L.R() - 0.5) * 0.006;
    const pts = grow(r, dir, { len: 0.2, clear: 0.0105 + Math.abs(phi) * 0.004, stopY, stiff: 0.8, bias: (p, d, len) => { if (len > 0.02) d.x += sway * 0.06; } });
    L.add(pts, { w: conf.w * (0.9 + L.R() * 0.2), d: 0.0035, blunt: conf.blunt, tag: 'bang', n: 14 });
  }
  if (type === 'air' || type === 'curtain') for (const sgn of [1, -1]) {
    const r = scalp(sgn * 0.85, 0.95, 0.06);
    L.add(grow(r, V(sgn * 0.1, -1, 0.2), { len: 0.11, clear: 0.013, stopY: -0.03 }), { w: 0.008, d: 0.003, tag: 'bang' });
  }
}
function tail(L, from, dir, o) {
  const { count = 16, len = 0.32, w = 0.016, spread = 0.18, opts = {}, tag = 'main', clear = 0.016, depth = 0.005, root = 0.006 } = o;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2, d = dir.clone().add(V(Math.cos(a) * spread, Math.sin(a) * spread * 0.6, Math.sin(a) * spread)).normalize();
    const r = from.clone().add(V(Math.cos(a) * root, Math.sin(a) * root, Math.sin(a) * (root - 0.006)));
    const pts = grow(r, d, { len: len * (0.85 + L.R() * 0.25), clear, stiff: 0.88, bias: o.bias });
    L.add(pts, { w: w * (0.8 + L.R() * 0.4), d: depth, tag, ...opts });
  }
}
function tieLocks(L, tie, o = {}) {
  const { count = 26, w = 0.026, filter = null } = o;
  for (let i = 0; i < count; i++) {
    const phi = -Math.PI + ((i + 0.5) / count) * Math.PI * 2;
    // the lower rows cover the back of the head, which would otherwise look shaved
    for (const th of [0.55, 1.15, 1.65, 2.0]) {
      if (Math.abs(phi) < 0.55 && th < 0.9) continue;
      if ((th > 1.5 && Math.abs(phi) < 1.3) || (th > 1.9 && Math.abs(phi) < 2.1)) continue;
      const th2 = Math.min(th, hairlineT(Math.abs(phi)) - 0.12);
      const r = scalp(phi, th2, 0.07);
      if (filter && !filter(r)) continue;
      const pts = grow(r, tie.clone().sub(r), { len: 0.35, clear: 0.012, tie });
      L.add(pts, { w, d: 0.004, blunt: true, n: 14, tag: 'main' });
    }
  }
}
function coil(at, axis, r0, turns = 2.4, thick = 0.017) {
  const pts = [], up = axis.clone().normalize(), a = V(1, 0, 0);
  if (Math.abs(up.dot(a)) > 0.9) a.set(0, 0, 1);
  const s1 = V().crossVectors(up, a).normalize(), s2 = V().crossVectors(up, s1);
  for (let i = 0; i <= 90; i++) {
    const t = i / 90, ang = t * turns * Math.PI * 2, rr = r0 * (1 - t * 0.75), h = Math.sin(t * Math.PI) * r0 * 0.7;
    pts.push(at.clone().addScaledVector(s1, Math.cos(ang) * rr).addScaledVector(s2, Math.sin(ang) * rr).addScaledVector(up, h));
  }
  return tube(pts, { nr: 10, w: (s) => [thick * (1 - s * 0.4), thick * 0.8 * (1 - s * 0.4)], ref: (p, j, out) => out.copy(p).sub(at).normalize() });
}
function braid(path, w = 0.016) {
  const geos = [], n = path.length;
  for (let i = 1; i < n - 1; i += 1) {
    const T = path[i + 1].clone().sub(path[i - 1]).normalize(), out = V(); outward(path[i], i, out);
    const side = V().crossVectors(T, out).normalize(), s = i / n, sc = 1 - s * 0.45;
    const g = ball(w * 0.62 * sc, w * 1.05 * sc, w * 0.5 * sc, 0, 0, 0, 12);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), T);
    const tilt = new THREE.Quaternion().setFromAxisAngle(out, (i % 2 ? 1 : -1) * 0.55);
    g.applyQuaternion(q.premultiply(tilt));
    const p = path[i].clone().addScaledVector(side, (i % 2 ? 1 : -1) * w * 0.24 * sc);
    g.translate(p.x, p.y, p.z);
    geos.push(g);
  }
  const g = merge(geos.map((x) => { x.deleteAttribute('color'); return x; }));
  return g;
}

// ---------- assemble a style ----------
export function buildHair(styleId, bangsId, colors) {
  const L = new Locks(styleId.length * 97 + bangsId.length);
  const group = new THREE.Group(), anchors = { ties: [] };
  const backBias = 'auto';
  const S = styleId;
  const long = (len, extra = {}) => {
    const stopY = extra.stopY;
    partLocks(L, { count: 13, len, frontStop: bangsId === 'none' ? 0.92 : 0.4, w: 0.031, bias: backBias, stopY, opts: extra.front || extra.opts || {} });
    ringLocks(L, { count: 28, th: 1.05, len: len * 0.92, w: 0.031, skipFront: 1.05, bias: backBias, stopY, opts: extra.opts || {} });
    ringLocks(L, { count: 20, th: 1.75, len: len * 0.85, w: 0.032, skipFront: 1.9, clear: 0.009, tag: 'under', bias: backBias, stopY, opts: extra.opts || {} });
    frameLocks(L, { len: len * 0.85, stopY, opts: extra.front || extra.opts || {} });
  };
  switch (S) {
    case 'long': long(0.62, { opts: { blunt: true } }); break;
    case 'wavy': long(0.6, { opts: { wave: 0.012, waveF: 26, curl: 0.006 } }); break;
    case 'curly': long(0.4, { opts: { wave: 0.018, waveF: 34, curl: 0.006, w: 0.03 }, front: { wave: 0.007, waveF: 30, w: 0.026, inward: -0.012 } }); break;
    case 'bob': {
      const o = { blunt: true, inward: 0.02 };
      partLocks(L, { count: 12, len: 0.3, frontStop: bangsId === 'none' ? 0.92 : 0.4, stopY: -0.125, opts: o });
      ringLocks(L, { count: 26, th: 1.05, len: 0.25, skipFront: 1.05, stopY: -0.135, opts: o });
      ringLocks(L, { count: 16, th: 1.7, len: 0.2, skipFront: 1.9, clear: 0.009, tag: 'under', stopY: -0.14, opts: o });
      frameLocks(L, { len: 0.2, stopY: -0.12, opts: o });
      break;
    }
    case 'lob': {
      const o = { inward: 0.028, wave: 0.004 };
      partLocks(L, { count: 12, len: 0.42, frontStop: bangsId === 'none' ? 0.92 : 0.4, stopY: -0.22, bias: backBias, opts: o });
      ringLocks(L, { count: 26, th: 1.05, len: 0.4, skipFront: 1.05, stopY: -0.23, bias: backBias, opts: o });
      ringLocks(L, { count: 16, th: 1.7, len: 0.3, skipFront: 1.9, clear: 0.009, tag: 'under', stopY: -0.24, bias: backBias, opts: o });
      frameLocks(L, { len: 0.3, stopY: -0.2, opts: o });
      break;
    }
    case 'wolf': {
      const o = { flick: 0.03, w: 0.02 };
      partLocks(L, { count: 13, len: 0.22, frontStop: bangsId === 'none' ? 0.92 : 0.4, stopY: -0.07, opts: o });
      ringLocks(L, { count: 24, th: 1.1, len: 0.3, skipFront: 1.05, stopY: -0.2, bias: backBias, opts: { ...o, flick: 0.04 } });
      ringLocks(L, { count: 14, th: 1.8, len: 0.3, skipFront: 1.9, clear: 0.009, tag: 'under', stopY: -0.3, bias: backBias, opts: { w: 0.018 } });
      frameLocks(L, { len: 0.18, stopY: -0.1, opts: { flick: 0.02 } });
      break;
    }
    case 'pixie': {
      // a short cut is one soft rounded shape (the cap) with a few swept locks on top
      partLocks(L, { count: 11, len: 0.11, frontStop: 0.5, stopY: -0.035, opts: { w: 0.03, flick: 0.006 } });
      frameLocks(L, { len: 0.1, stopY: -0.05, n: 2, ph: 0.9, opts: { w: 0.016, flick: 0.008 } });
      break;
    }
    case 'pony': case 'twin': case 'bun': case 'buns': case 'braids': case 'sidebraid': {
      const ties = {
        pony: [V(0, 0.075, -0.112)], twin: [V(0.088, 0.045, -0.06), V(-0.088, 0.045, -0.06)], bun: [V(0, 0.118, -0.05)],
        buns: [V(0.066, 0.096, -0.02), V(-0.066, 0.096, -0.02)], braids: [V(0.075, -0.07, -0.06), V(-0.075, -0.07, -0.06)], sidebraid: [V(0.08, -0.07, -0.04)],
      }[S];
      if (ties.length === 2) for (const t of ties) tieLocks(L, t, { count: 22, filter: (r) => Math.sign(r.x || 0.001) === Math.sign(t.x) });
      // a single side braid must not drag hair from the far side across the face
      else tieLocks(L, ties[0], { count: 30, filter: S === 'sidebraid' ? (r) => r.x > -0.015 || r.z < -0.025 : null });
      // set back past the eyes, so a turned head doesn't show a lock across one
      frameLocks(L, { len: S === 'pony' || S === 'bun' ? 0.15 : 0.13, stopY: -0.085, n: 1, ph: 0.92, opts: { inward: 0.004, w: 0.018 } });
      anchors.ties = ties.map((t) => t.clone());
      for (const t of ties) {
        if (S === 'pony') tail(L, t, V(0, 0.35, -1), { count: 16, len: 0.36, w: 0.035, depth: 0.011, root: 0.012, spread: 0.1, opts: { wave: 0.005 }, bias: (p, d) => { if (p.y < -0.05) d.z -= 0.02; } });
        if (S === 'twin') tail(L, t, V(Math.sign(t.x) * 0.9, 0.25, -0.35), { count: 15, len: 0.31, w: 0.044, depth: 0.024, root: 0.01, spread: 0.035, opts: { wave: 0.003 }, bias: (p, d) => { d.x += Math.sign(t.x) * 0.012; } });
        if (S === 'bun' || S === 'buns') { const ax = t.clone().sub(HC).normalize(), g = coil(t, ax, S === 'bun' ? 0.042 : 0.03, 2.6, S === 'bun' ? 0.019 : 0.015); g.userData.coil = true; L.coils = (L.coils || []).concat([g]); }
        if (S === 'braids' || S === 'sidebraid') {
          const path = smoothPath(grow(t, V(Math.sign(t.x) * 0.25, -1, 0.75), { len: S === 'braids' ? 0.4 : 0.42, clear: 0.032, stiff: 0.9, bias: (p, d) => { if (p.y < -0.18) d.z += 0.04; } }), 26);
          L.braids = (L.braids || []).concat([braid(path, 0.039)]);
        }
      }
      break;
    }
    case 'halfup': {
      const t = V(0, 0.035, -0.112);
      tieLocks(L, t, { count: 20, filter: (r) => r.y > 0.0 });
      long(0.55, { opts: { wave: 0.006 } });
      anchors.ties = [t];
      break;
    }
    default: long(0.55);
  }
  bangs(L, bangsId);
  const mat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.58, sheen: 0.25, sheenRoughness: 0.45, side: THREE.DoubleSide, normalMap: normalMap('hair') });
  mat.sheenColor.set('#ffffff');
  mat.normalScale.set(0.22, 0.22);
  const locks = new THREE.Mesh(L.geometry(colors), mat);
  group.add(locks);
  const capMat = new THREE.MeshPhysicalMaterial({ color: mix(colors.base, '#000000', 0.02), roughness: 0.58, sheen: 0.25, sheenRoughness: 0.45 });
  capMat.sheenColor.set('#ffffff');
  capMat.normalMap = normalMap('hair'); capMat.normalScale.set(0.3, 0.3);
  const capMesh = new THREE.Mesh(cap(S === 'pixie' ? 0.17 : 0.125), capMat); capMesh.userData.cap = true;
  group.add(capMesh);
  for (const g of [...(L.coils || []), ...(L.braids || [])]) {
    const meta = [{ count: g.attributes.position.count, s: new Float32Array(g.attributes.position.count).fill(0.6), ring: ringOf(g), tag: 'main', layer: 0 }];
    g.userData.meta = meta; paintColors(g, colors);
    group.add(new THREE.Mesh(g, mat));
  }
  // grown on the design head, then carried onto the chibi's
  group.traverse((m) => { if (m.isMesh) warpGeometry(m.geometry, warpSkull); });
  group.userData.anchors = anchors;
  return group;
}
