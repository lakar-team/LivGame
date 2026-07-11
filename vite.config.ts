import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    // The local-disk mirror dir can be reached through an OS symlink/reparse
    // point in some sandboxed shells; without this Vite's realpath-based
    // allow-list check can reject requests for files that do exist.
    preserveSymlinks: true,
  },
  server: {
    port: 5173,
    fs: { strict: false },
  },
  build: {
    // three.js is large; raise the default warning limit.
    chunkSizeWarningLimit: 1600,
  },
});
