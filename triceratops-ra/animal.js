// Triceratops en realidad aumentada: come helechos donde el niño los pone, embiste un tronco, muestra la gola, brama y descansa.
import {RA, THREE, rnd} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop, huevo, botella} from '../ra-comun/props.js?v=2';
usarProps(['tronco']);

let tri = null, triG = null, busy = false, fernTex = null, log = null;
const say = t => ra.msg(t);
const NOSE = 3.9;   // from the root (between the legs) to the beak, metres

const ra = new RA({
  emoji: '🦕', title: 'Triceratops de tamaño real', theName: 'al Triceratops',
  intro: 'Pon un Triceratops de verdad en el patio. ¡Mide 8 metros, como un autobús! Dale helechos, mira cómo embiste con sus cuernos y cómo enseña su gola.',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Triceratops',
  sounds: {bram: 'bramido.mp3', chew: 'mastica.mp3', hit: 'golpe.mp3'},
  usdz: 'triceratops.usdz', qlimg: 'triceratops-ql.jpg',
  sizes: {'Tamaño real': 1, 'Tamaño casa': 0.3},
  realText: '🦕 ¡8 metros de largo y 6 toneladas! Pesaba como un elefante grande.',
  viewDist: 11, viewH: 1.6, shadowSpan: 4, groundColor: 0x8f8a5a, zoneR: 5,
  buttons: [
    {id: 'helecho', label: '🌿 Helecho'}, {id: 'embestir', label: '💥 Embestir'}, {id: 'gola', label: '🛡️ Gola'},
    {id: 'bramido', label: '📢 Bramido'}, {id: 'descansar', label: '😴 Descansar'},
  ],
  commands: [
    ['fern', ['helecho', 'helechos', 'planta', 'plantas', 'hojas', 'fern', 'plant', 'leaves']],
    ['charge', ['embiste', 'embestir', 'cuernos', 'ataca', 'charge', 'horns', 'attack']],
    ['frill', ['gola', 'escudo', 'muestra', 'frill', 'shield', 'show']],
    ['bellow', ['brama', 'bramido', 'ruge', 'rugido', 'bellow', 'roar']],
  ],
  help: '<b>Dile al Triceratops</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>💨 <b>corre</b> / run · 😴 <b>échate</b> / lie down<br>🌿 <b>helecho</b> / fern · 💥 <b>embiste</b> / charge<br>🛡️ <b>gola</b> / frill · 📢 <b>ruge</b> / roar · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 🌿 y 💥 eliges el lugar: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, command,
});
ra.cfg.ready = Promise.all([ra.load('triceratops.glb').then(g => { triG = g }), new THREE.TextureLoader().loadAsync('helecho.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; fernTex = t })]);

function onPlace(p, yaw) {
  tri = ra.creature(triG, {walkSpeed: .86, run: 'Trote', runSpeed: 2.4, turn: .9, accel: 1.2, wander: 3, nose: NOSE, rad: 1.2, ds: 3, once: ['Embestir']});
  tri.pos.copy(p); tri.yaw = yaw; tri.home = p.clone(); ra.world.add(tri.obj); tri.to('Quieta', 0);
  ra.play('bram', .8);
  say('🦕 ¡Un Triceratops! Su nombre quiere decir "cara con tres cuernos". Dile "¡ven!" o usa los botones.');
}
const rest = () => { tri.idle(); tri.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; tri.free = true };
const take = () => { busy = ra.busy = true; tri.free = false };

// ---------- food: a fern made of crossed leaves (the boy chooses the place) ----------
function makeFern() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({map: fernTex, transparent: true, alphaTest: .45, side: THREE.DoubleSide, roughness: .9});
  for (let i = 0; i < 4; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.25), m); q.position.y = .6; q.rotation.y = i * Math.PI / 4 + rnd(-.1, .1); q.castShadow = true; g.add(q) }
  g.scale.setScalar(rnd(.95, 1.15)); return g
}
function fern(p) {
  const f = makeFern(); f.position.copy(p); f.position.y = 0; ra.world.add(f); take();
  say('🌿 ¡Helechos! El Triceratops era herbívoro: comía plantas bajas.');
  tri.approach(p, NOSE - .8, () => {
    tri.act('Comer', 6, () => { ra.world.remove(f); free(); rest(); say('😋 ¡Delicioso! Tenía un pico como de loro para cortar plantas duras, y cientos de dientes para masticarlas.') },
      [[1.2, () => ra.play('chew', 1)], [2.4, () => { ra.play('chew', 1); f.scale.multiplyScalar(.7) }], [3.6, () => { ra.play('chew', 1); f.scale.multiplyScalar(.6) }], [4.8, () => { f.scale.multiplyScalar(.4) }]]);
    say('🦜 Mira cómo baja la cabeza y corta las hojas con su pico…');
  });
}
// ---------- charge: a fallen log the boy places; the Triceratops knocks it away ----------
function makeLog() {
  const g = new THREE.Group(), bark = new THREE.MeshStandardMaterial({color: 0x6b4a2b, roughness: 1}), cut = new THREE.MeshStandardMaterial({color: 0xc9a46a, roughness: .9});
  const real = prop('tronco', 2.6); if (real) { g.add(real); return g }
  const c = new THREE.Mesh(new THREE.CylinderGeometry(.35, .4, 2.6, 18, 1), [bark, cut, cut]); c.rotation.z = Math.PI / 2; c.position.y = .37; c.castShadow = true; g.add(c); return g
}
function charge(p) {
  if (log) ra.world.remove(log); log = makeLog(); log.position.copy(p); log.position.y = 0; log.rotation.y = tri.yaw + Math.PI / 2; ra.world.add(log); take();
  say('🪵 ¡Un tronco en el camino! Mira cómo lo quita con sus cuernos…');
  tri.turnTo(p, () => {
    tri.o.walkSpeed = 2.2; tri.o.accel = 4; ra.play('bram', .6);
    tri.goto(p, () => {
      tri.o.walkSpeed = .86; tri.o.accel = 1.2;
      tri.act('Embestir', 1.6, () => { free(); rest(); say('💪 ¡PUM! Pesaba 6 toneladas: ¡nada se le resistía!') }, [[.75, () => hit(p)]], .15);
    }, {dist: NOSE + .2});
  });
}
function hit(p) {
  ra.play('hit', 1); const L = log, dir = p.clone().sub(tri.pos).setY(0).normalize(); let t = 0;
  const f = dt => { t += dt; if (!L.parent) return; const u = Math.min(1, t / 1.1);
    L.position.addScaledVector(dir, dt * 3 * (1 - u)); L.position.y = Math.sin(u * Math.PI) * .6; L.rotation.x += dt * 4 * (1 - u);
    if (t > 6) { ra.world.remove(L); ra.tickers.splice(ra.tickers.indexOf(f), 1) } };
  ra.tickers.push(f);
}
function frill() { if (busy) return; take(); ra.play('bram', .7);
  tri.act('Gola', 2.4, () => { free(); rest() }, [[1.2, () => ra.play('bram', .5, 1.1)]]);
  say('🛡️ ¡Su gola! Ese escudo de hueso le servía para protegerse, para lucirse y para que su manada lo reconociera.') }
