// Portal al Jurásico: un mundo jurásico completo a tu alrededor (360°), con dinosaurios y la caída del meteorito.
// Modos: puerta mágica con la cámara (Android: WebXR · iPhone: motor 8th Wall), teléfono con giroscopio, gafas de cartón, gafas VR (WebXR).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SkelUtils from 'three/addons/utils/SkeletonUtils.js';
import {StereoEffect} from 'three/addons/effects/StereoEffect.js';

const T = window.PORTAL_TEXT || {
  sub: ['¡Bienvenido al mundo de los dinosaurios! Viajaste 66 millones de años al pasado. Mira a tu alrededor.',
    'Mira esos gigantes de cuello largo. Son braquiosaurios, ¡los más altos de todos!',
    'Cerca de ti hay triceratops y estegosaurios comiendo plantas. ¿Los ves?',
    '¡Mira hacia arriba! Los pteranodontes vuelan sobre tu cabeza.',
    '¡Shhh! ¿Escuchaste eso? ¡Ahí viene el tiranosaurio rex!',
    'Algo brilla en el cielo… ¡Mira hacia las montañas!',
    '¡Es un meteorito gigante! Viene directo hacia la Tierra.',
    '¡El meteorito chocó! Fue tan fuerte que la tierra tembló en todo el planeta.',
    'Así terminó la época de los dinosaurios… Pero no todos desaparecieron: ¡las aves de hoy son sus nietos!',
    '¡Vamos al espacio para verlo de cerca!', 'Es un asteroide enorme, ¡más grande que una montaña! Y viene directo hacia la Tierra.',
    'Está entrando en la atmósfera… ¡y se convierte en una gigantesca bola de fuego!', '¡Chocó en la península de Yucatán, en México! Fue una explosión millones de veces más fuerte que un volcán.',
    'Ahora volvamos con los dinosaurios… ¡Agárrate fuerte!'],
  look: '¡Mira hacia allá!', loading: 'Cargando el mundo jurásico…', ready: '¡Listo! Elige cómo quieres viajar:',
  inApp: '⚠️ Copia el enlace y ábrelo en Chrome (o Safari en iPhone) para usar la cámara y el movimiento.',
  floor: 'Mueve el teléfono despacio, mirando el piso', tapFloor: '¡Listo! Toca el piso donde quieres la puerta',
  walkIn: '¡Camina y entra por la puerta! (o toca «Entrar ahora»)', camLoading: '⏳ Abriendo la cámara… (la primera vez tarda un poco)',
  camFail: '❌ No se pudo abrir la cámara. Prueba «Mira a tu alrededor».', gyroFail: 'Arrastra con el dedo para mirar alrededor.',
  vrFail: '❌ No se pudieron abrir las gafas VR.', voice: 'voz/', turn: 'Gira el teléfono para verlo más grande',
};
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const wrap = a => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const inApp = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Line\/|Claude/.test(navigator.userAgent);
const TEST = /[?&]test/.test(location.search);
const ROOT = '../';

// ---------- the panorama: u (0..1 across the picture) <-> direction around you ----------
// u=0.5 is -Z. Volcano/mountains ≈ .22, river ≈ .30, big trees ≈ .55, sun ≈ .73
const dirU = (u, el = 0) => { const a = (u - .5) * Math.PI * 2; return new THREE.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)) };
const at = (u, d, y = 0) => dirU(u).multiplyScalar(d).setY(y);
const U_START = .32, U_MET = .215, PANO_H = 1.6, HORIZON = -.045;

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, stencil: false});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.xr.enabled = true; renderer.localClippingEnabled = true;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .05, 2000);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig);
const W = new THREE.Group(); scene.add(W);   // the whole Jurassic world (moved as one in the camera portal)

// ---------- shaders: sky dome and ground both read the same 360° photo ----------
const PANO = `uniform sampler2D uPano; uniform vec3 uTint; uniform float uHor;
vec3 pano(vec3 d){ d=normalize(d); float u=atan(d.x,-d.z)/6.2831853+.5; float v=.5+asin(clamp(d.y,-1.,1.))/3.1415927+uHor;
  float u2=fract(u+.5)-.5; vec2 gx=vec2(dFdx(u),dFdx(v)), gy=vec2(dFdy(u),dFdy(v)); vec2 gx2=vec2(dFdx(u2),dFdx(v)), gy2=vec2(dFdy(u2),dFdy(v));
  if(abs(gx2.x)+abs(gy2.x) < abs(gx.x)+abs(gy.x)){gx=gx2;gy=gy2;}
  return textureGrad(uPano, vec2(u,clamp(v,.002,.998)), gx, gy).rgb*uTint; }`;
const VS = `#include <common>
#include <clipping_planes_pars_vertex>
varying vec3 vP; void main(){ vP=position; vec4 mvPosition=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <clipping_planes_vertex>
}`;
const uni = {uPano: {value: null}, uTint: {value: new THREE.Color(1, 1, 1)}, uHor: {value: HORIZON}, uTile: {value: null}, uH: {value: PANO_H}};
const skyMat = new THREE.ShaderMaterial({uniforms: uni, vertexShader: VS, side: THREE.BackSide, depthWrite: false, toneMapped: false, clipping: true,
  fragmentShader: `#include <common>
#include <clipping_planes_pars_fragment>
varying vec3 vP; ${PANO}
void main(){
#include <clipping_planes_fragment>
gl_FragColor=vec4(pano(vP),1.);
#include <colorspace_fragment>
}`});
const groundMat = new THREE.ShaderMaterial({uniforms: uni, vertexShader: VS, toneMapped: false, clipping: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  fragmentShader: `#include <common>
#include <clipping_planes_pars_fragment>
uniform sampler2D uTile; uniform float uH; varying vec3 vP; ${PANO}
void main(){
#include <clipping_planes_fragment>
  vec3 far=pano(vec3(vP.x,-uH,vP.z)); float r=length(vP.xz);
  vec3 near=texture2D(uTile,vP.xz/2.6).rgb*vec3(.98,1.,.9)*uTint;
  gl_FragColor=vec4(mix(near,far,smoothstep(3.5,10.,r)),1.);
#include <colorspace_fragment>
}`});
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 64, 32), skyMat); sky.renderOrder = -5; sky.frustumCulled = false; W.add(sky);
const ground = new THREE.Mesh(new THREE.CircleGeometry(880, 96).rotateX(-Math.PI / 2), groundMat); ground.renderOrder = -4; W.add(ground);
const shadowCatcher = new THREE.Mesh(new THREE.CircleGeometry(70, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({opacity: .38}));
shadowCatcher.position.y = .01; shadowCatcher.receiveShadow = true; W.add(shadowCatcher);

// ---------- light: late-afternoon sun where the sun is in the photo ----------
const hemi = new THREE.HemisphereLight(0xbcd6ff, 0x5d6a3a, 1.25); W.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a8, 2.6); const SUN_DIR = dirU(.73, .5);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -45; sc.right = sc.top = 45; sc.near = 1; sc.far = 200;
sun.shadow.bias = -.0005; sun.shadow.normalBias = .04; W.add(sun); W.add(sun.target);
sun.position.copy(SUN_DIR).multiplyScalar(90);

