// Núcleo compartido de las páginas de animales en realidad aumentada (libro de animales).
// Android: WebXR. iPhone: motor 8th Wall (ra-comun/xr). Si falla en iPhone: visor de Apple (USDZ).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import * as SkelUtils from 'three/addons/utils/SkeletonUtils.js';
export {THREE, SkelUtils};
import {liveLang} from './idioma.js';
const PAGE_LANG = 'en';   // idioma del texto de esta página (la copia en inglés usa 'en')

const $ = id => document.getElementById(id);
export const angTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
export const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a };
export const rnd = (a, b) => a + Math.random() * (b - a);
const inApp = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Line\/|Claude/.test(navigator.userAgent);
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// órdenes comunes (español + inglés); cada animal agrega las suyas
const COMMON = [
  ['come', ['ven', 'vente', 'aqui', 'aquí', 'oye', 'hey', 'ey', 'venga', 'ven aca', 'ven acá', 'come', 'here', 'come here']],
  ['stay', ['quieto', 'quieta', 'quedate', 'quédate', 'alto', 'espera', 'para', 'stay', 'stop', 'wait', 'freeze']],
  ['sit', ['sientate', 'siéntate', 'sentado', 'sentada', 'sienta', 'sit', 'sit down']],
  ['lie', ['echate', 'échate', 'acuestate', 'acuéstate', 'descansa', 'duerme', 'down', 'lie down', 'lay down', 'rest', 'sleep']],
  ['jump', ['salta', 'brinca', 'salto', 'jump', 'hop']],
  ['run', ['corre', 'correr', 'rapido', 'rápido', 'run', 'go fast', 'fast']],
  ['speak', ['habla', 'canta', 'saluda', 'grita', 'speak', 'talk', 'say hi', 'hello', 'hola', 'sing']],
  ['eat', ['come', 'comete', 'a comer', 'comida', 'eat', 'food', 'hungry']],
  ['free', ['libre', 'juega', 'vete', 'anda', 'pasea', 'free', 'play', 'go', 'walk']],
];
// ---------- floor geometry helpers (2D, x/z) ----------
function segDist(px, pz, w) { const dx = w.bx - w.ax, dz = w.bz - w.az, L = dx * dx + dz * dz || 1e-6; let t = ((px - w.ax) * dx + (pz - w.az) * dz) / L; t = Math.max(0, Math.min(1, t));
  const qx = w.ax + t * dx, qz = w.az + t * dz; return [Math.hypot(px - qx, pz - qz), px - qx, pz - qz] }
function segCross(a, b, w) { const d1 = (b.x - a.x) * (w.az - a.z) - (b.z - a.z) * (w.ax - a.x), d2 = (b.x - a.x) * (w.bz - a.z) - (b.z - a.z) * (w.bx - a.x),
  d3 = (w.bx - w.ax) * (a.z - w.az) - (w.bz - w.az) * (a.x - w.ax), d4 = (w.bx - w.ax) * (b.z - w.az) - (w.bz - w.az) * (b.x - w.ax); return d1 * d2 < 0 && d3 * d4 < 0 }
// ---------- occlusion by real furniture (Android depth sensing, CPU depth -> texture) ----------
const OCC = {uDepth: {value: null}, uUvT: {value: new THREE.Matrix4()}, uRes: {value: new THREE.Vector2(1, 1)}, uOcc: {value: 0}};
export function occlude(root) { root.traverse(o => { if (!o.isMesh) return; const mats = Array.isArray(o.material) ? o.material : [o.material];
  for (const m of mats) { if (!m || m.userData.occ || m.isShadowMaterial || !('onBeforeCompile' in m)) continue; m.userData.occ = true; const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { prev && prev.call(m, sh, r); if (!sh.fragmentShader.includes('vViewPosition')) return; Object.assign(sh.uniforms, OCC);
      sh.fragmentShader = 'uniform sampler2D uDepth;uniform mat4 uUvT;uniform vec2 uRes;uniform float uOcc;\n' + sh.fragmentShader.replace('void main() {', `void main() {
  if(uOcc>0.5){vec2 sc=gl_FragCoord.xy/uRes;sc.y=1.0-sc.y;vec2 dc=(uUvT*vec4(sc,0.0,1.0)).xy;
    float real=texture2D(uDepth,dc).r;float mine=vViewPosition.z;
    if(real>0.1&&real<mine*0.82-0.12)discard;}`) };
    const k0 = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => k0() + 'occ'; m.needsUpdate = true } }) }

const norm = t => ' ' + t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zñ ]/g, ' ').replace(/\s+/g, ' ') + ' ';

