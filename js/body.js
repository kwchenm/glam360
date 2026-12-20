// The doll: body measurements, surface functions used by garments, the rig and its poses.
import * as THREE from 'three';
import { hermite, gauss, smooth, smax, lerp, clamp } from './util.js';
import { Profile, revolve, surf, ball, merge } from './geo.js';

export const BODY = {
  hipY: 0.84, hipX: 0.078, thigh: 0.38, shin: 0.385, ankleH: 0.075,
  shY: 1.27, shX: 0.157, shZ: -0.006, upper: 0.255, fore: 0.225,
  neckY: 1.385, waistY: 1.035,
};
export const HEAD = { rx: 0.098, ry: 0.118, rz: 0.105, cy: 0.093, cz: 0.012 };

// ---- torso (y, r, depth ratio) bottom -> top ----
const TP = [
  [0.770, 0.000, 0.74], [0.773, 0.040, 0.74], [0.782, 0.078, 0.72], [0.800, 0.110, 0.70], [0.825, 0.133, 0.68],
  [0.855, 0.146, 0.67], [0.890, 0.150, 0.66], [0.930, 0.144, 0.66], [0.970, 0.130, 0.67], [1.005, 0.115, 0.70],
  [1.035, 0.107, 0.72], [1.070, 0.112, 0.72], [1.110, 0.124, 0.71], [1.150, 0.134, 0.69], [1.190, 0.141, 0.66],
  [1.230, 0.149, 0.6], [1.262, 0.152, 0.54], [1.288, 0.14, 0.52], [1.310, 0.112, 0.58], [1.326, 0.080, 0.68],
  [1.338, 0.055, 0.85], [1.346, 0.040, 1.00],
];
const CP = TP.slice(3).concat([[1.365, 0.036, 1.0], [1.43, 0.035, 1.0]]);
const fR = hermite(CP.map((p) => p[0]), CP.map((p) => p[1]));
const fZ = hermite(CP.map((p) => p[0]), CP.map((p) => p[2]));
const fZall = hermite(TP.map((p) => p[0]), TP.map((p) => p[2]));

// Semi-axes [x, z] of the torso cross-section at height y.
export function torsoAB(y) { const r = fR(y); return [r, r * fZ(y)]; }
// Front of the belly is flatter than the back of the hips.
export const frontK = (y) => 1 - 0.15 * smooth(1.07, 0.93, y);
const bustF = (y) => 0.017 * gauss((y - 1.172) / 0.042);
const backF = (y) => 0.017 * gauss((y - 0.872) / 0.055) + 0.006 * gauss((y - 1.2) / 0.06);
export function torsoBump(y, th, loose = 0) {
  const c = Math.cos(th);
  if (c > 0) { let f = bustF(y); if (loose > 0 && y < 1.172) f = lerp(f, bustF(1.172), loose * smooth(0.9, 1.1, y)); return f * Math.pow(c, 2.2); }
  return -backF(y) * Math.pow(-c, 2);
}

// Leg outline (both legs, rest pose) — keeps skirts from cutting through legs.
const thighR = hermite([0, 0.09, 0.18, 0.27, 0.34, 0.38], [0.079, 0.075, 0.066, 0.056, 0.048, 0.045]);
const shinR = hermite([0, 0.06, 0.1, 0.17, 0.25, 0.32, 0.385], [0.046, 0.047, 0.048, 0.043, 0.035, 0.028, 0.025]);
export function legAB(y) {
  const d = BODY.hipY - y, cx = BODY.hipX - d * 0.03;
  const r = d < BODY.thigh ? thighR(Math.max(0, d)) : shinR(d - BODY.thigh);
  return [cx + r, r * 1.05];
}
// Union of torso and legs.
export function hullAB(y) {
  if (y >= 0.88) return torsoAB(y);
  const L = legAB(y);
  if (y < 0.8) return L;
  const T = torsoAB(y);
  return [smax(T[0], L[0], 0.02), smax(T[1], L[1], 0.02)];
}
// "Boxy" envelope used for loose tops: max of the torso over [y, 1.2].
const ENV = (() => {
  const ys = [], a = [], b = [];
  for (let y = 0.8; y <= 1.43; y += 0.005) ys.push(y);
  for (const y of ys) {
    let ma = 0, mb = 0;
    for (let q = y; q <= Math.max(y, 1.2); q += 0.005) { const [x, z] = torsoAB(q); ma = Math.max(ma, x); mb = Math.max(mb, z); }
    a.push(ma); b.push(mb);
  }
  return { fa: hermite(ys, a), fb: hermite(ys, b) };
})();
export function looseAB(y, loose) {
  const [x, z] = hullAB(y);
  if (!loose || y > 1.2) return [x, z];
  return [lerp(x, Math.max(x, ENV.fa(y)), loose), lerp(z, Math.max(z, ENV.fb(y)), loose)];
}

