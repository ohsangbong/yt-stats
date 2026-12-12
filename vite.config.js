import { defineConfig } from "vite";

// base "./" keeps every asset path relative, so the build works both at
// https://<user>.github.io/<repo>/ (GitHub Pages) and at a custom domain root.
export default defineConfig({
  base: "./",
  server: { port: 5180, strictPort: true },
});