export class RA {
  constructor(cfg) {
    this.cfg = cfg; this.k = 1; this.placed = false; this.creatures = []; this.pending = null; this.tickers = []; this.walls = new Map(); this.zone = []; this.zseg = []; this.zoneTmp = null; this.occT = 0;
    this.buildDOM(); this.buildScene();
    this.loader = new GLTFLoader();
    this.SND = {};
    for (const [k, u] of Object.entries(cfg.sounds || {})) { const a = new Audio(u); a.preload = 'auto'; this.SND[k] = a }
    this.cmds = [...(cfg.commands || []), ...COMMON];
    this.lang = PAGE_LANG === 'en' ? 'en-US' : 'es-US';
    this.wireButtons();
    window.__ra = this;
  }
  // ---------- DOM ----------
  buildDOM() {
    const c = this.cfg;
    document.body.insertAdjacentHTML('beforeend', `
<div id="start"><a id="pageLang" class="b hide" href="./" style="position:absolute;top:12px;right:12px;text-decoration:none">🇪🇸 Español</a><h1>${c.emoji} ${c.title}</h1><p>${c.intro}</p>
  <button class="b big" id="bMic">🎤 1. Allow microphone</button>
  <button class="b big green" id="bAR">📷 2. Open the camera</button>
  <button class="b" id="b3D">👀 View without camera</button>
  <div id="ql" class="hide"><a rel="ar" href="${c.usdz || '#'}" id="qlA"><img src="${c.qlimg || ''}" alt="View with the Apple viewer"></a>
    <div id="qlT">🍎 Tap the photo to see it with the Apple viewer<br><small>(you see it in your room, but without commands)</small></div></div>
  <p id="sNote" style="font-size:14px"></p>
  <p style="font-size:11px;opacity:.7;margin-top:6px">On iPhone it uses the XR Engine by Niantic Spatial, Inc. (<a href="../ra-comun/xr/LICENSE">license</a>).</p>
</div>
<div id="ui" class="hide">
  <div id="msg">Loading…</div><div id="mic">🎤</div>
  <button class="b hide" id="exit">✖ Exit</button>
  <button class="b hide" id="bSize">📏 Size</button>
  <button class="b hide" id="bZone">📐 Play area</button>
  <div id="guide" class="hide"><div id="gIcon">📱</div><div id="gText"></div></div>
  <div id="help" class="hide"></div>
  <button class="b" id="bLang">🇪🇸</button><button class="b" id="bHelp">🗣️ Commands</button>
  <div id="bar">${(c.buttons || []).map(b => `<button class="b" id="btn_${b.id}">${b.label}</button>`).join('')}</div>
</div>`);
    { const a = document.getElementById('pageLang'); fetch(a.getAttribute('href') + 'index.html', {method: 'HEAD'}).then(r => { if (r.ok) a.classList.remove('hide') }).catch(() => {}) }   // other-language page, only if it exists
    $('help').innerHTML = c.help;
  }
  msg(t) { $('msg').textContent = t || '' }
  guide(icon, text, tap) { if (!icon) { $('guide').classList.add('hide'); return } $('guide').classList.remove('hide'); $('gIcon').textContent = icon; $('gIcon').classList.toggle('tap', !!tap); $('gText').textContent = text }
  btn(id) { return $('btn_' + id) }
  // ---------- scene ----------
  buildScene() {
    const r = this.renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(innerWidth, innerHeight);
    r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.xr.enabled = true; document.body.appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.02, 300);
    this.scene.add(new THREE.HemisphereLight(0xfff6e8, 0x8a7a60, 1.6));
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 6, 2); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04; Object.assign(sun.shadow.camera, {left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 30});
    this.scene.add(sun, sun.target);
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.shadowGround = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({opacity: .35}));
    this.shadowGround.rotation.x = -Math.PI / 2; this.shadowGround.receiveShadow = true; this.world.add(this.shadowGround);
    addEventListener('resize', () => { if (this.eight) return; this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); r.setSize(innerWidth, innerHeight) });
    this.reticle = new THREE.Mesh(new THREE.RingGeometry(.12, .16, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .9}));
    this.reticle.matrixAutoUpdate = false; this.reticle.visible = false; this.scene.add(this.reticle);
    this.clock = new THREE.Clock();
    r.setAnimationLoop((t, frame) => this.loop(frame));
  }
  // ---------- sounds ----------
  unlockAudio() { for (const a of Object.values(this.SND)) { a.muted = true; a.play().then(() => { a.pause(); a.muted = false; a.currentTime = 0 }).catch(() => { a.muted = false }) } }
  // footsteps: cfg.steps = [{snd, who: () => creature, vol, run: {snd, vol}}]; loops while the creature moves on the ground
  stepSounds() {
    for (const st of this.cfg.steps || []) {
      const c = st.who ? st.who() : this.creatures[0]; const a = this.SND[st.snd], ar = st.run && this.SND[st.run.snd];
      if (!a) continue; a.loop = true; if (ar) ar.loop = true;
      const ws = st.ws ?? (c ? c.o.walkSpeed : 1), sp = !c || !c.obj.visible ? 0 : st.spd ? st.spd() : (st.air || !(c.yOff > .05 * (c.ds || 1))) ? Math.abs(c.speed) : 0;   // spd(): own speed (flyer/swimmer); air: count it off the floor too
      const running = ar && sp > ws * 1.8, on = sp > ws * .25;
      for (const [el, want, v] of [[a, on && !running, st.vol ?? .5], [ar, on && running, (st.run || {}).vol ?? .6]]) { if (!el) continue;
        if (want) { el.volume = Math.min(1, v); el.playbackRate = Math.min(1.6, Math.max(.75, sp / (running ? ws * 2.5 : ws))); if (el.paused) el.play().catch(() => {}) }
        else if (!el.paused) el.pause() }
    }
  }
  play(k, v = 1, rate = 1) { const a = this.SND[k]; if (!a) return; a.volume = Math.min(1, v); a.playbackRate = rate; a.currentTime = 0; a.play().catch(() => {}) }
  stop(k) { const a = this.SND[k]; if (a) a.pause() }
  playLoop(k, v = 1, rate = 1) { const a = this.SND[k]; if (!a) return; a.loop = true; a.volume = Math.min(1, v); a.playbackRate = rate; if (a.paused) { a.currentTime = 0; a.play().catch(() => {}) } }
  // ---------- models ----------
  async load(url) { return this.loader.loadAsync(url) }
  creature(gltf, opts = {}) { const c = new Creature(this, gltf, opts); this.creatures.push(c); return c }
  clone(gltf) { return {scene: SkelUtils.clone(gltf.scene), animations: gltf.animations} }
  prop(gltf, shadow = true) { const o = gltf.scene.clone(true); o.traverse(c => { if (c.isMesh) { c.castShadow = shadow; c.receiveShadow = true } }); return o }
  // ---------- helpers in world (floor) coordinates ----------
  camFloorPos() { const p = new THREE.Vector3(); this.camera.getWorldPosition(p); this.world.worldToLocal(p); p.y = 0; return p }
  camPos() { const p = new THREE.Vector3(); this.camera.getWorldPosition(p); return this.world.worldToLocal(p) }
  toWorld(v) { return this.world.worldToLocal(v.clone()) }
  boneWorld(c, name, out = new THREE.Vector3()) { const b = c.bone(name); b.getWorldPosition(out); return this.world.worldToLocal(out) }
  // ---------- tap to choose a spot ----------
  ask(id, text) {
    this.pending = id; for (const b of this.cfg.buttons || []) this.btn(b.id)?.classList.toggle('wait', b.id === id);
    this.guide('👆', text, true)
  }
  cancelAsk() { this.pending = null; this.guide(null); for (const b of this.cfg.buttons || []) this.btn(b.id)?.classList.remove('wait') }
  onFloorTap(p) {   // p: point in WORLD-LOCAL coordinates (y=0 floor) or null
    if (this.zoneTmp) { if (p) { this.zoneTmp.push(p.clone().setY(0)); this.drawZone(this.zoneTmp, false);
      if (this.zoneTmp.length >= 3) this.guide('👆', "Tap another corner, or \"✓ Done\" to finish", true); if (this.zoneTmp.length >= 6) this.zoneButton() } return }
    if (!this.placed) { if (p) this.placeAll(p); else this.guide('📱', "I couldn't find the floor there. Move the phone slowly and tap the floor again."); return }
    if (!this.pending) { if (p && this.cfg.onFreeTap) this.cfg.onFreeTap(p); return }
    if (!p) return;
    const k = this.pending; this.cancelAsk(); this.cfg.onTap && this.cfg.onTap(k, p)
  }
  placeAll(p) {
    this.home = p.clone(); this.placed = true; this.reticle.visible = false; this.guide(null);
    const yaw = angTo(p, this.camFloorPos());
    this.circleZone(p, this.cfg.zoneR || 2.5);
    this.cfg.onPlace(p, yaw);
    if (this.creatures[0]) this.creatures[0].roam = true;   // the main animal roams inside the play zone
    $('bSize').classList.toggle('hide', !this.cfg.sizes); $('bZone').classList.remove('hide');
    this.startVoice();
  }
  // ---------- play zone (polygon on the floor where the animal roams freely; default circle) and real walls ----------
  setZone(pts) { this.zone = pts.map(p => p.clone().setY(0)); this.zseg = this.zone.map((a, i) => { const b = this.zone[(i + 1) % this.zone.length]; return {ax: a.x, az: a.z, bx: b.x, bz: b.z} }) }
  circleZone(c, r) { const pts = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; pts.push(new THREE.Vector3(c.x + Math.sin(a) * r, 0, c.z + Math.cos(a) * r)) } this.setZone(pts) }
  inZone(p) { const Z = this.zone; if (Z.length < 3) return true; let c = false; for (let i = 0, j = Z.length - 1; i < Z.length; j = i++) { const a = Z[i], b = Z[j];
    if (((a.z > p.z) !== (b.z > p.z)) && (p.x < (b.x - a.x) * (p.z - a.z) / (b.z - a.z) + a.x)) c = !c } return c }
  zoneCenter() { const c = new THREE.Vector3(); for (const p of this.zone) c.add(p); return this.zone.length ? c.multiplyScalar(1 / this.zone.length) : (this.home || c) }
  zoneInR(c) { let m = 1e9; for (const w of this.zseg) m = Math.min(m, segDist(c.x, c.z, w)[0]); return this.zone.length ? m : 3 }
  crossesWall(a, b) { for (const w of this.walls.values()) if (segCross(a, b, w)) return true; return false }
  randomInZone(from, margin = .5) { const c = this.zoneCenter(); let r = 0; for (const p of this.zone) r = Math.max(r, p.distanceTo(c));
    for (let i = 0; i < 30; i++) { const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r; const t = c.clone().add(new THREE.Vector3(Math.sin(a) * d, 0, Math.cos(a) * d));
      if (this.inZone(t) && this.zoneInR(t) > margin && !(from && this.crossesWall(from, t))) return t } return c }
  drawZone(pts, closed) { const g = this.zoneMarks || (this.zoneMarks = new THREE.Group()); if (!g.parent) this.world.add(g); while (g.children.length) g.remove(g.children[0]);
    const mat = this.markMat || (this.markMat = new THREE.MeshBasicMaterial({color: 0xffd36b}));
    for (const q of pts) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .35, 10), mat); m.position.set(q.x, .175, q.z); g.add(m) }
    if (pts.length > 1) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints((closed ? [...pts, pts[0]] : pts).map(q => new THREE.Vector3(q.x, .02, q.z))), new THREE.LineBasicMaterial({color: 0xffd36b}))) }
  zoneButton() {
    if (!this.placed) return;
    if (!this.zoneTmp) { this.cancelAsk(); this.zoneTmp = []; $('bZone').textContent = "✓ Done"; $('bZone').classList.add('wait');
      this.guide('👆', "Tap 3 or 4 corners of the free space where it can walk", true); return }
    if (this.zoneTmp.length >= 3) { this.setZone(this.zoneTmp); this.drawZone(this.zoneTmp, true); this.msg("📐 Play area ready! It will walk around in here on its own."); setTimeout(() => this.drawZone([], false), 3500) }
    else { this.drawZone([], false); this.msg("📐 Play area cancelled (it needs 3 corners).") }
    this.zoneTmp = null; this.guide(null); $('bZone').textContent = "📐 Play area"; $('bZone').classList.remove('wait') }
  updatePlanes(frame) {   // vertical planes (Android) -> wall segments in world-local floor coords
    const ref = this.renderer.xr.getReferenceSpace(); const seen = new Set(); const m = new THREE.Matrix4(), v = new THREE.Vector3(), n = new THREE.Vector3();
    for (const pl of frame.detectedPlanes) { if (pl.orientation !== 'vertical') continue; seen.add(pl);
      const pose = frame.getPose(pl.planeSpace, ref); if (!pose) continue; m.fromArray(pose.transform.matrix);
      n.set(0, 1, 0).transformDirection(m); const hx = -n.z, hz = n.x; const hl = Math.hypot(hx, hz) || 1;
      let mn = 1e9, mx = -1e9, cx = 0, cz = 0; const pts = pl.polygon;
      for (const q of pts) { v.set(q.x, q.y, q.z).applyMatrix4(m); const t = (v.x * hx + v.z * hz) / hl; if (t < mn) mn = t; if (t > mx) mx = t; cx += v.x; cz += v.z }
      cx /= pts.length; cz /= pts.length; const t0 = (cx * hx + cz * hz) / hl; const ux = hx / hl, uz = hz / hl, ext = .25;
      const a = this.toWorld(new THREE.Vector3(cx + ux * (mn - t0 - ext), 0, cz + uz * (mn - t0 - ext))), b = this.toWorld(new THREE.Vector3(cx + ux * (mx - t0 + ext), 0, cz + uz * (mx - t0 + ext)));
      this.walls.set(pl, {ax: a.x, az: a.z, bx: b.x, bz: b.z}) }
    for (const k of [...this.walls.keys()]) if (!seen.has(k)) this.walls.delete(k);
    if (this.walls.size && !this.wallsSaid && this.placed) { this.wallsSaid = true; this.msg("🧱 It saw the wall! It won't walk through it.") } }
  updateDepth(frame) {
    const r = this.renderer, ref = r.xr.getReferenceSpace(); const vp = frame.getViewerPose(ref); if (!vp) return;
    let d = null; try { d = frame.getDepthInformation(vp.views[0]) } catch (e) { return }
    if (!d || !d.data) { OCC.uOcc.value = 0; return }
    const n = d.width * d.height, src = d.data instanceof ArrayBuffer ? d.data : d.data.buffer;
    const raw = (r.xr.getSession().depthDataFormat === 'float32') ? new Float32Array(src) : new Uint16Array(src);
    let tx = this.depthTex; if (!tx || tx.image.width !== d.width || tx.image.height !== d.height) {
      tx = this.depthTex = new THREE.DataTexture(new Float32Array(n), d.width, d.height, THREE.RedFormat, THREE.FloatType); tx.magFilter = tx.minFilter = THREE.NearestFilter; OCC.uDepth.value = tx }
    const out = tx.image.data, k = d.rawValueToMeters; for (let i = 0; i < n; i++) out[i] = raw[i] * k; tx.needsUpdate = true;
    OCC.uUvT.value.fromArray(d.normDepthBufferFromNormView.matrix);
    const gl = r.getContext(); OCC.uRes.value.set(gl.drawingBufferWidth, gl.drawingBufferHeight);
    const bl = r.xr.getSession().renderState.baseLayer; if (bl) OCC.uRes.value.set(bl.framebufferWidth, bl.framebufferHeight);
    OCC.uOcc.value = 1 }
  // move creature A by (dx,dz); slide along real walls (and the zone edge while it roams)
  stepMove(A, dx, dz) {
    const segs = [...this.walls.values()]; if (A.roam && A.st.wander && this.inZone(A.pos)) segs.push(...this.zseg);
    if (!segs.length) { A.pos.x += dx; A.pos.z += dz; return false }
    const nose = A.o.nose ?? .6, rad = A.o.rad ?? .3; let hit = false;
    for (const w of segs) for (const off of [0, nose * .5, nose]) {
      const px = A.pos.x + Math.sin(A.yaw) * off + dx, pz = A.pos.z + Math.cos(A.yaw) * off + dz; const [d, ox, oz] = segDist(px, pz, w);
      if (d < rad) { const nn = Math.hypot(ox, oz) || 1; const nx = ox / nn, nz = oz / nn; const into = dx * nx + dz * nz;
        if (into < 0) { dx -= into * nx; dz -= into * nz } dx += nx * (rad - d) * .5; dz += nz * (rad - d) * .5; hit = true } }
    A.pos.x += dx; A.pos.z += dz;
    if (hit && Math.hypot(dx, dz) > 1e-4) A.yaw += wrap(Math.atan2(dx, dz) - A.yaw) * .15;
    return hit }
  // ---------- size ----------
  setScale(k) {
    const anchor = this.creatures[0]; const before = new THREE.Vector3();
    if (anchor) anchor.obj.getWorldPosition(before);
    this.k = k; this.world.scale.setScalar(k); this.world.updateMatrixWorld(true);
    if (anchor) { const after = new THREE.Vector3(); anchor.obj.getWorldPosition(after); this.world.position.add(before.sub(after)) }
  }
  // ---------- voice ----------
  findCmd(text) {
    const t = norm(text); let best = null, bi = 1e9, bl = 0;
    for (const [c, ws] of this.cmds) for (const w of ws) { const ww = norm(w).trim(); const i = t.indexOf(' ' + ww + ' '); if (i >= 0 && (i < bi || (i === bi && ww.length > bl))) { bi = i; bl = ww.length; best = c } }
    return best
  }
  setLang(l) { this.lang = l; $('bLang').textContent = l.startsWith('en') ? '🇪🇸 Español' : '🇺🇸 English'; if (this.rec) { try { this.rec.stop() } catch (e) {} }
    if (!this.L) this.L = liveLang(PAGE_LANG); this.L.set(l.slice(0, 2)) }   // el botón cambia TODO: botones, mensajes y el idioma que escucha
  startVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR || this.recOn) { if (!SR) this.voiceFallback = true; return }
    this.recOn = true; let lastFire = 0;
    const mk = () => {
      const rec = this.rec = new SR(); rec.lang = this.lang; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 3;
      rec.onresult = e => {
        for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i];
          for (let j = 0; j < r.length; j++) { const c = this.findCmd(r[j].transcript); if (c) { const now = performance.now(); if (now - lastFire > 1500) { lastFire = now;
            $('mic').classList.add('hot'); setTimeout(() => $('mic').classList.remove('hot'), 500); this.command(c) } return } } }
      };
      rec.onerror = e => { if (!['no-speech', 'aborted'].includes(e.error)) { this.recOn = false; this.voiceFallback = true; if (!this.analyser) this.startMic() } };
      rec.onend = () => { if (this.recOn) setTimeout(() => { try { mk() } catch (e) {} }, 250) };
      try { rec.start() } catch (e) {}
    };
    mk();
  }
  command(c) { if (!this.placed) return; this.cfg.command(c) }
  async startMic() {
    try {
      const st = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: false, autoGainControl: false}});
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR && !this.voiceFallback && !isIOS) { st.getTracks().forEach(t => t.stop()); this.unlockAudio(); $('bMic').textContent = "🎤 Microphone ready ✓"; $('bMic').classList.add('ok'); return true }
      const ac = new (window.AudioContext || window.webkitAudioContext)(); await ac.resume();
      const src = ac.createMediaStreamSource(st); this.analyser = ac.createAnalyser(); this.analyser.fftSize = 1024; src.connect(this.analyser); this.micBuf = new Float32Array(1024);
      this.micBase = 0.01; this.micHot = 0; this.micCool = 0;
      this.unlockAudio(); $('bMic').textContent = "🎤 Microphone ready ✓"; $('bMic').classList.add('ok'); return true
    } catch (e) { $('bMic').textContent = "🎤 No microphone (use the buttons)"; return false }
  }
  micTick(dt) {   // sin reconocimiento de voz: un grito fuerte = "¡ven!"
    if (!this.analyser) return; this.analyser.getFloatTimeDomainData(this.micBuf); let s = 0; for (const v of this.micBuf) s += v * v;
    const rms = Math.sqrt(s / this.micBuf.length); const ours = Object.values(this.SND).some(a => !a.paused);
    const thr = Math.max(ours ? 0.14 : 0.06, this.micBase * 4); if (rms < thr) this.micBase = this.micBase * 0.98 + rms * 0.02;
    $('mic').style.transform = `scale(${1 + Math.min(.6, rms * 6)})`;
    this.micCool -= dt; if (rms > thr) this.micHot += dt; else this.micHot = Math.max(0, this.micHot - dt * 2);
    $('mic').classList.toggle('hot', this.micHot > 0);
    if (this.micHot > 0.09 && this.micCool <= 0 && (this.voiceFallback || !(window.SpeechRecognition || window.webkitSpeechRecognition))) { this.micHot = 0; this.micCool = 3; this.command('come') }
  }
  // ---------- AR: Android WebXR ----------
  async startAR() {
    if (inApp) { $('sNote').textContent = "⚠️ Copy the link and open it in Chrome (or Safari) to use the camera."; return }
    const ok = navigator.xr && await navigator.xr.isSessionSupported('immersive-ar').catch(() => false);
    if (!ok) return this.start8W();
    const session = await navigator.xr.requestSession('immersive-ar', {requiredFeatures: ['hit-test', 'local-floor'], optionalFeatures: ['dom-overlay', 'depth-sensing', 'plane-detection'].concat(this.cfg.cameraAccess ? ['camera-access'] : []), domOverlay: {root: $('ui')},
      depthSensing: {usagePreference: ['cpu-optimized'], dataFormatPreference: ['luminance-alpha', 'float32']}})
      .catch(e => { $('sNote').textContent = "❌ Couldn't open the camera: " + e.message; return null });
    if (!session) return;
    // we read depth on the CPU ourselves; hide the feature from three.js (its own path is GPU-only)
    this.depthOn = !!(session.enabledFeatures && session.enabledFeatures.includes('depth-sensing'));
    if (this.depthOn) { try { Object.defineProperty(session, 'enabledFeatures', {value: session.enabledFeatures.filter(f => f !== 'depth-sensing')}) } catch (e) { this.depthOn = false } }
    const r = this.renderer; r.xr.setReferenceSpaceType('local-floor'); await r.xr.setSession(session);
    $('start').classList.add('hide'); $('ui').classList.remove('hide'); $('exit').classList.remove('hide');
    this.scene.background = null;
    const viewer = await session.requestReferenceSpace('viewer'); this.hitSource = await session.requestHitTestSource({space: viewer});
    this.tapSource = await session.requestHitTestSourceForTransientInput({profile: 'generic-touchscreen'}).catch(() => null);
    this.msg(''); this.guide('📱', "Move the phone slowly from side to side, looking at the floor");
    session.addEventListener('select', e => { let p = null;
      if (this.placed) try { const pose = e.frame.getPose(e.inputSource.targetRaySpace, this.renderer.xr.getReferenceSpace());   // exactly where the finger touched, on the animal's floor
        if (pose) { const m = new THREE.Matrix4().fromArray(pose.transform.matrix); p = this.planeHit(new THREE.Ray(new THREE.Vector3().setFromMatrixPosition(m), new THREE.Vector3(0, 0, -1).transformDirection(m))) } } catch (err) {}
      this.onFloorTap(p || (this.lastTap && performance.now() - this.lastTap.t < 600 ? this.lastTap.p.clone() : (!this.placed && this.reticleOK ? this.firstPoint(this.reticlePos) : null))) });
    session.addEventListener('end', () => location.reload());
    await this.cfg.ready;
  }
  planeHit(ray) {   // tap ray -> point on the floor plane where the animal stands (world-local), or null
    const o = this.world.localToWorld(new THREE.Vector3()); const hit = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -o.y), new THREE.Vector3());
    return hit && hit.distanceTo(ray.origin) < 25 ? this.toWorld(hit).setY(0) : null }
  firstPoint(v) { this.world.position.y = v.y; this.world.updateMatrixWorld(true); return this.toWorld(v).setY(0) }
  sawFloor() { if (this.floorSeen) return; this.floorSeen = true; if (!this.placed) this.guide('👆', this.cfg.placeText || "Ready! Tap the floor where you want it to appear", true) }
  // ---------- AR: iPhone (8th Wall engine) ----------
  loadScript(src, attrs = {}) { return new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = src; sc.async = true; sc.crossOrigin = 'anonymous';
    for (const k in attrs) sc.setAttribute(k, attrs[k]); sc.onload = res; sc.onerror = () => rej(new Error("didn't load " + src)); document.head.appendChild(sc) }) }
  async start8W() {
    try { if (window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission();
      if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission() } catch (e) {}
    if (!this.analyser) this.startMic();
    $('sNote').textContent = "⏳ Loading the camera… (the first time takes a moment)"; $('bAR').disabled = true;
    try {
      window.THREE = THREE;
      if (!window.XR8) { await this.loadScript('../ra-comun/xr/xr.js', {'data-preload-chunks': 'slam'}); if (!window.XR8) await new Promise(r => addEventListener('xrloaded', r, {once: true})) }
      await XR8.loadChunk('slam').catch(() => {});
      await this.cfg.ready;
    } catch (e) { return this.qlFallback("didn't load") }
    let started = false; const tmo = setTimeout(() => { if (!started) this.qlFallback("took too long") }, 25000);
    const cv = document.createElement('canvas'); cv.id = 'xrcanvas'; Object.assign(cv.style, {position: 'fixed', inset: '0', width: '100vw', height: '100vh'});
    document.body.insertBefore(cv, $('ui'));
    let last = 0; const self = this;
    XR8.XrController.configure({scale: 'absolute'});
    const extra = this.cfg.onCameraPixels && XR8.CameraPixelArray ? [XR8.CameraPixelArray.pipelineModule({luminance: false, maxDimension: 320})] : [];
    XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(), XR8.Threejs.pipelineModule(), XR8.XrController.pipelineModule(), ...extra, {
      name: 'animal',
      onStart: () => { started = true; clearTimeout(tmo); const xs = XR8.Threejs.xrScene();
        for (const o of [...self.scene.children]) xs.scene.add(o);
        self.camera = xs.camera; self.camera.near = .02; self.camera.far = 300; self.camera.updateProjectionMatrix();
        xs.renderer.shadowMap.enabled = true; xs.renderer.shadowMap.type = THREE.PCFSoftShadowMap; xs.renderer.outputColorSpace = THREE.SRGBColorSpace;
        self.camera.position.set(0, 1.4, 0); XR8.XrController.updateCameraProjectionMatrix({origin: self.camera.position, facing: self.camera.quaternion});
        self.eight = true; self.renderer.setAnimationLoop(null); self.renderer.domElement.style.display = 'none';
        $('start').classList.add('hide'); $('ui').classList.remove('hide'); self.msg('');
        const tap8 = (x, y) => { if (self.placed) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1), self.camera); const p = self.planeHit(rc.ray); if (p) return self.onFloorTap(p) }
          const hits = XR8.XrController.hitTest(x / innerWidth, y / innerHeight, ['DETECTED_SURFACE', 'ESTIMATED_SURFACE', 'FEATURE_POINT']) || [];
          const h = hits.find(q => q.type !== 'FEATURE_POINT') || hits[0]; if (!h) return self.onFloorTap(null);
          const v = new THREE.Vector3(h.position.x, h.position.y, h.position.z); self.onFloorTap(self.placed ? self.toWorld(v).setY(0) : self.firstPoint(v)) };
        cv.addEventListener('touchend', e => { const t = e.changedTouches[0]; if (t) tap8(t.clientX, t.clientY) }, {passive: true});
        self.guide('📱', "Move the phone slowly from side to side, looking at the floor"); setTimeout(() => self.sawFloor(), 3500) },
      onUpdate: () => { const now = performance.now(); const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
        const hits = XR8.XrController.hitTest(.5, .62, ['DETECTED_SURFACE', 'ESTIMATED_SURFACE', 'FEATURE_POINT']) || [];
        const h = hits.find(x => x.type !== 'FEATURE_POINT') || hits[0];
        if (h && !self.placed) { const q = h.position; if (h.type !== 'FEATURE_POINT') self.sawFloor(); self.reticle.matrix.makeTranslation(q.x, q.y, q.z); self.reticle.visible = true }
        else if (!self.placed) self.reticle.visible = false;
        self.micTick(dt); self.update(dt) },
      onProcessCpu: ({processGpuResult}) => { const c = processGpuResult && processGpuResult.camerapixelarray; if (c && c.pixels && self.cfg.onCameraPixels) self.cfg.onCameraPixels(c) },
      onCameraStatusChange: ({status}) => { if (status === 'failed') { clearTimeout(tmo); self.qlFallback("camera") } },
      onException: () => { if (!started) { clearTimeout(tmo); self.qlFallback('error') } },
    }]);
    try { XR8.run({canvas: cv, allowedDevices: XR8.XrConfig.device().ANY}) } catch (e) { clearTimeout(tmo); this.qlFallback('error') }
  }
  qlFallback(why) {
    try { window.XR8 && XR8.stop() } catch (e) {} const cv = $('xrcanvas'); if (cv) cv.remove();
    $('ui').classList.add('hide'); $('start').classList.remove('hide'); $('bAR').disabled = false;
    if (isIOS && this.cfg.usdz) { $('ql').classList.remove('hide'); $('ql').classList.add('big'); $('bAR').classList.add('hide'); $('bMic').classList.add('hide');
      $('qlT').innerHTML = "👆 Tap to see " + this.cfg.theName + '!'; $('sNote').textContent = "Opening the Apple viewer…";
      setTimeout(() => { try { $('qlA').click() } catch (e) {} }, 300) }
    else $('sNote').textContent = "❌ Couldn't open the 3D camera" + (why ? ' (' + why + ')' : '') + ". Try \"View without camera\".";
  }
  // ---------- 3D preview without camera ----------
  async start3D() {
    $('start').classList.add('hide'); $('ui').classList.remove('hide');
    this.scene.background = new THREE.Color(0xcfe3f0);
    const g = new THREE.Mesh(new THREE.CircleGeometry(80, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: this.cfg.groundColor || 0xc9b77a, roughness: 1}));
    g.receiveShadow = true; this.world.add(g); this.ground = g;
    const d = this.cfg.viewDist || 4;
    this.camera.position.set(d * .7, d * .45, d * .9); this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, (this.cfg.viewH || 1) * .5, 0); this.controls.maxPolarAngle = 1.52;
    await this.cfg.ready; this.placeAll(new THREE.Vector3(0, 0, 0));
    const rc = new THREE.Raycaster(); let down = null;
    this.renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY] });
    this.renderer.domElement.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
      rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), this.camera); const h = rc.intersectObject(g)[0];
      this.onFloorTap(h ? this.toWorld(h.point).setY(0) : null) });
    this.msg("👀 Turn it with your finger. Tap the floor to choose where to put things.");
  }
  // ---------- main loop ----------
  loop(frame) {
    if (this.eight) return; const dt = Math.min(.05, this.clock.getDelta()); const r = this.renderer;
    if (frame && this.hitSource) { const hits = frame.getHitTestResults(this.hitSource);
      if (hits.length && !this.placed) { const pose = hits[0].getPose(r.xr.getReferenceSpace()); this.reticle.visible = true; this.reticle.matrix.fromArray(pose.transform.matrix);
        this.reticlePos = new THREE.Vector3().setFromMatrixPosition(this.reticle.matrix); this.reticleOK = true; this.sawFloor() }
      else if (!this.placed) { this.reticle.visible = false; this.reticleOK = false } }
    if (frame && this.tapSource) { for (const res of frame.getHitTestResultsForTransientInput(this.tapSource)) { if (res.results.length) { const pose = res.results[0].getPose(r.xr.getReferenceSpace());
      const v = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(pose.transform.matrix)); this.lastTap = {t: performance.now(), p: this.placed ? this.toWorld(v).setY(0) : this.firstPoint(v)} } } }
    if (frame && this.placed && this.depthOn && this.cfg.occlusion !== false) this.updateDepth(frame); else if (this.cfg.occlusion === false) OCC.uOcc.value = 0;   // turned off live (hand mode): stop hiding behind stale depth
    if (frame && this.placed && frame.detectedPlanes) this.updatePlanes(frame);
    if (frame && this.cfg.onXRFrame) this.cfg.onXRFrame(frame, r);
    this.micTick(dt); this.update(dt);
    if (this.controls) { const f = this.creatures[0]; if (f && this.placed && this.follow) this.controls.target.lerp(f.obj.getWorldPosition(new THREE.Vector3()).setY((this.cfg.viewH || 1) * .5 * this.k), .05); this.controls.update() }
    r.render(this.scene, this.camera);
    if (frame && this.cfg.afterXRFrame) this.cfg.afterXRFrame(frame, r);   // after drawing: work on the GL context here can't spoil this frame
  }
  update(dt) {
    if (!this.placed) return;
    this.cfg.update && this.cfg.update(dt);
    for (const c of this.creatures) c.update(dt);
    for (const f of this.tickers) f(dt);
    this.stepSounds();
    if ((this.occT -= dt) < 0) { this.occT = 1; occlude(this.world) }   // new props/animals get furniture occlusion too
    const a = this.creatures[0]; if (a) { a.obj.getWorldPosition(this.sun.target.position); this.sun.position.copy(this.sun.target.position).add(new THREE.Vector3(3, 6, 2).multiplyScalar(Math.max(1, this.k * (this.cfg.shadowSpan || 1)))) }
  }
  wireButtons() {
    $('bMic').onclick = () => this.startMic();
    this.setLang(this.lang); $('bLang').onclick = () => this.setLang(this.lang.startsWith('en') ? 'es-US' : 'en-US');
    $('bHelp').onclick = () => $('help').classList.toggle('hide'); $('help').onclick = () => $('help').classList.add('hide');
    $('bAR').onclick = () => this.startAR(); $('b3D').onclick = () => this.start3D();
    $('exit').onclick = () => { if (this.eight) { XR8.stop(); location.reload() } else this.renderer.xr.getSession()?.end() };
    const sz = this.cfg.sizes;
    if (sz) { let i = 0; const names = Object.keys(sz); const lab = () => { $('bSize').textContent = '📏 ' + names[(i + 1) % names.length] };
      lab(); $('bSize').onclick = () => { i = (i + 1) % names.length; this.setScale(sz[names[i]]); lab(); this.msg((this.cfg.sizeMsg || {})[names[i]] || (names[i] === "Real size" ? (this.cfg.realText || "This is how big it is in real life!") : "🏠 Smaller, so it fits in the house.")) } }
    $('bZone').onclick = () => this.zoneButton();
    for (const b of this.cfg.buttons || []) this.btn(b.id).onclick = () => { if (!this.placed) return; if (this.pending === b.id) { this.cancelAsk(); return } this.cfg.onButton(b.id) };
    if (inApp) $('sNote').textContent = "⚠️ Copy the link and open it in Chrome (or Safari) to use the camera.";
  }
}

