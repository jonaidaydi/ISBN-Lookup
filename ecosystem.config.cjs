module.exports = {
  apps: [{
    name: "isbn-lookup",
    script: "server.cjs",
    cwd: __dirname,
    exec_mode: "fork",
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: "250M",
    env: {NODE_ENV: "production", PORT: process.env.PORT || 3000}
  }]
};
