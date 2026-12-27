// The 2D doll: back hair, skin, face, clothes, front hair and accessories, stacked on a
// 960 x 1280 canvas. Every picture was drawn for this doll, so layers only need placing.
import { ASSET, got, fetchImage } from './assets.js';
import { ITEM } from './items.js';
import { resolved } from './looks.js';
import { paintFace } from './face.js';
import { tintGarment, tintHair, tintSkin, canvas } from './tint.js';

export const DOLL = { w: 960, h: 1280, cx: 479, top: 83, floor: 1234 };
// where the face painter's head space (metres, y up) lands on the doll
export const FACE = { x: 478.5, y: 274, k: 850 };

const CLOTHES = ['legwear', 'shoes', 'bottom', 'top', 'dress', 'outer', 'neck'];
// the pinafore's bib and straps go over the top, not under it
const OVER_TOP = ['legwear', 'shoes', 'top', 'bottom', 'dress', 'outer', 'neck'];
const ABOVE_HAIR = ['ear', 'glasses', 'hairacc', 'hat', 'bag'];

const hairPath = (style, side) => `2d/hair/${style}_${side}.webp`;
const itemPath = (id) => `2d/items/${id}.webp`;

// Poses with pictures in assets/2d/<pose>/. A pose may borrow pieces from the pose it is built on
// (`from`): cute and heart keep the wave arm, so they use its sleeves and hair. Any piece not drawn
// for a pose is the standing art. A look with a pose that has no pictures is drawn standing.
export const hasPose = (id) => !!ASSET.poses[id];
const poseOf = (look) => (hasPose(look.pose) ? look.pose : null);
const basePath = (pose) => `2d/${pose}/base.webp`;
// Around the raised arm, in doll pixels, up to the body. The arm and its sleeve are in front of long hair.
const RAISED = { wave: [[578, 505], [612, 505], [668, 480], [645, 440], [668, 390], [795, 390], [795, 880], [650, 880], [640, 700], [608, 662], [575, 602], [568, 556]] };
// which raised arm a pose has: cute and heart keep the wave arm
const ARM = { wave: 'wave', cute: 'wave', heart: 'wave' };
// the picture of a piece for a pose and where it sits on the doll; a pose falls back to the one it is built on
function art(id, pose) {
  for (let p = pose; p && ASSET.poses[p]; p = ASSET.poses[p].from) {
    const box = ASSET.poses[p].items?.[id];
    if (box) return { path: `2d/${p}/items/${id}.webp`, box };
  }
  return { path: itemPath(id), box: ASSET.art.items[id] };
}
// the same for one side of a hairstyle: some back hair was drawn around the standing arm
function hairArt(style, side, pose) {
  for (let p = pose; p && ASSET.poses[p]; p = ASSET.poses[p].from) {
    const box = ASSET.poses[p].hair?.[style]?.[side];
    if (box) return { path: `2d/${p}/hair/${style}_${side}.webp`, box };
  }
  return { path: hairPath(style, side), box: ASSET.art.hair[style][side] };
}

export const hasArt = (id) => !!ASSET.art.items[id];
export const hasHair = (id) => !!ASSET.art.hair[id];

export function filesFor(look) {
  const pose = poseOf(look), out = pose ? [basePath(pose)] : [];
  const h = ASSET.art.hair[look.hair.style];
  if (h) for (const side of Object.keys(h)) out.push(hairArt(look.hair.style, side, pose).path);
  for (const spec of Object.values(look.items)) if (spec && hasArt(spec.id)) out.push(art(spec.id, pose).path);
  return out;
}
export const isReady = (look) => filesFor(look).every(got);
export const fetchLook = (look) => Promise.all(filesFor(look).map(fetchImage));

export function itemLayer(spec, pose = null) {
  if (!hasArt(spec.id)) return null;
  const { path, box } = art(spec.id, pose), img = got(path);
  if (!img) return null;
  const it = ITEM[spec.id];
  return { box, pic: tintGarment(img, box, resolved(spec), it) };
}

export function hairLayer(hair, side, pose = null) {
  const all = ASSET.art.hair[hair.style];
  if (!all?.[side]) return null;
  const { path, box } = hairArt(hair.style, side, pose), img = got(path);
  if (!img) return null;
  const bottom = Math.max(...Object.values(all).filter(Boolean).map((b) => b[1] + b[3]));
  return { box, pic: tintHair(img, box, { base: hair.base, tip: hair.tip, streak: hair.streak }, side, bottom) };
}

