import { afterEach, describe, expect, it, vi } from "vitest";

import { devWarn } from "./dev-warning";

describe("devWarn", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    warn.mockClear();
  });

  it("개발 환경에서는 경고한다", () => {
    vi.stubEnv("NODE_ENV", "development");
    devWarn("알림");
    expect(warn).toHaveBeenCalledWith("알림");
  });

  it("운영 환경에서는 조용하다", () => {
    vi.stubEnv("NODE_ENV", "production");
    devWarn("알림");
    expect(warn).not.toHaveBeenCalled();
  });

  it("process가 없는 브라우저에서도 던지지 않는다", () => {
    vi.stubGlobal("process", undefined);
    expect(() => devWarn("알림")).not.toThrow();
    expect(warn).not.toHaveBeenCalled();
  });
});
