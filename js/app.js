// Glam360 game screen: the turntable doll, the dressing panel, the daily challenge, the closet and sharing.
import * as THREE from 'three';
import { Stage, BGS } from './stage.js';
import { createRig, animateRig, POSES, setSkinTone } from './body.js';
import { loadDoll } from './doll.js';
import { FacePainter, OPT, PALETTE, makeupPreview } from './face.js';
import { buildHair, recolorHair, HAIR_STYLES, BANGS, HAIR_COLORS, STREAKS } from './hair.js';
import { Dresser } from './outfit.js';
import { ITEM, SLOTS, bySlot } from './items.js';
import { PATTERNS, FINISHES, patternSwatch } from './tex.js';
import { lum } from './util.js';
import * as L from './looks.js';
import { thumb, cached, itemThumb, hairThumb, lookThumb, setBusyCheck } from './thumbs.js';
import { storyCard, toBlob, saveBlob, prepareDownloads, canRecord, record360, inArtifact } from './share.js';

// Public address of the published game. Look links are built on it when it is set.
const CANON = '';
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
  spin: '<path d="M4.5 8.2C3.6 9 3 9.9 3 11c0 2.8 4 5 9 5s9-2.2 9-5c0-1.1-.6-2-1.5-2.8"/><path d="M14.5 13.8L12 16l2.5 2.4"/><text x="12" y="10.6" text-anchor="middle" font-size="7.4" font-weight="800" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">360</text>',
  pose: '<circle cx="12" cy="4.5" r="2"/><path d="M5.5 6.5l6.5 3 6-4.5"/><path d="M12 9.5v5l-3 6.5M12 14.5l3 6.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  focus: '<path d="M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5"/><circle cx="12" cy="12" r="3"/>',
  soundOn: '<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  soundOff: '<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor" stroke="none"/>',
  download: '<path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 20h14"/>',
  video: '<rect x="3" y="6" width="12.5" height="12" rx="2.5"/><path d="M15.5 10.5L21 7.5v9l-5.5-3"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
  none: '<circle cx="12" cy="12" r="8"/><path d="M6.4 17.6L17.6 6.4"/>',
  trophy: '<path d="M8 4h8v5.5a4 4 0 0 1-8 0z"/><path d="M8 6H5.5A2.5 2.5 0 0 0 8 10.5M16 6h2.5A2.5 2.5 0 0 1 16 10.5"/><path d="M12 13.5V17M8.5 20.5h7"/>',
  bulb: '<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.6 1.3 2.4h5c0-.8.6-1.8 1.3-2.4A6 6 0 0 0 12 3z"/>',
  hand: '<path d="M9 11.5V5a1.5 1.5 0 0 1 3 0v5.5"/><path d="M12 10.5V3.8a1.5 1.5 0 0 1 3 0v6.7"/><path d="M15 10.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.6a6 6 0 0 1-4.6-2.2L3.5 16a1.5 1.5 0 0 1 2.3-1.9L9 17"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const TABS = [
  { id: 'inspo', name: '靈感', icon: 'sparkle', focus: 'full' },
  { id: 'hair', name: '髮型', icon: 'hair', focus: 'upper' },
  { id: 'makeup', name: '妝容', icon: 'lip', focus: 'face' },
  { id: 'top', name: '上衣', icon: 'shirt', focus: 'upper', slots: ['top'] },
  { id: 'bottom', name: '下身', icon: 'skirt', focus: 'mid', slots: ['bottom'] },
  { id: 'dress', name: '洋裝', icon: 'dress', focus: 'full', slots: ['dress'] },
  { id: 'outer', name: '外套', icon: 'coat', focus: 'full', slots: ['outer'] },
  { id: 'feet', name: '鞋襪', icon: 'shoe', focus: 'feet', slots: ['shoes', 'legwear'] },
  { id: 'acc', name: '配件', icon: 'bag', focus: 'upper', slots: ['hat', 'hairacc', 'ear', 'neck', 'glasses', 'bag'] },
  { id: 'closet', name: '衣櫥', icon: 'heart', focus: 'full' },
];
const TAB = Object.fromEntries(TABS.map((t) => [t.id, t]));
const SLOT_NAME = Object.fromEntries(SLOTS.map((s) => [s.id, s.name]));
const SLOT_FOCUS = { hat: 'upper', hairacc: 'upper', ear: 'face', neck: 'upper', glasses: 'face', bag: 'mid', shoes: 'feet', legwear: 'feet' };
const MK_TABS = [['skin', '膚色'], ['expr', '表情'], ['eye', '眼型'], ['brow', '眉毛'], ['shadow', '眼影'], ['liner', '眼線'], ['lash', '睫毛'], ['iris', '瞳孔'], ['blush', '腮紅'], ['lip', '唇妝'], ['extras', '點綴']];
const MK_REGION = { expr: 'face', eye: 'eye', brow: 'brow', shadow: 'eye', liner: 'eye', lash: 'eye', iris: 'eye', blush: 'cheek', lip: 'lip' };
const EXTRA_REGION = { aegyo: 'eye', highlight: 'face', contour: 'face', mole: 'eye', lipmole: 'lip', freckle: 'cheek', nose: 'face', gems: 'eye', heart: 'cheek', star: 'cheek', lines: 'cheek' };
const MK_COLORS = {
  brow: [['browC', '眉色', PALETTE.brow]], shadow: [['shC1', '主色', PALETTE.shadow], ['shC2', '加深色', PALETTE.shadow]],
  liner: [['linerC', '眼線色', PALETTE.liner]], iris: [['irisC', '瞳色', PALETTE.iris], ['irisC2', '第二色（雙色瞳、星環）', PALETTE.iris]],
  blush: [['blushC', '腮紅色', PALETTE.blush]], lip: [['lipC', '唇色', PALETTE.lip]],
};
const HAIR_TABS = [['style', '髮型'], ['bangs', '瀏海'], ['color', '髮色'], ['streak', '挑染']];
const CAMS = [['full', '全身'], ['upper', '半身'], ['face', '臉部特寫'], ['feet', '鞋子特寫']];
const POP_AT = {
  top: [0, 1.15, 0.12], bottom: [0, 0.75, 0.12], dress: [0, 0.95, 0.14], outer: [0, 1.1, 0.14], shoes: [0, 0.08, 0.12], legwear: [0, 0.35, 0.1],
  hat: [0, 1.7, 0.06], hairacc: [0, 1.64, 0.04], ear: [0, 1.47, 0.06], neck: [0, 1.33, 0.12], glasses: [0, 1.5, 0.14], bag: [0.18, 0.85, 0.1],
  hair: [0, 1.55, 0.08], face: [0, 1.48, 0.14], all: [0, 1.0, 0.12],
};

