// Argentinosaurio en realidad aumentada: el gigante más largo. Se pone al lado de un autobús para comparar,
// baja la cabeza a mirar un huevo del tamaño de un melón, come helechos del piso, da pisotones (el teléfono vibra) y llama.
import {RA, THREE, rnd} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop, huevo, botella} from '../ra-comun/props.js?v=2';
usarProps(['bus']);

let ag = null, agG = null, busy = false, busTex = null, stepPh = 0, bus = null, egg = null;
const say = t => ra.msg(t);
const NOSE = 17;   // head from the centre, metres

const ra = new RA({
  emoji: '🦕', title: 'Argentinosaurio de tamaño real', theName: 'al Argentinosaurio',
  intro: 'Pon un Argentinosaurio en un parque grande: ¡35 metros de largo, como tres autobuses en fila! Ponle un autobús al lado para comparar.',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Argentinosaurio (lejos de ti: necesita muchísimo espacio)',
  sounds: {call: 'llamado.mp3', chew: '../braquiosaurio-ra/mastica.mp3', step1: '../braquiosaurio-ra/pisada1.mp3', step2: '../braquiosaurio-ra/pisada2.mp3'},
  usdz: 'argentinosaurio.usdz', qlimg: 'argentinosaurio-ql.jpg',
  sizes: {'Tamaño real': 1, 'Tamaño casa': 0.08},
  realText: '🦕 ¡35 metros de largo! Camina a su lado y cuenta tus pasos: ¡son unos 50!',
  viewDist: 45, viewH: 2, shadowSpan: 14, groundColor: 0x8a8a52, zoneR: 20,
  buttons: [{id: 'bus', label: '🚌 Autobús'}, {id: 'huevo', label: '🥚 Huevo'}, {id: 'comer', label: '🌿 Comer'}, {id: 'pisoton', label: '🦶 Pisotón'}, {id: 'llamado', label: '📢 Llamado'}],
  commands: [
    ['bus', ['autobús', 'autobus', 'bus', 'mide', 'medir', 'measure']],
    ['egg', ['huevo', 'huevos', 'bebé', 'bebe', 'egg', 'baby']],
    ['eat', ['come', 'comer', 'helecho', 'plantas', 'eat', 'plants']],
    ['stomp', ['pisa', 'pisoton', 'pisotón', 'stomp', 'stamp']],
    ['call', ['llama', 'llamado', 'ruge', 'call', 'roar']],
  ],
  help: '<b>Dile al Argentinosaurio</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>🚌 <b>autobús</b> / bus · 🥚 <b>huevo</b> / egg · 🌿 <b>come</b> / eat<br>🦶 <b>pisa</b> / stomp · 📢 <b>llama</b> / call · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 🚌 y 🥚 eliges el lugar: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('argentinosaurio.glb').then(g => { agG = g }),
  new THREE.TextureLoader().loadAsync('bus.jpg').then(t => { t.colorSpace = THREE.SRGBColorSpace; busTex = t })]);

