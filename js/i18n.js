// Languages. Each file in js/lang holds one dictionary; only the one in use is loaded.
//   ui:    sentences, by key, with {placeholders}
//   names: themes, pieces, hair, makeup … by kind and id (Chinese piece names live in the data lists)
export const LANGS = [['zh', '繁體中文'], ['en', 'English'], ['ja', '日本語'], ['ko', '한국어']];
const HTML_LANG = { zh: 'zh-Hant', en: 'en', ja: 'ja', ko: 'ko' };
const known = (id) => LANGS.some(([x]) => x === id);
export let lang = 'zh';
let D = { ui: {}, names: {} }, BASE = D;

// ?lang=xx forces a language, then the player's own choice, then the browser's.
// Other browser languages get English; hl is the hint left by the /en/, /ja/ and /ko/ pages.
export function pickLang({ search = '', saved = null, langs = [] } = {}) {
  const q = new URLSearchParams(search), forced = q.get('lang'), hint = q.get('hl');
  if (known(forced)) return forced;
  if (known(saved)) return saved;
  for (const l of langs) { const id = String(l).toLowerCase().split('-')[0]; if (known(id)) return id; }
  if (known(hint)) return hint;
  return langs.length ? 'en' : 'zh';
}
export async function loadLang(id) {
  if (!known(id)) id = 'zh';
  const [base, d] = await Promise.all([import('./lang/zh.js'), import(`./lang/${id}.js`)]);
  BASE = base.default; D = d.default; lang = id;
  if (typeof document === 'undefined') return;
  document.documentElement.lang = HTML_LANG[id];
  document.title = t('meta.title');
  const meta = (sel, v) => document.querySelector(sel)?.setAttribute('content', v);
  meta('meta[name="description"]', t('meta.desc'));
  meta('meta[property="og:title"]', t('meta.title')); meta('meta[property="og:description"]', t('meta.desc'));
  // Noto Sans TC has no Hangul and draws some kanji the Chinese way
  const extra = { ja: 'Noto Sans JP', ko: 'Noto Sans KR' }[id];
  if (extra && !document.getElementById('font-' + id)) {
    const l = document.createElement('link');
    l.id = 'font-' + id; l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${extra.replace(/ /g, '+')}:wght@400;500;700;900&display=swap`;
    document.head.append(l);
  }
  document.documentElement.style.setProperty('--sans', sans());
}
export const sans = () => `${{ ja: '"Noto Sans JP", ', ko: '"Noto Sans KR", ' }[lang] || ''}"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif`;
export function t(key, vars) {
  const s = D.ui[key] ?? BASE.ui[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s;
}
// The name of something from a list; falls back to the Chinese name in the list itself.
export function nm(kind, id, fallback = id) { return D.names[kind]?.[id] ?? BASE.names[kind]?.[id] ?? fallback; }