// ---------- loading ----------
const manager = new THREE.LoadingManager(); let nLoad = 0, nDone = 0;
const bump = () => { nDone++; $('bar').style.width = Math.round(100 * nDone / Math.max(1, nLoad)) + '%' };
const texL = new THREE.TextureLoader(manager), gltfL = new GLTFLoader(manager);
const tex = (f, srgb = true) => new Promise(res => { nLoad++; texL.load(f, t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; bump(); res(t) }, undefined, () => { bump(); res(null) }) });
const glb = f => new Promise(res => { nLoad++; gltfL.load(f, g => { bump(); res(g) }, undefined, () => { bump(); res(null) }) });

// ---------- sound (Web Audio; dinosaur calls come from where the dinosaur is) ----------
const listener = new THREE.AudioListener(); camera.add(listener); const AC = listener.context;
const audioL = new THREE.AudioLoader(); const BUF = {};
const sndLoad = (k, f) => { nLoad++; return new Promise(res => audioL.load(f, b => { BUF[k] = b; bump(); res() }, undefined, () => { bump(); res() })) };
function play(k, {vol = 1, at3 = null, rate = 1, loop = false, ref = 8} = {}) {
  const b = BUF[k]; if (!b) return null; let s;
  if (at3) { s = new THREE.PositionalAudio(listener); s.setRefDistance(ref); s.setRolloffFactor(1.1); s.setDistanceModel('inverse'); at3.add(s) } else s = new THREE.Audio(listener);
  s.setBuffer(b); s.setVolume(vol); s.setPlaybackRate(rate); s.setLoop(loop); s.play();
  if (!loop) s.source.onended = () => { s.parent && s.parent.remove(s) };
  return s;
}
let voice = null;
function say(i) {
  showSub(T.sub[i], 1);
  if (voice && voice.isPlaying) voice.stop(); voice = play('v' + i, {vol: 1});
  const d = BUF['v' + i] ? BUF['v' + i].duration : 5; clearTimeout(say.t); say.t = setTimeout(() => showSub('', 0), d * 1000 + 1500);
}

// ---------- plants and rocks (real photos cut out, standing on the ground) ----------
const PLANTS = [];
function scatterPlants(texs) {
  const kinds = [
    {t: texs.helecho, h: [.8, 1.6], n: 55, r: [4.5, 45]},
    {t: texs.cica, h: [2.0, 3.4], n: 22, r: [8, 60]},
    {t: texs.arbol, h: [4.5, 7.5], n: 18, r: [11, 75]},
    {t: texs.roca, h: [.9, 2.2], n: 12, r: [5, 55]},
  ];
  const keep = [[.30, 55, 14], [.30, 70, 14], [.40, 17, 5], [.43, 23, 5], [.62, 13, 5], [.86, 30, 8], [.05, 15, 5], [.92, 60, 12], [.12, 110, 20], [.50, 14, 7], [.50, 26, 7], [.50, 40, 7]];
  const ok = p => !keep.some(([u, d, rr]) => p.distanceTo(at(u, d)) < rr) && !(Math.abs(wrap(Math.atan2(p.x, -p.z) - (U_MET - .5) * 6.283)) < .25 && p.length() > 20);
  for (const k of kinds) {
    if (!k.t) continue; const asp = k.t.image.width / k.t.image.height;
    const geo = new THREE.PlaneGeometry(asp, 1).translate(0, .5, 0);
    const mat = new THREE.MeshBasicMaterial({map: k.t, alphaTest: .45, side: THREE.DoubleSide, color: 0xe6e1d3, toneMapped: false});
    const mesh = new THREE.InstancedMesh(geo, mat, k.n); let i = 0, tries = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    while (i < k.n && tries++ < 2000) {
      const r = k.r[0] + Math.pow(Math.random(), 1.6) * (k.r[1] - k.r[0]), a = rnd(0, 6.283); const p = new THREE.Vector3(Math.sin(a) * r, -.04, Math.cos(a) * r);
      if (!ok(p)) continue; const h = rnd(k.h[0], k.h[1]);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(p.x, p.z) + rnd(-.25, .25)); const fl = Math.random() < .5 ? -1 : 1;
      m.compose(p, q, s.set(h * fl, h, h)); mesh.setMatrixAt(i++, m);
    }
    mesh.count = i; mesh.frustumCulled = false; W.add(mesh); PLANTS.push(mat);
  }
}

// ---------- dinosaurs ----------
const DINOS = [];
class Dino {
  constructor(g, o) {
    this.o = Object.assign({walk: 'Paso', idle: ['Quieta'], speed: 1, turn: .9, radius: 15, keepOut: 8, run: null, runSpeed: null, scale: 1, pause: [4, 10]}, o);
    this.obj = SkelUtils.clone(g.scene); this.obj.scale.setScalar(this.o.scale);
    this.obj.traverse(c => { if (c.isMesh) { c.castShadow = !!o.shadow; c.frustumCulled = false } });
    this.mixer = new THREE.AnimationMixer(this.obj); this.acts = {};
    for (const a of g.animations) this.acts[a.name] = this.mixer.clipAction(a);
    this.pos = this.o.home.clone(); this.yaw = this.o.yaw ?? rnd(0, 6.28); this.cur = null; this.state = 'idle'; this.t = rnd(1, 4); this.tgt = null; this.spNow = 0;
    W.add(this.obj); this.to(this.o.idle[0], 0); this.sync(); DINOS.push(this);
    if (this.acts[this.cur]) this.acts[this.cur].time = rnd(0, 3);
  }
  to(name, fade = .5, ts = 1) {
    const a = this.acts[name]; if (!a) return; a.timeScale = ts; if (this.cur === name) return;
    a.reset().setLoop(THREE.LoopRepeat).fadeIn(fade).play(); if (this.cur && this.acts[this.cur]) this.acts[this.cur].fadeOut(fade); this.cur = name;
  }
  once(name, then, fade = .3) {
    const a = this.acts[name]; if (!a) { then && then(); return } this.state = 'once';
    a.reset().setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = 1; a.fadeIn(fade).play(); if (this.cur && this.acts[this.cur] && this.cur !== name) this.acts[this.cur].fadeOut(fade); this.cur = name;
    const d = a.getClip().duration; clearTimeout(this._ot); this._ot = setTimeout(() => { if (this.state === 'once') { this.state = 'idle'; this.t = rnd(2, 5) } this.to(this.o.idle[0], .4); then && then() }, d * 1000 - 250);
  }
  goTo(p, sp, clip, ts = 1) { this.tgt = p.clone(); this.state = 'walk'; this.wsp = sp; this.wclip = clip; this.wts = ts }
  pickTarget() {
    const h = this.o.home; for (let k = 0; k < 20; k++) { const a = rnd(0, 6.28), r = rnd(.3, 1) * this.o.radius; const p = h.clone().add(new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r));
      if (p.length() > this.o.keepOut) return p } return h.clone();
  }
  sync() { this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw }
  update(dt) {
    this.mixer.update(dt);
    if (this.custom) { this.custom(dt); return }
    if (this.state === 'idle') {
      this.spNow = 0; this.t -= dt;
      if (this.t < 0) { if (Math.random() < .7 || !this.o.idle[1]) this.goTo(this.pickTarget(), this.o.speed, this.o.walk); else { this.to(this.o.idle[1 + Math.floor(Math.random() * (this.o.idle.length - 1))], .6); this.t = rnd(...this.o.pause) } }
    } else if (this.state === 'walk' || this.state === 'flee') {
      const d = this.tgt.clone().sub(this.pos); d.y = 0; const L = d.length();
      if (L < .6 && this.state === 'walk') { this.state = 'idle'; this.t = rnd(...this.o.pause); this.to(this.o.idle[Math.random() < .5 && this.o.idle[1] ? 1 : 0], .6); if (this.arrive) { const f = this.arrive; this.arrive = null; f() } return }
      const want = Math.atan2(d.x, d.z), dy = wrap(want - this.yaw); this.yaw += Math.max(-this.o.turn * dt, Math.min(this.o.turn * dt, dy));
      this.to(this.wclip, .5, this.wts); const sp = this.wsp * (Math.abs(dy) > 1.2 ? .35 : 1); this.spNow += (sp - this.spNow) * Math.min(1, dt * 2);
      this.pos.x += Math.sin(this.yaw) * this.spNow * dt; this.pos.z += Math.cos(this.yaw) * this.spNow * dt;
      if (this.state === 'flee' && this.pos.length() > 260) this.obj.visible = false;
    }
    this.sync();
  }
  flee(from) {
    if (this.custom || !this.obj.visible) return; clearTimeout(this._ot);
    const away = this.pos.clone().sub(from).setY(0).normalize(); away.add(new THREE.Vector3(-away.z, 0, away.x).multiplyScalar(rnd(-.3, .3))).normalize();
    const tc = -this.pos.dot(away); if (tc > 0) { const cl = this.pos.clone().addScaledVector(away, tc); if (cl.length() < 14) { const out = cl.lengthSq() > .01 ? cl.normalize() : new THREE.Vector3(-away.z, 0, away.x); away.addScaledVector(out, .9).normalize() } }
    this.tgt = this.pos.clone().add(away.multiplyScalar(400)); this.state = 'flee';
    this.wclip = this.o.run || this.o.walk; this.wsp = this.o.runSpeed || this.o.speed * 1.7; this.wts = this.o.run ? 1 : 1.7; this.o.turn *= 1.6;
  }
}
function flyer(g, o) {   // pteranodon circling high above
  const d = new Dino(g, Object.assign({home: new THREE.Vector3(), idle: ['Planeo']}, o));
  const c = o.center, R = o.r, w = o.w; let a = o.a0, h = o.h, flee = null, roll = 0;
  d.custom = dt => {
    if (flee) { d.pos.addScaledVector(flee, 14 * dt); d.pos.y += 3 * dt; d.yaw = Math.atan2(flee.x, flee.z); d.to('Paso', .4, 1.3); roll *= .95 }
    else { a += w * dt; const bob = Math.sin(a * 2.3) * 2; d.pos.set(c.x + Math.sin(a) * R, h + bob, c.z + Math.cos(a) * R); d.yaw = a + Math.sign(w) * Math.PI / 2; roll = -Math.sign(w) * .32;
      d.to(Math.sin(a * 1.7 + o.a0) > -.3 ? 'Planeo' : 'Paso', .6) }
    d.obj.position.copy(d.pos); d.obj.rotation.set(0, d.yaw, roll, 'YXZ');
  };
  d.flee = from => { flee = d.pos.clone().sub(from).setY(0).normalize() };
  return d;
}

