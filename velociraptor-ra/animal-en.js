// Velociraptor in augmented reality: carrera a tu lado (velocidad real), caza un ratón donde el niño lo suelta, salta, patea con su garra, se sienta.
import {RA, THREE, rnd, angTo} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=10';

// Las patas suben al dar el paso (en el clip original arrastraba los pies): se reajusta cada clip de caminar/correr
function liftFeet(g) {
  const SPEC = {Paso: {sw: [.6, 1], k: [-.35, .95, -.55]}, Corre: {sw: [.4, 1], k: [-.3, .7, -.35]}};
  const qx = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion();
  for (const clip of g.animations) { const sp = SPEC[clip.name]; if (!sp) continue; const D = clip.duration, N = 48;
    clip.tracks = clip.tracks.map(tr => { const m = /^leg([012])([LR])\.quaternion$/.exec(tr.name); if (!m) return tr;
      const j = +m[1], off = m[2] === 'L' ? 0 : .5, it = tr.createInterpolant(), times = new Float32Array(N + 1), vals = new Float32Array((N + 1) * 4);
      for (let i = 0; i <= N; i++) { const t = D * i / N; times[i] = t; const v = it.evaluate(t); q.set(v[0], v[1], v[2], v[3]);
        const u = ((i / N) + off) % 1, s = (u - sp.sw[0]) / (sp.sw[1] - sp.sw[0]); const b = s > 0 && s < 1 ? Math.sin(Math.PI * s) : 0;
        if (b) { qx.setFromAxisAngle(X, sp.k[j] * b); q.multiply(qx) } vals.set([q.x, q.y, q.z, q.w], i * 4) }
      return new THREE.QuaternionKeyframeTrack(tr.name, times, vals) });
    clip.resetDuration && clip.resetDuration() }
}
let vel = null, velG = null, mouseG = null, busy = false, mouse = null;
const say = t => ra.msg(t);
const NOSE = .98, RUN = 4.7;   // beak ahead of the root (m); sprint speed of the running clip (m/s)

const ra = new RA({
  emoji: '🦖', title: 'Real-size Velociraptor', theName: 'the Velociraptor',
  intro: 'Put a Velociraptor in your room or yard. It was the size of a turkey and had feathers! Make it run past you to see how fast it was, drop a mouse and watch it hunt.',
  placeText: 'Ready! Tap the floor where you want the Velociraptor to appear',
  sounds: {call: 'llamado.mp3', step: 'paso.mp3', bite: 'mordida.mp3', jump: 'salto.mp3'},
  usdz: 'velociraptor.usdz', qlimg: 'velociraptor-ql.jpg',
  realText: '🦖 2 metres long with its tail, and half a metre tall at the hip! Like a big turkey.',
  viewDist: 3, viewH: .7, shadowSpan: 1.2, groundColor: 0xb98d5a, zoneR: 3,
  buttons: [
    {id: 'carrera', label: '🏁 Race'}, {id: 'raton', label: '🐭 Mouse'}, {id: 'garra', label: '🦶 Claw'},
    {id: 'salto', label: '🦘 Jump'}, {id: 'sentado', label: '🪶 Sit'},
  ],
  commands: [
    ['race', ['carrera', 'corre', 'correr', 'rapido', 'rápido', 'velocidad', 'race', 'run', 'fast']],
    ['hunt', ['raton', 'ratón', 'caza', 'cazar', 'presa', 'mouse', 'hunt', 'prey']],
    ['kick', ['garra', 'patea', 'patada', 'uña', 'kick', 'claw']],
    ['call', ['grita', 'llama', 'chilla', 'call', 'scream', 'roar']],
  ],
  help: '<b>Tell the Velociraptor</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>🏁 <b>run</b> / corre · 🦘 <b>jump</b> / salta · 🪶 <b>sit</b> / siéntate<br>🐭 <b>hunt</b> / caza · 🦶 <b>kick</b> / garra · 📢 <b>call</b> / grita<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 🐭 you choose where to drop the mouse: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command,
});
ra.cfg.ready = Promise.all([ra.load('velociraptor.glb').then(g => { velG = g; liftFeet(g) }), ra.load('raton.glb').then(g => { mouseG = g })]);

function onPlace(p, yaw) {
  vel = ra.creature(velG, {walkSpeed: .75, run: 'Corre', runSpeed: RUN, turn: 4, accel: 3, wander: 1.5, nose: NOSE, rad: .3, once: ['Salto', 'Patada']});
  vel.pos.copy(p); vel.yaw = yaw; vel.home = p.clone(); ra.world.add(vel.obj); vel.to('Quieta', 0);
  ra.play('call', .8);
  say('🦖 A Velociraptor! It was not a giant like in the movies: it was the size of a turkey. Say "come!" or use the buttons.');
}
const rest = () => { vel.idle(); vel.st.wait = rnd(6, 10) };
const free = () => { busy = ra.busy = false; vel.free = true; vel.o.accel = 3 };
const take = () => { busy = ra.busy = true; vel.free = false };

