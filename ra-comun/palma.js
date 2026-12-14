// "¡A tu mano!": un animal pequeño salta (o vuela) a la palma abierta del niño y se queda encima mientras la cámara ve la mano.
// Usa ra-comun/mano.js (MediaPipe). Llamar justo después de crear el RA (antes de abrir la cámara):
//   const P = palmMode(ra, {who: () => animal, K: 1.3, fly: false, onClip: 'Quieta', moveClip: 'Paso', txt: {...}});
//   botón: P.toggle()   ·   P.active / P.onHand
// txt (los textos los pone la página, para que se traduzcan con ella): start, seen, jump, on, off, fail, stop
import * as THREE from 'three';
import {Hands} from './mano.js';

export function palmMode(ra, o) {
  const M = {active: false, onHand: false, hands: null, arc: null, lost: 0, seenT: 0, saved: null, told: {}};
  const say = t => t && ra.msg(t);
  const v = x => typeof x === 'function' ? x() : x;   // options may be functions (e.g. caterpillar now, butterfly later)
  ra.cfg.cameraAccess = true;   // Android: lets us read the camera image (asked only when the AR starts)
  const a0 = ra.cfg.afterXRFrame, p0 = ra.cfg.onCameraPixels;
  ra.cfg.afterXRFrame = (f, r) => { a0 && a0(f, r); if (M.active && M.hands) M.hands.xrFrame(f, r) };
  ra.cfg.onCameraPixels = c => { p0 && p0(c); if (M.active && M.hands) M.hands.pixels8(c) };
  ra.tickers.push(dt => M.update(dt));
  const scaleTo = (k, c) => {   // like ra.setScale, but keeps the FLOOR spot under the animal fixed (flyers hover high: anchoring the body would lift the floor)
    const w = ra.world, before = w.localToWorld(c.pos.clone()); ra.k = k; w.scale.setScalar(k); w.updateMatrixWorld(true);
    w.position.add(before.sub(w.localToWorld(c.pos.clone()))); w.updateMatrixWorld(true) };

  const palm = info => {   // world-local point on the palm + a yaw that shows the animal's side to the child
    const lc = ra.world.worldToLocal(info.point.clone()); const cam = ra.camFloorPos();
    return {p: lc, yaw: Math.atan2(cam.x - lc.x, cam.z - lc.z) + .5, open: info.open};
  };
  // arc from where the animal is to (p, y): a hop, or a short flight for birds/butterflies
  const arcTo = (p, y, dur, then) => { const c = o.who(); M.arc = {t: 0, dur, from: c.pos.clone(), fy: c.yOff, p: p.clone(), y, then, h: v(o.fly) ? .05 : .04 * (o.K || 1)} };

  M.toggle = () => M.active ? M.stop() : M.start();
  M.start = () => {
    const c = o.who(); if (!c || !ra.placed) return; M.active = true; M.told = {}; M.seenT = 0;
    M.saved = {k: ra.k, sc: c.obj.scale.clone(), occ: ra.cfg.occlusion, free: c.free, home: c.pos.clone(), y: c.yOff};
    ra.cfg.occlusion = false;   // real depth would hide the animal behind the hand
    if (ra.k !== (o.real ?? 1)) scaleTo(o.real ?? 1, c);
    c.obj.scale.multiplyScalar(o.K || 1);
    if (!M.hands) { M.hands = new Hands(ra, {style: 'sparkle'}); window.__hands = M.hands;
      M.hands.ready.then(ok => { if (M.active) say(ok ? o.txt.start : o.txt.fail) }) } else { M.hands.cv.style.display = ''; say(o.txt.start) }
    if (o.onStart) o.onStart();
  };
  M.stop = () => {
    const c = o.who(); M.active = false; M.arc = null; if (M.hands) M.hands.cv.style.display = 'none';
    if (c && M.saved) { if (M.onHand || c.riding) { c.pos.copy(M.saved.home); c.yOff = M.saved.y } c.riding = false; M.onHand = false;
      c.obj.scale.copy(M.saved.sc); c.obj.rotation.x = 0; c.free = M.saved.free; c.idle() }
    if (M.saved) { ra.cfg.occlusion = M.saved.occ; if (ra.k !== M.saved.k) scaleTo(M.saved.k, c || {pos: new THREE.Vector3()}) }
    say(o.txt.stop); if (o.onStop) o.onStop();
  };
  const getOff = () => { const c = o.who(); M.onHand = false;
    if (o.onClosed) o.onClosed(false);
    arcTo(M.saved.home, M.saved.y, 1, () => { c.riding = false; c.free = M.saved.free; c.idle(); if (o.onOff) o.onOff() }); say(o.txt.off) };

  M.update = dt => {
    if (!M.active || !M.hands) return;
    const c = o.who(); if (!c) return;
    const info = M.hands.update(dt), pose = info && M.hands.visible ? palm(info) : null;
    if (pose) { M.lost = 0; M.seenT += dt } else { M.lost += dt; M.seenT = 0 }
    if (pose && !M.told.seen && !M.onHand && !M.arc) { M.told.seen = 1; say(o.txt.seen) }
    // flying / hopping along an arc
    if (M.arc) { const A = M.arc; A.t += dt; const u = Math.min(1, A.t / A.dur), e = u * u * (3 - 2 * u);
      if (pose && M.onHand) { A.p.copy(pose.p); A.y = pose.p.y }   // the hand may move while it jumps
      c.pos.copy(A.from).lerp(A.p.clone().setY(A.from.y), e); c.yOff = A.fy + (A.y - A.fy) * e + Math.sin(Math.PI * u) * A.h;
      const dx = A.p.x - A.from.x, dz = A.p.z - A.from.z; if (Math.hypot(dx, dz) > .01 && u < .85) c.yaw = Math.atan2(dx, dz);
      if (u >= 1) { M.arc = null; A.then && A.then() } return }
    if (!M.onHand) {
      // an open hand held still for a moment: the animal jumps on
      if (pose && pose.open > 1.35 && M.seenT > .8) { const d = Math.hypot(pose.p.x - c.pos.x, pose.p.z - c.pos.z);
        if (d < (v(o.reach) ?? 1.2)) { M.onHand = true; c.riding = true; c.free = false; c.set('riding'); c.to(v(o.jumpClip) || v(o.moveClip) || v(o.onClip), .2, o.jumpTs || 1); if (o.onJump) o.onJump();
          say(o.txt.jump); arcTo(pose.p, pose.p.y, v(o.fly) ? 1.4 : .9, () => { c.to(v(o.onClip), .3, o.onTs || 1); say(o.txt.on); if (o.onLand) o.onLand() }) }
        else if (!M.told.far) { M.told.far = 1; say(o.txt.far) } }
      return }
    // riding the palm
    if (pose) {
      c.pos.lerp(new THREE.Vector3(pose.p.x, c.pos.y, pose.p.z), Math.min(1, dt * 12)); c.yOff += (pose.p.y - c.yOff) * Math.min(1, dt * 12);
      let dy = pose.yaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * Math.min(1, dt * 3);
      if (o.onClosed) o.onClosed(pose.open < 1.25);
    } else if (M.lost > 1.0) getOff();
  };
  return M;
}
// test hook (no camera): run the hand detector on a picture
window.__palmImg = async url => { const H = window.__hands; if (!H) return 'no hands'; const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * im.height / im.width);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const id = c.getContext('2d').getImageData(0, 0, c.width, c.height); await H.ready;
  const s = Math.max(innerWidth / c.width, innerHeight / c.height), ox = (c.width * s - innerWidth) / 2, oy = (c.height * s - innerHeight) / 2;
  H.detect(id, (x, y) => [x * c.width * s - ox, y * c.height * s - oy]); return H.visible };