// ---------- an animal with clips, steering and simple behaviours ----------
export class Creature {
  constructor(ra, gltf, o) {
    this.ra = ra; this.o = Object.assign({idle: 'Quieta', walk: 'Paso', walkSpeed: 0.5, run: null, runSpeed: 2, turn: 2.5, accel: 1.5, wander: 1.5}, o);
    const obj = this.obj = gltf.scene; obj.traverse(c => { if (c.isMesh) { c.castShadow = true; c.frustumCulled = false } });
    this.mixer = new THREE.AnimationMixer(obj); this.acts = {};
    for (const cl of gltf.animations) { const a = this.mixer.clipAction(cl); if ((this.o.once || []).includes(cl.name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true } this.acts[cl.name] = a }
    this.pos = new THREE.Vector3(); this.yaw = 0; this.speed = 0; this.cur = null; this.st = {name: 'idle', t: 0}; this.free = true; this.bones = {};
    this.yOff = 0; this.ds = this.o.ds ?? 1;   // ds: distance scale for small animals (thresholds in metres)
  }
  bone(n) { return this.bones[n] || (this.bones[n] = this.obj.getObjectByName(n)) }
  to(name, fade = .35, ts = 1) { const a = this.acts[name]; if (!a) return; a.timeScale = ts; if (this.cur === a) return; a.reset().play(); if (this.cur) this.cur.crossFadeTo(a, fade, false); else a.fadeIn(fade); this.cur = a; this.curName = name }
  set(name, data = {}) { this.st = Object.assign({name, t: 0}, data) }
  get state() { return this.st.name }
  // walk somewhere, then call then()
  goto(target, then, opt = {}) { this.set('goto', {target: target.clone(), then, dist: opt.dist ?? 0.3 * this.ds, run: !!opt.run, face: opt.face}) }
  // play a clip for dur seconds with timed events, then call then()
  act(clip, dur, then, events = [], fade = .4) { this.speed = 0; this.to(clip, fade); this.set('act', {clip, dur, then, events: events.map(e => ({t: e[0], fn: e[1], done: false}))}) }
  hold(clip) { this.set('hold', {clip}) }
  turnTo(target, then) { this.set('turn', {target: target.clone(), then}) }
  // walk to a spot from where a body point `reach` metres ahead touches target, face it, then()
  approach(target, reach, then, opt = {}) {
    const d = target.clone().sub(this.pos); d.y = 0; const L = d.length();
    const dir = L > .05 ? d.divideScalar(L) : this.fwd();
    const stand = target.clone().addScaledVector(dir, -reach); stand.y = 0;
    if (this.pos.distanceTo(stand) < .25 * this.ds) this.turnTo(target, then); else this.goto(stand, () => this.turnTo(target, then), {dist: .2 * this.ds, run: opt.run})
  }
  idle() { this.set('idle') }
  face(target, dt, k = 3) { this.yaw += wrap(angTo(this.pos, target) - this.yaw) * Math.min(1, dt * k) }
  moveToward(target, maxSpeed, dt) {
    const want = angTo(this.pos, target); const dy = wrap(want - this.yaw); const o = this.o;
    const dist = this.pos.distanceTo(target); const ds = this.ds, tr = o.turn * (dist < 1.2 * ds ? 1 + 2 * (1.2 - dist / ds) : 1);
    this.yaw += Math.max(-tr * dt, Math.min(tr * dt, dy));
    let desired = Math.abs(dy) > 1.2 ? Math.min(maxSpeed, o.walkSpeed * .45) : Math.abs(dy) > .5 ? Math.min(maxSpeed, o.walkSpeed * .8) : maxSpeed;
    desired = Math.min(desired, dist * 1.2 + .06 * ds);
    this.speed += Math.max(-o.accel * dt * 2, Math.min(o.accel * dt, desired - this.speed));
    this.ra.stepMove(this, Math.sin(this.yaw) * this.speed * dt, Math.cos(this.yaw) * this.speed * dt); return dist
  }
  gait() { const s = this.speed, o = this.o; if (s < Math.min(.03, o.walkSpeed * .3)) return;   // tiny animals (snail, caterpillar) move slower than .03
    if (o.run && s > (o.walkSpeed + o.runSpeed) / 2) this.to(o.run, .25, Math.min(1.6, Math.max(.7, s / o.runSpeed)));
    else this.to(o.walk, .3, Math.min(1.7, Math.max(.45, s / o.walkSpeed))) }
  brake(clip, dt) { this.speed = Math.max(0, this.speed - 3 * dt * Math.max(1, this.o.walkSpeed)); if (this.speed < Math.min(.03, this.o.walkSpeed * .3)) { this.speed = 0; this.to(clip || this.o.idle, .45) } else this.gait() }
  update(dt) {
    const st = this.st; st.t += dt; const o = this.o;
    switch (st.name) {
      case 'idle': this.brake(o.idle, dt);
        if (this.roam && this.free && !this.ra.busy && this.ra.zone.length >= 3 && !this.ra.inZone(this.pos) && st.t > 4) { this.goto(this.ra.randomInZone(this.pos), () => this.idle()); this.st.wander = true; break }
        if (this.free && st.t > (st.wait ??= rnd(6, 11)) && this.speed === 0 && !this.ra.busy) {
          const r = Math.random(); const h = this.home || this.ra.home;
          if (r < .6 && h) { let tgt;
            if (this.roam && this.ra.zone.length >= 3) tgt = this.ra.randomInZone(this.pos, o.rad ?? .5);
            else for (let i = 0; i < 8; i++) { const a = rnd(0, 6.28), d = rnd(.5, 1) * o.wander; tgt = h.clone().add(new THREE.Vector3(Math.sin(a) * d, 0, Math.cos(a) * d)); if (!this.ra.crossesWall(this.pos, tgt)) break }
            this.goto(tgt, () => this.idle()); this.st.wander = true }
          else if (o.onIdle) o.onIdle(this); else st.t = 0 }
        break;
      case 'hold': this.brake(st.clip, dt); break;
      case 'turn': { this.speed = 0; const dy = wrap(angTo(this.pos, st.target) - this.yaw); const s = Math.sign(dy) * Math.min(Math.abs(dy), o.turn * .7 * dt); this.yaw += s;
        if (Math.abs(dy) > .08) this.to(o.walk, .3, .6); else { this.to(o.idle, .3); const f = st.then; this.set('idle'); f && f() } break }
      case 'goto': { const run = st.run ? (o.run ? o.runSpeed : o.walkSpeed * 1.6) : o.walkSpeed;
        const d = this.moveToward(st.target, run, dt); this.gait();
        if (d < st.dist) { this.speed = 0; this.to(o.idle, .4); if (st.face) this.yaw = st.face; const f = st.then; this.set('idle'); f && f() }
        else if (st.t > 25) this.set('idle');
        break }
      case 'act': for (const e of st.events) if (!e.done && st.t >= e.t) { e.done = true; e.fn() }
        if (st.t >= st.dur) { const f = st.then; this.set('idle'); f ? f() : null }
        break;
      case 'follow': { const tgt = st.get(); if (!tgt) { this.idle(); break } const d = this.pos.distanceTo(tgt);
        if (d > (st.near || .8 * this.ds)) { this.moveToward(tgt, d > 1.2 * this.ds ? (o.run ? o.runSpeed * 1.25 : o.walkSpeed * 1.5) : o.walkSpeed, dt); this.gait() } else this.brake(o.idle, dt); break }
    }
    if (this.custom) this.custom(dt);
    this.obj.position.set(this.pos.x, this.pos.y + this.yOff, this.pos.z); this.obj.rotation.y = this.yaw;
    this.mixer.update(dt);
  }
  // forward / right vectors and local→world point (world-local floor coords)
  fwd() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)) }
  local(x, y, z) { const f = this.fwd(); return new THREE.Vector3(this.pos.x + f.x * z + f.z * x, this.pos.y + y, this.pos.z + f.z * z - f.x * x) }
}

// stick an object to a bone every frame (keeps its own scale)
export function attach(ra, obj, creature, boneName, off = new THREE.Vector3(), rot = new THREE.Euler()) {
  const q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), qo = new THREE.Quaternion().setFromEuler(rot), wq = new THREE.Quaternion();
  const f = () => { if (!obj.parent) return; const b = creature.bone(boneName); b.updateWorldMatrix(true, false); b.matrixWorld.decompose(p, q, s);
    const o2 = off.clone().applyQuaternion(q).multiplyScalar(ra.k); p.add(o2); ra.world.worldToLocal(p); obj.position.copy(p);
    ra.world.getWorldQuaternion(wq); obj.quaternion.copy(wq.invert().multiply(q).multiply(qo)) };
  f.obj = obj; ra.tickers.push(f); return f
}
export function detach(ra, f) { const i = ra.tickers.indexOf(f); if (i >= 0) ra.tickers.splice(i, 1) }
