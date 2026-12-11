// Local .env files may contain NODE_ENV=development. Never ship React's
// development runtime or developer-only UI through the production build.
process.env.NODE_ENV = 'production';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';

if (existsSync(new URL('./build-jetbot-assets.mjs', import.meta.url))) {
  await import('./build-jetbot-assets.mjs');
}
const { build } = await import('vite');
await build();

const assets = new URL('../dist/assets/aistudio/', import.meta.url);
if (existsSync(assets)) {
  for (const name of await fs.readdir(assets)) {
    if (!/\.(png|svg|pdf|jpg|jpeg|webp)$/i.test(name)) {
      await fs.unlink(new URL(name, assets));
    }
  }
}
