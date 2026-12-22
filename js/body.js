// The doll: the skinned figure and its rig, the body surface the garments wrap, the feet and the poses.
// The mesh, joints and garment tables come from js/doll_data.js and assets/doll.bin (proto3d/make_game_doll_v2.py).
// Garments are authored in "design" heights, the old body's landmarks; HY maps them to the doll's heights.
import * as THREE from 'three';
import { hermite, smooth, lerp, clamp } from './util.js';
import { Profile, surf } from './geo.js';
import { JOINTS, LIMB as LIMB_ROWS, HEAD as HEAD_FIT, LOBE as LOBE_FIT, FACE as FACE_FIT, HY_D, HY_G, WAIST_G, BUST_G } from './doll_data.js';
import { DOLL, TAB, skinToneTexture } from './doll.js';

const J = JOINTS;
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
export const BODY = {
  hipX: J['UpperLeg.L'][0], hipY: J['UpperLeg.L'][1], hipZ: J['UpperLeg.L'][2],
  thigh: dist(J['UpperLeg.L'], J['LowerLeg.L']), shin: dist(J['LowerLeg.L'], J['Foot.L']), ankleH: J['Foot.L'][1],
  shX: J['UpperArm.L'][0], shY: J['UpperArm.L'][1], shZ: J['UpperArm.L'][2],
  upper: dist(J['UpperArm.L'], J['LowerArm.L']), fore: dist(J['LowerArm.L'], J['Hand.L']),
  neckY: J.Head[1], waistY: WAIST_G, bustY: BUST_G,
};
export const HEAD = HEAD_FIT;                 // skull ellipsoid about the head joint: rx, ry, rz, cy, cz
export const LOBE = LOBE_FIT;                 // ear lobe, in skull space
export const FACE = { W: FACE_FIT.W, H: FACE_FIT.H, CY: FACE_FIT.CY, PX: FACE_FIT.PX, PY: FACE_FIT.PY };
// Limb profiles in bone space: [distance along the bone from its top joint, radius], top -> bottom (limb along -y).
export const LIMB = {
  thigh: new Profile(LIMB_ROWS.thigh), shin: new Profile(LIMB_ROWS.shin),
  upper: new Profile(LIMB_ROWS.upper), fore: new Profile(LIMB_ROWS.fore),
};

// ---- height remap: design heights (garments) -> the doll's game heights ----
export function HY(y) {
  const D = HY_D, G = HY_G, n = D.length;
  if (y >= D[n - 1]) return G[n - 1] + (y - D[n - 1]);
  for (let i = 1; i < n; i++) if (y <= D[i]) return lerp(G[i - 1], G[i], (y - D[i - 1]) / (D[i] - D[i - 1]));
  return G[0] + (y - D[0]);
}
export function HYinv(g) {
  const D = HY_D, G = HY_G, n = G.length;
  if (g >= G[n - 1]) return D[n - 1] + (g - G[n - 1]);
  for (let i = 1; i < n; i++) if (g <= G[i]) return lerp(D[i - 1], D[i], (g - G[i - 1]) / (G[i] - G[i - 1]));
  return D[0] + (g - G[0]);
}
// d(game height) / d(design height) at a design height (used to keep normals right after a warp).
export function HYslope(y) {
  const D = HY_D, G = HY_G, n = D.length;
  if (y >= D[n - 1]) return 1;
  for (let i = 1; i < n; i++) if (y <= D[i]) return (G[i] - G[i - 1]) / (D[i] - D[i - 1]);
  return (G[1] - G[0]) / (D[1] - D[0]);
}

// ---- body surface: radius about the vertical axis through the origin at a design height and angle
// (phi 0 = front, +z; x = r sin phi). loose (0..1) blends toward the widest the body is from that height up to 1.2 m.
const TWO_PI = Math.PI * 2;
export function bodyRho(y, phi, loose = 0) {
  const { NY, NP, Y0, DY, T, E } = TAB;
  const f = clamp((y - Y0) / DY, 0, NY - 1.0001), i = Math.floor(f), k = f - i;
  const p = (((phi % TWO_PI) + TWO_PI) % TWO_PI) / TWO_PI * NP;
  const j = Math.floor(p), m = p - j, j1 = (j + 1) % NP;
  const o0 = i * NP, o1 = o0 + NP;
  const at = (A) => lerp(lerp(A[o0 + j], A[o0 + j1], m), lerp(A[o1 + j], A[o1 + j1], m), k);
  const r = at(T);
  return loose > 0 ? lerp(r, at(E), clamp(loose, 0, 1)) : r;
}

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

