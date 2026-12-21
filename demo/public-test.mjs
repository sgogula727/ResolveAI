import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const origin = process.env.TEST_ORIGIN || "http://localhost:8792";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [1366, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } });
    page.setDefaultTimeout(5500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const check = async () => {
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      assert.equal(await page.locator("footer").count(), 0);
    };
    assert.equal((await page.goto(origin)).status(), 200);
    await check();
    await page.locator(".hero .primary").click();
    await page.waitForSelector("#chips button");
    await check();
    if (process.env.QA_SHOTS)
      await page.screenshot({ path: "/tmp/resolve-chat-" + width + ".png" });
    await page.fill("#question", "Hello");
    await page.press("#question", "Enter");
    await page.getByText(/What’s going on/).waitFor();
    await page.locator("#chips button").nth(1).click();
    await page
      .locator("#messages")
      .getByText(/Download PDF/)
      .waitFor();
    await page.getByText("I still need help", { exact: true }).click();
    await page.getByText("View in agent dashboard").click();
    await page.waitForSelector("#detail .review");
    await check();
    await page.fill(
      "#detail textarea:first-of-type",
      "What month is the payment from?",
    );
    await page.locator("#detail button.primary").click();
    await page.locator("#chatTab").click();
    await page
      .locator("#messages")
      .getByText(/What month/)
      .waitFor();
    await page.locator("#startOver").click();
    await page.locator("#chips button").last().click();
    await page
      .locator("#messages")
      .getByText(/billing queue/)
      .waitFor();
    await page.selectOption("#history", "1");
    await page
      .locator("#messages")
      .getByText(/What month/)
      .waitFor();
    await check();
    assert.deepEqual(errors, []);
    console.log(width, "signed-out demo passed");
    await page.close();
  }
} finally {
  await browser.close();
}