// ---------- state ----------
let stage, rig, face, faceMat, hair, dresser;
let look, theme, tab = 'inspo', sheetMin = false, recording = false, intro = null, lastInput = 0;
const sub = { hair: 'style', makeup: 'skin', feet: 'shoes', acc: 'hat' };
const slotMode = {};
const past = [], future = [];
const memo = { top: { id: 'tee' }, bottom: { id: 'pleat' } };
let muted = !!store.get('muted', false);

// ---------- boot ----------
const boot = window.claude?.hot?.ready ? (f) => window.claude.hot.ready(f) : (f) => f(window.claude?.hot?.data ?? {});

function fail(e) {
  console.error(e);
  const msg = $('#loadMsg');
  if (msg) msg.innerHTML = /webgl|context/i.test(String(e?.message)) ? '這個瀏覽器無法顯示 3D 畫面，請換用新版 Chrome 或 Safari。' : '載入時出了點問題，請重新整理頁面。';
  $('.loader .ring')?.remove();
}

function start(data) {
  stage = new Stage($('#stage'));
  face = new FacePainter(1);
  faceMat = new THREE.MeshStandardMaterial({ map: face.texOpen, roughnessMap: face.texRough, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, emissive: '#ffffff', emissiveMap: face.texOpen, emissiveIntensity: 0.12 });
  rig = createRig({ faceMat });
  stage.turn.add(rig.root);
  dresser = new Dresser(rig);
  const st = store.get('theme');
  theme = (st && st.day === L.dayKey() && L.THEME[st.id]) || L.dailyTheme();
  const saved = store.get('look');
  const shared = lookFromHash();
  look = shared || (data.look ? L.normalize(data.look) : null) || (saved ? L.normalize(saved) : null) || L.defaultLook();
  if (data.tab && TAB[data.tab]) tab = data.tab;
  applyDiff(null, look);
  rememberBase();
  stage.view.yaw = 0.35;
  stage.setFocus(TAB[tab].focus);
  stage.onDoubleTap = () => { const f = stage.focusId === 'full' ? 'face' : 'full'; stage.setFocus(f); toast(f === 'face' ? '臉部特寫' : '全身'); };
  setBusyCheck(() => stage.drag || recording || performance.now() - lastInput < 350);
  $('#stage').addEventListener('pointerdown', () => { lastInput = performance.now(); intro = null; }, { passive: true });
  wireChrome();
  renderTabs(); renderPanel(true); updateThemePill(); updateUndo();
  window.claude?.hot?.snapshot?.(() => ({ look, tab }));
  prepareDownloads();
  addEventListener('hashchange', () => { const l = lookFromHash(); if (l) { commit(l, { sound: 'equip', pop: 'all' }); toast('已換上好友分享的造型'); } });
  layout(); stage.snap = true; stage.update(0); stage.snap = false;
  requestAnimationFrame(loop);
  requestAnimationFrame(() => { hideLoader(); if (!REDUCED.matches && !shared) intro = { t0: performance.now(), y0: stage.view.yaw }; showHint(); if (shared) toast('已換上好友分享的造型'); });
}

