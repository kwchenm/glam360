import { READY } from './poses.js';
// What the game loads: the drawn doll, the face art and the fabric tiles (all drawn with
// Gemini) before it starts; each piece of clothing and hair when it is first needed.
export const ASSET = { eyes: null, lids: null, eyeInfo: null, mouths: null, mouthInfo: null, tiles: {}, art: null, base: null, poses: {} };
export const TILES = ['stripe', 'vstripe', 'plaid', 'gingham', 'hound', 'dots', 'floral', 'heart', 'star', 'leopard', 'argyle', 'peony', 'cable', 'straw', 'bow', 'berry', 'cloud', 'cat'];

const url = (p) => new URL(`../assets/${p}`, import.meta.url).href;
const get = async (p, as) => {
  const r = await fetch(url(p));
  if (!r.ok) throw new Error(`asset ${p}: ${r.status}`);
  return r[as]();
};
// Pictures are fetched first and shown from memory: the game reads their pixels to recolour
// them, which a sandboxed page is not allowed to do with a picture loaded straight by address.
export const image = async (p) => {
  const src = URL.createObjectURL(await get(p, 'blob'));
  return new Promise((ok, fail) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => fail(new Error(`image ${p}`));
    im.src = src;
  });
};

// Pictures of clothes and hair, kept once loaded.
const loaded = new Map(), pending = new Map();
export const got = (p) => loaded.get(p) || null;
export function fetchImage(p) {
  if (loaded.has(p)) return Promise.resolve(loaded.get(p));
  if (!pending.has(p)) {
    pending.set(p, image(p).then((im) => { loaded.set(p, im); pending.delete(p); return im; },
      (e) => { pending.delete(p); throw e; }));
  }
  return pending.get(p);
}

// A grayscale tile becomes a white stencil whose alpha is the ink.
function stencil(im) {
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i]; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; }
  x.putImageData(d, 0, 0);
  return c;
}

let starting = null;
export function loadAssets() {
  starting = starting || (async () => {
    const [art, base, eyes, lids, eyeInfo, mouths, mouthInfo, ...poses] = await Promise.all([

      get('2d/manifest.json', 'json'), fetchImage('2d/base.webp'), image('face/eyes.webp'), image('face/lids.webp'),
      get('face/eyes.json', 'json'), image('face/mouths.webp'), get('face/mouths.json', 'json'),
      // what each drawn pose changes; a pose whose folder is missing is not offered
      ...READY.map((id) => get(`2d/${id}/manifest.json`, 'json').catch(() => null)),
    ]);
    READY.forEach((id, i) => { if (poses[i]) ASSET.poses[id] = poses[i]; });
    await Promise.all(TILES.map(async (n) => { ASSET.tiles[n] = stencil(await image(`patterns/${n}.png`)); }));
    Object.assign(ASSET, { art, base, eyes, lids, eyeInfo, mouths, mouthInfo });
  })();
  return starting;
}
