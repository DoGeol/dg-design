import { defineConfig } from "vitest/config";

// 코어는 node에서 돌린다. jsdom에는 Blob.stream이 없고 new Response(blob)이 오류 없이 틀린 바이트를 준다.
export default defineConfig({
  test: {
    projects: [
      { extends: true, test: { name: "core", environment: "node", include: ["src/**/*.test.ts"] } },
      {
        extends: true,
        test: { name: "view", environment: "jsdom", include: ["src/**/*.test.tsx"], setupFiles: ["./src/view/test-setup.ts"] },
      },
    ],
  },
});
