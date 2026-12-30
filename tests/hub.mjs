import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4281 } });
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({
  viewport: { width: 375, height: 760 },
  hasTouch: true,
});
const find = (t) => p.getByText(t, { exact: true }).first();
const click = (t) => find(t).click();
const member = (i) => p.getByLabel("Test member").selectOption(String(i));
const input = (name) => p.locator("[name=" + name + "]");
p.on("pageerror", (e) => console.log(e.message));
p.setDefaultTimeout(10000);
try {
  await p.goto(server.resolvedUrls.local[0]);
  await p.locator('a[href="/rides"]').first().click();
  await click("Try with test members");
  await click("Create a group");
  await input("pickup").selectOption("Newnan");
  await input("destination").selectOption({ index: 1 });
  await input("arrive").fill("03:45");
  await input("depart").fill("12:00");
  await p.locator(".gwDays button").first().click();
  await click("Publish forming group");
  await find("Close group").waitFor();
  await member(1);
  await click("Request to join");
  await find("Withdraw request").waitFor();
  await member(0);
  await click("Approve");
  await p.getByText(/2 of 5 members/).waitFor();
  await member(1);
  await find("Leave group").waitFor();
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 375));
  await click("Carpools");
  await member(0);
  await click("Create driver invite");
  const code = await p.locator("input[readonly]").inputValue();
  await member(2);
  await p.getByText(/Verify ID to join/).waitFor();
  assert.equal(await find("Join carpool").count(), 0);
  await member(1);
  await p.getByPlaceholder("Paste trip code").fill(code);
  await click("Join carpool");
  await click("I completed this ride");
  await p.getByText(/Waiting for the other/).waitFor();
  await member(0);
  await click("I completed this ride");
  for (const n of [4, 5]) {
    await p.getByLabel(n + " stars").click();
    await click("Submit rating");
    await find("Submit rating").waitFor({ state: "hidden" });
    if (n === 4) await member(1);
  }
  await p.getByText(/Your average/).waitFor();
  console.log("Mobile group, verification and ratings passed");
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-900));
  throw e;
} finally {
  await browser.close();
  await server.close();
}
