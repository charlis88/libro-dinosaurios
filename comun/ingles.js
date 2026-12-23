/* Edición en inglés: el MISMO juego, con ?lang=en (o entrando por /en/<nombre>/).
   - Voces: <juego>/en.js  -> window.__EN_VOZ = { "frase en español": ["English", "data:audio…", segundos] }
   - Botones y pantallas: comun/ingles-ui.js -> window.__EN_UI = { "texto": "text" }
   Se busca por la frase en español: si una frase cambia, solo hay que agregar su traducción. */
(() => {
  'use strict';
  if (!/[?&]lang=en\b/.test(location.search)) return;
  document.documentElement.lang = 'en';
  document.write('<script src="../comun/ingles-ui.js?v=1"><\/script><script src="en.js?v=2"><\/script>');
  const falta = window.__sinIngles = {};
  const REG = [
    [/^Libro para colorear · Dinosaurio (\d+)$/, (_, n) => 'Coloring book · Dinosaur ' + n],
    [/^Juego del (.+)$/, (_, n) => t(n) + ' game'],
    [/^Un día con el (.+)$/, (_, n) => 'A Day with ' + t(n)], [/^Una noche con el (.+)$/, (_, n) => 'A Night with ' + t(n)],
    [/^Huesos: (.+)$/, (_, n) => 'Bones: ' + n], [/^¡Próximo: (.+)!$/, (_, n) => 'Next up: ' + t(n) + '!'],
    [/^¡Nacieron (\d+)!$/, (_, n) => n + ' hatched!'], [/^(\d+) metros$/, (_, n) => Math.round(n * 3.28) + ' feet']];
  const ya = new Set(), memo = new Map();
  function t(s) {
    if (typeof s !== 'string' || !/[A-Za-zÁ-ú]{2}/.test(s)) return s;
    if (memo.has(s)) return memo.get(s);
    const k = s.trim().replace(/\s+/g, ' '), U = window.__EN_UI || {}; let r = U[k];
    if (r == null) for (const [re, f] of REG) { const m = k.match(re); if (m) { r = f(...m); break; } }
    if (r == null) { const m = k.match(/^([^A-Za-zÁ-ú¡¿]+)(.+?)([^A-Za-zÁ-ú!?.]*)$/); if (m && U[m[2]] != null) r = m[1] + U[m[2]] + m[3]; }
    if (r == null) { if (!ya.has(k)) falta[k] = 1; r = s; } else { ya.add(r.trim()); r = s.replace(s.trim(), () => r); }
    if (memo.size < 4000) memo.set(s, r);
    return r;
  }
  window.__t = t;
  const P = CanvasRenderingContext2D.prototype;
  for (const n of ['fillText', 'strokeText']) { const o = P[n]; P[n] = function (s, ...a) { return o.call(this, t(s), ...a); }; }
  { const o = P.measureText; P.measureText = function (s) { return o.call(this, t(s)); }; }
  const nodo = n => { const r = t(n.nodeValue); if (r !== n.nodeValue) n.nodeValue = r; };
  const attr = e => { for (const a of ['aria-label', 'title', 'alt']) { const v = e.getAttribute && e.getAttribute(a); if (v) { const r = t(v); if (r !== v) e.setAttribute(a, r); } } };
  function dom(root) {
    if (root.nodeType === 3) { if (!/^(SCRIPT|STYLE)$/.test((root.parentNode || {}).nodeName)) nodo(root); return; }
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(root.nodeName)) return;
    attr(root); root.querySelectorAll('[aria-label],[title],[alt]').forEach(attr);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) nodo(n);
    root.querySelectorAll('a[href*="-ra/"]').forEach(a => { const h = a.getAttribute('href'); if (!/-ra\/en\//.test(h)) a.setAttribute('href', h.replace('-ra/', '-ra/en/')); });
  }
  const mira = () => { document.title = t(document.title); dom(document.body);
    new MutationObserver(ms => { for (const m of ms) if (m.type === 'characterData') dom(m.target); else if (m.type === 'attributes') attr(m.target); else m.addedNodes.forEach(dom); })
      .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'title'] }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mira); else mira();
  // las voces y subtítulos del juego
  window.__ingles = AS => { const V = window.__EN_VOZ || {};
    AS.lines.forEach((l, i) => { if (!l) return; const e = V[l]; if (!e) { falta['VOZ: ' + l] = 1; return; } AS.lines[i] = e[0]; ya.add(e[0]); AS.vo[i] = e[1]; AS.vodur[i] = e[2]; memo.set(e[0], e[0]); }); };
})();