// ---------- meteor, explosion, dust ----------
function glowTex(stops) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) g.addColorStop(o, col); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
const GLOW = glowTex([[0, 'rgba(255,255,255,1)'], [.18, 'rgba(255,244,200,1)'], [.4, 'rgba(255,170,60,.6)'], [.7, 'rgba(255,90,20,.15)'], [1, 'rgba(255,60,0,0)']]);
const SMOKE = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const px = 64 + rnd(-26, 26), py = 64 + rnd(-26, 26), r = rnd(14, 34); const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) } return new THREE.CanvasTexture(c) })();
const sprite = (map, color, add = true, op = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map, color, transparent: true, opacity: op, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false, fog: false}));
  s.frustumCulled = false; return s };
const MET = {on: false, t: 0, R: 640};
function buildMeteor(texs) {
  MET.head = sprite(GLOW, 0xffffff); MET.halo = sprite(GLOW, 0xff8a3a, true, .7); MET.trail = []; MET.smoke = [];
  for (let i = 0; i < 46; i++) { const s = sprite(GLOW, new THREE.Color().setHSL(.07 - i * .0012, 1, .55)); MET.trail.push(s) }
  for (let i = 0; i < 60; i++) { const s = sprite(SMOKE, 0x8a7d70, false, 0); MET.smoke.push(s) }
  MET.g = new THREE.Group(); MET.g.add(MET.head, MET.halo, ...MET.trail, ...MET.smoke); MET.g.visible = false; W.add(MET.g);
  // the explosion is a real fireball picture standing on the horizon, behind the mountains
  const ex = texs.explosion; const asp = ex.image.width / ex.image.height;
  MET.boom = new THREE.Mesh(new THREE.PlaneGeometry(asp, 1).translate(0, .5, 0), new THREE.MeshBasicMaterial({map: ex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false}));
  MET.boomGlow = sprite(GLOW, 0xff7a2a, true, 0);
  const pd = dirU(U_MET); MET.boom.position.copy(pd).multiplyScalar(600).setY(-45); MET.boom.lookAt(0, -45, 0); MET.boom.scale.setScalar(.01);
  MET.boomGlow.position.copy(pd).multiplyScalar(590).setY(10); W.add(MET.boom, MET.boomGlow);
  // the dust wall: several real dust-cloud pictures in an arc, coming toward you
  MET.dust = []; const dt = texs.polvo; const da = dt.image.width / dt.image.height;
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(da, 1).translate(0, .38, 0), new THREE.MeshBasicMaterial({map: dt, transparent: true, opacity: 0, depthWrite: false, color: 0xb59a82, toneMapped: false, side: THREE.DoubleSide}));
    m.userData.u = U_MET + (i - 4) * .042; m.userData.k = rnd(.85, 1.15); m.visible = false; W.add(m); MET.dust.push(m) }
  // falling burning rocks after the impact
  MET.rocks = []; for (let i = 0; i < 22; i++) { const s = sprite(GLOW, 0xffa040, true, 0); s.userData = {}; W.add(s); MET.rocks.push(s) }
  // a sphere around your eyes for the white flash and the final darkness
  MET.flash = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 8), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false, fog: false}));
  MET.flash.renderOrder = 999; MET.flash.frustumCulled = false; camera.add(MET.flash);
}
const metPath = t => { // t 0..1 : from high in the sky to behind the volcano
  const u = U_MET + .11 * (1 - t), el = THREE.MathUtils.lerp(.78, -.012, t); return dirU(u, el).multiplyScalar(MET.R) };
