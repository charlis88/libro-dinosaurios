// Espinosaurio en realidad aumentada: pesca el pez que el niño pone en el piso, atrapa en el aire el pez que le lanzas,
// muestra su gran vela y ruge.
import {RA, THREE, rnd} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=11';

let sp = null, spG = null, busy = false, fishTex = null, stepPh = 0;
const say = t => ra.msg(t);
const NOSE = 7.2;

const ra = new RA({
  emoji: '🦕', title: 'Espinosaurio de tamaño real', theName: 'al Espinosaurio',
  intro: 'Pon un Espinosaurio en tu patio: ¡15 metros, más largo que un autobús, con una vela en la espalda! Dale peces: los pescaba con su hocico de cocodrilo.',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Espinosaurio (lejos de ti: es muy largo)',
  sounds: {roar: 'rugido.mp3', bite: 'mordida.mp3', splash: 'chapuzon.mp3', step1: 'pisada1.mp3', step2: 'pisada2.mp3'},
  usdz: 'espinosaurio.usdz', qlimg: 'espinosaurio-ql.jpg',
  sizes: {'Tamaño real': 1, 'Tamaño casa': 0.2},
  realText: '🦕 ¡15 metros de largo! El dinosaurio carnívoro más largo que se conoce.',
  viewDist: 18, viewH: 1.8, shadowSpan: 6, groundColor: 0x9c8457, zoneR: 8,
  buttons: [
    {id: 'pez', label: '🐟 Pez'}, {id: 'lanzar', label: '🎯 Lanzar pez'}, {id: 'vela', label: '⛵ Vela'}, {id: 'rugido', label: '📢 Rugido'},
  ],
  commands: [
    ['fish', ['pez', 'pescado', 'pesca', 'fish']],
    ['throw', ['lanza', 'lanzar', 'atrapa', 'throw', 'catch']],
    ['sail', ['vela', 'muestra', 'sail', 'show']],
    ['roar', ['ruge', 'rugido', 'roar']],
  ],
  help: '<b>Dile al Espinosaurio</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>🐟 <b>pez</b> / fish · 🎯 <b>lanza</b> / throw<br>⛵ <b>vela</b> / sail · 📢 <b>ruge</b> / roar · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 🐟 eliges dónde va el pez: toca el botón y luego el piso. Con 🎯 se lo lanzas a la boca.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('espinosaurio.glb').then(g => { spG = g }),
  new THREE.TextureLoader().loadAsync('pez.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; fishTex = t })]);

function onPlace(p, yaw) {
  sp = ra.creature(spG, {walkSpeed: .9, run: null, turn: 1.0, accel: .8, wander: 5, nose: NOSE, rad: 2, ds: 4});
  sp.pos.copy(p); sp.yaw = yaw; sp.home = p.clone(); ra.world.add(sp.obj); sp.to('Quieta', 0);
  ra.play('roar', .7, 1.15);
  say('🦕 ¡Un Espinosaurio! Mira su vela y su hocico largo como de cocodrilo. Dile "¡ven!" o dale un pez.');
}
const rest = () => { sp.idle(); sp.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; sp.free = true };
const take = () => { busy = ra.busy = true; sp.free = false };
function update() {
  if (!sp) return;
  const a = sp.cur, n = sp.curName;
  if (a && n === 'Paso') {
    const d = a.getClip().duration, p = (a.time % d) / d;
    for (const c of [.01, .26, .51, .76]) if ((stepPh < c && p >= c) || (stepPh > p && c < p && stepPh > .9)) ra.play(Math.random() < .5 ? 'step1' : 'step2', .5, rnd(1.0, 1.15));
    stepPh = p;
  }
}
function makeFish() {
  const m = new THREE.MeshStandardMaterial({map: fishTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .6});
  const q = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6 * 177 / 700), m); q.castShadow = true; const g = new THREE.Group(); g.add(q); return g
}
// a fish flopping on the floor: it walks over, lunges down and snaps it
function fish(p) {
  const f = makeFish(); f.position.copy(p); f.position.y = .15; f.rotation.x = -Math.PI / 2 * .9; ra.world.add(f); take();
  let t = 0; const flop = dt => { t += dt; if (!f.parent) { ra.tickers.splice(ra.tickers.indexOf(flop), 1); return } f.position.y = .15 + Math.abs(Math.sin(t * 6)) * .18; f.rotation.z = Math.sin(t * 9) * .4 }; ra.tickers.push(flop);
  say('🐟 ¡Un pez! El Espinosaurio comía muchísimos peces… ¡algunos más grandes que tú!');
  sp.approach(p, NOSE - .3, () => {
    sp.act('Pescar', 1.8, () => { sp.act('Comer', 3, () => { free(); rest(); say('😋 ¡Ñam! Sus dientes rectos y puntiagudos sujetaban los peces resbalosos.') }) },
      [[.4, () => ra.play('splash', .8)], [.5, () => { ra.play('bite', 1); ra.world.remove(f) }]]);
  });
}
// throw a fish at its head: it snaps it in the air
function throwFish() {
  if (busy) return; take();
  const head = new THREE.Vector3(); sp.obj.updateMatrixWorld(true);
  const nose = sp.pos.clone().add(sp.fwd().multiplyScalar(NOSE * ra.k)); nose.y = 2.6 * ra.k;
  const start = ra.camPos().clone(), f = makeFish(); f.position.copy(start); ra.world.add(f);
  sp.turnTo(ra.camFloorPos(), () => {});
  let t = 0; const dur = 1.1; say('🎯 ¡Allá va!');
  const fly = dt => { t += dt; const u = Math.min(1, t / dur); f.position.lerpVectors(start, nose, u); f.position.y += Math.sin(u * Math.PI) * 1.5 * ra.k; f.rotation.z += dt * 10;
    if (u >= .55 && !f.userData.s) { f.userData.s = 1; sp.act('Pescar', 1.8, () => { free(); rest(); say('🦕 ¡Lo atrapó en el aire! Así cazaba peces en el río, con un golpe rápido de su hocico.') }, [[.5, () => ra.play('bite', 1)]]) }
    if (u >= 1) { ra.world.remove(f); ra.tickers.splice(ra.tickers.indexOf(fly), 1) } };
  ra.tickers.push(fly);
}
function sail() {
  if (busy) return; take();
  sp.act('Vela', 3, () => { free(); rest() }, [[.8, () => ra.play('roar', .6, 1.2)]]);
  say('⛵ ¡Muestra su vela! Medía casi 2 metros: quizás la usaba para lucirse y que otros lo vieran de lejos.');
}
function roar() {
  if (busy) return;
  sp.act('Rugido', 3, () => rest(), [[.5, () => ra.play('roar', 1, 1.15)]]);
  say('📢 ¡Ruge! Su cabeza era larga y estrecha, como la de un cocodrilo.');
}
function onButton(id) {
  if (busy && id !== 'rugido') { say('🦕 Espera, está ocupado…'); return }
  if (id === 'pez') ra.ask('pez', 'Toca el piso donde quieres poner el pez');
  else if (id === 'lanzar') throwFish(); else if (id === 'vela') sail(); else if (id === 'rugido') roar();
}
function onTap(id, p) { if (id === 'pez') fish(p) }
function command(c) {
  if (c === 'speak' || c === 'roar') return roar();
  if (busy && c !== 'stay') { say('🦕 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); sp.free = false; sp.approach(cp, NOSE + 1.5, () => { sp.hold('Quieta'); say('🦕 ¡Aquí está! Mira de cerca sus dientes rectos, como agujas.') }); say('🐾 ¡Te escuchó! Ya viene…'); break }
    case 'stay': sp.free = false; sp.hold('Quieta'); say('🧍 Se queda quieto. ¡Camina a su lado y mira lo larga que es su cola!'); break;
    case 'free': sp.free = true; sp.idle(); say('🌿 Anda libre por ahí.'); break;
    case 'sit': case 'lie': say('🦕 Prefería meterse al agua para descansar.'); break;
    case 'jump': say('🦕 ¡Era demasiado pesado para saltar! Pero nadaba muy bien.'); break;
    case 'run': say('🦕 En tierra era lento: ¡era mucho mejor nadando!'); break;
    case 'eat': case 'fish': ra.ask('pez', 'Toca el piso donde quieres poner el pez'); break;
    case 'throw': throwFish(); break;
    case 'sail': sail(); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Espinosaurio", "shake": "Vela", "call": "Rugido", "callSnd": "roar", "labels": {"brazos": "Patas delanteras", "patas": "Patas traseras"}});
