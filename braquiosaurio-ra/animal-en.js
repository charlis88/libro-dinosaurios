// Braquiosaurio en realidad aumentada: estira el cuello hasta la copa del árbol que el niño pone, baja la cabeza para saludarte,
// da pisotones que hacen temblar el teléfono y lanza su llamado grave.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=10';

let bq = null, bqG = null, busy = false, treeTex = null, stepPh = 0;
const say = t => ra.msg(t);
const NOSE = 8.6;   // head from the centre, metres

const ra = new RA({
  emoji: '🦕', title: 'Real-size Brachiosaurus', theName: 'the Brachiosaurus',
  intro: 'Put a Brachiosaurus in the park: 18 metres long and 13 metres tall, like a four-storey building! Give it a tree and watch it stretch its neck.',
  placeText: 'Ready! Tap the floor where you want the Brachiosaurus to appear (far from you: it needs lots of space)',
  sounds: {call: 'llamado.mp3', chew: 'mastica.mp3', step1: 'pisada1.mp3', step2: 'pisada2.mp3'},
  usdz: 'braquiosaurio.usdz', qlimg: 'braquiosaurio-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.15},
  realText: '🦕 13 metres tall! Your head would reach about its knee.',
  viewDist: 26, viewH: 1.8, shadowSpan: 8, groundColor: 0x6f8a45, zoneR: 10,
  buttons: [
    {id: 'arbol', label: '🌳 Tree'}, {id: 'saludo', label: '👋 Hello'}, {id: 'pisoton', label: '🦶 Stomp'}, {id: 'llamado', label: '📢 Call'},
  ],
  commands: [
    ['tree', ['arbol', 'árbol', 'hojas', 'come', 'comer', 'tree', 'leaves', 'eat']],
    ['hello', ['hola', 'saluda', 'saludo', 'baja', 'hello', 'hi', 'down']],
    ['stomp', ['pisa', 'pisoton', 'pisotón', 'patea', 'stomp', 'stamp']],
    ['call', ['llama', 'llamado', 'ruge', 'canta', 'call', 'roar', 'sing']],
  ],
  help: '<b>Tell the Brachiosaurus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>🌳 <b>tree</b> / árbol · 👋 <b>hello</b> / hola<br>🦶 <b>stomp</b> / pisa · 📢 <b>call</b> / llama · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 🌳 you choose where the tree goes: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('braquiosaurio.glb').then(g => { bqG = g }),
  new THREE.TextureLoader().loadAsync('arbol.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; treeTex = t })]);

function onPlace(p, yaw) {
  bq = ra.creature(bqG, {walkSpeed: 1.0, run: null, turn: .7, accel: .6, wander: 6, nose: NOSE, rad: 3, ds: 6});
  bq.pos.copy(p); bq.yaw = yaw; bq.home = p.clone(); ra.world.add(bq.obj); bq.to('Quieta', 0);
  ra.play('call', .8);
  say('🦕 A Brachiosaurus! Look up… higher! Say "come!" or use the buttons.');
}
const rest = () => { bq.idle(); bq.st.wait = rnd(9, 14) };
const free = () => { busy = ra.busy = false; bq.free = true };
const take = () => { busy = ra.busy = true; bq.free = false };
// four heavy footfalls per stride, in time with the feet, and the phone shakes
function update() {
  if (!bq) return;
  const a = bq.cur, n = bq.curName;
  if (a && n === 'Paso') {
    const d = a.getClip().duration, p = (a.time % d) / d;
    for (const c of [.01, .26, .51, .76]) if ((stepPh < c && p >= c) || (stepPh > p && c < p && stepPh > .9)) { ra.play(Math.random() < .5 ? 'step1' : 'step2', .9, rnd(.7, .8)); try { navigator.vibrate && navigator.vibrate(40) } catch (e) {} }
    stepPh = p;
  }
}
// ---------- the tree ----------
function makeTree() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({map: treeTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .9});
  const h = 14.5, w = h * 600 / 1169;
  for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.y = h / 2; q.rotation.y = i * Math.PI / 3 + rnd(-.1, .1); q.castShadow = true; g.add(q) }
  return g
}
function tree(p) {
  const T = makeTree(); T.position.copy(p); T.position.y = 0; T.scale.setScalar(.01); ra.world.add(T); take();
  let t = 0; const grow = dt => { t += dt; T.scale.setScalar(Math.min(1, .01 + t / 1.5)); if (t > 1.5) ra.tickers.splice(ra.tickers.indexOf(grow), 1) }; ra.tickers.push(grow);
  say('🌳 A 14-metre araucaria tree! Look: its leaves are way up high…');
  bq.approach(p, NOSE - .8, () => {
    bq.act('Alcanzar', 5, () => { free(); rest(); say('😋 It reached the top! It ate about 200 kilos of leaves every day.') },
      [[1.2, () => ra.play('chew', 1)], [2.2, () => ra.play('chew', 1)], [3.2, () => ra.play('chew', 1)]]);
  });
  setTimeout(() => { if (T.parent) { let u = 0; const fade = dt => { u += dt; T.scale.setScalar(Math.max(.01, 1 - u / 2)); if (u > 2) { ra.world.remove(T); ra.tickers.splice(ra.tickers.indexOf(fade), 1) } }; ra.tickers.push(fade) } }, 40000);
}
// ---------- it lowers its head to say hello ----------
function hello() {
  take(); const cp = ra.camFloorPos();
  say('👋 It is coming to say hello… it will lower its head down to you!');
  bq.approach(cp, NOSE + 1.2, () => {
    bq.act('Comer', 4, () => { free(); rest(); say('🦕 Its head was tiny for such a big body… but its neck was 9 metres long!') }, [[1, () => ra.play('call', .35, 1.3)]]);
  });
}
function stomp() {
  if (busy) return; take();
  bq.act('Pisoton', 1.8, () => { free(); rest() }, [[.95, () => { ra.play('step1', 1, .55); ra.play('step2', 1, .6); try { navigator.vibrate && navigator.vibrate([120, 40, 200]) } catch (e) {} }]]);
  say('🦶 BOOM! It weighed as much as 8 elephants: when it stepped, the ground shook.');
}
function call() {
  if (busy) return;
  bq.act('Llamado', 3, () => rest(), [[.4, () => ra.play('call', 1)]]);
  say('📢 Its call! With such a long neck, it may have made deep sounds heard far away.');
}

function onButton(id) {
  if (busy && id !== 'llamado') { say('🦕 Wait, it is busy…'); return }
  if (id === 'arbol') ra.ask('arbol', 'Tap the floor where you want to put the tree');
  else if (id === 'saludo') hello(); else if (id === 'pisoton') stomp(); else if (id === 'llamado') call();
}
function onTap(id, p) { if (id === 'arbol') tree(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦕 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); bq.free = false; bq.approach(cp, NOSE + 4, () => { bq.hold('Quieta'); say('🦕 Here it is! Stand under its neck and look up.') }); say('🐾 It heard you! Here it comes… feel its footsteps!'); break }
    case 'stay': bq.free = false; bq.hold('Quieta'); say('🧍 It stays still. Walk around it and see how long it is!'); break;
    case 'free': bq.free = true; bq.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': say('🦕 Brachiosaurs almost never lay down: they were far too heavy!'); break;
    case 'jump': say('🦕 It weighed as much as 8 elephants! It could not jump.'); break;
    case 'run': say('🦕 Brachiosaurus walked slowly, at about a person’s walking pace.'); break;
    case 'eat': case 'tree': ra.ask('arbol', 'Tap the floor where you want to put the tree'); break;
    case 'hello': hello(); break;
    case 'stomp': stomp(); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Brachiosaurus", "shake": "Alcanzar", "call": "Llamado", "callSnd": "call", "labels": {"brazos": "Front legs", "patas": "Back legs"}});
