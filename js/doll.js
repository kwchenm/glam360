// The doll's binary (assets/doll.bin, written by proto3d/make_game_doll_v2.py): the skinned skin and face meshes
// and the garment tables. Also the skin texture, recoloured per skin tone so the painted base layer keeps its colour.
import * as THREE from 'three';
import { clamp } from './util.js';

export const DOLL = { ready: false, skin: null, face: null, headGeo: null, bones: [] };
// Garment tables in design heights: T[i * NP + j] is the body radius at height Y0 + i * DY, angle 2*pi*j/NP.
// E is the loose envelope (the widest the body is from that height up to 1.2 m).
export const TAB = { T: null, E: null, Y0: 0, DY: 0.0025, NY: 0, NP: 0 };

const SKIN = { data: null, mask: null, w: 0, h: 0, ref: [249, 223, 202] };
const TONES = new Map();          // hex -> CanvasTexture, most recent last
const MAX_TONES = 8;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('could not load ' + url));
    im.src = url;
  });
}

// Reads the binary: u32 header length, JSON header, then the arrays (each blob padded to 4 bytes).
function decode(buf) {
  const hl = new DataView(buf).getUint32(0, true);
  const hdr = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const base = 4 + hl;
  const get = (name) => {
    const a = hdr.arrays[name];
    const s = buf.slice(base + a.off, base + a.off + a.len);      // copy, so every typed array is aligned
    return a.t === 'f32' ? new Float32Array(s) : a.t === 'u8' ? new Uint8Array(s) : new Uint16Array(s);
  };
  const part = (p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(get(p + '_pos'), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(get(p + '_nrm'), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(get(p + '_uv'), 2));
    const ji = get(p + '_jidx'), jw8 = get(p + '_jw'), n = ji.length / 4;
    const jw = new Float32Array(jw8.length);
    for (let i = 0; i < n; i++) {
      const s = jw8[i * 4] + jw8[i * 4 + 1] + jw8[i * 4 + 2] + jw8[i * 4 + 3];
      for (let k = 0; k < 4; k++) jw[i * 4 + k] = s ? jw8[i * 4 + k] / s : (k === 0 ? 1 : 0);
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(ji), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(jw, 4));
    g.setIndex(new THREE.BufferAttribute(get(p + '_idx'), 1));
    return g;
  };
  DOLL.skin = part('skin');
  DOLL.face = part('face');
  DOLL.bones = hdr.bones;
  const t = hdr.table, k = t.RMAX / 65535;
  Object.assign(TAB, { Y0: t.Y0, DY: t.DY, NY: t.NY, NP: t.NP });
  const dec = (u) => { const f = new Float32Array(u.length); for (let i = 0; i < u.length; i++) f[i] = u[i] * k; return f; };
  TAB.T = dec(get('tab_T'));
  TAB.E = dec(get('tab_E'));
}

// Skin texture: skin pixels are peach, the painted base layer (underwear) is grey-white. The mask is 1 on skin.
function prepareSkin(im) {
  const c = document.createElement('canvas');
  c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const n = c.width * c.height, mask = new Float32Array(n);
  let sr = 0, sg = 0, sb = 0, sn = 0;
  for (let i = 0; i < n; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    const m = clamp((-20 - (b - r)) / 15, 0, 1);
    mask[i] = m;
    if (m > 0.9) { sr += r; sg += g; sb += b; sn++; }
  }
  Object.assign(SKIN, { data: d, mask, w: c.width, h: c.height });
  if (sn) SKIN.ref = [sr / sn, sg / sn, sb / sn];
}

// Loads everything the figure needs. Resolves once the meshes, tables and skin texture are ready.
export async function loadDoll(base = 'assets/') {
  const [buf, im] = await Promise.all([
    fetch(base + 'doll.bin').then((r) => { if (!r.ok) throw new Error('doll.bin ' + r.status); return r.arrayBuffer(); }),
    loadImage(base + 'doll_skin.webp'),
  ]);
  decode(buf);
  prepareSkin(im);
  DOLL.ready = true;
}

const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// The skin texture recoloured to a skin tone (hex). Cached per tone; the tone itself is the colour of the skin.
export function skinToneTexture(hex) {
  if (!SKIN.data) return null;
  if (TONES.has(hex)) { const t = TONES.get(hex); TONES.delete(hex); TONES.set(hex, t); return t; }
  const rgb = hexRgb(hex);
  const f = rgb.map((v, i) => v / SKIN.ref[i]);
  const c = document.createElement('canvas');
  c.width = SKIN.w; c.height = SKIN.h;
  const x = c.getContext('2d');
  const out = x.createImageData(c.width, c.height), o = out.data, d = SKIN.data, m = SKIN.mask;
  for (let i = 0, p = 0; i < m.length; i++, p += 4) {
    const k = m[i];
    o[p] = clamp(d[p] * (1 + k * (f[0] - 1)), 0, 255);
    o[p + 1] = clamp(d[p + 1] * (1 + k * (f[1] - 1)), 0, 255);
    o[p + 2] = clamp(d[p + 2] * (1 + k * (f[2] - 1)), 0, 255);
    o[p + 3] = 255;
  }
  x.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;                      // glTF convention: v = 0 is the top row
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  TONES.set(hex, t);
  while (TONES.size > MAX_TONES) { const [old, ot] = TONES.entries().next().value; TONES.delete(old); ot.dispose(); }
  return t;
}
