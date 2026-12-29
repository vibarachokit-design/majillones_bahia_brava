// Prueba automática: pegar en la consola con el juego abierto en modo desarrollo. bot(i) juega la misión i y devuelve el resultado.
window.run = (n, k = {}) => { for (const c in G.keys) G.keys[c] = false; Object.assign(G.keys, k); G.state = 'play'; document.body.className = 'play'; for (let i = 0; i < n; i++) G.frame(1 / 40); };
window.bot = async (i, max = 400, stopAt) => {
  const { Navigator } = G.dev; G.manual = true; const s = G.story, log = [], nav = new Navigator(); let last = '', t = 0; G.state = 'play'; document.body.className = 'play';
  if (!s.run) { G.player.x = -600; G.player.z = -640; run(330); } // lejos de las marcas mientras pasa la pausa entre misiones
  if (i != null && !s.run) { if (G.car) G.enterExit(); s.done = i; s.offer(); const m = s.list[i].at; G.player.x = m.x + 1; G.player.z = m.z; G.player.down = 0; }
  G.crime = () => { }; // el robot maneja mal: aquí se prueban los guiones, no su conducta
  G.bot = dt => { if (G.car && !(s.cur === 4)) G.car.hp = Math.max(G.car.hp, 60); const g = s.target, v = G.car; if (!g) { if (G.stars && v) { if (!nav.f || Math.hypot(v.x - nav.x, v.z - nav.z) < 40) { const p = G.farePoint(300, 1500); nav.aim(p.x, p.z); } nav.drive(v, 24, dt); } return; }
    if (v && g.t && g !== v && !g.driver && s.cur !== 5) { v.vx = v.vz = 0; G.enterExit(); return; }
    if (!v) { if (g.t) { G.player.x = g.x + Math.cos(g.h) * 2.2; G.player.z = g.z - Math.sin(g.h) * 2.2; G.player.y = g.y; G.player.vx = G.player.vz = 0; if (!g.driver) G.enterExit(); else { const q = G.dev.nearestEdge(g.x - 60, g.z), c = G.addVehicle('deportivo', q.x, q.z, Math.atan2(q.e.dx, q.e.dz)); c.keep = true; G.player.x = c.x + 2; G.player.z = c.z; G.enterExit(); } } else { G.player.x = g.x; G.player.z = g.z; } return; }
    const d = Math.hypot(g.x - v.x, g.z - v.z); if (nav.x !== g.x || nav.z !== g.z) { if ((nav.w = (nav.w || 0) - dt) < 0 || !g.t) { nav.aim(g.x, g.z); nav.w = .7; } } if (g.driver === 'foe' && d < 45) return G.driveTo(v, g.x + g.vx * .4, g.z + g.vz * .4, 32, dt); nav.drive(v, s.cur === 3 ? (d < 30 ? 16 : 31) : g.driver === 'foe' ? 34 : d < 14 ? 5 : d < 45 ? 12 : 19, dt); if (d < 4 && !g.t) { v.throttle = 0; v.hand = true; } if (d < 4.5 && g.t && !g.driver) { v.hand = true; v.throttle = 0; } };
  while (t < max) { for (let k = 0; k < 40; k++) G.frame(1 / 40); t++; const o = document.querySelector('#objective').textContent; if (o !== last) { log.push(`${t}s ${o} | hp ${G.car?.hp | 0} ★${G.stars} reloj ${s.timer | 0}`); last = o; } if (stopAt && stopAt()) break; if (!s.run && t > 2) { log.push(t + 's FIN ' + document.querySelector('#banner').textContent + ' done=' + s.done); break; } if (t % 20 === 0) await new Promise(r => setTimeout(r)); }
  G.bot = null; return log;
};
