// Pantallas del kit V2: carga, portada, personajes y ajustes
const $ = s => document.querySelector(s), icon = n => `<svg><use href="#i-${n}"/></svg>`;
/** Los tres personajes del kit. El juego llama al protagonista por su apodo. Atributo 60 = manejo normal; más alto da ventaja. */
export const CHARS = [
  { name: 'Matías Rojas', nick: 'Mati', role: 'El conductor', bio: 'Criado entre talleres y camiones del puerto, conoce las rutas costeras mejor que nadie.', stats: [90, 65, 72], look: { shirt: 0x5a5138, sleeve: 0x5a5138, pants: 0x3f5068, hair: 0x15110f, skin: 0xb98260, shoes: 0x3a2a1e, scale: 1, braid: null, beard: null } },
  { name: 'Emilia Vega', nick: 'Emi', role: 'La mecánica', f: true, bio: 'Mecánica independiente del barrio industrial, experta en mantener máquinas y vehículos en marcha.', stats: [74, 95, 76], look: { shirt: 0x8c4234, sleeve: 0xc48d6c, pants: 0x65543f, hair: 0x1c1310, skin: 0xc48d6c, shoes: 0x2a2320, scale: .95, braid: 0x1c1310, beard: null } },
  { name: 'Tomás Fuentes', nick: 'Tomás', role: 'El explorador', bio: 'Guía del desierto y observador del litoral, conoce los cerros y caminos fuera de la ciudad.', stats: [68, 72, 94], look: { shirt: 0x2c3654, sleeve: 0x2c3654, pants: 0x1c1d21, hair: 0x2c2623, skin: 0xb07c5a, shoes: 0x1a1a1a, scale: 1.02, braid: null, beard: 0x7a706a } },
];
const k = s => Math.min(1, Math.max(0, (s - 60) / 35));
/** Ventajas reales de cada personaje; sin ellas todo vale 1. */
export const perks = ([dr, te, en]) => ({ grip: 1 + .15 * k(dr), carDamage: 1 - .35 * k(te), run: 1 + .12 * k(en), damage: 1 - .3 * k(en) });
/** El guion se escribió para Nano: cambia el apodo y el género. */
export const speak = (c, t) => { t = t.replaceAll('Nano', c.nick); return c.f ? t.replace(/\bcabro\b/g, 'cabra').replace('un buen chofer', 'una buena chofer') : t; };

export const progress = (p, t) => { $('#load').textContent = t; $('#pct').textContent = p + '%'; $('#fill').style.width = p + '%'; };

const PREF = 'bahia-brava-ajustes';
export function initScreens(G, { story, save, begin, apply, back }) {
  const show = s => { document.body.className = s; };
  let pref = { vol: 80, bright: 100, quality: 'media', clima: 'variable', char: 0 }; try { Object.assign(pref, JSON.parse(localStorage.getItem(PREF))); } catch { }
  const keep = () => { try { localStorage.setItem(PREF, JSON.stringify(pref)); } catch { } };
  for (const id of ['vol', 'bright', 'quality', 'clima']) { const e = $('#' + id), put = () => { if (e.nextElementSibling) e.nextElementSibling.textContent = e.value + '%'; apply(id, isNaN(+e.value) ? e.value : +e.value); }; e.value = pref[id]; e.addEventListener(e.tagName === 'SELECT' ? 'change' : 'input', () => { pref[id] = isNaN(+e.value) ? e.value : +e.value; put(); keep(); }); put(); }
  // portada
  const m = story.list[save?.done ?? 0]; $('#cont').hidden = !save; if (save) { $('#cont small').textContent = `${CHARS[save.char || 0].name} · ${save.done} de ${story.list.length} misiones · $${save.cash.toLocaleString('es-CL')}`; $('#new').classList.remove('primary'); } else $('#new').classList.add('primary');
  $('#tkind').textContent = !m ? 'Historia completa' : save?.done ? 'Siguiente misión' : 'Primera misión'; $('#ttitle').textContent = m ? m.t : 'Mejillones es tuyo'; $('#ttext').textContent = m ? m.d : 'Quedan turnos de colectivo y gaviotines por encontrar.';
  // personajes
  $('#cards').innerHTML = CHARS.map((c, i) => `<button class="card" style="--n:${i}"><span></span>${icon('check')}<div><div class="eyebrow">${c.role}</div><strong>${c.name}</strong></div></button>`).join(''); const cards = [...$('#cards').children];
  const pct = v => Math.round(v * 100), pickC = i => { pref.char = i; const c = CHARS[i], p = perks(c.stats); cards.forEach((e, j) => { e.classList.toggle('on', i === j); e.setAttribute('aria-pressed', i === j); }); $('#bio').textContent = c.bio;
    $('#stats').innerHTML = [['Conducción', '#d9773d', `Agarre del auto +${pct(p.grip - 1)}%`], ['Técnica', '#64b2c8', `Daño a tu vehículo −${pct(1 - p.carDamage)}%`], ['Resistencia', '#6daf85', `Corre +${pct(p.run - 1)}% · daño recibido −${pct(1 - p.damage)}%`]].map(([n, col, t], j) => `<div><span>${n}</span><span class="bar"><i style="width:${c.stats[j]}%;background:${col}"></i></span><b>${c.stats[j]}</b><small>${t}</small></div>`).join(''); };
  cards.forEach((e, i) => { e.onclick = () => pickC(i); }); pickC(CHARS[pref.char] ? pref.char : 0);
  const config = on => { $('#ctitle').textContent = on ? 'Pausa' : 'Ajustes y controles'; $('#resume span').textContent = on ? 'Seguir jugando' : 'Volver al menú'; $('#tomap').hidden = $('#quit').hidden = !on; show(on ? 'pause' : 'config'); };
  $('#cont').onclick = () => begin(true); $('#new').onclick = () => show('chars'); $('#charback').onclick = () => show('menu'); $('#go').onclick = () => { keep(); begin(false, pref.char); }; $('#opts').onclick = () => config(false);
  $('#resume').onclick = () => G.state === 'title' ? show('menu') : back(); $('#tomap').onclick = () => { back(false); G.toggleMap(true); }; $('#quit').onclick = () => { G.save(); location.reload(); };
  show('menu'); return { config };
}
