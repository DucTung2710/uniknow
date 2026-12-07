// Focused build/preview of the real Lab, independent of unrelated app routes.
// Build: node scripts/logic3d-preview.mjs
// Serve: node scripts/logic3d-preview.mjs --serve [--port 3002]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, createServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const previewRoot = path.join(projectRoot, 'outputs', 'logic3d-preview');
const portFlag = process.argv.indexOf('--port');
const port = portFlag < 0 ? 3002 : Number(process.argv[portFlag + 1]);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid --port');

await fs.mkdir(previewRoot, { recursive: true });
await fs.writeFile(path.join(previewRoot, 'index.html'), `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Phòng Lab · Mạch số 3D</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/main.tsx"></script>
  </body>
</html>
`);
// The preview root is outside src, so Tailwind needs an explicit source path.
await fs.writeFile(path.join(previewRoot, 'preview.css'), `@import "../../src/index.css";
@source "../../src";
`);
await fs.writeFile(path.join(previewRoot, 'main.tsx'), `import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/noto-sans/vietnamese-400.css';
import '@fontsource/noto-sans/vietnamese-600.css';
import '@fontsource/noto-sans/vietnamese-700.css';
import '@fontsource/noto-sans/vietnamese-800.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-600.css';
import '@fontsource/noto-sans/latin-700.css';
import '@fontsource/noto-sans/latin-800.css';
import './preview.css';
import '../../src/components/labs/uiverseLabControls.css';
import '../../src/pages/lab.css';
import { Workbench877Lab3D } from '../../src/components/labs/Workbench877Lab3D';

if (!location.hash) history.replaceState(null, '', '/#/phong-lab?lab=logic3d');
createRoot(document.getElementById('root')!).render(<Workbench877Lab3D />);
`);

const config = {
  configFile: false,
  root: previewRoot,
  publicDir: path.join(projectRoot, 'public'),
  cacheDir: path.join(previewRoot, '.vite'),
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.join(projectRoot, 'src') } },
  build: {
    outDir: path.join(previewRoot, 'dist'),
    emptyOutDir: true,
    copyPublicDir: false,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: path.join(previewRoot, 'index.html'),
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three-vendor';
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) return 'react-vendor';
        },
      },
    },
  },
  server: { host: '127.0.0.1', port, strictPort: true, fs: { allow: [projectRoot] } },
};

if (process.argv.includes('--serve')) {
  const server = await createServer(config);
  await server.listen();
  console.log(`Lab preview: http://localhost:${port}/#/phong-lab?lab=logic3d`);
  const close = async () => { await server.close(); process.exit(0); };
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
} else {
  await build(config);
  console.log(`Focused Lab build: ${path.join(previewRoot, 'dist')}`);
}
