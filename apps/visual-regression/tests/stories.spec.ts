import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const INDEX_JSON = path.resolve(
  HERE,
  "../../storybook/storybook-static/index.json",
);
const SNAPSHOT_DIR = path.join(HERE, "__screenshots__", process.platform);

/** 매트릭스류 스토리 판별. 없는 컴포넌트는 첫 스토리로 폴백해 커버리지를 보장한다. */
const MATRIX_STORY = /matrix|combination/i;
const THEMES = ["light", "dark"] as const;
/** 문자열 전체 또는 `id=` 뒤에 적힌 스토리 id. 클래스 이름(`.dds-x--y`)은 점으로 시작해 걸리지 않는다. */
const STORY_ID = /(?:["'`]|[?&]id=)([a-z0-9][a-z0-9-]*--[a-z0-9-]+)(?=["'`&])/g;

type Entry = { id: string; title: string; type?: string };

/**
 * 렌더된 dds 요소의 실효 색을 줄 단위 텍스트로 뽑는다.
 * 스크린샷은 작은 글자 색 변화가 diff 임계(0.5%) 아래로 조용히 통과하고 기준 갱신도 no-op이 되지만,
 * 텍스트 스냅샷은 임계가 없어 1값 차이도 잡히고 -u가 항상 갱신한다.
 * ponytail: opacity·filter로 만든 색 변화는 못 잡는다 — 현재 두 속성은 퇴장 애니메이션에만 쓰인다.
 */
function collectColors(): string {
  const PROPS = [
    "color",
    "background-color",
    "background-image",
    "border-color",
    "box-shadow",
  ];
  const collect = (scope: Element) => {
    const lines: string[] = [];
    for (const el of [scope, ...scope.querySelectorAll('[class*="dds-"]')]) {
      const cls = [...el.classList].filter((c) => c.startsWith("dds-")).join(" ");
      if (!cls) continue;
      const s = getComputedStyle(el);
      lines.push(`${cls} | ${PROPS.map((p) => s.getPropertyValue(p)).join(" | ")}`);
      for (const pseudo of ["::before", "::after"]) {
        const ps = getComputedStyle(el, pseudo);
        if (ps.content === "none" || ps.content === "") continue;
        lines.push(
          `${cls}${pseudo} | ${PROPS.map((p) => ps.getPropertyValue(p)).join(" | ")}`,
        );
      }
    }
    return lines.join("\n");
  };
  const root = document.querySelector("#storybook-root")!;
  // 오버레이는 body 직속 포털이다. 여럿이면 붙는 순서가 마운트 타이밍을 따르므로 내용으로 정렬해 고정한다.
  const portals = [...document.body.children]
    .filter((el) => el !== root)
    .map(collect)
    .filter(Boolean)
    .sort();
  return [collect(root), ...portals].join("\n") + "\n";
}

function targetStories(): Entry[] {
  if (!existsSync(INDEX_JSON)) {
    throw new Error(
      `Storybook 정적 빌드가 없다: ${INDEX_JSON}\n먼저 'pnpm --filter @dg-design/storybook run build'를 실행한다.`,
    );
  }

  const { entries } = JSON.parse(readFileSync(INDEX_JSON, "utf8")) as {
    entries: Record<string, Entry>;
  };

  const byTitle = new Map<string, Entry[]>();
  for (const entry of Object.values(entries)) {
    if (entry.type && entry.type !== "story") continue;
    // 시안 스토리(Mockups/*)는 디자인 검토용이라 시각 회귀 기준을 두지 않는다.
    if (entry.title.startsWith("Mockups/")) continue;
    const group = byTitle.get(entry.title);
    if (group) group.push(entry);
    else byTitle.set(entry.title, [entry]);
  }

  return [...byTitle.values()].flatMap((group) => {
    const matrix = group.filter((entry) => MATRIX_STORY.test(entry.id));
    return matrix.length > 0 ? matrix : group.slice(0, 1);
  });
}

/**
 * 기능 테스트의 `hasStory` 가드는 스토리 이름이 바뀌거나 지워지면 실패 대신 스킵한다.
 * 커버리지가 조용히 사라지지 않도록 스펙이 적은 스토리 id가 모두 실재하는지 여기서 한 번에 본다.
 */
test("스펙이 가리키는 스토리가 모두 있다", ({}, testInfo) => {
  test.skip(testInfo.config.updateSnapshots !== "none", "기준 갱신과 무관하다");
  const { entries } = JSON.parse(readFileSync(INDEX_JSON, "utf8")) as {
    entries: Record<string, Entry>;
  };
  const missing = readdirSync(HERE)
    .filter((file) => file.endsWith(".ts"))
    .flatMap((file) =>
      [...readFileSync(path.join(HERE, file), "utf8").matchAll(STORY_ID)]
        .map((match) => match[1]!)
        .filter((id) => !(id in entries))
        .map((id) => `${file}: ${id}`),
    );
  expect(missing).toEqual([]);
});

for (const story of targetStories()) {
  for (const theme of THEMES) {
    test(`${story.id} · ${theme}`, async ({ page }, testInfo) => {
      const snapshot = `${story.id}-${theme}.png`;

      if (testInfo.config.updateSnapshots === "none") {
        test.skip(
          !existsSync(path.join(SNAPSHOT_DIR, snapshot)),
          `기준 이미지 없음 (${process.platform}/${snapshot}) — visual-baseline 워크플로에서 생성한다`,
        );
      } else if (process.platform !== "linux") {
        throw new Error(
          "기준 이미지는 ubuntu CI에서만 생성·갱신한다. 로컬 --update-snapshots는 폰트 차이로 거짓 diff를 만든다.",
        );
      }

      await page.goto(
        `/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`,
      );

      const root = page.locator("#storybook-root");
      await expect(root.locator(":scope > *").first()).toBeVisible();

      // 테마 주입이 조용히 실패하면 다크 스크린샷이 라이트와 같아진다 — 실제 속성으로 확인한다.
      if (theme === "dark") {
        await expect(page.locator("html")).toHaveAttribute(
          "data-dds-theme",
          "dark",
        );
      }

      await page.evaluate(async () => {
        await document.fonts.ready;
        // 조작 색 전환은 reduce에서도 남는다(2026-10-31 결정 §1). 상태가 두 번째 렌더에 붙는
        // 매트릭스 셀(Field invalid·checked)은 전환 도중 색을 읽히므로 끝난 값만 기준으로 삼는다.
        // 무한 애니메이션(Spinner)은 끝나지 않아 전환만 기다린다. 취소된 전환은 reject한다.
        await Promise.all(
          document
            .getAnimations()
            .filter((animation) => animation instanceof CSSTransition)
            .map((animation) => animation.finished.catch(() => {})),
        );
      });

      // 색 텍스트 스냅샷. 기준(txt)이 아직 없으면 이 단언만 건너뛴다 — 스크린샷 검증은 계속 돈다.
      const colorSnapshot = `${story.id}-${theme}.txt`;
      if (
        testInfo.config.updateSnapshots !== "none" ||
        existsSync(path.join(SNAPSHOT_DIR, colorSnapshot))
      ) {
        const colors = await page.evaluate(collectColors);
        expect.soft(colors).toMatchSnapshot(colorSnapshot);
      }

      await expect(root).toHaveScreenshot(snapshot);
    });
  }
}