function hideLoader() { const l = $('#loader'); if (!l) return; l.classList.add('off'); setTimeout(() => l.remove(), 700); }
function lookFromHash() { const m = /^#look-([0-9A-Za-z]+)$/.exec(location.hash || ''); return m ? L.decodeLook(m[1]) : null; }

// ---------- frame loop ----------
let last = performance.now(), blinkT = 2.4, blinking = 0;
let pT = 0, pN = 0, pSlow = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  if (!recording) { layout(); stage.resize(); }
  if (intro) {
    if (stage.drag) intro = null;
    else { const k = Math.min(1, (now - intro.t0) / 2800), e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2; stage.view.yaw = intro.y0 + Math.PI * 2 * e; if (k >= 1) intro = null; }
  }
  animateRig(rig, look.pose, now / 1000, dt);
  dresser.update();
  blink(dt);
  stage.update(dt);
  stage.render();
  if (!recording) perf(dt);
}
function blink(dt) {
  if (blinking > 0) { blinking -= dt; if (blinking <= 0) setEyes(false); return; }
  blinkT -= dt;
  if (blinkT <= 0) { setEyes(true); blinking = 0.12; blinkT = 2 + Math.random() * 3.5; }
}
function setEyes(closed) { const t = closed ? face.texClosed : face.texOpen; faceMat.map = t; faceMat.emissiveMap = t; }
// Lower the resolution on phones that cannot keep up.
function perf(dt) {
  pT += dt; pN++; if (dt > 0.034) pSlow++;
  if (pT > 4) { if (pSlow / pN > 0.5 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); stage.setDPR(dpr); } pT = pN = pSlow = 0; }
}
// The doll is framed in the space the panel leaves free.
function layout() {
  const hdr = $('.top').getBoundingClientRect().bottom, sr = $('#sheet').getBoundingClientRect();
  if (SIDE.matches) stage.setRect(0, hdr, sr.left - 8, innerHeight - hdr - 8);
  else stage.setRect(0, hdr, innerWidth, sr.top - hdr);
}

