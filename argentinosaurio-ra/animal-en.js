// Argentinosaurio en realidad aumentada: el gigante más largo. Se pone al lado de un autobús para comparar,
// baja la cabeza a mirar un huevo del tamaño de un melón, come helechos del piso, da pisotones (el teléfono vibra) y llama.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop, huevo, botella} from '../ra-comun/props.js?v=2';
usarProps(['bus']);

let ag = null, agG = null, busy = false, busTex = null, stepPh = 0, bus = null, egg = null;
const say = t => ra.msg(t);
const NOSE = 17;   // head from the centre, metres

const ra = new RA({
  emoji: '🦕', title: 'Real-size Argentinosaurus', theName: 'the Argentinosaurus',
  intro: 'Put an Argentinosaurus in a big park: 35 metres long, like three buses in a row! Put a bus next to it to compare.',
  placeText: 'Ready! Tap the floor where you want the Argentinosaurus to appear (far from you: it needs lots of space)',
  sounds: {call: 'llamado.mp3', chew: '../braquiosaurio-ra/mastica.mp3', step1: '../braquiosaurio-ra/pisada1.mp3', step2: '../braquiosaurio-ra/pisada2.mp3'},
  usdz: 'argentinosaurio.usdz', qlimg: 'argentinosaurio-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.08},
  realText: '🦕 35 metres long! Walk beside it and count your steps: about 50!',
  viewDist: 45, viewH: 2, shadowSpan: 14, groundColor: 0x8a8a52, zoneR: 20,
  buttons: [{id: 'bus', label: '🚌 Bus'}, {id: 'huevo', label: '🥚 Egg'}, {id: 'comer', label: '🌿 Eat'}, {id: 'pisoton', label: '🦶 Stomp'}, {id: 'llamado', label: '📢 Call'}],
  commands: [
    ['bus', ['autobús', 'autobus', 'bus', 'mide', 'medir', 'measure']],
    ['egg', ['huevo', 'huevos', 'bebé', 'bebe', 'egg', 'baby']],
    ['eat', ['come', 'comer', 'helecho', 'plantas', 'eat', 'plants']],
    ['stomp', ['pisa', 'pisoton', 'pisotón', 'stomp', 'stamp']],
    ['call', ['llama', 'llamado', 'ruge', 'call', 'roar']],
  ],
  help: '<b>Tell the Argentinosaurus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>🚌 <b>bus</b> / autobús · 🥚 <b>egg</b> / huevo · 🌿 <b>eat</b> / come<br>🦶 <b>stomp</b> / pisa · 📢 <b>call</b> / llama · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 🚌 and 🥚 you choose the place: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('argentinosaurio.glb').then(g => { agG = g }),
  new THREE.TextureLoader().loadAsync('bus.jpg').then(t => { t.colorSpace = THREE.SRGBColorSpace; busTex = t })]);

function onPlace(p, yaw) {
  ag = ra.creature(agG, {walkSpeed: 2, run: null, turn: .6, accel: .7, wander: 10, nose: NOSE, rad: 5, ds: 10});
  ag.pos.copy(p); ag.yaw = yaw; ag.home = p.clone(); ra.world.add(ag.obj); ag.to('Quieta', 0);
  ra.play('call', .8);
  say('🦕 An Argentinosaurus! Turn around to see all of it: 35 metres from head to tail.');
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
  say('🚌 A 12-metre bus! Look how small it seems next to it…');
  const side = new THREE.Vector3(Math.sin(bus.rotation.y), 0, Math.cos(bus.rotation.y)).multiplyScalar(7.5).add(p);
  ag.goto(side, () => { ag.act('Llamado', 3, () => { free(); rest(); say('🦕 It is as long as three buses in a row, and it weighed as much as ten elephants!') }, [[.4, () => ra.play('call', .9)]]) });
}
// ---------- an egg the size of a melon ----------
function eggLook(p) {
  take(); if (egg) ra.world.remove(egg);
  egg = new THREE.Group(); { const e = huevo(.15, .14); e.rotation.z = Math.PI / 2 - .1; e.position.y = .07; egg.add(e) } egg.position.copy(p).setY(0); ra.world.add(egg);
  say('🥚 An egg! It was the size of a melon. Watch it lower its head to look…');
  ag.approach(p, NOSE - 1, () => ag.act('Comer', 4, () => { free(); rest(); say('🐣 A tiny baby hatched from an egg like this… and grew into a giant!') }, [[1.2, () => ra.play('call', .3, 1.4)]]));
}
function graze() {
  if (busy) return; take();
  ag.act('Comer', 4, () => { free(); rest(); say('😋 It ate plants all day long. It needed so much food!') }, [[1.2, () => ra.play('chew', 1)], [2.2, () => ra.play('chew', 1)], [3, () => ra.play('chew', 1)]]);
  say('🌿 It lowers its long neck to eat ferns from the ground.');
}
function stomp() {
  if (busy) return; take();
  ag.act('Pisoton', 1.8, () => { free(); rest() }, [[.95, () => { ra.play('step1', 1, .45); ra.play('step2', 1, .5); try { navigator.vibrate && navigator.vibrate([150, 40, 250]) } catch (e) {} }]]);
  say('🦶 BOOM! One of the heaviest animals that ever walked on Earth.');
}
function call() {
  if (busy && ag.state !== 'idle' && ag.state !== 'hold') { ra.play('call', 1); return }
  ag.act('Llamado', 3, () => rest(), [[.4, () => ra.play('call', 1)]]);
  say('📢 Its call! Maybe it could be heard far away across the plains.');
}
function onButton(id) {
  if (id === 'llamado') return call();
  if (busy) { say('🦕 Wait, it is busy…'); return }
  if (id === 'bus') ra.ask('bus', 'Tap the floor where you want to put the bus');
  else if (id === 'huevo') ra.ask('huevo', 'Tap the floor where you want to put the egg');
  else if (id === 'comer') graze(); else if (id === 'pisoton') stomp();
}
function onTap(id, p) { if (id === 'bus') busCompare(p); else if (id === 'huevo') eggLook(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦕 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); ag.free = false; ag.approach(cp, NOSE + 4, () => { ag.hold('Quieta'); say('🦕 Here it is! Look up: its head is so high.') }); say('🐾 It heard you! Here it comes… feel its footsteps!'); break }
    case 'stay': ag.free = false; ag.hold('Quieta'); say('🧍 It stays still. Walk from its head to its tail and count your steps!'); break;
    case 'free': ag.free = true; ag.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': say('🦕 It was so heavy that it almost never lay down!'); break;
    case 'jump': say('🦕 It weighed as much as ten elephants! It could not jump.'); break;
    case 'run': say('🦕 It walked slowly, but every step was huge.'); break;
    case 'bus': ra.ask('bus', 'Tap the floor where you want to put the bus'); break;
    case 'egg': ra.ask('huevo', 'Tap the floor where you want to put the egg'); break;
    case 'eat': graze(); break;
    case 'stomp': stomp(); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Argentinosaurus", "shake": "Alcanzar", "call": "Llamado", "callSnd": "call", "labels": {"brazos": "Front legs", "patas": "Back legs"}});
