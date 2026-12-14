// PM2 ecosystem — backend cluster on one VPS.
// Deploy:  pm2 startOrReload ops/ecosystem.config.js --update-env
module.exports = {
  apps: [
    {
      name: 'bloodbd-api',
      script: 'dist/server.js',
      cwd: '/var/www/bloodbd/backend',
      instances: 2, // scale to CPUs; 2 is enough for the pilot
      exec_mode: 'cluster',
      autorestart: true,
      max_memory_restart: '512M',
      kill_timeout: 5000,
      env_production: {
        NODE_ENV: 'production',
        PORT: 4000
      },
      out_file: '/var/log/bloodbd/api-out.log',
      error_file: '/var/log/bloodbd/api-error.log',
      merge_logs: true,
      time: true
    }
  ]
};