// ---------- applying looks ----------
const hairColors = (h) => ({ base: h.base, tip: h.tip, streak: h.tip, mode: h.streak });
function rebuildHair() {
  if (hair) { rig.skull.remove(hair); hair.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); }
  hair = buildHair(look.hair.style, look.hair.bangs, hairColors(look.hair));
  rig.skull.add(hair);
}
const idsOf = (x) => Object.entries(x.items).map(([k, v]) => k + ':' + v.id).sort().join(',');
// Change only what differs between two looks, so colour tweaks never rebuild clothes.
function applyDiff(a, b) {
  if (!a || a.skin !== b.skin) setSkinTone(rig, b.skin);
  if (!a || JSON.stringify(a.mk) !== JSON.stringify(b.mk)) face.draw(b.mk, b.skin);
  const shape = !a || a.hair.style !== b.hair.style || a.hair.bangs !== b.hair.bangs;
  if (shape) rebuildHair();
  else if (a.hair.base !== b.hair.base || a.hair.tip !== b.hair.tip || a.hair.streak !== b.hair.streak) recolorHair(hair, hairColors(b.hair));
  if (shape || !a || idsOf(a) !== idsOf(b)) dresser.build(b.items, hair);
  else for (const [slot, spec] of Object.entries(b.items)) {
    const r = L.resolved(spec), o = L.resolved(a.items[slot]);
    if (r.c1 !== o.c1 || r.c2 !== o.c2 || r.pat !== o.pat || r.fin !== o.fin) dresser.recolor(slot, r);
  }
  if (!a || a.bg !== b.bg) stage.setBg(b.bg);
}
function next(patch) { const n = { ...L.clone(look), ...patch }; delete n.preset; return n; }
function commit(n, { sound = 'tap', pop = null } = {}) {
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
function updateUndo() { $('#undoBtn').disabled = !past.length; $('#redoBtn').disabled = !future.length; }

const _v = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
function sparkle(where = 'all') {
  const pts = where === 'all' ? [POP_AT.top, POP_AT.bottom, POP_AT.face] : [POP_AT[where] || POP_AT.all];
  for (const p of pts) {
    _v.set(p[0], p[1] + (dresser.lift || 0), p[2]).applyAxisAngle(_Y, stage.view.yaw);
    stage.fx.pop(_v.clone(), [1, 0.78, 0.9], where === 'all' ? 0.45 : 0.25);
  }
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
  const l = L.randomLook((Math.random() * 2 ** 32) >>> 0, themeId || (Math.random() < 0.5 ? theme.id : null));
  commit(l, { sound: 'random', pop: 'all' });
}
function setTheme(id) {
  if (!L.THEME[id]) return;
  theme = L.THEME[id]; store.set('theme', { day: L.dayKey(), id });
  updateThemePill(); renderPanel(); sfx('tap');
}
function applyCode(raw) {
  const s = String(raw || ''), m = /look-([0-9A-Za-z]+)/.exec(s) || /^\s*([0-9A-Za-z]{16,})\s*$/.exec(s);
  const l = m && L.decodeLook(m[1]);
  if (!l) { toast('找不到這個代碼，請確認有完整貼上'); return; }
  commit(l, { sound: 'equip', pop: 'all' }); toast('已換上好友的造型');
}
function setTab(id) {
  if (!TAB[id]) return;
  const same = id === tab;
  tab = id; setMin(false);
  const t = TAB[id];
  let f = t.focus;
  if (t.slots?.length > 1) f = SLOT_FOCUS[sub[id]] || f;
  if (id === 'makeup') f = sub.makeup === 'skin' ? 'upper' : 'face';
  stage.setFocus(f);
  if (!same) { renderTabs(); renderPanel(true); }
  $(`.tab[data-tab="${id}"]`)?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: REDUCED.matches ? 'auto' : 'smooth' });
  sfx('tap');
}
function setMin(v) {
  sheetMin = v;
  $('#sheet').classList.toggle('min', v); document.body.classList.toggle('min', v);
  $('#grab').setAttribute('aria-expanded', String(!v));
}
function cycleCam() {
  const i = CAMS.findIndex(([id]) => id === stage.focusId), [id, nm] = CAMS[(i + 1) % CAMS.length];
  stage.setFocus(id); toast(nm); sfx('tap');
}
function streakTip(mode, h) {
  if (h.tip && h.tip !== h.base) return h.tip;
  if (mode === 'ombre') return lum(h.base) < 0.25 ? '#c79a6b' : '#f4c4d4';
  return '#e89ab0';
}
function saveToCloset() {
  const list = store.get('closet', []) || [];
  const shot = stage.capture(300, 480, { x: 0, y: 12, w: 300, h: 460 }, { focus: 'full', pitch: 0.05 });
  const t = document.createElement('canvas'); t.width = 150; t.height = 240;
  t.getContext('2d').drawImage(shot, 0, 0, 150, 240);
  list.unshift({ look: L.clone(look), name: L.styleName(look), score: L.scoreLook(look, theme).total, thumb: t.toDataURL('image/jpeg', 0.82), at: Date.now() });
  if (list.length > MAX_CLOSET) list.length = MAX_CLOSET;
  let ok = store.set('closet', list);
  while (!ok && list.length > 1) { list.pop(); ok = store.set('closet', list); }
  toast(ok ? '已收藏到衣櫥' : '瀏覽器儲存空間不足，無法收藏'); sfx('equip');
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
  hbangs: (el) => commit(next({ hair: { ...look.hair, bangs: el.dataset.id } }), { sound: 'equip', pop: 'hair' }),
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
      else { if (mk.extras.length >= MAX_EXTRAS) { toast(`點綴最多 ${MAX_EXTRAS} 個，先取消一個吧`); return; } mk.extras.push(id); }
    } else { if (mk[k] === id) return; mk[k] = id; }
    commit(next({ mk }), { sound: 'equip', pop: 'face' });
  },
  mkc: (el) => commit(next({ mk: { ...look.mk, [el.dataset.key]: el.dataset.c } }), { pop: 'face' }),
  preset: (el) => { const p = L.PRESET[el.dataset.id]; if (!p) return; commit(L.fromPreset(p), { sound: 'equip', pop: 'all' }); toast(`換上「${p.name}」`); },
  theme: (el) => setTheme(el.dataset.id),
  rtheme: () => randomize(theme.id),
  random: () => randomize(),
  score: () => openScore(),
  share: () => openShare(),
  video: () => startVideo(),
  copy: async () => {
    const box = $('#codeBox'); if (!box) return;
    let ok = false;
    try { await navigator.clipboard.writeText(box.value); ok = true; } catch { ok = false; }
    if (ok) toast('已複製，傳給朋友吧！'); else { box.focus(); box.select(); toast('請長按代碼手動複製'); }
  },
  code: () => applyCode($('#codeIn')?.value),
  save: () => saveToCloset(),
  wearsaved: (el) => { const it = (store.get('closet', []) || [])[+el.dataset.i]; if (!it) return; commit(L.normalize(it.look), { sound: 'equip', pop: 'all' }); toast(`換上「${it.name}」`); },
  del: (el) => {
    const list = store.get('closet', []) || [], i = +el.dataset.i;
    if (el.dataset.armed) { list.splice(i, 1); store.set('closet', list); renderPanel(); toast('已從衣櫥刪除'); return; }
    el.dataset.armed = '1'; el.classList.add('armed'); el.setAttribute('aria-label', '再按一次確認刪除');
    toast('再按一次就會刪除這套造型');
    setTimeout(() => { if (!el.isConnected) return; delete el.dataset.armed; el.classList.remove('armed'); el.setAttribute('aria-label', '刪除這套造型'); }, 3000);
  },
  pose: (el) => { closePop(); if (look.pose !== el.dataset.id) commit(next({ pose: el.dataset.id })); },
  bg: (el) => { closePop(); if (look.bg !== el.dataset.id) commit(next({ bg: el.dataset.id })); },
};

