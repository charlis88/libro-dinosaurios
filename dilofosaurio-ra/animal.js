// Dilofosaurio en realidad aumentada: persigue y atrapa una libélula gigante que vuela por tu cuarto,
// come el pez que pones en el piso, luce sus dos crestas (cambian de color), llama y corre alrededor del niño.
import {RA, THREE, rnd, attach, detach} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=10';

let di = null, diG = null, busy = false, flyTex = null, fishTex = null, hues = [0, .55, .08, .75, .33], hueI = 0, mats = [];
const say = t => ra.msg(t);
const NOSE = 3.4;

const ra = new RA({
  emoji: '🦖', title: 'Dilofosaurio de tamaño real', theName: 'al Dilofosaurio',
  intro: 'Pon un Dilofosaurio en tu casa: 7 metros, con dos crestas delgadas en la cabeza. ¡Suéltale una libélula gigante y mira cómo la atrapa!',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Dilofosaurio',
  sounds: {call: 'llamado.mp3', snap: '../tiranosaurio-ra/mordida.mp3', gulp: '../tiranosaurio-ra/trago.mp3', step1: '../parasaurolofus-ra/pisada1.mp3', step2: '../parasaurolofus-ra/pisada2.mp3', buzz: '../ra-comun/snd/alas.mp3'},
  usdz: 'dilofosaurio.usdz', qlimg: 'dilofosaurio-ql.jpg',
  sizes: {'Tamaño real': 1, 'Tamaño casa': 0.3},
  realText: '🦖 ¡7 metros de largo y casi 4 de alto con sus crestas!',
  viewDist: 10, viewH: 1.8, shadowSpan: 3, groundColor: 0x7a7a4a, zoneR: 6,
  buttons: [{id: 'libelula', label: '🪰 Libélula'}, {id: 'pez', label: '🐟 Pez'}, {id: 'crestas', label: '🎨 Crestas'}, {id: 'llamado', label: '📢 Llamado'}, {id: 'corre', label: '🏃 Corre'}],
  commands: [
    ['bug', ['libélula', 'libelula', 'insecto', 'caza', 'bug', 'dragonfly', 'hunt']],
    ['fish', ['pez', 'pescado', 'come', 'fish', 'eat']],
    ['crest', ['cresta', 'crestas', 'color', 'colores', 'crest', 'colors']],
    ['call', ['llama', 'llamado', 'ruge', 'call', 'roar']],
  ],
  help: '<b>Dile al Dilofosaurio</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>🪰 <b>libélula</b> / dragonfly · 🐟 <b>pez</b> / fish · 🎨 <b>crestas</b> / crest<br>📢 <b>llama</b> / call · 🏃 <b>corre</b> / run · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 🪰 y 🐟 eliges el lugar: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('dilofosaurio.glb').then(g => { diG = g }),
  new THREE.TextureLoader().loadAsync('libelula.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; flyTex = t }),
  new THREE.TextureLoader().loadAsync('../pteranodon-ra/pez.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; fishTex = t })]);

function onPlace(p, yaw) {
  di = ra.creature(diG, {walkSpeed: 1.5, run: 'Corre', runSpeed: 6, turn: 2, accel: 2, wander: 4, nose: NOSE, rad: 1.2, ds: 2.5, once: ['Mordida', 'Sacudir', 'Llamado']});
  di.pos.copy(p); di.yaw = yaw; di.home = p.clone(); ra.world.add(di.obj); di.to('Quieta', 0);
  di.obj.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); mats.push(o.material) } });
  ra.play('call', .8);
  say('🦖 ¡Un Dilofosaurio! Mira sus dos crestas. Toca 🪰 Libélula para que cace.');
}
const rest = () => { di.idle(); di.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; di.free = true };
const take = () => { busy = ra.busy = true; di.free = false };
let sp = 0;
function update() {
  if (!di) return; const a = di.cur, n = di.curName; if (!a || (n !== 'Paso' && n !== 'Corre')) return;
  const d = a.getClip().duration, p = (a.time % d) / d;
  for (const k of [.01, .51]) if ((sp < k && p >= k) || (sp > p && k < p && sp > .9)) ra.play(Math.random() < .5 ? 'step1' : 'step2', n === 'Corre' ? .5 : .3, rnd(1.2, 1.4));
  sp = p;
}
function call() { if (busy && di.state !== 'idle' && di.state !== 'hold') { ra.play('call', 1); return }
  di.act('Llamado', 2.4, () => rest(), [[.3, () => ra.play('call', 1)]]); say('📢 ¡Iiirrr! Nadie sabe cómo sonaba, pero quizás llamaba a los suyos desde lejos.') }