const ease = t => t * t * (3 - 2 * t);
function meteorStep(dt) {
  spaceStep(dt);
  if (!MET.on || SPACE.on) return; MET.t += dt; const t = MET.t;
  const FALL = 12;
  if (t < FALL) {   // the meteor crosses the sky, growing brighter
    MET.g.visible = true; const k = Math.pow(t / FALL, 1.9); const p = metPath(k); const sz = 10 + 40 * k;
    MET.head.position.copy(p); MET.head.scale.setScalar(sz); MET.halo.position.copy(p); MET.halo.scale.setScalar(sz * (3.2 + Math.sin(t * 30) * .2));
    MET.trail.forEach((s, i) => { const kk = Math.max(0, k - i * .006); s.position.copy(metPath(kk)); const f = 1 - i / MET.trail.length; s.scale.setScalar(sz * (.9 * f + .15)); s.material.opacity = f * Math.min(1, t * 2) });
    MET.smoke.forEach((s, i) => { const kk = Math.max(0, k - .012 - i * .007); s.position.copy(metPath(kk)); const f = 1 - i / MET.smoke.length; s.scale.setScalar(sz * (1.2 + 2.6 * (1 - f))); s.material.opacity = .55 * f * Math.min(1, t) });
    uni.uTint.value.setRGB(1, 1 - .08 * k, 1 - .15 * k);
  } else {
    if (!MET.hit) { MET.hit = true; impact() }
    const s = t - FALL;
    MET.head.visible = MET.halo.visible = false; MET.trail.forEach(x => x.material.opacity *= .96); MET.smoke.forEach(x => x.material.opacity *= .995);
    MET.flash.material.color.set(0xfff4e0); MET.flash.material.opacity = s < .15 ? s / .15 : Math.max(0, 1 - (s - .15) / 2.2);
    const g = ease(Math.min(1, s / 14)); MET.boom.scale.setScalar(.01 + 520 * g); MET.boom.material.opacity = Math.min(1, s * 1.5);
    MET.boomGlow.material.opacity = Math.max(0, 1 - s / 12) * .9; MET.boomGlow.scale.setScalar(260 + 200 * g);
    const r = Math.min(1, s / 16); uni.uTint.value.setRGB(1 - .1 * r, .92 - .47 * r, .85 - .58 * r);
    for (const m of PLANTS) m.color.setRGB(.95 - .12 * r, .92 - .45 * r, .87 - .55 * r);
    sun.color.setRGB(1, .85 - .35 * r, .66 - .4 * r); hemi.intensity = 1.25 - .5 * r; sun.intensity = 2.6 - 1.2 * r;
    shake = Math.max(shake, s < 8 ? .05 * (1 - s / 8) + .01 : .012);
    MET.rocks.forEach(o => { const u = o.userData; if (!u.v && s > u.t0) { u.v = 1; u.p = dirU(U_MET + rnd(-.03, .03), .02).multiplyScalar(560); u.vel = dirU(U_MET + rnd(-.2, .2), rnd(.5, .9)).multiplyScalar(rnd(40, 70)).add(u.p.clone().normalize().multiplyScalar(-rnd(15, 40))) }
      if (u.v) { u.vel.y -= 9 * dt; u.p.addScaledVector(u.vel, dt); o.position.copy(u.p); o.scale.setScalar(9); o.material.opacity = u.p.y > -5 ? .95 : 0 } });
    // the dust wall rolls in from the impact
    const D0 = 520, sd = s - 6; if (sd > 0) {
      const D = Math.max(6, D0 * (1 - ease(Math.min(1, sd / 15))));
      MET.dust.forEach(m => { m.visible = true; const d = D * m.userData.k; m.position.copy(dirU(m.userData.u)).multiplyScalar(d).setY(-2); m.lookAt(0, m.position.y, 0);
        const h = 40 + (D0 - d) * .25; m.scale.setScalar(h); m.material.opacity = Math.min(1, sd / 3) });
      if (D < 60) { MET.flash.material.color.set(0x2a1a10); MET.flash.material.opacity = Math.max(MET.flash.material.opacity, Math.min(1, (60 - D) / 50)) }
    }
    if (s > 21.5 && !MET.done) { MET.done = true; finish() }
  }
}
let shake = 0;
function impact() {
  play('boom', {vol: 1}); setTimeout(() => say(7), 2600);  // (the impact seen from the ground, after the view from space)
  const from = dirU(U_MET).multiplyScalar(500); DINOS.forEach(d => d.flee(from));
  try { navigator.vibrate && navigator.vibrate([400, 100, 300, 100, 600]) } catch (e) {}
}

// ---------- the view from space: AI video on a giant curved screen, among the stars ----------
const SPACE = {on: false, g: new THREE.Group(), t: 0, fade: 0};
const vid = document.createElement('video'); vid.src = 'espacio.mp4'; vid.muted = true; vid.playsInline = true; vid.setAttribute('playsinline', ''); vid.setAttribute('webkit-playsinline', ''); vid.crossOrigin = 'anonymous'; vid.preload = 'auto';
let vidUnlocked = false;
function unlockVideo() { if (vidUnlocked) return; vidUnlocked = true; try { const p = vid.play(); p && p.then(() => { vid.pause(); vid.currentTime = 0 }).catch(() => {}) } catch (e) {} }
function buildSpace(texs) {
  const stars = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.MeshBasicMaterial({map: texs.stars, side: THREE.BackSide, depthWrite: false, toneMapped: false, fog: false}));
  stars.renderOrder = -6; SPACE.g.add(stars); SPACE.stars = stars;
  const vt = new THREE.VideoTexture(vid); vt.colorSpace = THREE.SRGBColorSpace;
  const c = document.createElement('canvas'); c.width = 256; c.height = 144; const x = c.getContext('2d'); const id = x.createImageData(256, 144);   // soft edges that melt into the stars
  const sm = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t) };
  for (let j = 0; j < 144; j++) for (let i = 0; i < 256; i++) { const u = i / 255, v = j / 143; const a = sm(0, .1, Math.min(u, 1 - u)) * sm(0, .12, Math.min(v, 1 - v)); const o = (j * 256 + i) * 4; id.data[o] = id.data[o + 1] = id.data[o + 2] = Math.round(255 * a); id.data[o + 3] = 255 }
  x.putImageData(id, 0, 0); const am = new THREE.CanvasTexture(c);
  const R = 7, arc = 1.75, H = R * arc * 9 / 16;   // about 100° wide, like a planetarium window
  const geo = new THREE.CylinderGeometry(R, R, H, 64, 1, true, Math.PI - arc / 2, arc);
  const scr = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: vt, alphaMap: am, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false, opacity: 0}));
  scr.renderOrder = -5; SPACE.g.add(scr); SPACE.scr = scr;
  // the cylinder's seam faces +Z: turn the geometry so its centre faces -Z (forward)
  geo.scale(-1, 1, 1);   // seen from inside: not mirrored
  SPACE.g.visible = false; scene.add(SPACE.g);
  vid.addEventListener('ended', () => { if (SPACE.on) exitSpace() });
}
const SPACE_CUES = [[1.0, 10], [7.8, 11], [15.6, 12]];
function enterSpace() {
  if (SPACE.on) return; SPACE.on = true; SPACE.t = 0; SPACE.cue = 0; SPACE.phase = 'in';
  ambS && ambS.setVolume && ambS.setVolume(.08); play('whoosh', {vol: .7});
}
function spaceStep(dt) {
  if (!SPACE.on && SPACE.phase !== 'out') return; SPACE.t += dt; const fl = MET.flash.material;
  if (SPACE.phase === 'in') {   // white flash, then you are in space
    fl.color.set(0xffffff); fl.opacity = Math.min(1, SPACE.t / .5);
    if (SPACE.t > .55) { SPACE.phase = 'show'; SPACE.t = 0; W.visible = false; if (doorObj) doorObj.visible = false; SPACE.g.visible = true;
      const cam = guideCam(); const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())); SPACE.g.position.copy(cam.getWorldPosition(new THREE.Vector3()));
      SPACE.g.rotation.y = Math.atan2(-f.x, -f.z); SPACE.scr.position.y = -.3; vid.currentTime = 0; vid.play().catch(() => {}); SPACE.vt0 = performance.now(); if (mode === 'phone' && innerHeight > innerWidth) guideMsg('📱↔', T.turn) }
  } else if (SPACE.phase === 'show') {
    fl.opacity = Math.max(0, fl.opacity - dt * 1.5); SPACE.scr.material.opacity = Math.min(1, SPACE.t / 1.2); SPACE.stars.rotation.y += dt * .004;
    const vt = vid.currentTime || 0; while (SPACE.cue < SPACE_CUES.length && vt >= SPACE_CUES[SPACE.cue][0]) say(SPACE_CUES[SPACE.cue++][1]);
    if (!SPACE.boomed && vt > 14.9) { SPACE.boomed = true; play('boom', {vol: .55}); try { navigator.vibrate && navigator.vibrate(300) } catch (e) {} }
    if (SPACE.t > 40) exitSpace();   // safety if the video never ends
  } else if (SPACE.phase === 'out') {
    fl.opacity = Math.max(0, 1 - SPACE.t / 1.2); if (fl.opacity <= 0) SPACE.phase = '';
  }
}
function exitSpace() {
  if (SPACE.phase === 'out' || !SPACE.on) return; vid.pause(); SPACE.on = false; SPACE.phase = 'out'; SPACE.t = 0; guideMsg('', '');
  MET.flash.material.color.set(0xffffff); MET.flash.material.opacity = 1; SPACE.g.visible = false; W.visible = true; if (doorObj) doorObj.visible = true;
  ambS && ambS.setVolume && ambS.setVolume(.45); say(13); play('whoosh', {vol: .9}); look(() => MET.head.position.clone()); setTimeout(() => look(null), 4500);
}

