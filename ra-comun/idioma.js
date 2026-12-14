// Cambio de idioma EN VIVO (español <-> inglés) para las páginas de RA: traduce todos los textos
// de la pantalla (botones, mensajes, órdenes) sin recargar ni salir de la cámara.
// page = idioma en que está escrito el código de la página ('es' o 'en').
let pairs = null;
const ESC = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function table(from, to) {   // exact map + templates with ${...}
  const map = new Map(), tpl = [];
  for (const p of pairs) {
    const a = p[from], b = p[to];
    if (a.includes('${')) {
      const names = [...a.matchAll(/\$\{([^}]*)\}/g)].map(m => m[1]);
      const re = new RegExp('^' + a.split(/\$\{[^}]*\}/).map(ESC).join('(.+?)') + '$');
      tpl.push({re, names, b});
    } else if (!map.has(a)) map.set(a, b);
  }
  return {map, tpl};
}
function look(t, s) {
  if (!s || !/[A-Za-zÁ-ú]/.test(s)) return null;
  let r = t.map.get(s); if (r != null) return r;
  const k = s.trim(); if (k !== s) { r = t.map.get(k); if (r != null) return s.replace(k, r) }
  for (const {re, names, b} of t.tpl) { const m = k.match(re); if (m) { let i = 0; return b.replace(/\$\{([^}]*)\}/g, (_, n) => { const j = names.indexOf(n); return m[1 + (j >= 0 ? j : i++)] ?? '' }) } }
  const pm = k.match(/^([^A-Za-zÁ-ú¡¿"]+)(.+)$/);   // "📏 " + size name, etc.
  if (pm) { r = t.map.get(pm[2]); if (r != null) return pm[1] + r }
  return null;
}
export function liveLang(page, opt = {}) {
  const st = {ui: page, page};
  let fwd, back;
  const load = async () => { if (pairs) return; pairs = (await import('./i18n.js?v=2')).default;
    const P = page === 'es' ? [0, 1] : [1, 0]; fwd = table(P[0], P[1]); back = table(P[1], P[0]) };
  const tr = (t, node) => { const v = node.nodeValue, r = look(t, v); if (r != null && r !== v) node.nodeValue = r };
  const walk = (t, root) => {
    for (const el of root.querySelectorAll ? root.querySelectorAll('#help, [data-tr]') : []) { const r = look(t, el.innerHTML); if (r != null && r !== el.innerHTML) el.innerHTML = r }
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) continue; tr(t, n) }
  };
  st.tr = s => (st.ui === page || !fwd) ? s : (look(fwd, s) ?? s);   // for text the page builds itself
  st.set = async ui => {
    if (ui === st.ui) return; await load();
    st.ui = ui; walk(ui === page ? back : fwd, document.body); document.documentElement.lang = ui;
    opt.onChange && opt.onChange(ui);
  };
  new MutationObserver(ms => {
    if (st.ui === page || !fwd) return;
    for (const m of ms) {
      if (m.type === 'characterData') tr(fwd, m.target);
      else for (const n of m.addedNodes) { if (n.nodeType === 3) tr(fwd, n); else if (n.nodeType === 1) walk(fwd, n) }
    }
  }).observe(document.body, {subtree: true, childList: true, characterData: true});
  return st;
}