// a giant dragonfly flies around near where you tap; it chases it and snaps it out of the air
function dragonfly(p) {
  take(); const m = new THREE.Mesh(new THREE.PlaneGeometry(.7, .7), new THREE.MeshStandardMaterial({map: flyTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide}));
  const g = new THREE.Group(); g.add(m); m.rotation.x = -Math.PI / 2; ra.world.add(g); let t = 0, caught = false; const c0 = p.clone();
  const hover = dt => { if (caught) return; t += dt; g.position.set(c0.x + Math.sin(t * .9) * 2.2, 3.1 + Math.sin(t * 2.3) * .3, c0.z + Math.cos(t * .7) * 2.2); g.rotation.y = t * .9; m.scale.set(1, 1 + .15 * Math.sin(t * 50), 1) };
  ra.tickers.push(hover); ra.playLoop('buzz', .25, 1.8);
  say('🪰 ¡Una libélula gigante! Mira cómo la sigue con la mirada…');
  const chase = () => { if (caught) return; const tgt = g.position.clone().setY(0); di.approach(tgt, NOSE - .3, () => {
    di.act('Mordida', 1.4, () => {
      if (Math.hypot(g.position.x - di.pos.x, g.position.z - di.pos.z) > NOSE + 1.5 && t < 25) { say('💨 ¡Se le escapó! Lo intenta otra vez…'); chase(); return }
      caught = true; ra.stop('buzz'); const i = ra.tickers.indexOf(hover); if (i >= 0) ra.tickers.splice(i, 1); const k = attach(ra, g, di, 'nose', new THREE.Vector3(0, 0, 0));
      di.act('Sacudir', 1.6, () => { detach(ra, k); ra.world.remove(g); ra.play('gulp', .8); free(); rest(); say('😋 ¡La atrapó! En esa época había libélulas tan grandes como un cuervo.') });
    }, [[.6, () => ra.play('snap', 1)]]);
  }, {run: true}) };
  setTimeout(chase, 1200);
}
function fish(p) {
  take(); const m = new THREE.Mesh(new THREE.PlaneGeometry(.55, .55 * fishTex.image.height / fishTex.image.width), new THREE.MeshStandardMaterial({map: fishTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .35, metalness: .2}));
  m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m); g.position.copy(p).setY(.03); g.rotation.y = rnd(0, 6.28); ra.world.add(g);
  say('🐟 ¡Un pez! Vivía cerca de lagos y quizás pescaba como las garzas.');
  di.approach(p, NOSE - .4, () => di.act('Comer', 3, () => { ra.world.remove(g); free(); rest(); say('😋 ¡Ñam! Tenía un hocico largo con dientes finos.') }, [[.8, () => ra.play('snap', .8)], [1.8, () => { ra.play('gulp', .9); g.scale.multiplyScalar(.5) }]]));
}
function crests() {
  if (busy) return; hueI = (hueI + 1) % hues.length; const h = hues[hueI];
  for (const m of mats) { if (!m.userData.c0) m.userData.c0 = m.color.clone(); m.color.copy(m.userData.c0); if (hueI) m.color.setHSL(h, .45, .78) }
  di.act('Llamado', 2.4, () => rest(), [[.3, () => ra.play('call', .8, 1.1)]]);
  say(hueI ? '🎨 ¡Nuevo color! Nadie sabe de qué color era: ¡quizás tenía crestas de colores para lucirse!' : '🎨 Volvió a sus colores de antes.');
}
function runAround() {
  if (busy) return; take(); const c = ra.camFloorPos(), r = 6 * ra.k; let i = 0;
  say('🏃 ¡Mira cómo corre! Era delgado y ágil.');
  const pts = [0, 1, 2, 3, 4, 5].map(k => c.clone().add(new THREE.Vector3(Math.sin(k * Math.PI / 3) * r, 0, Math.cos(k * Math.PI / 3) * r)));
  const next = () => { if (i >= pts.length) { free(); rest(); say('🦖 ¡Uf! Ya descansa.'); return } di.goto(pts[i++], next, {run: true}) }; next();
}
function onButton(id) {
  if (id === 'llamado') return call();
  if (busy) { say('🦖 Espera, está ocupado…'); return }
  if (id === 'libelula') ra.ask('libelula', 'Toca el piso donde quieres soltar la libélula'); else if (id === 'pez') ra.ask('pez', 'Toca el piso donde quieres poner el pez');
  else if (id === 'crestas') crests(); else if (id === 'corre') runAround();
}
function onTap(id, p) { if (id === 'libelula') dragonfly(p); else if (id === 'pez') fish(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦖 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); di.free = false; di.approach(cp, NOSE + 1, () => { di.hold('Quieta'); say('🦖 ¡Aquí está! Mira sus dos crestas delgadas.') }); say('🐾 ¡Te escuchó! Ya viene…'); break }
    case 'stay': di.free = false; di.hold('Quieta'); say('🧍 Se queda quieto. ¡Dale la vuelta y mira sus crestas!'); break;
    case 'free': di.free = true; di.idle(); say('🌿 Anda libre por ahí.'); break;
    case 'sit': case 'lie': di.free = false; di.hold('Sentada'); say('😴 Se agacha a descansar.'); break;
    case 'jump': say('🦖 ¡No saltaba, pero corría muy rápido!'); break;
    case 'run': runAround(); break;
    case 'bug': ra.ask('libelula', 'Toca el piso donde quieres soltar la libélula'); break;
    case 'fish': case 'eat': ra.ask('pez', 'Toca el piso donde quieres poner el pez'); break;
    case 'crest': crests(); break;
  }
}

// Armar el esqueleto y volver a la vida (ra-comun/armar.js)
armar(ra, {"v": 2, "nombre": "Dilofosaurio", "shake": "Sacudir", "call": "Llamado", "callSnd": "call", "labels": {}});