// ---------- the story ----------
let story = null, mode = '', guideTarget = null, started = false;
const STEPS = [
  {t: 1, f: () => say(0)},
  {t: 9.5, f: () => { say(1); look(() => BR[0].pos.clone().setY(9)) }},
  {t: 20, f: () => { say(2); look(() => TRI[0].pos.clone().setY(1.5)) }},
  {t: 30, f: () => { say(3); look(() => PT[0].pos.clone()) }},
  {t: 39, f: () => { look(null); rexIn() }},
  {t: 41.5, f: () => { say(4); look(() => REX.pos.clone().setY(3)) }},
  {t: 60, f: () => { say(5); look(() => metPath(.05)); MET.on = true }},
  {t: 64.5, f: () => { look(null); say(9) }},
  {t: 66.5, f: () => enterSpace()},
];
function startStory() {
  if (started) return; started = true; story = {t: 0, i: 0}; if (TEST) $('skip').classList.remove('hide');
  ambS = play('amb', {vol: .55, loop: true});
}
function storyStep(dt) {
  if (!story) return; story.t += dt;
  while (story.i < STEPS.length && story.t >= STEPS[story.i].t) STEPS[story.i++].f();
}
function skipToMeteor() { if (!story) return; story.t = 59.5; while (story.i < STEPS.length && STEPS[story.i].t < 58) story.i++; if (REX.obj.visible === false) rexIn(true) }
function look(fn) { guideTarget = fn; if (!fn) { arrow.visible = false; $('guide').classList.add('hide') } }
function finish() {
  say(8);
  setTimeout(() => { $('end').classList.remove('hide'); if (renderer.xr.isPresenting) { /* in the headset: show the end text in front of you */ hud(T.sub[8]) } }, 4200);
}

// ---------- T-rex walks in, close, and roars ----------
let REX = null;
function rexIn(fast) {
  REX.obj.visible = true; REX.custom = null; REX.pos.copy(at(.50, fast ? 25 : 42)); REX.yaw = Math.atan2(-REX.pos.x, -REX.pos.z);
  REX.goTo(at(.50, 13), 2.6, 'Paso', 1.3); REX.arrive = () => { REX.yaw = Math.atan2(-REX.pos.x, -REX.pos.z); REX.once('Rugido', () => { REX.once('Olfatear', () => { REX.state = 'idle'; REX.t = 99 }) });
    setTimeout(() => play('rugido', {vol: 1, at3: REX.obj, ref: 14}), 350) };
}

// ---------- HUD in front of your eyes (arrow + text) for glasses and VR ----------
const arrowTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 10;
  x.fillStyle = '#ffd24a'; x.beginPath(); x.moveTo(30, 40); x.lineTo(150, 40); x.lineTo(150, 12); x.lineTo(230, 64); x.lineTo(150, 116); x.lineTo(150, 88); x.lineTo(30, 88); x.closePath(); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })();
const arrow = new THREE.Mesh(new THREE.PlaneGeometry(.22, .11), new THREE.MeshBasicMaterial({map: arrowTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false}));
arrow.renderOrder = 998; arrow.visible = false; camera.add(arrow);
const hudCanvas = document.createElement('canvas'); hudCanvas.width = 1024; hudCanvas.height = 256; const hudTex = new THREE.CanvasTexture(hudCanvas); hudTex.colorSpace = THREE.SRGBColorSpace;
const hudMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .3), new THREE.MeshBasicMaterial({map: hudTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false}));
hudMesh.position.set(0, -.42, -1.5); hudMesh.renderOrder = 997; hudMesh.visible = false; camera.add(hudMesh);
function hud(text) {
  const x = hudCanvas.getContext('2d'); x.clearRect(0, 0, 1024, 256); hudMesh.visible = !!text; if (!text) return;
  x.font = '600 44px system-ui,-apple-system,Roboto,sans-serif'; const words = text.split(' '); const lines = []; let l = '';
  for (const w of words) { if (x.measureText(l + ' ' + w).width > 940 && l) { lines.push(l); l = w } else l = l ? l + ' ' + w : w } lines.push(l);
  const h = lines.length * 56 + 30; x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.roundRect(20, 128 - h / 2, 984, h, 28); x.fill();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; lines.forEach((s, i) => x.fillText(s, 512, 128 - (lines.length - 1) * 28 + i * 56)); hudTex.needsUpdate = true;
}
function showSub(text, on) { const stereo = mode === 'card' || mode === 'vr'; if (stereo) hud(on ? text : ''); else { $('sub').textContent = text; $('sub').classList.toggle('on', !!on) } }
const _v = new THREE.Vector3();
function guideStep() {
  if (!guideTarget) return; const p = guideTarget(); if (!p) return;
  W.localToWorld(_v.copy(p)); guideCam().worldToLocal(_v); const ang = Math.atan2(Math.hypot(_v.x, _v.y), -_v.z);
  const show = ang > .42; arrow.visible = show; const stereo = mode === 'card' || mode === 'vr';
  if (show) { let a = Math.atan2(_v.y, _v.x); if (_v.z > 0 && Math.abs(_v.x) < .3 * Math.abs(_v.z)) a = _v.x >= 0 ? 0 : Math.PI;
    arrow.position.set(Math.cos(a) * .3, Math.sin(a) * .3 - .02, -1.2); arrow.rotation.z = a; arrow.scale.setScalar(1 + Math.sin(performance.now() / 160) * .08) }
  if (!stereo) { $('guide').classList.toggle('hide', !show); if (show) { $('gI').textContent = '👀'; $('gT').textContent = T.look } }
}

