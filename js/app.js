// Glam360 game screen: the doll, the dressing panel, the daily challenge, the closet and sharing.
import { Stage, BGS } from './stage.js';
import { loadAssets } from './assets.js';
import { OPT, PALETTE, makeupPreview } from './face.js';
import { HAIR_STYLES, HAIR_COLORS, STREAKS, hideHair, shownHair } from './hair.js';
import { ITEMS, ITEM, SLOTS, bySlot, hideItems } from './items.js';
import { PATTERNS, FINISHES, patternSwatch } from './tex.js';
import { lum } from './util.js';
import * as L from './looks.js';
import { hasArt, hasHair, hasPose } from './doll.js';
import { thumb, cached, itemThumb, hairThumb, lookThumb, setBusyCheck } from './thumbs.js';
import * as Card from './share.js';
import { t, nm, lang, LANGS, loadLang, pickLang } from './i18n.js';
import { EGGS } from './eggs.js';
import { Progress, SHOP } from './progress.js';
import { POSES, READY } from './poses.js';
import { initAnalytics, track, scoreBand } from './analytics.js';

// Public address of the published game. Look links are built on it when it is set.
const CANON = 'https://kwchenm.github.io/glam360/';
const SIDE = matchMedia('(min-width: 900px), (orientation: landscape) and (min-width: 600px) and (max-height: 600px)');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
const MAX_CLOSET = 24, MAX_EXTRAS = 5;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = {
  get(k, d = null) { try { const v = localStorage.getItem('glam360.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('glam360.' + k, JSON.stringify(v)); return true; } catch { return false; } },
};

const ICONS = {
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 15.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z"/>',
  hair: '<path d="M6.5 20.5C5.2 17.7 5 14.5 5 11a7 7 0 0 1 14 0c0 3.5-.2 6.7-1.5 9.5"/><path d="M8.3 10.6c2.6 0 5.6-1.3 7-3.8.6 1.5 1.4 2.6 2.4 3.2"/><path d="M9.3 15.2a3.2 3.2 0 0 0 5.4 0"/>',
  lip: '<path d="M2.8 12c2.6-3.6 5.2-5.2 6.7-5.2 1 0 1.8.6 2.5 1.3.7-.7 1.5-1.3 2.5-1.3 1.5 0 4.1 1.6 6.7 5.2-2.6 3.6-5.6 5.2-9.2 5.2S5.4 15.6 2.8 12z"/><path d="M2.8 12h18.4"/>',
  shirt: '<path d="M8.5 3.5L3 6.5l2 4.2 2.2-1v10.8h9.6V9.7l2.2 1 2-4.2-5.5-3c-.6 1.6-2 2.7-3.5 2.7s-2.9-1.1-3.5-2.7z"/>',
  skirt: '<path d="M7 4h10l3.5 15.5c-5.5 1.3-11.5 1.3-17 0z"/><path d="M7.2 7.5h9.6"/><path d="M10 7.5l-1.4 12.2M14 7.5l1.4 12.2"/>',
  dress: '<path d="M9.5 3v3.5L8 10 4 20.5c5.3 1.2 10.7 1.2 16 0L16 10l-1.5-3.5V3"/><path d="M8 10h8"/>',
  coat: '<path d="M8.5 3L4 6v14.5h5.5V12"/><path d="M15.5 3L20 6v14.5h-5.5V12"/><path d="M8.5 3L12 8.5 15.5 3"/><path d="M12 8.5V21"/>',
  shoe: '<path d="M3 17.5c.8-3 1.2-6.2 1.2-9.5l3.3-.5c1.4 3.4 5.6 6 10.5 6.6 1.9.3 3 1.3 3 2.9v.5H9"/><path d="M3 17.5V20h2.2l.8-2.5"/><path d="M9 17.5V20h12v-2.5"/>',
  bag: '<path d="M5 8.5h14l-1.2 12H6.2z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>',
  heart: '<path d="M12 20s-7.5-4.6-9.3-9.6A4.9 4.9 0 0 1 12 7.2a4.9 4.9 0 0 1 9.3 3.2C19.5 15.4 12 20 12 20z"/>',
  share: '<path d="M12 3.5v12"/><path d="M7.5 8L12 3.5 16.5 8"/><path d="M5 13v5.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V13"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  shuffle: '<path d="M16 3h5v5"/><path d="M4 20L21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  focus: '<path d="M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5"/><circle cx="12" cy="12" r="3"/>',
  soundOn: '<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  soundOff: '<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor" stroke="none"/>',
  download: '<path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 20h14"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
  none: '<circle cx="12" cy="12" r="8"/><path d="M6.4 17.6L17.6 6.4"/>',
  trophy: '<path d="M8 4h8v5.5a4 4 0 0 1-8 0z"/><path d="M8 6H5.5A2.5 2.5 0 0 0 8 10.5M16 6h2.5A2.5 2.5 0 0 1 16 10.5"/><path d="M12 13.5V17M8.5 20.5h7"/>',
  bulb: '<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.6 1.3 2.4h5c0-.8.6-1.8 1.3-2.4A6 6 0 0 0 12 3z"/>',
  hand: '<path d="M9 11.5V5a1.5 1.5 0 0 1 3 0v5.5"/><path d="M12 10.5V3.8a1.5 1.5 0 0 1 3 0v6.7"/><path d="M15 10.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.6a6 6 0 0 1-4.6-2.2L3.5 16a1.5 1.5 0 0 1 2.3-1.9L9 17"/>',
  wave: '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5.5-7a1.5 1.5 0 0 1 3 0v7-5.500a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.3a6 6 0 0 1-4.600-2.200L3.800 15.600a1.5 1.5 0 0 1 2.300-1.900L8 16"/><path d="M19.500 3.500c1 .700 1.700 1.700 2 2.800M2.500 8.500c.200-1.300.700-2.400 1.600-3.300"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17c-5-5-5-12 0-17z"/>',
  runway: '<path d="M9.5 4L4 21M14.5 4L20 21"/><path d="M12 5v2M12 10.5v2.5M12 16.5V20"/>',
  body: '<circle cx="12" cy="5" r="2.3"/><path d="M12 8.5v6M8 10.5h8M9.5 21l2.5-6.5 2.5 6.5"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  flame: '<path d="M12 3c.5 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2.5 1.2-4 2.5-5.2.2 1.7.9 2.6 1.7 3C10.500 8.500 10.500 5.500 12 3z"/>',
  warn: '<path d="M12 4L2.8 20h18.4z"/><path d="M12 10v4.500M12 17.300v.2"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  film: '<rect x="3" y="6" width="12.500" height="12" rx="2.500"/><path d="M15.500 10.500L21 7.500v9l-5.500-3z"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const TABS = [
  { id: 'inspo', icon: 'sparkle', focus: 'full' },
  { id: 'hair', icon: 'hair', focus: 'upper' },
  { id: 'makeup', icon: 'lip', focus: 'face' },
  { id: 'top', icon: 'shirt', focus: 'torso', slots: ['top'] },
  { id: 'bottom', icon: 'skirt', focus: 'mid', slots: ['bottom'] },
  { id: 'dress', icon: 'dress', focus: 'full', slots: ['dress'] },
  { id: 'outer', icon: 'coat', focus: 'full', slots: ['outer'] },
  { id: 'feet', icon: 'shoe', focus: 'feet', slots: ['shoes', 'legwear'] },
  { id: 'acc', icon: 'bag', focus: 'upper', slots: ['hat', 'hairacc', 'ear', 'neck', 'glasses', 'bag'] },
  { id: 'closet', icon: 'heart', focus: 'full' },
];
const TAB = Object.fromEntries(TABS.map((t) => [t.id, t]));
const slotName = (id) => nm('slot', id, SLOTS.find((s) => s.id === id)?.name);
const itemName = (id) => nm('item', id, ITEM[id]?.name);
const themeName = (th) => nm('theme', th.id);
const SLOT_FOCUS = { hat: 'upper', hairacc: 'upper', ear: 'face', neck: 'torso', glasses: 'face', bag: 'mid', shoes: 'feet', legwear: 'feet' };
const MK_TABS = ['skin', 'expr', 'eye', 'brow', 'shadow', 'liner', 'lash', 'iris', 'blush', 'lip', 'extras'];
const MK_REGION = { expr: 'face', eye: 'eye', brow: 'brow', shadow: 'eye', liner: 'eye', lash: 'eye', iris: 'eye', blush: 'cheek', lip: 'lip' };
const EXTRA_REGION = { aegyo: 'eye', highlight: 'face', contour: 'face', mole: 'eye', lipmole: 'lip', freckle: 'cheek', nose: 'face', gems: 'eye', heart: 'cheek', star: 'cheek', lines: 'cheek' };
const MK_COLORS = {
  brow: [['browC', PALETTE.brow]], shadow: [['shC1', PALETTE.shadow], ['shC2', PALETTE.shadow]], liner: [['linerC', PALETTE.liner]],
  iris: [['irisC', PALETTE.iris], ['irisC2', PALETTE.iris]], blush: [['blushC', PALETTE.blush]], lip: [['lipC', PALETTE.lip]],
};
const HAIR_TABS = ['style', 'color', 'streak'];
const CAMS = ['full', 'upper', 'face', 'feet'];
// where sparkles burst, in doll pixels
const POP_AT = {
  top: [479, 600], bottom: [479, 760], dress: [479, 690], outer: [479, 630], shoes: [479, 1190], legwear: [479, 1050],
  hat: [479, 130], hairacc: [390, 180], ear: [330, 390], neck: [479, 510], glasses: [479, 345], bag: [280, 780],
  hair: [479, 200], face: [479, 360], all: [479, 640], pose: [700, 470],
};

// ---------- state ----------
let stage;
let look, theme, tab = 'inspo', sheetMin = false, lastInput = 0;
const sub = { hair: 'style', makeup: 'skin', feet: 'shoes', acc: 'hat', closet: 'mine' };
const P = new Progress(store);
let rival = null, equipped = false;
const slotMode = {};
const past = [], future = [];
const memo = { top: { id: 'tee' }, bottom: { id: 'pleat' } };
let muted = !!store.get('muted', false);

// ---------- boot ----------
const boot = window.claude?.hot?.ready ? (f) => window.claude.hot.ready(f) : (f) => f(window.claude?.hot?.data ?? {});

function fail(e) {
  console.error(e);
  const msg = $('#loadMsg');
  if (msg) msg.textContent = t('load.fail');
  $('.loader .ring')?.remove();
}

function start(data) {
  // pieces and hairstyles without a picture yet are not offered
  hideItems(ITEMS.filter((i) => !hasArt(i.id)).map((i) => i.id));
  hideHair(HAIR_STYLES.filter((h) => !hasHair(h.id)).map((h) => h.id));
  stage = new Stage($('#stage'));
  const st = store.get('theme');
  theme = (st && st.day === L.dayKey() && L.THEME[st.id]) || L.dailyTheme();
  const saved = store.get('look');
  const link = fromHash(), shared = link?.look;
  rival = savedRival();
  if (link?.theme) { theme = link.theme; store.set('theme', { day: L.dayKey(), id: theme.id }); }
  look = shared || (data.look ? L.normalize(data.look) : null) || (saved ? L.normalize(saved) : null) || L.defaultLook();
  if (data.tab && TAB[data.tab]) tab = data.tab;
  const dressed = applyDiff(null, look);
  rememberBase();
  stage.setFocus(shared ? 'full' : TAB[tab].focus);
  stage.onDoubleTap = () => { const f = stage.focusId === 'full' ? 'face' : 'full'; stage.setFocus(f); toast(t('cam.' + f)); };
  setBusyCheck(() => stage.drag || performance.now() - lastInput < 350);
  $('#stage').addEventListener('pointerdown', () => { lastInput = performance.now(); }, { passive: true });
  wireChrome();
  renderTabs(); renderPanel(true); updateThemePill(); updateUndo();
  window.claude?.hot?.snapshot?.(() => ({ look, tab }));
  Card.prepareDownloads(); initAnalytics(); track('page_view', { lang });
  addEventListener('hashchange', () => {
    const l = fromHash(); if (!l) return;
    if (l.look) { commit(l.look, { sound: 'equip', pop: 'all', full: true }); toast(t('toast.sharedOn')); }
    else if (l.rival) openChallenge(l.rival);
    else { setTheme(l.theme.id); welcome(true); }
  });
  layout(); stage.resize(); stage.snap = true; stage.update(0); stage.snap = false;
  requestAnimationFrame(loop);
  dressed.then(() => requestAnimationFrame(() => { hideLoader(); sparkle('all'); if (shared) toast(t('toast.sharedOn')); if (link?.rival) openChallenge(link.rival); else welcome(!!link?.theme); showHint(); })).catch(fail);
}

function hideLoader() { const l = $('#loader'); if (!l) return; l.classList.add('off'); setTimeout(() => l.remove(), 700); }
// #look-<code> wears a look, #c=<code> is a friend's challenge, #theme-<id> opens a theme.
function fromHash() {
  const h = location.hash || '';
  let m = /^#look-([0-9A-Za-z]+)$/.exec(h);
  if (m) { const l = L.decodeLook(m[1]); return l && { look: l }; }
  if ((m = /^#c=([0-9A-Za-z]+)$/.exec(h))) { const r = L.decodeChallenge(m[1]); return r && { rival: r }; }
  if ((m = /^#theme-(\w+)$/.exec(h)) && Object.hasOwn(L.THEME, m[1])) return { theme: L.THEME[m[1]] };
  return null;
}
// The friend whose challenge was accepted today.
function savedRival() { const r = store.get('rival'); return r && r.day === L.dayKey() ? L.decodeChallenge(r.code) : null; }

// ---------- frame loop ----------
let last = performance.now(), blinkT = 2.4, blinking = 0;
let pT = 0, pN = 0, pSlow = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  layout(); stage.resize();
  blink(dt);
  stage.update(dt);
  stage.render();
  $('#backBtn').classList.toggle('on', stage.away && !stage.drag);
  if (stage.away) $('#hint').classList.add('off');
  perf(dt);
}
function blink(dt) {
  if (blinking > 0) { blinking -= dt; if (blinking <= 0) setEyes(false); return; }
  blinkT -= dt;
  if (blinkT <= 0) { setEyes(true); blinking = 0.12; blinkT = 2 + Math.random() * 3.5; }
}
function setEyes(closed) { stage.closed = closed; }
// Lower the resolution on phones that cannot keep up.
function perf(dt) {
  pT += dt; pN++; if (dt > 0.034) pSlow++;
  if (pT > 4) { if (pSlow / pN > 0.5 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); stage.setDPR(dpr); } pT = pN = pSlow = 0; }
}
// The doll is framed in the space the panel leaves free.
function layout() {
  // the greeting and the first hint push her aside instead of covering her
  const w = $('#welcome'), hdr = w.hidden ? $('.top').getBoundingClientRect().bottom : w.getBoundingClientRect().bottom, sr = $('#sheet').getBoundingClientRect();
  if (SIDE.matches) stage.setRect(0, hdr, sr.left - 8, innerHeight - hdr - 8);
  else stage.setRect(0, hdr, innerWidth, sr.top - hdr - ($('#hint').classList.contains('off') ? 0 : 46));
}

// ---------- applying looks ----------
// Redraw the doll; recoloured layers are cached, so only what changed is worked out again.
function applyDiff(a, b) {
  const done = stage.doll.set(b);
  if (!a || a.bg !== b.bg) stage.setBg(b.bg);
  return done;
}
function next(patch) { const n = { ...L.clone(look), ...patch }; delete n.preset; return n; }
function commit(n, { sound = 'tap', pop = null, full = false } = {}) {
  if (full) stage.setFocus('full');
  if (sound === 'equip' && !equipped) { equipped = true; track('first_equip', { slot: pop || '' }); }
  past.push(look); if (past.length > 60) past.shift();
  future.length = 0;
  const prev = look; look = n;
  applyDiff(prev, n);
  afterChange(pop); sfx(sound);
}
function undo() { if (!past.length) return; future.push(look); const prev = look; look = past.pop(); applyDiff(prev, look); afterChange(); sfx('tap'); }
function redo() { if (!future.length) return; past.push(look); const prev = look; look = future.pop(); applyDiff(prev, look); afterChange(); sfx('tap'); }
let liveOn = false;
// Colour pickers and sliders update the doll while dragging but make one undo step.
function live(n) {
  if (!liveOn) { past.push(look); if (past.length > 60) past.shift(); future.length = 0; liveOn = true; }
  const prev = look; look = n; applyDiff(prev, n);
}
function liveEnd() { if (!liveOn) return; liveOn = false; afterChange(); }
let saveT = 0;
function afterChange(pop) {
  rememberBase(); updateUndo(); updateThemePill(); renderPanel();
  if (pop) sparkle(pop);
  clearTimeout(saveT); saveT = setTimeout(() => store.set('look', look), 400);
}
function rememberBase() { if (look.items.top) memo.top = L.clone(look.items.top); if (look.items.bottom) memo.bottom = L.clone(look.items.bottom); }
function updateUndo() {
  $('#undoBtn').disabled = !past.length; $('#redoBtn').disabled = !future.length;
  const p = $('#poseBtn'), posed = look.pose !== 'stand' && hasPose(look.pose);
  p.classList.toggle('on', posed); p.setAttribute('aria-pressed', String(posed));
}
const poseName = (id) => nm('pose', id, POSES.find((p) => p.id === id)?.name);
// the poses that can be worn now: standing, and each one that has its pictures
const readyPoses = () => ['stand', ...READY.filter((id) => hasPose(id))];
function poseMenu() {
  return readyPoses().map((id) => `<button role="menuitem" data-act="pose" data-id="${id}" class="${look.pose === id ? 'sel' : ''}">${esc(poseName(id))}</button>`).join('');
}
// a pose other than standing shows the whole figure, where it can be seen
function setPose(id) {
  closePop();
  if (look.pose === id || (id !== 'stand' && !hasPose(id))) return;
  commit(next({ pose: id }), { sound: 'equip', pop: id === 'stand' ? null : 'pose', full: id !== 'stand' });
  toast(poseName(id));
}

function sparkle(where = 'all') {
  const all = where === 'all';
  const pts = all ? [POP_AT.top, POP_AT.bottom, POP_AT.face] : [POP_AT[where] || POP_AT.all];
  for (const [x, y] of pts) stage.fx.pop(x, y, '#ff9ec8', all ? 170 : 100, all ? 14 : 18);
}

// ---------- actions ----------
function wear(slot, id) {
  const items = L.clone(look.items), cur = items[slot];
  const core = slot === 'top' || slot === 'bottom';
  if (id == null || (cur && cur.id === id && !core)) {
    if (!cur) return;
    delete items[slot];
    if (slot === 'dress') { items.top = L.clone(memo.top); items.bottom = L.clone(memo.bottom); }
    commit(next({ items }), { sound: 'off' });
    return;
  }
  if (cur && cur.id === id) return;
  items[slot] = { id };
  if (slot === 'dress') { delete items.top; delete items.bottom; }
  if (core) { delete items.dress; const other = slot === 'top' ? 'bottom' : 'top'; if (!items[other]) items[other] = L.clone(memo[other]); }
  commit(next({ items }), { sound: 'equip', pop: slot });
}
function setItem(slot, patch) {
  const items = L.clone(look.items); if (!items[slot]) return;
  Object.assign(items[slot], patch);
  commit(next({ items }), { pop: slot });
}
function randomize(themeId) {
  const l = L.randomLook((Math.random() * 2 ** 32) >>> 0, themeId || (Math.random() < 0.5 ? theme.id : null), readyPoses());
  commit(l, { sound: 'random', pop: 'all', full: true });
}
function setTheme(id) {
  if (!L.THEME[id]) return;
  theme = L.THEME[id]; store.set('theme', { day: L.dayKey(), id });
  updateThemePill(); renderPanel(); sfx('tap');
}
function applyCode(raw) {
  const s = String(raw || ''), ch = /#c=([0-9A-Za-z]+)/.exec(s), r = ch && L.decodeChallenge(ch[1]);
  if (r) { openChallenge(r); return; }
  const m = /look-([0-9A-Za-z]+)/.exec(s) || /^\s*([0-9A-Za-z]{16,})\s*$/.exec(s);
  const l = m && L.decodeLook(m[1]);
  if (!l) { toast(t('toast.badCode')); return; }
  commit(l, { sound: 'equip', pop: 'all', full: true }); toast(t('toast.sharedOn'));
}
function setTab(id) {
  if (!TAB[id]) return;
  const same = id === tab;
  tab = id; setMin(false);
  const d = TAB[id];
  let f = d.focus;
  if (d.slots?.length > 1) f = SLOT_FOCUS[sub[id]] || f;
  if (id === 'makeup') f = sub.makeup === 'skin' ? 'upper' : 'face';
  stage.setFocus(f);
  if (!same) { renderTabs(); renderPanel(true); }
  $(`.tab[data-tab="${id}"]`)?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: REDUCED.matches ? 'auto' : 'smooth' });
  sfx('tap');
}
function setMin(v) {
  sheetMin = v;
  $('#sheet').classList.toggle('min', v); document.body.classList.toggle('min', v);
  $('#grab').setAttribute('aria-expanded', String(!v)); $('#grab span').textContent = t(v ? 'sheet.open' : 'sheet.close');
}
function cycleCam() {
  const id = CAMS[(CAMS.indexOf(stage.focusId) + 1) % CAMS.length];
  stage.setFocus(id); toast(t('cam.' + id)); sfx('tap');
}
function streakTip(mode, h) {
  if (h.tip && h.tip !== h.base) return h.tip;
  if (mode === 'ombre') return lum(h.base) < 0.25 ? '#c79a6b' : '#f4c4d4';
  return '#e89ab0';
}
function saveToCloset() {
  const list = store.get('closet', []) || [];
  const shot = stage.capture(300, 480, { x: 0, y: 12, w: 300, h: 460 }, { focus: 'full' });
  const small = document.createElement('canvas'); small.width = 150; small.height = 240;
  small.getContext('2d').drawImage(shot, 0, 0, 150, 240);
  list.unshift({ look: L.clone(look), name: L.styleName(look), score: L.scoreLook(look, theme).total, theme: theme.id, thumb: small.toDataURL('image/jpeg', 0.82), at: Date.now() });
  if (list.length > MAX_CLOSET) list.length = MAX_CLOSET;
  let ok = store.set('closet', list);
  while (!ok && list.length > 1) { list.pop(); ok = store.set('closet', list); }
  toast(t(ok ? 'toast.saved' : 'toast.full')); sfx('equip');
  if (tab === 'closet') renderPanel();
}

const ACT = {
  wear: (el) => wear(el.dataset.slot, el.dataset.id),
  none: (el) => wear(el.dataset.slot, null),
  slot: (el) => { sub[el.dataset.tab] = el.dataset.slot; stage.setFocus(SLOT_FOCUS[el.dataset.slot] || 'full'); renderPanel(true); sfx('tap'); },
  mode: (el) => { slotMode[el.dataset.slot] = el.dataset.mode; renderPanel(true); sfx('tap'); },
  icolor: (el) => setItem(el.dataset.slot, { [el.dataset.key]: el.dataset.c }),
  ipat: (el) => setItem(el.dataset.slot, { pat: el.dataset.pat }),
  ifin: (el) => setItem(el.dataset.slot, { fin: el.dataset.fin }),
  sub: (el) => {
    sub[el.dataset.tab] = el.dataset.sub;
    if (el.dataset.tab === 'makeup') stage.setFocus(el.dataset.sub === 'skin' ? 'upper' : 'face');
    renderPanel(true); sfx('tap');
  },
  hstyle: (el) => commit(next({ hair: { ...look.hair, style: el.dataset.id } }), { sound: 'equip', pop: 'hair' }),
  hcolor: (el) => {
    const k = el.dataset.key, h = { ...look.hair, [k]: el.dataset.c };
    if (k === 'base' && look.hair.streak === 'none') h.tip = el.dataset.c;
    commit(next({ hair: h }), { pop: 'hair' });
  },
  hstreak: (el) => {
    const mode = el.dataset.id, h = { ...look.hair, streak: mode };
    h.tip = mode === 'none' ? h.base : streakTip(mode, look.hair);
    commit(next({ hair: h }), { pop: 'hair' });
  },
  skin: (el) => commit(next({ skin: el.dataset.c })),
  mk: (el) => {
    const k = el.dataset.key, id = el.dataset.id, mk = { ...look.mk, extras: [...look.mk.extras] };
    if (k === 'extras') {
      const i = mk.extras.indexOf(id);
      if (i >= 0) mk.extras.splice(i, 1);
      else { if (mk.extras.length >= MAX_EXTRAS) { toast(t('toast.extras', { n: MAX_EXTRAS })); return; } mk.extras.push(id); }
    } else { if (mk[k] === id) return; mk[k] = id; }
    commit(next({ mk }), { sound: 'equip', pop: 'face' });
  },
  mkc: (el) => commit(next({ mk: { ...look.mk, [el.dataset.key]: el.dataset.c } }), { pop: 'face' }),
  preset: (el) => { const p = L.PRESET[el.dataset.id]; if (!p) return; commit(L.fromPreset(p), { sound: 'equip', pop: 'all', full: true }); toast(t('toast.wear', { name: nm('preset', p.id, p.name) })); },
  theme: (el) => setTheme(el.dataset.id),
  rtheme: () => randomize(theme.id),
  random: () => randomize(),
  score: () => openScore(),
  share: () => openShare('look'),
  copy: async () => {
    const box = $('#codeBox'); if (!box) return;
    if (await copyText(box.value)) toast(t('toast.copied')); else { box.focus(); box.select(); toast(t('toast.copySelf')); }
  },
  lang: async (el) => {
    closePop(); if (el.dataset.id === lang) return;
    try { await loadLang(el.dataset.id); } catch (e) { console.warn(e); toast(t('load.fail')); return; }
    store.set('lang', lang); $('#hint').classList.add('off'); $('#welcome').hidden = true;
    applyText(); renderTabs(); renderPanel(true); updateThemePill();
  },
  full: () => { stage.setFocus('full'); sfx('tap'); },
  pose: (el) => setPose(el.dataset.id),
  runway: () => { closeModal(); runway(); },
  more: (el) => { const row = el.previousElementSibling; row.scrollBy({ left: row.clientWidth * 0.7, behavior: REDUCED.matches ? 'auto' : 'smooth' }); },
  welcome: () => { $('#welcome').hidden = true; setTab('top'); },
  bye: () => { $('#welcome').hidden = true; },
  accept: () => {
    const r = pending; if (!r) return;
    rival = r; store.set('rival', { day: L.dayKey(), code: L.encodeChallenge(r) });
    closeModal(); setTheme(r.theme.id); setTab('inspo'); stage.setFocus('full'); toast(t('ch.go', { score: r.score }));
  },
  tryon: () => { const r = pending; if (!r) return; closeModal(); commit(r.look, { sound: 'equip', pop: 'all', full: true }); toast(t('toast.sharedOn')); },
  duo: () => openShare('duo'),
  kind: (el) => openShare(el.dataset.id),
  buy: (el) => {
    const x = SHOP.find((i) => i.id === el.dataset.id); if (!x) return;
    if (!P.owns(x.id)) { if (!P.buy(x.id)) { toast(t('shop.poor', { n: x.cost - P.d.coins })); return; } toast(t('shop.got', { name: nm('shop', x.id) })); sfx('score'); }
    else if (x.kind !== 'colors') { P.use(x.kind, P.d[x.kind] === x.id ? 'none' : x.id); sfx('tap'); }
    renderPanel();
  },
  deco: (el) => { P.use(el.dataset.kind, el.dataset.id); openShare(shareKind); },
  code: () => applyCode($('#codeIn')?.value),
  save: () => saveToCloset(),
  wearsaved: (el) => { const it = (store.get('closet', []) || [])[+el.dataset.i]; if (!it) return; commit(L.normalize(it.look), { sound: 'equip', pop: 'all', full: true }); toast(t('toast.wear', { name: it.name })); },
  del: (el) => {
    const list = store.get('closet', []) || [], i = +el.dataset.i;
    if (el.dataset.armed) { list.splice(i, 1); store.set('closet', list); renderPanel(); toast(t('toast.deleted')); return; }
    el.dataset.armed = '1'; el.classList.add('armed'); el.setAttribute('aria-label', t('closet.delSure'));
    toast(t('closet.delSure'));
    setTimeout(() => { if (!el.isConnected) return; delete el.dataset.armed; el.classList.remove('armed'); el.setAttribute('aria-label', t('closet.del')); }, 3000);
  },
  bg: (el) => { closePop(); if (look.bg !== el.dataset.id) commit(next({ bg: el.dataset.id })); },
};

// ---------- chrome: header, tools, sheet, modals ----------
function wireChrome() {
  const set = (id, icon) => { $(id).innerHTML = ic(icon); };
  set('#shareBtn', 'share'); set('#undoBtn', 'undo'); set('#redoBtn', 'redo'); set('#randBtn', 'shuffle');
  set('#bgBtn', 'image'); set('#camBtn', 'focus'); set('#runBtn', 'runway'); set('#langBtn', 'globe'); set('#poseBtn', 'wave');
  applyText();
  $('#runBtn').onclick = () => runway();
  $('#poseBtn').onclick = (e) => togglePop(e.currentTarget, poseMenu);
  $('#langBtn').onclick = (e) => togglePop(e.currentTarget, () => LANGS.map(([id, name]) => `<button role="menuitem" data-act="lang" data-id="${id}" class="${lang === id ? 'sel' : ''}">${name}</button>`).join(''));
  // scroll does not bubble, so listen on the way down
  document.addEventListener('scroll', (e) => { if (e.target.parentElement?.classList.contains('row')) markRow(e.target.parentElement); }, true);
  addEventListener('resize', markRows);
  $('#undoBtn').onclick = undo; $('#redoBtn').onclick = redo;
  $('#randBtn').onclick = () => randomize();
  $('#bgBtn').onclick = (e) => togglePop(e.currentTarget, () => BGS.map((b) => `<button role="menuitem" data-act="bg" data-id="${b.id}" class="${look.bg === b.id ? 'sel' : ''}"><i class="bgdot" style="background:linear-gradient(${b.top},${b.bot})"></i>${nm('bg', b.id, b.name)}</button>`).join(''));
  $('#camBtn').onclick = cycleCam;
  $('#muteBtn').onclick = () => { muted = !muted; store.set('muted', muted); setMuteIcon(); if (!muted) sfx('tap'); };
  $('#shareBtn').onclick = () => openShare('look');
  $('#themeBtn').onclick = () => openScore();
  $('#grab').onclick = () => { setMin(!sheetMin); sfx('tap'); };
  $('#modal').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeModal(); });
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act],[data-tab],[data-close]');
    if (!el) return;
    if (el.hasAttribute('data-close')) { closeModal(); return; }
    const act = el.dataset.act;
    if (act) { if (ACT[act]) ACT[act](el, e); }
    else if (el.dataset.tab) setTab(el.dataset.tab);
  });
  const panel = $('#panel');
  panel.addEventListener('input', (e) => { const el = e.target; if (el.dataset.live) live(liveNext(el)); });
  panel.addEventListener('change', (e) => { const el = e.target; if (el.dataset.live) { live(liveNext(el)); liveEnd(); } });
  panel.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'codeIn') applyCode(e.target.value); });
  document.addEventListener('pointerdown', (e) => { const p = $('#pop'); if (p && !p.contains(e.target) && !popBtn?.contains(e.target)) closePop(); }, true);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!$('#modal').hidden) closeModal(); else closePop(); return; }
    if (e.target.matches?.('input, textarea')) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); }
  });
}
function setMuteIcon() { const b = $('#muteBtn'); b.innerHTML = ic(muted ? 'soundOff' : 'soundOn'); b.setAttribute('aria-pressed', String(!muted)); b.dataset.tip = t(muted ? 'tool.muteOn' : 'tool.muteOff'); }
// Words in the page itself: data-t is the text, data-l the label, data-p both label and tooltip.
function applyText() {
  for (const e of $$('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of $$('[data-l]')) e.setAttribute('aria-label', t(e.dataset.l));
  for (const e of $$('[data-p]')) { e.dataset.tip = t(e.dataset.p); e.setAttribute('aria-label', e.dataset.tip); }
  setMuteIcon(); setMin(sheetMin);
}
// A row that scrolls sideways fades out and shows an arrow while there is more to see.
const markRow = (w) => { const e = w.firstElementChild; w.classList.toggle('has', e.scrollWidth - e.clientWidth - e.scrollLeft > 6); };
const markRows = () => $$('.row').forEach(markRow);
const row = (sx, inner, cls = 'subs') => `<div class="row"><div class="${cls}" data-sx="${sx}">${inner}</div><button class="more" data-act="more" tabindex="-1" aria-hidden="true">${ic('next')}</button></div>`;
function runway() { stage.runway(REDUCED.matches); if (!SIDE.matches) setMin(true); sfx('score'); }
function liveNext(el) {
  const k = el.dataset.live, v = el.value;
  if (k === 'icolor') { const items = L.clone(look.items); if (items[el.dataset.slot]) items[el.dataset.slot][el.dataset.key] = v; return next({ items }); }
  if (k === 'hcolor') { const h = { ...look.hair, [el.dataset.key]: v }; if (el.dataset.key === 'base' && look.hair.streak === 'none') h.tip = v; return next({ hair: h }); }
  if (k === 'skin') return next({ skin: v });
  if (k === 'mkc') return next({ mk: { ...look.mk, [el.dataset.key]: v } });
  if (k === 'blushA') return next({ mk: { ...look.mk, blushA: Math.max(0.1, Math.min(1, +v / 100)) } });
  return look;
}
let popBtn = null;
function togglePop(btn, html) {
  if (popBtn === btn) { closePop(); return; }
  closePop();
  const el = document.createElement('div');
  el.className = 'pop'; el.id = 'pop'; el.setAttribute('role', 'menu'); el.innerHTML = html();
  document.body.append(el);
  const r = btn.getBoundingClientRect(), h = el.offsetHeight;
  el.style.top = Math.max(8, Math.min(r.top + r.height / 2 - h / 2, innerHeight - h - 8)) + 'px';
  if (btn.closest('.tools.l')) el.style.left = r.right + 10 + 'px'; else el.style.right = innerWidth - r.left + 10 + 'px';
  popBtn = btn; sfx('tap');
}
function closePop() { $('#pop')?.remove(); popBtn = null; }
let modalOff = null, lastFocus = null;
function openModal(html, onOpen) {
  closePop();
  const m = $('#modal'), box = $('#box');
  if (!m.hidden && typeof modalOff === 'function') modalOff();
  box.innerHTML = html; m.hidden = false;
  if (!lastFocus) lastFocus = document.activeElement;
  modalOff = onOpen?.(box) || null;
  box.querySelector('[data-close]')?.focus({ preventScroll: true });
}
function closeModal() {
  const m = $('#modal'); if (m.hidden) return;
  m.hidden = true; if (typeof modalOff === 'function') modalOff(); modalOff = null;
  $('#box').innerHTML = '';
  lastFocus?.focus?.({ preventScroll: true }); lastFocus = null;
}
let toastT = 0;
function toast(msg) { $('#hint').classList.add('off'); const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2300); }
// First visit: how to look closer, below the doll so nothing is covered.
function showHint() {
  if (store.get('seen')) return;
  const h = $('#hint'), k = matchMedia('(pointer: fine)').matches ? 'fine' : 'touch';
  h.innerHTML = `${ic('hand')}<div>${t('hint.' + k)}</div>`;
  h.classList.remove('off');
  const hide = () => { h.classList.add('off'); store.set('seen', 1); };
  setTimeout(hide, 6500); $('#stage').addEventListener('pointerdown', hide, { once: true });
}
// The day's challenge in one line, on the first visit of a day or from a theme link.
function welcome(force = false) {
  if (!force && store.get('greeted') === L.dayKey()) return;
  store.set('greeted', L.dayKey());
  const w = $('#welcome');
  w.innerHTML = `<div><b>${t(theme === L.dailyTheme() ? 'welcome.title' : 'welcome.pick', { theme: themeName(theme) })}</b><span>${t('welcome.ask', { n: 90 })}</span></div><button class="btn pri" data-act="welcome">${t('welcome.go')}</button><button class="shut" data-act="bye" aria-label="${t('close')}">${ic('close')}</button>`;
  w.hidden = false;
}
function updateThemePill() {
  $('#themeName').textContent = themeName(theme);
  const b = bestToday(theme.id);
  $('#themeBest').textContent = b ? t('pill.best', { n: b }) : '';
}
function bests() { const b = store.get('best2'); return b && b.day === L.dayKey() && b.s ? b : { day: L.dayKey(), s: {} }; }
const bestToday = (id) => bests().s[id] || 0;
function setBest(id, v) { const b = bests(); b.s[id] = v; store.set('best2', b); }

// ---------- panel ----------
const chip = (label, sel, attrs, cls = '') => `<button class="chip${sel ? ' sel' : ''}${cls ? ' ' + cls : ''}" ${attrs} aria-pressed="${sel}">${label}</button>`;
const sec = (t, small = '') => `<div class="sec">${t}${small ? `<small>${small}</small>` : ''}</div>`;
function renderTabs() {
  $('#tabs').innerHTML = TABS.map((d) => `<button class="tab${d.id === tab ? ' sel' : ''}" data-tab="${d.id}" aria-pressed="${d.id === tab}">${ic(d.icon)}<span>${t('tab.' + d.id)}</span></button>`).join('');
  markRows();
}
const PANELS = { inspo: inspoPanel, hair: hairPanel, makeup: makeupPanel, closet: closetPanel };
function renderPanel(reset = false) {
  const p = $('#panel');
  const keep = reset ? null : { y: p.scrollTop, x: Object.fromEntries($$('[data-sx]', p).map((e) => [e.dataset.sx, e.scrollLeft])) };
  p.innerHTML = (PANELS[tab] || slotPanel)(TAB[tab]);
  if (keep) { p.scrollTop = keep.y; for (const e of $$('[data-sx]', p)) if (keep.x[e.dataset.sx] != null) e.scrollLeft = keep.x[e.dataset.sx]; }
  else { p.scrollTop = 0; for (const e of $$('.subs .chip.sel', p)) { const w = e.parentElement; if (e.offsetLeft + e.offsetWidth > w.offsetLeft + w.clientWidth) w.scrollLeft = e.offsetLeft - w.offsetLeft - 40; } }
  markRows();
  hydrate(p);
}
function swatches(list, cur, attrs, row = '') {
  const c = String(cur || '').toLowerCase(), inList = list.some((x) => x.toLowerCase() === c);
  const live = attrs.replace('data-act=', 'data-live=');
  return `<div class="${row ? 'sw-row' : 'sws'}"${row ? ` data-sx="${row}"` : ''}>${list.map((x) => {
    const s = x.toLowerCase() === c;
    return `<button class="sw${s ? ' sel' : ''}" ${attrs} data-c="${x}" aria-label="${t('color.one', { c: x })}" aria-pressed="${s}"><i style="background:${x}"></i></button>`;
  }).join('')}<label class="sw custom${inList ? '' : ' sel'}" title="${t('color.own')}"><i${inList ? '' : ` style="background:${c}"`}></i><input type="color" value="${/^#[0-9a-f]{6}$/.test(c) ? c : '#ffffff'}" ${live} aria-label="${t('color.own')}"></label></div>`;
}
function thumbCard(k, name, sel, attrs, badge = false) {
  const url = cached(k);
  return `<button class="card${sel ? ' sel' : ''}" ${attrs} aria-pressed="${sel}"><span class="ph${url ? '' : ' load'}" data-k="${k}">${url ? `<img alt="" src="${url}">` : ''}</span>${badge ? `<i class="badge" title="${t('fits')}">${ic('star')}</i>` : ''}<span class="nm">${esc(name)}</span></button>`;
}
const fits = (tags) => tags.some((x) => theme.tags.includes(x));

function inspoPanel() {
  const best = bestToday(theme.id), daily = L.dailyTheme(), ev = L.seasonEvent(), isEvent = ev && theme === ev.theme;
  const kicker = isEvent ? t('hero.event', { n: ev.left }) : t(theme === daily ? 'hero.today' : 'hero.free');
  let h = ev ? `<div class="subs seg">${chip(t('hero.today'), theme === daily, `data-act="theme" data-id="${daily.id}"`, 'alt')}${chip(t('hero.eventTab'), !!isEvent, `data-act="theme" data-id="${ev.theme.id}"`, 'alt')}</div>` : '';
  h += `<div class="hero"><div class="pal">${theme.colors.map((c) => `<i style="background:${c}"></i>`).join('')}</div>
    <div class="k">${kicker}</div><h3>${themeName(theme)}</h3><p>${nm('themeD', theme.id)}</p>
    ${rival && rival.theme === theme ? `<p class="vs">${t('hero.rival', { nick: esc(nickOf(rival)), n: rival.score })}</p>` : ''}
    <div class="btns"><button class="btn pri" data-act="score">${ic('trophy')}${best ? t('hero.best', { n: best }) : t('hero.score')}</button><button class="btn ghost" data-act="rtheme">${ic('shuffle')}${t('hero.random')}</button></div>
    <div class="streak">${ic('flame')}<span>${P.doneToday() ? t('streak.done', { n: P.streak() }) : P.streak() ? t('streak.keep', { n: P.streak() }) : t('streak.start')}</span></div></div>`;
  h += sec(t('sec.themes')) + row('themes', L.THEMES.map((x) => chip(themeName(x), x.id === theme.id, `data-act="theme" data-id="${x.id}"`)).join(''));
  const list = [...L.PRESETS].sort((a, b) => (b.theme === theme.id) - (a.theme === theme.id));
  h += sec(t('sec.looks'), t('sec.looksTip')) + `<div class="looks">${list.map((p) => {
    const k = 'p:' + p.id, url = cached(k), sel = look.preset === p.id;
    return `<button class="card${sel ? ' sel' : ''}" data-act="preset" data-id="${p.id}" aria-pressed="${sel}"><span class="ph${url ? '' : ' load'}" data-k="${k}">${url ? `<img alt="" src="${url}">` : ''}</span><span class="nm">${esc(nm('preset', p.id, p.name))}</span><small>${themeName(L.THEME[p.theme])}</small></button>`;
  }).join('')}</div>`;
  h += sec(t('sec.code')) + `<div class="codein"><input id="codeIn" placeholder="${t('code.hint')}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${t('sec.code')}"><button class="btn dark" data-act="code">${t('code.go')}</button></div>`;
  return h;
}
const nickOf = (r) => r?.nick || t('ch.friend');
function hairPanel() {
  const s = sub.hair, h = look.hair;
  let out = row('hair', HAIR_TABS.map((id) => chip(t('hair.' + id), id === s, `data-act="sub" data-tab="hair" data-sub="${id}"`)).join(''));
  if (s === 'style') out += `<div class="grid">${shownHair().map((x) => thumbCard('h:' + x.id, nm('hair', x.id, x.name), h.style === x.id, `data-act="hstyle" data-id="${x.id}"`, fits(x.tags))).join('')}</div>`;
  else if (s === 'color') out += sec(t('hair.color')) + swatches(HAIR_COLORS, h.base, 'data-act="hcolor" data-key="base"');
  else {
    out += `<div class="chips">${STREAKS.map((x) => chip(nm('streak', x.id, x.name), h.streak === x.id, `data-act="hstreak" data-id="${x.id}"`)).join('')}</div>`;
    if (h.streak !== 'none') out += sec(t(h.streak === 'ombre' ? 'hair.fadeTo' : 'hair.tip')) + swatches(HAIR_COLORS, h.tip, 'data-act="hcolor" data-key="tip"');
    else out += `<p class="note">${t('hair.streakTip')}</p>`;
  }
  return out;
}
function makeupPanel() {
  const s = sub.makeup, mk = look.mk;
  let out = row('mk', MK_TABS.map((id) => chip(t('mk.' + id), id === s, `data-act="sub" data-tab="makeup" data-sub="${id}"`)).join(''));
  if (s === 'skin') return out + sec(t('mk.skin')) + swatches(PALETTE.skin, look.skin, 'data-act="skin"');
  if (s === 'extras') return out + sec(t('mk.extras'), t('mk.extrasTip', { n: MAX_EXTRAS })) + `<div class="grid mk">${OPT.extras.map(([id, name]) => mkCard('extras', id, name, mk.extras.includes(id))).join('')}</div>`;
  out += `<div class="grid mk">${OPT[s].map(([id, name]) => mkCard(s, id, name, mk[s] === id)).join('')}</div>`;
  if (s === 'lip') out += sec(t('mk.finish')) + `<div class="chips">${OPT.lipFin.map(([id, name]) => chip(nm('mk.lipFin', id, name), mk.lipFin === id, `data-act="mk" data-key="lipFin" data-id="${id}"`)).join('')}</div>`;
  for (const [key, pal] of MK_COLORS[s] || []) out += sec(t('mkc.' + key)) + swatches(pal, mk[key], `data-act="mkc" data-key="${key}"`, 'mkc-' + key);
  if (s === 'blush') out += `<div class="range"><span>${t('mk.light')}</span><input type="range" min="15" max="100" value="${Math.round(mk.blushA * 100)}" data-live="blushA" aria-label="${t('mk.blush')}"><span>${t('mk.strong')}</span></div>`;
  return out;
}
const mkCard = (key, id, name, sel) => `<button class="card${sel ? ' sel' : ''}" data-act="mk" data-key="${key}" data-id="${id}" aria-pressed="${sel}"><span class="ph"><canvas width="128" height="128" data-mk="${key}:${id}"></canvas></span><span class="nm">${nm('mk.' + key, id, name)}</span></button>`;
function slotPanel(d) {
  const slots = d.slots.filter((x) => bySlot(x).length), slot = slots.length > 1 ? sub[d.id] : slots[0];
  const spec = look.items[slot], it = spec && ITEM[spec.id];
  const m = (it && slotMode[slot]) || 'style';
  let h = '';
  if (slots.length > 1) h += row('s-' + d.id, slots.map((s) => chip(slotName(s), s === slot, `data-act="slot" data-tab="${d.id}" data-slot="${s}"`, look.items[s] ? 'on' : '')).join(''));
  const modes = ['style'];
  if (it) { modes.push('c1', 'c2'); if (!it.solid && !it.noPat) modes.push('pat'); if (!it.solid) modes.push('fin'); }
  h += `<div class="subs modes" data-sx="m-${slot}">${modes.map((id) => chip(t(id === 'c2' && it.solid ? 'mode.c2s' : 'mode.' + id), id === m, `data-act="mode" data-slot="${slot}" data-mode="${id}"`, 'alt')).join('')}${it ? `<span class="cur">${esc(itemName(it.id))}</span>` : ''}</div>`;
  if (m === 'style') {
    if ((slot === 'top' || slot === 'bottom') && look.items.dress) h += `<p class="note">${t('slot.dressOn', { slot: slotName(slot) })}</p>`;
    const optional = slot !== 'top' && slot !== 'bottom';
    const none = optional ? `<button class="card none${spec ? '' : ' sel'}" data-act="none" data-slot="${slot}" aria-pressed="${!spec}"><span class="ph">${ic('none')}</span><span class="nm">${t('slot.none')}</span></button>` : '';
    h += `<div class="grid">${none}${bySlot(slot).map((x) => thumbCard('i:' + x.id, itemName(x.id), spec?.id === x.id, `data-act="wear" data-slot="${slot}" data-id="${x.id}"`, fits(x.tags))).join('')}</div>`;
    return h;
  }
  const r = L.resolved(spec);
  if (m === 'c1' || m === 'c2') return h + swatches([...L.SWATCHES, ...P.colors], r[m], `data-act="icolor" data-slot="${slot}" data-key="${m}"`);
  if (m === 'pat') return h + `<div class="grid pats">${PATTERNS.map((p) => `<button class="card${r.pat === p.id ? ' sel' : ''}" data-act="ipat" data-slot="${slot}" data-pat="${p.id}" aria-pressed="${r.pat === p.id}"><span class="ph"><canvas width="120" height="120" data-pat="${p.id}" data-c1="${r.c1}" data-c2="${r.c2}"></canvas></span><span class="nm">${nm('pat', p.id, p.name)}</span></button>`).join('')}</div>`;
  return h + `<div class="chips">${FINISHES.map((f) => chip(nm('fin', f.id, f.name), r.fin === f.id, `data-act="ifin" data-slot="${slot}" data-fin="${f.id}"`)).join('')}</div><p class="note">${t('fin.tip')}</p>`;
}
function closetPanel() {
  const s = sub.closet, h = row('closet', ['mine', 'album', 'shop'].map((id) => chip(t('closet.' + id), id === s, `data-act="sub" data-tab="closet" data-sub="${id}"`)).join(''));
  return h + (s === 'album' ? albumPanel() : s === 'shop' ? shopPanel() : myCloset());
}
function myCloset() {
  const list = store.get('closet', []) || [];
  let h = `<div class="btns top-gap"><button class="btn pri wide" data-act="save">${ic('heart')}${t('closet.save')}</button></div>`;
  if (!list.length) return h + `<div class="empty">${t('closet.empty')}</div>`;
  // scores saved before the scoring changed carry no theme and are not shown
  h += sec(t('closet.mine'), `${list.length} / ${MAX_CLOSET}`) + `<div class="looks">${list.map((x, i) => `<div class="card saved"><button class="hit" data-act="wearsaved" data-i="${i}" aria-label="${t('toast.wear', { name: esc(x.name) })}"></button><span class="ph">${x.thumb ? `<img alt="" src="${x.thumb}">` : ''}</span><span class="nm">${esc(x.name)}</span><small>${x.score && L.THEME[x.theme] ? `${nm('theme', x.theme)} ${x.score}` : ''}</small><button class="del" data-act="del" data-i="${i}" aria-label="${t('closet.del')}">${ic('trash')}</button></div>`).join('')}</div>`;
  return h;
}
const meter = (name, n, of) => `<div class="bar"><span>${name}</span><span class="t"><i style="width:${of ? (100 * n) / of : 0}%"></i></span><em>${n}/${of}</em></div>`;
function albumPanel() {
  const d = P.d, all = SLOTS.flatMap((s) => bySlot(s.id)), worn = all.filter((i) => d.worn[i.id]).length;
  const s = L.THEMES.filter((x) => d.s[x.id]).length, found = EGGS.filter((e) => d.eggs[e.id]).length;
  return `<div class="stats"><div>${ic('flame')}<b>${P.streak()}</b><small>${t('album.streak')}</small></div><div>${ic('star')}<b>${d.coins}</b><small>${t('album.coins')}</small></div><div>${ic('trophy')}<b>${d.longest}</b><small>${t('album.longest')}</small></div></div>`
    + sec(t('album.pieces'), t('album.piecesTip', { n: worn, of: all.length })) + `<div class="bars">${SLOTS.map((x) => { const l = bySlot(x.id); return l.length ? meter(slotName(x.id), l.filter((i) => d.worn[i.id]).length, l.length) : ''; }).join('')}</div>`
    + sec(t('album.themes'), `${s} / ${L.THEMES.length}`) + `<div class="chips">${L.THEMES.map((x) => `<button class="chip medal${d.s[x.id] ? ' got' : ''}" data-act="theme" data-id="${x.id}">${d.s[x.id] ? '<b>S</b>' : ic('lock')}${themeName(x)}</button>`).join('')}</div>`
    + sec(t('album.eggs'), `${found} / ${EGGS.length}`) + `<div class="eggs">${EGGS.map((e) => { const on = d.eggs[e.id]; return `<div class="egg${on ? ' got' : ''}">${ic(on ? 'trophy' : 'lock')}<span><b>${on ? nm('egg', e.id) : t('album.unknown')}</b><small>${nm('eggHint', e.id)}</small></span></div>`; }).join('')}</div>`
    + sec(t('album.soon'), t('album.soonTip')) + `<div class="chips">${POSES.map((x) => (readyPoses().includes(x.id) ? `<button class="chip medal got" data-act="pose" data-id="${x.id}" aria-pressed="${look.pose === x.id}">${ic('wave')}${esc(poseName(x.id))}</button>` : `<span class="chip medal">${ic('lock')}${esc(poseName(x.id))}</span>`)).join('')}</div>`;
}
function shopPanel() {
  const card = (x) => {
    const own = P.owns(x.id), on = own && P.d[x.kind] === x.id;
    const art = x.kind === 'colors' ? `<span class="dots">${x.c.map((c) => `<i style="background:${c}"></i>`).join('')}</span>` : `<span class="deco ${x.kind} ${x.id}"></span>`;
    return `<button class="card${on ? ' sel' : ''}" data-act="buy" data-id="${x.id}" aria-pressed="${on}"><span class="ph">${art}</span><span class="nm">${nm('shop', x.id)}</span><small>${own ? t(on ? 'shop.on' : x.kind === 'colors' ? 'shop.owned' : 'shop.use') : `★ ${x.cost}`}</small></button>`;
  };
  return `<div class="stats one"><div>${ic('star')}<b>${P.d.coins}</b><small>${t('album.coins')}</small></div></div><p class="note">${t('shop.how')}</p>`
    + ['frame', 'sticker', 'colors'].map((k) => sec(t('shop.' + k), t('shop.' + k + 'Tip')) + `<div class="grid shop">${SHOP.filter((x) => x.kind === k).map(card).join('')}</div>`).join('');
}

// Thumbnails come from the idle renderer; makeup and fabric samples are drawn a few per frame.
const io = new IntersectionObserver((ents) => { for (const e of [...ents].reverse()) if (e.isIntersecting) { io.unobserve(e.target); loadThumb(e.target); } }, { root: document.getElementById('panel'), rootMargin: '160px' });
function loadThumb(ph) {
  const k = ph.dataset.k, make = maker(k);
  if (!make) return;
  thumb(k, make, (url) => { if (!ph.isConnected) return; ph.classList.remove('load'); ph.innerHTML = url ? `<img alt="" src="${url}">` : ''; });
}
function maker(k) {
  const [t, a] = k.split(':');
  if (t === 'i') return itemThumb(a);
  if (t === 'h') return hairThumb(a, 'air', { base: '#6b4a35', tip: '#6b4a35' }, undefined, '#f6d7c6');
  if (t === 'p' && L.PRESET[a]) return lookThumb(L.fromPreset(L.PRESET[a]));
  return null;
}
const drawQ = [];
let drawing = false;
function queueDraw(f) { drawQ.push(f); if (!drawing) { drawing = true; requestAnimationFrame(drainDraw); } }
function drainDraw() {
  const t = performance.now();
  while (drawQ.length && performance.now() - t < 9) { try { drawQ.shift()(); } catch (e) { console.warn(e); } }
  if (drawQ.length) requestAnimationFrame(drainDraw); else drawing = false;
}
function hydrate(p) {
  io.disconnect(); drawQ.length = 0;
  for (const ph of $$('.ph.load[data-k]', p)) io.observe(ph);
  for (const c of $$('canvas[data-mk]', p)) {
    const [key, id] = c.dataset.mk.split(':');
    queueDraw(() => {
      if (!c.isConnected) return;
      const mk = key === 'extras' ? { ...look.mk, extras: [id] } : { ...look.mk, [key]: id };
      makeupPreview(c, mk, look.skin, key === 'extras' ? EXTRA_REGION[id] || 'face' : MK_REGION[key] || 'face');
    });
  }
  for (const c of $$('canvas[data-pat]', p)) queueDraw(() => { if (c.isConnected) patternSwatch(c, c.dataset.pat, c.dataset.c1, c.dataset.c2); });
}

// ---------- score ----------
function openScore() {
  const s = L.scoreLook(look, theme), prev = bestToday(theme.id), record = s.total > prev, egg = s.eggs[0];
  if (record) setBest(theme.id, s.total);
  const got = P.scored({ look, theme, total: s.total, eggs: s.eggs });
  updateThemePill(); if (tab === 'inspo' || tab === 'closet') renderPanel();
  track('theme_score', { theme: theme.id, band: scoreBand(s.total), grade: s.grade });
  const bars = [['fit', 35], ['color', 25], ['complete', 15], ['makeup', 15], ['creative', 10]], against = rival && rival.theme === theme ? rival : null;
  const gain = [got.checkedIn && t('gain.day', { n: P.d.streak }), got.newS && t('gain.s'), got.coins && t('gain.coins', { n: got.coins })].filter(Boolean).join(' · ');
  const vs = against && t(s.total > against.score ? 'vs.win' : s.total === against.score ? 'vs.tie' : 'vs.lose', { nick: esc(nickOf(against)), n: Math.abs(s.total - against.score), score: against.score });
  openModal(`<button class="icon-btn x" data-close aria-label="${t('close')}">${ic('close')}</button>
    <div class="k">${themeName(theme)}</div><h2>${esc(L.styleName(look))}</h2>
    <div class="score"><b id="scoreNum">0</b><span class="unit">${t('unit.points')}</span><div class="grade ${s.grade[0] === 'S' ? 'top' : ''} late">${s.grade}</div><span class="late">${s.title}</span></div>
    <div class="stars late" aria-label="${t('score.stars', { n: s.stars })}">${[0, 1, 2, 3, 4].map((i) => `<span class="${i < s.stars ? 'on' : ''}">${ic('star')}</span>`).join('')}</div>
    ${egg ? `<div class="secret late">${ic('trophy')}<span><small>${t(got.newEggs.includes(egg) ? 'egg.new' : 'egg.again')}</small><b>${nm('egg', egg)}</b></span></div>` : ''}
    ${vs ? `<p class="nb">${vs}</p>` : record && prev ? `<p class="nb">${t('score.record')}</p>` : ''}
    ${gain ? `<p class="gain">${ic('flame')}${gain}</p>` : ''}
    <div class="bars">${bars.map(([k, w]) => `<div class="bar"><span>${t('part.' + k)}</span><span class="t"><i data-w="${Math.round(s.parts[k] * 100)}"></i></span><em>${Math.round(s.parts[k] * w)}/${w}</em></div>`).join('')}</div>
    <ul class="notes">${s.clash.map((c) => `<li class="bad">${ic('warn')}<span>${t('clash.' + c.k, { a: itemName(c.ids[0]), b: c.ids[1] ? itemName(c.ids[1]) : '', theme: themeName(theme) })}<b> −${c.pts}</b></span></li>`).join('')}${s.praise.map((x) => `<li>${ic('heart')}<span>${x}</span></li>`).join('')}${s.tips.map((x) => `<li class="tip">${ic('bulb')}<span>${x}</span></li>`).join('')}</ul>
    <div class="btns"><button class="btn pri wide" data-act="share">${ic('share')}${t('score.share')}</button>${against ? `<button class="btn dark wide" data-act="duo">${ic('heart')}${t('score.duo')}</button>` : ''}</div>
    <div class="btns top-gap"><button class="btn wide" data-act="runway">${ic('runway')}${t('score.runway')}</button><button class="btn wide" data-close>${t('score.more')}</button></div>`, (box) => {
    // the number, the bars and then the grade: all within 0.42 seconds
    let alive = true;
    const num = box.querySelector('#scoreNum'), t0 = performance.now(), MS = REDUCED.matches ? 0 : 420;
    const end = () => { num.textContent = s.total; box.classList.add('done'); if (s.grade[0] === 'S' || egg) sparkle('all'); };
    const tick = () => { if (!alive) return; const k = MS ? Math.min(1, (performance.now() - t0) / MS) : 1; num.textContent = Math.round(s.total * k); if (k < 1) requestAnimationFrame(tick); else end(); };
    box.classList.remove('done');
    requestAnimationFrame(() => { box.querySelectorAll('.bar i').forEach((i) => { i.style.width = i.dataset.w + '%'; }); tick(); });
    return () => { alive = false; box.classList.remove('done'); };
  });
  stage.runway(REDUCED.matches); sfx('score');
}

// ---------- a friend's challenge ----------
let pending = null;
function openChallenge(r) {
  pending = r;
  history.replaceState(null, '', location.pathname + location.search);
  track('friend_challenge_opened', { theme: r.theme.id, band: scoreBand(r.score) });
  const name = esc(nickOf(r));
  openModal(`<button class="icon-btn x" data-close aria-label="${t('close')}">${ic('close')}</button>
    <div class="k">${t('ch.title')}</div><h2>${t('ch.text', { nick: name, theme: themeName(r.theme), score: r.score })}</h2>
    <div class="dare"><span class="ph" id="rivalPic"><span class="ring"></span></span><div class="grade ${L.gradeOf(r.score)[0] === 'S' ? 'top' : ''}">${L.gradeOf(r.score)}</div></div>
    <p>${t('ch.ask')}</p>
    <div class="btns"><button class="btn pri wide" data-act="accept">${ic('trophy')}${t('ch.accept')}</button><button class="btn wide" data-act="tryon">${t('ch.try')}</button></div>`, (box) => {
    lookThumb(r.look, 260, 416)().then((url) => { const p = box.querySelector('#rivalPic'); if (p && url) p.innerHTML = `<img alt="" src="${url}">`; }).catch(console.warn);
  });
}

// ---------- share ----------
async function copyText(v) { try { await navigator.clipboard.writeText(v); return true; } catch { return false; } }
const linkBase = () => CANON + (lang === 'zh' ? '' : lang + '/');
let shareKind = 'look', shareN = 0;
async function openShare(kind = 'look') {
  if (kind === 'duo' && !rival) kind = 'look';
  if ($('#modal').hidden || !$('#cardWrap')) sfx('shutter');
  shareKind = kind;
  // the duo card is for the friend's theme, the others for the one chosen now
  const th = kind === 'duo' ? rival.theme : theme, s = L.scoreLook(look, th), egg = s.eggs[0], n = ++shareN;
  const makeLink = () => linkBase() + '#c=' + L.encodeChallenge({ look, theme: th, score: s.total, nick: store.get('nick', '') || '' });
  const pick = (k) => { const own = SHOP.filter((x) => x.kind === k && P.owns(x.id)); return own.length ? `<div class="lab">${t('shop.' + k)}</div><div class="chips">${[{ id: 'none' }, ...own].map((x) => chip(nm('shop', x.id), P.d[k] === x.id, `data-act="deco" data-kind="${k}" data-id="${x.id}"`)).join('')}</div>` : ''; };
  let url = null, blob = null, busy = false;
  const gone = () => n !== shareN;
  openModal(`<button class="icon-btn x" data-close aria-label="${t('close')}">${ic('close')}</button>
    <h2>${t('share.title')}</h2>
    <div class="chips">${['look', 'change', ...(rival ? ['duo'] : [])].map((k) => chip(t('share.' + k), k === kind, `data-act="kind" data-id="${k}"`, 'alt')).join('')}</div>
    <div class="cardwrap" id="cardWrap"><div class="ring"></div></div>
    <div class="btns"><button class="btn pri wide" id="sendImg" disabled>${ic('share')}${t('share.send')}</button><button class="btn wide" id="saveImg" disabled>${ic('download')}${t('share.save')}</button></div>
    ${kind === 'change' && Card.canRecord() ? `<div class="btns top-gap"><button class="btn dark wide" id="clipBtn">${ic('film')}<span>${t('share.clip')}</span></button></div>` : ''}
    <div class="lab">${t('share.nick')}</div>
    <div class="codein"><input id="nickIn" maxlength="${L.NICK_MAX}" value="${esc(store.get('nick', '') || '')}" placeholder="${t('share.nickHint')}" autocomplete="off" aria-label="${t('share.nick')}"></div>
    ${pick('frame')}${pick('sticker')}
    <div class="lab">${t('share.link')}</div>
    <div class="codein"><input class="codebox" id="codeBox" readonly value="${esc(makeLink())}" aria-label="${t('share.link')}"><button class="btn dark" data-act="copy">${ic('copy')}${t('share.copy')}</button></div>
    <p class="note">${t('share.privacy')}</p>`,
  () => () => { if (n === shareN) shareN++; if (url) URL.revokeObjectURL(url); });
  const buttons = (on) => { for (const id of ['#sendImg', '#saveImg']) $(id).disabled = !on; };
  const draw = async () => {
    const link = makeLink(), nick = store.get('nick', '') || '', deco = { frame: P.d.frame, sticker: P.d.sticker }, o = { look, theme: th, score: s, egg, link, nick, deco };
    busy = true; buttons(false); $('#codeBox').value = link;
    let made = null;
    try {
      made = await Card.toBlob(await (kind === 'change' ? Card.changeCard(o) : kind === 'duo'
        ? Card.duoCard({ me: { look, nick: nick || t('duo.me'), score: s.total, grade: s.grade }, rival: { ...rival, nick: nickOf(rival), grade: L.gradeOf(rival.score) }, theme: th, link, deco })
        : Card.storyCard(o)));
    } catch (e) { console.warn(e); }
    busy = false;
    if (gone()) return;
    if (!made) { $('#cardWrap').innerHTML = `<p class="note">${t('share.fail')}</p>`; return; }
    blob = made; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob);
    $('#cardWrap').innerHTML = `<img class="shot" src="${url}" alt="${t('share.alt')}">`;
    buttons(true);
  };
  const fileName = `glam360-${kind}-${th.id}.png`;
  const saved = () => track(kind === 'duo' ? 'duo_card_saved' : 'share_card_saved', { kind, theme: th.id });
  const save = async (b = blob, name = fileName) => { const r = await Card.saveBlob(b, name); if (r === 'saved') saved(); return r; };
  $('#saveImg').onclick = async () => { const r = await save(); if (r === 'saved') toast(t('toast.cardSaved')); else if (r === 'fallback') toast(t('toast.longPress')); };
  // the phone's own share sheet when there is one, else the picture and the link
  $('#sendImg').onclick = async () => {
    const link = makeLink(), files = [new File([blob], fileName, { type: 'image/png' })], text = Card.hook(s, egg);
    const data = [{ files, title: t('meta.title'), text: `${text}\n${link}` }, { title: t('meta.title'), text, url: link }].find((d) => { try { return navigator.canShare?.(d); } catch { return false; } });
    if (data) {
      try { await navigator.share(data); track('native_share', { kind, theme: th.id }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const copied = await copyText(link), r = await save();
    toast(t(r === 'saved' && copied ? 'toast.savedCopied' : r === 'saved' ? 'toast.cardSaved' : 'toast.longPress'));
  };
  let wait = 0;
  $('#nickIn').oninput = (e) => {
    store.set('nick', L.cleanNick(e.target.value)); buttons(false); clearTimeout(wait);
    const later = () => { if (gone()) return; if (busy) { wait = setTimeout(later, 200); return; } draw(); };
    wait = setTimeout(later, 600);
  };
  const clip = $('#clipBtn');
  if (clip) clip.onclick = async () => {
    const say = clip.querySelector('span'); clip.disabled = true;
    try {
      const v = await Card.changeClip({ look, theme: th, score: s, egg }, (k) => { if (!gone()) say.textContent = t('share.clipping', { n: Math.round(k * 100) }); });
      if (gone()) return;
      toast(t((await save(v.blob, `glam360-${th.id}.${v.ext}`)) === 'saved' ? 'toast.clipSaved' : 'share.fail'));
    } catch (e) { console.warn(e); toast(t('share.fail')); }
    if (!gone()) { say.textContent = t('share.clip'); clip.disabled = false; }
  };
  await new Promise((ok) => setTimeout(ok, 60));
  if (!gone()) draw();
}
// ---------- sound: tiny synth, nothing to download ----------
let actx = null;
function audio() {
  if (muted) return null;
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; } catch { return null; }
}
function tone(f, at, dur, type = 'sine', vol = 0.1) {
  const a = audio(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol) {
  const a = audio(); if (!a) return;
  const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
  f.type = 'highpass'; f.frequency.value = 1800; g.gain.value = vol;
  s.buffer = buf; s.connect(f).connect(g).connect(a.destination); s.start();
}
const SFX = {
  tap: () => tone(1320, 0, 0.07, 'sine', 0.04),
  equip: () => { tone(1046.5, 0, 0.2, 'triangle', 0.07); tone(1568, 0.06, 0.24, 'sine', 0.05); tone(2093, 0.12, 0.32, 'sine', 0.03); },
  off: () => { tone(784, 0, 0.1, 'sine', 0.045); tone(587, 0.06, 0.12, 'sine', 0.035); },
  random: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i * 0.045, 0.22, 'triangle', 0.05)),
  score: () => [523.3, 659.3, 784, 1046.5, 1318.5, 1568].forEach((f, i) => tone(f, i * 0.075, 0.4, 'triangle', 0.06)),
  shutter: () => { noise(0.09, 0.25); tone(2400, 0.02, 0.05, 'square', 0.015); },
};
function sfx(n) { if (muted || !SFX[n]) return; try { SFX[n](); } catch { /* audio is optional */ } }

// Every module-level binding above is initialised by now, so the game can start.
boot((data) => { Promise.all([loadAssets(), loadLang(pickLang({ search: location.search, saved: store.get('lang'), langs: navigator.languages || [] })).then(() => { const m = $('#loadMsg'); if (m) m.textContent = t('load.msg'); })]).then(() => start(data || {})).catch(fail); });
