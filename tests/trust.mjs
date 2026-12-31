import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4294 } });
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({
  viewport: { width: 375, height: 810 },
  hasTouch: true,
});
p.setDefaultTimeout(12000);
const click = (t) => p.getByText(t, { exact: true }).first().click();
const member = (i) => p.getByLabel("Test member").selectOption(String(i));
const see = (t) => p.getByText(t, { exact: false }).first().waitFor();
p.on("pageerror", (e) => console.log(e.message));
try {
  await p.goto(process.env.GATEWAY_LINK || server.resolvedUrls.local[0]);
  await click("Trust & documents");
  await click("Test scans & approvals");
  await see("Test clock");
  const file = await p.locator(".rideHub").screenshot({ type: "jpeg" });
  const scan = async () => {
    await p
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "sample.jpg",
        mimeType: "image/jpeg",
        buffer: file,
      });
    await click("Send for private review");
    await see("Awaiting review");
  };
  await scan();
  await member(0);
  await click("View scan");
  await click("Reject document");
  await see("Pending reviews (0)");
  await member(2);
  await see("Last submission rejected");
  await scan();
  await click("Submit sample Driver’s license");
  await click("Submit sample Auto insurance");
  await p.getByText("Awaiting review", { exact: true }).nth(2).waitFor();
  assert.equal(await p.getByText("View scan").count(), 0);
  await member(0);
  for (let i = 3; i > 0; i--) {
    await see("Pending reviews (" + i + ")");
    await click("View scan");
    await p.locator("article img").waitFor();
    assert(
      await p.locator("article img").evaluate((img) => img.naturalWidth > 0),
    );
    await click("Use 30 days from today");
    await click("Approve document");
  }
  await see("Pending reviews (0)");
  await member(2);
  await see("Driver · Approved");
  for (const [offset, label] of [
    [0, "expires in 30 days"],
    [23, "expires in 7 days"],
    [29, "expires in 1 day"],
    [30, "expires today"],
    [31, "expired"],
  ]) {
    await p.getByLabel("Test clock").selectOption(String(offset));
    await see("Auto insurance " + label);
    for (const k of ["Government ID", "Driver’s license"])
      await see(k + " " + label);
    console.log("PASS", label);
  }
  await see("Driver · Not approved");
  await click("Carpools");
  await see("Check driver requirements");
  assert.equal(await p.getByText("Create driver invite").count(), 0);
  console.log(
    "PASS camera file, review, resubmission, reminders and expired driver",
  );
} catch (e) {
  console.log((await p.locator("main").innerText()).slice(-800));
  throw e;
} finally {
  await b.close();
  await server.close();
}
