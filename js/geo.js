// Geometry builders: parametric grids, profiles revolved around an axis, tubes along paths.
import * as THREE from 'three';
import { hermite } from './util.js';

// Turn a grid of positions (cols x rows) into an indexed geometry with smooth normals.
// Normal = d/di x d/dj, so callers order u/v so that this points outward (or pass flip).
export function buildGrid(pos, cols, rows, o = {}) {
  const { closedU = false, uvs = null, flip = false, colors = null } = o;
  const n = cols * rows, nor = new Float32Array(n * 3);
  const P = (i, j) => (j * cols + i) * 3;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      let i0 = i - 1, i1 = i + 1;
      if (closedU) { if (i0 < 0) i0 = cols - 2; if (i1 > cols - 1) i1 = 1; }
      else { if (i0 < 0) i0 = 0; if (i1 > cols - 1) i1 = cols - 1; }
      const j0 = Math.max(0, j - 1), j1 = Math.min(rows - 1, j + 1);
      const a = P(i1, j), b = P(i0, j), c = P(i, j1), d = P(i, j0);
      const ux = pos[a] - pos[b], uy = pos[a + 1] - pos[b + 1], uz = pos[a + 2] - pos[b + 2];
      const vx = pos[c] - pos[d], vy = pos[c + 1] - pos[d + 1], vz = pos[c + 2] - pos[d + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz), k = P(i, j);
      if (l > 1e-14) { nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l; } else nor[k] = NaN;
    }
  }
  // Rows that collapse to a point (poles): borrow the average of the neighbouring row.
  for (let j = 0; j < rows; j++) {
    let bad = false;
    for (let i = 0; i < cols; i++) if (Number.isNaN(nor[P(i, j)])) { bad = true; break; }
    if (!bad) continue;
    const jj = j === 0 ? 1 : j === rows - 1 ? rows - 2 : j + 1;
    let sx = 0, sy = 0, sz = 0;
    for (let i = 0; i < cols; i++) { const k = P(i, jj); if (!Number.isNaN(nor[k])) { sx += nor[k]; sy += nor[k + 1]; sz += nor[k + 2]; } }
    const l = Math.hypot(sx, sy, sz) || 1;
    for (let i = 0; i < cols; i++) { const k = P(i, j); if (Number.isNaN(nor[k])) { nor[k] = sx / l; nor[k + 1] = sy / l; nor[k + 2] = sz / l; } }
  }
  if (flip) for (let k = 0; k < n * 3; k++) nor[k] = -nor[k];
  const idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
  let q = 0;
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const a = j * cols + i, b = a + 1, c = a + cols + 1, d = a + cols;
    if (!flip) { idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = a; idx[q++] = c; idx[q++] = d; }
    else { idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = a; idx[q++] = d; idx[q++] = c; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs || new Float32Array(n * 2), 2));
  if (colors) g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// Generic surface: fn(theta, v, u) -> [x, y, z, uvU?, uvV?]; theta from th0 over thl.
export function surf(fn, nu, nv, o = {}) {
  const { th0 = -Math.PI, thl = Math.PI * 2, flip = false } = o;
  const closedU = Math.abs(thl - Math.PI * 2) < 1e-6;
  const cols = nu + 1, rows = nv + 1;
  const pos = new Float32Array(cols * rows * 3), uv = new Float32Array(cols * rows * 2);
  for (let j = 0; j < rows; j++) {
    const v = j / nv;
    for (let i = 0; i < cols; i++) {
      const u = i / nu, p = fn(th0 + u * thl, v, u), k = j * cols + i;
      pos[k * 3] = p[0]; pos[k * 3 + 1] = p[1]; pos[k * 3 + 2] = p[2];
      uv[k * 2] = p[3] ?? u; uv[k * 2 + 1] = p[4] ?? v;
    }
  }
  return buildGrid(pos, cols, rows, { closedU, uvs: uv, flip });
}

// A 2D profile (y, r) ordered top -> bottom, parameterised by chord length.
export class Profile {
  constructor(pts) {
    const s = [0];
    for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = s[s.length - 1];
    this.s = s.map((x) => x / L);
    this.L = L;
    this.fy = hermite(this.s, pts.map((p) => p[0]));
    this.fr = hermite(this.s, pts.map((p) => p[1]));
  }
  at(t) {
    const e = 1e-3, a = Math.max(0, t - e), b = Math.min(1, t + e);
    return { y: this.fy(t), r: Math.max(0, this.fr(t)), dy: this.fy(b) - this.fy(a), dr: this.fr(b) - this.fr(a) };
  }
  tAtY(y) {
    let a = 0, b = 1;
    const dir = this.fy(1) > this.fy(0) ? 1 : -1;
    for (let i = 0; i < 32; i++) { const m = (a + b) / 2; if ((this.fy(m) - y) * dir < 0) a = m; else b = m; }
    return (a + b) / 2;
  }
}

