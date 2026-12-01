import { expect, test } from "@playwright/test";
import { authFile, login } from "./accounts";

test.use({ storageState: authFile("manart") });

test("list filters survive leaving the page and a reload, until รีเซ็ต", async ({
  page,
}) => {
  await page.goto("/applications");
  const keyword = page.locator("#keyword");
  await keyword.fill("2569");
  await page.getByRole("button", { name: "ค้นหา", exact: true }).click();

  // away through the sidebar and back
  // รายงาน is a sub menu now: open it, then its first entry
  await page.locator("aside nav").getByRole("button", { name: "รายงาน" }).click();
  await page.locator("aside nav").getByRole("link", { name: "รายงานภาพรวม" }).click();
  await expect(page).toHaveURL(/\/reports/);
  await page.locator("aside nav").getByRole("link", { name: /คำขอทั้งหมด/ }).click();
  await expect(keyword).toHaveValue("2569");

  await page.reload();
  await expect(keyword).toHaveValue("2569");

  // รีเซ็ต forgets them too
  await page.getByRole("button", { name: "รีเซ็ต", exact: true }).click();
  await expect(keyword).toHaveValue("");
  await page.reload();
  await expect(keyword).toHaveValue("");
});

test("วันที่เริ่ม and วันที่สิ้นสุด are two pickers that bound each other", async ({
  page,
}) => {
  await page.goto("/applications");
  const day = (n: string) =>
    page.getByRole("dialog").getByRole("button", { name: n, exact: true })
      .filter({ hasNot: page.locator(".text-slate-300") })
      .last();

  await page.getByLabel("วันที่เริ่ม", { exact: true }).click();
  await day("10").click();
  await expect(page.getByLabel("วันที่เริ่ม", { exact: true })).toContainText(/^10\//);

  // the end can't come before the start
  await page.getByLabel("วันที่สิ้นสุด", { exact: true }).click();
  await expect(day("9")).toBeDisabled();
  await day("20").click();
  await expect(page.getByLabel("วันที่สิ้นสุด", { exact: true })).toContainText(/^20\//);

  // … nor the start after the end
  await page.getByLabel("วันที่เริ่ม", { exact: true }).click();
  await expect(day("21")).toBeDisabled();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "ล้างวันที่สิ้นสุด" }).click();
  await expect(page.getByLabel("วันที่สิ้นสุด", { exact: true })).toContainText("เลือกวันที่สิ้นสุด");
  await page.getByRole("button", { name: "รีเซ็ต", exact: true }).click();
});

test("saved filters are dropped once they expire", async ({ page }) => {
  await page.goto("/applications");
  await page.evaluate(() =>
    localStorage.setItem(
      "search-persist:application-list-filters-all",
      JSON.stringify({ values: { keyword: "old" }, expiresAt: Date.now() - 1 }),
    ),
  );
  await page.reload();
  await expect(page.locator("#keyword")).toHaveValue("");
});

test("a remembered page past the end falls back to the last page", async ({
  page,
}) => {
  await page.goto("/applications");
  // อนุมัติ has 6 requests — one page of 10
  await page.evaluate(() =>
    localStorage.setItem(
      "search-persist:application-list-filters-all",
      JSON.stringify({
        values: { status: "APPROVED", page: 2, limit: 10 },
        expiresAt: Date.now() + 60_000,
      }),
    ),
  );
  await page.reload();
  await expect(page.locator("tbody tr")).toHaveCount(6);
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("search-persist:application-list-filters-all")!).values,
    ),
  ).toMatchObject({ status: "APPROVED", page: 1 });
});

test("logging out forgets the saved filters", async ({ page }) => {
  await page.goto("/applications");
  await page.locator("#keyword").fill("2569");
  await page.getByRole("button", { name: "ค้นหา", exact: true }).click();

  await page.locator("aside").getByRole("button", { name: /ออกจากระบบ/ }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith("search-persist:")),
    ),
  ).toEqual([]);

  // the next person to sign in starts from a clean list
  await login(page, "manart");
  await expect(page).toHaveURL(/\/applications/);
  await expect(page.locator("#keyword")).toHaveValue("");
});
