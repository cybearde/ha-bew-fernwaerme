// Fixed dates and invented, deterministic readings. No server, keys or HA state needed.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ timezoneId: "Europe/Berlin", deviceScaleFactor: 2 });
    page.setDefaultTimeout(4500);
    await page.route("**/*", route => route.abort());
    page.on("pageerror", error => { throw error; });
    await page.clock.setFixedTime(new Date("2026-03-19T17:30:00Z"));
    await page.setContent(`<html lang="de"><style>
      body {margin:0;font:14px Arial,sans-serif;background:#101b28;color:white;
        --card-background-color:#1b2c3e;--primary-text-color:#f5f8ff;--secondary-text-color:#bacadc;
        --divider-color:#526175}
      fernwaerme-card {display:block;padding:12px}
      fernwaerme-card-editor {display:block;padding:16px}
    </style><fernwaerme-card></fernwaerme-card></html>`);
    await page.addScriptTag({path:"custom_components/bew_fernwaerme/fernwaerme-card.js"});
    await page.evaluate(() => {
      const card = document.querySelector("fernwaerme-card");
      const meters = ["water", "heating"].map((role, i) => {
        const days = {};
        for (let n = 0; n < 30; n++) {
          const key = new Date(Date.UTC(2026, 2, 19 - n)).toISOString().slice(0, 10);
          days[key] = i ? [18, 24, 15, 33, 25, 16, 29][n % 7] : [6, 4, 8, 6, 7, 5, 6][n % 7];
        }
        return { role, name: "Demo " + i, timestamp: Date.now() / 1000, days };
      });
      const entity = "sensor.demo_heat";
      const hass = { language:"de", states:{ [entity]:{attributes:{ meters, interval_minutes:15 }, state:"24"} } };
      const config = {entity, grid_options:{ columns:12 }};
      card.setConfig(config);
      card.hass = hass;
      const editor = card.constructor.getConfigElement();
      editor.setConfig(config);
      editor.hass = hass;
      editor.addEventListener("config-changed", e => {
        if (e.detail.config.grid_options.columns !== 12) throw Error("Layout changed");
        card.setConfig(e.detail.config);
        editor.setConfig(e.detail.config);
      });
      document.body.append(editor);
    });
    const card = page.locator("fernwaerme-card");
    await card.evaluate(el => {
      const style = document.createElement("style");
      style.textContent = "ha-card{background:var(--card-background-color);border-radius:16px}";
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(style.textContent);
      el.shadowRoot.adoptedStyleSheets = [sheet];
    });
    const field = name => page.locator("[name=" + name + "]");
    const mode = field("cost_mode");
    const amount = async () => (await card.locator(".cost").innerText()).replace(/\s/g,"");
    const shot = async name => {
      if (!process.env.SCREENSHOTS) return;
      await page.mouse.move(0, 0);
      await card.screenshot({path:"docs/screenshots/" + name + ".png"});
    };
    assert.equal(await mode.inputValue(), "off");
    assert.equal(await card.locator(".cost").count(), 0);
    for (const width of [244, 330, 414]) {
      await page.setViewportSize({width,height:900});
      for (const view of ["wochenblick","tagesring","schmalband"]) {
        await field("view").selectOption(view);
        assert.equal(await card.locator("strong").innerText(),"24");
        assert.ok(await card.evaluate(el => el.scrollWidth <= el.clientWidth));
        if (width === 414) await shot(view);
        if (view !== "wochenblick") await card.locator("#toggle").click();
        await card.locator("#r30").click();
        assert.equal(await card.locator(".day").count(),30);
        await card.locator("#d28").click();
        assert.equal(await card.locator("strong").innerText(),"28");
        await card.locator("#r7").click();
        if (view !== "wochenblick") await card.locator("#toggle").click();
      }
    }
    await field("view").selectOption("wochenblick");
    await mode.selectOption("consumption");
    assert.equal(await amount(),"Tarif2026fehlt");
    await page.locator("summary").click();
    await field("profile").selectOption("pb629_no_ep");
    assert.equal(await amount(),"2,37€");
    await field("profile").selectOption("pb629");
    assert.equal(await amount(),"2,66€");
    await mode.selectOption("total");
    assert.equal(await field("flow").inputValue(),"");
    assert.equal(await amount(),"Tarif2026fehlt");
    await field("flow").fill("64");
    await field("flow").press("Tab");
    assert.equal(await amount(),"3,52€");
    for (const view of ["wochenblick","tagesring","schmalband"]) {
      await field("view").selectOption(view);
      await card.locator("#cost").click();
      assert.equal(await card.locator(".costs .row").count(),4);
      if (view === "wochenblick") await shot("costs");
      if (view !== "wochenblick") await card.locator("#toggle").click();
      await card.locator("#d5").click();
      assert.equal(await amount(),"3,93€");
    }
    await field("year").selectOption("2027");
    assert.equal(await field("profile").isDisabled(),true);
    assert.equal(await field("heating").inputValue(),"");
    await field("view").selectOption("wochenblick");
    await card.evaluate(el => {el.hass={...el._hass, language:"en"};});
    assert.equal(await card.locator("#title").innerText(),"District heat");
    await card.locator("#cost").click();
    assert.match(await card.locator(".costs").innerText(),/Standing charge/);
    await mode.selectOption("off");
    assert.equal(await card.locator(".cost").count(),0);
    const cases = await page.evaluate(() => {
      const p = {heating:0,water:0,factor:0,emissions:0,vat:0,base_rate:366,flow:1};
      const day = {key:"2028-02-29",total:0,parts:[0]};
      const cost = role => dayCost(day,[{role}],{2028:p},"total",false);
      return [cost("heating").total, cost("unknown").error,
        dayCost({...day,total:null},[],{},"total",false).error, costMode({show_costs:true})];
    });
    assert.deepEqual(cases,[1,"Assign meters","–","consumption"]);
    console.log("Card, tariff editor, localization and date checks passed");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