// ---------- looking around with the phone's motion sensor ----------
const ori = {on: false, a: 0, b: 0, g: 0, scr: 0, yaw0: null, drag: 0, dragV: 0};
addEventListener('deviceorientation', e => { if (e.alpha == null) return; ori.on = true; ori.a = e.alpha; ori.b = e.beta; ori.g = e.gamma });
const screenAngle = () => (screen.orientation && screen.orientation.angle) || window.orientation || 0;
const _e = new THREE.Euler(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(-Math.sqrt(.5), 0, 0, Math.sqrt(.5)), _z = new THREE.Vector3(0, 0, 1), _y = new THREE.Vector3(0, 1, 0), _qy = new THREE.Quaternion();
const D2R = Math.PI / 180;
function lookStep(dt) {
  if (ori.on) {
    _e.set(ori.b * D2R, ori.a * D2R, -ori.g * D2R, 'YXZ'); camera.quaternion.setFromEuler(_e); camera.quaternion.multiply(_q1); camera.quaternion.multiply(_q0.setFromAxisAngle(_z, -screenAngle() * D2R));
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); const yawNow = Math.atan2(fwd.x, -fwd.z);
    if (ori.yaw0 === null) ori.yaw0 = (U_START - .5) * Math.PI * 2 - yawNow;   // start facing the river and the brachiosaurs
    camera.quaternion.premultiply(_qy.setFromAxisAngle(_y, -(ori.yaw0 + ori.drag)));
  } else {
    camera.rotation.order = 'YXZ'; camera.rotation.y = -((U_START - .5) * Math.PI * 2) - ori.drag; camera.rotation.x = ori.pitch || 0;
  }
}
let dragging = null;
renderer.domElement.addEventListener('pointerdown', e => { dragging = [e.clientX, e.clientY] });
addEventListener('pointermove', e => { if (!dragging || (mode !== 'phone' && mode !== 'card')) return; const dx = e.clientX - dragging[0], dy = e.clientY - dragging[1]; dragging = [e.clientX, e.clientY];
  ori.drag -= dx * .005 * (camera.fov / 70); if (!ori.on) ori.pitch = Math.max(-1.2, Math.min(1.2, (ori.pitch || 0) - dy * .005)) });
addEventListener('pointerup', () => { dragging = null });

// ---------- build the world ----------
let BR = [], TRI = [], PT = [], ambS = null;
const texs = {};
async function build() {
  $('loadT').textContent = T.loading;
  const small = Math.min(screen.width, screen.height) < 500 && !/Quest|OculusBrowser/.test(navigator.userAgent) && renderer.capabilities.maxTextureSize < 8192;
  const P = [
    tex(small ? 'cielo_s.jpg' : 'cielo.jpg').then(t => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; uni.uPano.value = t }),
    tex('suelo.jpg').then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; uni.uTile.value = t }),
    tex('helecho.webp').then(t => texs.helecho = t), tex('cica.webp').then(t => texs.cica = t), tex('arbolhelecho.webp').then(t => texs.arbol = t), tex('roca.webp').then(t => texs.roca = t),
    tex('explosion.webp').then(t => texs.explosion = t), tex('polvo.webp').then(t => texs.polvo = t),
    glb('puerta.glb').then(g => texs.door = g),
  ];
  const names = ['braquiosaurio', 'diplodocus', 'argentinosaurio', 'triceratops', 'estegosaurio', 'parasaurolofus', 'anquilosaurio', 'tiranosaurio', 'compsognathus', 'pteranodon'];
  const G = {}; for (const n of names) P.push(glb(ROOT + n + '-ra/' + n + '.glb').then(g => G[n] = g));
  P.push(tex('estrellas.jpg').then(t => texs.stars = t));
  const S = {amb: 'snd/ambiente.mp3', whoosh: 'snd/meteoro.mp3', boom: 'snd/impacto.mp3', rugido: ROOT + 'tiranosaurio-ra/rugido.mp3', llamado: ROOT + 'braquiosaurio-ra/llamado.mp3',
    cresta: ROOT + 'parasaurolofus-ra/cresta.mp3', bramido: ROOT + 'triceratops-ra/bramido.mp3', bramido2: ROOT + 'estegosaurio-ra/bramido.mp3', chillido: ROOT + 'pteranodon-ra/chillido.mp3', pio: ROOT + 'compsognathus-ra/pio.mp3', bramido3: ROOT + 'anquilosaurio-ra/bramido.mp3'};
  for (const k in S) P.push(sndLoad(k, S[k]));
  for (let i = 0; i < T.sub.length; i++) P.push(sndLoad('v' + i, T.voice + i + '.mp3'));
  await Promise.all(P);

  scatterPlants(texs); buildMeteor(texs); buildSpace(texs);
  const ko = 7;
  if (G.braquiosaurio) BR = [new Dino(G.braquiosaurio, {home: at(.30, 55), radius: 14, speed: 1.0, idle: ['Quieta', 'Comer', 'Alcanzar'], call: 'llamado', keepOut: 30}),
    new Dino(G.braquiosaurio, {home: at(.335, 72), radius: 14, speed: 1.0, idle: ['Quieta', 'Comer', 'Llamado'], scale: .88, keepOut: 40})];
  if (G.diplodocus) new Dino(G.diplodocus, {home: at(.92, 60), radius: 16, speed: 1.1, idle: ['Quieta', 'Comer', 'Latigo'], keepOut: 35});
  if (G.argentinosaurio) new Dino(G.argentinosaurio, {home: at(.12, 115), radius: 18, speed: 2, idle: ['Quieta', 'Comer', 'Alcanzar'], keepOut: 80});
  if (G.triceratops) TRI = [new Dino(G.triceratops, {home: at(.40, 17), radius: 6, speed: .86, run: 'Trote', runSpeed: 2.4, idle: ['Comer', 'Quieta', 'Comer'], shadow: true, keepOut: ko}),
    new Dino(G.triceratops, {home: at(.44, 24), radius: 6, speed: .86, run: 'Trote', runSpeed: 2.4, idle: ['Comer', 'Quieta', 'Gola'], shadow: true, scale: .8, keepOut: ko})];
  if (G.estegosaurio) new Dino(G.estegosaurio, {home: at(.63, 13), radius: 5, speed: .55, idle: ['Comer', 'Quieta', 'Coletazo'], shadow: true, keepOut: ko});
  if (G.parasaurolofus) for (let i = 0; i < 3; i++) new Dino(G.parasaurolofus, {home: at(.86 + i * .025, 28 + i * 4), radius: 9, speed: .9, run: 'Corre', runSpeed: 4.5, idle: ['Quieta', 'Comer', 'Llamado'], shadow: i === 0, scale: i === 2 ? .7 : 1, keepOut: ko});
  if (G.anquilosaurio) new Dino(G.anquilosaurio, {home: at(.05, 15), radius: 5, speed: .7, idle: ['Quieta', 'Escarbar', 'Quieta'], shadow: true, keepOut: ko});
  if (G.compsognathus) for (let i = 0; i < 3; i++) new Dino(G.compsognathus, {home: at(.25 + i * .2, 5), radius: 4, speed: 3.2, walk: 'Corre', run: 'Corre', runSpeed: 4, idle: ['Quieta', 'Comer', 'Sacudir', 'Llamado'], pause: [2, 5], shadow: true, keepOut: 2.5, turn: 3});
  if (G.pteranodon) PT = [0, 1, 2].map(i => flyer(G.pteranodon, {center: at(.34 + i * .12, 18), r: 16 + i * 7, h: 22 + i * 6, w: (i % 2 ? -1 : 1) * (.17 - i * .02), a0: i * 2, scale: i === 2 ? .8 : 1}));
  if (G.tiranosaurio) { REX = new Dino(G.tiranosaurio, {home: at(.50, 13), radius: 1, speed: 1.9, run: 'Corre', runSpeed: 5.5, idle: ['Quieta', 'Olfatear'], shadow: true, keepOut: 10}); REX.obj.visible = false; REX.custom = () => {} }
  // dinosaurs call now and then, from where they are
  setInterval(() => { if (!started || MET.hit) return; const pick = [['llamado', BR[0], .7], ['cresta', DINOS.find(d => d.o.run === 'Corre' && d.o.speed === .9), .8], ['bramido', TRI[0], .7], ['bramido2', DINOS.find(d => d.o.idle[2] === 'Coletazo'), .7], ['chillido', PT[1], .5], ['bramido3', DINOS.find(d => d.o.idle[1] === 'Escarbar'), .7]][Math.floor(Math.random() * 6)];
    if (pick[1]) play(pick[0], {vol: pick[2], at3: pick[1].obj, ref: 10, rate: rnd(.9, 1.05)}) }, 7000);
  $('loadT').textContent = T.ready; $('load').classList.add('hide'); $('modes').classList.remove('hide');
  if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (ok) $('mVR').classList.remove('hide') }).catch(() => {});
  if (inApp) $('sNote').textContent = T.inApp;
}

