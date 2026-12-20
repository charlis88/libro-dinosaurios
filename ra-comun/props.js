// Objetos realistas (modelos 3D hechos desde fotos) para las páginas de realidad aumentada.
// Cada .glb ya viene a tamaño real, apoyado en el piso (y = 0) y centrado.
//   import {usarProps, prop, huevo} from '../ra-comun/props.js';
//   usarProps(['tronco']);            // empieza a cargarlos
//   const t = prop('tronco', 2.6);    // copia lista para usar; el número es el largo deseado en metros (opcional)
import {THREE} from './core.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const BASE = new URL('./props/', import.meta.url).href, V = 2;
const CACHE = {}, SIZE = {};
const loader = new GLTFLoader();
export function usarProps(names) {
  return Promise.all(names.map(n => CACHE[n] ? CACHE[n].p : (CACHE[n] = {p: loader.loadAsync(BASE + n + '.glb?v=' + V).then(g => {
    CACHE[n].g = g; const b = new THREE.Box3().setFromObject(g.scene), s = b.getSize(new THREE.Vector3()); SIZE[n] = s; return g }).catch(() => null)}).p))
}
export const propListo = n => !!(CACHE[n] && CACHE[n].g);
// copia del modelo; size = medida más larga (largo o alto) deseada, en metros
export function prop(n, size, centro) {
  const c = CACHE[n]; if (!c || !c.g) return null;
  const o = c.g.scene.clone(true); o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } });
  const g = new THREE.Group(); g.add(o);
  if (size) { const s = SIZE[n], L = Math.max(s.x, s.y, s.z) || 1; o.scale.setScalar(size / L) }
  if (centro) { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()); o.position.sub(c) }   // girar sobre su centro (cosas que se lanzan)
  return g
}
// huevo realista: forma de huevo con la textura de una foto de huevo de verdad
let eggTex = null;
function texHuevo() { if (eggTex) return eggTex; eggTex = new THREE.TextureLoader().load(BASE + 'huevo.jpg?v=' + V); eggTex.colorSpace = THREE.SRGBColorSpace; eggTex.wrapS = eggTex.wrapT = THREE.MirroredRepeatWrapping; eggTex.repeat.set(2, 1); return eggTex }
let eggGeo = null;
export function huevo(largo, ancho, tinte) {
  if (!eggGeo) { eggGeo = new THREE.SphereGeometry(.5, 48, 32); const p = eggGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y > 0 ? 1 - .16 * (y / .5) : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) } eggGeo.computeVertexNormals() }
  const m = new THREE.Mesh(eggGeo, new THREE.MeshStandardMaterial({map: texHuevo(), roughness: .62, color: tinte || 0xffffff}));
  m.scale.set(ancho, largo, ancho); m.castShadow = m.receiveShadow = true; return m
}
// botella de vidrio verde (vidrio de verdad: casi transparente y brillante)
export function botella(alto = .25) {
  const pts = [[0, 0], [.42, 0], [.44, .03], [.44, .58], [.38, .68], [.17, .8], [.15, 1], [.17, 1.02], [.15, 1.04], [0, 1.04]].map(([x, y]) => new THREE.Vector2(x * alto * .3, y * alto));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), new THREE.MeshPhysicalMaterial({color: 0x2e8b4f, roughness: .05, metalness: 0, transmission: .85, thickness: .01, transparent: true, opacity: .75, ior: 1.5, side: THREE.DoubleSide}));
  m.castShadow = true; const g = new THREE.Group(); g.add(m); return g
}
