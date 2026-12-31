// Pantallas del kit V4: carga, portada, personajes, misiones, lugares y ajustes
import { equipo } from './equipo.js';
import { EST, CAP, CAS, LOC } from './heritage.js';
import { LETRERO, CRISTO } from './acceso.js';
const $ = s => document.querySelector(s), icon = n => `<svg><use href="#i-${n}"/></svg>`;
/** Los tres personajes del kit. El juego llama al protagonista por su apodo. Atributo 60 = manejo normal; más alto da ventaja. */
export const CHARS = [
  { name: 'Matías Rojas', nick: 'Mati', role: 'El conductor', does: 'Conoce rutas y vehículos', bio: 'Criado entre talleres y camiones del puerto, conoce las rutas costeras mejor que nadie.', stats: [90, 65, 72], look: { style: 0, shirt: 0x5a5138, sleeve: 0x5a5138, pants: 0x3f5068, hair: 0x15110f, skin: 0xb98260, shoes: 0x3a2a1e, modelo: 'playa', v: 0, piel: 0xb98260, pelo: 0x15110f, colores: { Skin: 0xb98260, White: 0x8a8a7c, Red_Dark: 0xc8321f, Hair: 0x15110f, Eyebrows: 0x15110f }, scale: .96, braid: null, beard: null } },
  { name: 'Emilia Vega', nick: 'Emi', role: 'La mecánica', does: 'Repara lo que sea', f: true, bio: 'Mecánica independiente del barrio industrial, experta en mantener máquinas y vehículos en marcha.', stats: [74, 95, 76], look: { style: 1, shirt: 0x8c4234, sleeve: 0xc48d6c, pants: 0x65543f, hair: 0x1c1310, skin: 0xc48d6c, shoes: 0x2a2320, modelo: 'casual_m', v: 1, piel: 0xc48d6c, pelo: 0x1c1310, colores: { Skin: 0xc48d6c, White: 0xa03c2c, Orange: 0x65543f, Hair_Blond: 0x1c1310, Hair_Brown: 0x140d0b }, scale: .9, braid: 0x1c1310, beard: null } },
  { name: 'Tomás Fuentes', nick: 'Tomás', role: 'El explorador', does: 'Orientación y resistencia', bio: 'Guía del desierto y observador del litoral, conoce los cerros y caminos fuera de la ciudad.', stats: [68, 72, 94], look: { style: 2, shirt: 0x2c3654, sleeve: 0x2c3654, pants: 0x1c1d21, hair: 0x2c2623, skin: 0xb07c5a, shoes: 0x1a1a1a, modelo: 'excursionista', v: 2, piel: 0xb07c5a, pelo: 0x3a302a, colores: { Skin: 0xb07c5a, Hair: 0x3a302a, Eyebrows: 0x2c2623, Green: 0x2c3654, LightGreen: 0x465684 }, scale: .98, braid: null, beard: 0x7a706a } },
];
/** Lugares ilustrados del kit. go: puntos que se pueden marcar en el mapa del juego */
const PLACES = [
  { tab: 'Bahía', name: 'Bahía de Mejillones', art: 'header', d: 'La península de Mejillones protege la bahía del viento sur. La ciudad creció junto a la playa, con el desierto a la espalda.', go: [['Balneario Municipal', -439, -1047]] },
  { tab: 'Estación', name: 'Estación de Ferrocarril', art: 'loading', d: 'De 1906. Repite el modelo que la empresa usó en sus estaciones de la pampa: zinc arriba y un zócalo de piedra abajo.', go: [['Estación', EST.x, EST.z]] },
  { tab: 'Muelle', name: 'Muelle Fiscal', art: 'muelle', d: 'Entra al mar desde la costanera, con barandas amarillas y faroles hasta la punta.', go: [['Muelle', -303, -1062]] },
  { tab: 'Patrimonio', name: 'Casonas y locomotora', art: 'patrimonio', d: 'La Capitanía de Puerto, la Municipalidad, la ex Subdelegación y la locomotora del Ferrocarril de Antofagasta a Bolivia.', go: [['Capitanía', CAP.x, CAP.z], ['Municipalidad', -488, -828], ['Ex Subdelegación', CAS.x, CAS.z], ['Locomotora', LOC.x, LOC.z]] },
  { tab: 'Acceso', name: 'Acceso a la comuna', art: 'driving', d: 'El letrero de bienvenida recibe a quienes llegan por la ruta del desierto. En el juego está en el Acceso Sur.', go: [['Letrero', LETRERO.x, LETRERO.z]] },
  { tab: 'Cruce', name: 'Cruce de acceso', art: 'cruce', d: 'El Cristo de metal acompaña la curva de entrada, entre luminarias solares y cactus. En el juego está en el cruce del Acceso Sur con Los Fertilizantes.', go: [['Cristo', CRISTO.x, CRISTO.z]] },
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
  let pref = { vol: 80, musica: 70, bright: 100, clima: 'variable', char: 0 }; try { Object.assign(pref, JSON.parse(localStorage.getItem(PREF))); } catch { }
  const keep = () => { try { localStorage.setItem(PREF, JSON.stringify(pref)); } catch { } };
  for (const id of ['vol', 'musica', 'bright', 'clima']) { const e = $('#' + id), put = () => { if (e.nextElementSibling) e.nextElementSibling.textContent = e.value + '%'; apply(id, isNaN(+e.value) ? e.value : +e.value); }; e.value = pref[id]; e.addEventListener(e.tagName === 'SELECT' ? 'change' : 'input', () => { pref[id] = isNaN(+e.value) ? e.value : +e.value; put(); keep(); }); put(); }
  // gráficos: cambiarlos rearma la ciudad, así que se aplican al recargar
  const cal = $('#quality'), info = $('#equipo'), ap = $('#aplicar'), pone = () => { info.textContent = `Ahora: nivel ${['bajo', 'medio', 'alto'][equipo.nivel]} · ${equipo.nombre || 'tarjeta desconocida'}`; }; cal.value = equipo.elige; pone();
  cal.addEventListener('change', () => { equipo.elegir(cal.value); ap.hidden = false; }); ap.onclick = () => { if (G.state !== 'title') G.save(); location.reload(); };
  $('#lento').hidden = !equipo.software;
  // portada
  const m = story.list[save?.done ?? 0]; $('#cont').hidden = !save; if (save) { $('#cont small').textContent = `${CHARS[save.char || 0].name} · ${save.done} de ${story.list.length} misiones · $${save.cash.toLocaleString('es-CL')}`; $('#new').classList.remove('primary'); } else $('#new').classList.add('primary');
  $('#tkind').textContent = !m ? 'Historia completa' : save?.done ? 'Siguiente misión' : 'Primera misión'; $('#ttitle').textContent = m ? m.t : 'Mejillones es tuyo'; $('#ttext').textContent = m ? m.d : 'Quedan turnos de colectivo y gaviotines por encontrar.';
  // personajes
  $('#cards').innerHTML = CHARS.map((c, i) => `<button class="card" style="--n:${i}"><span></span><em>0${i + 1}</em>${icon('check')}<div><div class="eyebrow">${c.role}</div><strong>${c.name}</strong><p>${c.does}</p></div></button>`).join(''); const cards = [...$('#cards').children]; (G.retratos || []).forEach((c, i) => cards[i].firstChild.append(c)); // el mismo modelo que se maneja
  const pct = v => Math.round(v * 100), pickC = i => { pref.char = i; const c = CHARS[i], p = perks(c.stats); cards.forEach((e, j) => { e.classList.toggle('on', i === j); e.setAttribute('aria-pressed', i === j); }); $('#bio').textContent = c.bio;
    $('#stats').innerHTML = [['Conducción', '#d9773d', `Agarre del auto +${pct(p.grip - 1)}%`], ['Técnica', '#64b2c8', `Daño a tu vehículo −${pct(1 - p.carDamage)}%`], ['Resistencia', '#6daf85', `Corre +${pct(p.run - 1)}% · daño recibido −${pct(1 - p.damage)}%`]].map(([n, col, t], j) => `<div><span>${n}</span><span class="bar"><i style="width:${c.stats[j]}%;background:${col}"></i></span><b>${c.stats[j]}</b><small>${t}</small></div>`).join(''); };
  cards.forEach((e, i) => { e.onclick = () => pickC(i); }); pickC(CHARS[pref.char] ? pref.char : 0);
  const config = on => { $('#ctitle').textContent = on ? 'Pausa' : 'Ajustes y controles'; $('#resume span').textContent = on ? 'Seguir jugando' : 'Volver al menú'; for (const q of ['#tomap', '#tomis', '#toplaces', '#quit']) $(q).hidden = !on; show(on ? 'pause' : 'config'); };
  $('#cont').onclick = () => begin(true); $('#new').onclick = () => show('chars'); $('#charback').onclick = () => show('menu'); $('#go').onclick = () => { keep(); begin(false, pref.char); }; $('#opts').onclick = () => config(false);
  $('#resume').onclick = () => G.state === 'title' ? show('menu') : back(); $('#tomap').onclick = () => { back(false); G.toggleMap(true); }; $('#quit').onclick = () => { G.save(); location.reload(); };
  // misiones y avance: en la portada salen de la partida guardada; en pausa, de la partida en curso
  const title = () => G.state === 'title', home = () => title() ? show('menu') : config(true), peso = n => '$' + Math.round(n).toLocaleString('es-CL');
  const missions = () => {
    const done = title() ? save?.done ?? 0 : story.done, cash = title() ? save?.cash ?? 80 : G.cash, birds = title() ? (save?.birds || []).filter(Boolean).length : G.birds.filter(b => b.got).length, L = story.list, run = !title() && story.run;
    $('#mlist').innerHTML = L.map((q, i) => { const st = i < done ? ['ok', 'Completada'] : i === done ? ['now', run ? 'En curso' : 'Siguiente'] : ['off', 'Bloqueada']; return `<li class="${st[0]}"><b>${i < done ? icon('check') : i + 1}</b><div><h2>${q.t}</h2><p>${i <= done ? speak(CHARS[(title() ? save?.char : G.char) || 0], q.d) : 'Completa la anterior para abrirla.'}</p></div><span>${st[1]}<br>${peso(q.pay)}</span></li>`; }).join('');
    $('#mstats').innerHTML = `<h2>Tu avance</h2>${[['Misiones', `${done} de ${L.length}`, done / L.length, '#d9773d'], ['Gaviotines de cobre', `${birds} de ${G.birds.length}`, birds / G.birds.length, '#46b5a7']].map(([n, v, w, c]) => `<div><span>${n}</span><b>${v}</b><span class="bar"><i style="width:${w * 100}%;background:${c}"></i></span></div>`).join('')}<div><span>Dinero</span><b>${peso(cash)}</b></div>`; show('missions');
  };
  // lugares ilustrados: marcar uno abre el mapa con el destino puesto
  $('#ptabs').innerHTML = PLACES.map(p => `<button>${p.tab}</button>`).join(''); const tabs = [...$('#ptabs').children];
  const place = i => { const p = PLACES[i]; tabs.forEach((e, j) => { e.classList.toggle('on', i === j); e.setAttribute('aria-pressed', i === j); }); $('#part').style.backgroundImage = `var(--${p.art})`; $('#pname').textContent = p.name; $('#pdesc').textContent = p.d;
    $('#pgo').innerHTML = p.go.map((g, j) => `<button class="btn compact${j ? '' : ' primary'}">${icon('target')}<span>${p.go.length > 1 ? g[0] : 'Marcar en el mapa'}</span></button>`).join('');
    [...$('#pgo').children].forEach((e, j) => { e.onclick = () => { const [name, x, z] = p.go[j]; if (!title()) back(false); G.setWay({ x, z, name }); G.toggleMap(true); G.hud.map.x = x; G.hud.map.z = z; }; }); };
  tabs.forEach((e, i) => { e.onclick = () => place(i); }); place(0);
  $('#mmis').onclick = $('#tomis').onclick = missions; $('#mplaces').onclick = $('#toplaces').onclick = () => show('places'); $('#mmap').onclick = () => G.toggleMap(true); for (const e of document.querySelectorAll('.back')) e.onclick = home;
  // en la portada no corre el juego: el mapa se dibuja aparte
  const draw = () => { if (title() && G.hud.mapOpen) { G.hud.big(); requestAnimationFrame(draw); } }, map = on => { show(on ? 'map' : 'menu'); if (on) draw(); };
  addEventListener('keydown', e => { if (e.code !== 'Escape' || !title()) return; if (G.hud.mapOpen) G.toggleMap(false); else if (!document.body.classList.contains('loading')) show('menu'); });
  // misión fallida: reiniciar o dejarla
  const failed = (m, why, hosp) => { $('#ftitle').textContent = m.t; $('#fwhy').textContent = why; $('#leave small').textContent = hosp ? hosp.lose : `Vuelves a la marca de ${m.who}`; show('failed'); $('#retry').focus(); };
  $('#retry').onclick = () => G.retry(true); $('#leave').onclick = () => G.retry(false);
  show('menu'); return { config, map, failed };
}
