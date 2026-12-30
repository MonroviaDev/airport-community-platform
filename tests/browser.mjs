import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4278 } });
const url = server.resolvedUrls.local[0];
const b = await chromium.launch({ channel: "chrome", headless: true });
const page = await b.newPage();
page.setDefaultTimeout(3500);
const click = (t) => page.getByText(t, { exact: true }).first().click();
const body = () => page.locator("body").innerText();
page.on("pageerror", (e) => console.error(e.message));
try {
  const res = await fetch(url + "api/street-suggestions", {
    method: "POST",
    body: JSON.stringify({ zip: "30265", q: "main" }),
  });
  console.log("suggestions", await res.text());
  for (const width of [1366, 375]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(url);
    await page.waitForSelector(".gwHero");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    assert((await page.evaluate(() => window.scrollY)) > 0);
    await page.locator('a[href="/jobs"]').click();
    await page.waitForURL("**/jobs");
    await page.waitForSelector(".jobs-hero h1");
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    await page.goBack();
    await page.waitForSelector(".gwHero");

    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await click("Find My Ride");
    await click("Find a ride home");
    await click("Continue →");
    const q = page.getByRole("combobox");
    await q.fill("30265");
    await page.waitForSelector("[role=option]");
    await q.press("ArrowDown");
    await q.press("Enter");
    await click("Continue →");
    await click("Domestic Terminal");
    await click("Continue →");
    const times = page.locator("input[type=time]");
    await times.first().fill("22:00");
    await times.last().fill("06:00");
    await click("mon");
    await click("tue");
    await click("Continue →");
    await click("← Back");
    assert.equal(await times.first().inputValue(), "22:00");
    await click("Continue →");
    await click("See recommendations");
    await page.waitForSelector(".gwOption");
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.locator('a[href="/ride-matches"]').first().click();
    await page.waitForSelector(".v2-match");
    assert((await body()).includes("Demo"));
    console.log(width, (await body()).slice(0, 155));
    await page.goto(url + "plan-my-commute?mode=2");
    await page.route("**/api/geocode-origin", (route) =>
      route.fulfill({ status: 502, json: { error: "offline" } }),
    );
    await q.fill("123 Main St 30265");
    await page.waitForSelector("[role=option]");
    await q.press("Enter");
    await page.getByText(/verify that address/).waitFor();
    await page.route("**/api/street-suggestions", async (route) => {
      await new Promise((r) => setTimeout(r, 850));
      await route
        .fulfill({ json: { suggestions: ["Stale Road"] } })
        .catch(() => {});
    });
    await q.fill("Stale");
    await page.waitForTimeout(400);
    await q.fill("30265");
    await page.waitForTimeout(1100);
    assert(!(await body()).includes("Stale Road"));
    await q.press("Enter");
    await click("Continue \u2192");
    await click("Domestic Terminal");
    await click("Continue \u2192");
    await times.first().fill("03:45");
    await times.last().fill("12:00");
    await click("mon");
    await click("Different return schedule");
    await times.last().fill("12:30");
    await click("Continue \u2192");
    await click("See recommendations");
    await page.getByText("Your recommendations").waitFor();
    assert((await body()).includes("driver"));
    const saved = await page.evaluate(() =>
      sessionStorage.getItem("airportCommutePlan"),
    );
    assert(!saved.includes("Main St") && saved.includes("12:30"));
    await page.goto(url + "marketplace");
    await page.getByPlaceholder(/Search listings/).fill("cooler");
    assert(
      (await body()).includes("lunch cooler") &&
        !(await body()).includes("Smart TV"),
    );
    await page.goto(url + "plan-my-commute?mode=4");
    await page.locator("select").selectOption({ index: 1 });
    await page.getByRole("combobox", { name: "Location" }).fill("30265");
    await page.locator("#suggestions button").first().click();
    await click("Continue \u2192");
    await click("Domestic Terminal");
    await click("Continue \u2192");
    await times.first().fill("03:45");
    await times.last().fill("12:00");
    await click("mon");
    await click("Continue \u2192");
    await click("See recommendations");
    await page.locator('a[href="/skip-the-bus"]').click();
    await page.waitForURL("**/skip-the-bus");
    await page.locator("input[type=time]").fill("13:30");
    await click("Preview station matches");
    await page.waitForURL("**/skip-the-bus-matches");
    await page.getByText("Test data only").waitFor();
    await click("Edit station preview");
    await page.waitForSelector(".skip-bus-page");
    assert.equal(await page.locator("input[type=time]").inputValue(), "13:30");
    assert(
      await page.evaluate(
        () =>
          JSON.parse(sessionStorage.getItem("latestStationRideRequest"))
            .preview,
      ),
    );
    assert(
      JSON.parse(
        await page.evaluate(() => sessionStorage.getItem("airportCommutePlan")),
      ).criteria.transfer,
    );
    await page.goto(url + "plan-my-commute?assistant");
    const reply = page.locator("#assistant-answer");
    for (const line of [
      "I work at the airport at 3:45 AM and live near Newnan.",
      "weekdays",
      "Domestic Terminal",
      "noon",
    ]) {
      await reply.fill(line);
      await click("Continue");
      await page.locator("#assistant-question").waitFor();
    }
    const results = page.getByRole("button", {
      name: "See my results",
      exact: true,
    });
    await results.waitFor();
    assert.equal(await reply.count(), 0);
    assert(
      await results.evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <= innerHeight &&
          el.getBoundingClientRect().top >= 0,
      ),
    );
    await results.click();
    await page.getByText("Your recommendations").waitFor();
    await page.setViewportSize({ width, height: 568 });
    await page.goto(url + "plan-my-commute?assistant");
    await click("Find a ride to work");
    await page.getByPlaceholder("Newnan or 30265").fill("30265");
    await click("Continue");
    await click("mon");
    await click("wed");
    await click("fri");
    await click("Use selected days");
    await click("Domestic Terminal");
    const wheel = (name) => page.getByRole("spinbutton", { name, exact: true });
    await wheel("Hour").press("Home");
    await wheel("Hour").press("ArrowDown");
    await wheel("Hour").press("ArrowDown");
    await wheel("Minute").evaluate(
      (el) => (el.scrollTop = 45 * el.firstElementChild.offsetHeight),
    );
    await click("Use 3:45 AM");
    await wheel("Hour").press("End");
    await wheel("Minute").press("Home");
    await wheel("AM/PM").press("End");
    await click("Use 12:00 PM");
    await results.waitFor();
    const summary = await page.locator(".gwSummary").innerText();
    assert(
      summary.includes("3:45 AM") &&
        summary.includes("12:00 PM") &&
        /Mon.*Wed.*Fri/.test(summary) &&
        !summary.includes("Tue"),
    );
    await results.click();
    await page
      .locator('a[href="/commute-results"]')
      .filter({ hasText: "Vanpool" })
      .click();
    await page.getByText("Vanpool potential").waitFor();
    assert((await body()).includes("does not check active vans"));
    await page.goto(url + "plan-my-commute?assistant");
    await reply.fill(
      "I work at the airport at 3:45 AM near Newnan weekdays Domestic Terminal until noon",
    );
    await click("Continue");
    await results.waitFor();
    assert(
      await results.evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <= innerHeight &&
          el.getBoundingClientRect().top >= 0,
      ),
    );
    await page.setViewportSize({ width, height: 850 });
    for (const route of [
      "skip-the-bus",
      "marketplace",
      "messages",
      "register",
      "sample-planner",
      "transportation-interest",
    ]) {
      await page.goto(url + route);
      await page.waitForSelector("main");
      console.log(route, (await body()).slice(0, 100));
    }
  }
} catch (e) {
  console.error((await body()).slice(0, 600));
  throw e;
} finally {
  await b.close();
  await server.close();
}
