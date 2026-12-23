/* Video de saludo al abrir el juego: la página se pinta, el dinosaurio habla y se vuelve real; al terminar aparece el menú.
   Uso en cada juego: <script>window.SALUDO={nombre:'Triceratops',en:'Triceratops'}</script><script src="../comun/saludo.js"></script>
   Videos: <juego>/saludo-es.mp4 y <juego>/saludo-en.mp4. Con ?parte=… o ?huesos=1 no sale. */
(() => {
  'use strict';
  const C = window.SALUDO, st = document.getElementById('stage'), ui = document.getElementById('ui') || st;
  if (!C || !st || /[?&](parte|huesos)=/.test(location.search)) return;
  const en = /[?&]lang=en\b/.test(location.search), css = document.createElement('style');
  css.textContent = `#saludo{position:absolute;inset:0;z-index:40;background:#0d0904;display:grid;place-items:center;transition:opacity .6s;overflow:hidden}
#saludo.fuera{opacity:0;pointer-events:none}#saludo video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#0d0904}
#saludo .big{position:relative;align-self:end;margin-bottom:14%;z-index:2;max-width:90%;animation:saludoLate .6s ease-in-out infinite alternate}@keyframes saludoLate{to{transform:scale(1.05)}}
#saludo .salta{position:absolute;z-index:2;right:2%;bottom:3%;font:800 1.1em var(--display);border:.15em solid var(--ink);border-radius:99px;padding:.2em .9em;background:rgba(255,250,240,.9);color:var(--ink);cursor:pointer}`;
  document.head.appendChild(css);
  const d = document.createElement('div'), v = document.createElement('video'), b = document.createElement('button'), s = document.createElement('button');
  d.id = 'saludo'; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.preload = 'auto';
  v.src = (en ? 'saludo-en.mp4' : 'saludo-es.mp4') + '?v=' + (C.v || 1);
  b.className = 'big'; b.textContent = en ? `▶ Tap so ${C.en || C.nombre} can say hi!` : `▶ ¡Toca para que el ${C.nombre} te salude!`;
  s.className = 'salta'; s.textContent = en ? 'Skip ⏭' : 'Saltar ⏭';
  let fin = false; const sale = () => { if (fin) return; fin = true; try { v.pause(); } catch (_) {} d.classList.add('fuera'); setTimeout(() => { v.removeAttribute('src'); v.load(); d.remove(); }, 700); };
  b.onclick = () => { b.hidden = true; b.style.display = 'none'; const p = v.play(); if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(sale); }); };
  s.onclick = sale; v.addEventListener('ended', () => setTimeout(sale, 500)); v.addEventListener('error', () => { if (v.getAttribute('src')) sale(); });
  d.append(v, b, s); ui.appendChild(d);
})();
