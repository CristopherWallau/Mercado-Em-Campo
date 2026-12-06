import { defineConfig } from "vite";
export default defineConfig({
  // No GitHub Pages o site fica em /<repositório>/; localmente, na raiz.
  base: process.env.BASE_PATH ?? "/",
  server: { proxy: { "/api": "http://127.0.0.1:5174" } },
});
