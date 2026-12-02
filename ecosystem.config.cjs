module.exports = {
  apps: [
    {
      name: 'uniknow',
      script: './node_modules/.bin/tsx',
      args: 'server.ts',
      env: {
        NODE_ENV: 'production',
      },
      max_memory_restart: '512M',
      autorestart: true,
      kill_timeout: 5000,
    },
  ],
};