// ---------- main loop ----------
const clock = new THREE.Clock(); let stereo = null;
function frame() {
  const dt = Math.min(.05, clock.getDelta());
  if (mode === 'phone' || mode === 'card') lookStep(dt);
  storyStep(dt); meteorStep(dt); for (const d of DINOS) d.update(dt);
  if (shake > 0) { shake *= .985; rig.rotation.set(rnd(-1, 1) * shake * (mode === 'vr' ? 0 : 1), 0, rnd(-1, 1) * shake * .5 * (mode === 'vr' ? 0 : 1)); }
  if (portal.on) portalStep();
  guideStep();
  if (mode === 'card') stereo.render(scene, camera); else renderer.render(scene, camera);
}
function goFull() { const el = document.documentElement; try { (el.requestFullscreen || el.webkitRequestFullscreen).call(el).catch(() => {}) } catch (e) {} }
async function gyroPermission() {
  try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); return r === 'granted' } } catch (e) { return false } return true;
}
function enterUI() { $('start').classList.add('hide'); $('ui').classList.remove('hide'); AC.resume(); unlockVideo() }
async function startPhone() {
  mode = 'phone'; const ok = await gyroPermission(); enterUI(); goFull(); rig.position.set(0, 1.3, 0);
  renderer.setAnimationLoop(frame); setTimeout(() => { if (!ori.on) { guideMsg('👆', T.gyroFail); setTimeout(() => { if (!guideTarget) guideMsg('', '') }, 5000) } }, 1500); startStory();
}
async function startCard() {
  mode = 'card'; await gyroPermission(); enterUI(); goFull(); try { screen.orientation.lock('landscape').catch(() => {}) } catch (e) {}
  rig.position.set(0, 1.3, 0); stereo = new StereoEffect(renderer); stereo.setEyeSeparation(.064); stereo.setSize(innerWidth, innerHeight); camera.fov = 80;
  $('divider').classList.remove('hide'); $('exit').style.opacity = .5;
  const chk = () => { const port = innerHeight > innerWidth; $('rotate').classList.toggle('hide', !port) }; chk(); addEventListener('resize', chk);
  renderer.setAnimationLoop(frame); setTimeout(startStory, 2500);
}
async function startVR() {
  mode = 'vr'; enterUI();
  const s = await navigator.xr.requestSession('immersive-vr', {optionalFeatures: ['local-floor', 'bounded-floor']}).catch(e => { $('sNote').textContent = T.vrFail; return null });
  if (!s) { $('start').classList.remove('hide'); return } renderer.xr.setReferenceSpaceType('local-floor'); await renderer.xr.setSession(s);
  rig.position.set(0, 0, 0); rig.rotation.y = -((U_START - .5) * Math.PI * 2); hudMesh.position.set(0, -.35, -1.4);
  s.addEventListener('end', () => location.reload()); renderer.setAnimationLoop(frame); setTimeout(startStory, 1500);
}

