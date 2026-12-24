import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import dts from "vite-plugin-dts";

import pkg from "./package.json" with { type: "json" };

const root = path.dirname(fileURLToPath(import.meta.url));
const externalPackages = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
];

// ESM only, per-module CSS output (seed packages/react/vite.config.mts pattern,
// minus the CJS output — DDS ships ESM only).
export default defineConfig({
  plugins: [
    dts({
      entryRoot: "src",
      staticImport: true,
      exclude: ["src/**/*.test.tsx", "src/test-setup.ts"],
      beforeWriteFile: (filePath, content) => ({ filePath, content: addImportExtensions(filePath, content) }),
    }),
    react(),
    copyComponentCss(),
    assertExternalImports(),
  ],
  build: {
    target: "esnext",
    minify: false,
    lib: {
      entry: [
        path.resolve(root, "src/index.ts"),
        path.resolve(root, "src/button/Button.tsx"),
        // 다시 내보내기만 하는 모듈은 preserveModules에서 빠지므로 하위 경로 진입점으로 직접 넣는다.
        path.resolve(root, "src/icon/Icon.ts"),
        path.resolve(root, "src/date-picker/DatePicker.ts"),
      ],
      formats: ["es"],
    },
    outDir: "dist",
    rollupOptions: {
      // dependencies + peerDependencies stay real imports for the consumer, not bundled.
      // .css is external too: hand-authored CSS is shipped as-is (see copyComponentCss
      // below), not run through Vite's CSS pipeline, which drops the side-effect import
      // in preserveModules output instead of pointing it at the extracted chunk.
      external: (id) => /\.css$/.test(id) || externalPackages.some((name) =>
        id === name || id.startsWith(`${name}/`)),
      output: {
        preserveModules: true,
        preserveModulesRoot: "src",
        entryFileNames: "[name].js",
        exports: "named",
        banner: ({ fileName }) => renderBanner(fileName),
      },
    },
  },
});

/**
 * d.ts의 확장자 없는 상대 경로에 `.js`(폴더면 `/index.js`)를 붙인다.
 * nodenext·node16은 확장자 없는 경로를 풀지 못하고, skipLibCheck가 그 오류를 가려 타입이 조용히 any가 된다.
 */
function addImportExtensions(dtsPath: string, content: string) {
  const srcDir = path.join(root, "src", path.relative(path.join(root, "dist"), path.dirname(dtsPath)));
  return content.replace(/((?:from|import)\s*\(?\s*)(["'])(\.[^"']*)\2/g, (match, head, quote, spec) => {
    const target = path.resolve(srcDir, spec);
    if ([".ts", ".tsx"].some((ext) => fs.existsSync(target + ext))) return `${head}${quote}${spec}.js${quote}`;
    if (fs.existsSync(path.join(target, "index.ts"))) return `${head}${quote}${spec}/index.js${quote}`;
    return match;
  });
}

function assertExternalImports(): Plugin {
  return {
    name: "dds-assert-external-imports",
    closeBundle() {
      if (fs.existsSync(path.join(root, "dist/node_modules"))) {
        throw new Error("React build bundled a declared dependency into dist/node_modules");
      }
    },
  };
}

/** Copies every src/**\/*.css verbatim to the matching dist/**\/*.css path. */
function copyComponentCss(): Plugin {
  return {
    name: "dds-copy-component-css",
    closeBundle() {
      const srcDir = path.resolve(root, "src");
      const outDir = path.resolve(root, "dist");
      for (const entry of fs.readdirSync(srcDir, { recursive: true })) {
        const relPath = entry.toString();
        if (!relPath.endsWith(".css")) continue;
        const from = path.join(srcDir, relPath);
        const to = path.join(outDir, relPath);
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(from, to);
      }
    },
  };
}

function renderBanner(fileName: string) {
  const file = path.parse(fileName);
  // barrel file re-exports only, no client-only hooks/refs to guard
  if (file.name === "index") {
    return "";
  }
  return "'use client';";
}
