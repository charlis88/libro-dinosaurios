// Pteranodon en realidad aumentada: un reptil volador de 7 metros de alas que flota en el aire, vuela en círculos,
// se lanza en picada para atrapar el pez que pones en el piso, aletea fuerte (el teléfono vibra) y chilla.
import {RA, THREE, rnd, attach, detach} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=10';

let low = false, pt = null, ptG = null, busy = false, fl = null, fishTex = null, nextTrip = 18;
const say = t => ra.msg(t);
const H0 = 1.1;   // hovering height of its feet, metres

const ra = new RA({
  emoji: '🦅', title: 'Pteranodon de tamaño real', theName: 'al Pteranodon',
  intro: 'Pon un Pteranodon volando en un lugar grande: ¡sus alas medían como 7 metros! No era un dinosaurio: era un reptil volador.',
  placeText: '¡Listo! Toca el piso debajo de donde quieres que vuele el Pteranodon (lejos de ti: ¡es enorme!)',
  sounds: {call: 'chillido.mp3', flap: 'aleteo.mp3', gulp: 'trago.mp3', alas: '../ra-comun/snd/alas.mp3'},
  usdz: 'pteranodon.usdz', qlimg: 'pteranodon-ql.jpg',
  sizes: {'Tamaño real': 1, 'Tamaño cuarto': 0.3},
  realText: '🦅 ¡7 metros de punta a punta de las alas! Más que un carro grande.',
  viewDist: 11, viewH: 2.6, shadowSpan: 4, groundColor: 0xc9b48a, zoneR: 6,
  buttons: [
    {id: 'volar', label: '🕊️ Volar'}, {id: 'pez', label: '🐟 Pez'}, {id: 'aletear', label: '🪽 Aletear'}, {id: 'chillido', label: '📢 Chillido'},
  ],
  commands: [
    ['fly', ['vuela', 'volar', 'arriba', 'fly', 'up']],
    ['fish', ['pez', 'pescado', 'pesca', 'come', 'fish', 'eat']],
    ['wings', ['aletea', 'alas', 'aletear', 'flap', 'wings']],
    ['call', ['chilla', 'chillido', 'grita', 'llama', 'screech', 'call']],
  ],
  help: '<b>Dile al Pteranodon</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>🕊️ <b>vuela</b> / fly · 🐟 <b>pez</b> / fish · 🪽 <b>aletea</b> / flap<br>📢 <b>chilla</b> / screech · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 🐟 eliges el lugar: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, onFreeTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('pteranodon.glb').then(g => { ptG = g }),
  new THREE.TextureLoader().loadAsync('pez.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; fishTex = t })]);

function onPlace(p, yaw) {
  pt = ra.creature(ptG, {walkSpeed: 1.2, walk: 'Paso', turn: 1.2, accel: .8, wander: 0, nose: 2, rad: 3, ds: 4, once: ['Picada', 'Chillido', 'Comer']});
  pt.pos.copy(p); pt.yaw = yaw; pt.home = p.clone(); ra.world.add(pt.obj); pt.to('Quieta', 0); pt.free = false; pt.hold('Quieta');
  pt.obj.rotation.order = 'YXZ'; pt.custom = flyStep; pt.freeFly = true; pt.yOff = H0;
  ra.play('call', .8);
  say('🦅 ¡Un Pteranodon! Mira sus alas de piel y la cresta larga de su cabeza. Toca "Volar" o "Pez".');
}
const take = () => { busy = ra.busy = true };
const free = () => { busy = ra.busy = false; nextTrip = rnd(20, 32) };

// ---------- flight: steer towards waypoints (x, height, z) ----------
function flyTo(pts, done, o = {}) { fl = Object.assign({pts, i: 0, done, speed: 3.2, climb: 1.2, h: pt.yOff, pitch: 0}, o, fl ? {h: fl.h} : {}); pt.set('flying') }
function circle(c, r, h, n, then) {
  const a0 = Math.atan2(pt.pos.x - c.x, pt.pos.z - c.z), dir = Math.random() < .5 ? 1 : -1, pts = [];
  for (let i = 1; i <= n; i++) { const a = a0 + dir * i * Math.PI * 2 / 8; pts.push(new THREE.Vector3(c.x + Math.sin(a) * r, h + Math.sin(i) * .3, c.z + Math.cos(a) * r)) }
  flyTo(pts, then);
}
function hover(p, then) { low = false; flyTo([p.clone().setY(H0)], () => { pt.obj.rotation.x = 0; pt.obj.rotation.z = 0; pt.hold('Quieta'); then && then() }, {climb: .9}) }
function flyStep(dt) {
  if (!fl || !(dt > 0)) { if (!fl && pt && !low) { pt.yOff += (H0 + Math.sin(performance.now() / 700) * .08 - pt.yOff) * Math.min(1, dt * 2) } return }
  const t = fl.pts[fl.i]; const dx = t.x - pt.pos.x, dz = t.z - pt.pos.z, dh = Math.hypot(dx, dz);
  const want = Math.atan2(dx, dz); let dy = ((want - pt.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  const turnRate = fl.dive ? 3 : 1.1; pt.yaw += Math.max(-turnRate * dt, Math.min(turnRate * dt, dy));
  const sp = fl.dive ? fl.speed : fl.speed * (Math.abs(dy) > 1 ? .55 : 1);
  let step = Math.min(sp * dt, dh); if (fl.dive) { const tot = Math.hypot(dh, fl.h - t.y); step = Math.min(sp * dt, tot) }
  const vh = fl.dive ? step * dh / Math.max(1e-4, Math.hypot(dh, fl.h - t.y)) : step;
  if (fl.dive || dh < 3) { if (dh > 1e-4) { pt.pos.x += dx / dh * vh; pt.pos.z += dz / dh * vh } } else if (Math.abs(dy) < 1.4 || dh < .6) ra.stepMove(pt, Math.sin(pt.yaw) * vh, Math.cos(pt.yaw) * vh);
  const vy = fl.dive ? -step * (fl.h - t.y) / Math.max(1e-4, Math.hypot(dh, fl.h - t.y)) : Math.max(-fl.climb * dt, Math.min(fl.climb * dt, t.y - fl.h));
  fl.h = Math.max(0, fl.h + vy); pt.yOff = fl.h;
  const pitch = fl.dive ? Math.atan2(fl.h - t.y, Math.max(dh, .01)) * .7 : -Math.atan2(vy / dt, sp) * .6; fl.pitch += (pitch - fl.pitch) * Math.min(1, dt * 4);
  pt.obj.rotation.x = fl.pitch; pt.obj.rotation.z = fl.dive ? 0 : -Math.max(-.5, Math.min(.5, dy)) * .7;
  if (fl.dive) pt.to('Picada', .3);
  else pt.to(vy > .004 || Math.abs(dy) > .7 ? 'Paso' : (Math.sin(performance.now() / 1800) > -.2 ? 'Planeo' : 'Paso'), .5);
  if (dh < (fl.dive ? .1 : .5) && Math.abs(fl.h - t.y) < (fl.dive ? .1 : .4)) { fl.i++; if (fl.i >= fl.pts.length) { const d = fl.done; pt.obj.rotation.z = 0; fl = null; d && d() } }
}

// ---------- buttons ----------
function flyAround() {
  if (busy) return; take(); const c = ra.zoneCenter ? ra.zoneCenter() : pt.home;
  say('🕊️ ¡A volar! Casi no aletea: abre sus alas y planea con el viento, como las gaviotas.'); ra.play('call', .6);
  circle(c, 4.5, 3.2, 12, () => hover(c, () => { free(); say('🦅 Sus huesos eran huecos y livianos: por eso un animal tan grande podía volar.') }));
}
function makeFish() {
  const m = new THREE.MeshStandardMaterial({map: fishTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .3, metalness: .2});
  const g = new THREE.Group(), q = new THREE.Mesh(new THREE.PlaneGeometry(.45, .45 * fishTex.image.height / fishTex.image.width), m); q.rotation.x = -Math.PI / 2; q.position.y = .03; q.castShadow = true; g.add(q); return g;
}
function fishAt(p) {
  if (busy) return; take(); const f = makeFish(); f.position.copy(p).setY(0); f.rotation.y = rnd(0, 6.28); ra.world.add(f);
  say('🐟 ¡Un pez! Mira cómo lo busca desde el aire… ¡y se lanza en picada!');
  const away = pt.pos.clone().sub(p).setY(0); if (away.length() < 1) away.set(1, 0, 0); away.normalize();
  const high = p.clone().addScaledVector(away, 5).setY(3.4);
  flyTo([high], () => {
    ra.play('call', .9);
    // the beak tip is ~2 m ahead of the body and ~1 m above the feet: aim the body so the beak reaches the fish
    const aim = p.clone().addScaledVector(away, 1.7).setY(0);
    flyTo([aim], () => {
      let tk = null; low = true; ra.play('gulp', .4);
      pt.act('Comer', 3, () => { if (tk) detach(ra, tk); ra.world.remove(f); hover(pt.pos.clone(), free); say('😋 ¡Se lo tragó entero! No tenía dientes: era como un pelícano gigante.') },
        [[.3, () => { f.children[0].rotation.set(0, 0, Math.PI / 2); tk = attach(ra, f, pt, 'nose', new THREE.Vector3(0, -.05, -.25)) }], [1.6, () => ra.play('gulp', 1)]], .2);
    }, {dive: true, speed: 6});
  }, {climb: 1.4});
}
function flapHard() {
  if (busy) return; take(); let n = 0;
  pt.act('Paso', 3.6, () => { pt.hold('Quieta'); free() }, [0, .6, 1.2, 1.8, 2.4, 3].map(t => [t, () => { ra.play('flap', 1, rnd(.85, 1)); try { navigator.vibrate && navigator.vibrate(70) } catch (e) {} }]), .2);
  say('🪽 ¡Fuuush! ¿Sientes el viento? Cada aletazo movía muchísimo aire.');
}
function screech() { if (busy && pt.state !== 'idle' && pt.state !== 'hold') { ra.play('call', 1); return }
  pt.act('Chillido', 2.4, () => pt.hold('Quieta'), [[.3, () => ra.play('call', 1)]]); say('📢 ¡Iiiiiaaa! Los científicos creen que su cresta le servía para lucirse y para guiarse en el aire.') }

function onFreeTap(p) { if (pt && !busy) { const l = pt.obj.worldToLocal(ra.world.localToWorld(p.clone())); if (Math.hypot(l.x, l.z) < 2) return flapHard() } }
function update(dt) {
  if (pt) { if (pt.curName === 'Paso' || pt.curName === 'Quieta') ra.playLoop('alas', pt.curName === 'Paso' ? .8 : .45, .7); else ra.stop('alas') }
  if (!pt || busy || !pt.freeFly) return;
  if ((nextTrip -= dt) < 0) flyAround();
}
function onButton(id) {
  if (id === 'chillido') return screech();
  if (busy) { say('🦅 Espera, está ocupado…'); return }
  if (id === 'volar') flyAround(); else if (id === 'pez') ra.ask('pez', 'Toca el piso donde quieres poner el pez'); else if (id === 'aletear') flapHard();
}
function onTap(id, p) { if (id === 'pez') fishAt(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return screech();
  if (busy && c !== 'stay') { say('🦅 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { take(); const cp = ra.camFloorPos(); const d = pt.pos.clone().sub(cp).setY(0); if (d.length() < .1) d.set(0, 0, 1); d.normalize(); say('🐾 ¡Te escuchó! Viene volando hacia ti.');
      hover(cp.clone().addScaledVector(d, 6), () => { pt.turnTo(cp, () => { pt.hold('Quieta'); free() }); say('🦅 ¡Aquí está! Mira su pico largo y puntiagudo: ¡sin un solo diente!') }); break }
    case 'stay': pt.freeFly = false; pt.hold('Quieta'); say('🧍 Se queda flotando quieto. ¡Camina debajo de sus alas!'); break;
    case 'free': pt.freeFly = true; nextTrip = 3; say('🌿 ¡Libre! De vez en cuando dará una vuelta volando.'); break;
    case 'fly': case 'run': case 'jump': flyAround(); break;
    case 'wings': flapHard(); break;
    case 'sit': case 'lie': say('🦅 En el suelo caminaba en cuatro patas, apoyado en sus alas dobladas.'); break;
    case 'fish': case 'eat': ra.ask('pez', 'Toca el piso donde quieres poner el pez'); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Pteranodon", "shake": null, "call": "Chillido", "callSnd": "call", "labels": {"alas": "Alas"}});
