// Ayuda para mirar un lugar a una hora: look(hora, x, alto, z, haciaX, alto, haciaZ)
if (G.state === 'title') G.begin(false); G.manual = true; G.state = 'play'; document.body.className = 'play';
window.H0 = (x, z) => Math.max(0, G.dev.heightAt(x, z));
window.look = (hr, x, up, z, a, ub, c) => { G.sky.hour = hr; G.player.x = a; G.player.z = c; G.player.y = H0(a, c); for (let i = 0; i < 3; i++) G.frame(1 / 60); const C = G.dev.camera; C.position.set(x, H0(x, z) + up, z); C.lookAt(a, H0(a, c) + ub, c); for (let i = 0; i < 21; i++) G.post.render(1 / 60, { x: a, y: H0(a, c), z: c }); };
