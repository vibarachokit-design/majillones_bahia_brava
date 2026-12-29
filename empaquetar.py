"""Arma el juego en un solo .html que se abre con doble clic, sin internet ni servidor."""
import base64, pathlib, re, subprocess
AQUI = pathlib.Path(__file__).parent
VITE = 'C:/Claude/manual-red-incendio-3d/node_modules/vite/bin/vite.js'
subprocess.run(['node', VITE, 'build', str(AQUI)], check=True)
dist = AQUI / 'dist'
html = (dist / 'index.html').read_text(encoding='utf8')
src = re.search(r'<script type="module"[^>]*src="([^"]+)"[^>]*></script>', html)
js = (dist / src.group(1).lstrip('/')).read_text(encoding='utf8').replace('</script', '<\\/script')
datos = (AQUI / 'public/mejillones.json').read_text(encoding='utf8').replace('</', '<\\/')
glb = base64.b64encode((AQUI / 'public/mejillones.glb').read_bytes()).decode()
html = html.replace(src.group(0), '')
# imágenes de la interfaz, dentro del mismo archivo
html = re.sub(r'/ui/(\w+)\.webp', lambda m: 'data:image/webp;base64,' + base64.b64encode((AQUI / f'public/ui/{m[1]}.webp').read_bytes()).decode(), html)
html = html.replace('</body>', lambda_ := f'<script type="application/json" id="places">{datos}</script><script type="text/plain" id="glb">{glb}</script><script type="module">{js}</script></body>')
salida = AQUI / 'mejillones-bahia-brava.html'
salida.write_text(html, encoding='utf8')
print(salida, round(salida.stat().st_size / 1e6, 1), 'MB')
