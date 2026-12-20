// Anquilosaurio en realidad aumentada: el niño le lanza cosas y él se voltea y las batea con el mazo de su cola;
// escarba raíces donde el niño las pone, se agacha con su armadura y brama.
import {RA, THREE, rnd} from '../ra-comun/core-en.js';
import {armar} from '../ra-comun/armar.js?v=11';
import {usarProps, prop, huevo, botella} from '../ra-comun/props.js?v=2';
usarProps(['pelota', 'coco', 'calabaza']);

let ak = null, akG = null, busy = false, rootTex = null, stepPh = 0, kind = 0;
const say = t => ra.msg(t);
const NOSE = 3.4, TAIL = 3.3;
const THINGS = [{n: 'pelota', c: 0xe8452c, r: .22, say: '⚽ A ball! Watch it bat it with its club…'},
                {n: 'coco', c: 0x6b4a2b, r: .2, say: '🥥 A coconut! Let’s see if its tail can crack it…'},
                {n: 'calabaza', c: 0xe88a1c, r: .3, say: '🎃 A pumpkin! Its bony club weighed as much as a 5-year-old child…'}];

const ra = new RA({
  emoji: '🦕', title: 'Real-size Ankylosaurus', theName: 'the Ankylosaurus',
  intro: 'Put an Ankylosaurus in your home: 7 metres long, covered in armour, with a bony club on its tail! Throw things at it and watch it bat them away.',
  placeText: 'Ready! Tap the floor where you want the Ankylosaurus to appear',
  sounds: {bellow: 'bramido.mp3', whoosh: 'coletazo.mp3', hit: 'golpe.mp3', bounce: 'rebote.mp3', clank: 'clank.mp3', dig: 'escarbar.mp3', step1: 'pisada1.mp3', step2: 'pisada2.mp3'},
  usdz: 'anquilosaurio.usdz', qlimg: 'anquilosaurio-ql.jpg',
  sizes: {'Real size': 1, 'House size': 0.35},
  realText: '🦕 7 metres long and as wide as a car! It weighed as much as two rhinos.',
  viewDist: 9, viewH: 1.8, shadowSpan: 3.5, groundColor: 0x6b5a3e, zoneR: 5,
  buttons: [
    {id: 'lanzar', label: '⚽ Throw'}, {id: 'raices', label: '🌱 Roots'}, {id: 'agachar', label: '🛡️ Armour'}, {id: 'bramido', label: '📢 Bellow'},
  ],
  commands: [
    ['throw', ['lanza', 'lanzar', 'pelota', 'tira', 'throw', 'ball']],
    ['roots', ['raices', 'raíces', 'escarba', 'come', 'roots', 'dig']],
    ['armor', ['armadura', 'agachate', 'agáchate', 'protegete', 'armor', 'duck', 'hide']],
    ['tail', ['cola', 'mazo', 'golpea', 'tail', 'club', 'hit']],
    ['bellow', ['brama', 'bramido', 'ruge', 'bellow', 'roar']],
  ],
  help: '<b>Tell the Ankylosaurus</b> (English or Spanish):<br>🐾 <b>come</b> / ven · 🧍 <b>stay</b> / quieto · 🌿 <b>free</b> / libre<br>⚽ <b>throw</b> / lanza · 🔨 <b>club</b> / mazo · 🌱 <b>roots</b> / raíces<br>🛡️ <b>armor</b> / armadura · 📢 <b>bellow</b> / brama · 🔊 <b>speak</b> / habla<br><small>Tap 🇺🇸/🇪🇸 to change the language it listens to. With ⚽ it turns round and bats what you throw. With 🌱 you choose where it digs.</small>',
  onPlace, onButton, onTap, command, update,
});
ra.cfg.ready = Promise.all([ra.load('anquilosaurio.glb').then(g => { akG = g }),
  new THREE.TextureLoader().loadAsync('raices.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; rootTex = t })]);

function onPlace(p, yaw) {
  ak = ra.creature(akG, {walkSpeed: .7, run: null, turn: 1.2, accel: 1, wander: 3, nose: NOSE, rad: 1.3, ds: 3});
  ak.pos.copy(p); ak.yaw = yaw; ak.home = p.clone(); ra.world.add(ak.obj); ak.to('Quieta', 0);
  ra.play('bellow', .7, 1.2);
  say('🦕 An Ankylosaurus! It is like an armoured tank. Throw something at it… and watch its club!');
}
const rest = () => { ak.idle(); ak.st.wait = rnd(8, 13) };
const free = () => { busy = ra.busy = false; ak.free = true };
const take = () => { busy = ra.busy = true; ak.free = false };
function update() {
  if (!ak) return;
  const a = ak.cur, n = ak.curName;
  if (a && n === 'Paso') {
    const d = a.getClip().duration, p = (a.time % d) / d;
    for (const c of [.01, .26, .51, .76]) if ((stepPh < c && p >= c) || (stepPh > p && c < p && stepPh > .9)) ra.play(Math.random() < .5 ? 'step1' : 'step2', .5, rnd(1.05, 1.2));
    stepPh = p;
  }
}
function makeThing(T) {
  { const real = prop(T.n, T.r * 2, true); if (real) return real }
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({color: T.c, roughness: T.n === 'pelota' ? .45 : .8});
  const s = new THREE.Mesh(new THREE.SphereGeometry(T.r, 24, 16), m); s.castShadow = true; if (T.n === 'calabaza') s.scale.set(1, .75, 1); g.add(s);
  if (T.n === 'pelota') { const b = new THREE.Mesh(new THREE.TorusGeometry(T.r * 1.001, .02, 8, 32), new THREE.MeshStandardMaterial({color: 0xffffff})); g.add(b) }
  return g
}
// it turns its back to you, you throw, it smashes it with the tail club
function throwThing() {
  if (busy) return; take(); const T = THINGS[kind++ % THINGS.length];
  const cam = ra.camFloorPos(), away = ak.pos.clone().sub(cam).setY(0).normalize();
  say('🔄 It turns round… its tail points at you!');
  ak.turnTo(ak.pos.clone().addScaledVector(away, 5), () => {
    const tail = ak.pos.clone().addScaledVector(away, -(TAIL - .3) * ra.k); tail.y = .9 * ra.k;
    const o = makeThing(T); o.scale.setScalar(ra.k); const start = ra.camPos().clone(); start.y -= .25; o.position.copy(start); ra.world.add(o); say(T.say);
    let t = 0, hit = false, v = null; const dur = 1.3;
    const fly = dt => { t += dt; if (!o.parent) { ra.tickers.splice(ra.tickers.indexOf(fly), 1); return }
      if (!hit) { const u = Math.min(1, t / dur); o.position.lerpVectors(start, tail, u); o.position.y += Math.sin(u * Math.PI) * 1.2 * ra.k; o.rotation.x += dt * 6;
        if (u >= .55 && !o.userData.sw) { o.userData.sw = 1; ak.act('Mazo', 1.6, () => { free(); rest() }, [[.25, () => ra.play('whoosh', 1)]]) }
        if (u >= 1) { hit = true; ra.play('hit', 1, T.n === 'pelota' ? 1.2 : .9); try { navigator.vibrate && navigator.vibrate(80) } catch (e) {}
          const side = new THREE.Vector3(away.z, 0, -away.x); v = side.multiplyScalar(6 * ra.k).addScaledVector(away, -2 * ra.k); v.y = 4 * ra.k;
          if (T.n !== 'pelota') { smash(o, T); return }
          say('💥 WHAM! One blow from its club could break a T. rex’s bone.') } }
      else { v.y -= 9.8 * ra.k * dt; o.position.addScaledVector(v, dt); o.rotation.z += dt * 8; if (o.position.y < T.r * ra.k) { o.position.y = T.r * ra.k; if (v.y < -1) { v.y *= -.5; ra.play('bounce', .5) } v.x *= .98; v.z *= .98 }
        if (t > 7) ra.world.remove(o) } };
    ra.tickers.push(fly);
  });
}
function smash(o, T) {
  const p = o.position.clone(); ra.world.remove(o); const bits = [];
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.TetrahedronGeometry(T.r * .45 * ra.k), new THREE.MeshStandardMaterial({color: i % 3 ? T.c : 0xf4ecd8, roughness: .8}));
    b.position.copy(p); b.userData.v = new THREE.Vector3(rnd(-3, 3), rnd(2, 5), rnd(-3, 3)).multiplyScalar(ra.k); ra.world.add(b); bits.push(b) }
  let t = 0; const tick = dt => { t += dt; for (const b of bits) { b.userData.v.y -= 9.8 * ra.k * dt; b.position.addScaledVector(b.userData.v, dt); if (b.position.y < .05 * ra.k) { b.position.y = .05 * ra.k; b.userData.v.multiplyScalar(.5) } b.rotation.x += dt * 5 }
    if (t > 5) { bits.forEach(b => ra.world.remove(b)); ra.tickers.splice(ra.tickers.indexOf(tick), 1) } }; ra.tickers.push(tick);
  say(T.n === 'coco' ? '💥 CRACK! It broke the coconut. Its club was solid bone.' : '💥 SPLAT! It smashed the pumpkin with its club.');
}
function roots(p) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({map: rootTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide});
  for (let i = 0; i < 2; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(.6, .6), m); q.position.y = .2; q.rotation.y = i * Math.PI / 2; g.add(q) }
  g.position.copy(p); g.position.y = 0; ra.world.add(g); take();
  say('🌱 Roots! It pulled them out of the ground with its beak.');
  ak.approach(p, NOSE - .1, () => {
    ak.act('Escarbar', 4, () => { ra.world.remove(g); free(); rest(); say('😋 Yum! It ate low plants, roots and leaves.') },
      [[.6, () => ra.play('dig', 1)], [1.8, () => { ra.play('dig', .8); g.scale.multiplyScalar(.6) }], [3, () => g.scale.multiplyScalar(.5)]]);
  });
}
function armor() {
  if (busy) return; take(); ak.act('Agachar', 3, () => { free(); rest() }, [[.5, () => ra.play('clank', .7)]]);
  say('🛡️ It crouches! It pressed its belly to the ground: its only weak spot without armour.');
}
function bellow() {
  if (busy) return; ak.act('Bramido', 3, () => rest(), [[.5, () => ra.play('bellow', 1, 1.15)]]);
  say('📢 A bellow! It had tubes in its nose that may have made its voice louder.');
}
function club() { if (busy) return; take(); ak.act('Mazo', 1.6, () => { free(); rest() }, [[.25, () => ra.play('whoosh', 1)]]); say('🔨 Look how it swings its club!') }
function onButton(id) {
  if (busy && id !== 'bramido') { say('🦕 Wait, it is busy…'); return }
  if (id === 'lanzar') throwThing(); else if (id === 'raices') ra.ask('raices', 'Tap the floor where you want to put the roots');
  else if (id === 'agachar') armor(); else if (id === 'bramido') bellow();
}
function onTap(id, p) { if (id === 'raices') roots(p) }
function command(c) {
  if (c === 'speak' || c === 'bellow') return bellow();
  if (busy && c !== 'stay') { say('🦕 It is busy! Wait a moment.'); return }
  switch (c) {
    case 'come': { const cp = ra.camFloorPos(); ak.free = false; ak.approach(cp, NOSE + 1.2, () => { ak.hold('Quieta'); say('🦕 Here it is! Look closely at its plates: even its eyelids had armour!') }); say('🐾 It heard you! Here it comes…'); break }
    case 'stay': ak.free = false; ak.hold('Quieta'); say('🧍 It stays still. Go and look at the club on its tail!'); break;
    case 'free': ak.free = true; ak.idle(); say('🌿 It wanders around freely.'); break;
    case 'sit': case 'lie': case 'armor': armor(); break;
    case 'jump': say('🦕 With all that armour it could not jump!'); break;
    case 'run': say('🦕 It was slow… but with that armour it did not need to be fast!'); break;
    case 'throw': throwThing(); break;
    case 'eat': case 'roots': ra.ask('raices', 'Tap the floor where you want to put the roots'); break;
    case 'tail': club(); break;
  }
}

// Build the skeleton and bring it back to life (ra-comun/armar.js)
armar(ra, {"v": 2, "en": true, "nombre": "Ankylosaurus", "shake": "Mazo", "call": "Bramido", "callSnd": "bellow", "labels": {"brazos": "Front legs", "patas": "Back legs"}});
