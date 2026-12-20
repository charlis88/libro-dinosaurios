// Parasaurolofus en realidad aumentada: sopla por su cresta, llama a su cría (que aparece donde el niño toca y corre hacia ella),
// come las plantas que el niño pone y corre alrededor del niño.
import {RA, THREE, rnd} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=11';

let pa = null, paG = null, babyG = null, baby = null, busy = false, plantTex = null, stepPh = 0;
const say = t => ra.msg(t);
const NOSE = 4.6;

const ra = new RA({
  emoji: '🦕', title: 'Parasaurolofus de tamaño real', theName: 'al Parasaurolofus',
  intro: 'Pon un Parasaurolofus en tu casa: ¡9 metros y medio, con una cresta hueca que sonaba como una trompeta! Hazlo cantar y llama a su bebé.',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Parasaurolofus',
  sounds: {call: 'cresta.mp3', baby: 'cria.mp3', chew: 'mastica.mp3', step1: 'pisada1.mp3', step2: 'pisada2.mp3'},
  usdz: 'parasaurolofus.usdz', qlimg: 'parasaurolofus-ql.jpg',
  sizes: {'Tamaño real': 1, 'Tamaño casa': 0.3},
  realText: '🦕 ¡9 metros y medio de largo! Su cresta medía casi un metro.',
  viewDist: 12, viewH: 1.8, shadowSpan: 4, groundColor: 0x7d8f4a, zoneR: 6,
  buttons: [
    {id: 'cresta', label: '🎺 Cresta'}, {id: 'bebe', label: '👶 Bebé'}, {id: 'planta', label: '🌿 Planta'}, {id: 'corre', label: '🏃 Corre'},
  ],
  commands: [
    ['crest', ['canta', 'cresta', 'trompeta', 'llama', 'sing', 'call', 'crest']],
    ['baby', ['bebe', 'bebé', 'cria', 'cría', 'hijo', 'baby']],
    ['plant', ['planta', 'plantas', 'hojas', 'come', 'plant', 'leaves']],
  ],
  help: '<b>Dile al Parasaurolofus</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>🎺 <b>canta</b> / sing · 👶 <b>bebé</b> / baby · 🌿 <b>planta</b> / plant<br>🏃 <b>corre</b> / run · 😴 <b>échate</b> / lie down · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 👶 y 🌿 eliges el lugar: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('parasaurolofus.glb').then(g => { paG = g }), ra.load('parasaurolofus.glb').then(g => { babyG = g }),
  new THREE.TextureLoader().loadAsync('planta.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; plantTex = t })]);

function onPlace(p, yaw) {
  pa = ra.creature(paG, {walkSpeed: .9, run: 'Corre', runSpeed: 4.5, turn: 1.6, accel: 1.2, wander: 4, nose: NOSE, rad: 1.3, ds: 3});
  pa.pos.copy(p); pa.yaw = yaw; pa.home = p.clone(); ra.world.add(pa.obj); pa.to('Quieta', 0);
  ra.play('call', .8);
  say('🦕 ¡Un Parasaurolofus! Mira su cresta larga. Tócale 🎺 para que cante.');
}
const rest = () => { pa.idle(); pa.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; pa.free = true };
const take = () => { busy = ra.busy = true; pa.free = false };
function update() {
  if (!pa) return;
  const a = pa.cur, n = pa.curName;
  if (a && (n === 'Paso' || n === 'Corre')) {
    const d = a.getClip().duration, p = (a.time % d) / d;
    for (const c of [.01, .26, .51, .76]) if ((stepPh < c && p >= c) || (stepPh > p && c < p && stepPh > .9)) ra.play(Math.random() < .5 ? 'step1' : 'step2', n === 'Corre' ? .6 : .4, rnd(1.1, 1.25));
    stepPh = p;
  }
}
function sing() {
  if (busy) return; take();
  pa.act('Llamado', 3, () => { free(); rest() }, [[.5, () => ra.play('call', 1)]]);
  say('🎺 ¡Tuuuu! El aire pasaba por los tubos de su cresta y sonaba como una trompeta gigante.');
}
// the baby appears where you tap, the mother calls, and it runs to her
function callBaby(p) {
  take();
  if (!baby) { baby = ra.creature(babyG, {walkSpeed: .7, run: 'Corre', runSpeed: 3, turn: 3, accel: 2, wander: 1, nose: NOSE * .35, rad: .5, ds: 1}); baby.obj.scale.setScalar(.35); ra.world.add(baby.obj) }
  baby.pos.copy(p); baby.pos.y = 0; baby.yaw = Math.atan2(pa.pos.x - p.x, pa.pos.z - p.z); baby.to('Quieta', 0); baby.free = false;
  say('👶 ¡Una cría! Ahora la mamá la va a llamar…');
  pa.turnTo(p, () => pa.act('Llamado', 3, () => { free(); rest() }, [[.5, () => ra.play('call', 1)], [1.6, () => {
    ra.play('baby', 1);
    const side = new THREE.Vector3(Math.cos(pa.yaw), 0, -Math.sin(pa.yaw)).multiplyScalar(2.2 * ra.k), spot = pa.pos.clone().add(side);
    baby.goto(spot, () => { baby.turnTo(pa.pos, () => baby.hold('Quieta')); ra.play('baby', .8, 1.15); say('💕 ¡Llegó con su mamá! Las crías se quedaban cerca de la manada.') }, {run: true});
  }]]));
}
function makePlant() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({map: plantTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .9});
  for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), m); q.position.y = .55; q.rotation.y = i * Math.PI / 3 + rnd(-.1, .1); q.castShadow = true; g.add(q) }
  return g
}
function plant(p) {
  const f = makePlant(); f.position.copy(p); f.position.y = 0; ra.world.add(f); take();
  say('🌿 ¡Plantas! Con su pico de pato arrancaba hojas, y las masticaba con cientos de dientes.');
  pa.approach(p, NOSE - .2, () => {
    pa.act('Comer', 4, () => { ra.world.remove(f); free(); rest(); say('😋 ¡Rico! Tenía muchísimos dientes en filas, como un rallador.') },
      [[1, () => ra.play('chew', 1)], [2, () => { ra.play('chew', 1); f.scale.multiplyScalar(.7) }], [3, () => f.scale.multiplyScalar(.5)]]);
  });
}
// it runs a big circle around you
function runAround() {
  if (busy) return; take(); const c = ra.camFloorPos(), r = 7 * ra.k; let i = 0;
  say('🏃 ¡Mira cómo corre! Para escapar de los depredadores corría muy rápido.');
  const pts = [0, 1, 2, 3, 4, 5].map(k => c.clone().add(new THREE.Vector3(Math.sin(k * Math.PI / 3) * r, 0, Math.cos(k * Math.PI / 3) * r)));
  const next = () => { if (i >= pts.length) { free(); rest(); say('🦕 ¡Uf! Ya descansa.'); return } pa.goto(pts[i++], next, {run: true}) }; next();
}
function lie() { pa.free = false; pa.hold('Echada'); say('😴 Se echa a descansar. ¡Acércate a ver su cresta!') }
function onButton(id) {
  if (busy && id !== 'cresta') { say('🦕 Espera, está ocupado…'); return }
  if (id === 'cresta') sing(); else if (id === 'bebe') ra.ask('bebe', 'Toca el piso donde quieres que aparezca la cría');
  else if (id === 'planta') ra.ask('planta', 'Toca el piso donde quieres poner las plantas'); else if (id === 'corre') runAround();
}
function onTap(id, p) { if (id === 'bebe') callBaby(p); else if (id === 'planta') plant(p) }
function command(c) {
  if (c === 'speak' || c === 'crest') return sing();
  if (busy && c !== 'stay') { say('🦕 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); pa.free = false; pa.approach(cp, NOSE + 1, () => { pa.hold('Quieta'); say('🦕 ¡Aquí está! Mira de cerca su pico de pato.') }); say('🐾 ¡Te escuchó! Ya viene…'); break }
    case 'stay': pa.free = false; pa.hold('Quieta'); say('🧍 Se queda quieto. ¡Dale la vuelta y mira su cresta!'); break;
    case 'free': pa.free = true; pa.idle(); say('🌿 Anda libre por ahí.'); break;
    case 'sit': case 'lie': lie(); break;
    case 'jump': say('🦕 ¡No saltaba, pero corría en dos patas!'); break;
    case 'run': runAround(); break;
    case 'baby': ra.ask('bebe', 'Toca el piso donde quieres que aparezca la cría'); break;
    case 'eat': case 'plant': ra.ask('planta', 'Toca el piso donde quieres poner las plantas'); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Parasaurolofus", "shake": null, "call": "Llamado", "callSnd": "call", "labels": {"brazos": "Patas delanteras", "patas": "Patas traseras"}});
