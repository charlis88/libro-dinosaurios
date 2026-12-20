// Braquiosaurio en realidad aumentada: estira el cuello hasta la copa del árbol que el niño pone, baja la cabeza para saludarte,
// da pisotones que hacen temblar el teléfono y lanza su llamado grave.
import {RA, THREE, rnd} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=10';

let bq = null, bqG = null, busy = false, treeTex = null, stepPh = 0;
const say = t => ra.msg(t);
const NOSE = 8.6;   // head from the centre, metres

const ra = new RA({
  emoji: '🦕', title: 'Braquiosaurio de tamaño real', theName: 'al Braquiosaurio',
  intro: 'Pon un Braquiosaurio en el parque: ¡18 metros de largo y 13 de alto, como un edificio de cuatro pisos! Ponle un árbol y mira cómo estira el cuello.',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Braquiosaurio (lejos de ti: necesita muchísimo espacio)',
  sounds: {call: 'llamado.mp3', chew: 'mastica.mp3', step1: 'pisada1.mp3', step2: 'pisada2.mp3'},
  usdz: 'braquiosaurio.usdz', qlimg: 'braquiosaurio-ql.jpg',
  sizes: {'Tamaño real': 1, 'Tamaño casa': 0.15},
  realText: '🦕 ¡13 metros de alto! Tu cabeza le llegaría más o menos a la rodilla.',
  viewDist: 26, viewH: 1.8, shadowSpan: 8, groundColor: 0x6f8a45, zoneR: 10,
  buttons: [
    {id: 'arbol', label: '🌳 Árbol'}, {id: 'saludo', label: '👋 Saludo'}, {id: 'pisoton', label: '🦶 Pisotón'}, {id: 'llamado', label: '📢 Llamado'},
  ],
  commands: [
    ['tree', ['arbol', 'árbol', 'hojas', 'come', 'comer', 'tree', 'leaves', 'eat']],
    ['hello', ['hola', 'saluda', 'saludo', 'baja', 'hello', 'hi', 'down']],
    ['stomp', ['pisa', 'pisoton', 'pisotón', 'patea', 'stomp', 'stamp']],
    ['call', ['llama', 'llamado', 'ruge', 'canta', 'call', 'roar', 'sing']],
  ],
  help: '<b>Dile al Braquiosaurio</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>🌳 <b>árbol</b> / tree · 👋 <b>hola</b> / hello<br>🦶 <b>pisa</b> / stomp · 📢 <b>llama</b> / call · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 🌳 eliges dónde va el árbol: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('braquiosaurio.glb').then(g => { bqG = g }),
  new THREE.TextureLoader().loadAsync('arbol.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; treeTex = t })]);

function onPlace(p, yaw) {
  bq = ra.creature(bqG, {walkSpeed: 1.0, run: null, turn: .7, accel: .6, wander: 6, nose: NOSE, rad: 3, ds: 6});
  bq.pos.copy(p); bq.yaw = yaw; bq.home = p.clone(); ra.world.add(bq.obj); bq.to('Quieta', 0);
  ra.play('call', .8);
  say('🦕 ¡Un Braquiosaurio! Mira hacia arriba… ¡más arriba! Dile "¡ven!" o usa los botones.');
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
  say('🌳 ¡Una araucaria de 14 metros! Mira: sus hojas están altísimas…');
  bq.approach(p, NOSE - .8, () => {
    bq.act('Alcanzar', 5, () => { free(); rest(); say('😋 ¡Llegó hasta arriba! Comía unos 200 kilos de hojas cada día.') },
      [[1.2, () => ra.play('chew', 1)], [2.2, () => ra.play('chew', 1)], [3.2, () => ra.play('chew', 1)]]);
  });
  setTimeout(() => { if (T.parent) { let u = 0; const fade = dt => { u += dt; T.scale.setScalar(Math.max(.01, 1 - u / 2)); if (u > 2) { ra.world.remove(T); ra.tickers.splice(ra.tickers.indexOf(fade), 1) } }; ra.tickers.push(fade) } }, 40000);
}
// ---------- it lowers its head to say hello ----------
function hello() {
  take(); const cp = ra.camFloorPos();
  say('👋 Ya viene a saludarte… ¡va a bajar la cabeza hasta ti!');
  bq.approach(cp, NOSE + 1.2, () => {
    bq.act('Comer', 4, () => { free(); rest(); say('🦕 Su cabeza era pequeñita para un cuerpo tan grande… ¡pero su cuello medía 9 metros!') }, [[1, () => ra.play('call', .35, 1.3)]]);
  });
}
function stomp() {
  if (busy) return; take();
  bq.act('Pisoton', 1.8, () => { free(); rest() }, [[.95, () => { ra.play('step1', 1, .55); ra.play('step2', 1, .6); try { navigator.vibrate && navigator.vibrate([120, 40, 200]) } catch (e) {} }]]);
  say('🦶 ¡PUM! Pesaba como 8 elefantes: cuando pisaba, el suelo temblaba.');
}
function call() {
  if (busy) return;
  bq.act('Llamado', 3, () => rest(), [[.4, () => ra.play('call', 1)]]);
  say('📢 ¡Su llamado! Con un cuello tan largo, quizás hacía sonidos graves que se oían muy lejos.');
}

function onButton(id) {
  if (busy && id !== 'llamado') { say('🦕 Espera, está ocupado…'); return }
  if (id === 'arbol') ra.ask('arbol', 'Toca el piso donde quieres poner el árbol');
  else if (id === 'saludo') hello(); else if (id === 'pisoton') stomp(); else if (id === 'llamado') call();
}
function onTap(id, p) { if (id === 'arbol') tree(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦕 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); bq.free = false; bq.approach(cp, NOSE + 4, () => { bq.hold('Quieta'); say('🦕 ¡Aquí está! Párate debajo de su cuello y mira hacia arriba.') }); say('🐾 ¡Te escuchó! Ya viene… ¡siente sus pisadas!'); break }
    case 'stay': bq.free = false; bq.hold('Quieta'); say('🧍 Se queda quieto. ¡Camina alrededor y mira qué largo es!'); break;
    case 'free': bq.free = true; bq.idle(); say('🌿 Anda libre por ahí.'); break;
    case 'sit': case 'lie': say('🦕 Los braquiosaurios casi nunca se echaban: ¡eran demasiado pesados!'); break;
    case 'jump': say('🦕 ¡Pesaba como 8 elefantes! No podía saltar.'); break;
    case 'run': say('🦕 El Braquiosaurio caminaba despacio, a paso de persona.'); break;
    case 'eat': case 'tree': ra.ask('arbol', 'Toca el piso donde quieres poner el árbol'); break;
    case 'hello': hello(); break;
    case 'stomp': stomp(); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Braquiosaurio", "shake": "Alcanzar", "call": "Llamado", "callSnd": "call", "labels": {"brazos": "Patas delanteras", "patas": "Patas traseras"}});
