// Iguanodonte en realidad aumentada: se come las piñas que pones en el piso, se para en dos patas
// para mostrar los pinchos de sus pulgares, llama, corre alrededor del niño y se echa a descansar.
import {RA, THREE, rnd} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=10';

let ig = null, igG = null, busy = false, coneTex = null;
const say = t => ra.msg(t);
const NOSE = 5;

const ra = new RA({
  emoji: '🦕', title: 'Iguanodonte de tamaño real', theName: 'al Iguanodonte',
  intro: 'Pon un Iguanodonte en tu casa: 10 metros, ¡como un autobús! Dale piñas para comer y pídele que se pare en dos patas para ver los pinchos de sus pulgares.',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Iguanodonte',
  sounds: {call: 'llamado.mp3', chew: '../parasaurolofus-ra/mastica.mp3', step1: '../parasaurolofus-ra/pisada1.mp3', step2: '../parasaurolofus-ra/pisada2.mp3'},
  usdz: 'iguanodonte.usdz', qlimg: 'iguanodonte-ql.jpg',
  sizes: {'Tamaño real': 1, 'Tamaño casa': 0.25},
  realText: '🦕 ¡10 metros de largo, como un autobús!',
  viewDist: 13, viewH: 2, shadowSpan: 3.5, groundColor: 0x6f7a44, zoneR: 7,
  buttons: [{id: 'pinas', label: '🌲 Piñas'}, {id: 'pulgar', label: '👍 Pulgares'}, {id: 'llamado', label: '📢 Llamado'}, {id: 'corre', label: '🏃 Corre'}, {id: 'echate', label: '😴 Échate'}],
  commands: [
    ['cone', ['piña', 'piñas', 'pina', 'pinas', 'come', 'comida', 'pine cone', 'pinecone', 'eat', 'food']],
    ['thumb', ['pulgar', 'pulgares', 'pincho', 'párate', 'parate', 'arriba', 'thumb', 'thumbs', 'spike', 'stand up']],
    ['call', ['llama', 'llamado', 'ruge', 'call', 'roar']],
  ],
  help: '<b>Dile al Iguanodonte</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>🌲 <b>piñas</b> / pine cone · 👍 <b>pulgar</b> / thumb · 😴 <b>échate</b> / lie down<br>📢 <b>llama</b> / call · 🏃 <b>corre</b> / run · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 🌲 eliges el lugar: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('iguanodonte.glb').then(g => { igG = g }),
  new THREE.TextureLoader().loadAsync('pina.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; coneTex = t })]);

function onPlace(p, yaw) {
  ig = ra.creature(igG, {walkSpeed: 1.3, run: 'Corre', runSpeed: 4.5, turn: 1.4, accel: 1.5, wander: 5, nose: NOSE, rad: 1.6, ds: 3, once: ['Llamado', 'Comer', 'Erguida']});
  ig.pos.copy(p); ig.yaw = yaw; ig.home = p.clone(); ra.world.add(ig.obj); ig.to('Quieta', 0);
  ra.play('call', .8);
  say('🦕 ¡Un Iguanodonte! Toca 👍 Pulgares para ver los pinchos de sus manos.');
}
const rest = () => { ig.idle(); ig.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; ig.free = true };
const take = () => { busy = ra.busy = true; ig.free = false };
let sp = 0;
function update() {
  if (!ig) return; const a = ig.cur, n = ig.curName; if (!a || (n !== 'Paso' && n !== 'Corre')) return;
  const d = a.getClip().duration, p = (a.time % d) / d;
  for (const k of [.01, .26, .51, .76]) if ((sp < k && p >= k) || (sp > p && k < p && sp > .9)) ra.play(Math.random() < .5 ? 'step1' : 'step2', n === 'Corre' ? .6 : .4, rnd(.85, 1));
  sp = p;
}
function call() { if (busy && ig.state !== 'idle' && ig.state !== 'hold') { ra.play('call', 1); return }
  ig.act('Llamado', 3, () => rest(), [[.3, () => ra.play('call', 1)]]); say('📢 ¡Juuum! Vivía en manadas, y quizás se llamaban así entre ellos.') }
// three pine cones on the floor where you tap; it walks to each one and eats it
function cones(p) {
  take(); const S = ra.k * .4, list = [];
  for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: coneTex, transparent: true, alphaTest: .3})); s.scale.set(S, S * 1.25, 1);
    const q = p.clone().add(new THREE.Vector3(rnd(-.6, .6) * ra.k * 2, 0, rnd(-.6, .6) * ra.k * 2)); s.position.copy(q).setY(S * .62); ra.world.add(s); list.push(s) }
  say('🌲 ¡Piñas! Comía plantas: helechos, colas de caballo y piñas.');
  let i = 0;
  const next = () => {
    if (i >= list.length) { free(); rest(); say('😋 ¡Qué rico! Tenía dientes para masticar, como una vaca.'); return }
    const s = list[i++]; ig.approach(s.position.clone().setY(0), NOSE - .5, () => ig.act('Comer', 3, () => next(),
      [[.9, () => ra.play('chew', .9)], [1.8, () => { ra.world.remove(s); ra.play('chew', .9, 1.1) }]]));
  }; next();
}
function thumbs() {
  if (busy) return; take();
  say('👍 ¡En dos patas! Mira los pinchos de sus pulgares.');
  ig.act('Erguida', 4, () => { free(); rest() }, [[.6, () => ra.play('call', .7, .9)]]);
}
function runAround() {
  if (busy) return; take(); const c = ra.camFloorPos(), r = 7 * ra.k; let i = 0;
  say('🏃 ¡Mira cómo trota! Podía caminar en cuatro patas y correr en dos.');
  const pts = [0, 1, 2, 3, 4, 5].map(k => c.clone().add(new THREE.Vector3(Math.sin(k * Math.PI / 3) * r, 0, Math.cos(k * Math.PI / 3) * r)));
  const next = () => { if (i >= pts.length) { free(); rest(); say('🦕 ¡Uf! Ya descansa.'); return } ig.goto(pts[i++], next, {run: true}) }; next();
}
function lie() { if (busy) return; ig.free = false; ig.hold('Echada'); say('😴 Se echa a descansar. ¡Acércate a verlo!') }
function onButton(id) {
  if (id === 'llamado') return call();
  if (busy) { say('🦕 Espera, está ocupado…'); return }
  if (id === 'pinas') ra.ask('pinas', 'Toca el piso donde quieres poner las piñas');
  else if (id === 'pulgar') thumbs(); else if (id === 'corre') runAround(); else if (id === 'echate') lie();
}
function onTap(id, p) { if (id === 'pinas') cones(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦕 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); ig.free = false; ig.approach(cp, NOSE + 1, () => { ig.hold('Quieta'); say('🦕 ¡Aquí está! Mira su cabeza parecida a la de un caballo.') }); say('🐾 ¡Te escuchó! Ya viene…'); break }
    case 'stay': ig.free = false; ig.hold('Quieta'); say('🧍 Se queda quieto. ¡Busca los pinchos de sus pulgares!'); break;
    case 'free': ig.free = true; ig.idle(); say('🌿 Anda libre por ahí.'); break;
    case 'sit': case 'lie': lie(); break;
    case 'jump': say('🦕 ¡No saltaba, pero se paraba en dos patas!'); break;
    case 'run': runAround(); break;
    case 'cone': case 'eat': ra.ask('pinas', 'Toca el piso donde quieres poner las piñas'); break;
    case 'thumb': thumbs(); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Iguanodonte", "shake": "Erguida", "call": "Llamado", "callSnd": "call", "labels": {"brazos": "Patas delanteras", "patas": "Patas traseras"}});
