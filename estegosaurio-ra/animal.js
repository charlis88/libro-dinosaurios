// Estegosaurio en realidad aumentada: come plantas bajas donde el niño las pone, da coletazos con las púas de su cola a lo que pongas detrás, brama y descansa.
import {RA, THREE, rnd, angTo} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop, huevo, botella} from '../ra-comun/props.js?v=2';
usarProps(['tronco']);

let steg = null, stegG = null, busy = false, plantTex = null;
const say = t => ra.msg(t);
const NOSE = 4.2, TAIL = 4.2;   // head and tail tip from the centre, metres

const ra = new RA({
  emoji: '🦕', title: 'Estegosaurio de tamaño real', theName: 'al Estegosaurio',
  intro: 'Pon un Estegosaurio en el patio: ¡8 metros y medio, con placas más altas que tú! Dale plantas bajitas y pon algo detrás de él para ver su coletazo con púas.',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Estegosaurio',
  sounds: {bram: 'bramido.mp3', chew: 'mastica.mp3', hit: 'golpe.mp3', whoosh: 'coletazo.mp3'},
  usdz: 'estegosaurio.usdz', qlimg: 'estegosaurio-ql.jpg',
  sizes: {'Tamaño real': 1, 'Tamaño casa': 0.3},
  realText: '🦕 ¡8 metros y medio de largo y 4 de alto con sus placas! Pesaba como dos elefantes pequeños.',
  viewDist: 12, viewH: 1.8, shadowSpan: 4, groundColor: 0x7d8f4a, zoneR: 5,
  buttons: [
    {id: 'planta', label: '🌿 Planta'}, {id: 'coletazo', label: '💥 Coletazo'}, {id: 'bramido', label: '📢 Bramido'}, {id: 'descansar', label: '😴 Descansar'},
  ],
  commands: [
    ['plant', ['planta', 'plantas', 'helecho', 'hojas', 'plant', 'fern', 'leaves']],
    ['tail', ['cola', 'coletazo', 'pega', 'golpea', 'puas', 'púas', 'tail', 'hit', 'spikes']],
    ['bellow', ['brama', 'bramido', 'ruge', 'rugido', 'bellow', 'roar']],
  ],
  help: '<b>Dile al Estegosaurio</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>😴 <b>échate</b> / lie down · 🌿 <b>planta</b> / plant<br>💥 <b>coletazo</b> / tail · 📢 <b>ruge</b> / roar · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 🌿 y 💥 eliges el lugar: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, command,
});
ra.cfg.ready = Promise.all([ra.load('estegosaurio.glb').then(g => { stegG = g }), new THREE.TextureLoader().loadAsync('cica.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; plantTex = t })]);

function onPlace(p, yaw) {
  steg = ra.creature(stegG, {walkSpeed: .55, run: null, turn: 1.4, accel: 1, wander: 3, nose: NOSE, rad: 1.2, ds: 3});
  steg.pos.copy(p); steg.yaw = yaw; steg.home = p.clone(); ra.world.add(steg.obj); steg.to('Quieta', 0);
  ra.play('bram', .8);
  say('🦕 ¡Un Estegosaurio! Mira sus placas: ¡más altas que tú! Dile "¡ven!" o usa los botones.');
}
const rest = () => { steg.idle(); steg.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; steg.free = true };
const take = () => { busy = ra.busy = true; steg.free = false };
function makePlant() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({map: plantTex, transparent: true, alphaTest: .45, side: THREE.DoubleSide, roughness: .9});
  for (let i = 0; i < 4; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .76), m); q.position.y = .37; q.rotation.y = i * Math.PI / 4 + rnd(-.1, .1); q.castShadow = true; g.add(q) }
  return g
}
function plant(p) {
  const f = makePlant(); f.position.copy(p); f.position.y = 0; ra.world.add(f); take();
  say('🌿 ¡Una cica! El Estegosaurio comía plantas bajitas: su cabeza iba cerca del suelo.');
  steg.approach(p, NOSE - .1, () => {
    steg.act('Comer', 6, () => { ra.world.remove(f); free(); rest(); say('😋 ¡Rico! Su cerebro era pequeñito, como un limón… ¡pero comía todo el día!') },
      [[1, () => ra.play('chew', 1)], [2.2, () => { ra.play('chew', 1); f.scale.multiplyScalar(.7) }], [3.4, () => { ra.play('chew', 1); f.scale.multiplyScalar(.6) }], [4.6, () => f.scale.multiplyScalar(.4)]]);
  });
}
function makeLog() {
  const g = new THREE.Group(), bark = new THREE.MeshStandardMaterial({color: 0x6b4a2b, roughness: 1}), cut = new THREE.MeshStandardMaterial({color: 0xc9a46a, roughness: .9});
  const real = prop('tronco', 1.8); if (real) { real.rotation.y = Math.PI / 2; g.add(real); return g }
  const c = new THREE.Mesh(new THREE.CylinderGeometry(.28, .3, 1.8, 16, 1), [bark, cut, cut]); c.rotation.x = Math.PI / 2; c.position.y = .3; c.castShadow = true; g.add(c); return g
}
// the boy puts something on the floor; the Stegosaurus turns its BACK to it and strikes it with the spiked tail
function tail(p) {
  const L = makeLog(); L.position.copy(p); L.position.y = 0; ra.world.add(L); take();
  say('🪵 Puso eso detrás… ¡mira su cola con púas!');
  const dir = steg.pos.clone().sub(p).setY(0).normalize(), spot = p.clone().addScaledVector(dir, TAIL - .6);
  steg.goto(spot, () => {
    steg.turnTo(spot.clone().addScaledVector(dir, 5), () => {   // faces away from the target: tail toward it
      steg.act('Coletazo', 1.6, () => { free(); rest(); say('💥 ¡PUM! Encontraron un hueso de Alosaurio con un agujero hecho por una púa como estas.') },
        [[.2, () => ra.play('whoosh', 1)], [.45, () => knock(L, steg.fwd().negate())]], .15);
    });
  }, {dist: .3});
}
function knock(L, dir) {
  ra.play('hit', 1); let t = 0; const side = new THREE.Vector3(dir.z, 0, -dir.x);
  const f = dt => { t += dt; if (!L.parent) return; const u = Math.min(1, t / 1.1);
    L.position.addScaledVector(side, dt * 3.5 * (1 - u)); L.position.addScaledVector(dir, dt * 1.5 * (1 - u)); L.position.y = Math.sin(u * Math.PI) * .5; L.rotation.y += dt * 5 * (1 - u);
    if (t > 6) { ra.world.remove(L); ra.tickers.splice(ra.tickers.indexOf(f), 1) } };
  ra.tickers.push(f);
}
function bellow() { if (busy) return; steg.act('Bramido', 3, () => rest(), [[.4, () => ra.play('bram', 1)]]);
  say('📢 ¡Bramido! Nadie sabe bien cómo sonaba… quizás un sonido grave, como un gran ¡muuu!') }
