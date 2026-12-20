// Paquicefalosaurio en realidad aumentada: un rival aparece donde tocas y los dos chocan sus cascos (el teléfono vibra),
// embiste una roca que pones en el piso y la hace rodar, brama y corre alrededor del niño.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop, huevo, botella} from '../ra-comun/props.js?v=2';
usarProps(['roca']);

let pa = null, paG = null, rivG = null, riv = null, busy = false, stepPh = 0, rock = null;
const say = t => ra.msg(t);
const NOSE = 2.25;

const ra = new RA({
  emoji: '🦖', title: 'Real-size Pachycephalosaurus', theName: 'the Pachycephalosaurus',
  intro: 'Put a Pachycephalosaurus in your home: 4.5 metres long, with a bony dome on its head about 25 centimetres thick. Make it clash domes with a rival!',
  placeText: 'Ready! Tap the floor where you want the Pachycephalosaurus to appear',
  sounds: {clash: 'choque.mp3', call: 'bramido.mp3', roll: 'rueda.mp3', step1: '../parasaurolofus-ra/pisada1.mp3', step2: '../parasaurolofus-ra/pisada2.mp3'},
  usdz: 'paquicefalosaurio.usdz', qlimg: 'paquicefalosaurio-ql.jpg',
  sizes: {'Real size': 1, 'Table size': 0.25},
  realText: '🦖 4.5 metres long and 3 metres tall! Its dome was thicker than a fat book.',
  viewDist: 7, viewH: 1.6, shadowSpan: 3, groundColor: 0x8a9a5a, zoneR: 5,
  buttons: [
    {id: 'rival', label: '💥 Rival'}, {id: 'roca', label: '🪨 Rock'}, {id: 'bramido', label: '📢 Bellow'}, {id: 'corre', label: '🏃 Run'},
  ],
  commands: [
    ['rival', ['rival', 'pelea', 'cabezazo', 'choca', 'fight', 'headbutt', 'butt']],
    ['rock', ['roca', 'piedra', 'empuja', 'rock', 'stone', 'push']],
    ['call', ['brama', 'bramido', 'ruge', 'llama', 'call', 'roar']],
  ],
  help: '<b>Tell the Pachycephalosaurus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>💥 <b>fight</b> / pelea · 🪨 <b>rock</b> / roca · 📢 <b>call</b> / brama<br>🏃 <b>run</b> / corre · 🪑 <b>sit</b> / siéntate · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With 💥 and 🪨 you choose the place: tap the button, then the floor.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('paquicefalosaurio.glb').then(g => { paG = g }), ra.load('paquicefalosaurio.glb').then(g => { rivG = g })]);

function onPlace(p, yaw) {
  pa = ra.creature(paG, {walkSpeed: 1.3, run: 'Corre', runSpeed: 5, turn: 2.2, accel: 2, wander: 3, nose: NOSE, rad: .9, ds: 2, once: ['Cabezazo', 'Sacudir', 'Bramido']});
  pa.pos.copy(p); pa.yaw = yaw; pa.home = p.clone(); ra.world.add(pa.obj); pa.to('Quieta', 0);
  ra.play('call', .8);
  say('🦖 A Pachycephalosaurus! Look at the bony dome on its head. Tap 💥 Rival to make it clash domes.');
}
const rest = () => { pa.idle(); pa.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; pa.free = true };
const take = () => { busy = ra.busy = true; pa.free = false };
function steps(c) {
  const a = c.cur, n = c.curName; if (!a || (n !== 'Paso' && n !== 'Corre')) return;
  const d = a.getClip().duration, p = (a.time % d) / d;
  for (const k of [.01, .51]) if ((c.sp < k && p >= k) || (c.sp > p && k < p && c.sp > .9)) ra.play(Math.random() < .5 ? 'step1' : 'step2', n === 'Corre' ? .55 : .35, rnd(1.3, 1.5));
  c.sp = p;
}
function update(dt) {
  if (!pa) return; steps(pa); if (riv) steps(riv);
  if (rock && rock.userData.v) { const v = rock.userData.v; rock.position.addScaledVector(v, dt); const sp = v.length(); rock.rotateOnWorldAxis(new THREE.Vector3(v.z, 0, -v.x).normalize(), sp * dt / .35); v.multiplyScalar(Math.pow(.35, dt)); if (sp < .05) rock.userData.v = null }
}
function bellow() { if (busy && pa.state !== 'idle' && pa.state !== 'hold') { ra.play('call', 1); return }
  pa.act('Bramido', 2.2, () => rest(), [[.3, () => ra.play('call', 1)]]); say('📢 Booooh! It bellowed to warn the others… or to challenge them!') }
// a rival appears where you tap; they walk to each other and clash domes
function rivalAt(p) {
  take();
  if (!riv) { riv = ra.creature(rivG, {walkSpeed: 1.3, run: 'Corre', runSpeed: 5, turn: 2.2, accel: 2, wander: 0, nose: NOSE, rad: .9, ds: 2, once: ['Cabezazo', 'Sacudir']}); riv.obj.scale.setScalar(.92); ra.world.add(riv.obj);
    riv.obj.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color = new THREE.Color(0.85, .78, .72) } }) }
  riv.obj.visible = true; riv.pos.copy(p).setY(0); riv.yaw = Math.atan2(pa.pos.x - p.x, pa.pos.z - p.z); riv.to('Quieta', 0); riv.free = false; riv.sp = 0;
  ra.play('call', .9, 1.15); say('💥 A rival is here! Watch them get ready…');
  const mid = pa.pos.clone().add(riv.pos).multiplyScalar(.5), dir = riv.pos.clone().sub(pa.pos).setY(0).normalize(), gap = NOSE * .97;
  const a = mid.clone().addScaledVector(dir, -gap), b = mid.clone().addScaledVector(dir, gap);
  let ready = 0; const go = () => { if (++ready < 2) return;
    ra.play('call', .8); pa.act('Cabezazo', 1.6, () => { pa.act('Sacudir', 1.6, () => { free(); rest() }) }, [[.55, () => { ra.play('clash', 1); try { navigator.vibrate && navigator.vibrate([90, 40, 160]) } catch (e) {} spark(mid) }]]);
    riv.act('Cabezazo', 1.6, () => { const back = riv.pos.clone().addScaledVector(dir, 4 * ra.k); riv.goto(back, () => { riv.obj.visible = false; riv.hold('Quieta') }, {run: true}); say('🏆 It won! The rival runs away. Its dome protected it in the shoving.') }) };
  pa.goto(a, () => pa.turnTo(b, go)); riv.goto(b, () => riv.turnTo(a, go));
}
function spark(at) {
  const n = 40, pos = new Float32Array(n * 3), v = []; const o = at.clone(); o.y = 2.3;
  for (let i = 0; i < n; i++) { pos.set([o.x, o.y, o.z], i * 3); v.push(new THREE.Vector3(rnd(-3, 3), rnd(0, 3), rnd(-3, 3))) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({color: 0xffe9a0, size: .08, transparent: true, opacity: 1, depthWrite: false})); ra.world.add(pts);
  let t = 0; const tk = dt => { t += dt; const a = geo.attributes.position; for (let i = 0; i < n; i++) { v[i].y -= 8 * dt; a.array[i * 3] += v[i].x * dt; a.array[i * 3 + 1] += v[i].y * dt; a.array[i * 3 + 2] += v[i].z * dt } a.needsUpdate = true;
    pts.material.opacity = Math.max(0, 1 - t * 1.5); if (t > .8) { ra.world.remove(pts); const i = ra.tickers.indexOf(tk); if (i >= 0) ra.tickers.splice(i, 1) } };
  ra.tickers.push(tk);
}
// a boulder: it charges and the boulder rolls away
function rockAt(p) {
  take();
  if (rock) ra.world.remove(rock);
  const g = new THREE.IcosahedronGeometry(.35, 1); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = .85 + Math.random() * .3; P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k) } g.computeVertexNormals();
  rock = prop('roca', .85); if (rock) rock.position.copy(p).setY(0); else { rock = new THREE.Mesh(g, new THREE.MeshStandardMaterial({color: 0x8d8a84, roughness: .95, flatShading: true})); rock.castShadow = true; rock.position.copy(p).setY(.33) } ra.world.add(rock);
  say('🪨 A rock! Watch it lower its head to ram it…');
  pa.approach(p, NOSE + .1, () => {
    pa.act('Cabezazo', 1.6, () => { free(); rest(); say('💪 It rolled far away! Its head was like a firefighter helmet, but made of bone.') }, [[.55, () => {
      ra.play('clash', .9, 1.1); ra.play('roll', .8); try { navigator.vibrate && navigator.vibrate(120) } catch (e) {}
      const d = rock.position.clone().sub(pa.pos).setY(0).normalize(); rock.userData.v = d.multiplyScalar(3.2) }]]);
  });
}
function runAround() {
  if (busy) return; take(); const c = ra.camFloorPos(), r = 4 * ra.k; let i = 0;
  say('🏃 Look how it runs on two legs! It was quick and nimble.');
  const pts = [0, 1, 2, 3, 4, 5].map(k => c.clone().add(new THREE.Vector3(Math.sin(k * Math.PI / 3) * r, 0, Math.cos(k * Math.PI / 3) * r)));
  const next = () => { if (i >= pts.length) { free(); rest(); say('🦖 Phew! Now it rests.'); return } pa.goto(pts[i++], next, {run: true}) }; next();
}
function onButton(id) {
  if (id === 'bramido') return bellow();
  if (busy) { say('🦖 Wait, it is busy…'); return }
  if (id === 'rival') ra.ask('rival', 'Tap the floor where you want the rival to appear (a few steps from it)');
  else if (id === 'roca') ra.ask('roca', 'Tap the floor where you want to put the rock'); else if (id === 'corre') runAround();
}
function onTap(id, p) { if (id === 'rival') rivalAt(p); else if (id === 'roca') rockAt(p) }
function command(c) {
  if (c === 'speak' || c === 'call') return bellow();
  if (busy && c !== 'stay') { say('🦖 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); pa.free = false; pa.approach(cp, NOSE + 1, () => { pa.hold('Quieta'); say('🦖 Here it is! Look at the spikes around its dome.') }); say('🐾 It heard you! Here it comes…'); break }
    case 'stay': pa.free = false; pa.hold('Quieta'); say('🧍 It stays still. Walk around it and look at its dome!'); break;
    case 'free': pa.free = true; pa.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': pa.free = false; pa.hold('Sentada'); say('😴 It crouches down to rest.'); break;
    case 'jump': say('🦖 It did not jump, but it rammed very hard!'); break;
    case 'run': runAround(); break;
    case 'rival': ra.ask('rival', 'Tap the floor where you want the rival to appear (a few steps from it)'); break;
    case 'rock': ra.ask('roca', 'Tap the floor where you want to put the rock'); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Pachycephalosaurus", "shake": "Sacudir", "call": "Bramido", "callSnd": "call", "labels": {}});