// ---- limb profiles (local space, joint at origin, limb along -y), top -> bottom ----
export const LIMB = {
  thigh: new Profile([[0.05, 0], [0.046, 0.03], [0.035, 0.055], [0.015, 0.072], [-0.02, 0.079], [-0.09, 0.075], [-0.18, 0.066], [-0.27, 0.056], [-0.34, 0.048], [-0.38, 0.045], [-0.4, 0.034], [-0.414, 0]]),
  shin: new Profile([[0.026, 0], [0.021, 0.028], [0.006, 0.043], [-0.04, 0.046], [-0.1, 0.048], [-0.17, 0.043], [-0.25, 0.035], [-0.32, 0.028], [-0.37, 0.025], [-0.39, 0.021], [-0.404, 0]]),
  upper: new Profile([[0.046, 0], [0.043, 0.018], [0.034, 0.032], [0.019, 0.041], [0, 0.043], [-0.05, 0.04], [-0.14, 0.035], [-0.22, 0.031], [-0.255, 0.029], [-0.27, 0.021], [-0.279, 0]]),
  fore: new Profile([[0.022, 0], [0.016, 0.022], [0.004, 0.029], [-0.04, 0.031], [-0.11, 0.027], [-0.18, 0.022], [-0.222, 0.0195], [-0.232, 0.014], [-0.237, 0]]),
  hand: new Profile([[0.012, 0], [0.008, 0.012], [-0.008, 0.019], [-0.035, 0.0235], [-0.06, 0.022], [-0.08, 0.017], [-0.092, 0.009], [-0.097, 0]]),
};

// ---- head ----
export function headPos(phi, theta, s = 1) {
  let x = Math.sin(theta) * Math.sin(phi), y = Math.cos(theta), z = Math.sin(theta) * Math.cos(phi);
  const t = Math.max(0, -y);
  x *= 1 - 0.3 * Math.pow(t, 1.6);
  z *= 1 - 0.1 * t * t;
  y *= 1 + 0.07 * t * t;
  if (z > 0) z *= 0.93; else z *= 1.04;
  if (y > 0) x *= 1 + 0.03 * y;
  const fz = smooth(0.55, 0.95, z / 0.93);
  z += 0.075 * Math.exp(-(x * x) / 0.0081 - ((y + 0.3) ** 2) / 0.03) * fz;            // nose bridge
  z += 0.032 * Math.exp(-(x * x) / 0.0036 - ((y + 0.37) ** 2) / 0.0036) * fz;          // nose tip
  z += 0.014 * Math.exp(-(x * x) / 0.02 - ((y + 0.66) ** 2) / 0.004) * fz;             // lips
  z += 0.02 * Math.exp(-((Math.abs(x) - 0.55) ** 2) / 0.04 - ((y + 0.3) ** 2) / 0.05) * smooth(0.2, 0.6, z); // cheeks
  return [x * HEAD.rx * s, y * HEAD.ry * s, z * HEAD.rz * s];
}
export const FACE = { W: 0.105, H: 0.13125, PX: 1024, PY: 1280 };

