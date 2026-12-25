import fs from "node:fs";
import path from "node:path";

import type { Plugin } from "vite";

/** packages/react와 packages/sheet의 lib 빌드가 함께 쓴다. `root`는 패키지 폴더다. */

/**
 * d.ts의 확장자 없는 상대 경로에 `.js`(폴더면 `/index.js`)를 붙인다.
 * nodenext·node16은 확장자 없는 경로를 풀지 못하고, skipLibCheck가 그 오류를 가려 타입이 조용히 any가 된다.
 */
export function addImportExtensions(root: string, dtsPath: string, content: string) {
  const srcDir = path.join(root, "src", path.relative(path.join(root, "dist"), path.dirname(dtsPath)));
  return content.replace(/((?:from|import)\s*\(?\s*)(["'])(\.[^"']*)\2/g, (match, head, quote, spec) => {
    const target = path.resolve(srcDir, spec);
    if ([".ts", ".tsx"].some((ext) => fs.existsSync(target + ext))) return `${head}${quote}${spec}.js${quote}`;
    if (fs.existsSync(path.join(target, "index.ts"))) return `${head}${quote}${spec}/index.js${quote}`;
    return match;
  });
}

/** Copies every src/**\/*.css verbatim to the matching dist/**\/*.css path. */
export function copyComponentCss(root: string): Plugin {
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
