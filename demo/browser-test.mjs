import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const origin = process.env.TEST_ORIGIN || "http://localhost:8792";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(6500);
  page.on("pageerror", (e) => console.log("browser error", e.message));
  page.on("response", async (r) => {
    if (r.status() >= 400)
      console.log(r.url(), r.status(), (await r.text()).slice(0, 200));
  });
  const click = (s) => page.locator(s).first().click();
  await page.goto(origin);
  await click(".hero .primary");
  await click("#chips button:last-child");
  await click("#agentTab");
  await page.waitForSelector("#detail .review");
  await page.fill("#detail textarea:first-of-type", "Refund under review");
  await click("#detail button.primary");
  await click("#chatTab");
  await page
    .locator("#messages")
    .getByText("Refund under review", { exact: false })
    .waitFor();
  console.log("Demo passed");
  const session = await page.context().newCDPSession(page);
  await session.send("WebAuthn.enable");
  await session.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  await page.goto(origin + "/signup");
  await page.fill("#identity", "QA " + crypto.randomUUID());
  await click("#continue");
  await page.waitForURL("**/dashboard");
  await page.waitForSelector("#share");
  const desk = async () => page.evaluate(() => api("desk"));
  const { workspace } = await desk();
  assert.equal(workspace.length, 36);
  console.log("QA workspace", workspace);
  await click("#nav button");
  await page.waitForURL(origin + "/");
  await page.goto(origin + "/login");
  await click("#continue");
  await page.waitForURL("**/dashboard");
  assert.equal((await desk()).workspace, workspace);
  console.log("Passkey signup and login passed");
  const guest = await browser.newPage();
  guest.setDefaultTimeout(6000);
  await guest.goto(origin + "/chat/" + workspace);
  await guest.waitForSelector("#chips button");
  await guest.locator("#chips button").last().click();
  await guest.waitForSelector("#messages .mine");
  await click("#refresh");
  await page.fill("#detail label textarea", "internal memo");
  await page.getByText("Save note", { exact: true }).click();
  await page.waitForResponse("**/api/desk");
  await page.fill("#detail textarea:first-of-type", "We can help");
  await click("#detail button.primary");
  await page.waitForResponse("**/api/desk");
  const data = await guest.evaluate(
    (w) => api("chat", { workspace: w }),
    workspace,
  );
  assert.equal(data.tickets[0].thread[0].message, "We can help");
  assert(!JSON.stringify(data).includes("internal memo"));
  assert.equal((await desk()).tickets[0].note, "internal memo");
  const stranger = await browser.newPage();
  await stranger.goto(origin + "/chat/" + workspace);
  assert.equal(
    (await stranger.evaluate((w) => api("chat", { workspace: w }), workspace))
      .tickets.length,
    0,
  );
  console.log("Private note, agent reply and visitor isolation passed");
} catch (e) {
  for (const ctx of browser.contexts())
    for (const p of ctx.pages())
      console.log(
        p.url(),
        await p
          .locator("#error")
          .textContent({ timeout: 300 })
          .catch(() => ""),
      );
  throw e;
} finally {
  await browser.close();
}
