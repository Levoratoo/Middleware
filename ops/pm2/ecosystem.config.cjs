const path = require("path");

const projectRoot = path.resolve(__dirname, "..", "..");
const apiRoot = path.join(projectRoot, "apps", "api");

module.exports = {
  apps: [
    {
      name: "mid-novo",
      cwd: apiRoot,
      script: "dist/index.js",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_restarts: 20,
      min_uptime: "10s",
      restart_delay: 5000,
      out_file: path.join(projectRoot, "ops", "logs", "mid-novo.out.log"),
      error_file: path.join(projectRoot, "ops", "logs", "mid-novo.err.log"),
      time: true,
      env: {
        NODE_ENV: "production",
        PORT: "3008",
        SERVE_WEB: "true",
        WEB_DIST_DIR: "../web/dist"
      }
    }
  ]
};
