// Tiranosaurio rex en realidad aumentada: tamaño real, pisadas que retumban, viene cuando lo llamas, le lanzas piedras o una pelota,
// le das carne o le sueltas una presa viva donde quieras, ruge con la boca cerrada, se echa a descansar.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop, huevo, botella} from '../ra-comun/props.js?v=2';
usarProps(['roca', 'pelota']);

let rex = null, rexG = null, meatG = null, preyG = null, busy = false, energy = 1, ko = false, lastBreath = 0, stepPh = 0;
const say = t => ra.msg(t);
const NOSE = 5.9;

const ra = new RA({
  emoji: '🦖', title: 'Real-size Tyrannosaurus rex', theName: 'the T. rex',
  intro: 'Go outside and place a real T. rex: 12 metres long! Call it, give it meat, release some prey or throw a stone at it… carefully!',
  placeText: 'Ready! Tap the floor where you want the T. rex to appear (far from you, it needs lots of space)',
  sounds: {roar1: 'rugido_cerrado1.mp3', roar2: 'rugido_cerrado2.mp3', step1: 'pisada1.mp3', step2: 'pisada2.mp3', breath: 'respira.mp3', breathHard: 'respira_fuerte.mp3',
           sniff: 'olfatea.mp3', bite: 'mordida.mp3', hit: 'golpe.mp3', bounce: 'rebote.mp3', growl: 'grunido.mp3', glass: 'vidrio.mp3'},
  usdz: 'tiranosaurio.usdz', qlimg: 'tiranosaurio-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.3},
  realText: '🦖 12 metres long and 4 metres tall at the hip! Longer than a school bus.',
  viewDist: 16, viewH: 2.5, shadowSpan: 6, groundColor: 0x7c8a55, zoneR: 7,
  buttons: [
    {id: 'carne', label: '🍖 Meat'}, {id: 'presa', label: '🦎 Prey'}, {id: 'piedra', label: '🪨 Stone'}, {id: 'pelota', label: '⚽ Ball'}, {id: 'botella', label: '🍾 Bottle'},
    {id: 'rugido', label: '📢 Roar'}, {id: 'descansar', label: '😴 Rest'},
  ],
  commands: [
    ['meat', ['carne', 'comida', 'meat', 'food']],
    ['prey', ['presa', 'caza', 'cazar', 'prey', 'hunt']],
    ['roar', ['ruge', 'rugido', 'grita', 'roar']],
    ['sniff', ['huele', 'olfatea', 'smell', 'sniff']],
  ],
  help: '<b>Tell the T. rex</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>💨 <b>run</b> / corre · 😴 <b>lie down</b> / échate<br>🍖 <b>meat</b> / carne · 🦎 <b>hunt</b> / caza<br>📢 <b>roar</b> / ruge · 👃 <b>sniff</b> / huele<br><small>If it does not hear you, shout "hey" loudly! With 🍖 and 🦎 you choose the place: tap the button, then the floor. 🪨, ⚽ and 🍾 are thrown at its head. It is only a game!</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('tiranosaurio.glb').then(g => { rexG = g }), ra.load('carne.glb').then(g => { meatG = g }), ra.load('presa.glb').then(g => { preyG = g })]);

function onPlace(p, yaw) {
  rex = ra.creature(rexG, {walkSpeed: 2.0, run: 'Corre', runSpeed: 5.5, turn: .7, accel: 1.4, wander: 4, nose: NOSE, rad: 1.6, ds: 4, once: ['Sacudir']});
  rex.pos.copy(p); rex.yaw = yaw; rex.home = p.clone(); rex.free = false; ra.world.add(rex.obj); rex.hold('Quieta');
  ra.play('roar1', .8);
  say('🦖 A Tyrannosaurus rex! It stands still, breathing. Walk around it… or say "come!" to call it.');
}
const rest = () => { rex.idle(); rex.st.wait = rnd(10, 16) };
const free = () => { busy = ra.busy = false };
const take = () => { busy = ra.busy = true; rex.free = false };
// footsteps in time with the feet, and breathing when you are close
function update(dt) {
  if (!rex) return;
  const a = rex.cur, n = rex.curName;
  if (a && (n === 'Paso' || n === 'Corre')) {
    const d = a.getClip().duration, p = (a.time % d) / d;
    for (const c of [.02, .52]) if ((stepPh < c && p >= c) || (stepPh > p && c < p && stepPh > .9)) { ra.play(Math.random() < .5 ? 'step1' : 'step2', n === 'Corre' ? 1 : .8, rnd(.9, 1.05)); try { navigator.vibrate && navigator.vibrate(30) } catch (e) {} }
    stepPh = p;
  }
  const cam = ra.camFloorPos(), d = cam.distanceTo(rex.pos) / ra.k;
  if (n === 'Quieta' && d < 9 && performance.now() - lastBreath > 4500) { lastBreath = performance.now(); ra.play(d < 6 ? 'breathHard' : 'breath', .7) }
}
// ---------- food ----------
function meat(p) {
  const m = ra.prop(meatG); m.position.copy(p); m.position.y = 0; ra.world.add(m); take();
  say('🍖 Meat! Watch it sniff it first…');
  rex.approach(p, NOSE - .3, () => {
    rex.act('Olfatear', 2.4, () => {
      rex.act('Comer', 3, () => { ra.world.remove(m); free(); rest(); say('😋 Chomp! It had the strongest bite of any land animal: it could crush bones!') },
        [[.6, () => ra.play('bite', 1)], [1.6, () => { ra.play('bite', .9); m.scale.multiplyScalar(.6) }], [2.4, () => m.scale.multiplyScalar(.5)]]);
    }, [[.3, () => ra.play('sniff', 1)]]);
    say('👃 It had an amazing sense of smell: it could smell food from far away.');
  });
}
function prey(p) {
  const m = ra.prop(preyG); m.position.copy(p); m.position.y = 0; ra.world.add(m); take(); let dir = rnd(0, 6.28), t = 0, caught = false;
  const tick = dt => { if (!m.parent) { ra.tickers.splice(ra.tickers.indexOf(tick), 1); return } if (caught) return; t += dt;
    const away = Math.atan2(m.position.x - rex.pos.x, m.position.z - rex.pos.z); dir += Math.atan2(Math.sin(away - dir), Math.cos(away - dir)) * dt * 1.5 + rnd(-1.5, 1.5) * dt;
    const v = 3 * ra.k; m.position.x += Math.sin(dir) * v * dt; m.position.z += Math.cos(dir) * v * dt; m.rotation.y = dir; m.position.y = Math.abs(Math.sin(t * 14)) * .04 * ra.k };
  ra.tickers.push(tick); ra.play('growl', .8);
  say('🦎 Prey! The T. rex saw it… and goes hunting!');
  const chase = () => { if (!m.parent) return; const d = rex.pos.distanceTo(m.position) / ra.k;
    if (d < NOSE + .6) { caught = true; rex.act('Comer', 3, () => { free(); rest(); say('🦖 Caught it! It was the great hunter of its time.') },
      [[.3, () => { ra.play('bite', 1); m.position.copy(rex.local(0, 0, NOSE - .4)) }], [1.4, () => { ra.play('bite', .9); ra.world.remove(m) }]]); return }
    rex.goto(m.position, chase, {run: true, dist: NOSE + .4}); rex.st.t = 0 };
  setTimeout(chase, 700);
}
// ---------- things thrown at it ----------
function throwIt(kind) {
  if (ko) { say('😴 It is resting… let it sleep a little.'); return }
  const cam = ra.camPos(), head = ra.boneWorld(rex, 'head').add(new THREE.Vector3(rnd(-.3, .3), .2, rnd(-.3, .3)).multiplyScalar(ra.k));
  const geo = kind === 'piedra' ? new THREE.DodecahedronGeometry(.06 * ra.k, 0) : kind === 'botella' ? new THREE.CylinderGeometry(.035 * ra.k, .045 * ra.k, .25 * ra.k, 14) : new THREE.SphereGeometry(.11 * ra.k, 18, 12);
  const mat = kind === 'piedra' ? new THREE.MeshStandardMaterial({color: 0x7b7468, roughness: 1, flatShading: true}) : kind === 'botella' ? new THREE.MeshStandardMaterial({color: 0x2f7d4a, roughness: .1, metalness: .1, transparent: true, opacity: .8}) : new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .5});
  if (kind === 'pelota') { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 32); x.fillStyle = '#e0302a'; for (let i = 0; i < 4; i++) x.fillRect(i * 16, 0, 8, 32); mat.map = new THREE.CanvasTexture(c) }
  let o = kind === 'botella' ? botella(.25) : prop(kind === 'piedra' ? 'roca' : 'pelota', kind === 'piedra' ? .13 : .22, true); if (o) o.scale.multiplyScalar(ra.k); else { o = new THREE.Mesh(geo, mat); o.castShadow = true } const start = cam.clone().add(new THREE.Vector3(0, -.25 * ra.k, 0)); o.position.copy(start); ra.world.add(o);
  const T = .75, g = 9.8 * ra.k, vel = head.clone().sub(start).divideScalar(T); vel.y += .5 * g * T; let t = 0, hit = false, rolling = false;
  const tick = dt => { t += dt; if (!o.parent) { ra.tickers.splice(ra.tickers.indexOf(tick), 1); return }
    if (!rolling) { vel.y -= g * dt; o.position.addScaledVector(vel, dt); o.rotation.x += dt * 8; o.rotation.y += dt * 6;
      if (!hit && t >= T) { hit = true; struck(kind); vel.multiplyScalar(-.25); vel.y = 0; if (kind === 'botella') { shatter(o.position.clone(), mat); ra.world.remove(o); return } }
      if (o.position.y <= .05 * ra.k && t > T) { if (kind === 'pelota') { rolling = true; ra.play('bounce', .8); vel.y = 0; vel.multiplyScalar(2) } else { o.position.y = .03 * ra.k; ra.play('bounce', .4, .6); vel.set(0, 0, 0); setTimeout(() => ra.world.remove(o), 6000) } } }
    else { o.position.addScaledVector(vel, dt); vel.multiplyScalar(Math.max(0, 1 - dt * 1.2)); o.rotation.x += vel.length() * dt * 4;
      if (vel.length() < .05 * ra.k && !o.userData.chased) { o.userData.chased = true; if (!ko && !busy) { take(); rex.approach(o.position, NOSE - .3, () => rex.act('Olfatear', 2.4, () => { free(); rest(); say('⚽ It sniffed it… but it does not eat balls! It preferred meat.') }, [[.3, () => ra.play('sniff', 1)]])) } setTimeout(() => ra.world.remove(o), 12000) } } };
  ra.tickers.push(tick);
}
function shatter(p, mat) {
  ra.play('glass', 1); const bits = [];
  for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.TetrahedronGeometry(rnd(.015, .035) * ra.k), mat); b.position.copy(p); b.userData.v = new THREE.Vector3(rnd(-2, 2), rnd(0, 2.5), rnd(-2, 2)).multiplyScalar(ra.k); ra.world.add(b); bits.push(b) }
  let t = 0; const tick = dt => { t += dt; for (const b of bits) { if (b.position.y > .01 * ra.k) { b.userData.v.y -= 9.8 * ra.k * dt; b.position.addScaledVector(b.userData.v, dt); b.rotation.x += dt * 9 } else b.position.y = .01 * ra.k }
    if (t > 5) { bits.forEach(b => ra.world.remove(b)); ra.tickers.splice(ra.tickers.indexOf(tick), 1) } }; ra.tickers.push(tick)
}
function struck(kind) {
  ra.play('hit', kind === 'piedra' ? 1 : .6); energy = Math.max(0, energy - (kind === 'piedra' ? .26 : kind === 'botella' ? .2 : .12)); busy = false;
  if (energy <= 0) { ko = true; rex.free = false; rex.hold('Echado'); ra.play('roar2', .8, .8); say('😵 You wore it out! It lies down to rest. It will get up in a moment…');
    setTimeout(() => { ko = false; energy = 1; rex.act('Rugido', 3, () => rest(), [[.4, () => ra.play('roar1', 1)]]); say('🦖 It is up again, full of energy! Better give it some meat.') }, 9000); return }
  rex.act('Sacudir', 1.4, () => rex.act('Rugido', 3, () => { rest() }, [[.4, () => ra.play(Math.random() < .5 ? 'roar1' : 'roar2', 1)]]), [], .15);
  say(`💥 You hit it! It shakes its head and roars with its mouth closed. Energy: ${'█'.repeat(Math.round(energy * 5))}${'░'.repeat(5 - Math.round(energy * 5))}`);
}
function roar() { if (busy || ko) return; rex.act('Rugido', 3, () => rest(), [[.4, () => ra.play('roar1', 1)]]);
  say('📢 It roars with its mouth closed! Scientists think it made deep rumbling sounds, like crocodiles and birds.') }
