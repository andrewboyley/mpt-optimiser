import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { assertAAA } from "./contrast.mjs";
import { addInCard, card, openFees, startRename } from "./fixtures/cards.mjs";
import { historyMeta } from "./fixtures/history-meta.mjs";
import { syntheticSessionDates } from "./fixtures/synthetic-session-dates.mjs";

// Wallet account cards: holdings added inside a card, a currency mismatch offering a USD wallet, two
// wallets in one currency with separate trade groups, both migrations, 320px fit and no external
// requests. Needs the Vite server.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});

// Hand-written provider answers: the currency each symbol reports.
const currencies = {
  AAPL: "USD",
  MSFT: "USD",
  "NPN.JO": "ZAR",
  "STX40.JO": "ZAR",
  "SBK.JO": "ZAR",
};

async function openApp(width, { seed } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const history = [];
  const external = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) {
      external.push(url.href);
      return route.abort();
    }
    if (url.pathname === "/api/fx") {
      const base = url.searchParams.get("base");
      const quote = url.searchParams.get("quote");
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          ...historyMeta(`${base}${quote}`, { currency: quote }),
          observations: syntheticSessionDates.map((date, i) => ({
            date,
            close: 18 + (i % 5) / 10,
          })),
        }),
      });
    }
    if (url.pathname !== "/api/history") return route.continue();
    const symbol = url.searchParams.get("symbol");
    history.push(symbol);
    if (!currencies[symbol]) return route.fulfill({ status: 404, body: "{}" });
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        ...historyMeta(symbol, { currency: currencies[symbol] }),
        observations: syntheticSessionDates.map((date, i) => ({
          date,
          close: 100 + i / 10 + 5 * Math.sin(i / 7 + symbol.charCodeAt(1)),
        })),
      }),
    });
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
  if (seed)
    await page.addInitScript(
      (record) => localStorage.getItem("portfolio") || localStorage.setItem("portfolio", record),
      JSON.stringify(seed),
    );
  await page.goto(baseURL);
  return { context, page, history, external };
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("portfolio")));
const noOverflow = (page, label) =>
  page
    .evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    .then((fits) => assert.ok(fits, `no horizontal overflow: ${label}`));
const zeroFees = { buyFee: 0, buyMinimum: 0, sellFee: 0, sellMinimum: 0 };