// ---------- chrome: header, tools, sheet, modals ----------
function wireChrome() {
  const set = (id, icon) => { $(id).innerHTML = ic(icon); };
  set('#shareBtn', 'share'); set('#undoBtn', 'undo'); set('#redoBtn', 'redo'); set('#randBtn', 'shuffle'); set('#spinBtn', 'spin');
  set('#poseBtn', 'pose'); set('#bgBtn', 'image'); set('#camBtn', 'focus'); setMuteIcon();
  $('#undoBtn').onclick = undo; $('#redoBtn').onclick = redo;
  $('#randBtn').onclick = () => randomize();
  $('#spinBtn').onclick = () => {
    stage.autoRotate = !stage.autoRotate; intro = null;
    $('#spinBtn').classList.toggle('on', stage.autoRotate); $('#spinBtn').setAttribute('aria-pressed', String(stage.autoRotate));
    toast(stage.autoRotate ? '自動旋轉：開' : '自動旋轉：關'); sfx('tap');
  };
  $('#poseBtn').onclick = (e) => togglePop(e.currentTarget, () => POSES.map((p) => `<button role="menuitem" data-act="pose" data-id="${p.id}" class="${look.pose === p.id ? 'sel' : ''}">${ic('pose')}${p.name}</button>`).join(''));
  $('#bgBtn').onclick = (e) => togglePop(e.currentTarget, () => BGS.map((b) => `<button role="menuitem" data-act="bg" data-id="${b.id}" class="${look.bg === b.id ? 'sel' : ''}"><i class="bgdot" style="background:linear-gradient(${b.top},${b.bot})"></i>${b.name}</button>`).join(''));
  $('#camBtn').onclick = cycleCam;
  $('#muteBtn').onclick = () => { muted = !muted; store.set('muted', muted); setMuteIcon(); if (!muted) sfx('tap'); };
  $('#shareBtn').onclick = () => openShare();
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
function setMuteIcon() { const b = $('#muteBtn'); b.innerHTML = ic(muted ? 'soundOff' : 'soundOn'); b.setAttribute('aria-pressed', String(!muted)); b.dataset.tip = muted ? '音效：關' : '音效：開'; }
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
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2300); }
function showHint() {
  if (store.get('seen')) return;
  const h = $('#hint');
  h.innerHTML = `${ic('hand')}<div>左右拖曳，360° 欣賞造型</div><small>雙指縮放 · 點兩下看臉部特寫</small>`;
  h.classList.remove('off');
  const hide = () => { h.classList.add('off'); store.set('seen', 1); };
  setTimeout(hide, 5200); $('#stage').addEventListener('pointerdown', hide, { once: true });
}
function updateThemePill() {
  $('#themeName').textContent = theme.name;
  const b = bestToday(theme.id);
  $('#themeBest').textContent = b ? ` ${b}分` : '';
}
function bests() { const b = store.get('best'); return b && b.day === L.dayKey() && b.s ? b : { day: L.dayKey(), s: {} }; }
const bestToday = (id) => bests().s[id] || 0;
function setBest(id, v) { const b = bests(); b.s[id] = v; store.set('best', b); }

// ---------- panel ----------
const chip = (label, sel, attrs, cls = '') => `<button class="chip${sel ? ' sel' : ''}${cls ? ' ' + cls : ''}" ${attrs} aria-pressed="${sel}">${label}</button>`;
const sec = (t, small = '') => `<div class="sec">${t}${small ? `<small>${small}</small>` : ''}</div>`;
function renderTabs() {
  $('#tabs').innerHTML = TABS.map((t) => `<button class="tab${t.id === tab ? ' sel' : ''}" data-tab="${t.id}" aria-pressed="${t.id === tab}">${ic(t.icon)}<span>${t.name}</span></button>`).join('');
}
const PANELS = { inspo: inspoPanel, hair: hairPanel, makeup: makeupPanel, closet: closetPanel };
function renderPanel(reset = false) {
  const p = $('#panel');
  const keep = reset ? null : { y: p.scrollTop, x: Object.fromEntries($$('[data-sx]', p).map((e) => [e.dataset.sx, e.scrollLeft])) };
  p.innerHTML = (PANELS[tab] || slotPanel)(TAB[tab]);
  if (keep) { p.scrollTop = keep.y; for (const e of $$('[data-sx]', p)) if (keep.x[e.dataset.sx] != null) e.scrollLeft = keep.x[e.dataset.sx]; }
  else p.scrollTop = 0;
  hydrate(p);
}
function swatches(list, cur, attrs, row = '') {
  const c = String(cur || '').toLowerCase(), inList = list.some((x) => x.toLowerCase() === c);
  const live = attrs.replace('data-act=', 'data-live=');
  return `<div class="${row ? 'sw-row' : 'sws'}"${row ? ` data-sx="${row}"` : ''}>${list.map((x) => {
    const s = x.toLowerCase() === c;
    return `<button class="sw${s ? ' sel' : ''}" ${attrs} data-c="${x}" aria-label="顏色 ${x}" aria-pressed="${s}"><i style="background:${x}"></i></button>`;
  }).join('')}<label class="sw custom${inList ? '' : ' sel'}" title="自訂顏色"><i${inList ? '' : ` style="background:${c}"`}></i><input type="color" value="${/^#[0-9a-f]{6}$/.test(c) ? c : '#ffffff'}" ${live} aria-label="自訂顏色"></label></div>`;
}
function thumbCard(k, name, sel, attrs, badge = false) {
  const url = cached(k);
  return `<button class="card${sel ? ' sel' : ''}" ${attrs} aria-pressed="${sel}"><span class="ph${url ? '' : ' load'}" data-k="${k}">${url ? `<img alt="" src="${url}">` : ''}</span>${badge ? `<i class="badge" title="符合主題">${ic('star')}</i>` : ''}<span class="nm">${esc(name)}</span></button>`;
}
const fits = (tags) => tags.some((t) => theme.tags.includes(t));

