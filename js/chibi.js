// The chibi doll's proportions, and the warp that carries everything modelled for
// the design figure (clothes, hair, accessories) onto it. Pure maths: no imports,
// so the Blender export script can read the same tables as the game.
//
// "Design" space is the figure the garment code was written for (BODY in body.js).
// "Chibi" space is the doll on screen. A point keeps its distance from the body
// surface (compressed when large) while the body underneath changes shape.

// ---- the chibi skeleton (metres) ----
export const RIG = {
  hipY: 0.38, hipX: 0.085, thigh: 0.145, shin: 0.16, ankleH: 0.075,
  shY: 0.695, shX: 0.129, shZ: -0.006, upper: 0.15, fore: 0.135,
  neckY: 0.8, waistY: 0.51,
};
export const HEAD_C = { y: 1.085, z: 0.012 };       // centre of the head, rest pose
export const NECK_TOP = 0.87;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Piecewise-linear table lookup: rows [x, v1, v2, ...] with x ascending.
export function table(rows, x, col = 1) {
  const n = rows.length;
  if (x <= rows[0][0]) return rows[0][col];
  if (x >= rows[n - 1][0]) return rows[n - 1][col];
  let i = 0;
  while (x > rows[i + 1][0]) i++;
  const a = rows[i], b = rows[i + 1], k = (x - a[0]) / (b[0] - a[0]);
  return a[col] + (b[col] - a[col]) * k;
}

// ---- heights: design y -> chibi y ----
const HMAP = [[0, 0], [0.075, 0.075], [0.46, 0.235], [0.78, 0.335], [0.84, 0.38], [0.89, 0.42], [1.035, 0.51],
  [1.172, 0.605], [1.27, 0.695], [1.33, 0.75], [1.385, 0.8], [1.6, 1.0]];
export function mapY(y) {
  if (y < 0) return y;
  const n = HMAP.length;
  if (y > HMAP[n - 1][0]) return HMAP[n - 1][1] + (y - HMAP[n - 1][0]) * 0.93;
  return table(HMAP, y);
}

// ---- chibi torso: [y, half width, half depth front, half depth back] ----
export const TORSO = [
  [0.315, 0.010, 0.010, 0.010], [0.33, 0.062, 0.050, 0.055], [0.352, 0.108, 0.082, 0.094],
  [0.38, 0.132, 0.090, 0.108], [0.42, 0.136, 0.094, 0.108], [0.465, 0.128, 0.094, 0.098],
  [0.51, 0.119, 0.092, 0.092], [0.56, 0.117, 0.092, 0.091], [0.605, 0.119, 0.092, 0.091],
  [0.65, 0.124, 0.094, 0.092], [0.695, 0.119, 0.086, 0.086], [0.725, 0.104, 0.076, 0.078],
  [0.75, 0.080, 0.066, 0.066], [0.77, 0.063, 0.058, 0.058], [0.80, 0.055, 0.052, 0.052],
  [0.87, 0.052, 0.050, 0.050],
];
// Polar radius of the chibi torso at height y; phi 0 is the front.
export function torsoR(y, phi) {
  const a = table(TORSO, y, 1), c = Math.cos(phi), s = Math.sin(phi);
  const b = table(TORSO, y, c > 0 ? 2 : 3);
  return 1 / Math.sqrt((s / a) ** 2 + (c / b) ** 2);
}

// Legs: [distance down from the hip, radius]. Both legs are straight at x = +-hipX.
export const THIGH = [[-0.052, 0.004], [-0.04, 0.038], [-0.02, 0.058], [0, 0.064], [0.04, 0.063], [0.09, 0.057], [0.145, 0.051]];
export const SHIN = [[0, 0.051], [0.03, 0.05], [0.065, 0.049], [0.105, 0.043], [0.14, 0.037], [0.16, 0.0355], [0.176, 0.034], [0.186, 0.004]];
// Arms: [distance from the joint, radius].
export const UPPER = [[-0.033, 0.002], [-0.028, 0.017], [-0.019, 0.028], [-0.007, 0.0355], [0.01, 0.039], [0.035, 0.038], [0.09, 0.035], [0.15, 0.032]];
export const FORE = [[0, 0.032], [0.04, 0.032], [0.08, 0.029], [0.115, 0.026], [0.135, 0.025], [0.147, 0.004]];

