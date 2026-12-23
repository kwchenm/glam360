// Picture cards for items, hairstyles and preset looks, drawn one at a time with a short
// pause between them and kept as data URLs.
import { ITEM } from './items.js';
import { fetchImage } from './assets.js';
import { paintDoll, fetchLook, itemLayer, hasArt, DOLL } from './doll.js';
import { canvas } from './tint.js';
import { normalize } from './looks.js';

const cache = new Map(), waiting = new Map(), queue = [];
let busy = false, isBusy = () => false;
// The game tells us when the player is touching the stage, so drawing waits.
export function setBusyCheck(f) { isBusy = f; }
// Ask for a picture; cb(url) runs now if cached or later when drawn. Front of the queue wins.
export function thumb(key, make, cb) {
  if (cache.has(key)) { cb(cache.get(key)); return; }
  if (waiting.has(key)) { waiting.get(key).push(cb); const i = queue.findIndex((j) => j.key === key); if (i > 0) queue.unshift(...queue.splice(i, 1)); return; }
  waiting.set(key, [cb]); queue.unshift({ key, make });
  pump();
}
export const cached = (key) => cache.get(key);
function pump() {
  if (busy || !queue.length) return;
  busy = true;
  const go = async () => {
    if (isBusy()) { busy = false; setTimeout(pump, 160); return; }
    const job = queue.shift();
    let url = '';
    try { url = await job.make(); } catch (e) { console.warn('thumb', job.key, e); }
    if (url) cache.set(job.key, url);
    (waiting.get(job.key) || []).forEach((f) => f(url)); waiting.delete(job.key);
    busy = false;
    pump();
  };
  setTimeout(go, 12);
}

const SIZE = 176;
const PLAIN = { eye: 'round', expr: 'smile', shadow: 'none', liner: 'none', blush: 'none', extras: [] };
const figure = (items, hair, skin = '#f6d7c6', mk = PLAIN) => ({ skin, hair, mk, items });
const MODEL_HAIR = { style: 'bob', bangs: 'air', base: '#6b4a35', tip: '#6b4a35', streak: 'none' };
// pieces that only make sense on the doll: [centre x, centre y, width] of the crop
const ON_DOLL = { hat: [479, 250, 470], hairacc: [479, 250, 470], glasses: [479, 345, 300], ear: [350, 385, 150], neck: [479, 545, 250] };

// A square piece of the doll as a data URL.
function crop(look, [cx, cy, w]) {
  const c = canvas(SIZE, SIZE), x = c.getContext('2d'), k = SIZE / w;
  x.setTransform(k, 0, 0, k, SIZE / 2 - cx * k, SIZE / 2 - cy * k);
  x.imageSmoothingQuality = 'high';
  paintDoll(x, look);
  return c.toDataURL('image/png');
}

export function itemThumb(id) {
  return async () => {
    if (!hasArt(id)) return '';
    const slot = ITEM[id].slot;
    if (ON_DOLL[slot]) {
      const look = figure({ [slot]: { id } }, MODEL_HAIR);
      // earrings hide behind a bob, so the ear crop has no hair
      if (slot === 'ear') look.hair = { ...MODEL_HAIR, style: 'none' };
      await fetchLook(look);
      return crop(look, ON_DOLL[slot]);
    }
    await fetchImage(`2d/items/${id}.webp`);
    const l = itemLayer({ id }), [, , w, h] = l.box;
    const c = canvas(SIZE, SIZE), x = c.getContext('2d'), k = SIZE / (Math.max(w, h) * 1.12);
    x.imageSmoothingQuality = 'high';
    x.drawImage(l.pic, (SIZE - w * k) / 2, (SIZE - h * k) / 2, w * k, h * k);
    return c.toDataURL('image/png');
  };
}
export function hairThumb(style, bangs, colors, mk, skin) {
  return async () => {
    const look = figure({}, { style, bangs, base: colors.base, tip: colors.tip, streak: 'none' }, skin);
    await fetchLook(look);
    return crop(look, [479, 385, 640]);
  };
}
export function lookThumb(lookIn, w = 150, h = 240) {
  return async () => {
    const look = normalize(lookIn);
    await fetchLook(look);
    const s = h / 1225, c = canvas(w, h), x = c.getContext('2d');
    x.setTransform(s, 0, 0, s, w / 2 - DOLL.cx * s, -30 * s);
    x.imageSmoothingQuality = 'high';
    paintDoll(x, look);
    return c.toDataURL('image/png');
  };
}