// ---------- race: it sprints right past the child at its real speed ----------
function race() { if (busy) return; take();
  const cam = ra.camFloorPos(), toV = vel.pos.clone().sub(cam).setY(0); const d = Math.max(1.8, Math.min(3, toV.length())); const f = toV.normalize();
  const side = new THREE.Vector3(f.z, 0, -f.x), mid = cam.clone().addScaledVector(f, Math.min(d, 2.2));
  const A = mid.clone().addScaledVector(side, 4), B = mid.clone().addScaledVector(side, -5);
  say('🏁 Get ready! It is going to the starting line…');
  vel.goto(A, () => vel.turnTo(B, () => {
    vel.act('Acecho', 1.2, () => {
      vel.o.accel = 40; ra.play('call', 1, 1.1);
      vel.goto(B, () => { free(); vel.act('Grito', 2, () => rest());
        say(`💨 Zoom! It could run at about 40 km/h (25 mph): faster than a trotting horse and faster than any kid!`) }, {run: true, dist: .4});
    });
    say('3… 2… 1… GO!');
  }), {dist: .4});
}
// ---------- hunt: the child drops a mouse; it runs away and the raptor catches it ----------
function dropMouse(p) {
  if (mouse) ra.world.remove(mouse); const m = mouse = ra.prop(mouseG); m.position.copy(p); m.position.y = 0; ra.world.add(m); take();
  let run = false, t = 0, dir = rnd(0, 6.28), caught = false;
  const tick = dt => { if (!m.parent) { ra.tickers.splice(ra.tickers.indexOf(tick), 1); return } t += dt;
    if (caught) return;
    if (!run && vel.pos.distanceTo(m.position) < 2.2) { run = true; say('🐭 The mouse saw it and runs! But the Velociraptor is very fast…') }
    if (run) { dir += rnd(-3, 3) * dt; const away = Math.atan2(m.position.x - vel.pos.x, m.position.z - vel.pos.z); dir += Math.atan2(Math.sin(away - dir), Math.cos(away - dir)) * dt * 2;
      const v = 1.4; m.position.x += Math.sin(dir) * v * dt; m.position.z += Math.cos(dir) * v * dt; m.rotation.y = Math.atan2(-Math.cos(dir), Math.sin(dir)) }
    m.position.y = run ? Math.abs(Math.sin(t * 30)) * .01 : 0 };
  ra.tickers.push(tick);
  say('🐭 A little mouse! Watch the Velociraptor stalk it…'); vel.to('Acecho', .3);
  const chase = () => { if (!m.parent) return; const d = vel.pos.distanceTo(m.position);
    if (d < NOSE + .45) { caught = true; ra.play('jump', .8);
      vel.act('Salto', 1.2, () => { vel.act('Comer', 3, () => { free(); rest(); say('😋 Caught it! It held its prey with the curved claw on its foot, like eagles do today.') }, [[.4, () => ra.play('bite', .8, 1.3)], [1.3, () => { ra.play('bite', .7, 1.4); ra.world.remove(m); if (mouse === m) mouse = null }]]) },
        [[.55, () => { ra.play('bite', 1, 1.2); m.position.copy(vel.local(0, 0, NOSE - .1)) }]], .15); return }
    vel.goto(m.position, chase, {run: d > 1.2, dist: NOSE + .4}); vel.st.t = 0 };
  setTimeout(() => { vel.o.runSpeed = 3.2; vel.o.accel = 8; chase(); setTimeout(() => { vel.o.runSpeed = RUN }, 8000) }, 900);
}
function kick() { if (busy) return; take(); vel.act('Patada', 1.0, () => { free(); rest() }, [[.35, () => ra.play('jump', .6, 1.3)]], .2);
  say('🦶 Its claw! On the second toe of each foot it had a 6 cm curved claw that it held up when walking so it would not wear down.') }
function jump() { if (busy) return; take(); vel.act('Salto', 1.2, () => { free(); rest() }, [[.25, () => ra.play('jump', .9)], [1.0, () => ra.play('step', 1)]], .2);
  say('🦘 Jump! Its long legs and stiff tail kept it balanced.') }
function sit() { vel.free = false; vel.hold('Sentada'); say('🪶 It sits like a bird. Velociraptors were relatives of today\'s birds.') }
function call() { if (busy) return; vel.act('Grito', 2, () => rest(), [[.3, () => ra.play('call', 1)]]); say('📢 Nobody knows exactly how it sounded… maybe like a big bird!') }

function onButton(id) {
  if (busy) { say('🦖 Wait, it is busy…'); return }
  if (id === 'carrera') race(); else if (id === 'raton') ra.ask('raton', 'Tap the floor where you want to drop the mouse');
  else if (id === 'garra') kick(); else if (id === 'salto') jump(); else if (id === 'sentado') sit();
}
function onTap(id, p) { if (id === 'raton') dropMouse(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return call();
  if (busy && c !== 'stay') { say('🦖 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); vel.free = false; vel.approach(cp, NOSE + .5, () => { vel.hold('Quieta'); say('🦖 Here it is! Look at its feathers and its big eyes.') }, {run: true}); say('🐾 It heard you! Here it comes running.'); break }
    case 'stay': vel.free = false; vel.hold('Quieta'); say('🧍 It stays still. Walk around it and look at its long tail!'); break;
    case 'free': vel.free = true; vel.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': sit(); break;
    case 'jump': jump(); break;
    case 'run': case 'race': race(); break;
    case 'eat': case 'hunt': ra.ask('raton', 'Tap the floor where you want to drop the mouse'); break;
    case 'kick': kick(); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Velociraptor", "shake": "Acecho", "call": "Grito", "callSnd": "call", "labels": {}});
