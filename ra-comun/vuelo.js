// Free 3D flight for small flyers/swimmers (hummingbird, bat, moth, jellyfish, fish…).
// The creature's height is c.yOff (world-local units). The page calls F.update(dt) from c.custom.
import * as THREE from 'three';
const rnd = (a, b) => a + Math.random() * (b - a);
const wrap = a => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;

export function flyer(ra, c, o = {}) {
  const F = {c, tgt: null, then: null, vel: new THREE.Vector3(), face: null, back: false, t: 0,
    speed: o.speed ?? .5, accel: o.accel ?? 3, turn: o.turn ?? 4, minY: o.minY ?? 0, near: o.near ?? .02, bank: o.bank ?? 0, pitch: o.pitch ?? 0};
  // fly to p (x, height, z); opt: speed, face (point to look at while moving), back (look opposite to motion), near
  F.to = (p, then, opt = {}) => { F.tgt = p.clone(); F.then = then || null; F.face = opt.face || null; F.back = !!opt.back; F.sp = opt.speed ?? F.speed; F.nr = opt.near ?? F.near; return F };
  F.stop = () => { F.tgt = null; F.then = null; F.face = null; F.back = false };
  F.pos = () => new THREE.Vector3(c.pos.x, c.yOff, c.pos.z);
  // a random point in the play zone (or around home), at a height between h0 and h1 (room metres)
  F.randomPoint = (h0, h1, r = 1.2) => {
    const k = ra.k || 1; let p;
    if (ra.zone && ra.zone.length >= 3) p = ra.randomInZone(c.pos, .3);
    else { const h = c.home || ra.home || c.pos; const a = rnd(0, 6.28), d = rnd(.2, 1) * r / k; p = h.clone().add(new THREE.Vector3(Math.sin(a) * d, 0, Math.cos(a) * d)) }
    p.y = rnd(h0, h1) / k; return p;
  };
  F.update = dt => {
    if (!(dt > 0)) return; F.t += dt;
    const p = F.pos(), want = new THREE.Vector3();
    if (F.tgt) {
      const d = F.tgt.clone().sub(p), L = d.length();
      if (L < F.nr) { const f = F.then; F.tgt = null; F.then = null; F.vel.multiplyScalar(.3); f && f() }
      else want.copy(d).multiplyScalar(Math.min(F.sp, L * 2.2) / L);
    }
    F.vel.lerp(want, Math.min(1, dt * F.accel));
    if (Math.hypot(F.vel.x, F.vel.z) > 1e-5) { const y0 = c.yaw; ra.stepMove(c, F.vel.x * dt, F.vel.z * dt); c.yaw = y0 }
    c.yOff = Math.max(F.minY, c.yOff + F.vel.y * dt);
    const hs = Math.hypot(F.vel.x, F.vel.z); let wy = c.yaw;
    if (F.face) wy = Math.atan2(F.face.x - c.pos.x, F.face.z - c.pos.z);
    else if (hs > .05 * F.speed) wy = Math.atan2(F.vel.x, F.vel.z) + (F.back ? Math.PI : 0);
    const dy = wrap(wy - c.yaw); c.yaw += dy * Math.min(1, dt * F.turn);
    if (F.bank) c.obj.rotation.z = THREE.MathUtils.lerp(c.obj.rotation.z, -Math.max(-.5, Math.min(.5, dy)) * F.bank, Math.min(1, dt * 4));
    if (F.pitch) c.obj.rotation.x = THREE.MathUtils.lerp(c.obj.rotation.x, -Math.atan2(F.vel.y, Math.max(hs, .05)) * F.pitch, Math.min(1, dt * 4));
  };
  F.moving = () => !!F.tgt;
  F.speedNow = () => F.vel.length();
  c.obj.rotation.order = 'YXZ'; return F;
}

// "sonar"/pulse rings that grow and fade (bat echo, jellyfish pulse…)
export function rings(ra, color = 0x9fe8ff) {
  const list = [];
  const R = {
    emit(pos, dir, n = 3, size = .25, life = .9) {
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(new THREE.TorusGeometry(1, .04, 6, 32), new THREE.MeshBasicMaterial({color, transparent: true, opacity: .8, depthWrite: false}));
        m.position.copy(pos); if (dir) m.lookAt(pos.clone().add(dir)); m.scale.setScalar(.001); m.visible = false;
        m.userData = {t: -i * .16, life, size, dir: dir ? dir.clone().normalize() : null, p0: pos.clone()}; ra.world.add(m); list.push(m);
      }
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const m = list[i], u = m.userData; u.t += dt; if (u.t < 0) continue; m.visible = true; const k = u.t / u.life;
        m.scale.setScalar(u.size * (.15 + k)); m.material.opacity = .8 * (1 - k);
        if (u.dir) m.position.copy(u.p0).addScaledVector(u.dir, u.size * 2.2 * k);
        if (k >= 1) { ra.world.remove(m); m.geometry.dispose(); m.material.dispose(); list.splice(i, 1) }
      }
    },
  };
  return R;
}
