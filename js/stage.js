// Renderer, studio lighting, backdrops, podium, the turntable camera and sparkle effects.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, rng } from './util.js';
import { cnv, starPath, heartPath } from './tex.js';
import { image } from './assets.js';

export const BGS = [
  { id: 'blush', name: '粉霧攝影棚', top: '#fbe8ed', bot: '#efc0cc', glow: '#ffffff', pod: '#fff6f8', ring: '#ff8fb3' },
  { id: 'cream', name: '奶油白', top: '#fffaf3', bot: '#ecd8c6', glow: '#ffffff', pod: '#fffdf9', ring: '#e7b88c' },
  { id: 'sky', name: '晴空', top: '#bfdfff', bot: '#f7fbff', glow: '#ffffff', pod: '#ffffff', ring: '#77b6ff', deco: 'clouds' },
  { id: 'sakura', name: '櫻花季', top: '#ffdce7', bot: '#fff6f9', glow: '#ffffff', pod: '#ffffff', ring: '#ff9fc2', deco: 'petals' },
  { id: 'night', name: '紅毯之夜', top: '#240b15', bot: '#4f1a2e', glow: '#ff7aa2', pod: '#3a1525', ring: '#ffd27a', deco: 'stars' },
  { id: 'xmas', name: '聖誕雪夜', top: '#123229', bot: '#2b5a45', glow: '#ffe6aa', pod: '#f6f1ea', ring: '#ff5d5d', deco: 'snow' },
  { id: 'beach', name: '海島度假', top: '#79d0e6', bot: '#fff0d4', glow: '#ffffff', pod: '#fff7ea', ring: '#ffb56b', deco: 'sea' },
  { id: 'candy', name: '甜點屋', top: '#ffd3e4', bot: '#fff1e6', glow: '#ffffff', pod: '#ffffff', ring: '#ff8fb3' },
];
// Where the floor of each Gemini backdrop (assets/bg) begins, from the bottom of the picture.
const FLOOR = { blush: 0.37, cream: 0.35, sky: 0.4, sakura: 0.42, night: 0.27, xmas: 0.3, beach: 0.36, candy: 0.36 };
const PICTURES = new Map();
function picture(id) {
  if (!PICTURES.has(id)) PICTURES.set(id, image(`bg/${id}.webp`).catch(() => null));
  return PICTURES.get(id);
}
export const BG = Object.fromEntries(BGS.map((b) => [b.id, b]));

export const FOCUS = {
  full: { y: 0.76, h: 1.74, w: 0.9 }, upper: { y: 1.09, h: 1.04, w: 0.82 }, face: { y: 1.07, h: 0.72, w: 0.76 },
  torso: { y: 0.7, h: 0.86, w: 0.74 },
  feet: { y: 0.13, h: 0.46, w: 0.52 }, mid: { y: 0.5, h: 0.96, w: 0.8 },
};