// Union of torso and both legs, seen from the body's axis (for skirts below the hips).
function legHullR(y, phi) {
  const d = RIG.hipY - y;
  const r = d <= RIG.thigh ? table(THIGH, d) : table(SHIN, d - RIG.thigh);
  const c = Math.abs(Math.cos(phi)), s = Math.abs(Math.sin(phi)), rz = r * 1.04;
  // the outline of the two legs together: flat between them, round outside
  if (c > 1e-6 && (rz / c) * s <= RIG.hipX) return rz / c;
  const h = RIG.hipX, A = (s / r) ** 2 + (c / rz) ** 2, B = s * h / (r * r);
  return (B + Math.sqrt(Math.max(0, B * B - A * ((h / r) ** 2 - 1)))) / A;
}
const smax = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + h * h * k * 0.25; };
export function bodyR(y, phi) {
  const T = torsoR(y, phi);
  // a wide blend, so trousers round over the hips without a ledge
  return y >= RIG.hipY + 0.052 ? T : smax(T, legHullR(y, phi), 0.008 + 0.022 * smooth(RIG.hipY + 0.052, RIG.hipY + 0.02, y));
}

// How much of a garment's distance from the body survives: all of the first 2 cm
// (so fitted pieces stay fitted), less of what flares out beyond that.
const give = (e, k) => (e <= 0.02 ? e : 0.02 + (e - 0.02) * k);

// ---- body-bone garments ----
// designR(y, phi) is the design body radius (garments.bodyRho), injected so this file stays pure.
// Hanging cloth (skirts, coats) rests on the widest point above it, not on the narrowing legs.
const NY = 208, NP = 96, LUTS = new Map();
// Running maximum of f from the top down, tabulated once per surface and read bilinearly.
function envelope(f, top) {
  let t = LUTS.get(f);
  if (t) return t;
  t = new Float32Array((NY + 1) * (NP + 1));
  for (let j = 0; j <= NP; j++) {
    const phi = -Math.PI + (2 * Math.PI * j) / NP;
    let m = 0;
    for (let i = NY; i >= 0; i--) { m = Math.max(m, f((top * i) / NY, phi)); t[i * (NP + 1) + j] = m; }
  }
  LUTS.set(f, t);
  return t;
}
function widest(f, y, top, phi) {
  const here = f(y, phi);
  if (y >= top) return here;
  const t = envelope(f, top);
  const fy = clamp((y / top) * NY, 0, NY - 1e-6), fp = clamp(((phi + Math.PI) / (2 * Math.PI)) * NP, 0, NP - 1e-6);
  const i = Math.floor(fy), j = Math.floor(fp), a = fy - i, b = fp - j, W = NP + 1;
  const above = lerp(lerp(t[i * W + j], t[i * W + j + 1], b), lerp(t[(i + 1) * W + j], t[(i + 1) * W + j + 1], b), a);
  return smax(here, above, 0.01);
}
export function warpTorso(p, designR, hangs = false) {
  const x = p[0], y = p[1], z = p[2];
  const rho = Math.hypot(x, z), phi = Math.atan2(x, z);
  const y2 = mapY(y);
  const e = rho - (hangs ? widest(designR, y, 1.035, phi) : designR(y, phi));
  // Deep inside the body (buttons on a collar, seams) just scale with the surface.
  const R2 = hangs ? widest(bodyR, y2, RIG.waistY, phi) : bodyR(y2, phi);
  const k = lerp(0.58, 0.86, smooth(0.45, 1.0, y));
  let r2 = e < -0.03 ? R2 * Math.max(0, rho / Math.max(1e-6, rho - e)) : R2 + give(e, k);
  if (rho < 1e-6) r2 = 0;
  return [r2 * Math.sin(phi), y2, r2 * Math.cos(phi)];
}

// ---- limbs (bone space: joint at the origin, limb along -y) ----
// kind: design length/profile -> chibi length/profile. zr is the design cross-section, zo the chibi one.
const DESIGN = {
  thigh: { L: 0.38, L2: RIG.thigh, prof: [[-0.05, 0], [-0.035, 0.055], [-0.015, 0.072], [0.02, 0.079], [0.09, 0.075], [0.18, 0.066], [0.27, 0.056], [0.34, 0.048], [0.38, 0.046]], to: THIGH, above: 0.75, zr: 0.95, zo: 1.03 },
  shin: { L: 0.385, L2: RIG.shin, prof: [[0, 0.046], [0.04, 0.046], [0.1, 0.048], [0.17, 0.043], [0.25, 0.035], [0.32, 0.028], [0.37, 0.025], [0.4, 0.018]], to: SHIN, above: 0.45, zr: 0.95, zo: 1.03 },
  upper: { L: 0.255, L2: RIG.upper, prof: [[-0.046, 0], [-0.034, 0.032], [-0.019, 0.041], [0, 0.043], [0.05, 0.04], [0.14, 0.035], [0.22, 0.031], [0.255, 0.029]], to: UPPER, above: 0.72, zr: 0.98, zo: 1 },
  fore: { L: 0.225, L2: RIG.fore, prof: [[0, 0.029], [0.04, 0.031], [0.11, 0.027], [0.18, 0.022], [0.222, 0.0195], [0.237, 0.008]], to: FORE, above: 0.6, zr: 0.98, zo: 1 },
};
export const limbKind = { sh: 'upper', el: 'fore', hip: 'thigh', kn: 'shin' };
export function warpLimb(p, kind) {
  const K = DESIGN[kind], x = p[0], y = p[1], z = p[2] / K.zr;
  const d = -y, s = K.L2 / K.L;
  const d2 = d < 0 ? d * K.above : d <= K.L ? d * s : K.L2 + (d - K.L) * s;
  const rho = Math.hypot(x, z), phi = Math.atan2(x, z);
  const e = rho - table(K.prof, d);
  const R2 = table(K.to, d2);
  const r2 = rho < 1e-6 ? 0 : Math.max(0, e < -0.015 ? rho * R2 / Math.max(1e-6, table(K.prof, d)) : R2 + give(e, 0.8));
  return [r2 * Math.sin(phi), -d2, r2 * Math.cos(phi) * K.zo];
}

