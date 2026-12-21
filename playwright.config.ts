import { defineConfig } from "@playwright/test";

if (!process.env.E2E_SITES && process.env.REDIS_URL !== "redis://127.0.0.1:26379") {
  throw new Error("Run pnpm test:e2e to start the isolated test services.");
}

const baseURL = process.env.E2E_URL || "http://127.0.0.1:3100";
if (!["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) {
  throw new Error("Run the upload tests only against an isolated local instance.");
}

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: { timeout: 15_000 },
  workers: 1,
  webServer: process.env.E2E_SITES ? undefined : [
    { command: "node e2e/provider.mjs", port: 23901 },
    {
      command: "node --import tsx src/worker/index.ts",
      wait: { stdout: /Document ingestion worker started/ },
    },
    { command: "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3100", url: baseURL + "/documents" },
  ],
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    ...(process.env.E2E_SITES ? {
      extraHTTPHeaders: {
        "oai-authenticated-user-id": "local-qa",
        "oai-authenticated-user-email": "local-qa@example.test",
      },
    } : {}),
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1366, height: 900 } } },
    { name: "mobile", use: { viewport: { width: 375, height: 800 }, isMobile: true, hasTouch: true } },
  ],
});