function drawBg(c, b) {
  const ctx = c.getContext('2d'), W = c.width, H = c.height;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, b.top); g.addColorStop(1, b.bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const rg = ctx.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.42, W * 0.75);
  rg.addColorStop(0, b.glow + 'aa'); rg.addColorStop(1, b.glow + '00');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  const R = rng(4);
  if (b.deco === 'clouds') for (let i = 0; i < 7; i++) { const x = R() * W, y = R() * H * 0.5, s = 30 + R() * 50; ctx.fillStyle = 'rgba(255,255,255,0.75)'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(x + k * s * 0.6, y + Math.sin(k) * 8, s * 0.6, s * 0.38, 0, 0, 7); ctx.fill(); } }
  if (b.deco === 'petals') for (let i = 0; i < 40; i++) { const x = R() * W, y = R() * H, s = 5 + R() * 7; ctx.save(); ctx.translate(x, y); ctx.rotate(R() * 6); ctx.fillStyle = `rgba(255,${150 + R() * 50 | 0},${180 + R() * 30 | 0},0.75)`; ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.55, 0, 0, 7); ctx.fill(); ctx.restore(); }
  if (b.deco === 'stars' || b.deco === 'snow') for (let i = 0; i < 90; i++) { const x = R() * W, y = R() * H, s = 0.8 + R() * 2.4; ctx.fillStyle = b.deco === 'snow' ? 'rgba(255,255,255,0.85)' : `rgba(255,${210 + R() * 40 | 0},${170 + R() * 60 | 0},${0.4 + R() * 0.6})`; ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill(); }
  if (b.deco === 'stars') { for (let i = 0; i < 3; i++) { const x = W * (0.2 + i * 0.3); const sg = ctx.createLinearGradient(x, 0, W / 2, H * 0.8); sg.addColorStop(0, 'rgba(255,220,180,0.22)'); sg.addColorStop(1, 'rgba(255,220,180,0)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(x - 20, 0); ctx.lineTo(x + 20, 0); ctx.lineTo(W / 2 + 120, H * 0.85); ctx.lineTo(W / 2 - 120, H * 0.85); ctx.fill(); } }
  if (b.deco === 'snow') { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.ellipse(W / 2, H * 1.02, W * 0.9, H * 0.16, 0, 0, 7); ctx.fill(); for (let i = 0; i < 18; i++) { const x = (i / 17) * W; ctx.fillStyle = ['#ffd27a', '#ff6b6b', '#8fe0a0', '#ffffff'][i % 4]; ctx.beginPath(); ctx.arc(x, H * 0.1 + Math.sin(i * 0.9) * 14, 3.5, 0, 7); ctx.fill(); } }
  if (b.deco === 'sea') { const sg = ctx.createLinearGradient(0, H * 0.55, 0, H * 0.7); sg.addColorStop(0, '#3fb4d6'); sg.addColorStop(1, '#a8e6ef'); ctx.fillStyle = sg; ctx.fillRect(0, H * 0.56, W, H * 0.14); ctx.fillStyle = '#ffe9c4'; ctx.fillRect(0, H * 0.7, W, H * 0.3); ctx.fillStyle = 'rgba(255,255,255,0.6)'; for (let i = 0; i < 6; i++) ctx.fillRect(R() * W, H * (0.58 + R() * 0.1), 30 + R() * 50, 2); }
}

export class Stage {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02;
    r.localClippingEnabled = true;
    const s = (this.scene = new THREE.Scene());
    const pm = new THREE.PMREMGenerator(r);
    this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    s.environment = this.env; s.environmentIntensity = 0.55;
    addLights(s);
    this.bgCanvas = cnv(256, 512);
    this.bgTex = new THREE.Texture(); this.bgAspect = 0.5; this.bgFloor = 0.36;
    this.camera = new THREE.PerspectiveCamera(24, 1, 0.05, 40);
    this.turn = new THREE.Group(); s.add(this.turn);
    this.podium = makePodium(); this.turn.add(this.podium.group);
    this.view = { yaw: 0.35, yawV: 0, pitch: 0.05, dist: 5, ty: 0.72, zoom: 1, lift: 0 };
    this.want = { pitch: 0.05, ty: 0.72, need: FOCUS.full };
    this.focusId = 'full'; this.autoRotate = false; this.idle = 0;
    this.rect = { x: 0, y: 0, w: 1, h: 1 };
    this.fx = new Sparkles(s);
    this.setBg('blush');
    this.bindInput(canvas);
  }
  setBg(id) {
    const b = BG[id] || BGS[0]; this.bgId = b.id;
    drawBg(this.bgCanvas, b); this.useBg(this.bgCanvas, 0.5);   // colours while the picture loads
    this.podium.mat.color.set(b.pod); this.podium.ring.color.set(b.ring);
    picture(b.id).then((im) => { if (im && this.bgId === b.id) this.useBg(im, FLOOR[b.id] ?? 0.36); });
  }
  useBg(source, floor) {
    this.bgTex.dispose();
    this.bgTex = new THREE.Texture(source); this.bgTex.colorSpace = THREE.SRGBColorSpace; this.bgTex.needsUpdate = true;
    this.bgAspect = source.width / source.height; this.bgFloor = floor;
    this.scene.background = this.bgTex;
  }
  // Fill the view with the backdrop without distorting it, its floor close to the doll's feet.
  fitBg(W, H, tan) {
    const R = this.rect, F = FOCUS.full;
    const far = Math.max(F.h / 2 / (tan * (R.h / H)), F.w / 2 / (tan * (W / H) * (R.w / W)));
    const feet = 1 - (R.y + R.h / 2 + (F.y / (2 * far * tan)) * H) / H;      // from the bottom of the view
    const va = W / H, rx = va > this.bgAspect ? 1 : va / this.bgAspect, ry = va > this.bgAspect ? this.bgAspect / va : 1;
    this.bgTex.repeat.set(rx, ry);
    this.bgTex.offset.set((1 - rx) / 2, clamp(this.bgFloor - (feet + 0.01) * ry, -0.09, 1 - ry));
  }
  setFocus(id) { if (!FOCUS[id]) return; this.focusId = id; this.want.need = FOCUS[id]; this.view.zoom = 1; }
  setRect(x, y, w, h) { this.rect = { x, y, w: Math.max(1, w), h: Math.max(1, h) }; }
  resize() {
    if (this.dims) return;
    const c = this.renderer.domElement, W = c.clientWidth, H = c.clientHeight;
    if (!W || !H) return;
    if (c.width !== Math.round(W * this.renderer.getPixelRatio()) || c.height !== Math.round(H * this.renderer.getPixelRatio())) this.renderer.setSize(W, H, false);
    this.camera.aspect = W / H;
  }
  update(dt) {
    const v = this.view, c = this.renderer.domElement, W = this.dims?.W || c.clientWidth || 1, H = this.dims?.H || c.clientHeight || 1, R = this.rect;
    if (!this.drag) {
      v.yaw += v.yawV; v.yawV *= Math.pow(0.04, dt);
      this.idle += dt;
      if (this.autoRotate && this.idle > 0.6) v.yaw += dt * 0.7;
    }
    const need = this.want.need, k = this.snap ? 1 : 1 - Math.exp(-dt * 6);
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.fitBg(W, H, tan);
    const dH = need.h / 2 / (tan * (R.h / H)), dW = need.w / 2 / (tan * (W / H) * (R.w / W));
    const want = Math.max(dH, dW) * v.zoom;
    v.dist += (want - v.dist) * k;
    v.ty += (need.y + v.lift - v.ty) * k;
    v.pitch += (this.want.pitch - v.pitch) * k;
    const cam = this.camera;
    cam.position.set(0, v.ty + Math.sin(v.pitch) * v.dist, Math.cos(v.pitch) * v.dist);
    cam.lookAt(0, v.ty, 0);
    cam.setViewOffset(W, H, W / 2 - (R.x + R.w / 2), H / 2 - (R.y + R.h / 2), W, H);
    cam.updateProjectionMatrix();
    this.turn.rotation.y = v.yaw;
    this.fx.update(dt, this.camera);
  }
  render() { this.renderer.render(this.scene, this.camera); }
  setDPR(x) { this.dpr = x; if (!this.dims) { this.renderer.setPixelRatio(x); this.resize(); } }
  // Render one still at w x h with the figure framed inside rect; the live view is untouched.
  capture(w, h, rect, { focus = 'full', yaw = null, pitch = 0.05, zoom = 1 } = {}) {
    const r = this.renderer, pr = r.getPixelRatio(), sz = r.getSize(new THREE.Vector2());
    const keep = { rect: this.rect, snap: this.snap, view: { ...this.view }, want: { ...this.want } };
    r.setPixelRatio(1); r.setSize(w, h, false);
    this.dims = { W: w, H: h }; this.camera.aspect = w / h;
    this.rect = rect; this.snap = true; this.want.need = FOCUS[focus] || FOCUS.full; this.want.pitch = pitch;
    Object.assign(this.view, { zoom, lift: 0, yawV: 0 }); if (yaw != null) this.view.yaw = yaw;
    this.update(0); this.render();
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    out.getContext('2d').drawImage(r.domElement, 0, 0, w, h);
    this.dims = null; r.setPixelRatio(pr); r.setSize(sz.x, sz.y, false);
    this.rect = keep.rect; this.snap = keep.snap; Object.assign(this.view, keep.view); Object.assign(this.want, keep.want);
    this.resize(); this.update(0);
    return out;
  }
  // Fixed-size frames for the 360 video recorder.
  beginRecording(w, h) {
    this.rec = { pr: this.renderer.getPixelRatio(), rect: this.rect, view: { ...this.view }, want: { ...this.want }, auto: this.autoRotate };
    this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false);
    this.dims = { W: w, H: h }; this.camera.aspect = w / h;
    this.rect = { x: 0, y: h * 0.04, w, h: h * 0.92 }; this.want.need = FOCUS.full; this.want.pitch = 0.05; this.autoRotate = false;
    Object.assign(this.view, { zoom: 1, lift: 0, yawV: 0 });
  }
  endRecording() {
    const k = this.rec; if (!k) return;
    this.dims = null; this.renderer.setPixelRatio(k.pr);
    this.rect = k.rect; Object.assign(this.view, k.view); Object.assign(this.want, k.want); this.autoRotate = k.auto;
    this.rec = null; this.resize();
  }
  bindInput(el) {
    const pts = new Map();
    let last = null, pinch = 0, tapT = 0;
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      this.drag = true; this.idle = 0; this.view.yawV = 0; last = [e.clientX, e.clientY];
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
      const now = performance.now();
      if (now - tapT < 300 && pts.size === 1) this.onDoubleTap?.();
      tapT = now;
    });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch > 0) this.view.zoom = clamp(this.view.zoom * (pinch / d), 0.3, 1.5);
        pinch = d; return;
      }
      const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY];
      const rot = dx * 0.011;
      this.view.yaw += rot; this.view.yawV = lerp(this.view.yawV, rot, 0.5);
      this.want.pitch = clamp(this.want.pitch + dy * 0.004, -0.2, 0.5);
      if (this.view.zoom < 0.95) this.view.lift = clamp(this.view.lift + dy * 0.0012 * this.view.zoom, -0.9, 0.9);
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size === 0) { this.drag = false; this.idle = 0; } pinch = 0; if (pts.size === 1) last = [...pts.values()][0]; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.view.zoom = clamp(this.view.zoom * Math.exp(e.deltaY * 0.0012), 0.3, 1.5); }, { passive: false });
  }
}