// ---- feet & shoe lasts (ankle space: ankle at origin, toes toward +z) ----
const ZH = -0.04, ZT = 0.15;
const LAST = {
  w: { round: [[0, 0.06, 0.2, 0.45, 0.68, 0.85, 0.95, 1], [0.004, 0.02, 0.026, 0.028, 0.037, 0.035, 0.025, 0.004]],
    point: [[0, 0.06, 0.2, 0.45, 0.66, 0.8, 0.93, 1], [0.004, 0.02, 0.026, 0.028, 0.035, 0.026, 0.01, 0.002]],
    square: [[0, 0.06, 0.2, 0.45, 0.68, 0.88, 0.97, 1], [0.004, 0.02, 0.026, 0.028, 0.037, 0.035, 0.031, 0.01]] },
  h: [[0, 0.06, 0.2, 0.4, 0.6, 0.8, 0.94, 1], [0.004, 0.045, 0.062, 0.055, 0.035, 0.024, 0.016, 0.004]],
};
const lastW = Object.fromEntries(Object.entries(LAST.w).map(([k, [s, w]]) => [k, hermite(s, w)]));
const lastH = hermite(LAST.h[0], LAST.h[1]);
export function soleY(s, H = 0, P = 0) {
  const floor = -(BODY.ankleH + H), heel = -BODY.ankleH, ball = floor + P;
  const k = smooth(0.16, 0.66, s);
  return lerp(heel, ball, k) + (s > 0.85 ? (s - 0.85) * 0.03 : 0);
}
export function footInfo(toe = 'round', len = 1) {
  const zt = ZT * len + (toe === 'point' ? 0.022 : 0);
  return { z: (s) => ZH + s * (zt - ZH), w: lastW[toe], h: lastH };
}
// A closed foot-shaped surface. top scales instep height; off thickens it.
export function footShape({ H = 0, P = 0, toe = 'round', off = 0, top = 1, len = 1, nu = 28, nv = 30 } = {}) {
  const F = footInfo(toe, len);
  return surf((th, v) => {
    const s = 0.5 - 0.5 * Math.cos(Math.PI * v);
    const w = F.w(s) + off, h = F.h(s) * top + off * 2, yb = soleY(s, H, P) - off;
    const sn = Math.sin(th), cs = Math.cos(th);
    const x = w * Math.sign(sn) * Math.pow(Math.abs(sn), 0.8);
    const yc = yb + h / 2, y = yc + (h / 2) * Math.sign(cs) * Math.pow(Math.abs(cs), cs < 0 ? 0.25 : 0.9);
    return [x, y, F.z(s), th / (Math.PI * 2) + 0.5, s];
  }, nu, nv, { flip: true });
}

