import { defineConfig } from "@playwright/test";

import base from "./playwright.config";

/**
 * Safari 엔진에서 도는 동작 시험. 엔진마다 갈리기 쉬운 것(패널 배치, 포커스, 스크롤, 고정 열, 끌기)만 고른다.
 * 전부 돌리면 CI에서 7분이 넘는다. 부품을 더하면 여기에도 적되, CI의 safari job이 시각 회귀 한 조각보다 늦어지면 덜어 낸다.
 * CDP·클립보드 권한을 쓰는 시험과 고대비 흉내는 WebKit에 없어 넣지 않는다.
 *
 * 맥에서 직접 돌리면 Tab이 버튼을 건너뛰어(Safari 기본 설정) 몇 개가 떨어진다. 리눅스인 CI의 결과를 본다.
 */
const SPECS = [
  "accordion-functional",
  "app-shell",
  "calendar",
  "chat",
  "collapsible-functional",
  "command",
  "context-menu-functional",
  "data-table-columns",
  "data-table-functional",
  "data-table-list",
  "data-table-rows",
  "date-picker-functional",
  "dialog-functional",
  "dismiss-plate-functional",
  "dropdown-menu-functional",
  "gesture-dismiss",
  "hover-card-functional",
  "multi-select-functional",
  "number-field",
  "overlay-available-height",
  "overlay-boundary",
  "select-fixes",
  "select-functional",
  "sheet-functional",
  "tabs-functional",
  "tooltip-popover-functional",
];

export default defineConfig(base, {
  testMatch: SPECS.map((name) => `**/${name}.spec.ts`),
  use: { browserName: "webkit" },
});
