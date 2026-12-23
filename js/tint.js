// Recolours the light Gemini pictures. Garments: white takes the main colour (and its
// pattern), red takes the accent colour, dark lines stay dark. Hair: light grey takes the
// hair colour, with highlights and two-colour effects. Skin: only the skin pixels change.
import { hex2rgb, lum, mix, clamp, smooth } from './util.js';
import { paintPattern, hasPattern, PAT } from './tex.js';

const PX_PER_M = 800;                       // the doll's scale, for pattern sizes
const cache = new Map();
const KEEP = 14e6;                          // pixels of recoloured layers, about 56 MB
let held = 0;

function remember(key, make) {
  if (cache.has(key)) { const v = cache.get(key); cache.delete(key); cache.set(key, v); return v; }
  const v = make();
  cache.set(key, v);
  held += v.width * v.height;
  // the least recently used go first
  for (const [k, old] of cache) {
    if (held <= KEEP || k === key) break;
    held -= old.width * old.height;
    cache.delete(k);
  }
  return v;
}

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

function pixels(img) {
  const c = canvas(img.width, img.height), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  return [c, x, x.getImageData(0, 0, c.width, c.height)];
}

// Very dark colours get a lift so folds and lines can still be seen.
function readable(hex, floor = 0.2) { return lum(hex) < floor ? mix(hex, '#8a8290', 0.2) : hex; }

function patternPixels(pat, c1, c2, w, h, x0, y0) {
  const tile = canvas(256, 256);
  paintPattern(tile.getContext('2d'), pat, c1, c2, 256);
  const c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true });
  const p = x.createPattern(tile, 'repeat'), k = ((PAT[pat]?.size || 0.06) * PX_PER_M) / 256;
  // anchored to the doll, so two pieces with one pattern line up
  p.setTransform(new DOMMatrix().translate(-x0, -y0).scale(k, k));
  x.fillStyle = p; x.fillRect(0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
}

// How shiny each finish is: exponent of the shading curve and strength of the highlight.
const FINISH = {
  cotton: [1, 0], knit: [1.15, 0], satin: [1.7, 0.55], velvet: [1.45, 0.12], leather: [2.1, 0.5],
  sequin: [1.3, 0.35], sheer: [0.85, 0.1], fur: [0.9, 0.05], metal: [2.4, 0.8], pearl: [1.3, 0.6], gem: [2, 0.85], plastic: [1.5, 0.55],
};

// box = where the picture sits on the doll: [x, y, w, h]
export function tintGarment(img, box, spec, extra = {}) {
  const { c1, c2, pat } = spec, fin = extra.solid || spec.fin;
  const key = `g|${img.src}|${c1}|${c2}|${pat}|${fin}`;
  return remember(key, () => {
    const [c, x, data] = pixels(img), d = data.data, w = c.width, h = c.height;
    const base = hex2rgb(readable(c1)), accent = hex2rgb(readable(c2, 0.14));
    const tile = !extra.noPat && hasPattern(pat) ? patternPixels(pat, c1, c2, w, h, box[0], box[1]) : null;
    const [gamma, shine] = FINISH[fin] || FINISH.cotton;
    const sequin = fin === 'sequin';
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      if (!d[i + 3]) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const t = clamp((r - Math.max(g, b) - 34) / 80, 0, 1);       // how red: the accent parts
      let br, bg, bb;
      if (tile) { br = tile[i]; bg = tile[i + 1]; bb = tile[i + 2]; } else { br = base[0]; bg = base[1]; bb = base[2]; }
      // white fabric: multiply keeps the folds and the warm line colour of the drawing
      let fr = r / 248, fg = g / 248, fb = b / 248;
      if (t > 0) { const v = Math.min(1.06, r / 222); fr = fr + (v - fr) * t; fg = fg + (v - fg) * t; fb = fb + (v - fb) * t; br += (accent[0] - br) * t; bg += (accent[1] - bg) * t; bb += (accent[2] - bb) * t; }
      const v = (fr + fg + fb) / 3;
      let or = br * Math.pow(Math.min(1, fr), gamma), og = bg * Math.pow(Math.min(1, fg), gamma), ob = bb * Math.pow(Math.min(1, fb), gamma);
      if (shine) {
        // a soft diagonal band of light plus the brightest spots of the drawing
        const px = p % w, py = (p / w) | 0;
        const band = Math.max(0, Math.sin((px * 0.9 + py * 0.45) * 0.045)) ** 6;
        const k = shine * smooth(0.93, 1.02, v) * (0.35 + 0.65 * band);
        or += (255 - or) * k * 0.7; og += (255 - og) * k * 0.7; ob += (255 - ob) * k * 0.7;
      }
      if (sequin) {
        const px = p % w, py = (p / w) | 0;
        const n = ((px * 73856093) ^ (py * 19349663)) >>> 0;
        if (n % 37 === 0 && v > 0.8) { or += (255 - or) * 0.8; og += (255 - og) * 0.8; ob += (255 - ob) * 0.8; }
      }
      d[i] = or; d[i + 1] = og; d[i + 2] = ob;
      if (fin === 'sheer' && v > 0.75) d[i + 3] = d[i + 3] * 0.84;
    }
    x.putImageData(data, 0, 0);
    return c;
  });
}

