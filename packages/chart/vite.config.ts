import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vite";
import dts from "vite-plugin-dts";

import { addImportExtensions, copyComponentCss } from "../../vite-lib.ts";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    dts({
      entryRoot: "src",
      staticImport: true,
      beforeWriteFile: (filePath, content) => ({ filePath, content: addImportExtensions(root, filePath, content) }),
    }),
    copyComponentCss(root),
  ],
  build: {
    target: "esnext",
    minify: false,
    lib: { entry: path.join(root, "src/index.ts"), formats: ["es"] },
    rollupOptions: {
      external: [/\.css$/, /^react($|\/)/],
      output: {
        preserveModules: true,
        preserveModulesRoot: "src",
        entryFileNames: "[name].js",
        banner: ({ name }) => (name === "index" || name === "math" ? "" : "'use client';"),
      },
    },
  },
});
