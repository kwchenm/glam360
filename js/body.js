// The doll: body measurements, surface functions used by garments, the rig and its poses.
import * as THREE from 'three';
import { ASSET } from './assets.js';
import { RIG, HEAD_C, warpFoot } from './chibi.js';
import { warpGeometry } from './warp.js';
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
  if (y >= 0.9) return torsoAB(y);
  const L = legAB(y);
  if (y < 0.8) return L;
  // the legs fade out above the hip: a step here would break the lighting on trousers
  const T = torsoAB(y), w = smooth(0.855, 0.9, y);
  return [lerp(smax(T[0], L[0], 0.02), T[0], w), lerp(smax(T[1], L[1], 0.02), T[1], w)];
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
    // the ends close to a rounded point, or the foot shows through the tip of the shoe
    const k = Math.min(1, Math.sqrt(Math.min(s, 1 - s) / 0.012));
    const w = (F.w(s) + off) * k, h0 = F.h(s) * top + off * 2, h = h0 * k, yb = soleY(s, H, P) - off;
    const sn = Math.sin(th), cs = Math.cos(th);
    const x = w * Math.sign(sn) * Math.pow(Math.abs(sn), 0.8);
    const yc = yb + h0 / 2, y = yc + (h / 2) * Math.sign(cs) * Math.pow(Math.abs(cs), cs < 0 ? 0.25 : 0.9);
    return [x, y, F.z(s), th / (Math.PI * 2) + 0.5, s];
  }, nu, nv, { flip: true });
}

// ---- skin ----
export function skinMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#f6d7c6', roughness: 0.55, sheen: 0.55, sheenRoughness: 0.55, vertexColors: true });
  m.sheenColor.set('#ffd8d0');
  m.onBeforeCompile = baseLayerShader;
  return m;
}

// The doll always wears a one-piece (strapless top and shorts), in their own colour whatever the skin
// tone. `base` holds 1 + distance inside their edge (absent, so 0, on head and feet).
const BASE_COLORS = { uBase: { value: new THREE.Color('#c3d6f7') }, uTrim: { value: new THREE.Color('#ffffff') } };
function baseLayerShader(shader) {
  Object.assign(shader.uniforms, BASE_COLORS);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float base;\nvarying float vBase;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBase = base - 1.0;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 uBase;\nuniform vec3 uTrim;\nvarying float vBase;')
    .replace('#include <color_fragment>', `#include <color_fragment>
  {
    float aa = max(fwidth(vBase), 1e-5);
    float cover = clamp(0.5 + vBase / aa, 0.0, 1.0);
    float inner = clamp(0.5 + (vBase - 0.0045) / aa, 0.0, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(uTrim, uBase, inner), cover);
  }`);
}
// How far inside the base layer each vertex of the body lies (rest pose, metres).
function baseLayer(d, bones) {
  const n = d.pos.length / 3, out = new Float32Array(n);
  const arm = bones.map((b) => /^(sh|el|wr)/.test(b));
  for (let i = 0; i < n; i++) {
    const x = Math.abs(d.pos[i * 3]), y = d.pos[i * 3 + 1], z = d.pos[i * 3 + 2];
    let armW = 0;
    for (let k = 0; k < 4; k++) if (arm[d.si[i * 4 + k]]) armW += d.sw[i * 4 + k] / 255;
    const scoop = z > 0 ? 0.022 : 0.006, top = 0.627 - scoop * Math.max(0, 1 - (x / 0.065) ** 2);
    const legs = y - 0.318;
    out[i] = 1 + Math.min(legs, top - y, (0.4 - armW) * 0.08);
  }
  return new THREE.BufferAttribute(out, 1);
}
function whiteColors(g) {
  if (!g.attributes.color) { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  return g;
}
const BLUSH = [1, 0.86, 0.86];
const tint = (k) => [lerp(1, BLUSH[0], k) ** 2.2, lerp(1, BLUSH[1], k) ** 2.2, lerp(1, BLUSH[2], k) ** 2.2];

// ---- the chibi skin (built in Blender, see assets.js) ----
const attr = (T, a, n, norm = false) => new THREE.BufferAttribute(a, n, norm);
let SKIN_GEO = null;
function skinGeos() {
  if (SKIN_GEO) return SKIN_GEO;
  const { body, head } = ASSET.skin;
  const base = (d) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', attr(Float32Array, d.pos, 3));
    g.setAttribute('normal', attr(Int8Array, d.nor, 3, true));
    g.setAttribute('color', attr(Uint8Array, d.col, 3, true));
    g.setIndex(attr(Uint16Array, d.idx, 1));
    return g;
  };
  const bg = base(body);
  bg.setAttribute('base', baseLayer(body, ASSET.skin.bones));
  bg.setAttribute('skinIndex', attr(Uint8Array, body.si, 4));
  bg.setAttribute('skinWeight', attr(Uint8Array, body.sw, 4, true));
  const hg = base(head);
  hg.setAttribute('uv', attr(Float32Array, head.uv, 2));
  // the first triangles carry the face picture, the rest are plain skin
  hg.addGroup(0, head.front, 1);
  hg.addGroup(head.front, head.idx.length - head.front, 0);
  return (SKIN_GEO = { body: bg, head: hg });
}

