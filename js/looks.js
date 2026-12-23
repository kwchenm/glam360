// The look: what she wears, her hair and makeup. Presets, the daily theme,
// the stylist score, a random stylist and a short code for sharing.
import { ITEMS, ITEM, TAGS, bySlot, isHidden } from './items.js';
import { HAIR_STYLES, BANGS, HAIR_COLORS, STREAKS, shownHair } from './hair.js';
import { OPT, PALETTE, MK_DEFAULT } from './face.js';
import { PATTERNS, FINISHES } from './tex.js';
import { POSES } from './poses.js';
import { BGS } from './stage.js';
import { hex2hsl, hex2rgb, rgb2hex, hueDist, rng, hashStr } from './util.js';

// Garment colours offered in the picker (a custom colour is always possible too).
export const SWATCHES = [
  '#ffffff', '#f7f3ec', '#efe2d0', '#d9c4a8', '#c9a27a', '#8a6a4a', '#5a3a26', '#2a2226', '#1d1a1c', '#8a8a8a', '#c0c4cc',
  '#fde2e4', '#f6c9d6', '#f4a6c0', '#e88aa0', '#e0456a', '#c8304a', '#b3202e', '#7a1f2e',
  '#f7b08a', '#ffb56b', '#e8c46a', '#f2e3a0', '#d6e8c4', '#a8c98a', '#6f9a5a', '#1f5a3a', '#6aa89a',
  '#dbe9f6', '#9ad0e0', '#8fb0d8', '#4a6fa5', '#2a3a66', '#e6dcf2', '#c4b0d6', '#b08ad0', '#6a5aa8', '#e9c77b', '#d9dde3',
];

export const THEMES = [
  { id: 'xmas', name: '聖誕派對', desc: '紅、白、金加一點毛絨，打扮成最閃亮的聖誕女孩', tags: ['xmas', 'party', 'cute', 'winter'], bg: 'xmas', colors: ['#b3202e', '#ffffff', '#e9c77b', '#1f5a3a'] },
  { id: 'french', name: '法式慵懶', desc: '條紋、貝雷帽與紅唇，隨性卻有味道', tags: ['french', 'elegant', 'retro'], bg: 'cream', colors: ['#2a3a66', '#ffffff', '#c8304a', '#efe2d0'] },
  { id: 'school', name: '學院日常', desc: '百褶裙、蝴蝶結和小皮鞋，青春感滿分', tags: ['school', 'cute', 'sweet'], bg: 'sky', colors: ['#2a3a66', '#ffffff', '#c8304a', '#c9a27a'] },
  { id: 'office', name: '質感通勤', desc: '俐落剪裁加上溫柔色，上班也要好看', tags: ['office', 'elegant', 'french'], bg: 'cream', colors: ['#efe2d0', '#2b2b33', '#c9a27a', '#ffffff'] },
  { id: 'y2k', name: '甜酷 Y2K', desc: '短版上衣、厚底鞋、愛心墨鏡，甜與酷一次擁有', tags: ['y2k', 'cool', 'street', 'cute'], bg: 'night', colors: ['#ff7aa2', '#9ad0e0', '#1d1d22', '#f4c4d4'] },
  { id: 'ballet', name: '芭蕾少女', desc: '紗裙、暖腿套與平底鞋，輕盈又溫柔', tags: ['ballet', 'sweet', 'elegant'], bg: 'blush', colors: ['#f6c9d6', '#fff4ec', '#f4a6c0', '#ffffff'] },
  { id: 'gala', name: '紅毯之夜', desc: '禮服、公主鞋和閃亮飾品，今晚妳是主角', tags: ['party', 'luxe', 'elegant'], bg: 'night', colors: ['#c8304a', '#1d1a1c', '#e9c77b', '#2a2f5a'] },
  { id: 'beach', name: '海島度假', desc: '草帽、荷葉領上衣和涼鞋，帶著陽光出發', tags: ['beach', 'casual', 'forest'], bg: 'beach', colors: ['#9ad0e0', '#ffffff', '#f4ead8', '#ffb56b'] },
  { id: 'street', name: '街頭運動', desc: '帽T、運動褲與球鞋，舒服才是王道', tags: ['street', 'sporty', 'casual'], bg: 'sky', colors: ['#d9d2e9', '#1d1a1c', '#ffffff', '#b9b2a6'] },
  { id: 'winter', name: '冬日暖暖', desc: '羽絨、圍巾和毛帽，冷天也要可愛', tags: ['winter', 'casual', 'cute'], bg: 'xmas', colors: ['#f4f0ea', '#c8304a', '#c9a27a', '#4a6fa5'] },
  { id: 'forest', name: '森林系女孩', desc: '碎花、蛋糕裙與花環，像走進童話森林', tags: ['forest', 'sweet', 'retro'], bg: 'sakura', colors: ['#f4ead8', '#c98a6b', '#6f9a5a', '#fffaf4'] },
  { id: 'oriental', name: '東方韻味', desc: '旗袍、漢服與珍珠，優雅的東方美', tags: ['chinese', 'elegant', 'luxe'], bg: 'sakura', colors: ['#b8243a', '#e9c77b', '#f4c4d4', '#1d1614'] },
  { id: 'cool', name: '酷女孩', desc: '皮衣、靴子和金屬配件，帥氣登場', tags: ['cool', 'street', 'y2k'], bg: 'night', colors: ['#1d1a1c', '#ffffff', '#c0c4cc', '#7a1f2e'] },
  { id: 'date', name: '約會甜心', desc: '泡泡袖、愛心項鍊與粉嫩色，甜度剛剛好', tags: ['sweet', 'cute', 'french'], bg: 'sakura', colors: ['#f4c4d4', '#fff8ee', '#e0456a', '#c9a27a'] },
];
export const THEME = Object.fromEntries(THEMES.map((t) => [t.id, t]));
export function dayKey(d = new Date()) { return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
export function dailyTheme(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  if (m === 12 && day >= 18 && day <= 31) return THEME.xmas;
  const n = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5);
  const pool = THEMES.filter((t) => t.id !== 'xmas');
  return pool[(hashStr('glam' + n) % pool.length)];
}