function addLights(s) {
  s.add(new THREE.HemisphereLight('#fff3f6', '#d9c6cf', 0.55));
  const key = new THREE.DirectionalLight('#fff2ea', 2.1); key.position.set(1.3, 2.6, 2.4); s.add(key);
  const fill = new THREE.DirectionalLight('#eef2ff', 0.75); fill.position.set(-2.2, 1.4, 1.6); s.add(fill);
  const rimA = new THREE.DirectionalLight('#ffd1e3', 1.5); rimA.position.set(-1.6, 2.2, -2.6); s.add(rimA);
  const rimB = new THREE.DirectionalLight('#d8e6ff', 1.1); rimB.position.set(1.9, 1.5, -2.3); s.add(rimB);
  const low = new THREE.DirectionalLight('#ffffff', 0.35); low.position.set(0, -0.6, 2.5); s.add(low);
}
export { addLights };

function makePodium() {
  const group = new THREE.Group();
  const prof = [[0, -0.075], [0.4, -0.075], [0.425, -0.066], [0.432, -0.04], [0.427, -0.014], [0.41, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const mat = new THREE.MeshPhysicalMaterial({ color: '#fff6f8', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 });
  group.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 72), mat));
  const ring = new THREE.MeshBasicMaterial({ color: '#ff8fb3', toneMapped: false });
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.0045, 8, 96), ring); t.rotation.x = Math.PI / 2; t.position.y = -0.04; group.add(t);
  const sc = cnv(128), sx = sc.getContext('2d'), g = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(60,20,40,0.42)'); g.addColorStop(0.5, 'rgba(60,20,40,0.16)'); g.addColorStop(1, 'rgba(60,20,40,0)');
  sx.fillStyle = g; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.0015; group.add(shadow);
  return { group, mat, ring };
}

