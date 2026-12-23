// Puts an outfit on a rig: builds every worn item in layering order, keeps its
// materials so colours can change without rebuilding, and handles heels.
import * as THREE from 'three';
import { ITEM, resetBuild } from './items.js';
import { Env, shoeMask, bodyRho } from './garments.js';
import { mapFor, warpGeometry, warpRigid, isSmall, scaleUV } from './warp.js';
import { merge } from './geo.js';
import { RIG } from './chibi.js';
import { clothMat, applyCloth, solidMat, setSolid, netAlpha, releaseCloth } from './tex.js';
import { chibiFootGeo, ankleStub, createRig, snapPose } from './body.js';

const SOLID_KEYS = { metal: ['metal', '#e9c77b'], silver: ['metal', '#d9dde3'], pearl: ['pearl', '#fbf3ea'], leaf: ['matte', '#6f9a5a'], black: ['matte', '#1d1b1e'], lens: ['glass', '#ffffff'] };
const CLOTH = new Set(['main', 'acc', 'mainMask']);
// Sheer legwear: draw outer pieces first and keep depth, so overlaps at the knee don't double up.
const LEG_ORDER = { body: 1, hip: 2, kn: 3, an: 4 };

function matSet(it) {
  const M = {};
  const get = (k, mask) => {
    const key = mask ? 'mainMask' : k;
    if (M[key]) return M[key];
    let m;
    if (key === 'main') m = it.solid ? solidMat(it.solid, it.c1) : clothMat();
    else if (key === 'mainMask') { m = clothMat(); m.alphaMap = shoeMask(mask); m.alphaTest = 0.5; m.side = THREE.DoubleSide; }
    else if (key === 'acc') m = clothMat();
    else if (key === 'gem') m = solidMat('gem', it.c2);
    else if (key === 'tint') { m = solidMat('glass', it.c2); m.opacity = 0.72; }
    else if (key === 'rib') m = solidMat('matte', it.ribbon || it.c2);
    else { const [kind, col] = SOLID_KEYS[key] || ['matte', '#888888']; m = solidMat(kind, col); }
    if (key === 'main' && it.alpha === 'net') { m.alphaMap = netAlpha(); m.alphaTest = 0.5; }
    M[key] = m;
    return m;
  };
  return { M, get };
}
export function paintMats(M, it, spec) {
  const fin = spec.fin || it.fin, pat = it.noPat ? 'solid' : spec.pat || it.pat;
  for (const k of ['main', 'mainMask']) {
    const m = M[k]; if (!m) continue;
    if (it.solid && k === 'main') setSolid(m, spec.c1);
    else { applyCloth(m, { c1: spec.c1, c2: spec.c2, pat, fin }); if (k === 'mainMask' || it.alpha) { m.transparent = false; m.depthWrite = true; m.opacity = 1; } }
  }
  if (M.acc) applyCloth(M.acc, { c1: spec.c2, c2: spec.c1, pat: 'solid', fin: it.accFin || (fin === 'sheer' || fin === 'sequin' || fin === 'fur' ? 'cotton' : fin) });
  if (M.gem) M.gem.color.set(spec.c2);
  if (M.tint) M.tint.color.set(spec.c2);
  if (M.rib && !it.ribbon) M.rib.color.set(spec.c2);
  if (it.slot === 'legwear') for (const m of Object.values(M)) if (m.transparent) m.depthWrite = true;
}
function disposeMats(M) { for (const [k, m] of Object.entries(M)) { if (CLOTH.has(k) && m.userData.spec) releaseCloth(m); else m.dispose(); } }

// Items are modelled for the design figure; this moves a part onto the chibi.
function onChibi(p, slot) {
  const bone = p.bone.replace(/[LR]$/, '');
  p.geo.computeBoundingBox();
  // anything on the torso that reaches below the crotch is a skirt or a coat
  const hangs = bone === 'body' && p.geo.boundingBox.min.y < 0.74 && !isSmall(p.geo);
  const map = mapFor(bone, slot, bodyRho, hangs);
  if (!map) return p.geo;
  const geo = p.geo.clone();
  p.geo.dispose();
  if (p.rigid || (bone === 'body' && isSmall(geo))) { warpRigid(geo, map, p.scale || 1); return geo; }
  const k = warpGeometry(geo, map);
  if (bone === 'skull') { if (slot !== 'ear') scaleUV(geo, 2, 2); }
  else if (bone !== 'an') scaleUV(geo, 1, Math.max(0.45, Math.min(1, k)));
  else if (slot === 'legwear') return merge([geo, ankleStub(0.0368)]);   // sock over the ankle
  return geo;
}