function lie() { steg.free = false; steg.hold('Echada'); say('😴 Se echa a descansar. ¡Rodéalo y cuenta sus placas! Tenía 17.') }

function onButton(id) {
  if (busy && id !== 'bramido') { say('🦕 Espera, está ocupado…'); return }
  if (id === 'planta') ra.ask('planta', 'Toca el piso donde quieres poner la planta');
  else if (id === 'coletazo') ra.ask('coletazo', 'Toca el piso donde quieres poner el tronco');
  else if (id === 'bramido') bellow(); else if (id === 'descansar') lie();
}
function onTap(id, p) { if (id === 'planta') plant(p); else if (id === 'coletazo') tail(p) }
function command(c) {
  if (c === 'speak' || c === 'bellow') return bellow();
  if (busy && c !== 'stay') { say('🦕 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); steg.free = false; steg.approach(cp, NOSE + 1.5, () => { steg.hold('Quieta'); say('🦕 ¡Aquí está! Mira su cabeza pequeña… y sus placas enormes.') }); say('🐾 ¡Te escuchó! Ya viene… despacito.'); break }
    case 'stay': steg.free = false; steg.hold('Quieta'); say('🧍 Se queda quieto. ¡Dale la vuelta y mira las cuatro púas de su cola!'); break;
    case 'free': steg.free = true; steg.idle(); say('🌿 Anda libre por ahí.'); break;
    case 'sit': case 'lie': lie(); break;
    case 'jump': say('🦕 ¡Era demasiado pesado para saltar!'); break;
    case 'run': say('🦕 El Estegosaurio era lento: caminaba tranquilo, ¡como un elefante!'); break;
    case 'eat': case 'plant': ra.ask('planta', 'Toca el piso donde quieres poner la planta'); break;
    case 'tail': ra.ask('coletazo', 'Toca el piso donde quieres poner el tronco'); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Estegosaurio", "shake": "Coletazo", "call": "Bramido", "callSnd": "bram", "labels": {"brazos": "Patas delanteras", "patas": "Patas traseras"}});