const H = (style, bangs, base = '#4a3226', tip = null, streak = 'none') => ({ style, bangs, base, tip: tip || base, streak });
const MK = (o = {}) => ({ ...MK_DEFAULT, ...o, extras: o.extras || [...MK_DEFAULT.extras] });
const I = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? { id: v } : v]));
export const PRESETS = [
  { id: 'xmas-sweet', name: '聖誕甜心', theme: 'xmas', skin: '#f6d7c6', hair: H('twin', 'air', '#4a3226', '#a8774f', 'ombre'), pose: 'heart', bg: 'xmas',
    mk: MK({ shadow: 'glitter', shC1: '#e8c46a', shC2: '#c98a6b', blush: 'tipsy', blushC: '#f48c9a', lipC: '#c8304a', expr: 'grin', extras: ['aegyo', 'highlight', 'star'] }),
    items: I({ dress: 'xmasdress', hat: 'santa', legwear: { id: 'knee', c1: '#ffffff', c2: '#ffffff' }, shoes: 'mary', ear: 'bells' }) },
  { id: 'reindeer', name: '麋鹿女孩', theme: 'xmas', skin: '#f6d7c6', hair: H('wavy', 'curtain', '#6b4a35', '#c79a6b', 'ombre'), pose: 'cute', bg: 'xmas',
    mk: MK({ eye: 'big', blush: 'round', blushC: '#f48c9a', nose: true, lipC: '#e0456a', extras: ['aegyo', 'nose', 'freckle'] }),
    items: I({ dress: { id: 'knitdress', c1: '#b3202e', c2: '#ffffff' }, hairacc: 'antlers', legwear: 'tights', shoes: 'ankleboot', neck: 'heartneck' }) },
  { id: 'french', name: '法式午後', theme: 'french', skin: '#f6d7c6', hair: H('bob', 'blunt', '#2e211c'), pose: 'walk', bg: 'cream',
    mk: MK({ eye: 'almond', liner: 'cat', shadow: 'none', blush: 'lifted', blushC: '#e07a6a', lip: 'full', lipFin: 'matte', lipC: '#c8304a', expr: 'smile', extras: ['highlight', 'mole'] }),
    items: I({ top: 'breton', bottom: { id: 'wide', c1: '#f4ead8', c2: '#8a6a4a' }, shoes: { id: 'flat', c1: '#1d1a1c', c2: '#1d1a1c', fin: 'leather' }, hat: { id: 'beret', c1: '#1d1a1c' }, ear: 'pearl', bag: 'basket' }) },
  { id: 'school', name: '學院少女', theme: 'school', skin: '#fbe4d8', hair: H('twin', 'blunt', '#2e211c'), pose: 'cute', bg: 'sky',
    mk: MK({ eye: 'big', lash: 'doll', blush: 'round', lip: 'small', lipC: '#f08aa0', expr: 'grin', extras: ['aegyo', 'highlight'] }),
    items: I({ top: 'sailor', bottom: 'pleat', legwear: 'knee', shoes: 'loafer', hairacc: { id: 'bow', c1: '#c8304a' }, bag: 'backpack' }) },
  { id: 'office', name: '質感通勤', theme: 'office', skin: '#f6d7c6', hair: H('lob', 'side', '#4a3226'), pose: 'hip', bg: 'cream',
    mk: MK({ eye: 'almond', shadow: 'wash', shC1: '#d98c7a', liner: 'natural', blush: 'lifted', blushC: '#f59a84', lip: 'natural', lipFin: 'matte', lipC: '#b0506a', expr: 'smile', extras: ['highlight', 'contour'] }),
    items: I({ top: 'shirt', bottom: { id: 'pencil', c1: '#2b2b33' }, outer: { id: 'blazer', c1: '#efe2d0', c2: '#e9c77b' }, shoes: 'pump', ear: 'pearl', bag: 'handbag' }) },
  { id: 'y2k', name: '甜酷 Y2K', theme: 'y2k', skin: '#f6d7c6', hair: H('buns', 'blunt', '#2e211c', '#e89ab0', 'front'), pose: 'hip', bg: 'night',
    mk: MK({ eye: 'cat', liner: 'wing', lash: 'manga', iris: 'heart', irisC: '#d68aa8', shadow: 'glitter', shC1: '#f3a6c8', blush: 'heart', blushC: '#f3a6c8', lipFin: 'shimmer', lipC: '#ff7a6a', expr: 'wink', extras: ['gems', 'heart'] }),
    items: I({ top: { id: 'crop', c1: '#ff9ec4', c2: '#1d1d22' }, bottom: { id: 'flare', c1: '#4a6fa5', c2: '#e8c46a', pat: 'denim', fin: 'cotton' }, shoes: 'platform', neck: 'choker', glasses: 'heartsg', bag: 'heartbag' }) },
  { id: 'ballet', name: '芭蕾少女', theme: 'ballet', skin: '#fbe4d8', hair: H('bun', 'air', '#6b4a35'), pose: 'cute', bg: 'blush',
    mk: MK({ shadow: 'gradient', shC1: '#f7e3e8', shC2: '#e8a0a0', blush: 'tipsy', blushC: '#f7a8b0', lip: 'small', lipC: '#f08aa0', expr: 'smile', extras: ['aegyo', 'highlight', 'lines'] }),
    items: I({ outer: { id: 'cardi', c1: '#fff4ec', c2: '#ffffff' }, top: { id: 'tube', c1: '#f6c9d6', c2: '#ffffff' }, bottom: 'tulle', legwear: 'warmer', shoes: 'flat', hairacc: { id: 'headband', c1: '#f4c4d4', fin: 'satin' } }) },
  { id: 'gala', name: '紅毯女神', theme: 'gala', skin: '#f1c9ae', hair: H('wavy', 'side', '#2e211c', '#6b4a35', 'ombre'), pose: 'walk', bg: 'night',
    mk: MK({ eye: 'almond', shadow: 'smoky', shC1: '#a5617e', shC2: '#3a2a2e', liner: 'cat', lash: 'doll', blush: 'lifted', blushC: '#d86a7a', lip: 'full', lipFin: 'gloss', lipC: '#a8243a', expr: 'cool', extras: ['highlight', 'contour', 'mole'] }),
    items: I({ dress: 'gown', shoes: { id: 'sandal', c1: '#e8c77a' }, ear: 'drops', neck: 'layered', bag: 'chainbag' }) },
  { id: 'forest', name: '森林系', theme: 'forest', skin: '#f6d7c6', hair: H('braids', 'air', '#8a5a3a', '#c79a6b', 'ombre'), pose: 'think', bg: 'sakura',
    mk: MK({ shadow: 'wash', shC1: '#d9a066', blush: 'sunburn', blushC: '#f59a84', lip: 'natural', lipC: '#d0708a', expr: 'smile', extras: ['freckle', 'aegyo'] }),
    items: I({ top: { id: 'ruffle', c1: '#fffaf4' }, bottom: 'tier', legwear: 'frill', shoes: { id: 'mary', c1: '#8a5a3a', fin: 'leather' }, hairacc: 'flowers', bag: 'basket' }) },
  { id: 'qipao', name: '東方旗袍', theme: 'oriental', skin: '#f6d7c6', hair: H('bun', 'side', '#1d1614'), pose: 'stand', bg: 'sakura',
    mk: MK({ eye: 'almond', liner: 'wing', shadow: 'outerV', shC1: '#e8a0a0', shC2: '#b8706a', blush: 'lifted', blushC: '#e88aa8', lip: 'heart', lipFin: 'matte', lipC: '#c8304a', expr: 'smile', extras: ['highlight'] }),
    items: I({ dress: 'qipao', shoes: { id: 'pump', c1: '#1d1a1c', c2: '#1d1a1c' }, ear: 'pearl', hairacc: 'pearlclip', bag: { id: 'handbag', c1: '#f4c4d4', c2: '#e9c77b' } }) },
  { id: 'beach', name: '海島度假', theme: 'beach', skin: '#eab996', hair: H('long', 'air', '#6b4a35', '#c79a6b', 'ombre'), pose: 'wave', bg: 'beach',
    mk: MK({ shadow: 'wash', shC1: '#f4c7a1', blush: 'sunburn', blushC: '#f59a84', lipFin: 'gloss', lipC: '#ff7a6a', expr: 'grin', extras: ['freckle', 'highlight'] }),
    items: I({ top: 'offsh', bottom: 'shorts', shoes: 'sandal', hat: 'straw', ear: 'hoops', bag: 'basket' }) },
  { id: 'street', name: '街頭運動', theme: 'street', skin: '#f1c9ae', hair: H('pony', 'none', '#2e211c'), pose: 'walk', bg: 'sky',
    mk: MK({ shadow: 'none', liner: 'natural', blush: 'round', blushC: '#f7b08a', lip: 'natural', lipC: '#d98880', expr: 'cool', extras: ['highlight'] }),
    items: I({ top: 'hoodie', bottom: 'jogger', legwear: 'crew', shoes: 'sneaker', hat: { id: 'cap', c1: '#1d1a1c', c2: '#ffffff' }, bag: 'crossbody' }) },
  { id: 'winter', name: '冬日暖暖', theme: 'winter', skin: '#fbe4d8', hair: H('long', 'curtain', '#4a3226'), pose: 'cute', bg: 'xmas',
    mk: MK({ blush: 'tipsy', blushC: '#f48c9a', extras: ['nose', 'aegyo'], lipC: '#e07a7a', expr: 'smile' }),
    items: I({ top: { id: 'turtle', c1: '#efe2d0' }, outer: 'puffer', bottom: 'jeans', shoes: 'combat', hat: 'beanie', neck: 'scarf' }) },
  { id: 'luxe', name: '優雅名媛', theme: 'office', skin: '#f6d7c6', hair: H('halfup', 'curtain', '#4a3226', '#a8774f', 'ombre'), pose: 'hip', bg: 'blush',
    mk: MK({ eye: 'almond', shadow: 'gradient', shC1: '#f4c7a1', shC2: '#9a6a4a', liner: 'wing', blush: 'lifted', lip: 'full', lipC: '#b0506a', expr: 'smile', extras: ['highlight', 'contour'] }),
    items: I({ outer: 'tweed', top: { id: 'cami', c1: '#1d1a1c', c2: '#1d1a1c' }, bottom: { id: 'aline', c1: '#f5efe6', c2: '#1d1a1c' }, shoes: { id: 'pump', c1: '#1d1a1c', c2: '#1d1a1c' }, neck: 'pearls', bag: 'chainbag' }) },
  { id: 'princess', name: '公主夢', theme: 'date', skin: '#fbe4d8', hair: H('long', 'air', '#e2c49a', '#f1dfc0', 'ombre'), pose: 'heart', bg: 'sakura',
    mk: MK({ eye: 'big', iris: 'star', irisC: '#7ab0d8', lash: 'doll', shadow: 'glitter', shC1: '#f3a6c8', blush: 'round', blushC: '#f3a6c8', lip: 'small', lipC: '#f08aa0', expr: 'grin', extras: ['aegyo', 'gems', 'highlight'] }),
    items: I({ dress: 'princess', hairacc: 'tiara', shoes: { id: 'mary', c1: '#ffffff', c2: '#ffffff' }, legwear: 'frill', neck: 'pearls' }) },
  { id: 'cool', name: '酷女孩', theme: 'cool', skin: '#f1c9ae', hair: H('wolf', 'curtain', '#1d1614', '#7a2a2a', 'inner'), pose: 'hip', bg: 'night',
    mk: MK({ eye: 'cat', brow: 'straight', liner: 'smoky', shadow: 'smoky', shC1: '#5a3a3a', shC2: '#3a2a2e', blush: 'none', lipFin: 'matte', lipC: '#7a3a3a', expr: 'cool', extras: ['contour'] }),
    items: I({ outer: 'biker', top: 'tee', bottom: { id: 'jeans', c1: '#2a2a30' }, shoes: 'combat', neck: 'layered', glasses: 'cateye' }) },
  { id: 'hanfu', name: '漢服仙女', theme: 'oriental', skin: '#fbe4d8', hair: H('long', 'air', '#1d1614'), pose: 'think', bg: 'sakura',
    mk: MK({ eye: 'droopy', brow: 'soft', shadow: 'gradient', shC1: '#f2b8b5', shC2: '#d98c7a', liner: 'puppy', blush: 'tipsy', blushC: '#f7a8b0', lip: 'heart', lipFin: 'gradient', lipC: '#e0456a', expr: 'smile', extras: ['highlight', 'gems'] }),
    items: I({ dress: 'hanfu', shoes: { id: 'flat', c1: '#f4c4d4' }, hairacc: 'pearlclip', ear: 'drops' }) },
  { id: 'denim', name: '文青牛仔', theme: 'street', skin: '#f6d7c6', hair: H('lob', 'air', '#6b4a35'), pose: 'stand', bg: 'sky',
    mk: MK({ shadow: 'wash', shC1: '#f4c7a1', blush: 'round', lipC: '#d98880', expr: 'smile' }),
    items: I({ outer: 'denimjk', dress: 'sundress', shoes: 'sneaker', glasses: 'round', bag: 'crossbody' }) },
  { id: 'fur', name: '毛絨奢華', theme: 'gala', skin: '#f6d7c6', hair: H('wavy', 'none', '#6b4a35', '#c79a6b', 'ombre'), pose: 'walk', bg: 'night',
    mk: MK({ eye: 'almond', shadow: 'glitter', shC1: '#e8c46a', shC2: '#9a6a4a', liner: 'wing', lash: 'doll', lip: 'full', lipC: '#a8243a', expr: 'cool', extras: ['highlight', 'contour'] }),
    items: I({ outer: 'furcoat', dress: 'mgown', shoes: 'sandal', neck: 'heartneck', ear: 'drops' }) },
  { id: 'date', name: '約會甜心', theme: 'date', skin: '#fbe4d8', hair: H('halfup', 'air', '#6b4a35', '#c79a6b', 'ombre'), pose: 'heart', bg: 'sakura',
    mk: MK({ eye: 'big', shadow: 'gradient', shC1: '#f7e3e8', shC2: '#e8a0a0', blush: 'round', blushC: '#f7a8b0', lip: 'heart', lipC: '#e0456a', expr: 'grin', extras: ['aegyo', 'highlight', 'lines'] }),
    items: I({ top: 'puff', bottom: { id: 'circle', c1: '#f4c4d4' }, shoes: 'mary', hairacc: 'bow', neck: 'heartneck', bag: { id: 'handbag', c1: '#ffffff', c2: '#e0456a' } }) },
];
export const PRESET = Object.fromEntries(PRESETS.map((p) => [p.id, p]));