function onPlace(p, yaw) {
  ag = ra.creature(agG, {walkSpeed: 2, run: null, turn: .6, accel: .7, wander: 10, nose: NOSE, rad: 5, ds: 10});
  ag.pos.copy(p); ag.yaw = yaw; ag.home = p.clone(); ra.world.add(ag.obj); ag.to('Quieta', 0);
  ra.play('call', .8);
  say('🦕 ¡Un Argentinosaurio! Gira para verlo todo: de la cabeza a la cola mide 35 metros.');
}
const rest = () => { ag.idle(); ag.st.wait = rnd(9, 14) };
const free = () => { busy = ra.busy = false; ag.free = true };
const take = () => { busy = ra.busy = true; ag.free = false };
function update() {
  if (!ag) return; const a = ag.cur, n = ag.curName;
  if (a && n === 'Paso') {
    const d = a.getClip().duration, p = (a.time % d) / d;
    for (const c of [.01, .26, .51, .76]) if ((stepPh < c && p >= c) || (stepPh > p && c < p && stepPh > .9)) { ra.play(Math.random() < .5 ? 'step1' : 'step2', 1, rnd(.55, .65)); try { navigator.vibrate && navigator.vibrate(60) } catch (e) {} }
    stepPh = p;
  }
}
// ---------- a 12 m bus to compare ----------
function makeBus() {
  const side = new THREE.MeshStandardMaterial({map: busTex, roughness: .5}), side2 = side.clone(), y = new THREE.MeshStandardMaterial({color: 0xf2be1e, roughness: .5});
  side2.map = busTex.clone(); side2.map.wrapS = THREE.RepeatWrapping; side2.map.repeat.x = -1; side2.map.needsUpdate = true;
  const L = 12, H = L * 362 / 1024, Wd = 2.5;
  const m = new THREE.Mesh(new THREE.BoxGeometry(Wd, H, L), [side, side2, y, y, y, y]); m.rotation.y = Math.PI / 2; m.position.y = H / 2; m.castShadow = true;
  const g = new THREE.Group(); { const real = prop('bus', 12); if (real) { real.scale.set(1, .82, .58); g.add(real); return g } } g.add(m); return g;
}
function busCompare(p) {
  take(); if (bus) ra.world.remove(bus); bus = makeBus(); bus.position.copy(p).setY(0);
  const dx = ag.pos.x - p.x, dz = ag.pos.z - p.z; bus.rotation.y = Math.atan2(dx, dz) + Math.PI / 2; ra.world.add(bus);
  say('🚌 ¡Un autobús de 12 metros! Mira qué pequeño se ve a su lado…');
  const side = new THREE.Vector3(Math.sin(bus.rotation.y), 0, Math.cos(bus.rotation.y)).multiplyScalar(7.5).add(p);
  ag.goto(side, () => { ag.act('Llamado', 3, () => { free(); rest(); say('🦕 ¡Mide como tres autobuses en fila, y pesaba como diez elefantes!') }, [[.4, () => ra.play('call', .9)]]) });
}
// ---------- an egg the size of a melon ----------
function eggLook(p) {
  take(); if (egg) ra.world.remove(egg);
  egg = new THREE.Group(); { const e = huevo(.15, .14); e.rotation.z = Math.PI / 2 - .1; e.position.y = .07; egg.add(e) } egg.position.copy(p).setY(0); ra.world.add(egg);
  say('🥚 ¡Un huevo! Era del tamaño de un melón. Mira cómo baja la cabeza para verlo…');
  ag.approach(p, NOSE - 1, () => ag.act('Comer', 4, () => { free(); rest(); say('🐣 De un huevo así salía un bebé pequeñito… ¡que crecía hasta ser un gigante!') }, [[1.2, () => ra.play('call', .3, 1.4)]]));
}
function graze() {
  if (busy) return; take();
  ag.act('Comer', 4, () => { free(); rest(); say('😋 Comía plantas todo el día. ¡Necesitaba muchísima comida!') }, [[1.2, () => ra.play('chew', 1)], [2.2, () => ra.play('chew', 1)], [3, () => ra.play('chew', 1)]]);
  say('🌿 Baja su largo cuello para comer helechos del piso.');
}
function stomp() {
  if (busy) return; take();
  ag.act('Pisoton', 1.8, () => { free(); rest() }, [[.95, () => { ra.play('step1', 1, .45); ra.play('step2', 1, .5); try { navigator.vibrate && navigator.vibrate([150, 40, 250]) } catch (e) {} }]]);
  say('🦶 ¡PUM! Uno de los animales más pesados que caminaron por la Tierra.');
}
function call() {
  if (busy && ag.state !== 'idle' && ag.state !== 'hold') { ra.play('call', 1); return }
  ag.act('Llamado', 3, () => rest(), [[.4, () => ra.play('call', 1)]]);
  say('📢 ¡Su llamado! Quizás se oía desde muy lejos en las llanuras.');
}
function onButton(id) {
  if (id === 'llamado') return call();
  if (busy) { say('🦕 Espera, está ocupado…'); return }
  if (id === 'bus') ra.ask('bus', 'Toca el piso donde quieres poner el autobús');
  else if (id === 'huevo') ra.ask('huevo', 'Toca el piso donde quieres poner el huevo');
  else if (id === 'comer') graze(); else if (id === 'pisoton') stomp();
}
function onTap(id, p) { if (id === 'bus') busCompare(p); else if (id === 'huevo') eggLook(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦕 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); ag.free = false; ag.approach(cp, NOSE + 4, () => { ag.hold('Quieta'); say('🦕 ¡Aquí está! Mira hacia arriba: su cabeza está altísima.') }); say('🐾 ¡Te escuchó! Ya viene… ¡siente sus pisadas!'); break }
    case 'stay': ag.free = false; ag.hold('Quieta'); say('🧍 Se queda quieto. ¡Camina de la cabeza a la cola y cuenta tus pasos!'); break;
    case 'free': ag.free = true; ag.idle(); say('🌿 Anda libre por ahí.'); break;
    case 'sit': case 'lie': say('🦕 ¡Era tan pesado que casi nunca se echaba!'); break;
    case 'jump': say('🦕 ¡Pesaba como diez elefantes! No podía saltar.'); break;
    case 'run': say('🦕 Caminaba despacio, pero cada paso era enorme.'); break;
    case 'bus': ra.ask('bus', 'Toca el piso donde quieres poner el autobús'); break;
    case 'egg': ra.ask('huevo', 'Toca el piso donde quieres poner el huevo'); break;
    case 'eat': graze(); break;
    case 'stomp': stomp(); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Argentinosaurio", "shake": "Alcanzar", "call": "Llamado", "callSnd": "call", "labels": {"brazos": "Patas delanteras", "patas": "Patas traseras"}});