// Twinkling ambient sparkles plus short bursts when something is put on.
class Sparkles {
  constructor(scene) {
    const c = cnv(64), x = c.getContext('2d');
    x.translate(32, 32); x.fillStyle = '#fff';
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(-32, -32, 64, 64);
    x.fillStyle = '#fff'; starPath(x, 0, 0, 30, 4, 0.12); x.fill();
    const tex = new THREE.CanvasTexture(c);
    const mk = (n, size) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const m = new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
      const p = new THREE.Points(geo, m); p.frustumCulled = false; scene.add(p); return p;
    };
    this.amb = mk(36, 0.05); this.burst = mk(70, 0.07);
    const R = rng(2);
    this.a = Array.from({ length: 36 }, () => ({ x: (R() - 0.5) * 1.6, y: R() * 1.9, z: (R() - 0.5) * 1.0 - 0.2, s: R() * 6, v: 0.03 + R() * 0.05 }));
    this.b = Array.from({ length: 70 }, () => ({ life: 0 }));
    this.t = 0; this.tint = [1, 0.85, 0.92];
  }
  pop(center, color = [1, 0.8, 0.9], spread = 0.25) {
    let n = 0;
    for (const p of this.b) {
      if (p.life > 0 || n > 26) continue;
      n++; const a = Math.random() * Math.PI * 2, e = Math.random() * 0.6 + 0.2;
      p.life = 0.9 + Math.random() * 0.4; p.max = p.life;
      p.x = center.x + Math.cos(a) * spread * 0.4; p.y = center.y + (Math.random() - 0.5) * spread; p.z = center.z + Math.sin(a) * spread * 0.4 + 0.05;
      p.vx = Math.cos(a) * e * 0.6; p.vy = 0.25 + Math.random() * 0.5; p.vz = Math.sin(a) * e * 0.6; p.c = color;
    }
  }
  update(dt) {
    this.t += dt;
    const P = this.amb.geometry.attributes.position.array, C = this.amb.geometry.attributes.color.array;
    this.a.forEach((p, i) => {
      p.y += p.v * dt; if (p.y > 2) p.y = 0;
      P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z;
      const tw = Math.max(0, Math.sin(this.t * 2.2 + p.s)) ** 3 * 0.8;
      C[i * 3] = tw * this.tint[0]; C[i * 3 + 1] = tw * this.tint[1]; C[i * 3 + 2] = tw * this.tint[2];
    });
    this.amb.geometry.attributes.position.needsUpdate = true; this.amb.geometry.attributes.color.needsUpdate = true;
    const Q = this.burst.geometry.attributes.position.array, D = this.burst.geometry.attributes.color.array;
    this.b.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= dt * 0.4; p.vx *= 0.97; p.vz *= 0.97;
        const k = Math.max(0, p.life / p.max), f = Math.sin(k * Math.PI) * (0.6 + 0.4 * Math.sin(this.t * 30 + i));
        Q[i * 3] = p.x; Q[i * 3 + 1] = p.y; Q[i * 3 + 2] = p.z; D[i * 3] = p.c[0] * f; D[i * 3 + 1] = p.c[1] * f; D[i * 3 + 2] = p.c[2] * f;
      } else { D[i * 3] = D[i * 3 + 1] = D[i * 3 + 2] = 0; }
    });
    this.burst.geometry.attributes.position.needsUpdate = true; this.burst.geometry.attributes.color.needsUpdate = true;
  }
}