function bellow() { if (busy) return; tri.act('Bramido', 3, () => rest(), [[.4, () => ra.play('bram', 1)]]);
  say('📢 ¡Bramido! Los científicos creen que se llamaban con sonidos graves, con la boca cerrada.') }
function lie() { tri.free = false; tri.hold('Echada'); say('😴 Se echa a descansar. Rodéalo despacio y mira lo grande que es su cabeza: ¡una de las más grandes de todos los animales terrestres!') }

function onButton(id) {
  if (busy && id !== 'bramido') { say('🦕 Espera, está ocupado…'); return }
  if (id === 'helecho') ra.ask('helecho', 'Toca el piso donde quieres poner los helechos');
  else if (id === 'embestir') ra.ask('embestir', 'Toca el piso donde quieres poner el tronco');
  else if (id === 'gola') frill(); else if (id === 'bramido') bellow(); else if (id === 'descansar') lie();
}
function onTap(id, p) { if (id === 'helecho') fern(p); else if (id === 'embestir') charge(p) }
function command(c) {
  if (c === 'speak' || c === 'bellow') return bellow();
  if (busy && c !== 'stay') { say('🦕 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); tri.free = false; tri.approach(cp, NOSE + 1.5, () => { tri.hold('Quieta'); say('🦕 ¡Aquí está! Mira sus tres cuernos: los de arriba medían casi un metro.') }); say('🐾 ¡Te escuchó! Ya viene.'); break }
    case 'stay': tri.free = false; tri.hold('Quieta'); say('🧍 Se queda quieto. Dale la vuelta: ¡mira su cola y sus patas fuertes como columnas!'); break;
    case 'free': tri.free = true; tri.idle(); say('🌿 Anda libre por ahí.'); break;
    case 'sit': case 'lie': lie(); break;
    case 'jump': say('🦕 ¡Era demasiado pesado para saltar! Pesaba unas 6 toneladas.'); break;
    case 'run': { const f = tri.fwd(); tri.free = false; tri.goto(tri.pos.clone().addScaledVector(f, 7), () => rest(), {run: true}); say('💨 ¡Al trote! Era pesado, pero podía correr más rápido que una persona en distancias cortas.'); break }
    case 'eat': case 'fern': ra.ask('helecho', 'Toca el piso donde quieres poner los helechos'); break;
    case 'charge': ra.ask('embestir', 'Toca el piso donde quieres poner el tronco'); break;
    case 'frill': frill(); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Triceratops", "shake": "Gola", "call": "Bramido", "callSnd": "bram", "labels": {"brazos": "Patas delanteras", "patas": "Patas traseras"}});
