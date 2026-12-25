import { statSync, writeFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { PLAIN_STYLES, book, worksheet } from "../../../packages/sheet/src/testing/fixtures/base";
import { zipFixture } from "../../../packages/sheet/src/testing/zip-fixture";
import { button, openDemo, rowHead } from "./spreadsheet-helpers";

// 다른 일과 함께 돌면 값이 흔들려 CI와 평소 `pnpm vr`에서는 돌지 않는다. Storybook을 빌드한 뒤 혼자 돌린다.
// SHEET_PERF=1 pnpm --filter @dg-design/visual-regression exec playwright test spreadsheet-perf
test.skip(!process.env.SHEET_PERF, "SHEET_PERF=1일 때만 잰다");
// `fullyParallel`이면 두 시험이 서로의 측정을 방해한다.
test.describe.configure({ mode: "default", timeout: 300_000 });
// 플래그가 없으면 `performance.memory`가 뭉뚱그린 값을 드문드문 준다.
test.use({ viewport: { width: 1280, height: 800 }, launchOptions: { args: ["--enable-precise-memory-info"] } });

const ROWS = 100_000;
const RUNS = 3;
const LETTERS = "ABCDEFGHIJKLMNOPQRST";
/** 일반, 날짜, 날짜와 시각, #,##0, 0.00%, #,##0.00 */
const FORMATS = [0, 14, 22, 3, 10, 4];

/** 업무 시스템이 내보낸 파일을 닮은 10만 행 × 20열. 되풀이 글자와 고유 글자, 날짜, 수식, 빈칸, 병합 5,000개가 섞였다. */
function bigFile(): Uint8Array {
  const strings = new Map<string, number>();
  const number = (value: number, style = 0) => ` s="${style}"><v>${value}</v>`;
  const text = (value: string) => {
    if (!strings.has(value)) strings.set(value, strings.size);
    return ` t="s"><v>${strings.get(value)}</v>`;
  };
  const rows: string[] = [];
  const merges: string[] = [];
  for (let r = 1; r <= ROWS; r++) {
    const price = (r * 7919) % 50_000_000;
    const cells = [
      number(r),
      text(`김민준 ${r}`),
      text(`영업 ${r % 30}팀`),
      text(["접수", "진행 중", "보류", "완료", "취소"][r % 5]!),
      number(40_000 + (r % 6000), 1),
      number(44_000 + ((r * 7919) % 86_400) / 86_400, 2),
      number(price, 3),
      number(((r * 104_729) % 10_000) / 10_000, 4),
      number(1 + (r % 99)),
      r % 10 < 7 && text(`고객 요청 ${(r * 31) % 2000}: 배송지 변경 &amp; 재확인 필요, 담당자 메모`),
      text(`ORD-2026-${r}`),
      ` t="b"><v>${r % 2}</v>`,
      number(((r * 104_729) % 1_000_000) / 100, 5),
      text(`지역 ${r % 17}`),
      text(`담당 ${r % 500}`),
      number((r % 1000) * 1.1),
      r % 10 === 0 && text(`비고 ${r % 300}`),
      text(`010-${1000 + (r % 9000)}-${1000 + ((r * 7919) % 9000)}`),
      text("가나다라마"[r % 5]!),
      ` s="3"><f>G${r}*I${r}</f><v>${price * (1 + (r % 99))}</v>`,
    ];
    rows.push(`<row r="${r}">${cells.map((cell, c) => (cell ? `<c r="${LETTERS[c]}${r}"${cell}</c>` : "")).join("")}</row>`);
    if (r % 20 === 5) merges.push(`<mergeCell ref="Q${r}:Q${r + 1}"/>`);
  }
  const xfs = FORMATS.map((id) => `<xf numFmtId="${id}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`);
  return zipFixture(
    book({
      sheets: [["주문", worksheet(`<sheetData>${rows.join("")}</sheetData><mergeCells count="${merges.length}">${merges.join("")}</mergeCells>`)]],
      styles: PLAIN_STYLES.replace("Calibri", "맑은 고딕").replace(/<cellXfs.*<\/cellXfs>/, `<cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs>`),
      strings: `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" uniqueCount="${strings.size}">${[...strings.keys()].map((value) => `<si><t>${value}</t></si>`).join("")}</sst>`,
    }),
  );
}

interface Sample {
  ms: number;
  /** 50ms 넘는 긴 일감. 시작한 때(ms)와 길이(ms). */
  long: [at: number, ms: number][];
  /** 가장 긴 프레임 간격과, 60Hz의 두 프레임을 넘긴 횟수. */
  maxFrame: number;
  slowFrames: number;
  /** 하는 동안 가장 컸던 JS 힙(MB). 아직 치우지 않은 쓰레기가 들어 있다. */
  peakHeap: number;
}

interface Probe {
  start: number;
  end: number;
  until: RegExp | null;
  sample(): Sample;
}
declare global {
  const probe: Probe;
  interface Performance {
    /** Chromium에만 있다. 읽을 때마다 새로 재므로 객체를 들고 있으면 옛 값이다. */
    memory: { usedJSHeapSize: number };
  }
}

/** 파일을 고르거나 버튼을 누른 때부터, 상태 줄이 `until`이 된 화면이 그려질 때까지를 잰다. */
const installProbe = (page: Page) =>
  page.evaluate(() => {
    const tasks: PerformanceEntry[] = [];
    new PerformanceObserver((list) => tasks.push(...list.getEntries())).observe({ entryTypes: ["longtask"] });
    let frames: [at: number, gap: number, heap: number][] = [];
    const state: Probe = {
      start: 0,
      end: 0,
      until: null,
      sample() {
        const { start, end } = state;
        const seen = frames.filter(([at, gap]) => at > start && at - gap < end);
        const gaps = seen.map(([, gap]) => gap);
        return {
          ms: Math.round(end - start),
          long: tasks
            .filter((task) => task.startTime + task.duration > start && task.startTime < end)
            .map((task) => [Math.round(task.startTime - start), Math.round(task.duration)]),
          maxFrame: Math.round(Math.max(...gaps)),
          slowFrames: gaps.filter((gap) => gap > 34).length,
          peakHeap: Math.round(Math.max(...seen.map(([, , heap]) => heap)) / 2 ** 20),
        };
      },
    };
    Object.assign(window, { probe: state });
    for (const type of ["change", "click"]) {
      document.addEventListener(type, () => Object.assign(state, { start: performance.now(), end: 0 }), true);
    }
    let previous = performance.now();
    let isDone = false;
    requestAnimationFrame(function tick(now) {
      frames.push([now, now - previous, performance.memory.usedJSHeapSize]);
      previous = now;
      // 글자가 바뀐 프레임이 그려진 뒤인 다음 프레임에서 끝낸다.
      if (isDone) state.end = performance.now();
      isDone = !state.end && !!state.until?.test(document.querySelector("[role=status]")!.textContent!);
      requestAnimationFrame(tick);
    });
  });

async function measure(page: Page, until: RegExp, act: () => Promise<unknown>): Promise<Sample> {
  await page.evaluate((until) => Object.assign(probe, { until, start: 0, end: 0 }), until);
  await act();
  await page.waitForFunction(() => probe.end > 0, null, { timeout: 120_000 });
  // 긴 일감은 끝난 뒤에 따로 알려 온다.
  await page.waitForTimeout(500);
  return page.evaluate(() => probe.sample());
}

/** 240프레임에 맨 아래까지 간다. */
async function scrollDown(page: Page): Promise<Sample> {
  await page.evaluate(async () => {
    const grid = document.querySelector(".sheet")!;
    const bottom = grid.scrollHeight - grid.clientHeight;
    const frame = () => new Promise(requestAnimationFrame);
    await frame();
    Object.assign(probe, { until: null, start: performance.now(), end: 0 });
    for (let i = 1; i <= 240; i++) {
      grid.scrollTop = (bottom * i) / 240;
      await frame();
    }
    // 마지막 스크롤을 그리는 프레임까지 넣는다.
    await frame();
    await frame();
    probe.end = performance.now();
  });
  await page.waitForTimeout(500);
  return page.evaluate(() => probe.sample());
}

let file: string;
test.beforeAll(({}, testInfo) => {
  file = testInfo.outputPath("큰 표.xlsx");
  writeFileSync(file, bigFile());
  console.log(`파일 ${(statSync(file).size / 1e6).toFixed(1)}MB`);
});

for (const { rate, open, save } of [
  { rate: 1, open: 3000, save: 5000 },
  { rate: 4, open: 10_000, save: 15_000 },
]) {
  test(`F1·F2·F3: 10만 행 × 20열을 열고, 맨 아래까지 스크롤하고, 받는다(CPU ${rate}배 느림)`, async ({ browser }) => {
    const runs: { 열기: Sample; 스크롤: Sample; 받기: Sample }[] = [];
    for (let run = 0; run < RUNS; run++) {
      const page = await browser.newPage();
      const cdp = await page.context().newCDPSession(page);
      /** 쓰레기를 치운 뒤 남는 힙(MB). */
      const keptHeap = async () => {
        await cdp.send("HeapProfiler.collectGarbage");
        return Math.round((await page.evaluate(() => performance.memory.usedJSHeapSize)) / 2 ** 20);
      };
      await openDemo(page);
      await installProbe(page);
      const heap = [await keptHeap()];
      await cdp.send("Emulation.setCPUThrottlingRate", { rate });

      const opened = await measure(page, /열었습니다/, () => page.locator('input[type="file"]').setInputFiles(file));
      heap.push(await keptHeap());

      const scrolled = await scrollDown(page);
      // 파일의 끝 아래로 빈 행이 더 있다. 행의 수에는 머리글이 하나 들어 있다.
      const lastRow = Number(await page.getByRole("grid").getAttribute("aria-rowcount")) - 1;
      expect(lastRow).toBeGreaterThanOrEqual(ROWS);
      await expect(rowHead(page, String(lastRow))).toBeInViewport();

      await button(page, "파일 받기").click();
      const downloading = page.waitForEvent("download", { timeout: 120_000 });
      const saved = await measure(page, /받았습니다/, () => button(page, "그래도 받기").click());
      expect(statSync(await (await downloading).path()).size).toBeGreaterThan(5e6);
      heap.push(await keptHeap());

      runs.push({ 열기: opened, 스크롤: scrolled, 받기: saved });
      console.log(`${rate}배 ${run + 1}번째`, JSON.stringify(runs.at(-1)), `남는 힙 ${heap.join(" → ")}MB`);
      await page.close();
    }

    const worst = (step: keyof (typeof runs)[0], key: "ms" | "maxFrame") => Math.max(...runs.map((run) => run[step][key]));
    expect.soft(worst("열기", "ms"), "첫 화면까지").toBeLessThan(open);
    expect.soft(runs.flatMap((run) => run.열기.long), "여는 동안의 긴 일감").toEqual([]);
    expect.soft(worst("열기", "maxFrame"), "여는 동안의 프레임 간격").toBeLessThanOrEqual(100);
    expect.soft(worst("스크롤", "maxFrame"), "스크롤의 프레임 간격").toBeLessThanOrEqual(100);
    expect.soft(worst("받기", "ms"), "받기").toBeLessThan(save);
  });
}
