// Local .env files may contain NODE_ENV=development. Never ship React's
// development runtime or developer-only UI through the production build.
process.env.NODE_ENV = 'production';
await import('./build-jetbot-assets.mjs');
const { build } = await import('vite');
await build();

const fs = await import('node:fs/promises');
const assets = new URL('../dist/assets/aistudio/', import.meta.url);
for (const name of await fs.readdir(assets)) {
  if (/\.(mp4|zip|js)$/.test(name)) await fs.unlink(new URL(name, assets));
}
