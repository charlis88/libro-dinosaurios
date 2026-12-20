// Alosaurio en realidad aumentada: un rival aparece donde tocas y los dos se enfrentan con mordidas (el teléfono vibra),
// come la carne que pones en el piso desgarrándola, ruge y corre alrededor del niño.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=11';

let pa = null, paG = null, rivG = null, riv = null, meatG = null, busy = false, stepPh = 0, rock = null;
const say = t => ra.msg(t);
const NOSE = 4.2;

const ra = new RA({
  emoji: '🦖', title: 'Real-size Allosaurus', theName: 'the Allosaurus',
  intro: 'Go outside and put an Allosaurus there: 8.5 metres, the great hunter of the Jurassic! Give it meat or make it face a rival.',
  placeText: 'Ready! Tap the floor where you want the Allosaurus to appear (far from you)',
  sounds: {clash: '../tiranosaurio-ra/mordida.mp3', call: 'rugido.mp3', roll: '../tiranosaurio-ra/mordida.mp3', step1: '../parasaurolofus-ra/pisada1.mp3', step2: '../parasaurolofus-ra/pisada2.mp3'},
  usdz: 'alosaurio.usdz', qlimg: 'alosaurio-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.3},
  realText: '🦖 8.5 metres long! Almost as long as a bus.',
  viewDist: 12, viewH: 1.8, shadowSpan: 4, groundColor: 0x9a8a5a, zoneR: 7,
  buttons: [
    {id: 'rival', label: '💥 Rival'}, {id: 'roca', label: '🍖 Meat'}, {id: 'bramido', label: '📢 Roar'}, {id: 'corre', label: '🏃 Run'},
  ],
  commands: [
    ['rival', ['rival', 'pelea', 'cabezazo', 'choca', 'fight', 'headbutt', 'butt']],
    ['rock', ['carne', 'comida', 'come', 'meat', 'food', 'eat']],
    ['call', ['ruge', 'rugido', 'llama', 'call', 'roar']],
  ],
  help: '<b>Tell the Allosaurus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>💥 <b>fight</b> / pelea · 🍖 <b>meat</b> / carne · 📢 <b>roar</b> / ruge<br>🏃 <b>run</b> / corre · 🪑 <b>sit</b> / siéntate · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 💥 and 🍖 you choose the place: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('alosaurio.glb').then(g => { paG = g }), ra.load('alosaurio.glb').then(g => { rivG = g }), ra.load('../tiranosaurio-ra/carne.glb').then(g => { meatG = g })]);

function onPlace(p, yaw) {
  pa = ra.creature(paG, {walkSpeed: 1.6, run: 'Corre', runSpeed: 6, turn: 1.6, accel: 1.6, wander: 4, nose: NOSE, rad: 1.5, ds: 3, once: ['Mordida', 'Sacudir', 'Rugido']});
  pa.pos.copy(p); pa.yaw = yaw; pa.home = p.clone(); ra.world.add(pa.obj); pa.to('Quieta', 0);
  ra.play('call', .8);
  say('🦖 An Allosaurus! Look at the little crests above its eyes and the three claws on each hand. Tap 🍖 Meat or 💥 Rival.');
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
  pa.act('Rugido', 2.4, () => rest(), [[.3, () => ra.play('call', 1)]]); say('📢 GRRAAAH! It was the great hunter of the Jurassic.') }
// a rival appears where you tap; they walk to each other and clash domes
function rivalAt(p) {
  take();
  if (!riv) { riv = ra.creature(rivG, {walkSpeed: 1.6, run: 'Corre', runSpeed: 6, turn: 1.6, accel: 1.6, wander: 0, nose: NOSE, rad: 1.5, ds: 3, once: ['Mordida', 'Sacudir', 'Rugido']}); riv.obj.scale.setScalar(.92); ra.world.add(riv.obj);
    riv.obj.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color = new THREE.Color(0.85, .78, .72) } }) }
  riv.obj.visible = true; riv.pos.copy(p).setY(0); riv.yaw = Math.atan2(pa.pos.x - p.x, pa.pos.z - p.z); riv.to('Quieta', 0); riv.free = false; riv.sp = 0;
  ra.play('call', .9, 1.15); say('💥 A rival is here! Watch them get ready…');
  const mid = pa.pos.clone().add(riv.pos).multiplyScalar(.5), dir = riv.pos.clone().sub(pa.pos).setY(0).normalize(), gap = NOSE * 1.25;
  const a = mid.clone().addScaledVector(dir, -gap), b = mid.clone().addScaledVector(dir, gap);
  let ready = 0; const go = () => { if (++ready < 2) return;
    riv.act('Rugido', 2.4, () => riv.act('Mordida', 1.4, () => { const back = riv.pos.clone().addScaledVector(dir, 10); riv.goto(back, () => { riv.obj.visible = false; riv.hold('Quieta') }, {run: true}); say('🏆 It won! The rival runs away. It used its head like an axe.') }), [[.3, () => ra.play('call', .9, 1.15)]]);
    setTimeout(() => pa.act('Rugido', 2.4, () => pa.act('Mordida', 1.4, () => { pa.act('Sacudir', 1.6, () => { free(); rest() }) }, [[.6, () => { ra.play('clash', 1); try { navigator.vibrate && navigator.vibrate([90, 40, 160]) } catch (e) {} spark(mid) }]]), [[.3, () => ra.play('call', 1)]]), 600) };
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
  say('🍖 Meat! Watch it come closer…');
  pa.approach(p, NOSE - .3, () => {
    pa.act('Comer', 3, () => pa.act('Sacudir', 1.6, () => { ra.world.remove(m); free(); rest(); say('😋 Yum! Its teeth were like serrated knives, and new ones grew if they fell out.') }, [[.4, () => { ra.play('clash', .9); m.scale.multiplyScalar(.5) }]]),
      [[.6, () => ra.play('clash', 1)], [1.6, () => { ra.play('clash', .8, 1.1); m.scale.multiplyScalar(.7) }]]);
  });
}
function runAround() {
  if (busy) return; take(); const c = ra.camFloorPos(), r = 8 * ra.k; let i = 0;
  say('🏃 Look how it runs! It was a fast hunter.');
  const pts = [0, 1, 2, 3, 4, 5].map(k => c.clone().add(new THREE.Vector3(Math.sin(k * Math.PI / 3) * r, 0, Math.cos(k * Math.PI / 3) * r)));
  const next = () => { if (i >= pts.length) { free(); rest(); say('🦖 Phew! Now it rests.'); return } pa.goto(pts[i++], next, {run: true}) }; next();
}
function onButton(id) {
  if (id === 'bramido') return bellow();
  if (busy) { say('🦖 Wait, it is busy…'); return }
  if (id === 'rival') ra.ask('rival', 'Tap the floor where you want the rival to appear (far from it)');
  else if (id === 'roca') ra.ask('roca', 'Tap the floor where you want to put the meat'); else if (id === 'corre') runAround();
}
function onTap(id, p) { if (id === 'rival') rivalAt(p); else if (id === 'roca') rockAt(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return bellow();
  if (busy && c !== 'stay') { say('🦖 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); pa.free = false; pa.approach(cp, NOSE + 1, () => { pa.hold('Quieta'); say('🦖 Here it is! Look at its teeth and the little crests above its eyes.') }); say('🐾 It heard you! Here it comes…'); break }
    case 'stay': pa.free = false; pa.hold('Quieta'); say('🧍 It stays still. Walk around it and look at its claws!'); break;
    case 'free': pa.free = true; pa.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': pa.free = false; pa.hold('Sentada'); say('😴 It crouches down to rest.'); break;
    case 'jump': say('🦖 It did not jump, but it ran very fast!'); break;
    case 'run': runAround(); break;
    case 'rival': ra.ask('rival', 'Tap the floor where you want the rival to appear (far from it)'); break;
    case 'rock': ra.ask('roca', 'Tap the floor where you want to put the meat'); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Allosaurus", "shake": "Sacudir", "call": "Rugido", "callSnd": "call", "labels": {}});