// Hair does not stick out above a hat: find the hat's outline once per picture.
const outlines = new Map();
function outline(id) {
  if (outlines.has(id)) return outlines.get(id);
  const img = got(itemPath(id)), c = canvas(img.width, img.height), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, tops = new Int16Array(c.width).fill(-1);
  for (let i = 0; i < c.width; i++) for (let j = 0; j < c.height; j++) if (d[(j * c.width + i) * 4 + 3] > 140) { tops[i] = j; break; }
  outlines.set(id, tops);
  return tops;
}
const clipped = new WeakMap();
function underHat(layer, hatId, style) {
  let byHat = clipped.get(layer.pic);
  if (!byHat) clipped.set(layer.pic, byHat = new Map());
  if (byHat.has(hatId)) return byHat.get(hatId);
  const tops = outline(hatId), [hx, hy] = ASSET.art.items[hatId], [x0, y0] = layer.box;
  const c = canvas(layer.pic.width, layer.pic.height), x = c.getContext('2d');
  x.drawImage(layer.pic, 0, 0);
  const solid = tops.map((t, i) => (t >= 0 ? i : -1)).filter((i) => i >= 0), first = solid[0], last = solid[solid.length - 1];
  const edge = (from, to) => Math.min(...tops.slice(from, to).filter((t) => t >= 0));
  const leftEdge = edge(first, first + 12), rightEdge = edge(last - 11, last + 1);
  // under the hat the cut follows its outline; beside it the cut curves upwards, so a tail
  // keeps a rounded top. Side buns cannot fit under a hat and go altogether.
  for (let i = first - 140; i <= last + 140; i++) {
    const out = i < first ? first - i : i > last ? i - last : 0;
    if (!out && tops[i] < 0) continue;
    let cut = tops[i];
    if (out) {
      const end = i < first ? leftEdge : rightEdge;
      cut = style === 'buns' ? Math.max(end, 262 - hy) : end - (out * out) / 28;
    }
    const h = hy + cut + 4 - y0;
    if (h > 0) x.clearRect(hx + i - x0, 0, 1, h);
  }
  byHat.set(hatId, c);
  return c;
}

// Draw the whole doll into ctx, whose transform already maps doll pixels to the canvas.
export function paintDoll(x, look, { blink = false } = {}) {
  const pose = poseOf(look);
  const hat = look.items.hat && hasArt(look.items.hat.id) && got(itemPath(look.items.hat.id)) ? look.items.hat.id : null;
  const hair = (side) => {
    const l = hairLayer(look.hair, side, pose);
    if (l) x.drawImage(hat ? underHat(l, hat, look.hair.style) : l.pic, l.box[0], l.box[1]);
  };
  const piece = (slot) => {
    const spec = look.items[slot], l = spec && itemLayer(spec, pose);
    if (l) x.drawImage(l.pic, l.box[0], l.box[1]);
  };
  hair('back');
  const body = tintSkin(pose ? got(basePath(pose)) : ASSET.base, ASSET.art.base.skin, look.skin);
  x.drawImage(body, 0, 0);
  x.save();
  x.translate(FACE.x, FACE.y); x.scale(FACE.k, -FACE.k);
  paintFace(x, look.mk, blink, look.skin);
  x.restore();
  const clothes = look.items.bottom?.id === 'suspender' ? OVER_TOP : CLOTHES;
  clothes.forEach(piece);
  hair('front');
  const raised = RAISED[ARM[pose]];
  if (raised) {
    x.save(); x.beginPath();
    raised.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
    x.clip();
    x.drawImage(body, 0, 0); clothes.forEach(piece);
    x.restore();
  }
  ABOVE_HAIR.forEach(piece);
}

// The doll as a picture of its own; its images must already be loaded.
export function compose(look, { scale = 1.5, blink = false, into = null } = {}) {
  const c = into || canvas(1, 1);
  const w = Math.round(DOLL.w * scale), h = Math.round(DOLL.h * scale);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
  x.setTransform(scale, 0, 0, scale, 0, 0);
  x.imageSmoothingQuality = 'high';
  paintDoll(x, look, { blink });
  return c;
}

// The doll on screen: keeps the last finished picture while new pieces load.
export class Doll {
  constructor(scale = 1.5) {
    this.scale = scale;
    this.open = canvas(1, 1); this.closed = canvas(1, 1);
    this.look = null; this.closedOf = null; this.asked = 0; this.onReady = null;
  }
  set(look) {
    const n = ++this.asked;
    const draw = () => { this.look = look; this.closedOf = null; compose(look, { scale: this.scale, into: this.open }); this.onReady?.(); };
    if (isReady(look)) { draw(); return Promise.resolve(true); }
    return fetchLook(look).then(() => { if (n !== this.asked) return false; draw(); return true; });
  }
  picture(blink) {
    if (!this.look) return null;
    if (!blink) return this.open;
    if (this.closedOf !== this.look) { compose(this.look, { scale: this.scale, blink: true, into: this.closed }); this.closedOf = this.look; }
    return this.closed;
  }
}