// colours = { base, tip, streak }; layer = 'front' | 'back'; bottom = where the style ends on the doll.
// Colours depend only on the place on the doll, so the two layers join without a step.
export function tintHair(img, box, colors, layer, bottom) {
  const { base, tip, streak } = colors;
  const two = streak !== 'none' && tip !== base;
  const key = `h|${img.src}|${base}|${two ? tip : ''}|${two ? streak : ''}|${layer}`;
  return remember(key, () => {
    const [c, x, data] = pixels(img), d = data.data, w = c.width, h = c.height;
    const A = hex2rgb(readable(base, 0.17)), B = hex2rgb(readable(tip, 0.17));
    const [bx, by] = box;
    // share of the second colour at doll position (X, Y)
    const share = !two ? () => 0
      : streak === 'ombre' ? (X, Y) => smooth(360, 600, Y)
      : streak === 'tips' ? (X, Y) => smooth(80 + (bottom - 80) * 0.68, 80 + (bottom - 80) * 0.86, Y)
      : streak === 'inner' ? (X, Y) => smooth(415, 505, Y) * (1 - smooth(125, 195, Math.abs(X - 479)))
      // one lock at the front, bending with the strands
      : (X, Y) => { const u = X + (Y - 190) * 0.24 + 9 * Math.sin(Y / 38); return smooth(372, 408, u) * (1 - smooth(428, 466, u)); };
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      if (!d[i + 3]) continue;
      const v = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 214;     // 1 = plain hair
      const s = share(bx + (p % w), by + ((p / w) | 0));
      const cr = A[0] + (B[0] - A[0]) * s, cg = A[1] + (B[1] - A[1]) * s, cb = A[2] + (B[2] - A[2]) * s;
      if (v <= 1) {
        const k = v * v * 0.35 + v * 0.65;
        d[i] = cr * k; d[i + 1] = cg * k; d[i + 2] = cb * k;
      } else {
        const k = clamp((v - 1) / 0.19, 0, 1) * 0.55;
        d[i] = cr + (255 - cr) * k; d[i + 1] = cg + (255 - cg) * k; d[i + 2] = cb + (255 - cb) * k;
      }
    }
    x.putImageData(data, 0, 0);
    return c;
  });
}

// ref = the doll's own skin colour [r, g, b]
export function tintSkin(img, ref, skin) {
  return remember(`s|${img.src}|${skin}`, () => {
    const [c, x, data] = pixels(img), d = data.data;
    const to = hex2rgb(skin), k = [to[0] / ref[0], to[1] / ref[1], to[2] / ref[2]];
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const s = clamp((d[i] - d[i + 2] - 5) / 20, 0, 1);        // skin and its lines are warm
      if (!s) continue;
      for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, d[i + j] * (1 + (k[j] - 1) * s));
    }
    x.putImageData(data, 0, 0);
    return c;
  });
}
