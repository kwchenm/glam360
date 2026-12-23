// Carries design-space geometry onto the chibi doll (the maths is in chibi.js).
import * as THREE from 'three';
import { warpTorso, warpLimb, warpFoot, warpSkull, warpGlasses, warpEar, limbKind } from './chibi.js';

// The mapping for a part on a given bone, or null when it is used as it is.
export function mapFor(bone, slot, designR, hangs = false) {
  if (bone === 'body') return (p) => warpTorso(p, designR, hangs);
  if (limbKind[bone]) return (p) => warpLimb(p, limbKind[bone]);
  if (bone === 'an') return warpFoot;
  if (bone === 'skull') return slot === 'glasses' ? warpGlasses : slot === 'ear' ? warpEar : warpSkull;
  return null;
}

const E = 0.0015;
// Move every vertex through map and turn the normals with it.
export function warpGeometry(g, map) {
  const pos = g.attributes.position, nor = g.attributes.normal;
  let y0 = Infinity, y1 = -Infinity, w0 = Infinity, w1 = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)], q = map(p);
    y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); w0 = Math.min(w0, q[1]); w1 = Math.max(w1, q[1]);
    if (nor) {
      const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
      let ax = 1, ay = 0, az = 0;
      if (Math.abs(nx) > 0.6) { ax = 0; ay = 1; }
      const d = ax * nx + ay * ny + az * nz;
      let tx = ax - nx * d, ty = ay - ny * d, tz = az - nz * d;
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      const q1 = map([p[0] + tx * E, p[1] + ty * E, p[2] + tz * E]), q2 = map([p[0] + bx * E, p[1] + by * E, p[2] + bz * E]);
      const ux = q1[0] - q[0], uy = q1[1] - q[1], uz = q1[2] - q[2], vx = q2[0] - q[0], vy = q2[1] - q[1], vz = q2[2] - q[2];
      const mx = uy * vz - uz * vy, my = uz * vx - ux * vz, mz = ux * vy - uy * vx, l = Math.hypot(mx, my, mz);
      if (l > 1e-12) nor.setXYZ(i, mx / l, my / l, mz / l);
    }
    pos.setXYZ(i, q[0], q[1], q[2]);
  }
  pos.needsUpdate = true; if (nor) nor.needsUpdate = true;
  g.computeBoundingBox(); g.computeBoundingSphere();
  // how much the piece was stretched or squashed from top to bottom
  return y1 - y0 > 0.02 ? (w1 - w0) / (y1 - y0) : 1;
}
// Small or hard things (bags, buttons, pendants) move as one piece and keep their shape.
export function warpRigid(g, map, scale = 1) {
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3()), q = map([c.x, c.y, c.z]);
  g.translate(-c.x, -c.y, -c.z);
  if (scale !== 1) g.scale(scale, scale, scale);
  g.translate(q[0], q[1], q[2]);
  g.computeBoundingBox(); g.computeBoundingSphere();
}
export function isSmall(g, max = 0.07) {
  g.computeBoundingBox();
  const s = g.boundingBox.getSize(new THREE.Vector3());
  return Math.max(s.x, s.y, s.z) < max;
}
// Keep fabric motifs in proportion after a piece has been squashed or enlarged.
export function scaleUV(g, ku, kv) {
  const uv = g.attributes.uv;
  if (!uv || (ku === 1 && kv === 1)) return;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ku, uv.getY(i) * kv);
  uv.needsUpdate = true;
}