// ---- skin: the doll's texture (its painted base layer keeps its colour), recoloured to the skin tone ----
export const DEFAULT_SKIN = '#f6d7c6';
export function skinMaterial(hex = DEFAULT_SKIN) {
  const m = new THREE.MeshPhysicalMaterial({ map: skinToneTexture(hex), roughness: 0.55, sheen: 0.55, sheenRoughness: 0.55 });
  m.sheenColor.set('#ffd8d0');
  return m;
}
export function footMaterial(hex = DEFAULT_SKIN) {
  const m = new THREE.MeshPhysicalMaterial({ color: hex, vertexColors: true, roughness: 0.55, sheen: 0.55, sheenRoughness: 0.55 });
  m.sheenColor.set('#ffd8d0');
  return m;
}
// Changes the skin tone of a rig (its body skin and feet).
export function setSkinTone(rig, hex) {
  if (rig.mat && rig.mat.map !== undefined) { rig.mat.map = skinToneTexture(hex); rig.mat.needsUpdate = true; }
  if (rig.footMat) rig.footMat.color.set(hex);
}

const BLUSH = [1, 0.86, 0.86];
const tint = (k) => [lerp(1, BLUSH[0], k) ** 2.2, lerp(1, BLUSH[1], k) ** 2.2, lerp(1, BLUSH[2], k) ** 2.2];
const FOOT_CACHE = new Map();
// Bare foot shaped for a given heel height H and platform P (the doll's own feet are cut from its mesh).
export function footSkinGeo(H = 0, P = 0) {
  const key = H.toFixed(3) + '|' + P.toFixed(3);
  if (FOOT_CACHE.has(key)) return FOOT_CACHE.get(key);
  const g = footShape({ H, P }), pos = g.attributes.position, c = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) c.set(tint(0.35 * smooth(0.08, 0.15, pos.getZ(i))), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  FOOT_CACHE.set(key, g);
  return g;
}

// ---- rig: 14 bones at the doll's joints. Rest (zero rotation) is arms and legs straight down.
// The skin is bound in the exported A-pose; the bind then rests the bones, so the poses below are absolute angles.
const DOWN = new THREE.Vector3(0, -1, 0), _v = new THREE.Vector3();
function dirQuat(p, c) { return new THREE.Quaternion().setFromUnitVectors(DOWN, _v.set(c[0] - p[0], c[1] - p[1], c[2] - p[2]).normalize()); }
// Bind rotation of each bone, relative to its parent, from the exported joints.
function bindQuats() {
  const Q = {};
  for (const s of ['L', 'R']) {
    const qSh = dirQuat(J['UpperArm.' + s], J['LowerArm.' + s]);
    const qEl = dirQuat(J['LowerArm.' + s], J['Hand.' + s]);
    const qWr = dirQuat(J['Hand.' + s], J['Middle1.' + s]);
    const qHip = dirQuat(J['UpperLeg.' + s], J['LowerLeg.' + s]);
    const qKn = dirQuat(J['LowerLeg.' + s], J['Foot.' + s]);
    Q['sh' + s] = qSh;
    Q['el' + s] = qSh.clone().invert().multiply(qEl);
    Q['wr' + s] = qEl.clone().invert().multiply(qWr);
    Q['hip' + s] = qHip;
    Q['kn' + s] = qHip.clone().invert().multiply(qKn);
  }
  return Q;
}
// The head's triangles (every vertex moved only by the head bone): the head alone, for the hairstyle pictures.
function headGeometry() {
  if (DOLL.headGeo) return DOLL.headGeo;
  const si = DOLL.skin.getAttribute('skinIndex'), sw = DOLL.skin.getAttribute('skinWeight');
  const idx = DOLL.skin.index.array, keep = [], hb = DOLL.bones.indexOf('head');
  const onHead = (v) => si.getX(v) === hb && sw.getX(v) > 0.999;
  for (let t = 0; t < idx.length; t += 3) if (onHead(idx[t]) && onHead(idx[t + 1]) && onHead(idx[t + 2])) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(DOLL.skin.attributes)) g.setAttribute(name, a);
  g.setIndex(keep);
  DOLL.headGeo = g;
  return g;
}
export function createRig({ body = true, head = true, skin = null, faceMat = null, feet = true } = {}) {
  const G = () => new THREE.Group();
  const rig = { root: G(), body: G(), head: G(), skull: G(), meshes: [], skin: {}, legK: 1, cur: {} };
  rig.root.add(rig.body);
  rig.head.position.set(...J.Head);
  rig.skull.position.set(0, HEAD.cy, HEAD.cz);
  rig.body.add(rig.head); rig.head.add(rig.skull);
  for (const s of ['L', 'R']) {
    const sh = G(), el = G(), wr = G(), hip = G(), kn = G(), an = G();
    sh.rotation.order = 'XZY';
    sh.position.set(...J['UpperArm.' + s]); el.position.set(0, -BODY.upper, 0); wr.position.set(0, -BODY.fore, 0);
    hip.position.set(...J['UpperLeg.' + s]); kn.position.set(0, -BODY.thigh, 0); an.position.set(0, -BODY.shin, 0);
    rig.body.add(sh); sh.add(el); el.add(wr); rig.body.add(hip); hip.add(kn); kn.add(an);
    Object.assign(rig, { ['sh' + s]: sh, ['el' + s]: el, ['wr' + s]: wr, ['hip' + s]: hip, ['kn' + s]: kn, ['an' + s]: an });
  }
  rig.bones = [rig.body, rig.head, rig.shL, rig.elL, rig.wrL, rig.hipL, rig.knL, rig.anL, rig.shR, rig.elR, rig.wrR, rig.hipR, rig.knR, rig.anR];
  rig.bindQ = bindQuats();
  rig.mat = skin || skinMaterial();
  rig.footMat = footMaterial();
  if (DOLL.ready && (body || head)) {
    const m = new THREE.SkinnedMesh(body ? DOLL.skin : headGeometry(), rig.mat);
    m.frustumCulled = false; rig.root.add(m); rig.meshes.push(m); rig.skinMesh = m;
    if (head && faceMat) {
      const f = new THREE.SkinnedMesh(DOLL.face, faceMat);
      f.frustumCulled = false; f.renderOrder = 1; rig.root.add(f); rig.meshes.push(f); rig.face = f;
    }
    if (body && feet) {
      for (const [key, bone] of [['footL', rig.anL], ['footR', rig.anR]]) {
        const f = new THREE.Mesh(footSkinGeo(0, 0), rig.footMat);
        bone.add(f); rig.skin[key] = f;
      }
    }
    bindRig(rig);
  }
  return rig;
}
// Binds the skin: the bones take their exported A-pose for the bind, then rest. Attached bind mode (three.js)
// keeps the bind correct when the rig's root moves afterwards (heel lift), so only the first bind is needed.
export function bindRig(rig) {
  if (!rig.meshes.length) return;
  for (const [name, q] of Object.entries(rig.bindQ)) rig[name].quaternion.copy(q);
  rig.root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(rig.bones);
  for (const m of rig.meshes) m.bind(skel);
  for (const b of rig.bones) b.quaternion.identity();
  rig.root.updateMatrixWorld(true);
  rig.skeleton = skel;
}

