import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The dev server proxies /api to the MongoDB-backed tutor server (port 4303), so the
// browser talks to one origin and no CORS setup is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5313,
    strictPort: true,
    proxy: { "/api": process.env.API_TARGET ?? "http://localhost:4303" },
  },
});
