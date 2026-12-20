// Compsognathus en realidad aumentada: pequeñito (1 metro, casi todo cola). Persigue y atrapa una lagartija que corre por el piso,
// te sigue como una mascota, corre rapidísimo a tu alrededor, se sienta y pía.
import {RA, THREE, rnd} from '../ra-comun/core.js';
import {armar} from '../ra-comun/armar.js?v=11';

let co = null, coG = null, busy = false, lizTex = null, stepPh = 0, follow = null;
const say = t => ra.msg(t);
const NOSE = .5;

const ra = new RA({
  emoji: '🦖', title: 'Compsognathus de tamaño real', theName: 'al Compsognathus',
  intro: 'Pon un Compsognathus en tu casa: ¡del tamaño de una gallina, con una cola larguísima! Suéltale una lagartija y mira qué rápido corre.',
  placeText: '¡Listo! Toca el piso donde quieres que aparezca el Compsognathus',
  sounds: {call: 'pio.mp3', hiss: 'siseo.mp3', snap: 'picoteo.mp3', step1: 'patita.mp3', step2: 'patita.mp3', gulp: '../tiranosaurio-ra/trago.mp3'},
  usdz: 'compsognathus.usdz', qlimg: 'compsognathus-ql.jpg',
  sizes: {'Tamaño real': 1},
  realText: '🦖 ¡Solo 1 metro de largo, y casi todo es cola! Pesaba como una gallina.',
  viewDist: 2.2, viewH: .6, shadowSpan: .4, groundColor: 0x9a8a5a, zoneR: 2.5,
  buttons: [{id: 'lagartija', label: '🦎 Lagartija'}, {id: 'sigueme', label: '🙋 Sígueme'}, {id: 'corre', label: '🏃 Corre'}, {id: 'sientate', label: '😴 Siéntate'}, {id: 'llamado', label: '📢 Pío'}],
  commands: [
    ['lizard', ['lagartija', 'lagarto', 'caza', 'lizard', 'hunt']],
    ['follow', ['sígueme', 'sigueme', 'sigue', 'conmigo', 'follow', 'follow me']],
    ['call', ['llama', 'pía', 'pia', 'canta', 'call', 'chirp', 'sing']],
  ],
  help: '<b>Dile al Compsognathus</b> (español o inglés):<br>🐾 <b>ven</b> / come · 🧍 <b>quieto</b> / stay · 🌿 <b>libre</b> / free<br>🦎 <b>lagartija</b> / lizard · 🙋 <b>sígueme</b> / follow me<br>😴 <b>siéntate</b> / sit · 🏃 <b>corre</b> / run · 📢 <b>pía</b> / chirp · 🔊 <b>habla</b> / speak<br><small>Toca 🇪🇸/🇺🇸 para cambiar el idioma que escucha. Con 🦎 eliges el lugar: toca el botón y luego el piso.</small>',
  onPlace, onButton, onTap, command, update,
});
armar(ra, {v: 2, nombre: 'Compsognathus', shake: 'Sacudir', call: 'Llamado', callSnd: 'call'});
ra.cfg.ready = Promise.all([ra.load('compsognathus.glb').then(g => { coG = g }),
  new THREE.TextureLoader().loadAsync('lagartija.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; lizTex = t })]);

function onPlace(p, yaw) {
  co = ra.creature(coG, {walkSpeed: .7, run: 'Corre', runSpeed: 3.2, turn: 5, accel: 6, wander: 1.2, nose: NOSE, rad: .15, ds: .35, once: ['Mordida', 'Sacudir', 'Llamado']});
  co.pos.copy(p); co.yaw = yaw; co.home = p.clone(); ra.world.add(co.obj); co.to('Quieta', 0);
  ra.play('call', .8);
  say('🦖 ¡Un Compsognathus! Es pequeñito. Toca 🦎 Lagartija para verlo cazar.');
}
const rest = () => { co.idle(); co.st.wait = rnd(5, 9) };
const free = () => { busy = ra.busy = false; co.free = true };
const take = () => { busy = ra.busy = true; co.free = false };
function update(dt) {
  if (!co) return; const a = co.cur, n = co.curName;
  if (a && (n === 'Paso' || n === 'Corre')) {
    const d = a.getClip().duration, p = (a.time % d) / d;
    for (const k of [.01, .51]) if ((stepPh < k && p >= k) || (stepPh > p && k < p && stepPh > .9)) ra.play('step1', n === 'Corre' ? .35 : .25, rnd(1.1, 1.4));
    stepPh = p;
  }
}
function call() { if (busy && co.state !== 'idle' && co.state !== 'hold') { ra.play('call', 1); return }
  co.act('Llamado', 2.2, () => rest(), [[.3, () => ra.play('call', 1)]]); say('📢 ¡Pío, pío! Quizás sonaba parecido a un ave.') }
// a lizard scurries around the floor; it chases it and snaps it up
function lizard(p) {
  take(); const m = new THREE.Mesh(new THREE.PlaneGeometry(.22, .22 * lizTex.image.height / lizTex.image.width), new THREE.MeshStandardMaterial({map: lizTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide}));
  m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m); g.position.copy(p).setY(.01); ra.world.add(g);
  let dir = rnd(0, 6.28), t = 0, caught = false, turnT = 0;
  const run = dt => { if (caught) return; t += dt; turnT -= dt; if (turnT <= 0) { dir += rnd(-1.6, 1.6); turnT = rnd(.4, 1) }
    const sp = t < 8 ? .9 : .4; g.position.x += Math.cos(dir) * sp * dt; g.position.z += Math.sin(dir) * sp * dt;
    const h = co.home, dx = g.position.x - h.x, dz = g.position.z - h.z; if (Math.hypot(dx, dz) > 2 * ra.k) dir = Math.atan2(-dz, -dx);
    g.rotation.y = -dir; m.position.x = Math.sin(t * 40) * .004 };
  ra.tickers.push(run); ra.play('hiss', .5, 1.4);
  say('🦎 ¡Una lagartija! Corre en zigzag… ¡pero él es más rápido!');
  const chase = () => { if (caught) return; co.approach(g.position.clone().setY(0), NOSE - .15, () => {
    co.act('Mordida', 1, () => {
      if (Math.hypot(g.position.x - co.pos.x, g.position.z - co.pos.z) > NOSE + .35 && t < 20) { chase(); return }
      caught = true; const i = ra.tickers.indexOf(run); if (i >= 0) ra.tickers.splice(i, 1); ra.world.remove(g);
      co.act('Sacudir', 1.4, () => { ra.play('gulp', .6, 1.4); free(); rest(); say('😋 ¡La atrapó! Encontraron un fósil suyo con una lagartija en la barriga.') });
    }, [[.4, () => ra.play('snap', 1)]]);
  }, {run: true}) };
  setTimeout(chase, 700);
}
function followMe() {
  if (busy) return; take(); let t = 0; say('🙋 ¡Te sigue como una mascota! Camina despacio por tu casa.');
  const tick = dt => { t += dt; if (t > 16) { ra.tickers.splice(ra.tickers.indexOf(tick), 1); follow = null; free(); rest(); say('🦖 ¡Se cansó de seguirte! Ahora descansa.'); return } };
  follow = setInterval(() => { if (!follow) return; const cp = ra.camFloorPos(); if (Math.hypot(cp.x - co.pos.x, cp.z - co.pos.z) > .9 * ra.k) co.approach(cp, .6 * ra.k, () => co.hold('Quieta'), {run: Math.hypot(cp.x - co.pos.x, cp.z - co.pos.z) > 2.5}) }, 600);
  ra.tickers.push(tick); setTimeout(() => clearInterval(follow), 16500);
}
function runAround() {
  if (busy) return; take(); const c = ra.camFloorPos(), r = 1.3 * ra.k; let i = 0;
  say('🏃 ¡Zum! Era uno de los dinosaurios más rápidos para su tamaño.');
  const pts = [0, 1, 2, 3, 4, 5, 6, 7].map(k => c.clone().add(new THREE.Vector3(Math.sin(k * Math.PI / 4) * r, 0, Math.cos(k * Math.PI / 4) * r)));
  const next = () => { if (i >= pts.length) { free(); rest(); say('🦖 ¡Uf! Ya descansa.'); return } co.goto(pts[i++], next, {run: true}) }; next();
}
function sit() { if (busy) return; co.free = false; co.hold('Sentada'); say('😴 Se agacha a descansar. ¡Mira qué cola tan larga!') }
function onButton(id) {
  if (id === 'llamado') return call();
  if (busy) { say('🦖 Espera, está ocupado…'); return }
  if (id === 'lagartija') ra.ask('lagartija', 'Toca el piso donde quieres soltar la lagartija');
  else if (id === 'sigueme') followMe(); else if (id === 'corre') runAround(); else if (id === 'sientate') sit();
}
function onTap(id, p) { if (id === 'lagartija') lizard(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦖 ¡Está ocupado! Espera un momento.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); co.free = false; co.approach(cp, .6, () => { co.hold('Quieta'); say('🦖 ¡Aquí está! Agáchate para verlo de cerca.') }, {run: true}); say('🐾 ¡Te escuchó! Ya viene corriendo…'); break }
    case 'stay': co.free = false; co.hold('Quieta'); say('🧍 Se queda quieto. ¡Mira sus patas tan delgadas!'); break;
    case 'free': co.free = true; co.idle(); say('🌿 Anda libre por ahí.'); break;
    case 'sit': case 'lie': sit(); break;
    case 'jump': say('🦖 ¡Era muy ágil y saltaba para atrapar presas!'); break;
    case 'run': runAround(); break;
    case 'lizard': case 'eat': ra.ask('lagartija', 'Toca el piso donde quieres soltar la lagartija'); break;
    case 'follow': followMe(); break;
  }
}