// ---- poses: joint -> [x, y, z] (shoulders use XZY order); zero is arms and legs straight down ----
const P0 = {
  body: [0, 0, 0], head: [0.03, 0, 0.05],
  shL: [0.05, 0, 0.2], shR: [0.05, 0, -0.2], elL: [-0.22, 0, 0], elR: [-0.22, 0, 0], wrL: [0, 0, -0.06], wrR: [0, 0, 0.06],
  hipL: [0, 0, -0.03], hipR: [0, 0, 0.03], knL: [0, 0, 0], knR: [0, 0, 0], anL: [0, 0, 0], anR: [0, 0, 0],
};
const P = (o) => ({ ...P0, ...o });
export const POSES = [
  { id: 'stand', name: '自然站姿', j: P({}) },
  { id: 'hip', name: '叉腰', j: P({ shL: [0.25, -1.35, 0.72], shR: [0.25, 1.35, -0.72], elL: [-1.9, 0, 0], elR: [-1.9, 0, 0], wrL: [0, 0, 0.2], wrR: [0, 0, -0.2], head: [0.02, 0.12, -0.07], hipL: [0, 0, 0.02], hipR: [0, 0, 0.07], body: [0, 0, 0.02] }) },
  { id: 'wave', name: '打招呼', j: P({ shR: [0, 0.4, -2.55], elR: [-0.95, 0, 0], wrR: [0, 0, 0.2], head: [0.02, -0.1, -0.1], hipR: [0, 0, 0.06], knL: [0.05, 0, 0] }) },
  { id: 'walk', name: '走秀', j: P({ hipL: [-0.2, 0, -0.04], knL: [0.14, 0, 0], hipR: [0.12, 0, 0.02], knR: [0.06, 0, 0], shL: [0.18, 0, 0.2], shR: [-0.2, 0, -0.2], body: [0, 0.08, 0], head: [0, -0.1, 0.02] }) },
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
