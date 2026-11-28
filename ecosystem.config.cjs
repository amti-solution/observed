module.exports = {
  apps: [
    {
      name: 'observed',
      cwd: __dirname,
      script: '.output/server/index.mjs',
      interpreter: 'bun',
      interpreter_args: '--env-file=.env',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      watch: false,
      min_uptime: 10000,
      max_restarts: 10,
      exp_backoff_restart_delay: 1000,
      kill_timeout: 30000,
      time: true,
      merge_logs: true,
      out_file: 'logs/observed-out.log',
      error_file: 'logs/observed-error.log',
      env: { NODE_ENV: 'production' }
    }
  ]
}