// Order that keeps layers right: tucked tops under skirts, wide trousers over boots, coats last.
export function buildOrder(items) {
  const has = (s) => items[s] && ITEM[items[s].id];
  const o = [];
  if (has('legwear')) o.push('legwear');
  if (has('dress')) o.push('dress');
  else {
    const top = has('top') && ITEM[items.top.id], bot = has('bottom') && ITEM[items.bottom.id];
    if (top && top.tuck) o.push('top');
    if (bot && !bot.overShoes) o.push('bottom');
    if (has('shoes')) o.push('shoes');
    if (bot && bot.overShoes) o.push('bottom');
    if (top && !top.tuck) o.push('top');
  }
  if (has('dress') && has('shoes')) o.push('shoes');
  for (const s of ['outer', 'neck', 'bag', 'hat', 'hairacc', 'ear', 'glasses']) if (has(s)) o.push(s);
  return o;
}

const _q = new THREE.Quaternion(), _r = new THREE.Quaternion();
export class Dresser {
  constructor(rig) { this.rig = rig; this.slots = {}; this.upright = []; this.lift = 0; }
  build(items, hair = null) {
    const r = this.rig;
    this.clear();
    const ties = (hair?.userData?.anchors?.ties || []).map((t) => t.clone());
    const shoe = items.shoes && ITEM[items.shoes.id] ? ITEM[items.shoes.id].shoe : null;
    resetBuild(shoe, ties);
    const env = new Env();
    this.side = 0.14;                       // how far the clothes reach out at hand height
    for (const slot of buildOrder(items)) this.buildSlot(slot, ITEM[items[slot].id], items[slot], env);
    // hanging arms open just enough to clear a wide skirt or coat
    r.armOut = Math.min(0.75, Math.max(0.2, Math.asin(Math.min(1, Math.max(0, (this.side + 0.024 - RIG.shX) / 0.31)))));
    this.lift = shoe?.lift || 0;
    r.root.position.y = this.lift;
    const fg = chibiFootGeo(shoe?.H || 0, shoe?.P || 0);
    if (r.skin.footL) { r.skin.footL.geometry = fg; r.skin.footR.geometry = fg; }
    const narrow = [items.dress, items.bottom].some((s) => s && ITEM[s.id]?.narrow);
    r.legK = narrow ? 0.3 : 1;
    this.env = env;
  }
  buildSlot(slot, it, spec, env) {
    let parts;
    try { parts = it.build({ env }).filter(Boolean); } catch (e) { console.error('build failed', it.id, e); return; }
    const sp = { c1: spec.c1 || it.c1, c2: spec.c2 || it.c2, pat: spec.pat || it.pat, fin: spec.fin || it.fin };
    const { M, get } = matSet({ ...it, c1: sp.c1, c2: sp.c2 });
    const nodes = [], geos = new Set();
    for (const p of parts) {
      const mat = get(p.mat, p.mask), bones = p.pair ? [this.rig[p.bone + 'L'], this.rig[p.bone + 'R']] : [this.rig[p.bone] || this.rig.body];
      const geo = onChibi(p, it.slot);
      geos.add(geo);
      if (p.bone === 'body') {
        const a = geo.attributes.position.array;
        for (let i = 0; i < a.length; i += 3) if (a[i + 1] > 0.33 && a[i + 1] < 0.46 && Math.abs(a[i + 2]) < 0.06) this.side = Math.max(this.side, Math.abs(a[i]));
      }
      for (const b of bones) {
        if (!b) continue;
        const mesh = new THREE.Mesh(geo, mat);
        if (it.slot === 'legwear') mesh.renderOrder = LEG_ORDER[p.bone] || 0;
        if (p.upright) { const g = new THREE.Group(), v = p.pivot || [0, 0, 0]; g.position.set(v[0], v[1] * 0.62, v[2]); g.add(mesh); b.add(g); this.upright.push(g); nodes.push(g); }
        else { b.add(mesh); nodes.push(mesh); }
      }
    }
    paintMats(M, it, sp);
    this.slots[slot] = { it, spec: sp, M, nodes, geos };
  }
  recolor(slot, spec) {
    const s = this.slots[slot]; if (!s) return;
    Object.assign(s.spec, spec);
    paintMats(s.M, s.it, s.spec);
  }
  clear() {
    for (const s of Object.values(this.slots)) {
      for (const n of s.nodes) n.parent?.remove(n);
      for (const g of s.geos) g.dispose();
      disposeMats(s.M);
    }
    this.slots = {}; this.upright = [];
  }
  update() {
    if (!this.upright.length) return;
    this.rig.root.getWorldQuaternion(_r);
    for (const g of this.upright) { if (!g.parent) continue; g.parent.getWorldQuaternion(_q); g.quaternion.copy(_q.invert().multiply(_r)); }
  }
}

// A single item on an invisible mannequin, for thumbnails.
export function itemPreview(id, spec = {}) {
  const it = ITEM[id]; if (!it) return null;
  const rig = createRig({ body: false, head: false });
  snapPose(rig, 'stand');
  const d = new Dresser(rig);
  const items = { [it.slot]: { id, ...spec } };
  if (it.slot === 'legwear' || it.slot === 'shoes') items.shoes = it.slot === 'shoes' ? items.shoes : null;
  d.build(items, null);
  rig.root.position.y = 0;
  rig.root.updateMatrixWorld(true);
  d.update();
  return { group: rig.root, dispose: () => { d.clear(); rig.mat.dispose(); } };
}
