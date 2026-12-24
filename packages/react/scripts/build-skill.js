#!/usr/bin/env node
// skill-src/**/*.tsx(맨 앞 JSDoc = 설명, 나머지 = 예제 코드)와 토큰 소스에서 skill/dg-design/references/**/*.md를 만들고
// SKILL.md의 컴포넌트·가이드 목록을 갱신한다. `--check`면 쓰지 않고 다르면 실패한다(CI용).
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// dist/tokens.css가 아니라 소스를 읽는다 — generate를 돌리지 않은 폴더의 옛 dist로 표를 만들지 않는다.
import { tokensCss } from "../../tokens/src/color-core.ts";
import { palette } from "../../tokens/src/tokens.ts";
import { usage } from "../../tokens/src/usage.ts";

const root = join(fileURLToPath(import.meta.url), "../..");
const skillDir = join(root, "skill/dg-design");
const refDir = join(skillDir, "references");
const check = process.argv.includes("--check");

const outputs = new Map();

/** `skill-src/<dir>*.tsx`를 references/<dir>*.md로 만들고 표에 쓸 이름·제목·한 줄을 돌려준다. */
function buildReferences(dir) {
  return readdirSync(join(root, "skill-src", dir))
    .filter((file) => file.endsWith(".tsx"))
    .sort()
    .map((file) => {
      const source = `skill-src/${dir}${file}`;
      const name = basename(file, ".tsx");
      const text = readFileSync(join(root, source), "utf8");
      const match = text.match(/^\/\*\*([\s\S]*?)\*\/\s*/);
      if (!match) throw new Error(`${source}: 맨 앞 JSDoc이 없다`);
      const doc = match[1]
        .split("\n")
        .map((line) => line.replace(/^\s*\* ?/, ""))
        .join("\n")
        .trim();
      const title = doc.match(/^@title (.+)$/m)?.[1];
      const summary = doc.match(/^@summary (.+)$/m)?.[1];
      if (!title || !summary) throw new Error(`${source}: @title·@summary가 필요하다`);
      const body = doc.replace(/^@(title|summary) .+\n?/gm, "").trim();
      const code = text.slice(match[0].length).trim();
      outputs.set(
        join(refDir, `${dir}${name}.md`),
        `<!-- 생성 파일 — packages/react/${source}에서 만든다. 직접 고치지 않는다. -->\n\n# ${title}\n\n${summary}\n\n${body}\n\n## 예제\n\n\`\`\`tsx\n${code}\n\`\`\`\n`,
      );
      return { name, title, summary };
    });
}

/** 공개 토큰 이름표. 쓰임이 없는 토큰이나 토큰이 없는 쓰임이 있으면 실패한다. */
function tokenTable() {
  const css = tokensCss(palette);
  const block = (selector) => {
    const from = css.indexOf(`\n${selector} {`);
    return [...css.slice(from, css.indexOf("\n}", from)).matchAll(/--dds-([\w-]+): (.+);/g)].map((m) => [m[1], m[2]]);
  };
  const mobile = new Map(block('[data-dds-density="mobile"]'));
  const left = new Map(block(":root").filter(([name]) => !name.startsWith("color-palette-")));
  const take = (name) => {
    const value = left.get(name);
    left.delete(name);
    return mobile.has(name) ? `${value} (${mobile.get(name)})` : value;
  };

  const sections = Object.entries(usage).map(([heading, entries]) => {
    const rows = Object.entries(entries).map(([key, use]) => {
      const prefix = key.endsWith("*") ? key.slice(0, -1) : null;
      const names = prefix
        ? [...left.keys()].filter((name) => name.startsWith(prefix))
        : [key, `${key}-hover`, `${key}-pressed`].filter((name) => left.has(name));
      if (names.length === 0) throw new Error(`tokens/src/usage.ts: --dds-${key} 토큰이 없다`);
      // `radius-r*`는 `--dds-radius-*`로 쓰고 값 앞에 `r1`까지 적는다.
      const group = key.slice(0, key.lastIndexOf("-") + 1);
      const label = prefix ? [`--dds-${group}*`] : [`--dds-${key}`, ...names.slice(1).map((name) => name.slice(key.length))];
      const values = names.map((name) => (prefix ? `${name.slice(group.length)} ${take(name)}` : take(name)));
      return `| ${label.map((text) => `\`${text}\``).join(" ")} | ${use} | ${values.join(prefix ? ", " : " · ")} |`;
    });
    return `## ${heading}\n\n| 이름 | 어디에 쓰나 | 기본값(모바일 값) |\n| --- | --- | --- |\n${rows.join("\n")}\n`;
  });
  if (left.size > 0) throw new Error(`tokens/src/usage.ts에 쓰임을 적는다: ${[...left.keys()].join(", ")}`);
  return sections.join("\n");
}

const components = buildReferences("");
const guides = buildReferences("guides/");
outputs.set(
  join(refDir, "tokens.md"),
  `<!-- 생성 파일 — packages/tokens/src의 tokens.ts와 usage.ts에서 만든다. 직접 고치지 않는다. -->

# 토큰 이름표

CSS에서 쓸 수 있는 토큰의 전부다. 맞는 역할 토큰을 먼저 쓰고, 없으면 \`*\`가 붙은 스케일에서 고른다.

- 괄호 안은 \`data-dds-density="mobile"\`일 때의 값이다. 괄호가 없으면 같다.
- 색은 라이트 값이고 다크에서는 저절로 바뀐다. \`createTheme\`을 쓰는 앱은 브랜드 색이 다르다.
- \`-hover\`·\`-pressed\`는 앞 이름의 끝에 붙인다(\`--dds-color-bg-brand-solid-hover\`). \`*\`에는 값 앞의 글자를 넣는다(\`--dds-dimension-x4\`).

${tokenTable()}`,
);

const skillPath = join(skillDir, "SKILL.md");
let skill = readFileSync(skillPath, "utf8");
const fillTable = (name, head, rows) => {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const table = [start, head, head.replace(/[^|]+/g, " --- "), ...rows, end].join("\n");
  skill = skill.replace(new RegExp(`${start}[\\s\\S]*?${end}`), () => table);
};
fillTable(
  "guides",
  "| 할 일 | 한 줄 |",
  guides.map(({ name, title, summary }) => `| [${title}](references/guides/${name}.md) | ${summary} |`),
);
fillTable(
  "components",
  "| 컴포넌트 | import | 한 줄 |",
  components.map(({ name, title, summary }) => `| [${title}](references/${name}.md) | \`@dg-design/react/${name}\` | ${summary} |`),
);
outputs.set(skillPath, skill);

const stale = existsSync(refDir)
  ? readdirSync(refDir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .filter((path) => !outputs.has(path))
  : [];
const changed = [...outputs].filter(([path, content]) => !existsSync(path) || readFileSync(path, "utf8") !== content);
const count = `컴포넌트 ${components.length}개·가이드 ${guides.length}개·토큰 이름표`;

if (check) {
  if (changed.length || stale.length) {
    console.error("skill 참조 파일이 원본과 다르다. `pnpm --filter @dg-design/react run build:skill`을 돌려 커밋한다:");
    for (const [path] of changed) console.error(`  변경 ${path}`);
    for (const path of stale) console.error(`  남은 ${path}`);
    process.exit(1);
  }
  console.log(`skill 참조 최신(${count})`);
} else {
  for (const [path, content] of changed) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  for (const path of stale) rmSync(path);
  console.log(`skill 참조 생성(${count}, ${changed.length}개 변경, ${stale.length}개 삭제)`);
}