function lie() { rex.free = false; rex.hold('Echado'); say('😴 It lies down to rest. Walk around it slowly: look how big its head is!') }

function onButton(id) {
  if (id === 'piedra' || id === 'pelota' || id === 'botella') return throwIt(id);
  if (busy || ko) { say('🦖 Wait, it is busy…'); return }
  if (id === 'carne') ra.ask('carne', 'Tap the floor where you want to put the meat');
  else if (id === 'presa') ra.ask('presa', 'Tap the floor where you want to release the prey');
  else if (id === 'rugido') roar(); else if (id === 'descansar') lie();
}
function onTap(id, p) { if (id === 'carne') meat(p); else if (id === 'presa') prey(p) }
function command(c) {
  if (c === 'speak' || c === 'roar') return roar();
  if (ko) { say('😴 It is resting…'); return }
  if (busy && c !== 'stay') { say('🦖 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); rex.free = false; rex.approach(cp, NOSE + 2.5, () => { rex.act('Olfatear', 2.4, () => rex.hold('Quieta'), [[.3, () => ra.play('sniff', 1)]]); say('👃 It came right up to you… and it is sniffing you! Look at its teeth: as big as bananas.') }); say('🐾 It heard you! Here it comes… feel its footsteps!'); break }
    case 'stay': rex.free = false; rex.hold('Quieta'); say('🧍 It stays still, breathing. Walk around it: look at its long tail!'); break;
    case 'free': rex.free = true; rex.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': lie(); break;
    case 'jump': say('🦖 It weighed about 8 tonnes! It could not jump.'); break;
    case 'run': { const f = rex.fwd(); rex.free = false; rex.goto(rex.pos.clone().addScaledVector(f, 10 * ra.k), () => rest(), {run: true}); say('💨 Run! With its long legs it could go faster than a person.'); break }
    case 'eat': case 'meat': ra.ask('carne', 'Tap the floor where you want to put the meat'); break;
    case 'prey': ra.ask('presa', 'Tap the floor where you want to release the prey'); break;
    case 'sniff': rex.act('Olfatear', 2.4, () => rest(), [[.3, () => ra.play('sniff', 1)]]); say('👃 It sniffs the air!'); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "T. rex", "shake": "Sacudir", "call": "Rugido", "callSnd": "roar1", "labels": {}});