// ---- feet and shoes (ankle space): wider, a little taller, same sole ----
export const FOOT_K = { x: 1.34, z: 1.0, up: 1.22 };
export function warpFoot(p) {
  const x = p[0], y = p[1], z = p[2];
  const sole = -RIG.ankleH + 0.012;
  const ankle = smooth(-0.048, -0.012, y);      // straps and collars widen to fit the chibi ankle
  return [x * FOOT_K.x, y > sole ? sole + (y - sole) * FOOT_K.up : y, z * lerp(FOOT_K.z, 1.36, ankle)];
}

// ---- head (skull space: origin at the head centre) ----
export const HEAD_R = [0.242, 0.268, 0.236];
// The head surface: round on top, soft full cheeks, a small chin and a button nose.
export function headPoint(phi, theta) {
  let y = Math.cos(theta);
  const low = smooth(0.15, -0.35, y);
  const st = Math.pow(Math.max(0, Math.sin(theta)), lerp(0.96, 0.82, low));
  let x = st * Math.sin(phi), z = st * Math.cos(phi);
  const t = Math.max(0, -y);
  x *= 1 - 0.17 * Math.pow(t, 1.7);
  z *= 1 - 0.09 * t * t;
  y *= 1 + 0.035 * t * t;
  z *= z > 0 ? 0.95 : 1.03;
  const cheek = 0.04 * Math.exp(-((Math.abs(x) - 0.6) ** 2) / 0.07 - ((y + 0.45) ** 2) / 0.05) * smooth(0.1, 0.55, z);
  x *= 1 + cheek; z *= 1 + cheek;
  const front = smooth(0.6, 0.9, z);
  z += 0.062 * Math.exp(-(x * x) / 0.0035 - ((y + 0.515) ** 2) / 0.003) * front;    // nose
  return [x * HEAD_R[0], y * HEAD_R[1], z * HEAD_R[2]];
}
export const EARS = { x: 0.243, y: -0.098, z: -0.018, rx: 0.028, ry: 0.046, rz: 0.032 };
// The face picture is a flat projection on the front of the head (skull space).
export const FACE_AREA = { halfW: 0.22, halfH: 0.20625, cy: -0.07, PX: 1024, PY: 960 };

export const HEAD_K = [2.47, 2.27, 2.22];
const CHIN_D = -0.108;                       // design chin height, skull space
export function warpSkull(p) {
  const x = p[0], y = p[1], z = p[2];
  // Above the chin everything scales with the head; long hair below it grows less.
  const t = smooth(0, 0.09, CHIN_D - y);
  const y2 = y >= CHIN_D ? y * HEAD_K[1] : CHIN_D * HEAD_K[1] + (y - CHIN_D) * 1.12;
  const kx = lerp(HEAD_K[0], 1.68, t), kz = lerp(HEAD_K[2], 1.6, t);
  let x2 = x * kx, z2 = z * kz;
  // Wide brims and bows reach out less than the head grows.
  const rho = Math.hypot(x2, z2);
  if (rho > 0.31) { const r = 0.31 + (rho - 0.31) * 0.62; x2 *= r / rho; z2 *= r / rho; }
  return [x2, y2, z2];
}
// Glasses sit on the chibi's lower, wider-set eyes.
export const warpGlasses = (p) => [p[0] * 2.72, (p[1] + 0.011) * 2.75 - 0.076, p[2] * 2.18 + 0.006];
// Earrings hang from the new ear lobes.
export const LOBE_D = [0.099, -0.036, -0.008];
export const LOBE_C = [0.256, -0.134, -0.016];
export function warpEar(p) {
  const sx = p[0] < 0 ? -1 : 1;
  return [sx * LOBE_C[0] + (p[0] - sx * LOBE_D[0]) * 1.7, LOBE_C[1] + (p[1] - LOBE_D[1]) * 1.7, LOBE_C[2] + (p[2] - LOBE_D[2]) * 1.7];
}