// Revolve a top->bottom profile around local Y. off pushes the surface out along the profile normal.
export function revolve(prof, o = {}) {
  const { nu = 40, nv = 36, t0 = 0, t1 = 1, xr = 1, zr = 1, off = 0, flare = null, radial = null, dz = null,
    th0 = -Math.PI, thl = Math.PI * 2, tile = 0.06, colorFn = null } = o;
  const cols = nu + 1, rows = nv + 1, closedU = Math.abs(thl - Math.PI * 2) < 1e-6;
  const pos = new Float32Array(cols * rows * 3), uv = new Float32Array(cols * rows * 2);
  const col = colorFn ? new Float32Array(cols * rows * 3) : null;
  let arc = 0, py = null, pr = null, rAvg = 0;
  const rings = [];
  for (let j = 0; j < rows; j++) {
    const v = j / nv, t = t0 + (t1 - t0) * v, p = prof.at(t);
    const ln = Math.hypot(p.dy, p.dr) || 1;
    let y = p.y + off * (p.dr / ln), r = p.r + off * (-p.dy / ln);
    if (flare) r += flare(v, y);
    if (py !== null) arc += Math.hypot(y - py, r - pr);
    py = y; pr = r; rAvg += r;
    rings.push([y, r, arc]);
  }
  rAvg /= rows;
  const nT = Math.max(1, Math.round((Math.PI * 2 * rAvg * (xr + zr)) / 2 / tile));
  for (let j = 0; j < rows; j++) {
    const [y, r, a] = rings[j], v = j / nv;
    for (let i = 0; i < cols; i++) {
      const u = i / nu, th = th0 + u * thl;
      const rr = radial ? r * (1 + radial(th, v)) : r;
      const k = j * cols + i;
      pos[k * 3] = rr * xr * Math.sin(th);
      pos[k * 3 + 1] = y;
      pos[k * 3 + 2] = rr * zr * Math.cos(th) + (dz ? dz(y, th, v) : 0);
      uv[k * 2] = u * nT * (thl / (Math.PI * 2)); uv[k * 2 + 1] = -a / tile;
      if (col) { const c = colorFn(y, th); col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2]; }
    }
  }
  // top->bottom ordering gives inward normals with this theta direction: flip.
  return buildGrid(pos, cols, rows, { closedU, uvs: uv, flip: true, colors: col });
}

// Tube along a path. w(s, j) -> [wide, thin]; ref(p, j, out) fills a reference "out" vector.
const _T = new THREE.Vector3(), _S = new THREE.Vector3(), _O = new THREE.Vector3(), _N = new THREE.Vector3();
export function tube(pts, o = {}) {
  const { nr = 8, w = () => [0.01, 0.01], ref = null, uvLen = 1, colorFn = null } = o;
  const n = pts.length, cols = nr + 1, rows = n;
  const pos = new Float32Array(cols * rows * 3), uv = new Float32Array(cols * rows * 2);
  const col = colorFn ? new Float32Array(cols * rows * 3) : null;
  let prevS = null;
  for (let j = 0; j < n; j++) {
    const a = pts[Math.max(0, j - 1)], b = pts[Math.min(n - 1, j + 1)];
    _T.subVectors(b, a).normalize();
    if (ref) ref(pts[j], j, _N); else _N.set(0, 0, 1);
    _S.crossVectors(_T, _N);
    if (_S.lengthSq() < 1e-10) _S.set(1, 0, 0);
    _S.normalize();
    if (prevS && _S.dot(prevS) < 0) _S.negate();
    prevS = prevS || new THREE.Vector3();
    prevS.copy(_S);
    _O.crossVectors(_T, _S).normalize();
    const s = n > 1 ? j / (n - 1) : 0, [ww, dd] = w(s, j), p = pts[j];
    const c = colorFn ? colorFn(s, j) : null;
    for (let i = 0; i < cols; i++) {
      const ang = (i / nr) * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang), k = j * cols + i;
      pos[k * 3] = p.x + _S.x * ca * ww + _O.x * sa * dd;
      pos[k * 3 + 1] = p.y + _S.y * ca * ww + _O.y * sa * dd;
      pos[k * 3 + 2] = p.z + _S.z * ca * ww + _O.z * sa * dd;
      uv[k * 2] = i / nr; uv[k * 2 + 1] = s * uvLen;
      if (col) { col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2]; }
    }
  }
  return buildGrid(pos, cols, rows, { closedU: true, uvs: uv, colors: col });
}

// Concatenate indexed geometries (position, normal, uv, optional colour).
export function merge(list) {
  list = list.filter(Boolean);
  let nv = 0, ni = 0;
  const hasC = list.length > 0 && list.every((g) => g.attributes.color);
  for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const col = hasC ? new Float32Array(nv * 3) : null, idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, ov * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, ov * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, ov * 2);
    if (col) col.set(g.attributes.color.array, ov * 3);
    if (g.index) { const gi = g.index.array; for (let k = 0; k < gi.length; k++) idx[oi + k] = gi[k] + ov; oi += gi.length; }
    else { for (let k = 0; k < c; k++) idx[oi + k] = ov + k; oi += c; }
    ov += c;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// Mirror across X (fixes winding so front faces stay front faces).
export function mirrorX(g) {
  const m = g.clone();
  m.scale(-1, 1, 1);
  if (!m.index) m.setIndex(Array.from({ length: m.attributes.position.count }, (_, i) => i));
  const ix = m.index.array;
  for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
  m.index.needsUpdate = true;
  return m;
}

// Ellipsoid / sphere helpers returning standard geometry already transformed.
export function ball(rx, ry, rz, x = 0, y = 0, z = 0, seg = 16) {
  const g = new THREE.SphereGeometry(1, seg, Math.max(8, seg * 0.75 | 0));
  g.scale(rx, ry, rz); g.translate(x, y, z);
  return g;
}
export function xform(g, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], order = 'XYZ' } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], order)), new THREE.Vector3(...s));
  g.applyMatrix4(m);
  return g;
}
export function torus(R, r, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 32, arc = Math.PI * 2) {
  const g = new THREE.TorusGeometry(R, r, 8, seg, arc);
  return xform(g, { p: [x, y, z], r: [rx, ry, rz] });
}
export function smoothPath(pts, n) {
  if (pts.length < 2) return pts;
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return c.getSpacedPoints(n - 1);
}