const FOOT_CACHE = new Map();
// Bare foot on the design body for a given heel height H and platform P.
export function footSkinGeo(H = 0, P = 0) {
  const key = H.toFixed(3) + '|' + P.toFixed(3);
  if (FOOT_CACHE.has(key)) return FOOT_CACHE.get(key);
  const g = footShape({ H, P }), pos = g.attributes.position, c = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) c.set(tint(0.35 * smooth(0.08, 0.15, pos.getZ(i))), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  FOOT_CACHE.set(key, g);
  return g;
}

// A short round ankle that joins a foot to the leg above it (ankle space, chibi size).
export function ankleStub(r = 0.0338) {
  const g = new THREE.CylinderGeometry(r, r - 0.003, 0.056, 24, 1, true);
  g.scale(1, 1, 1.03); g.translate(0, -0.02, 0);
  return g;
}
const FEET = new Map();
// Bare foot on the chibi for a given heel height H and platform P.
export function chibiFootGeo(H = 0, P = 0) {
  const key = H.toFixed(3) + '|' + P.toFixed(3);
  if (!FEET.has(key)) { const g = footSkinGeo(H, P).clone(); warpGeometry(g, warpFoot); FEET.set(key, merge([g, whiteColors(ankleStub())])); }
  return FEET.get(key);
}

// ---- rig ----
export function createRig({ body = true, head = true, skin = null, faceMat = null } = {}) {
  const G = () => new THREE.Group();
  const rig = { root: G(), body: G(), head: G(), skull: G() };
  rig.root.add(rig.body);
  rig.head.position.set(0, RIG.neckY, 0);
  rig.skull.position.set(0, HEAD_C.y - RIG.neckY, HEAD_C.z);
  rig.body.add(rig.head); rig.head.add(rig.skull);
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    const sh = G(), el = G(), wr = G(), hip = G(), kn = G(), an = G();
    sh.rotation.order = 'XZY';
    sh.position.set(RIG.shX * sx, RIG.shY, RIG.shZ); el.position.set(0, -RIG.upper, 0); wr.position.set(0, -RIG.fore, 0);
    hip.position.set(RIG.hipX * sx, RIG.hipY, 0); kn.position.set(0, -RIG.thigh, 0); an.position.set(0, -RIG.shin, 0);
    rig.body.add(sh); sh.add(el); el.add(wr); rig.body.add(hip); hip.add(kn); kn.add(an);
    Object.assign(rig, { ['sh' + s]: sh, ['el' + s]: el, ['wr' + s]: wr, ['hip' + s]: hip, ['kn' + s]: kn, ['an' + s]: an });
  }
  rig.skin = {};
  const mat = skin || skinMaterial();
  if (body) {
    const mesh = new THREE.SkinnedMesh(skinGeos().body, mat);
    mesh.frustumCulled = false;
    rig.root.add(mesh); rig.skin.body = mesh;
    // The mesh was modelled with the arms lifted: bind it in that pose.
    const A = ASSET.skin.armA;
    rig.shL.rotation.z = A; rig.shR.rotation.z = -A;
    rig.root.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(ASSET.skin.bones.map((n) => rig[n])), mesh.matrixWorld);
    rig.shL.rotation.z = 0; rig.shR.rotation.z = 0;
    for (const s of ['L', 'R']) {
      const f = new THREE.Mesh(chibiFootGeo(0, 0), mat);
      rig['an' + s].add(f); rig.skin['foot' + s] = f;
    }
  }
  if (head) {
    // without a face material the groups are ignored and the whole head is plain skin
    const m = new THREE.Mesh(skinGeos().head, faceMat ? [mat, faceMat] : mat);
    rig.skull.add(m); rig.skin.head = m;
  }
  // the little heart between her hands in the 比愛心 pose
  if (body) { rig.heart = new THREE.Mesh(heartGeo(), HEART_MAT); rig.heart.position.set(0, 0.708, 0.238); rig.heart.visible = false; rig.body.add(rig.heart); }
  rig.mat = mat;
  rig.cur = {}; // smoothed joint angles
  return rig;
}