try {
  for (const width of [320, 390, 1440]) {
    // A new portfolio is one empty card; it fits, passes contrast and cannot be removed.
    {
      const { context, page, external } = await openApp(width);
      const zar = card(page);
      await zar.waitFor();
      assert.equal(await zar.getByLabel("Cash to invest (ZAR)").inputValue(), "0");
      assert.equal(await zar.getByLabel("Wallet name").count(), 0, "the heading shows the name");
      assert.equal(await zar.getByLabel("Buy fee (%)").count(), 0, "fees start collapsed");
      await zar.getByRole("button", { name: "Fees: none" }).waitFor();
      await openFees(page);
      assert.equal(await zar.getByLabel("Buy fee (%)").inputValue(), "0");
      assert.equal(
        await zar.getByRole("button", { name: /^ZAR wallet stays/ }).isDisabled(),
        true,
        "the last wallet cannot be removed",
      );
      // One heading per card, in order: page h1, section h2, card h3, its parts h4.
      assert.deepEqual(
        await page.evaluate(() =>
          [...document.querySelectorAll("main h1, main h2, main h3, main h4")].map(
            (h) => h.tagName,
          ),
        ),
        ["H1", "H2", "H3", "H4", "H2"],
      );
      // 44px targets inside the card, and no sideways scroll.
      for (const control of await zar.locator("input, button").all()) {
        if (!(await control.isVisible())) continue;
        const box = await control.boundingBox();
        assert.ok(box.height >= 44 - 0.5, `44px target: ${box.height}`);
      }
      await noOverflow(page, `new portfolio at ${width}`);
      await assertAAA(page, `${width}px new wallet card`);
      assert.deepEqual(external, [], "no external requests");
      await context.close();
    }

    // A holding is added inside a card and belongs to it, with the card's own currency.
    {
      const { context, page, history } = await openApp(width);
      await addInCard(page, "npn.jo", "1234.5");
      await card(page).getByRole("cell", { name: "NPN.JO", exact: true }).waitFor();
      await card(page).getByRole("cell", { name: "ZAR 1,234.50" }).waitFor();
      assert.deepEqual(history, ["NPN.JO"]);
      const record = await saved(page);
      assert.equal(record.wallets.length, 1, "no wallet was created for it");
      assert.deepEqual(
        record.wallets[0].holdings.map((h) => [h.ticker, h.currency, h.exchange, h.type]),
        [["NPN.JO", "ZAR", "Test Exchange", "EQUITY"]],
      );
      assert.equal(await page.getByLabel("Symbol").count(), 1, "one search per card");
      assert.equal(
        await card(page)
          .getByRole("button", { name: /^ZAR wallet stays/ })
          .isDisabled(),
        true,
        "a wallet with holdings cannot be removed",
      );
      await noOverflow(page, `holding added at ${width}`);
      await assertAAA(page, `${width}px card with a holding`);
      await context.close();
    }

    // A currency mismatch is refused, then one action creates a USD wallet and adds it there.
    {
      const { context, page, external } = await openApp(width);
      await addInCard(page, "aapl", "50");
      const alert = card(page).getByRole("alert");
      await alert.getByText("AAPL trades in USD. Add it to a USD wallet.").waitFor();
      assert.equal(
        (await saved(page))?.wallets?.length ?? 1,
        1,
        "no wallet is created by the refusal",
      );
      await assertAAA(page, `${width}px mismatch`);
      await noOverflow(page, `mismatch at ${width}`);
      await card(page).getByRole("button", { name: "Create a USD wallet and add AAPL" }).click();
      const usd = card(page, "USD wallet");
      await usd.getByRole("cell", { name: "AAPL", exact: true }).waitFor();
      await usd.getByRole("cell", { name: "US$50.00" }).waitFor();
      const usdId = (await saved(page)).wallets[1].id;
      assert.equal(
        await page.evaluate(() => document.activeElement?.id),
        `card-heading-${usdId}`,
        "focus moves to the USD card",
      );
      assert.deepEqual(
        (await saved(page)).wallets.map((w) => [w.name, w.currency, w.holdings.length]),
        [
          ["ZAR", "ZAR", 0],
          ["USD", "USD", 1],
        ],
      );

      // A second USD symbol typed into the ZAR card offers the existing USD wallet, and focuses it.
      await addInCard(page, "msft", "20");
      await card(page).getByRole("button", { name: "Add MSFT to USD" }).click();
      await usd.getByRole("cell", { name: "MSFT", exact: true }).waitFor();
      assert.equal((await saved(page)).wallets.length, 2, "the existing wallet was used");
      await noOverflow(page, `after moving at ${width}`);
      assert.deepEqual(external, []);
      await context.close();
    }

    // Two ZAR wallets stay separate: their own holdings, cash and fees, and separate trade groups.
    {
      const seed = {
        homeCurrency: "ZAR",
        wallets: [
          {
            id: "a",
            name: "ZAR",
            currency: "ZAR",
            amount: 300,
            fees: zeroFees,
            holdings: [{ ticker: "NPN.JO", value: 100, currency: "ZAR" }],
          },
          {
            id: "b",
            name: "TFSA",
            currency: "ZAR",
            amount: 400,
            fees: zeroFees,
            holdings: [{ ticker: "STX40.JO", value: 100, currency: "ZAR" }],
          },
        ],
      };
      const { context, page, external } = await openApp(width, { seed });
      const main = card(page);
      const tfsa = card(page, "TFSA wallet (ZAR)");
      await main.getByRole("cell", { name: "NPN.JO", exact: true }).waitFor();
      await tfsa.getByRole("cell", { name: "STX40.JO", exact: true }).waitFor();
      assert.equal(await main.getByRole("cell", { name: "STX40.JO" }).count(), 0);
      assert.equal(await tfsa.getByRole("cell", { name: "NPN.JO" }).count(), 0);
      // Own fees: editing one wallet's buy fee leaves the other's alone.
      await openFees(page, "TFSA wallet (ZAR)");
      await tfsa.getByLabel("Buy fee (%)").fill("0.5");
      assert.deepEqual(
        (await saved(page)).wallets.map((w) => w.fees.buyFee),
        [0, 0.5],
      );
      // Duplicate names are refused whatever the case, and the saved name stays.
      const nameField = await startRename(page, "TFSA wallet (ZAR)");
      await nameField.fill("zar");
      await nameField.blur();
      await tfsa.getByText("There is already a wallet named zar.").waitFor();
      assert.equal((await saved(page)).wallets[1].name, "TFSA");
      await nameField.fill("TFSA");
      await nameField.press("Enter");
      await nameField.waitFor({ state: "detached" });
      await noOverflow(page, `two ZAR cards at ${width}`);
      await assertAAA(page, `${width}px two ZAR cards`);

      await page.getByRole("button", { name: "Analyse portfolio" }).click();
      await page.getByRole("button", { name: "Use old prices anyway" }).click();
      const region = page.getByRole("region", { name: "Proposed trades" });
      await region.waitFor();
      // Both wallets are underweight, so each buys with its own cash: two groups, steps from 1.
      const headings = await region.getByRole("heading", { level: 4 }).allInnerTexts();
      assert.deepEqual([...headings].sort(), ["TFSA wallet (ZAR)", "ZAR wallet"]);
      for (const name of ["ZAR", "TFSA"]) {
        const rows = region.getByRole("table", { name: `${name} trades` }).locator("tbody tr");
        assert.match(await rows.first().innerText(), /^1\s/, `${name} steps start at 1`);
      }
      assert.deepEqual(external, []);
      await context.close();
    }

    // Nothing inside a card clips or scrolls sideways, and every remove button is on screen.
    {
      const holding = (ticker) => ({ ticker, value: 123456.78, currency: "ZAR" });
      const { context, page } = await openApp(width, {
        seed: {
          homeCurrency: "ZAR",
          wallets: [
            {
              id: "a",
              name: "ZAR",
              currency: "ZAR",
              amount: 2000,
              fees: zeroFees,
              holdings: [holding("NPN.JO"), holding("STX40.JO"), holding("ABCDEFGH.JO")],
            },
          ],
        },
      });
      const zar = card(page);
      await zar.getByRole("cell", { name: "STX40.JO", exact: true }).waitFor();
      const clipped = await zar.evaluate((root) =>
        [root, ...root.querySelectorAll(".bx--data-table-container, .bx--data-table-content")]
          .filter((el) => el.scrollWidth > el.clientWidth)
          .map((el) => `${el.className}: ${el.scrollWidth} > ${el.clientWidth}`),
      );
      assert.deepEqual(clipped, [], `card content fits at ${width}`);
      const lines = await zar.evaluate((root) =>
        [...root.querySelectorAll("tbody tr td:first-child")].map((td) => {
          const range = document.createRange();
          range.selectNodeContents(td);
          return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
        }),
      );
      assert.deepEqual(lines, [1, 1, 1], `each symbol stays on one line at ${width}`);
      const legend = await zar.locator("legend").boundingBox();
      assert.ok(legend.width <= 1 && legend.height <= 1, "the Cash and fees label is not shown");
      assert.equal(await zar.getByRole("group", { name: "Cash and fees" }).count(), 1);
      const buttons = zar.getByRole("button", { name: /^Remove (NPN|STX40|ABCDEFGH)\.JO from/ });
      assert.equal(await buttons.count(), 3);
      const cardBox = await zar.boundingBox();
      for (const button of await buttons.all()) {
        const box = await button.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width, `remove button on screen: ${box.x}`);
        assert.ok(box.x + box.width <= cardBox.x + cardBox.width + 0.5, "remove button in card");
      }
      await assertAAA(page, `${width}px two holdings`);
      await context.close();
    }

    // Cards collapse to one summary row, remember it across reloads, and reopen for errors.
    {
      const fees = { buyFee: 0.25, buyMinimum: 0, sellFee: 0.25, sellMinimum: 0 };
      const seed = {
        homeCurrency: "ZAR",
        wallets: [
          {
            id: "a",
            name: "ZAR",
            currency: "ZAR",
            amount: 2000,
            fees,
            holdings: [
              { ticker: "NPN.JO", value: 5000, currency: "ZAR" },
              { ticker: "STX40.JO", value: 2500, currency: "ZAR" },
            ],
          },
          { id: "b", name: "USD", currency: "USD", amount: 10, fees: zeroFees, holdings: [] },
        ],
      };
      const { context, page } = await openApp(width, { seed });
      const zar = card(page);
      const usd = card(page, "USD wallet");
      const toggle = zar.getByRole("button", { name: "ZAR wallet", exact: true });
      assert.equal(await toggle.getAttribute("aria-expanded"), "true", "starts expanded");
      assert.ok((await toggle.boundingBox()).height >= 44 - 0.5, "44px disclosure");
      await toggle.focus();
      await page.keyboard.press("Enter");
      assert.equal(await toggle.getAttribute("aria-expanded"), "false");
      await zar.getByText("ZAR 2,000.00 cash · 2 holdings · ZAR 7,500.00 invested").waitFor();
      assert.equal(await zar.getByLabel("Cash to invest (ZAR)").isVisible(), false);
      assert.equal(await zar.getByRole("button", { name: "Add holding" }).isVisible(), false);
      await noOverflow(page, `collapsed at ${width}`);
      await assertAAA(page, `${width}px collapsed card`);
      const clipped = await zar.evaluate((el) => el.scrollWidth > el.clientWidth);
      assert.equal(clipped, false, "collapsed card fits");

      await page.reload();
      assert.equal(await toggle.getAttribute("aria-expanded"), "false", "stays collapsed");
      assert.equal(
        await usd
          .getByRole("button", { name: "USD wallet", exact: true })
          .getAttribute("aria-expanded"),
        "true",
        "other cards are unaffected",
      );

      // The toolbar toggle (two wallets or more) collapses and expands every card.
      await page.getByRole("button", { name: "Collapse all" }).click();
      await page.getByRole("button", { name: "Expand all" }).click();
      assert.equal(await toggle.getAttribute("aria-expanded"), "true");
      await page.getByRole("button", { name: "Collapse all" }).click();
      assert.equal(
        await usd
          .getByRole("button", { name: "USD wallet", exact: true })
          .getAttribute("aria-expanded"),
        "false",
      );
      await page.getByRole("button", { name: "Expand all" }).waitFor();

      // An invalid field reopens its card and takes focus, even inside the fee disclosure.
      await page.getByRole("button", { name: "Expand all" }).click();
      await zar.getByLabel("Cash to invest (ZAR)").fill("-5");
      await toggle.click();
      await page.getByRole("button", { name: "Analyse portfolio" }).click();
      assert.equal(await toggle.getAttribute("aria-expanded"), "true", "reopened by the error");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "walletAmount-a");
      await zar.getByLabel("Cash to invest (ZAR)").fill("2000");
      await zar.getByRole("button", { name: /^Fees:/ }).click();
      await zar.getByLabel("Buy fee (%)").fill("-3");
      await zar.getByRole("button", { name: /^Fees:/ }).click();
      await toggle.click();
      await page.getByRole("button", { name: "Analyse portfolio" }).click();
      assert.equal(await page.evaluate(() => document.activeElement?.id), "buyFee-a");

      // A refused symbol's "Add to USD" action opens a collapsed target card.
      await page.getByRole("button", { name: "Collapse all" }).click();
      await toggle.click();
      await addInCard(page, "aapl", "50");
      await zar.getByRole("button", { name: "Add AAPL to USD" }).click();
      assert.equal(
        await usd
          .getByRole("button", { name: "USD wallet", exact: true })
          .getAttribute("aria-expanded"),
        "true",
      );
      await usd.getByRole("cell", { name: "AAPL", exact: true }).waitFor();
      await context.close();
    }

    // Both migrations, loaded through the real app.
    {
      const { context, page } = await openApp(width, {
        seed: { holdings: [{ ticker: "NPN", value: 7 }], cashToInvest: 40, buyFee: 0.25 },
      });
      await card(page).getByRole("cell", { name: "NPN.JO", exact: true }).waitFor();
      assert.equal(await card(page).getByLabel("Cash to invest (ZAR)").inputValue(), "40");
      await openFees(page);
      assert.equal(await card(page).getByLabel("Buy fee (%)").inputValue(), "0.25");
      await context.close();
    }
    {
      // The previous shape: wallets per currency, top-level holdings with currencies, fees per currency.
      const { context, page } = await openApp(width, {
        seed: {
          holdings: [
            { ticker: "NPN.JO", value: 7, currency: "ZAR" },
            { ticker: "AAPL", value: 9, currency: "USD" },
          ],
          wallets: [
            { currency: "ZAR", amount: 40 },
            { currency: "USD", amount: 3 },
          ],
          fees: {
            ZAR: { buyFee: 0.5, buyMinimum: 1, sellFee: 0.5, sellMinimum: 1 },
            USD: { buyFee: 0.1, buyMinimum: 2, sellFee: 0.1, sellMinimum: 2 },
          },
        },
      });
      await card(page).getByRole("cell", { name: "NPN.JO", exact: true }).waitFor();
      await card(page, "USD wallet").getByRole("cell", { name: "AAPL", exact: true }).waitFor();
      assert.equal(
        await card(page, "USD wallet").getByLabel("Cash to invest (USD)").inputValue(),
        "3",
      );
      await openFees(page);
      await openFees(page, "USD wallet");
      assert.equal(
        await card(page, "USD wallet").getByLabel("Buy minimum fee (USD)").inputValue(),
        "2",
      );
      assert.equal(await card(page).getByLabel("Buy fee (%)").inputValue(), "0.5");
      // Saving an edit writes the current shape: no top-level holdings or fees.
      await card(page).getByLabel("Cash to invest (ZAR)").fill("41");
      const record = await saved(page);
      assert.deepEqual(Object.keys(record).sort(), ["homeCurrency", "wallets"]);
      assert.deepEqual(
        record.wallets.map((w) => [w.name, w.amount, w.holdings.length]),
        [
          ["ZAR", 41, 1],
          ["USD", 3, 1],
        ],
      );
      await context.close();
    }

    // Add a named wallet, remove an empty one; the currency list has no crypto.
    {
      const { context, page } = await openApp(width);
      await page.getByRole("button", { name: "Add a wallet" }).click();
      const newName = page.getByLabel("New wallet name");
      assert.ok(
        await newName.evaluate((el) => {
          const probe = document.createElement("span");
          probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${getComputedStyle(el).font}`;
          probe.textContent = el.placeholder;
          document.body.append(probe);
          const fits = probe.offsetWidth <= el.clientWidth - 32;
          probe.remove();
          return fits;
        }),
        "the new wallet placeholder is not clipped",
      );
      await newName.fill("TFSA");
      const input = page.getByRole("combobox", { name: "Currency" });
      await input.fill("BTC");
      assert.equal(await page.getByRole("option", { name: /BTC/ }).count(), 0, "no crypto");
      await input.fill("zar");
      await page.getByRole("option", { name: /ZAR — / }).click();
      await page.getByRole("button", { name: "Add wallet", exact: true }).click();
      await card(page, "TFSA wallet (ZAR)").waitFor();
      await page.getByRole("button", { name: "Add a wallet" }).click();
      await page.getByLabel("New wallet name").fill("tfsa");
      await input.fill("zar");
      await page.getByRole("option", { name: /ZAR — / }).click();
      await page.getByRole("button", { name: "Add wallet" }).click();
      await page.getByText("There is already a wallet named tfsa.").waitFor();
      await card(page, "TFSA wallet (ZAR)")
        .getByRole("button", { name: "Remove TFSA wallet" })
        .click();
      assert.equal(await page.getByRole("region", { name: "TFSA wallet (ZAR)" }).count(), 0);
      assert.deepEqual(
        (await saved(page)).wallets.map((w) => w.name),
        ["ZAR"],
      );
      await context.close();
    }
  }
  console.log(
    "PASS wallet cards at 320/390/1440: add inside a card, currency mismatch offers a USD wallet, two ZAR wallets with separate trade groups, both migrations, no overflow, AAA, no external requests",
  );
} finally {
  await browser.close();
}
