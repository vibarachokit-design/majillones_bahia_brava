// Usa three y vite instalados en el proyecto de la red contra incendio (no hay node_modules propio)
const nm = 'C:/Claude/manual-red-incendio-3d/node_modules';
export default {
  resolve: { alias: [
    { find: /^three$/, replacement: `${nm}/three/build/three.module.js` },
    { find: /^three\/addons\//, replacement: `${nm}/three/examples/jsm/` },
  ] },
  server: { fs: { allow: ['C:/Claude'] } },
  build: { target: 'es2022', chunkSizeWarningLimit: 99999, modulePreload: false, reportCompressedSize: false },
};
