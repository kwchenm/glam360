// QR codes, byte mode, versions 1-20. qr(text) gives a square array of rows of booleans.
const EC = { // per version: [check bytes per block, blocks]
  M: [0, [10, 1], [16, 1], [26, 1], [18, 2], [24, 2], [16, 4], [18, 4], [22, 4], [22, 5], [26, 5], [30, 5], [22, 8], [22, 9], [24, 9], [24, 10], [28, 10], [28, 11], [26, 13], [26, 14], [26, 16]],
  L: [0, [7, 1], [10, 1], [15, 1], [20, 1], [26, 1], [18, 2], [20, 2], [24, 2], [30, 2], [18, 4], [20, 4], [24, 4], [26, 4], [30, 4], [22, 6], [24, 6], [28, 6], [30, 6], [28, 7], [28, 8]],
};
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
function checkBytes(data, n) {
  let g = [1];
  for (let i = 0; i < n; i++) { const h = [...g, 0]; g.forEach((c, j) => { h[j + 1] ^= mul(c, EXP[i]); }); g = h; }
  const r = new Array(n).fill(0);
  for (const d of data) { const f = d ^ r.shift(); r.push(0); for (let i = 0; i < n; i++) r[i] ^= mul(g[i + 1], f); }
  return r;
}
const align = (v) => {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2, size = v * 4 + 17, step = Math.ceil((size - 13) / (n * 2 - 2)) * 2, out = [6];
  for (let p = size - 7; out.length < n; p -= step) out.splice(1, 0, p);
  return out;
};
function rawBits(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; }
  return r;
}
const room = (v, l) => (rawBits(v) >> 3) - EC[l][v][0] * EC[l][v][1];
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 0, l = 'M';
  const fits = (V, E) => 4 + (V < 10 ? 8 : 16) + bytes.length * 8 <= room(V, E) * 8;
  // medium error correction while the squares stay large enough to scan, then low
  for (let i = 1; i <= 9 && !v; i++) if (fits(i, 'M')) v = i;
  if (!v) { l = 'L'; for (let i = 7; i <= 20 && !v; i++) if (fits(i, 'L')) v = i; }
  if (!v) throw new Error('too long for a QR code');
  // data bits
  const bits = [], put = (n, len) => { for (let i = len - 1; i >= 0; i--) bits.push((n >> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  const cap = room(v, l) * 8;
  put(0, Math.min(4, cap - bits.length)); put(0, (8 - (bits.length % 8)) % 8);
  for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) put(p, 8);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  // blocks with their check bytes, interleaved
  const [ecn, nb] = EC[l][v], total = rawBits(v) >> 3, short = nb - (total % nb), len = Math.floor(total / nb) - ecn;
  const blocks = []; let k = 0;
  for (let i = 0; i < nb; i++) { const d = data.slice(k, k += len + (i < short ? 0 : 1)); blocks.push([d, checkBytes(d, ecn)]); }
  const out = [];
  for (let i = 0; i <= len; i++) for (const [d] of blocks) if (i < d.length) out.push(d[i]);
  for (let i = 0; i < ecn; i++) for (const [, e] of blocks) out.push(e[i]);
  // the fixed patterns
  const n = v * 4 + 17, m = Array.from({ length: n }, () => new Array(n).fill(false)), fix = m.map((r) => r.slice());
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = !!on; fix[y][x] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  const al = align(v), z = al.length - 1;
  al.forEach((cx, i) => al.forEach((cy, j) => {
    if ((!i && !j) || (!i && j === z) || (i === z && !j)) return;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }));
  const format = (mask) => {
    const d = ((l === 'M' ? 0 : 1) << 3) | mask; let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, at = (i) => (b >> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, at(i));
    set(8, 7, at(6)); set(8, 8, at(7)); set(7, 8, at(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, at(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, at(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, at(i));
    set(8, n - 8, true);
  };
  format(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, (b >> i) & 1); set(c, a, (b >> i) & 1); }
  }
  // data, zigzag from the bottom right
  let i = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let q = 0; q < n; q++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - q : q;
      if (!fix[y][x] && i < out.length * 8) { m[y][x] = !!((out[i >> 3] >> (7 - (i & 7))) & 1); i++; }
    }
  }
  const flip = (k) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fix[y][x] && MASK[k](x, y) === 0) m[y][x] = !m[y][x]; };
  let best = 0, low = Infinity;
  for (let k = 0; k < 8; k++) { flip(k); format(k); const p = penalty(m, n); if (p < low) { low = p; best = k; } flip(k); }
  flip(best); format(best);
  return m;
}
function penalty(m, n) {
  let p = 0, dark = 0;
  for (const at of [(a, b) => m[a][b], (a, b) => m[b][a]]) for (let a = 0; a < n; a++) {
    let run = 1, s = '';
    for (let b = 0; b < n; b++) { s += at(a, b) ? 1 : 0; if (b && at(a, b) === at(a, b - 1)) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
    for (let b = 0; b + 11 <= n; b++) { const w = s.slice(b, b + 11); if (w === '10111010000' || w === '00001011101') p += 40; }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (m[y][x]) dark++;
    if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) p += 3;
  }
  return p + Math.floor(Math.abs((dark * 20) / (n * n) - 10)) * 10;
}