export const clone = (o) => JSON.parse(JSON.stringify(o));
export function defaultLook() {
  const t = dailyTheme(), p = PRESETS.find((x) => x.theme === t.id) || PRESETS[0];
  return fromPreset(p);
}
export function fromPreset(p) {
  return normalize({ skin: p.skin, hair: clone(p.hair), mk: clone(p.mk), items: clone(p.items), pose: p.pose, bg: p.bg, preset: p.id });
}
// Fill in defaults and drop anything unknown, so a stored or decoded look is always safe to build.
export function normalize(s) {
  const out = { skin: typeof s?.skin === 'string' ? s.skin : PALETTE.skin[1], hair: {}, mk: { ...MK_DEFAULT }, items: {}, pose: 'stand', bg: 'blush' };
  const h = s?.hair || {};
  out.hair = {
    style: shownHair().some((x) => x.id === h.style) ? h.style : 'long', bangs: BANGS.some((x) => x.id === h.bangs) ? h.bangs : 'air',
    base: isHex(h.base) ? h.base : '#4a3226', tip: isHex(h.tip) ? h.tip : isHex(h.base) ? h.base : '#4a3226', streak: STREAKS.some((x) => x.id === h.streak) ? h.streak : 'none',
  };
  const mk = s?.mk || {};
  for (const k of Object.keys(OPT)) if (k !== 'extras' && OPT[k].some(([id]) => id === mk[k])) out.mk[k] = mk[k];
  for (const k of ['browC', 'shC1', 'shC2', 'linerC', 'irisC', 'irisC2', 'blushC', 'lipC']) if (isHex(mk[k])) out.mk[k] = mk[k];
  out.mk.blushA = typeof mk.blushA === 'number' ? Math.max(0, Math.min(1, mk.blushA)) : MK_DEFAULT.blushA;
  out.mk.extras = Array.isArray(mk.extras) ? mk.extras.filter((e) => OPT.extras.some(([id]) => id === e)) : [...MK_DEFAULT.extras];
  for (const [slot, spec] of Object.entries(s?.items || {})) {
    const it = spec && ITEM[spec.id];
    if (!it || it.slot !== slot || isHidden(it.id)) continue;
    const r = { id: it.id };
    if (isHex(spec.c1)) r.c1 = spec.c1;
    if (isHex(spec.c2)) r.c2 = spec.c2;
    if (PATTERNS.some((p) => p.id === spec.pat)) r.pat = spec.pat;
    if (FINISHES.some((f) => f.id === spec.fin)) r.fin = spec.fin;
    out.items[slot] = r;
  }
  if (out.items.dress) { delete out.items.top; delete out.items.bottom; }
  else { out.items.top = out.items.top || { id: 'tee' }; out.items.bottom = out.items.bottom || { id: 'pleat' }; }
  if (POSES.some((p) => p.id === s?.pose)) out.pose = s.pose;
  if (BGS.some((b) => b.id === s?.bg)) out.bg = s.bg;
  if (s?.preset) out.preset = s.preset;
  return out;
}
const isHex = (h) => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h);
// Item spec with every field filled from the item's own defaults.
export function resolved(spec) {
  const it = ITEM[spec.id];
  return { id: it.id, c1: spec.c1 || it.c1, c2: spec.c2 || it.c2, pat: spec.pat || it.pat, fin: spec.fin || it.fin };
}

