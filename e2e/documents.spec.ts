import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

if (!process.env.E2E_SITES) {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill(process.env.APP_USERNAME!);
    await page.getByLabel("Password", { exact: true }).fill(process.env.APP_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/documents$/);
  });

  test("signing out returns to login and closes the library", async ({ page }) => {
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect((await page.request.get("/api/documents")).status()).toBe(401);
    await page.goto("/ask");
    await expect(page).toHaveURL(/\/login$/);
    await checkWidth(page);
    const password = page.getByLabel("Password", { exact: true });
    await expect(password).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(password).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(password).toHaveAttribute("type", "password");
  });
}

async function checkWidth(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test("empty library prevents ungrounded requests", async ({ page }) => {
  await page.route("**/api/documents", route => route.fulfill({ json: { data: [] } }));
  await page.goto("/");
  await expect(page.getByText("No documents yet")).toBeVisible();
  await page.getByRole("link", { name: "Ask" }).click();
  await page.getByLabel("Question", { exact: true }).fill("What is the policy?");
  await expect(page.getByText(/Upload a document in Documents/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Ask RetrievalOps" })).toBeDisabled();
});

test("recovers from a document list failure", async ({ page }) => {
  await page.route("**/api/documents", route => route.fulfill({ status: 503, json: { error: "Offline" } }), { times: 1 });
  await page.goto("/documents");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Offline");
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

test("upload, index, select a document, ask and follow the citation", async ({ page }, info) => {
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Documents", exact: true })).toBeVisible();
  const file = page.locator('input[type="file"]');
  const submit = page.getByRole("button", { name: "Upload document" });
  await expect(submit).toBeDisabled();
  await file.setInputFiles({ name: "empty.txt", mimeType: "text/plain", buffer: Buffer.alloc(0) });
  await submit.click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(/empty/i);

  const name = "orion-" + info.project.name + "-" + Date.now() + "-retention-policy.md";
  await file.setInputFiles({ name, mimeType: "text/markdown", buffer: Buffer.from("# Orion\nOrion retains logs for 47 days.") });
  await checkWidth(page);
  await submit.click();
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row).toContainText("Indexed");
  await checkWidth(page);
  await page.reload();
  await expect(row).toBeVisible();
  await page.getByRole("link", { name: "Ask" }).click();
  const scope = page.getByLabel("Search scope");
  await scope.selectOption({ label: name });
  const question = page.getByLabel("Question", { exact: true });
  await question.fill("How long does Orion retain logs?");
  await page.getByRole("button", { name: "Ask RetrievalOps" }).click();
  await expect(page.locator(".answer-copy")).toContainText("47 days");
  await page.getByRole("link", { name: "View source 1", exact: true }).click();
  await expect(page).toHaveURL(/#source-1$/);
  await expect(page.locator("#source-1")).toContainText(name);
  await expect(page.locator("#source-1")).toContainText("47 days");
  await checkWidth(page);
  await scope.selectOption("");
  await expect(page.locator(".answer-copy")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("indexes a PDF with extractable text", async ({ page }) => {
  await page.goto("/documents");
  const name = "atlas-platform-engineering-operations-handbook.pdf";
  const indexed = page.getByRole("row").filter({ hasText: name }).filter({ hasText: "Indexed" });
  await expect(page.getByText("Loading documents…")).toHaveCount(0);
  const count = await indexed.count();
  await page.locator('input[type="file"]').setInputFiles("evaluation/fixtures/" + name);
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(indexed).toHaveCount(count + 1, { timeout: 25_000 });
});

test("plain text is indexed and scoped search excludes other documents", async ({ page }) => {
  const request = page.request;
  const name = "guide-" + Date.now() + ".txt";
  const created = await request.post("/api/documents/upload", {
    multipart: { file: { name, mimeType: "text/plain", buffer: Buffer.from("The Orion policy covers 47 days of logs.") } },
  });
  expect(created.status()).toBe(201);
  const { data: { id } } = await created.json();
  await expect.poll(async () => {
    const response = await request.get("/api/documents/" + id);
    return (await response.json()).data.status;
  }).toBe("INDEXED");
  const matches = await request.post("/api/retrieval/search", { data: { query: "Orion", documentId: id } });
  expect((await matches.json()).data).toEqual([expect.objectContaining({ documentId: id, content: expect.stringContaining("47 days") })]);
  const invalid = await request.post("/api/answers", { data: { query: "   " } });
  expect(invalid.status()).toBe(400);

  if (!process.env.E2E_SITES) {
    await page.goto("/documents");
    const filePath = join(process.env.LOCAL_STORAGE_ROOT!, (await (await request.get("/api/documents/" + id)).json()).data.storageKey);
    expect(existsSync(filePath)).toBe(true);
    const logout = await page.getByRole("button", { name: "Sign out" }).boundingBox();
    expect(page.viewportSize()!.width - logout!.x - logout!.width).toBeLessThan(45);
    const row = page.getByRole("row").filter({ hasText: name });
    const remove = row.getByRole("button", { name: "Delete " + name });
    const dialog = page.getByRole("dialog");
    await remove.click();
    await expect(dialog).toContainText(name);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(row).toBeVisible();
    await remove.click();
    await dialog.getByRole("button", { name: "Delete document" }).click();
    await expect(dialog).not.toBeVisible();
    await expect(row).toHaveCount(0);
    expect(existsSync(filePath)).toBe(false);
    expect((await request.get("/api/documents/" + id)).status()).toBe(404);
    const after = await request.post("/api/retrieval/search", { data: { query: "Orion", documentId: id } });
    expect((await after.json()).data).toEqual([]);
    await checkWidth(page);
  }
});

if (process.env.E2E_SITES) {
  test("private library rejects anonymous requests and isolates owners", async ({ request, playwright, baseURL }) => {
    const anonymous = await playwright.request.newContext({ baseURL, extraHTTPHeaders: {} });
    const other = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { "oai-authenticated-user-id": "different-user", "oai-authenticated-user-email": "other@example.test" },
    });
    try {
      expect((await anonymous.get("/api/documents")).status()).toBe(401);
      const { data } = await (await request.get("/api/documents")).json();
      expect(data.length).toBeGreaterThan(0);
      expect((await other.get("/api/documents/" + data[0].id)).status()).toBe(404);
      const search = await other.post("/api/answers", { data: { query: "Orion", documentId: data[0].id } });
      expect((await search.json()).data.sources).toEqual([]);
    } finally {
      await other.dispose();
      await anonymous.dispose();
    }
  });
}

if (!process.env.E2E_SITES) {
  test("failed uploads explain the embedding error after reload", async ({ page }) => {
    test.skip(process.env.E2E_LOCAL_E5 === "1", "Requires the simulated embedding provider.");
    const name = "failed-" + Date.now() + ".txt";
    const response = await page.request.post("/api/documents/upload", {
      multipart: { file: { name, mimeType: "text/plain", buffer: Buffer.from("simulate-missing-embedding-model") } },
    });
    expect(response.status()).toBe(201);
    await page.goto("/documents");
    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row).toContainText("OpenRouter embeddings failed (HTTP 404)");
    await page.reload();
    await expect(row).toContainText("EMBEDDING_MODEL");
    await checkWidth(page);
  });
}
