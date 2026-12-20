// Carnotauro en realidad aumentada: un rival aparece donde tocas y los dos se embisten con los cuernos (el teléfono vibra),
// come la carne que pones en el piso, ruge y corre rapidísimo alrededor del niño.
import {RA, THREE, rnd} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=10';

let pa = null, paG = null, rivG = null, riv = null, meatG = null, busy = false, stepPh = 0, rock = null;
const say = t => ra.msg(t);
const NOSE = 4.0;

const ra = new RA({
  emoji: '🦖', title: 'Carnotauro de tamaño real', theName: 'al Carnotauro',
  intro: 'Sal al patio y pon un Carnotauro: ¡8 metros, con cuernos de toro y bracitos chiquitos! Era uno de los dinosaurios más rápidos.',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Carnotauro (lejos de ti)',
  sounds: {clash: '../tiranosaurio-ra/mordida.mp3', call: 'rugido.mp3', roll: '../tiranosaurio-ra/mordida.mp3', step1: '../parasaurolofus-ra/pisada1.mp3', step2: '../parasaurolofus-ra/pisada2.mp3'},
  usdz: 'carnotauro.usdz', qlimg: 'carnotauro-ql.jpg',
  sizes: {'Tamaño real': 1, 'Tamaño casa': 0.3},
  realText: '🦖 ¡8 metros de largo y más de 4 de alto con sus cuernos!',
  viewDist: 12, viewH: 1.8, shadowSpan: 4, groundColor: 0x9a8a5a, zoneR: 7,
  buttons: [
    {id: 'rival', label: '💥 Rival'}, {id: 'roca', label: '🍖 Carne'}, {id: 'bramido', label: '📢 Rugido'}, {id: 'corre', label: '🏃 Corre'},
  ],
  commands: [
    ['rival', ['rival', 'pelea', 'cabezazo', 'choca', 'fight', 'headbutt', 'butt']],
    ['rock', ['carne', 'comida', 'come', 'meat', 'food', 'eat']],
    ['call', ['ruge', 'rugido', 'llama', 'call', 'roar']],
  ],
  help: '<b>Dile al Carnotauro</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>💥 <b>pelea</b> / fight · 🍖 <b>carne</b> / meat · 📢 <b>ruge</b> / roar<br>🏃 <b>corre</b> / run · 🪑 <b>siéntate</b> / sit · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 💥 y 🍖 eliges el lugar: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('carnotauro.glb').then(g => { paG = g }), ra.load('carnotauro.glb').then(g => { rivG = g }), ra.load('../tiranosaurio-ra/carne.glb').then(g => { meatG = g })]);

function onPlace(p, yaw) {
  pa = ra.creature(paG, {walkSpeed: 1.7, run: 'Corre', runSpeed: 8, turn: 1.6, accel: 2, wander: 4, nose: NOSE, rad: 1.5, ds: 3, once: ['Embestida', 'Sacudir', 'Rugido']});
  pa.pos.copy(p); pa.yaw = yaw; pa.home = p.clone(); ra.world.add(pa.obj); pa.to('Quieta', 0);
  ra.play('call', .8);
  say('🦖 ¡Un Carnotauro! Mira sus cuernos de toro y sus bracitos chiquititos. Toca 🏃 Corre para verlo correr.');
}
const rest = () => { pa.idle(); pa.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; pa.free = true };
const take = () => { busy = ra.busy = true; pa.free = false };
function steps(c) {
  const a = c.cur, n = c.curName; if (!a || (n !== 'Paso' && n !== 'Corre')) return;
  const d = a.getClip().duration, p = (a.time % d) / d;
  for (const k of [.01, .51]) if ((c.sp < k && p >= k) || (c.sp > p && k < p && c.sp > .9)) ra.play(Math.random() < .5 ? 'step1' : 'step2', n === 'Corre' ? .7 : .5, rnd(1, 1.15));
  c.sp = p;
}
function update(dt) {
  if (!pa) return; steps(pa); if (riv) steps(riv);
  }
function bellow() { if (busy && pa.state !== 'idle' && pa.state !== 'hold') { ra.play('call', 1); return }
  pa.act('Rugido', 2.4, () => rest(), [[.3, () => ra.play('call', 1)]]); say('📢 ¡GRRAAAH! Su nombre quiere decir toro carnívoro.') }
// a rival appears where you tap; they walk to each other and clash domes
function rivalAt(p) {
  take();
  if (!riv) { riv = ra.creature(rivG, {walkSpeed: 1.7, run: 'Corre', runSpeed: 8, turn: 1.6, accel: 2, wander: 0, nose: NOSE, rad: 1.5, ds: 3, once: ['Embestida', 'Sacudir', 'Rugido']}); riv.obj.scale.setScalar(.92); ra.world.add(riv.obj);
    riv.obj.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color = new THREE.Color(0.85, .78, .72) } }) }
  riv.obj.visible = true; riv.pos.copy(p).setY(0); riv.yaw = Math.atan2(pa.pos.x - p.x, pa.pos.z - p.z); riv.to('Quieta', 0); riv.free = false; riv.sp = 0;
  ra.play('call', .9, 1.15); say('💥 ¡Llegó un rival! Mira cómo se preparan…');
  const mid = pa.pos.clone().add(riv.pos).multiplyScalar(.5), dir = riv.pos.clone().sub(pa.pos).setY(0).normalize(), gap = NOSE * 1.0;
  const a = mid.clone().addScaledVector(dir, -gap), b = mid.clone().addScaledVector(dir, gap);
  let ready = 0; const go = () => { if (++ready < 2) return;
    riv.act('Rugido', 2.4, () => riv.act('Embestida', 1.4, () => { const back = riv.pos.clone().addScaledVector(dir, 10); riv.goto(back, () => { riv.obj.visible = false; riv.hold('Quieta') }, {run: true}); say('🏆 ¡Ganó! El rival se va corriendo. Quizás usaban sus cuernos para empujarse.') }), [[.3, () => ra.play('call', .9, 1.15)]]);
    setTimeout(() => pa.act('Rugido', 2.4, () => pa.act('Embestida', 1.4, () => { pa.act('Sacudir', 1.6, () => { free(); rest() }) }, [[.6, () => { ra.play('clash', 1); try { navigator.vibrate && navigator.vibrate([90, 40, 160]) } catch (e) {} spark(mid) }]]), [[.3, () => ra.play('call', 1)]]), 600) };
  pa.goto(a, () => pa.turnTo(b, go)); riv.goto(b, () => riv.turnTo(a, go));
}
function spark(at) {
  const n = 40, pos = new Float32Array(n * 3), v = []; const o = at.clone(); o.y = 3.1;
  for (let i = 0; i < n; i++) { pos.set([o.x, o.y, o.z], i * 3); v.push(new THREE.Vector3(rnd(-3, 3), rnd(0, 3), rnd(-3, 3))) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({color: 0xffe9a0, size: .08, transparent: true, opacity: 1, depthWrite: false})); ra.world.add(pts);
  let t = 0; const tk = dt => { t += dt; const a = geo.attributes.position; for (let i = 0; i < n; i++) { v[i].y -= 8 * dt; a.array[i * 3] += v[i].x * dt; a.array[i * 3 + 1] += v[i].y * dt; a.array[i * 3 + 2] += v[i].z * dt } a.needsUpdate = true;
    pts.material.opacity = Math.max(0, 1 - t * 1.5); if (t > .8) { ra.world.remove(pts); const i = ra.tickers.indexOf(tk); if (i >= 0) ra.tickers.splice(i, 1) } };
  ra.tickers.push(tk);
}
// meat on the floor: it bites, tears and eats
function rockAt(p) {
  take(); const m = ra.prop(meatG); m.position.copy(p); m.position.y = 0; ra.world.add(m);
  say('🍖 ¡Carne! Mira cómo se acerca…');
  pa.approach(p, NOSE - .3, () => {
    pa.act('Comer', 3, () => pa.act('Sacudir', 1.6, () => { ra.world.remove(m); free(); rest(); say('😋 ¡Ñam! Tenía la cabeza corta y fuerte, y dientes pequeños pero filosos.') }, [[.4, () => { ra.play('clash', .9); m.scale.multiplyScalar(.5) }]]),
      [[.6, () => ra.play('clash', 1)], [1.6, () => { ra.play('clash', .8, 1.1); m.scale.multiplyScalar(.7) }]]);
  });
}
function runAround() {
  if (busy) return; take(); const c = ra.camFloorPos(), r = 9 * ra.k; let i = 0;
  say('🏃 ¡Mira qué rápido corre! Sus patas largas lo hacían muy veloz.');
  const pts = [0, 1, 2, 3, 4, 5].map(k => c.clone().add(new THREE.Vector3(Math.sin(k * Math.PI / 3) * r, 0, Math.cos(k * Math.PI / 3) * r)));
  const next = () => { if (i >= pts.length) { free(); rest(); say('🦖 ¡Uf! Ya descansa.'); return } pa.goto(pts[i++], next, {run: true}) }; next();
}
function onButton(id) {
  if (id === 'bramido') return bellow();
  if (busy) { say('🦖 Espera, está ocupado…'); return }
  if (id === 'rival') ra.ask('rival', 'Toca el piso donde quieres que aparezca el rival (lejos de él)');
  else if (id === 'roca') ra.ask('roca', 'Toca el piso donde quieres poner la carne'); else if (id === 'corre') runAround();
}
function onTap(id, p) { if (id === 'rival') rivalAt(p); else if (id === 'roca') rockAt(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return bellow();
  if (busy && c !== 'stay') { say('🦖 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); pa.free = false; pa.approach(cp, NOSE + 1, () => { pa.hold('Quieta'); say('🦖 ¡Aquí está! Mira sus cuernos y sus bracitos.') }); say('🐾 ¡Te escuchó! Ya viene…'); break }
    case 'stay': pa.free = false; pa.hold('Quieta'); say('🧍 Se queda quieto. ¡Mira las filas de escamas grandes de su piel!'); break;
    case 'free': pa.free = true; pa.idle(); say('🌿 Anda libre por ahí.'); break;
    case 'sit': case 'lie': pa.free = false; pa.hold('Sentada'); say('😴 Se agacha a descansar.'); break;
    case 'jump': say('🦖 ¡No saltaba, pero corría muy rápido!'); break;
    case 'run': runAround(); break;
    case 'rival': ra.ask('rival', 'Toca el piso donde quieres que aparezca el rival (lejos de él)'); break;
    case 'rock': ra.ask('roca', 'Toca el piso donde quieres poner la carne'); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Carnotauro", "shake": "Sacudir", "call": "Rugido", "callSnd": "call", "labels": {}});