// ---------- share code: bytes -> base62, only letters and digits so it survives #look-<code> ----------
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const CT = [];
{
  const seen = new Set();
  const add = (c) => { if (!isHex(c)) return; c = c.toLowerCase(); if (!seen.has(c) && CT.length < 255) { seen.add(c); CT.push(c); } };
  [...SWATCHES, ...PALETTE.skin, ...HAIR_COLORS, ...PALETTE.brow, ...PALETTE.shadow, ...PALETTE.liner, ...PALETTE.iris, ...PALETTE.blush, ...PALETTE.lip].forEach(add);
  for (const it of ITEMS) { add(it.c1); add(it.c2); }
}
const CI = new Map(CT.map((c, i) => [c, i]));
const MKO = ['eye', 'brow', 'shadow', 'liner', 'lash', 'iris', 'blush', 'lip', 'lipFin', 'expr'];
const MKC = ['browC', 'shC1', 'shC2', 'linerC', 'irisC', 'irisC2', 'blushC', 'lipC'];
const idx = (arr, id) => Math.max(0, arr.findIndex((x) => (Array.isArray(x) ? x[0] : x.id) === id));
export function encodeLook(s) {
  const b = [], u8 = (v) => b.push(v & 255);
  const col = (h) => { h = (h || '#ffffff').toLowerCase(); const i = CI.get(h); if (i !== undefined) u8(i); else { u8(255); hex2rgb(h).forEach(u8); } };
  u8(1);
  col(s.skin);
  u8(idx(HAIR_STYLES, s.hair.style)); u8((idx(BANGS, s.hair.bangs) << 4) | idx(STREAKS, s.hair.streak)); col(s.hair.base); col(s.hair.tip);
  for (const k of MKO) u8(idx(OPT[k], s.mk[k]));
  for (const k of MKC) col(s.mk[k]);
  u8(Math.round((s.mk.blushA ?? 0.5) * 100));
  let ex = 0; OPT.extras.forEach(([id], i) => { if (s.mk.extras.includes(id)) ex |= 1 << i; }); u8(ex >> 8); u8(ex);
  u8(idx(POSES, s.pose)); u8(idx(BGS, s.bg));
  const its = Object.values(s.items).filter((x) => x && ITEM[x.id]);
  u8(its.length);
  for (const spec of its) { const r = resolved(spec); u8(ITEMS.indexOf(ITEM[r.id])); col(r.c1); col(r.c2); u8((idx(PATTERNS, r.pat) << 3) | idx(FINISHES, r.fin)); }
  let n = 1n; for (const v of b) n = (n << 8n) | BigInt(v);
  let out = ''; while (n > 0n) { out = B62[Number(n % 62n)] + out; n /= 62n; }
  return out;
}
export function decodeLook(code) {
  try {
    let n = 0n;
    for (const ch of String(code).trim()) { const i = B62.indexOf(ch); if (i < 0) return null; n = n * 62n + BigInt(i); }
    const b = []; while (n > 1n) { b.unshift(Number(n & 255n)); n >>= 8n; }
    if (n !== 1n) return null;
    let p = 0; const u8 = () => { if (p >= b.length) throw new Error('short'); return b[p++]; };
    const col = () => { const v = u8(); return v < 255 ? CT[v] || '#ffffff' : rgb2hex(u8(), u8(), u8()); };
    if (u8() !== 1) return null;
    const s = { skin: col(), hair: {}, mk: {}, items: {} };
    s.hair.style = HAIR_STYLES[u8()]?.id; const bs = u8(); s.hair.bangs = BANGS[bs >> 4]?.id; s.hair.streak = STREAKS[bs & 15]?.id; s.hair.base = col(); s.hair.tip = col();
    for (const k of MKO) s.mk[k] = OPT[k][u8()]?.[0];
    for (const k of MKC) s.mk[k] = col();
    s.mk.blushA = u8() / 100;
    const ex = (u8() << 8) | u8(); s.mk.extras = OPT.extras.filter((_, i) => ex & (1 << i)).map(([id]) => id);
    s.pose = POSES[u8()]?.id; s.bg = BGS[u8()]?.id;
    const k = u8();
    for (let i = 0; i < k; i++) {
      const it = ITEMS[u8()], c1 = col(), c2 = col(), pf = u8();
      if (it) s.items[it.slot] = { id: it.id, c1, c2, pat: PATTERNS[pf >> 3]?.id, fin: FINISHES[pf & 7]?.id };
    }
    return normalize(s);
  } catch { return null; }
}