// ---- skin ----
export function skinMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#f6d7c6', roughness: 0.55, sheen: 0.55, sheenRoughness: 0.55, vertexColors: true });
  m.sheenColor.set('#ffd8d0');
  return m;
}
function whiteColors(g) {
  if (!g.attributes.color) { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  return g;
}
const BLUSH = [1, 0.86, 0.86];
const tint = (k) => [lerp(1, BLUSH[0], k) ** 2.2, lerp(1, BLUSH[1], k) ** 2.2, lerp(1, BLUSH[2], k) ** 2.2];

function torsoGeo() {
  const pts = TP.slice().reverse().map((p) => [p[0], p[1]]);
  const prof = new Profile(pts);
  const nu = 64, nv = 64;
  const g = surf((th, v) => {
    const p = prof.at(v), zr = fZall(p.y);
    const c = Math.cos(th);
    return [p.r * Math.sin(th), p.y, p.r * zr * c * (c > 0 ? frontK(p.y) : 1) + torsoBump(p.y, th), 0, 0];
  }, nu, nv, { flip: true });
  // collarbone / shoulder blush
  const pos = g.attributes.position, n = pos.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const k = 0.25 * gauss((Math.abs(x) - 0.12) / 0.04) * gauss((y - 1.29) / 0.03);
    const t = tint(k); c[i * 3] = t[0]; c[i * 3 + 1] = t[1]; c[i * 3 + 2] = t[2];
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function limbGeo(prof, zr, joints) {
  return revolve(prof, {
    nu: 28, nv: 40, xr: 1, zr,
    colorFn: (y) => { let k = 0; for (const [jy, a, w] of joints) k += a * gauss((y - jy) / w); return tint(Math.min(0.6, k)); },
  });
}
export function headGeo() {
  return surf((th, v) => headPos(th, v * Math.PI), 64, 48, { flip: true });
}
export function faceDecalGeo() {
  const g = surf((th, v) => {
    const theta = 0.26 * Math.PI + v * 0.73 * Math.PI, p = headPos(th, theta, 1.0035);
    return [p[0], p[1], p[2], 0.5 + p[0] / (2 * FACE.W), 0.5 + p[1] / (2 * FACE.H)];
  }, 56, 48, { th0: -1.32, thl: 2.64, flip: true });
  return g;
}

const FOOT_CACHE = new Map();
// Bare foot shaped for a given heel height H and platform P.
export function footSkinGeo(H = 0, P = 0) {
  const key = H.toFixed(3) + '|' + P.toFixed(3);
  if (FOOT_CACHE.has(key)) return FOOT_CACHE.get(key);
  const g = footShape({ H, P }), pos = g.attributes.position, c = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) c.set(tint(0.35 * smooth(0.08, 0.15, pos.getZ(i))), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  FOOT_CACHE.set(key, g);
  return g;
}
let SKIN_GEO = null;
function skinGeos() {
  if (SKIN_GEO) return SKIN_GEO;
  const hand = merge([
    revolve(LIMB.hand, { nu: 20, nv: 18, xr: 0.58, zr: 1, colorFn: (y) => tint(0.25 * smooth(-0.05, -0.095, y)) }),
    whiteColors(ball(0.0085, 0.021, 0.0095, 0.002, -0.032, 0.02, 12).rotateX(0.35)),
  ]);
  SKIN_GEO = {
    torso: torsoGeo(),
    neck: whiteColors(revolve(new Profile([[1.44, 0], [1.435, 0.03], [1.41, 0.035], [1.37, 0.036], [1.33, 0.04]]), { nu: 24, nv: 10, dz: () => -0.004 })),
    thigh: limbGeo(LIMB.thigh, 0.95, [[-0.38, 0.35, 0.035]]),
    shin: limbGeo(LIMB.shin, 0.95, [[0.0, 0.35, 0.03]]),
    upper: limbGeo(LIMB.upper, 0.98, [[-0.26, 0.3, 0.03], [0.03, 0.15, 0.03]]),
    fore: limbGeo(LIMB.fore, 0.98, [[0.0, 0.3, 0.025]]),
    hand: whiteColors(hand),
    foot: footSkinGeo(0, 0),
    head: whiteColors(headGeo()),
    ear: whiteColors(ball(0.011, 0.025, 0.016, 0, 0, 0, 14)),
  };
  return SKIN_GEO;
}

// ---- rig ----
export function createRig({ body = true, head = true, skin = null, faceMat = null } = {}) {
  const G = () => new THREE.Group();
  const rig = { root: G(), body: G(), head: G(), skull: G() };
  rig.root.add(rig.body);
  rig.head.position.set(0, BODY.neckY, 0);
  rig.skull.position.set(0, HEAD.cy, HEAD.cz);
  rig.body.add(rig.head); rig.head.add(rig.skull);
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    const sh = G(), el = G(), wr = G(), hip = G(), kn = G(), an = G();
    sh.rotation.order = 'XZY';
    sh.position.set(BODY.shX * sx, BODY.shY, BODY.shZ); el.position.set(0, -BODY.upper, 0); wr.position.set(0, -BODY.fore, 0);
    hip.position.set(BODY.hipX * sx, BODY.hipY, 0); kn.position.set(0, -BODY.thigh, 0); an.position.set(0, -BODY.shin, 0);
    rig.body.add(sh); sh.add(el); el.add(wr); rig.body.add(hip); hip.add(kn); kn.add(an);
    Object.assign(rig, { ['sh' + s]: sh, ['el' + s]: el, ['wr' + s]: wr, ['hip' + s]: hip, ['kn' + s]: kn, ['an' + s]: an });
  }
  rig.skin = {};
  const S = skinGeos(), mat = skin || skinMaterial();
  const add = (key, parent, geo, opts = {}) => {
    const m = new THREE.Mesh(geo, mat);
    if (opts.p) m.position.set(...opts.p);
    if (opts.r) m.rotation.set(...opts.r);
    if (opts.s) m.scale.set(...opts.s);
    parent.add(m); rig.skin[key] = m; return m;
  };
  if (body) {
    add('torso', rig.body, S.torso);
    add('neck', rig.body, S.neck);
    for (const s of ['L', 'R']) {
      const sx = s === 'L' ? 1 : -1;
      add('upper' + s, rig['sh' + s], S.upper);
      add('fore' + s, rig['el' + s], S.fore);
      add('hand' + s, rig['wr' + s], S.hand, { s: [sx, 1, 1] });
      add('thigh' + s, rig['hip' + s], S.thigh);
      add('shin' + s, rig['kn' + s], S.shin);
      add('foot' + s, rig['an' + s], S.foot);
    }
  }
  if (head) {
    add('head', rig.skull, S.head);
    add('earL', rig.skull, S.ear, { p: [0.095, -0.012, -0.012], r: [0, 0.3, 0] });
    add('earR', rig.skull, S.ear, { p: [-0.095, -0.012, -0.012], r: [0, -0.3, 0] });
    if (faceMat) { const f = new THREE.Mesh(faceDecalGeo(), faceMat); f.renderOrder = 1; rig.skull.add(f); rig.face = f; }
  }
  rig.mat = mat;
  rig.cur = {}; // smoothed joint angles
  return rig;
}

// ---- poses: joint -> [x, y, z] (shoulders use XZY order) ----
const P0 = {
  body: [0, 0, 0], head: [0.03, 0, 0.05],
  shL: [0.05, 0, 0.12], shR: [0.05, 0, -0.12], elL: [-0.22, 0, 0], elR: [-0.22, 0, 0], wrL: [0, 0, -0.06], wrR: [0, 0, 0.06],
  hipL: [0, 0, -0.03], hipR: [0, 0, 0.03], knL: [0, 0, 0], knR: [0, 0, 0], anL: [0, 0, 0], anR: [0, 0, 0],
};
const P = (o) => ({ ...P0, ...o });
export const POSES = [
  { id: 'stand', name: '自然站姿', j: P({}) },
  { id: 'hip', name: '叉腰', j: P({ shL: [0.25, -1.35, 0.72], shR: [0.25, 1.35, -0.72], elL: [-1.9, 0, 0], elR: [-1.9, 0, 0], wrL: [0, 0, 0.2], wrR: [0, 0, -0.2], head: [0.02, 0.12, -0.07], hipL: [0, 0, 0.02], hipR: [0, 0, 0.07], body: [0, 0, 0.02] }) },
  { id: 'wave', name: '打招呼', j: P({ shR: [0, 0.4, -2.55], elR: [-0.95, 0, 0], wrR: [0, 0, 0.2], head: [0.02, -0.1, -0.1], hipR: [0, 0, 0.06], knL: [0.05, 0, 0] }) },
  { id: 'walk', name: '走秀', j: P({ hipL: [-0.2, 0, -0.04], knL: [0.14, 0, 0], hipR: [0.12, 0, 0.02], knR: [0.06, 0, 0], shL: [0.18, 0, 0.12], shR: [-0.2, 0, -0.12], body: [0, 0.08, 0], head: [0, -0.1, 0.02] }) },
  { id: 'cute', name: '可愛', j: P({ shL: [-0.35, -0.55, 0.08], shR: [-0.35, 0.55, -0.08], elL: [-1.05, 0, 0], elR: [-1.05, 0, 0], head: [0.05, 0.05, 0.16], hipL: [0, 0, -0.07], hipR: [0, 0, 0.07], knL: [0.18, 0, 0], body: [0, 0, -0.02] }) },
  { id: 'heart', name: '比愛心', j: P({ shL: [0, -0.9, 2.65], shR: [0, 0.9, -2.65], elL: [-1.7, 0, 0], elR: [-1.7, 0, 0], head: [0.06, 0, 0.08] }) },
  { id: 'think', name: '托腮', j: P({ shR: [-0.75, 0.9, -0.18], elR: [-2.35, 0, 0], wrR: [0.3, 0, 0], shL: [-0.2, -0.9, 0.35], elL: [-1.55, 0, 0], head: [0.06, -0.12, -0.12], hipL: [0, 0, 0.03] }) },
];
export const POSE = Object.fromEntries(POSES.map((p) => [p.id, p]));

// Ease every joint toward the target pose and add a little breathing.
export function animateRig(rig, poseId, t, dt) {
  const tgt = (POSE[poseId] || POSES[0]).j, k = 1 - Math.exp(-dt * 7), lk = rig.legK ?? 1;
  for (const key of Object.keys(P0)) {
    const g = rig[key]; if (!g) continue;
    const cur = rig.cur[key] || (rig.cur[key] = [...tgt[key]]);
    for (let a = 0; a < 3; a++) cur[a] += (tgt[key][a] - cur[a]) * k;
    let [x, y, z] = cur;
    if (lk !== 1 && (key[0] === 'h' && key[1] === 'i' || key[0] === 'k')) { const b = P0[key]; x = b[0] + (x - b[0]) * lk; z = b[2] + (z - b[2]) * lk; }
    if (key === 'head') { x += 0.012 * Math.sin(t * 0.9 + 1); z += 0.012 * Math.sin(t * 0.55); }
    if (key === 'shL') z += 0.012 * Math.sin(t * 1.7);
    if (key === 'shR') z -= 0.012 * Math.sin(t * 1.7);
    if (key === 'body') z += 0.006 * Math.sin(t * 0.8);
    g.rotation.set(x, y, z);
  }
}
export function snapPose(rig, poseId) { rig.cur = {}; animateRig(rig, poseId, 0, 10); }
export { clamp };