function inspoPanel() {
  const best = bestToday(theme.id);
  let h = `<div class="hero"><div class="pal">${theme.colors.map((c) => `<i style="background:${c}"></i>`).join('')}</div>
    <div class="k">今日主題挑戰</div><h3>${theme.name}</h3><p>${theme.desc}</p>
    <div class="btns"><button class="btn pri" data-act="score">${ic('trophy')}${best ? `看分數（最高 ${best}）` : '幫我評分'}</button><button class="btn ghost" data-act="rtheme">${ic('shuffle')}主題隨機搭</button></div></div>`;
  h += sec('換個主題') + `<div class="subs" data-sx="themes">${L.THEMES.map((t) => chip(t.name, t.id === theme.id, `data-act="theme" data-id="${t.id}"`)).join('')}</div>`;
  const list = [...L.PRESETS].sort((a, b) => (b.theme === theme.id) - (a.theme === theme.id));
  h += sec('造型靈感', '點一下換上整套，再自己改') + `<div class="looks">${list.map((p) => {
    const k = 'p:' + p.id, url = cached(k), sel = look.preset === p.id;
    return `<button class="card${sel ? ' sel' : ''}" data-act="preset" data-id="${p.id}" aria-pressed="${sel}"><span class="ph${url ? '' : ' load'}" data-k="${k}">${url ? `<img alt="" src="${url}">` : ''}</span><span class="nm">${esc(p.name)}</span><small>${L.THEME[p.theme].name}</small></button>`;
  }).join('')}</div>`;
  h += sec('好友的造型代碼') + `<div class="codein"><input id="codeIn" placeholder="貼上造型代碼或連結" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="造型代碼"><button class="btn dark" data-act="code">套用</button></div>`;
  return h;
}
function hairPanel() {
  const s = sub.hair, h = look.hair;
  let out = `<div class="subs" data-sx="hair">${HAIR_TABS.map(([id, nm]) => chip(nm, id === s, `data-act="sub" data-tab="hair" data-sub="${id}"`)).join('')}</div>`;
  if (s === 'style') out += `<div class="grid">${HAIR_STYLES.map((x) => thumbCard(`h:${x.id}:${h.bangs}`, x.name, h.style === x.id, `data-act="hstyle" data-id="${x.id}"`, fits(x.tags))).join('')}</div>`;
  else if (s === 'bangs') out += `<div class="grid">${BANGS.map((x) => thumbCard(`h:${h.style}:${x.id}`, x.name, h.bangs === x.id, `data-act="hbangs" data-id="${x.id}"`)).join('')}</div>`;
  else if (s === 'color') out += sec('髮色') + swatches(HAIR_COLORS, h.base, 'data-act="hcolor" data-key="base"');
  else {
    out += `<div class="chips">${STREAKS.map((x) => chip(x.name, h.streak === x.id, `data-act="hstreak" data-id="${x.id}"`)).join('')}</div>`;
    if (h.streak !== 'none') out += sec(h.streak === 'ombre' ? '漸層到' : '挑染色') + swatches(HAIR_COLORS, h.tip, 'data-act="hcolor" data-key="tip"');
    else out += `<p class="note">選一種挑染方式，再挑一個顏色。</p>`;
  }
  return out;
}
function makeupPanel() {
  const s = sub.makeup, mk = look.mk;
  let out = `<div class="subs" data-sx="mk">${MK_TABS.map(([id, nm]) => chip(nm, id === s, `data-act="sub" data-tab="makeup" data-sub="${id}"`)).join('')}</div>`;
  if (s === 'skin') return out + sec('膚色') + swatches(PALETTE.skin, look.skin, 'data-act="skin"');
  if (s === 'extras') return out + sec('點綴', `可多選，最多 ${MAX_EXTRAS} 個`) + `<div class="grid mk">${OPT.extras.map(([id, nm]) => mkCard('extras', id, nm, mk.extras.includes(id))).join('')}</div>`;
  out += `<div class="grid mk">${OPT[s].map(([id, nm]) => mkCard(s, id, nm, mk[s] === id)).join('')}</div>`;
  if (s === 'lip') out += sec('質地') + `<div class="chips">${OPT.lipFin.map(([id, nm]) => chip(nm, mk.lipFin === id, `data-act="mk" data-key="lipFin" data-id="${id}"`)).join('')}</div>`;
  for (const [key, nm, pal] of MK_COLORS[s] || []) out += sec(nm) + swatches(pal, mk[key], `data-act="mkc" data-key="${key}"`, 'mkc-' + key);
  if (s === 'blush') out += `<div class="range"><span>淡</span><input type="range" min="15" max="100" value="${Math.round(mk.blushA * 100)}" data-live="blushA" aria-label="腮紅濃淡"><span>濃</span></div>`;
  return out;
}
const mkCard = (key, id, nm, sel) => `<button class="card${sel ? ' sel' : ''}" data-act="mk" data-key="${key}" data-id="${id}" aria-pressed="${sel}"><span class="ph"><canvas width="128" height="128" data-mk="${key}:${id}"></canvas></span><span class="nm">${nm}</span></button>`;
function slotPanel(t) {
  const slots = t.slots, slot = slots.length > 1 ? sub[t.id] : slots[0];
  const spec = look.items[slot], it = spec && ITEM[spec.id];
  const m = (it && slotMode[slot]) || 'style';
  let h = '';
  if (slots.length > 1) h += `<div class="subs" data-sx="s-${t.id}">${slots.map((s) => chip(SLOT_NAME[s], s === slot, `data-act="slot" data-tab="${t.id}" data-slot="${s}"`, look.items[s] ? 'on' : '')).join('')}</div>`;
  const modes = [['style', '款式']];
  if (it) { modes.push(['c1', '主色'], ['c2', it.solid ? '點綴色' : '配色']); if (!it.solid && !it.noPat) modes.push(['pat', '圖案']); if (!it.solid) modes.push(['fin', '材質']); }
  h += `<div class="subs modes" data-sx="m-${slot}">${modes.map(([id, nm]) => chip(nm, id === m, `data-act="mode" data-slot="${slot}" data-mode="${id}"`, 'alt')).join('')}${it ? `<span class="cur">${esc(it.name)}</span>` : ''}</div>`;
  if (m === 'style') {
    if ((slot === 'top' || slot === 'bottom') && look.items.dress) h += `<p class="note">現在穿著洋裝，選一件${SLOT_NAME[slot]}就會換回兩件式搭配。</p>`;
    const optional = slot !== 'top' && slot !== 'bottom';
    const none = optional ? `<button class="card none${spec ? '' : ' sel'}" data-act="none" data-slot="${slot}" aria-pressed="${!spec}"><span class="ph">${ic('none')}</span><span class="nm">不穿</span></button>` : '';
    h += `<div class="grid">${none}${bySlot(slot).map((x) => thumbCard('i:' + x.id, x.name, spec?.id === x.id, `data-act="wear" data-slot="${slot}" data-id="${x.id}"`, fits(x.tags))).join('')}</div>`;
    return h;
  }
  const r = L.resolved(spec);
  if (m === 'c1' || m === 'c2') return h + swatches(L.SWATCHES, r[m], `data-act="icolor" data-slot="${slot}" data-key="${m}"`);
  if (m === 'pat') return h + `<div class="grid pats">${PATTERNS.map((p) => `<button class="card${r.pat === p.id ? ' sel' : ''}" data-act="ipat" data-slot="${slot}" data-pat="${p.id}" aria-pressed="${r.pat === p.id}"><span class="ph"><canvas width="120" height="120" data-pat="${p.id}" data-c1="${r.c1}" data-c2="${r.c2}"></canvas></span><span class="nm">${p.name}</span></button>`).join('')}</div>`;
  return h + `<div class="chips">${FINISHES.map((f) => chip(f.name, r.fin === f.id, `data-act="ifin" data-slot="${slot}" data-fin="${f.id}"`)).join('')}</div><p class="note">材質會改變光澤：緞面會反光、絲絨柔霧、亮片閃爍、薄紗微透。</p>`;
}
function closetPanel() {
  const list = store.get('closet', []) || [];
  let h = `<div class="btns top-gap"><button class="btn pri wide" data-act="save">${ic('heart')}收藏目前造型</button></div>`;
  if (!list.length) return h + `<div class="empty">衣櫥還是空的。<br>搭出喜歡的穿搭，按上面的按鈕收藏起來吧！</div>`;
  h += sec('我的衣櫥', `${list.length} / ${MAX_CLOSET}`) + `<div class="looks">${list.map((x, i) => `<div class="card saved"><button class="hit" data-act="wearsaved" data-i="${i}" aria-label="換上 ${esc(x.name)}"></button><span class="ph">${x.thumb ? `<img alt="" src="${x.thumb}">` : ''}</span><span class="nm">${esc(x.name)}</span><small>${x.score ? x.score + ' 分' : ''}</small><button class="del" data-act="del" data-i="${i}" aria-label="刪除這套造型">${ic('trash')}</button></div>`).join('')}</div>`;
  return h;
}