// ---------- stylist score ----------
const AREA = { dress: 1.3, top: 1, bottom: 1, outer: 1.1, shoes: 0.45, legwear: 0.35, hat: 0.4, bag: 0.35, neck: 0.25, hairacc: 0.2, ear: 0.15, glasses: 0.2 };
const ACC = ['hat', 'hairacc', 'ear', 'neck', 'glasses', 'bag'];
function chroma(h) { const [hh, s, l] = hex2hsl(h); return { h: hh, c: s * (1 - Math.abs(2 * l - 1)), l }; }
export function styleTags(s) {
  const w = {};
  for (const [slot, spec] of Object.entries(s.items)) { const it = ITEM[spec.id]; if (!it) continue; it.tags.forEach((t, i) => { w[t] = (w[t] || 0) + (AREA[slot] || 0.3) * (i === 0 ? 1.2 : 1); }); }
  const hs = HAIR_STYLES.find((x) => x.id === s.hair.style); hs?.tags.forEach((t) => { w[t] = (w[t] || 0) + 0.4; });
  return Object.entries(w).sort((a, b) => b[1] - a[1]).map(([t]) => t);
}
export function styleName(s) {
  const t = styleTags(s);
  if (!t.length) return '素顏模特兒';
  return t.length > 1 ? `${TAGS[t[0]]}${TAGS[t[1]]}風` : `${TAGS[t[0]]}風`;
}
export function scoreLook(s, theme) {
  const worn = Object.entries(s.items).map(([slot, spec]) => ({ slot, spec: resolved(spec), it: ITEM[spec.id] })).filter((x) => x.it);
  // 1. theme fit
  let tm = 0, tw = 0;
  for (const { slot, it } of worn) {
    const w = AREA[slot] || 0.3, hit = it.tags.filter((t) => theme.tags.includes(t)).length;
    tw += w; tm += w * (hit >= 2 ? 1 : hit === 1 ? 0.78 : 0.2);
  }
  const hs = HAIR_STYLES.find((x) => x.id === s.hair.style), hh = hs ? hs.tags.filter((t) => theme.tags.includes(t)).length : 0;
  tw += 0.5; tm += 0.5 * (hh ? 1 : 0.45);
  const fit = tw ? tm / tw : 0;
  // 2. colour harmony
  const cols = [];
  for (const { slot, spec } of worn) { const a = AREA[slot] || 0.3; cols.push([spec.c1, a]); if (spec.pat !== 'solid') cols.push([spec.c2, a * 0.4]); }
  const chrom = cols.map(([c, a]) => ({ ...chroma(c), a, hex: c })).filter((x) => x.c > 0.14);
  const groups = [];
  for (const x of chrom.sort((a, b) => b.a - a.a)) { const g = groups.find((g) => hueDist(g.h, x.h) < 38); if (g) g.a += x.a; else groups.push({ h: x.h, a: x.a }); }
  const big = groups.filter((g) => g.a > 0.3);
  let harm;
  if (big.length === 0) harm = 0.86;
  else if (big.length === 1) harm = 1;
  else if (big.length === 2) { const d = hueDist(big[0].h, big[1].h); harm = d > 150 || d < 70 ? 0.95 : 0.8; }
  else if (big.length === 3) harm = 0.66;
  else harm = 0.42;
  let tc = 0;
  for (const t of theme.colors) { const [r, g, b] = hex2rgb(t); if (cols.some(([c]) => { const [R, G, B] = hex2rgb(c); return Math.hypot(r - R, g - G, b - B) < 70; })) tc++; }
  const color = Math.min(1, harm + 0.04 * tc);
  // 3. completeness
  const has = (k) => !!s.items[k];
  const accN = ACC.filter(has).length;
  const complete = Math.min(1, (has('dress') || (has('top') && has('bottom')) ? 0.5 : has('top') || has('bottom') ? 0.2 : 0) + (has('shoes') ? 0.2 : 0) + (accN >= 2 ? 0.3 : accN === 1 ? 0.16 : 0));
  // 4. makeup
  const m = s.mk;
  let mk = 0.15;
  if (m.shadow !== 'none') mk += 0.18; if (m.liner !== 'none') mk += 0.12; if (m.lash !== 'none') mk += 0.1; if (m.blush !== 'none') mk += 0.16;
  const ex = m.extras.length; mk += ex >= 1 && ex <= 4 ? 0.14 : ex > 4 ? 0.06 : 0;
  if (hueDist(chroma(m.lipC).h, chroma(m.blushC).h) < 40) mk += 0.15;
  const makeup = Math.min(1, mk);
  // 5. creativity
  let custom = 0, pats = 0;
  for (const { spec, it } of worn) { if (spec.c1 !== it.c1 || spec.c2 !== it.c2 || spec.fin !== it.fin) custom++; if (spec.pat !== 'solid') pats++; }
  const creative = Math.min(1, 0.25 + 0.12 * custom + 0.1 * Math.min(pats, 2) + (s.hair.streak !== 'none' ? 0.12 : 0) + (m.iris !== 'natural' ? 0.08 : 0) + 0.05 * accN);
  const parts = { fit, color, complete, makeup, creative };
  const total = Math.round(35 * fit + 25 * color + 15 * complete + 15 * makeup + 10 * creative);
  const stars = total >= 92 ? 5 : total >= 82 ? 4 : total >= 70 ? 3 : total >= 55 ? 2 : 1;
  const tips = [];
  if (fit < 0.7) tips.push(`想更貼近「${theme.name}」？試試標有 ${theme.tags.slice(0, 2).map((t) => TAGS[t]).join('、')} 的單品`);
  if (color < 0.75) tips.push('顏色有點多，留一兩個主色、其他用黑白米色搭配會更和諧');
  if (complete < 0.8) tips.push(accN < 2 ? '加一兩件配件（耳環、帽子、髮飾）會讓造型更完整' : '別忘了穿上鞋子');
  if (makeup < 0.7) tips.push('妝容再加點眼影或腮紅，氣色會更好');
  if (creative < 0.6) tips.push('試著換個顏色或圖案，做出自己的風格');
  const praise = [];
  if (fit >= 0.85) praise.push('主題掌握得超到位');
  if (color >= 0.92) praise.push('配色非常和諧');
  if (makeup >= 0.85) praise.push('妝容精緻有亮點');
  if (creative >= 0.8) praise.push('很有個人創意');
  if (complete >= 1) praise.push('造型完整度滿分');
  const title = total >= 92 ? '時尚教主' : total >= 82 ? '穿搭達人' : total >= 70 ? '潮流新星' : total >= 55 ? '時尚練習生' : '造型新手';
  return { total, parts, stars, tips, praise, title };
}

