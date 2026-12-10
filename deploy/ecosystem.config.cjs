module.exports = {
  apps: [
    {
      name: 'skenetic-callflow-api',
      cwd: './backend',
      script: 'dist/server.js',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
      error_file: '/var/log/callflow/err.log',
      out_file: '/var/log/callflow/out.log',
      merge_logs: true,
      max_memory_restart: '512M',
    },
  ],
};