// Thumbnails come from the idle renderer; makeup and fabric samples are drawn a few per frame.
const io = new IntersectionObserver((ents) => { for (const e of ents) if (e.isIntersecting) { io.unobserve(e.target); loadThumb(e.target); } }, { root: document.getElementById('panel'), rootMargin: '160px' });
function loadThumb(ph) {
  const k = ph.dataset.k, make = maker(k);
  if (!make) return;
  thumb(k, make, (url) => { if (!ph.isConnected) return; ph.classList.remove('load'); ph.innerHTML = url ? `<img alt="" src="${url}">` : ''; });
}
function maker(k) {
  const [t, a, b] = k.split(':');
  if (t === 'i') return itemThumb(a);
  if (t === 'h') return hairThumb(a, b, { base: '#5a3a2a', tip: '#5a3a2a', mode: 'none' }, null, '#f6d7c6');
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
  const s = L.scoreLook(look, theme), prev = bestToday(theme.id), record = s.total > prev;
  if (record) setBest(theme.id, s.total);
  updateThemePill();
  const bars = [['主題契合', s.parts.fit, 35], ['配色和諧', s.parts.color, 25], ['造型完整', s.parts.complete, 15], ['妝容精緻', s.parts.makeup, 15], ['個人創意', s.parts.creative, 10]];
  openModal(`<button class="icon-btn x" data-close aria-label="關閉">${ic('close')}</button>
    <div class="k">今日主題 · ${theme.name}</div><h2>${esc(L.styleName(look))}</h2>
    <div class="score"><b id="scoreNum">${REDUCED.matches ? s.total : 0}</b><span>分 · ${s.title}</span></div>
    <div class="stars" aria-label="${s.stars} 顆星">${[0, 1, 2, 3, 4].map((i) => `<span class="${i < s.stars ? 'on' : ''}">${ic('star')}</span>`).join('')}</div>
    ${record && prev ? '<p class="nb">刷新今日最高分！</p>' : ''}
    <div class="bars">${bars.map(([n, v, w]) => `<div class="bar"><span>${n}</span><span class="t"><i data-w="${Math.round(v * 100)}"></i></span><em>${Math.round(v * w)}/${w}</em></div>`).join('')}</div>
    <ul class="notes">${s.praise.map((t) => `<li>${ic('heart')}<span>${t}</span></li>`).join('')}${s.tips.map((t) => `<li class="tip">${ic('bulb')}<span>${t}</span></li>`).join('')}</ul>
    <div class="btns"><button class="btn pri wide" data-act="share">${ic('share')}做成造型卡</button><button class="btn wide" data-close>繼續搭配</button></div>`, (box) => {
    let alive = true;
    const num = box.querySelector('#scoreNum'), t0 = performance.now();
    const tick = () => { if (!alive) return; const k = Math.min(1, (performance.now() - t0) / 900); num.textContent = Math.round(s.total * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(tick); };
    if (!REDUCED.matches) requestAnimationFrame(tick);
    requestAnimationFrame(() => requestAnimationFrame(() => box.querySelectorAll('.bar i').forEach((i) => { i.style.width = i.dataset.w + '%'; })));
    return () => { alive = false; };
  });
  sfx('score'); sparkle('all');
}

// ---------- share ----------
function lookLink(code) {
  const base = CANON || (inArtifact() ? '' : location.origin + location.pathname);
  return base ? `${base}#look-${code}` : `look-${code}`;
}
async function openShare() {
  sfx('shutter');
  const code = L.encodeLook(look), link = lookLink(code);
  let url = null, gone = false;
  openModal(`<button class="icon-btn x" data-close aria-label="關閉">${ic('close')}</button>
    <h2>分享我的造型</h2><p>存下造型卡發到限動，或把造型代碼傳給朋友，貼上就能換上同一套。</p>
    <div class="cardwrap" id="cardWrap"><div class="ring"></div></div>
    <div class="btns"><button class="btn pri wide" id="saveImg" disabled>${ic('download')}儲存圖片</button>${canRecord(stage.renderer.domElement) ? `<button class="btn wide" data-act="video">${ic('video')}錄 360° 影片</button>` : ''}</div>
    <div class="lab">造型代碼</div>
    <div class="codein"><input class="codebox" id="codeBox" readonly value="${esc(link)}" aria-label="造型代碼"><button class="btn dark" data-act="copy">${ic('copy')}複製</button></div>`,
  () => () => { gone = true; if (url) URL.revokeObjectURL(url); });
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (gone) return;
  let blob;
  try { blob = await toBlob(await storyCard(stage, look, theme, L.scoreLook(look, theme))); } catch (e) { console.warn(e); }
  if (gone) return;
  const wrap = $('#cardWrap');
  if (!blob) { wrap.innerHTML = '<p class="note">這個瀏覽器無法產生圖片。</p>'; return; }
  url = URL.createObjectURL(blob);
  wrap.innerHTML = `<img class="shot" src="${url}" alt="造型卡預覽，可長按儲存">`;
  const b = $('#saveImg'); b.disabled = false;
  b.onclick = async () => {
    const r = await saveBlob(blob, `glam360-${theme.id}-${Date.now().toString(36)}.png`);
    if (r === 'saved') toast('造型卡已儲存'); else if (r === 'fallback') toast('長按或右鍵點圖片就能儲存');
  };
}
async function startVideo() {
  if (recording) return;
  closeModal(); closePop(); recording = true; intro = null;
  document.body.classList.add('rec');
  const bar = $('#recProg'); bar.style.width = '0%';
  try {
    const { blob, ext } = await record360(stage, { seconds: 6, onProgress: (k) => { bar.style.width = (k * 100).toFixed(1) + '%'; } });
    document.body.classList.remove('rec'); recording = false;
    if (!blob.size) throw new Error('empty video');
    showVideo(blob, ext);
  } catch (e) {
    console.warn(e); stage.endRecording(); document.body.classList.remove('rec'); recording = false;
    toast('這個瀏覽器無法錄影，可以改存造型卡');
  }
}
function showVideo(blob, ext) {
  const url = URL.createObjectURL(blob);
  openModal(`<button class="icon-btn x" data-close aria-label="關閉">${ic('close')}</button><h2>360° 造型影片</h2><p>存下來就能發到短影音或限動。</p>
    <video class="shot" id="vid" src="${url}" autoplay loop muted playsinline></video>
    <div class="btns"><button class="btn pri wide" id="saveVid">${ic('download')}儲存影片</button></div>`, () => () => URL.revokeObjectURL(url));
  $('#vid').onerror = () => { const v = $('#vid'); if (v) v.outerHTML = '<p class="note">預覽無法播放，但仍然可以儲存。</p>'; };
  $('#saveVid').onclick = async () => {
    const r = await saveBlob(blob, `glam360-360-${Date.now().toString(36)}.${ext}`);
    if (r === 'saved') toast('影片已儲存'); else if (r === 'fallback') toast('右鍵點影片，選「另存影片」就能儲存');
  };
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
boot((data) => { loadDoll().then(() => { try { start(data || {}); } catch (e) { fail(e); } }, fail); });
