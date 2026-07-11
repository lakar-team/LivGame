import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  build: {
    // three.js is large; raise the default warning limit.
    chunkSizeWarningLimit: 1600,
  },
});
