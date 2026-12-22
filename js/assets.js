// Everything loaded before the game starts: the Blender-built skin, the face art
// and the fabric tiles (both drawn with Gemini).
export const ASSET = { skin: null, eyes: null, eyeInfo: null, mouths: null, mouthInfo: null, stickers: null, stickerInfo: null, tiles: {} };
export const TILES = ['stripe', 'vstripe', 'plaid', 'gingham', 'hound', 'dots', 'floral', 'heart', 'star', 'leopard', 'argyle', 'peony', 'cable', 'straw', 'bow', 'berry', 'cloud', 'cat'];

const url = (p) => new URL(`../assets/${p}`, import.meta.url).href;
const get = async (p, as) => {
  const r = await fetch(url(p));
  if (!r.ok) throw new Error(`asset ${p}: ${r.status}`);
  return r[as]();
};
export const image = (p) => new Promise((ok, fail) => {
  const im = new Image();
  im.onload = () => ok(im);
  im.onerror = () => fail(new Error(`image ${p}`));
  im.src = url(p);
});

// assets/chibi.bin: "CHB1", header length, JSON header, then raw arrays.
function parseSkin(buf) {
  const len = new DataView(buf).getUint32(4, true);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len)));
  const T = { f: Float32Array, b: Int8Array, B: Uint8Array, H: Uint16Array };
  for (const part of [meta.body, meta.head]) {
    for (const [k, v] of Object.entries(part)) if (v && typeof v === 'object') part[k] = new T[v.type](buf, 8 + len + v.off, v.n);
  }
  return meta;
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

let pending = null;
export function loadAssets() {
  pending = pending || (async () => {
    const [skin, eyes, eyeInfo, mouths, mouthInfo, stickers, stickerInfo] = await Promise.all([
      get('chibi.bin', 'arrayBuffer'), image('face/eyes.webp'), get('face/eyes.json', 'json'),
      image('face/mouths.webp'), get('face/mouths.json', 'json'), image('face/stickers.webp'), get('face/stickers.json', 'json'),
    ]);
    await Promise.all(TILES.map(async (n) => { ASSET.tiles[n] = stencil(await image(`patterns/${n}.png`)); }));
    Object.assign(ASSET, { skin: parseSkin(skin), eyes, eyeInfo, mouths, mouthInfo, stickers, stickerInfo });
  })();
  return pending;
}