// ---------- the magic door (camera) ----------
const portal = {on: false, placed: false, inside: false, P: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3(), lastS: -1, plane: new THREE.Plane()};
const DOOR_W = 1.8;   // stone arch width (m); the opening is about 0.85 m wide and 2.2 m high
const HOLE = [[-.25, 0], [-.25, .66], [-.24, .70], [-.21, .745], [-.17, .78], [-.12, .80], [-.013, .812], [.1, .80], [.15, .78], [.19, .75], [.215, .71], [.225, .66], [.225, 0]];
let doorObj = null, occluder = null, reticle = null;
function makeDoor() {
  const g = new THREE.Group(); const Hd = DOOR_W * 1.5;
  if (texs.door) { const d = texs.door.scene; const b = new THREE.Box3().setFromObject(d), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const k = Hd / s.y; d.scale.setScalar(k); d.position.set(-c.x * k, -b.min.y * k, -c.z * k); d.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } }); g.add(d) }
  // magic shimmer at the edge of the opening
  const shape = new THREE.Shape(HOLE.map(([x, y]) => new THREE.Vector2(x * DOOR_W, y * Hd)));
  const big = new THREE.Shape([new THREE.Vector2(-40, -40), new THREE.Vector2(40, -40), new THREE.Vector2(40, 40), new THREE.Vector2(-40, 40)]); big.holes.push(new THREE.Path(HOLE.map(([x, y]) => new THREE.Vector2(x * DOOR_W * .97, y * Hd * .985))));
  occluder = new THREE.Mesh(new THREE.ShapeGeometry(big), new THREE.MeshBasicMaterial({colorWrite: false, side: THREE.DoubleSide}));
  occluder.renderOrder = -10; occluder.position.z = -.12; g.add(occluder);
  const rim = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({color: 0x9fe8ff, transparent: true, opacity: .0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));
  rim.position.z = -.1; g.add(rim); g.userData.rim = rim;
  return g;
}
function placeDoor(p, camPos) {
  if (portal.placed) return; portal.placed = true; reticle && (reticle.visible = false);
  const to = camPos.clone().sub(p).setY(0).normalize();   // door faces you
  portal.fwd.copy(to).negate(); portal.right.set(-portal.fwd.z, 0, portal.fwd.x); portal.P.copy(p);
  doorObj = makeDoor(); doorObj.position.copy(p); doorObj.rotation.y = Math.atan2(to.x, to.z); scene.add(doorObj);
  // the world sits behind the door, turned so through it you see the river and the giants
  const f = Math.atan2(portal.fwd.x, portal.fwd.z); W.rotation.y = f - Math.PI + (U_START - .5) * Math.PI * 2;
  W.position.copy(p).addScaledVector(portal.fwd, 2.2); W.position.y = p.y; W.visible = true;
  const cp = p.clone().addScaledVector(portal.fwd, .12); portal.plane.setFromNormalAndCoplanarPoint(portal.fwd, cp); clipWorld([portal.plane]);
  portal.lastS = portal.fwd.dot(camPos.clone().sub(cp)); guideMsg('🚶', T.walkIn); $('enter').classList.remove('hide');
  ambS = play('amb', {vol: .35, loop: true});
}
function clipWorld(planes) { W.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { m.clippingPlanes = planes; m.needsUpdate = true } }) }
function goInside() {
  if (portal.inside || !portal.placed) return; portal.inside = true; clipWorld(null); occluder.visible = false; $('enter').classList.add('hide'); guideMsg('', '');
  // the stone door stays behind you; the whole world now surrounds you
  started = true; story = {t: 0, i: 0}; if (TEST) $('skip').classList.remove('hide');
}
function portalStep() {
  const cam = camWorld(); if (!portal.placed) return;
  const t = performance.now() / 1000; if (doorObj) doorObj.userData.rim.material.opacity = portal.inside ? 0 : .07 + .05 * Math.sin(t * 3);
  if (portal.inside) return; const s = portal.fwd.dot(cam.clone().sub(portal.plane.coplanarPoint(new THREE.Vector3()))); const lat = Math.abs(portal.right.dot(cam.clone().sub(portal.P)));
  if (portal.lastS < 0 && s >= 0 && lat < DOOR_W * .6) goInside(); portal.lastS = s;
}
const _cw = new THREE.Vector3(); let xrCam = null;
const camWorld = () => { const c = xrCam || (renderer.xr.isPresenting ? renderer.xr.getCamera() : camera); return c.getWorldPosition(_cw).clone() };
let eight = false;
function guideMsg(i, t) { $('guide').classList.toggle('hide', !t); $('gI').textContent = i; $('gT').textContent = t }
function makeReticle() { const r = new THREE.Mesh(new THREE.RingGeometry(.22, .3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xffd24a, transparent: true, opacity: .9})); r.matrixAutoUpdate = false; r.visible = false; scene.add(r); return r }
async function startPortal() {
  if (inApp) { $('sNote').textContent = T.inApp; return }
  mode = 'portal'; W.visible = false; reticle = makeReticle(); portal.on = true;
  const ok = navigator.xr && await navigator.xr.isSessionSupported('immersive-ar').catch(() => false);
  if (!ok) return start8W();
  const s = await navigator.xr.requestSession('immersive-ar', {requiredFeatures: ['hit-test', 'local-floor'], optionalFeatures: ['dom-overlay'], domOverlay: {root: $('ui')}}).catch(e => { $('sNote').textContent = T.camFail; return null });
  if (!s) return; renderer.xr.setReferenceSpaceType('local-floor'); await renderer.xr.setSession(s); enterUI(); $('exit').onclick = () => s.end();
  const hs = await s.requestHitTestSource({space: await s.requestReferenceSpace('viewer')}); guideMsg('📱', T.floor); let seen = false;
  s.addEventListener('select', () => { if (!portal.placed && reticle.visible) placeDoor(new THREE.Vector3().setFromMatrixPosition(reticle.matrix), camWorld()) });
  s.addEventListener('end', () => location.reload());
  renderer.setAnimationLoop((t, fr) => { if (fr && !portal.placed) { const h = fr.getHitTestResults(hs); if (h.length) { reticle.visible = true; reticle.matrix.fromArray(h[0].getPose(renderer.xr.getReferenceSpace()).transform.matrix); if (!seen) { seen = true; guideMsg('👆', T.tapFloor) } } else reticle.visible = false } frame() });
}
function loadScript(src, attrs = {}) { return new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = src; sc.async = true; sc.crossOrigin = 'anonymous'; for (const k in attrs) sc.setAttribute(k, attrs[k]); sc.onload = res; sc.onerror = rej; document.head.appendChild(sc) }) }
async function start8W() {
  try { if (window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission(); await gyroPermission() } catch (e) {}
  $('sNote').textContent = T.camLoading;
  try { window.THREE = THREE; if (!window.XR8) { await loadScript(ROOT + 'ra-comun/xr/xr.js', {'data-preload-chunks': 'slam'}); if (!window.XR8) await new Promise(r => addEventListener('xrloaded', r, {once: true})) } await XR8.loadChunk('slam').catch(() => {}) }
  catch (e) { $('sNote').textContent = T.camFail; return }
  const cv = document.createElement('canvas'); Object.assign(cv.style, {position: 'fixed', inset: '0', width: '100vw', height: '100vh'}); document.body.insertBefore(cv, $('ui'));
  let last = 0, started8 = false; const tmo = setTimeout(() => { if (!started8) { try { XR8.stop() } catch (e) {} cv.remove(); $('sNote').textContent = T.camFail } }, 25000);
  XR8.XrController.configure({scale: 'absolute'});
  XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(), XR8.Threejs.pipelineModule(), XR8.XrController.pipelineModule(), {
    name: 'portal',
    onStart: () => { started8 = true; clearTimeout(tmo); const xs = XR8.Threejs.xrScene(); eight = true;
      for (const o of [...scene.children]) xs.scene.add(o); rig.remove(camera); xrCam = xs.camera; xs.camera.add(listener); xs.camera.add(MET.flash, arrow, hudMesh); if (!xs.camera.parent) xs.scene.add(xs.camera);
      xs.camera.near = .05; xs.camera.far = 2000; xs.camera.updateProjectionMatrix();
      const r = xs.renderer; r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.localClippingEnabled = true;
      xs.camera.position.set(0, 1.3, 0); XR8.XrController.updateCameraProjectionMatrix({origin: xs.camera.position, facing: xs.camera.quaternion});
      renderer.setAnimationLoop(null); renderer.domElement.style.display = 'none'; enterUI(); guideMsg('📱', T.floor); setTimeout(() => { if (!portal.placed) guideMsg('👆', T.tapFloor) }, 3500);
      cv.addEventListener('touchend', e => { if (portal.placed) return; const t = e.changedTouches[0]; const hits = XR8.XrController.hitTest(t.clientX / innerWidth, t.clientY / innerHeight, ['DETECTED_SURFACE', 'ESTIMATED_SURFACE']) || [];
        const h = hits[0] || (reticle.visible ? {position: new THREE.Vector3().setFromMatrixPosition(reticle.matrix)} : null); if (h) placeDoor(new THREE.Vector3(h.position.x, h.position.y, h.position.z), camWorld()) }, {passive: true});
      $('exit').onclick = () => { XR8.stop(); location.reload() } },
    onUpdate: () => { const now = performance.now(); const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
      if (!portal.placed) { const hits = XR8.XrController.hitTest(.5, .62, ['DETECTED_SURFACE', 'ESTIMATED_SURFACE']) || []; if (hits[0]) { const q = hits[0].position; reticle.matrix.makeTranslation(q.x, q.y, q.z); reticle.visible = true } }
      storyStep(dt); meteorStep(dt); for (const d of DINOS) d.update(dt); portalStep(); guideStep(); xrCam.rotation.z += 0 },
    onCameraStatusChange: ({status}) => { if (status === 'failed') { clearTimeout(tmo); $('sNote').textContent = T.camFail } },
  }]);
  try { XR8.run({canvas: cv, allowedDevices: XR8.XrConfig.device().ANY}) } catch (e) { clearTimeout(tmo); $('sNote').textContent = T.camFail }
}
// the arrow/guide need the right camera in the camera-portal mode
const guideCam = () => xrCam || (renderer.xr.isPresenting ? renderer.xr.getCamera() : camera);

// ---------- buttons ----------
$('mPhone').onclick = startPhone; $('mCard').onclick = startCard; $('mVR').onclick = startVR; $('mPortal').onclick = startPortal;
$('enter').onclick = goInside; $('skip').onclick = skipToMeteor; $('again').onclick = () => location.reload();
$('exit').onclick = () => { if (renderer.xr.isPresenting) renderer.xr.getSession().end(); else location.reload() };
addEventListener('resize', () => { if (eight) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); stereo && stereo.setSize(innerWidth, innerHeight) });
function sim(sec) { const n = Math.round(sec / .05); for (let i = 0; i < n; i++) { storyStep(.05); meteorStep(.05); for (const d of DINOS) d.update(.05) } lookStep(0); guideStep(); renderer.render(scene, camera) }
window.__P = {SPACE, vid, enterSpace, exitSpace, sim, stop: () => renderer.setAnimationLoop(null), scene, camera, W, DINOS, MET, uni, ori, renderer, story: () => story, setT: t => { if (story) story.t = t }, startStory, skipToMeteor, rexIn, frame, portal, placeDoor, goInside};
build();
