import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
const isGitHubActions = process.env.GITHUB_ACTIONS === "true";

export default defineConfig({
  base: isGitHubActions ? "/Middleware/" : "/",
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 3007,
    strictPort: true
  }
});
