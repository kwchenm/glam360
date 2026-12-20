// Picture cards for items, hairstyles and preset looks, rendered one at a time in
// idle moments on a second small renderer and kept as data URLs.
import * as THREE from 'three';
import { Thumbs } from './stage.js';
import { itemPreview, Dresser } from './outfit.js';
import { createRig, snapPose, skinMaterial } from './body.js';
import { buildHair } from './hair.js';
import { FacePainter } from './face.js';
import { normalize } from './looks.js';

let T = null, face = null, faceMat = null;
const cache = new Map(), waiting = new Map(), queue = [];
let busy = false, isBusy = () => false;
// The game tells us when the player is touching the stage, so heavy renders wait.
export function setBusyCheck(f) { isBusy = f; }
function thumbs() { if (!T) T = new Thumbs(132); return T; }
function faceKit(mk) {
  if (!face) {
    face = new FacePainter(0.3);
    faceMat = new THREE.MeshStandardMaterial({ map: face.texOpen, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, depthWrite: false });
  }
  face.draw(mk);
  return faceMat;
}
// Free what this thumbnail made; skin geometry is shared with the main figure, so it stays.
function dispose(rig, hair) {
  hair.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose?.(); } });
  rig.face?.geometry.dispose();
}
// Ask for a picture; cb(url) runs now if cached or later when rendered. Front of the queue wins.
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
  const go = () => {
    if (isBusy()) { busy = false; setTimeout(pump, 160); return; }
    const job = queue.shift();
    let url = '';
    try { url = job.make(thumbs()); } catch (e) { console.warn('thumb', job.key, e); }
    cache.set(job.key, url);
    (waiting.get(job.key) || []).forEach((f) => f(url)); waiting.delete(job.key);
    busy = false;
    setTimeout(pump, 16);
  };
  (window.requestIdleCallback || ((f) => setTimeout(f, 30)))(go, { timeout: 300 });
}
const out = (n = 176) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };

export function itemThumb(id) {
  return (t) => {
    const p = itemPreview(id); if (!p) return '';
    const c = out(176);
    t.shot(p.group, c, { yaw: 0.45, pitch: 0.12, pad: 1.18 });
    p.dispose();
    return c.toDataURL('image/png');
  };
}
export function hairThumb(style, bangs, colors, mk, skin) {
  return (t) => {
    const fm = faceKit(mk);
    const rig = createRig({ body: false, head: true, faceMat: fm });
    rig.mat.color.set(skin);
    const hair = buildHair(style, bangs, colors);
    rig.skull.add(hair);
    rig.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.skull);
    const c = out(176);
    t.shot(rig.root, c, { yaw: 0.55, pitch: 0.08, box, pad: 1.08 });
    dispose(rig, hair); rig.mat.dispose();
    return c.toDataURL('image/png');
  };
}
export function lookThumb(lookIn, w = 150, h = 240) {
  return (t) => {
    const look = normalize(lookIn);
    const fm = faceKit(look.mk);
    const rig = createRig({ faceMat: fm, skin: skinMaterial() });
    rig.mat.color.set(look.skin);
    const hair = buildHair(look.hair.style, look.hair.bangs, { base: look.hair.base, tip: look.hair.tip, streak: look.hair.tip, mode: look.hair.streak });
    rig.skull.add(hair);
    const d = new Dresser(rig);
    d.build(look.items, hair);
    snapPose(rig, look.pose);
    rig.root.updateMatrixWorld(true); d.update();
    const box = new THREE.Box3(new THREE.Vector3(-0.42, -0.02, -0.3), new THREE.Vector3(0.42, 1.78, 0.3));
    const sq = out(240);
    t.shot(rig.root, sq, { yaw: 0.35, pitch: 0.06, box, pad: 1.0 });
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(sq, (sq.width - sq.width * (w / h)) / 2, 0, sq.width * (w / h), sq.height, 0, 0, w, h);
    d.clear(); dispose(rig, hair); rig.mat.dispose();
    return c.toDataURL('image/png');
  };
}
