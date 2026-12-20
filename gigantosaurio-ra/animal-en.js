// Gigantosaurio en realidad aumentada: se compara con un Tiranosaurio que aparece a su lado, bebe la lluvia mirando al cielo,
// se acerca a mostrarte sus dientes (el teléfono vibra), come carne y ruge.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=10';

let gi = null, giG = null, rexG = null, rex = null, meatG = null, busy = false;
const say = t => ra.msg(t);
const NOSE = 6.4;

const ra = new RA({
  emoji: '🦖', title: 'Real-size Giganotosaurus', theName: 'the Giganotosaurus',
  intro: 'Go outside and put a Giganotosaurus there: 13 metres, one of the biggest meat-eaters! Put a T. rex next to it to compare.',
  placeText: 'Ready! Tap the floor where you want the Giganotosaurus to appear (far from you)',
  sounds: {call: 'rugido.mp3', rex: '../tiranosaurio-ra/rugido.mp3', bite: '../tiranosaurio-ra/mordida.mp3', gulp: '../tiranosaurio-ra/trago.mp3', step1: '../tiranosaurio-ra/pisada1.mp3', step2: '../tiranosaurio-ra/pisada2.mp3', rain: '../ra-comun/snd/ducha.mp3', drink: '../ra-comun/snd/beber.mp3'},
  usdz: 'gigantosaurio.usdz', qlimg: 'gigantosaurio-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.2},
  realText: '🦖 13 metres long! Longer than a bus.',
  viewDist: 17, viewH: 2, shadowSpan: 5, groundColor: 0x9a6a4a, zoneR: 9,
  buttons: [{id: 'trex', label: '🦖 T. rex'}, {id: 'lluvia', label: '🌧️ Rain'}, {id: 'dientes', label: '🦷 Teeth'}, {id: 'carne', label: '🍖 Meat'}, {id: 'rugido', label: '📢 Roar'}],
  commands: [
    ['trex', ['tiranosaurio', 't-rex', 'trex', 'rex', 'compara', 'compare']],
    ['rain', ['lluvia', 'llueve', 'agua', 'bebe', 'rain', 'water', 'drink']],
    ['teeth', ['dientes', 'diente', 'boca', 'teeth', 'mouth']],
    ['meat', ['carne', 'comida', 'come', 'meat', 'food', 'eat']],
    ['call', ['ruge', 'rugido', 'llama', 'call', 'roar']],
  ],
  help: '<b>Tell the Giganotosaurus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>🦖 <b>t-rex</b> / tiranosaurio · 🌧️ <b>rain</b> / lluvia · 🦷 <b>teeth</b> / dientes<br>🍖 <b>meat</b> / carne · 📢 <b>roar</b> / ruge · 🏃 <b>run</b> / corre · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 🦖 and 🍖 you choose the place: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('gigantosaurio.glb').then(g => { giG = g }), ra.load('../tiranosaurio-ra/tiranosaurio.glb').then(g => { rexG = g }), ra.load('../tiranosaurio-ra/carne.glb').then(g => { meatG = g })]);

function onPlace(p, yaw) {
  gi = ra.creature(giG, {walkSpeed: 1.6, run: 'Corre', runSpeed: 6, turn: 1.3, accel: 1.4, wander: 5, nose: NOSE, rad: 2, ds: 4, once: ['Mordida', 'Sacudir', 'Rugido']});
  gi.pos.copy(p); gi.yaw = yaw; gi.home = p.clone(); ra.world.add(gi.obj); gi.to('Quieta', 0); gi.sp = 0;
  ra.play('call', .8);
  say('🦖 A Giganotosaurus! Look at its long head and its teeth. Tap 🦖 T. rex to compare.');
}
const rest = () => { gi.idle(); gi.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; gi.free = true };
const take = () => { busy = ra.busy = true; gi.free = false };
function steps(c) {
  const a = c.cur, n = c.curName; if (!a || (n !== 'Paso' && n !== 'Corre')) return;
  const d = a.getClip().duration, p = (a.time % d) / d;
  for (const k of [.01, .51]) if ((c.sp < k && p >= k) || (c.sp > p && k < p && c.sp > .9)) { ra.play(Math.random() < .5 ? 'step1' : 'step2', n === 'Corre' ? .8 : .6, rnd(.85, .95)); try { navigator.vibrate && navigator.vibrate(30) } catch (e) {} }
  c.sp = p;
}
function update() { if (!gi) return; steps(gi); if (rex && rex.obj.visible) steps(rex) }
function roar() { if (busy && gi.state !== 'idle' && gi.state !== 'hold') { ra.play('call', 1); return }
  gi.act('Rugido', 2.4, () => rest(), [[.3, () => ra.play('call', 1)]]); say('📢 GRRAAAH! Its name means "giant southern lizard".') }
// a T-rex appears where you tap and walks up beside it, so the child can compare them
function trexAt(p) {
  take();
  if (!rex) { rex = ra.creature(rexG, {walkSpeed: 1.6, run: 'Corre', runSpeed: 6, turn: 1.3, accel: 1.4, wander: 0, nose: 5.9, rad: 2, ds: 4, once: ['Rugido', 'Sacudir']}); ra.world.add(rex.obj); rex.sp = 0 }
  rex.obj.visible = true; rex.pos.copy(p).setY(0); rex.yaw = Math.atan2(gi.pos.x - p.x, gi.pos.z - p.z); rex.to('Quieta', 0); rex.free = false;
  ra.play('rex', .8); say('🦖 A T. rex! Look: they stand side by side…');
  const fwd = new THREE.Vector3(Math.sin(gi.yaw), 0, Math.cos(gi.yaw)), side = new THREE.Vector3(fwd.z, 0, -fwd.x);
  const spot = gi.pos.clone().addScaledVector(side, 5.5), ahead = spot.clone().addScaledVector(fwd, 10);
  gi.hold('Quieta');
  rex.goto(spot, () => rex.turnTo(ahead, () => { rex.hold('Quieta'); ra.play('rex', .7);
    gi.act('Rugido', 2.4, () => { free(); rest(); say('📏 The Giganotosaurus was a little longer! But the T. rex was heavier and stronger.');
      setTimeout(() => { const far = rex.pos.clone().addScaledVector(side, 25); rex.goto(far, () => { rex.obj.visible = false; rex.hold('Quieta') }, {run: true}) }, 9000) }, [[.3, () => ra.play('call', 1)]]) }), {run: true});
}
// rain falls; it lifts its head and drinks
function rain() {
  if (busy) return; take();
  const n = 600, pos = new Float32Array(n * 3), c = gi.pos.clone(); for (let i = 0; i < n; i++) pos.set([c.x + rnd(-10, 10), rnd(0, 12), c.z + rnd(-10, 10)], i * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({color: 0xa8d4ff, size: .06, transparent: true, opacity: .8, depthWrite: false})); ra.world.add(pts);
  let t = 0; const tk = dt => { t += dt; const a = geo.attributes.position.array; for (let i = 0; i < n; i++) { a[i * 3 + 1] -= 9 * dt; if (a[i * 3 + 1] < 0) a[i * 3 + 1] += 12 } geo.attributes.position.needsUpdate = true;
    pts.material.opacity = .8 * Math.min(1, t, Math.max(0, 7 - t)); if (t > 7) { ra.world.remove(pts); ra.tickers.splice(ra.tickers.indexOf(tk), 1) } };
  ra.tickers.push(tk); ra.playLoop('rain', .35, 1);
  say('🌧️ It is raining! Watch it lift its head to drink the drops.');
  gi.act('Rugido', 2.4, () => gi.act('Rugido', 2.4, () => { ra.stop('rain'); ra.play('gulp', .7); free(); rest(); say('💧 Ahh! It is not thirsty anymore.') }), [[.3, () => ra.play('drink', .7)]]);
}
function teeth() {
  if (busy) return; take(); const cp = ra.camFloorPos();
  say('🦷 It is coming to show you its teeth…');
  gi.approach(cp, NOSE + 1.5, () => gi.act('Mordida', 1.4, () => { free(); rest(); say('🦷 It had more than 70 teeth, long and sharp like knives!') }, [[.6, () => { ra.play('bite', 1); try { navigator.vibrate && navigator.vibrate([80, 40, 140]) } catch (e) {} }]]));
}
function meat(p) {
  take(); const m = ra.prop(meatG); m.position.copy(p); m.position.y = 0; ra.world.add(m);
  say('🍖 Meat! Watch it come closer…');
  gi.approach(p, NOSE - .3, () => gi.act('Comer', 3, () => gi.act('Sacudir', 1.6, () => { ra.world.remove(m); free(); rest(); say('😋 Yum! It was a great hunter.') }, [[.4, () => { ra.play('bite', .9); m.scale.multiplyScalar(.5) }]]),
    [[.6, () => ra.play('bite', 1)], [1.6, () => { ra.play('bite', .8, 1.1); m.scale.multiplyScalar(.7) }]]));
}
function runAround() {
  if (busy) return; take(); const c = ra.camFloorPos(), r = 10 * ra.k; let i = 0;
  say('🏃 Look at it run! Big, but nimble.');
  const pts = [0, 1, 2, 3, 4, 5].map(k => c.clone().add(new THREE.Vector3(Math.sin(k * Math.PI / 3) * r, 0, Math.cos(k * Math.PI / 3) * r)));
  const next = () => { if (i >= pts.length) { free(); rest(); say('🦖 Phew! Now it rests.'); return } gi.goto(pts[i++], next, {run: true}) }; next();
}
function onButton(id) {
  if (id === 'rugido') return roar();
  if (busy) { say('🦖 Wait, it is busy…'); return }
  if (id === 'trex') ra.ask('trex', 'Tap the floor where you want the T. rex to appear');
  else if (id === 'carne') ra.ask('carne', 'Tap the floor where you want to put the meat');
  else if (id === 'lluvia') rain(); else if (id === 'dientes') teeth();
}
function onTap(id, p) { if (id === 'trex') trexAt(p); else if (id === 'carne') meat(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return roar();
  if (busy && c !== 'stay') { say('🦖 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); gi.free = false; gi.approach(cp, NOSE + 1.5, () => { gi.hold('Quieta'); say('🦖 Here it is! Look at its long head.') }); say('🐾 It heard you! Here it comes…'); break }
    case 'stay': gi.free = false; gi.hold('Quieta'); say('🧍 It stays still. Walk around it!'); break;
    case 'free': gi.free = true; gi.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': gi.free = false; gi.hold('Sentada'); say('😴 It crouches down to rest.'); break;
    case 'jump': say('🦖 It was too big to jump!'); break;
    case 'run': runAround(); break;
    case 'trex': ra.ask('trex', 'Tap the floor where you want the T. rex to appear'); break;
    case 'rain': rain(); break;
    case 'teeth': teeth(); break;
    case 'meat': case 'eat': ra.ask('carne', 'Tap the floor where you want to put the meat'); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Giganotosaurus", "shake": "Sacudir", "call": "Rugido", "callSnd": "call", "labels": {}});