const HEART_MAT = new THREE.MeshPhysicalMaterial({ color: '#ff4f86', roughness: 0.25, clearcoat: 1, emissive: '#70102c', emissiveIntensity: 0.35 });
let HEART = null;
function heartGeo() {
  if (HEART) return HEART;
  const s = new THREE.Shape(), r = 0.052;
  s.moveTo(0, -r * 0.9);
  s.bezierCurveTo(-r * 1.3, r * 0.1, -r * 0.6, r, 0, r * 0.35);
  s.bezierCurveTo(r * 0.6, r, r * 1.3, r * 0.1, 0, -r * 0.9);
  HEART = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 4, curveSegments: 24 });
  HEART.translate(0, 0, -0.004);
  return HEART;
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
  { id: 'wave', name: '打招呼', j: P({ shR: [0.61, -1.51, -1.81], elR: [-0.99, 0, 0], wrR: [0, 0, 0.2], head: [0.02, -0.1, -0.1], hipR: [0, 0, 0.06], knL: [0.05, 0, 0] }) },
  { id: 'walk', name: '走秀', j: P({ hipL: [-0.2, 0, -0.04], knL: [0.14, 0, 0], hipR: [0.12, 0, 0.02], knR: [0.06, 0, 0], shL: [0.18, 0, 0.12], shR: [-0.2, 0, -0.12], body: [0, 0.08, 0], head: [0, -0.1, 0.02] }) },
  // hands under the cheeks, like a flower
  { id: 'cute', name: '可愛', j: P({ shL: [-1.91, -1.09, 0.24], shR: [-1.91, 1.09, -0.24], elL: [-0.64, 0, 0], elR: [-0.64, 0, 0], head: [0.05, 0.05, 0.12], hipL: [0, 0, -0.07], hipR: [0, 0, 0.07], knL: [0.18, 0, 0], body: [0, 0, -0.02] }) },
  { id: 'heart', name: '比愛心', j: P({ shL: [-1.13, -1.14, 0.23], shR: [-1.13, 1.14, -0.23], elL: [-1.35, 0, 0], elR: [-1.35, 0, 0], head: [0.06, 0, 0.1] }) },
  { id: 'think', name: '托腮', j: P({ shR: [-1.5, 0.06, 0.05], elR: [-1.25, 0, 0], wrR: [0.3, 0, 0], shL: [0.25, -1.35, 0.72], elL: [-1.9, 0, 0], wrL: [0, 0, 0.2], head: [0.06, -0.08, -0.1], hipL: [0, 0, 0.03] }) },
];
export const POSE = Object.fromEntries(POSES.map((p) => [p.id, p]));

// Ease every joint toward the target pose and add a little breathing.
export function animateRig(rig, poseId, t, dt) {
  const tgt = (POSE[poseId] || POSES[0]).j, k = 1 - Math.exp(-dt * 7), lk = rig.legK ?? 1;
  if (rig.heart) {
    rig.heart.visible = poseId === 'heart';
    rig.heartK = rig.heart.visible ? Math.min(1, (rig.heartK || 0) + dt * 3) : 0;
    rig.heart.scale.setScalar(rig.heartK * (1 + 0.05 * Math.sin(t * 5)));
  }
  for (const key of Object.keys(P0)) {
    const g = rig[key]; if (!g) continue;
    const cur = rig.cur[key] || (rig.cur[key] = [...tgt[key]]);
    for (let a = 0; a < 3; a++) cur[a] += (tgt[key][a] - cur[a]) * k;
    let [x, y, z] = cur;
    if (key === 'shL' || key === 'shR') {
      const s = key === 'shL' ? 1 : -1, el = (rig.cur[key === 'shL' ? 'elL' : 'elR'] || [0])[0];
      if (s * z > -0.05 && s * z < 0.8 && el > -0.6 && x > -0.3) z = s * Math.max(s * z, rig.armOut ?? 0.2);
    }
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
