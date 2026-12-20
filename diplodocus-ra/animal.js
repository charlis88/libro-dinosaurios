// Diplodocus en realidad aumentada: chasquea su cola como un látigo (el teléfono vibra), baja el cuello larguísimo para comer
// los helechos que pones, se traga piedras para hacer la digestión y lanza su llamado.
import {RA, THREE, rnd} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop, huevo, botella} from '../ra-comun/props.js?v=2';
usarProps(['roca']);

let dp = null, dpG = null, busy = false, fernTex = null, stepPh = 0;
const say = t => ra.msg(t);
const NOSE = 12.5;

const ra = new RA({
  emoji: '🦕', title: 'Diplodocus de tamaño real', theName: 'al Diplodocus',
  intro: 'Pon un Diplodocus en un parque grande: ¡26 metros, más largo que dos autobuses! Su cola delgada chasqueaba como un látigo.',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Diplodocus (muy lejos de ti: ¡es larguísimo!)',
  sounds: {crack: 'latigo.mp3', whoosh: 'coletazo.mp3', call: 'llamado.mp3', chew: 'mastica.mp3', gulp: 'trago.mp3', step1: 'pisada1.mp3', step2: 'pisada2.mp3'},
  usdz: 'diplodocus.usdz', qlimg: 'diplodocus-ql.jpg',
  sizes: {'Tamaño real': 1, 'Tamaño casa': 0.12},
  realText: '🦕 ¡26 metros de largo! Camina a lo largo de él: ¿cuántos pasos das?',
  viewDist: 32, viewH: 1.8, shadowSpan: 10, groundColor: 0xa8774a, zoneR: 14,
  buttons: [
    {id: 'latigo', label: '💥 Látigo'}, {id: 'helecho', label: '🌿 Helechos'}, {id: 'piedra', label: '🪨 Piedra'}, {id: 'llamado', label: '📢 Llamado'},
  ],
  commands: [
    ['whip', ['latigo', 'látigo', 'cola', 'chasquea', 'whip', 'tail', 'crack']],
    ['fern', ['helecho', 'helechos', 'come', 'hojas', 'fern', 'ferns', 'leaves']],
    ['stone', ['piedra', 'piedras', 'stone', 'rock']],
    ['call', ['llama', 'llamado', 'ruge', 'call', 'roar']],
  ],
  help: '<b>Dile al Diplodocus</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>💥 <b>látigo</b> / whip · 🌿 <b>helechos</b> / ferns · 🪨 <b>piedra</b> / stone<br>📢 <b>llama</b> / call · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 🌿 y 🪨 eliges el lugar: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('diplodocus.glb').then(g => { dpG = g }),
  new THREE.TextureLoader().loadAsync('helecho.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; fernTex = t })]);

function onPlace(p, yaw) {
  dp = ra.creature(dpG, {walkSpeed: 1.1, run: null, turn: .5, accel: .5, wander: 8, nose: NOSE, rad: 3.5, ds: 7});
  dp.pos.copy(p); dp.yaw = yaw; dp.home = p.clone(); ra.world.add(dp.obj); dp.to('Quieta', 0);
  ra.play('call', .7, .9);
  say('🦕 ¡Un Diplodocus! Mira de la cabeza a la punta de la cola… ¡qué largo! Toca 💥 para oír su látigo.');
}
const rest = () => { dp.idle(); dp.st.wait = rnd(9, 14) };
const free = () => { busy = ra.busy = false; dp.free = true };
const take = () => { busy = ra.busy = true; dp.free = false };
function update() {
  if (!dp) return;
  const a = dp.cur, n = dp.curName;
  if (a && n === 'Paso') {
    const d = a.getClip().duration, p = (a.time % d) / d;
    for (const c of [.01, .26, .51, .76]) if ((stepPh < c && p >= c) || (stepPh > p && c < p && stepPh > .9)) { ra.play(Math.random() < .5 ? 'step1' : 'step2', .9, rnd(.65, .75)); try { navigator.vibrate && navigator.vibrate(30) } catch (e) {} }
    stepPh = p;
  }
}
function whip() {
  if (busy) return; take();
  dp.act('Latigo', 1.8, () => { free(); rest() }, [[.3, () => ra.play('whoosh', .8, .8)], [.75, () => { ra.play('crack', 1); try { navigator.vibrate && navigator.vibrate([60, 30, 120]) } catch (e) {} }]]);
  say('💥 ¡CRAC! La punta de su cola se movía tan rápido que quizás sonaba como un látigo… ¡para asustar a los depredadores!');
}
function makeFern() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({map: fernTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .9});
  for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), m); q.position.y = .7; q.rotation.y = i * Math.PI / 3; q.castShadow = true; g.add(q) }
  return g
}
function fern(p) {
  const f = makeFern(); f.position.copy(p); f.position.y = 0; ra.world.add(f); take();
  say('🌿 ¡Helechos! Mira cómo baja su cuello larguísimo hasta el suelo…');
  dp.approach(p, NOSE - .5, () => {
    dp.act('Comer', 5, () => { ra.world.remove(f); free(); rest(); say('😋 Sus dientes eran como un peine: arrancaba las hojas y se las tragaba sin masticar.') },
      [[1.4, () => ra.play('chew', 1)], [2.4, () => { ra.play('chew', 1); f.scale.multiplyScalar(.7) }], [3.4, () => f.scale.multiplyScalar(.5)]]);
  });
}
function stone(p) {
  let s = prop('roca', .4); if (s) s.position.copy(p).setY(0); else { s = new THREE.Mesh(new THREE.SphereGeometry(.18, 20, 14), new THREE.MeshStandardMaterial({color: 0x9b948a, roughness: .35})); s.scale.set(1, .75, 1.15); s.position.copy(p); s.position.y = .14; s.castShadow = true } ra.world.add(s); take();
  say('🪨 ¡Una piedra lisa! Los diplodocus se tragaban piedras para que les ayudaran a moler las hojas.');
  dp.approach(p, NOSE - .5, () => {
    dp.act('Comer', 5, () => { free(); rest(); say('🪨 ¡Se la tragó! Las piedras en su panza molían las hojas, como una licuadora.') }, [[1.6, () => { ra.play('gulp', 1); ra.world.remove(s) }]]);
  });
}
function call() {
  if (busy) return;
  dp.act('Llamado', 3, () => rest(), [[.5, () => ra.play('call', 1, .85)]]);
  say('📢 ¡Su llamado! Con un cuello tan largo, su voz quizás era muy grave.');
}
function onButton(id) {
  if (busy && id !== 'llamado') { say('🦕 Espera, está ocupado…'); return }
  if (id === 'latigo') whip(); else if (id === 'helecho') ra.ask('helecho', 'Toca el piso donde quieres poner los helechos');
  else if (id === 'piedra') ra.ask('piedra', 'Toca el piso donde quieres poner la piedra'); else if (id === 'llamado') call();
}
function onTap(id, p) { if (id === 'helecho') fern(p); else if (id === 'piedra') stone(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦕 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); dp.free = false; dp.approach(cp, NOSE + 2, () => { dp.hold('Quieta'); say('🦕 ¡Aquí está! Mira hacia arriba: su cabecita está allá en lo alto.') }); say('🐾 ¡Te escuchó! Ya viene… despacio.'); break }
    case 'stay': dp.free = false; dp.hold('Quieta'); say('🧍 Se queda quieto. ¡Camina hasta la punta de su cola!'); break;
    case 'free': dp.free = true; dp.idle(); say('🌿 Anda libre por ahí.'); break;
    case 'sit': case 'lie': say('🦕 ¡Era tan grande que casi nunca se echaba!'); break;
    case 'jump': say('🦕 ¡Pesaba como 3 elefantes! No podía saltar.'); break;
    case 'run': say('🦕 El Diplodocus caminaba despacio, ¡paso a paso!'); break;
    case 'whip': whip(); break;
    case 'eat': case 'fern': ra.ask('helecho', 'Toca el piso donde quieres poner los helechos'); break;
    case 'stone': ra.ask('piedra', 'Toca el piso donde quieres poner la piedra'); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Diplodocus", "shake": "Latigo", "call": "Llamado", "callSnd": "call", "labels": {"brazos": "Patas delanteras", "patas": "Patas traseras"}});