// ---------- random stylist ----------
const PALETTES = [
  { name: '奶茶', tags: ['casual', 'french', 'office', 'winter'], c: ['#f3e5d8', '#d9bfa6', '#b08968', '#7f5539', '#ffffff'] },
  { name: '粉嫩', tags: ['sweet', 'cute', 'ballet', 'date'], c: ['#fde2e4', '#f6c9d6', '#ffffff', '#f08aa0', '#c9a27a'] },
  { name: '法式', tags: ['french', 'school', 'retro'], c: ['#ffffff', '#2a3a66', '#c8304a', '#f4ead8', '#1d1a1c'] },
  { name: '莫蘭迪', tags: ['elegant', 'office', 'forest'], c: ['#c9b8a8', '#a8b5a2', '#b8a9c9', '#d6c7b0', '#8a8a8a'] },
  { name: '聖誕', tags: ['xmas', 'party', 'winter'], c: ['#b3202e', '#ffffff', '#1f5a3a', '#e9c77b', '#1d1a1c'] },
  { name: 'Y2K', tags: ['y2k', 'cute', 'street'], c: ['#ff7aa2', '#9ad0e0', '#f4c4d4', '#1d1d22', '#e6dcf2'] },
  { name: '海島', tags: ['beach', 'casual', 'forest'], c: ['#9ad0e0', '#ffffff', '#f4ead8', '#ffb56b', '#e8cf9a'] },
  { name: '黑白', tags: ['cool', 'office', 'luxe', 'street'], c: ['#1d1a1c', '#ffffff', '#8a8a8a', '#e9c77b', '#c8304a'] },
  { name: '大地', tags: ['forest', 'retro', 'casual'], c: ['#c9a27a', '#7a4e2e', '#f4ead8', '#5a6a3a', '#3a2a22'] },
  { name: '薰衣草', tags: ['sweet', 'y2k', 'ballet'], c: ['#d9d2e9', '#b08ad0', '#ffffff', '#f4c4d4', '#6a5aa8'] },
  { name: '紅毯', tags: ['party', 'luxe', 'elegant'], c: ['#c8304a', '#1d1a1c', '#e9c77b', '#2a2f5a', '#ffffff'] },
  { name: '東方', tags: ['chinese', 'elegant'], c: ['#b8243a', '#e9c77b', '#f4c4d4', '#1d1614', '#ffffff'] },
];
const THEME_PATS = { school: ['plaid', 'gingham'], french: ['stripe', 'dots'], sweet: ['dots', 'floral', 'heart', 'gingham', 'bow', 'berry'], cute: ['heart', 'dots', 'star', 'cat', 'cloud', 'bow', 'berry'], xmas: ['plaid', 'star'], y2k: ['heart', 'star', 'leopard'], beach: ['floral', 'stripe'], forest: ['floral', 'gingham'], office: ['vstripe', 'hound'], chinese: ['peony'], retro: ['dots', 'argyle', 'hound'], cool: ['leopard'], luxe: ['argyle', 'hound'], winter: ['cable', 'argyle'] };
export function randomLook(seed = Date.now(), themeId = null) {
  const R = rng(seed >>> 0), pick = (a) => a[Math.floor(R() * a.length)];
  const theme = THEME[themeId] || pick(THEMES);
  const tagW = (it) => 1 + 3 * it.tags.filter((t) => theme.tags.includes(t)).length;
  const wpick = (list) => { const tot = list.reduce((a, it) => a + tagW(it), 0); let r = R() * tot; for (const it of list) { r -= tagW(it); if (r <= 0) return it; } return list[list.length - 1]; };
  const pals = PALETTES.filter((p) => p.tags.some((t) => theme.tags.includes(t)));
  const pal = pick(pals.length ? pals : PALETTES).c;
  let ci = Math.floor(R() * pal.length);
  const nextC = () => pal[ci++ % pal.length];
  const pats = theme.tags.flatMap((t) => THEME_PATS[t] || []);
  const items = {};
  const wear = (slot, it) => {
    if (!it) return;
    const spec = { id: it.id };
    if (!it.solid && R() < 0.75) { spec.c1 = nextC(); spec.c2 = pal[(ci + 1) % pal.length]; }
    if (!it.solid && !it.noPat && pats.length && R() < 0.22 && ['top', 'bottom', 'dress', 'outer'].includes(slot)) spec.pat = pick(pats);
    items[slot] = spec;
  };
  if (R() < 0.4) wear('dress', wpick(bySlot('dress')));
  else { wear('top', wpick(bySlot('top'))); wear('bottom', wpick(bySlot('bottom'))); }
  const winter = theme.tags.includes('winter') || theme.tags.includes('xmas');
  if (R() < (winter ? 0.7 : 0.3)) wear('outer', wpick(bySlot('outer')));
  const skirt = items.dress || (items.bottom && !['jeans', 'wide', 'flare', 'jogger', 'shorts'].includes(items.bottom.id));
  if (skirt && R() < 0.55) wear('legwear', wpick(bySlot('legwear')));
  wear('shoes', wpick(bySlot('shoes')));
  for (const [slot, p] of [['hat', 0.28], ['hairacc', 0.35], ['ear', 0.6], ['neck', 0.4], ['glasses', 0.12], ['bag', 0.5]]) if (R() < p) wear(slot, wpick(bySlot(slot)));
  if (items.hat && items.hairacc) delete items.hairacc;
  const hs = wpick(shownHair());
  const natural = HAIR_COLORS.slice(0, 9), fancy = HAIR_COLORS.slice(11);
  const base = R() < 0.75 ? pick(natural) : pick(fancy);
  const streak = R() < 0.3 ? pick(STREAKS.slice(1)).id : 'none';
  const lip = pick(PALETTE.lip), blushC = pick(PALETTE.blush);
  const mk = {
    ...MK_DEFAULT, eye: pick(OPT.eye)[0], brow: pick(OPT.brow)[0], shadow: pick(OPT.shadow)[0], shC1: pick(PALETTE.shadow), shC2: pick(PALETTE.shadow),
    liner: pick(OPT.liner)[0], lash: pick(OPT.lash.slice(1))[0], iris: R() < 0.7 ? 'natural' : pick(OPT.iris)[0], irisC: pick(PALETTE.iris), irisC2: pick(PALETTE.iris),
    blush: pick(OPT.blush.slice(1))[0], blushC, blushA: 0.4 + R() * 0.3, lip: pick(OPT.lip)[0], lipFin: pick(OPT.lipFin)[0], lipC: lip,
    expr: pick(['smile', 'grin', 'wink', 'smile', 'cat']), extras: OPT.extras.filter(() => R() < 0.2).map(([id]) => id).slice(0, 3),
  };
  return normalize({
    skin: pick(PALETTE.skin.slice(0, 7)), hair: { style: hs.id, bangs: pick(BANGS).id, base, tip: streak === 'none' ? base : pick(HAIR_COLORS), streak },
    mk, items, pose: pick(POSES).id, bg: theme.bg,
  });
}
