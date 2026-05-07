// ecosystem.config.js — pm2 process configuration
module.exports = {
  apps: [
    {
      name: "intouch",
      script: "node_modules/.bin/next",
      args: "start",
      watch: false,
      autorestart: true,
      max_restarts: 10,
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
    },
  ],
};
