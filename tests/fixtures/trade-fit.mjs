import assert from "node:assert/strict";

/** Eight tickers with six-figure amounts: the case that overflowed while the 3-row fixture did not. */
export const wideHoldings = [
  { ticker: "AAAA", value: 250000 },
  { ticker: "BBBB", value: 180000.5 },
  { ticker: "CCCC", value: 12000 },
  { ticker: "DDDD", value: 9800 },
  { ticker: "EEEE", value: 64000 },
  { ticker: "FFFF", value: 1500 },
  { ticker: "GGGG", value: 33000 },
  { ticker: "HHHH", value: 500 },
];

/** The table wrapper must not scroll, and every cell must end inside the wrapper's visible box. */
export async function assertTableFits(page, label) {
  const fit = await page.evaluate(() => {
    const box = document.querySelector(
      "section[aria-labelledby='proposed-trades'] .bx--data-table-content",
    );
    const edge = box.getBoundingClientRect().right;
    const cells = [...box.querySelectorAll("th, td")].map(
      (c) => c.getBoundingClientRect().right - edge,
    );
    return {
      widest: [...box.querySelectorAll("tbody tr:nth-child(1) > *")]
        .map((c) => [
          c.textContent.trim().slice(0, 14),
          Math.round(c.getBoundingClientRect().width),
        ])
        .concat([
          ["box", box.clientWidth, box.querySelector("table").getBoundingClientRect().width],
        ]),
      scroll: box.scrollWidth - box.clientWidth,
      cellOver: Math.max(...cells),
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  assert.ok(
    fit.scroll <= 0,
    `${label}: table wrapper scrolls by ${fit.scroll}px ${JSON.stringify(fit.widest)}`,
  );
  assert.ok(fit.cellOver <= 0.5, `${label}: a cell ends ${fit.cellOver}px outside the table`);
  assert.ok(fit.page <= 0, `${label}: page overflows by ${fit.page}px`);
}

/** Six tickers where small sells and buys draw a fee flag on the row. */
export const flagHoldings = [
  { ticker: "AAA", value: 4000 },
  { ticker: "BBB", value: 300 },
  { ticker: "CCC", value: 120 },
  { ticker: "DDD", value: 60 },
  { ticker: "EEE", value: 40 },
  { ticker: "FFF", value: 25 },
];
