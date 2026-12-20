// Compsognathus en realidad aumentada: pequeñito (1 metro, casi todo cola). Persigue y atrapa una lagartija que corre por el piso,
// te sigue como una mascota, corre rapidísimo a tu alrededor, se sienta y pía.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=11';

let co = null, coG = null, busy = false, lizTex = null, stepPh = 0, follow = null;
const say = t => ra.msg(t);
const NOSE = .5;

const ra = new RA({
  emoji: '🦖', title: 'Real-size Compsognathus', theName: 'the Compsognathus',
  intro: 'Put a Compsognathus in your home: the size of a chicken, with a very long tail! Release a lizard and see how fast it runs.',
  placeText: 'Ready! Tap the floor where you want the Compsognathus to appear',
  sounds: {call: 'pio.mp3', hiss: 'siseo.mp3', snap: 'picoteo.mp3', step1: 'patita.mp3', step2: 'patita.mp3', gulp: '../tiranosaurio-ra/trago.mp3'},
  usdz: 'compsognathus.usdz', qlimg: 'compsognathus-ql.jpg',
  sizes: {'Real size': 1},
  realText: '🦖 Only 1 metre long, and it is almost all tail! It weighed about as much as a chicken.',
  viewDist: 2.2, viewH: .6, shadowSpan: .4, groundColor: 0x9a8a5a, zoneR: 2.5,
  buttons: [{id: 'lagartija', label: '🦎 Lizard'}, {id: 'sigueme', label: '🙋 Follow me'}, {id: 'corre', label: '🏃 Run'}, {id: 'sientate', label: '😴 Sit'}, {id: 'llamado', label: '📢 Chirp'}],
  commands: [
    ['lizard', ['lagartija', 'lagarto', 'caza', 'lizard', 'hunt']],
    ['follow', ['sígueme', 'sigueme', 'sigue', 'conmigo', 'follow', 'follow me']],
    ['call', ['llama', 'pía', 'pia', 'canta', 'call', 'chirp', 'sing']],
  ],
  help: '<b>Tell the Compsognathus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>🦎 <b>lizard</b> / lagartija · 🙋 <b>follow me</b> / sígueme<br>😴 <b>sit</b> / siéntate · 🏃 <b>run</b> / corre · 📢 <b>chirp</b> / pía · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 🦎 you choose the place: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('compsognathus.glb').then(g => { coG = g }),
  new THREE.TextureLoader().loadAsync('lagartija.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; lizTex = t })]);

function onPlace(p, yaw) {
  co = ra.creature(coG, {walkSpeed: .7, run: 'Corre', runSpeed: 3.2, turn: 5, accel: 6, wander: 1.2, nose: NOSE, rad: .15, ds: .35, once: ['Mordida', 'Sacudir', 'Llamado']});
  co.pos.copy(p); co.yaw = yaw; co.home = p.clone(); ra.world.add(co.obj); co.to('Quieta', 0);
  ra.play('call', .8);
  say('🦖 A Compsognathus! It is tiny. Tap 🦎 Lizard to watch it hunt.');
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
  co.act('Llamado', 2.2, () => rest(), [[.3, () => ra.play('call', 1)]]); say('📢 Cheep, cheep! Maybe it sounded a bit like a bird.') }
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
  say('🦎 A lizard! It runs in zigzags… but the dinosaur is faster!');
  const chase = () => { if (caught) return; co.approach(g.position.clone().setY(0), NOSE - .15, () => {
    co.act('Mordida', 1, () => {
      if (Math.hypot(g.position.x - co.pos.x, g.position.z - co.pos.z) > NOSE + .35 && t < 20) { chase(); return }
      caught = true; const i = ra.tickers.indexOf(run); if (i >= 0) ra.tickers.splice(i, 1); ra.world.remove(g);
      co.act('Sacudir', 1.4, () => { ra.play('gulp', .6, 1.4); free(); rest(); say('😋 It caught it! A fossil was found with a lizard in its tummy.') });
    }, [[.4, () => ra.play('snap', 1)]]);
  }, {run: true}) };
  setTimeout(chase, 700);
}
function followMe() {
  if (busy) return; take(); let t = 0; say('🙋 It follows you like a pet! Walk slowly around your home.');
  const tick = dt => { t += dt; if (t > 16) { ra.tickers.splice(ra.tickers.indexOf(tick), 1); follow = null; free(); rest(); say('🦖 It got tired of following you! Now it rests.'); return } };
  follow = setInterval(() => { if (!follow) return; const cp = ra.camFloorPos(); if (Math.hypot(cp.x - co.pos.x, cp.z - co.pos.z) > .9 * ra.k) co.approach(cp, .6 * ra.k, () => co.hold('Quieta'), {run: Math.hypot(cp.x - co.pos.x, cp.z - co.pos.z) > 2.5}) }, 600);
  ra.tickers.push(tick); setTimeout(() => clearInterval(follow), 16500);
}
function runAround() {
  if (busy) return; take(); const c = ra.camFloorPos(), r = 1.3 * ra.k; let i = 0;
  say('🏃 Zoom! It was one of the fastest dinosaurs for its size.');
  const pts = [0, 1, 2, 3, 4, 5, 6, 7].map(k => c.clone().add(new THREE.Vector3(Math.sin(k * Math.PI / 4) * r, 0, Math.cos(k * Math.PI / 4) * r)));
  const next = () => { if (i >= pts.length) { free(); rest(); say('🦖 Phew! Now it rests.'); return } co.goto(pts[i++], next, {run: true}) }; next();
}
function sit() { if (busy) return; co.free = false; co.hold('Sentada'); say('😴 It crouches down to rest. Look at that long tail!') }
function onButton(id) {
  if (id === 'llamado') return call();
  if (busy) { say('🦖 Wait, it is busy…'); return }
  if (id === 'lagartija') ra.ask('lagartija', 'Tap the floor where you want to release the lizard');
  else if (id === 'sigueme') followMe(); else if (id === 'corre') runAround(); else if (id === 'sientate') sit();
}
function onTap(id, p) { if (id === 'lagartija') lizard(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦖 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); co.free = false; co.approach(cp, .6, () => { co.hold('Quieta'); say('🦖 Here it is! Crouch down to see it up close.') }, {run: true}); say('🐾 It heard you! Here it comes running…'); break }
    case 'stay': co.free = false; co.hold('Quieta'); say('🧍 It stays still. Look at its thin legs!'); break;
    case 'free': co.free = true; co.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': sit(); break;
    case 'jump': say('🦖 It was very nimble and jumped to catch prey!'); break;
    case 'run': runAround(); break;
    case 'lizard': case 'eat': ra.ask('lagartija', 'Tap the floor where you want to release the lizard'); break;
    case 'follow': followMe(); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {v: 2, en: true, nombre: 'Compsognathus', shake: 'Sacudir', call: 'Llamado', callSnd: 'call'});
