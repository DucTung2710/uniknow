// Local .env files may contain NODE_ENV=development. Never ship React's
// development runtime or developer-only UI through the production build.
process.env.NODE_ENV = 'production';
const { build } = await import('vite');
await build();
