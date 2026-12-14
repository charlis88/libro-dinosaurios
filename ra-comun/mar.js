// Underwater feel for sea animals floating in the room: rising bubbles, swaying light rays from above,
// an optional deep-blue "sea" dome, and a small school of fish that swims around a point.
import * as THREE from 'three';
const rnd = (a, b) => a + Math.random() * (b - a);

function bubbleTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 10, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,0.05)'); r.addColorStop(.75, 'rgba(220,245,255,0.35)'); r.addColorStop(.9, 'rgba(255,255,255,0.95)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(24, 22, 5, 0, 7); g.fill();
  return new THREE.CanvasTexture(c);
}
export function sea(ra, o = {}) {
  const R = o.radius ?? 1.2, Ht = o.height ?? 2.2, N = o.bubbles ?? 140;
  const root = new THREE.Group(); ra.world.add(root);
  // bubbles
  const pos = new Float32Array(N * 3), sp = [];
  for (let i = 0; i < N; i++) { const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * R; pos.set([Math.sin(a) * d, rnd(0, Ht), Math.cos(a) * d], i * 3); sp.push(rnd(.12, .3)) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const bubbles = new THREE.Points(geo, new THREE.PointsMaterial({map: bubbleTex(), size: o.bubbleSize ?? .025, transparent: true, depthWrite: false, sizeAttenuation: true}));
  bubbles.frustumCulled = false; root.add(bubbles);
  // light rays: soft additive cones coming down from above
  const rays = new THREE.Group(); root.add(rays);
  const rm = new THREE.MeshBasicMaterial({color: 0xbfe9ff, transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.05, rnd(.25, .4), Ht * 1.3, 16, 1, true), rm); r.position.set(rnd(-R, R) * .7, Ht * .62, rnd(-R, R) * .7); r.rotation.z = rnd(-.25, .25); r.userData.ph = rnd(0, 6.28); rays.add(r) }
  let dome = null, t = 0;
  const S = {
    root,
    center(p) { root.position.set(p.x, 0, p.z) },
    deep(on) {   // deep blue sea all around (the camera picture is tinted by a translucent dome)
      if (on && !dome) { dome = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({color: 0x06304f, transparent: true, opacity: .55, side: THREE.BackSide, depthWrite: false})); dome.renderOrder = -10; ra.scene.add(dome) }
      if (!on && dome) { ra.scene.remove(dome); dome = null }
      return !!dome;
    },
    update(dt) {
      t += dt; const a = geo.attributes.position;
      for (let i = 0; i < N; i++) { let y = a.array[i * 3 + 1] + sp[i] * dt; if (y > Ht) y = 0; a.array[i * 3 + 1] = y; a.array[i * 3] += Math.sin(t * 2 + i) * .0015 }
      a.needsUpdate = true;
      rays.children.forEach(r => { r.material.opacity = .05 + .03 * Math.sin(t * .7 + r.userData.ph); r.rotation.z = .2 * Math.sin(t * .15 + r.userData.ph) });
      if (dome) dome.position.copy(ra.camera.position);
    },
  };
  return S;
}

// a school of small fish swimming in loops around a moving point; s.hide(fnPoint) sends them to hide close to a point
export function school(ra, fishGltf, n = 7, len = .07) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const f = ra.prop(fishGltf, false); const b = new THREE.Box3().setFromObject(f); const L = b.max.z - b.min.z; f.scale.multiplyScalar(len / L * rnd(.8, 1.15));
    const g = new THREE.Group(); f.position.y = -(b.min.y + b.max.y) / 2 * f.scale.y; g.add(f); g.rotation.order = 'YXZ';
    g.userData = {ph: rnd(0, 6.28), r: rnd(.25, .5), h: rnd(-.15, .15), sp: rnd(.5, .8) * (i % 2 ? 1 : -1) * .6, off: new THREE.Vector3(rnd(-.12, .12), rnd(-.25, .05), rnd(-.12, .12)), wig: rnd(0, 6)};
    g.visible = false; ra.world.add(g); list.push(g);
  }
  let center = () => new THREE.Vector3(), hideAt = null, t = 0;
  const S = {
    list, on: false,
    show(fnCenter) { center = fnCenter; S.on = true; list.forEach(g => { g.visible = true; const c = center(); g.position.copy(c).add(new THREE.Vector3(rnd(-1, 1), rnd(-.2, .2), rnd(-1, 1))) }) },
    hide(fnPoint) { hideAt = fnPoint },
    release() { hideAt = null },
    remove() { list.forEach(g => ra.world.remove(g)); S.on = false },
    update(dt) {
      if (!S.on || !(dt > 0)) return; t += dt; const c = center();
      for (const g of list) {
        const u = g.userData; let tgt;
        if (hideAt) { const p = hideAt(); tgt = p.clone().add(u.off).add(new THREE.Vector3(Math.sin(t * 1.3 + u.ph) * .03, Math.sin(t + u.ph) * .02, Math.cos(t * 1.1 + u.ph) * .03)) }
        else { u.ph += u.sp * dt; tgt = c.clone().add(new THREE.Vector3(Math.sin(u.ph) * u.r, u.h + .05 * Math.sin(t * .7 + u.ph * 2), Math.cos(u.ph) * u.r)) }
        const d = tgt.sub(g.position); const L = d.length(); const v = Math.min(L, (hideAt ? .35 : .3) * dt * (L > .3 ? 2 : 1));
        if (L > 1e-4) { g.position.addScaledVector(d, v / L); const yaw = Math.atan2(d.x, d.z); g.rotation.y += (((yaw - g.rotation.y + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * Math.min(1, dt * 5) }
        g.children[0].rotation.y = Math.sin(t * 9 + u.wig) * .25;   // tail wiggle (whole fish sways)
      }
    },
  };
  return S;
}
