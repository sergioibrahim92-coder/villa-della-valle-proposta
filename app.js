(() => {
const it = document.documentElement.lang === 'it', $ = (s, r = document) => r.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const W = (it ? 'due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici' : 'two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen').split(' ');
const fit = n => n <= 5 ? (it ? 'La Villetta va bene fino a cinque. Volete più spazio? C’è la Villa.' : 'The Villetta sleeps up to five. Want more room? Take the Villa.')
  : n <= 10 ? (it ? 'La Villa ospita fino a dieci persone, in cinque camere.' : 'The Villa sleeps up to ten, in five bedrooms.')
  : n <= 14 ? (it ? 'Prendete tutte e due le case: la Villa e la Villetta.' : 'Take both houses, the Villa and the Villetta.')
  : (it ? 'Per una festa si arriva a sedici. Chiedete come dormire tutti.' : 'Sixteen is the most for a celebration. Ask where everyone sleeps.');
let n = 8; try { const s = +sessionStorage.getItem('vdv'); if (s >= 2 && s <= 16) n = s; } catch {}
const table = $('[data-table]'), sides = ['t', 'b'].map(c => { const d = document.createElement('div'); d.className = 'side ' + c; table.insertBefore(d, $('.shade', table)); return d; });
const seat = anim => { const d = document.createElement('div'); d.className = 'seat' + (anim ? ' new' : ''); d.innerHTML = '<svg class="ch"><use href="#seat"/></svg><svg class="ma"><use href="#mat"/></svg>'; return d; };
const draw = first => {
  sides.forEach((s, i) => { const want = i ? Math.floor(n / 2) : Math.ceil(n / 2); while (s.children.length > want) s.lastChild.remove(); while (s.children.length < want) s.append(seat(!first)); });
  table.style.setProperty('--n', Math.ceil(n / 2));
  const w = $('[data-word]'); w.textContent = W[n - 2]; if (!first) { w.classList.remove('sw'); void w.offsetWidth; w.classList.add('sw'); }
  $('[data-fit]').textContent = fit(n); $('[data-num]').textContent = n;
  $$('[data-d]').forEach(b => b.disabled = +b.dataset.d < 0 ? n <= 2 : n >= 16);
  $$('[data-house]').forEach(a => { const v = a.dataset.house === 'villa', t = $('[data-tag]', a), one = v ? n <= 10 : n <= 5, both = n > 10 && n <= 14;
    t.hidden = !(one || both); t.textContent = both ? (it ? 'Con l’altra casa, bastano per ' : 'With the other house, room for ') + W[n - 2] : (it ? 'Va bene per ' : 'Fits your table for ') + W[n - 2]; });
  $('[data-done]').hidden = true;
};
draw(true);
$$('[data-d]').forEach(b => b.addEventListener('click', () => { n = Math.max(2, Math.min(16, n + +b.dataset.d)); try { sessionStorage.setItem('vdv', n); } catch {} draw(); }));
// the table slides past while you scroll (computers only; elsewhere it is a normal swipe row)
const tr = $('.track'), row = $('.row'), view = $('.view'), ok = matchMedia('(min-width:900px) and (min-height:600px) and (hover:hover) and (prefers-reduced-motion:no-preference)');
let span = 0, tick = false;
const move = () => { tick = false; if (span) row.style.transform = `translate3d(${-Math.max(0, Math.min(span, -tr.getBoundingClientRect().top)).toFixed(1)}px,0,0)`; };
const lay = () => { tr.classList.toggle('live', ok.matches); row.style.transform = ''; span = ok.matches ? Math.max(0, row.offsetWidth - innerWidth + 60) : 0; tr.style.height = span ? `calc(100svh + ${span}px)` : ''; view.tabIndex = span ? -1 : 0; move(); };
lay(); document.fonts?.ready.then(lay); addEventListener('resize', lay); ok.addEventListener('change', lay);
addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(move); } }, { passive: true });
// demo form: checks and shows the request, sends nothing
const a = $('#a'), b = $('#b'), nm = $('#n'), err = $('#err'), done = $('[data-done]');
$('form').addEventListener('submit', e => { e.preventDefault(); done.hidden = true; [a, b, nm].forEach(i => i.removeAttribute('aria-invalid'));
  const bad = (i, m) => { err.textContent = m; i.setAttribute('aria-invalid', 'true'); i.focus(); };
  if (!a.value) return bad(a, it ? 'Scegliete il giorno di arrivo.' : 'Choose your arrival day.');
  if (!a.checkValidity()) return bad(a, it ? 'L’arrivo deve essere nel 2027.' : 'Arrival must be in 2027.');
  if (!b.value || b.value <= a.value) return bad(b, it ? 'La partenza deve essere dopo l’arrivo.' : 'Departure must be after arrival.');
  if (!nm.value.trim()) return bad(nm, it ? 'Scrivete il vostro nome.' : 'Enter your name.');
  err.textContent = ''; const d = v => new Date(v + 'T12:00').toLocaleDateString(it ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  done.textContent = it ? `${nm.value.trim()}, tavola per ${W[n - 2]}, dal ${d(a.value)} al ${d(b.value)}. Sul sito vero la richiesta arriverebbe alla villa. Qui non è stato inviato nulla.` : `${nm.value.trim()}, table for ${W[n - 2]}, ${d(a.value)} to ${d(b.value)}. On the real site this would reach the villa. Nothing was sent.`;
  done.hidden = false; done.focus(); });
})();
