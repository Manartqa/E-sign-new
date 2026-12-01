import { expect, test, type Page } from "@playwright/test";
import { authFile, PENDING } from "./accounts";

/** the mock agent's situation — see readMockAgentScenario; unset = the real agent */
const playAgent = (page: Page, scenario: string) =>
  page.evaluate((value) => localStorage.setItem("mock-signing-agent", value), scenario);

test.describe("final signer (sombat) signs with the USB token", () => {
  test.use({ storageState: authFile("sombat") });

  test("a wrong PIN is refused, the right one signs", async ({ page }) => {
    await page.goto("/applications");
    await playAgent(page, "ready");
    await page.goto(`/applications/${PENDING.sombat.id}`);
    await page
      .getByRole("button", { name: "อนุมัติและลงนาม", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/ผู้ลงนามลำดับสุดท้าย/)).toBeVisible();
    await expect(dialog.getByText("SafeNet eToken 5110")).toBeVisible();

    const pin = dialog.getByLabel("รหัส PIN ของ USB Token");
    const sign = dialog.getByRole("button", { name: "ลงนามด้วย USB Token" });

    await pin.fill("000000");
    await sign.click();
    await expect(dialog.getByText("รหัส PIN ไม่ถูกต้อง")).toBeVisible();

    await pin.fill("123456"); // MOCK_TOKEN_PIN
    await sign.click();
    await expect(page.getByText(/^ลงนามสำเร็จ/)).toBeVisible();
    await expect(page).toHaveURL(/\/applications$/);
  });
});

test.describe("final signer (sombat) without a usable signing agent", () => {
  test.use({ storageState: authFile("sombat") });

  const openSignDialog = async (page: Page) => {
    await page.goto(`/applications/${PENDING.sombat.id}`);
    await page
      .getByRole("button", { name: "อนุมัติและลงนาม", exact: true })
      .click();
    return page.getByRole("dialog");
  };

  test("installs the agent the first time, then carries on by itself", async ({
    page,
  }) => {
    await page.goto("/applications");
    await playAgent(page, "missing");
    const dialog = await openSignDialog(page);

    await expect(dialog.getByText("ติดตั้งโปรแกรมลงนาม")).toBeVisible();
    await expect(
      dialog.getByRole("link", { name: "ดาวน์โหลดตัวติดตั้ง" }),
    ).toHaveAttribute("href", /esign-agent-setup\.exe$/);
    await expect(dialog.getByLabel("รหัส PIN ของ USB Token")).toHaveCount(0);

    // the installer ran — no button press, the dialog finds it on its own
    await playAgent(page, "ready");
    await expect(dialog.getByText("SafeNet eToken 5110")).toBeVisible();
    await expect(dialog.getByLabel("รหัส PIN ของ USB Token")).toBeVisible();
  });

  test("an installed agent that isn't running is opened, not downloaded again", async ({
    page,
  }) => {
    await page.goto("/applications");
    await playAgent(page, "notRunning");
    const dialog = await openSignDialog(page);

    await expect(dialog.getByText("โปรแกรมลงนามยังไม่ได้เปิด")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "เปิดโปรแกรมลงนาม" })).toBeVisible();
    await expect(dialog.getByRole("link", { name: /ดาวน์โหลด/ })).toHaveCount(0);

    await playAgent(page, "ready");
    await expect(dialog.getByLabel("รหัส PIN ของ USB Token")).toBeVisible();
  });

  test("someone else's token is refused before the PIN", async ({ page }) => {
    await page.goto("/applications");
    await playAgent(page, "wrongOwner");
    const dialog = await openSignDialog(page);
    await expect(dialog.getByText(/ไม่ตรงกับบัญชีที่เข้าสู่ระบบ/)).toBeVisible();
    await expect(dialog.getByLabel("รหัส PIN ของ USB Token")).toHaveCount(0);
    await expect(
      dialog.getByRole("button", { name: "ลงนามด้วย USB Token" }),
    ).toBeDisabled();
  });

  test("an old agent is asked to update", async ({ page }) => {
    await page.goto("/applications");
    await playAgent(page, "outdated");
    const dialog = await openSignDialog(page);
    await expect(dialog.getByText("ต้องอัปเดตโปรแกรมลงนาม")).toBeVisible();
    await expect(dialog.getByText(/เวอร์ชันบนเครื่องนี้คือ 0\.9\.0/)).toBeVisible();
  });

  test("a missing SafeNet driver is named", async ({ page }) => {
    await page.goto("/applications");
    await playAgent(page, "noDriver");
    const dialog = await openSignDialog(page);
    await expect(dialog.getByText("ไม่พบไดรเวอร์ SafeNet")).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "ลงนามด้วย USB Token" }),
    ).toBeDisabled();
  });
});

test.describe("final signer (sombat) signs with the server certificate", () => {
  test.use({ storageState: authFile("sombat") });

  // both mock officers use the token; see readMockSigningMethod
  const useCertificateFile = async (page: Page) => {
    await page.goto("/applications");
    await page.evaluate(() =>
      localStorage.setItem("mock-signing-method", "CERTIFICATE_FILE"),
    );
  };

  const openSignDialog = async (page: Page) => {
    await page.goto(`/applications/${PENDING.sombat.id}`);
    await page
      .getByRole("button", { name: "อนุมัติและลงนาม", exact: true })
      .click();
    return page.getByRole("dialog");
  };

  test("confirming signs with the stored certificate, no token", async ({ page }) => {
    await useCertificateFile(page);
    const dialog = await openSignDialog(page);

    await expect(
      dialog.getByText(/ระบบจะลงนามด้วยใบรับรองอิเล็กทรอนิกส์ที่ลงทะเบียนไว้ \(mock-officer\.p12\)/),
    ).toBeVisible();
    await expect(dialog.getByLabel("รหัส PIN ของ USB Token")).toHaveCount(0);
    await expect(dialog.getByText("SafeNet eToken 5110")).toHaveCount(0);

    await dialog.getByRole("button", { name: "ยืนยันการลงนาม" }).click();
    await expect(page.getByText(/^ลงนามสำเร็จ/)).toBeVisible();
    await expect(page).toHaveURL(/\/applications$/);
  });

  test("the server's refusal is shown as it is", async ({ page }) => {
    await useCertificateFile(page);
    await page.evaluate(
      (id) =>
        localStorage.setItem(
          "mock-failing-requests",
          JSON.stringify({ [id]: "PIN หรือไฟล์ใบรับรองไม่ถูกต้อง" }),
        ),
      PENDING.sombat.id,
    );
    const dialog = await openSignDialog(page);

    await dialog.getByRole("button", { name: "ยืนยันการลงนาม" }).click();
    await expect(page.getByText("PIN หรือไฟล์ใบรับรองไม่ถูกต้อง")).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/applications/${PENDING.sombat.id}$`));
  });
});

test.describe("mid-chain signer (manart) signs with a button", () => {
  test.use({ storageState: authFile("manart") });

  test("confirming signs without a token", async ({ page }) => {
    await page.goto(`/applications/${PENDING.manart.id}`);
    await page
      .getByRole("button", { name: "อนุมัติและลงนาม", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("รหัส PIN ของ USB Token")).toHaveCount(0);
    await dialog.getByRole("button", { name: "ยืนยันการลงนาม" }).click();
    await expect(page.getByText(/^ลงนามสำเร็จ/)).toBeVisible();
    await expect(page).toHaveURL(/\/applications$/);
  });
});