// Offscreen renderer for item thumbnails.
export class Thumbs {
  constructor(size = 144) {
    this.size = size;
    this.canvas = cnv(size * 2);
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(1); r.setSize(size * 2, size * 2, false);
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.6;
    addLights(this.scene);
    this.camera = new THREE.PerspectiveCamera(22, 1, 0.01, 20);
    this.holder = new THREE.Group(); this.scene.add(this.holder);
  }
  // Render obj (already posed) fitted to box, from yaw angle; copy into out canvas.
  shot(obj, out, { yaw = 0.35, pitch = 0.08, box = null, pad = 1.12 } = {}) {
    this.holder.add(obj); obj.updateMatrixWorld(true);
    const b = box || new THREE.Box3().setFromObject(obj);
    const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
    const rad = Math.max(sz.x, sz.y, sz.z) * 0.5 * pad;
    const d = rad / Math.tan(THREE.MathUtils.degToRad(11));
    this.camera.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(yaw) * Math.cos(pitch) * d);
    this.camera.lookAt(c);
    this.renderer.render(this.scene, this.camera);
    const o = out.getContext('2d'); o.clearRect(0, 0, out.width, out.height); o.drawImage(this.canvas, 0, 0, out.width, out.height);
    this.holder.remove(obj);
  }
}
void heartPath;
