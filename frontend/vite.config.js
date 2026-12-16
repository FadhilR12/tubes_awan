import { readdirSync } from "node:fs";
import tailwindcss from "tailwindcss";
import { defineConfig, loadEnv } from "vite";

const root = import.meta.dirname;

export default defineConfig(({ mode }) => {
  if (!loadEnv(mode, root).VITE_API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL belum diisi. Lihat frontend/.env.example.");
  }
  return {
    base: "./",
    css: { postcss: { plugins: [tailwindcss()] } },
    server: { port: 5500, strictPort: true },
    build: {
      rollupOptions: { input: readdirSync(root).filter((f) => f.endsWith(".html")).map((f) => `${root}/${f}`) },
    },
  };
});
