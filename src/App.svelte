<script lang="ts">
  import { onMount } from "svelte";
  import { alignHistory, type LookbackYears } from "./alignment";
  import { getHistory, isJseTicker } from "./history";
  import { optimiseHrp } from "./hrp";
  import { planTrades, type TradePlan } from "./trade-plan";
  import { reviewAllocation, type AllocationReview } from "./allocation-review";
  import { bundledEasyEquitiesTariff } from "./fees/bundled-easyequities-tariff";
  import type { EasyEquitiesEligibility } from "./fees/easyequities-fee-schedule";
  import { FeeUnavailableError } from "./fees/fee-schedule";
  import {
    chooseFeeSchedule,
    isValidFeeProfileSettings,
    pricingBlockers,
    selectedProfile,
    type FeeProfileId,
    type FeeProfileSettings,
  } from "./fees/fee-profile";
  import FeeProfilePanel from "./FeeProfilePanel.svelte";
  import AllocationTable from "./AllocationTable.svelte";
  type Holding = { ticker: string; value: number };
  type Portfolio = FeeProfileSettings & {
    holdings: Holding[];
    cashToInvest: number;
  };
  type Analysis = {
    weights: Record<string, number>;
    plan: TradePlan;
    review: AllocationReview;
    profile: FeeProfileId;
    startDate: string;
    endDate: string;
    stale: boolean;
    storageAvailable: boolean;
  };
  const storageKey = "portfolio";
  const legacyKeys = ["portfolio-ZAR", "portfolio-TFSA"];
  const supported = isJseTicker;
  const empty = (): Portfolio => ({ holdings: [], cashToInvest: 0 });
  let storageError = "";
  let message = "";
  let inputErrors: Record<string, string> = {};
  let portfolio = empty();
  let ticker = "";
  let value: number | undefined;
  let unsaved = false;
  let analysis: Analysis | undefined;
  let analysisError = "";
  let offerStandardSwitch = false;
  let useStaleAvailable = false;
  let analysisInProgress = false;
  let lookbackYears: LookbackYears = 3;

  function publish() {
    window.dispatchEvent(
      new CustomEvent("portfoliochange", { detail: structuredClone(portfolio) }),
    );
  }
  function validPortfolio(parsed: any): parsed is Portfolio {
    const cash = parsed?.cashToInvest ?? (parsed?.cash ?? 0) + (parsed?.addedCash ?? 0);
    return (
      !!parsed &&
      Array.isArray(parsed.holdings) &&
      Number.isFinite(cash) &&
      cash >= 0 &&
      ["cash", "addedCash", "buyFee", "buyMinimum", "sellFee", "sellMinimum"].every(
        (field) =>
          parsed[field] === undefined || (Number.isFinite(parsed[field]) && parsed[field] >= 0),
      ) &&
      isValidFeeProfileSettings(parsed) &&
      parsed.holdings.every(
        (holding: Holding) =>
          holding &&
          supported(holding.ticker) &&
          Number.isFinite(holding.value) &&
          holding.value >= 0,
      ) &&
      new Set(parsed.holdings.map((holding: Holding) => holding.ticker)).size ===
        parsed.holdings.length
    );
  }
  function save() {
    if (storageError) return;
    analysis = undefined;
    analysisError = "";
    offerStandardSwitch = false;
    useStaleAvailable = false;
    publish();
    try {
      localStorage.setItem(storageKey, JSON.stringify(portfolio));
      unsaved = false;
      message = "";
    } catch {
      unsaved = true;
      message = "Unable to save in this browser. Your changes may be lost on reload.";
    }
  }
  function initialize() {
    try {
      const legacy = legacyKeys
        .map((key) => [key, localStorage.getItem(key)] as const)
        .filter(([, data]) => data !== null);
      if (
        legacy.length &&
        confirm(
          "Earlier ZAR and TFSA browser records will be permanently deleted. Continue with one empty portfolio?",
        )
      ) {
        try {
          for (const [key] of legacy) localStorage.removeItem(key);
        } catch {
          for (const [key, data] of legacy) {
            try {
              if (data !== null) localStorage.setItem(key, data);
            } catch {
              /* best-effort rollback */
            }
          }
          storageError =
            "Earlier records could not be safely removed. They have been left in place; editing is disabled.";
          return;
        }
      }
      const data = localStorage.getItem(storageKey);
      if (data !== null) {
        const parsed = JSON.parse(data);
        if (!validPortfolio(parsed)) throw new Error("Invalid saved portfolio");
        const saved = parsed as Portfolio & { cash?: number; addedCash?: number };
        portfolio = {
          ...saved,
          cashToInvest: saved.cashToInvest ?? (saved.cash ?? 0) + (saved.addedCash ?? 0),
        };
        delete (portfolio as any).cash;
        delete (portfolio as any).addedCash;
      }
      publish();
    } catch {
      storageError =
        "Saved portfolio could not be read. Changes cannot be saved; existing data has not been replaced.";
    }
  }
  onMount(() => {
    initialize();
    const warn = (event: BeforeUnloadEvent) => {
      if (unsaved) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  });
  function addHolding() {
    const symbol = ticker.trim().toUpperCase();
    const amount = value;
    if (!supported(symbol) || amount === undefined || !Number.isFinite(amount) || amount < 0) {
      message = "Enter a valid JSE ticker and a non-negative value in ZAR.";
      return;
    }
    const existing = portfolio.holdings.some((holding) => holding.ticker === symbol);
    if (existing && !confirm(`Replace the ${symbol} holding value?`)) return;
    portfolio.holdings = existing
      ? portfolio.holdings.map((holding) =>
          holding.ticker === symbol ? { ticker: symbol, value: amount } : holding,
        )
      : [...portfolio.holdings, { ticker: symbol, value: amount }];
    ticker = "";
    value = undefined;
    save();
  }
  function updateCashToInvest(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const amount = Number(input.value);
    if (input.value !== "" && !input.validity.badInput && Number.isFinite(amount) && amount >= 0) {
      inputErrors = { ...inputErrors, cashToInvest: "" };
      portfolio.cashToInvest = amount;
      save();
    } else
      inputErrors = {
        ...inputErrors,
        cashToInvest:
          "Cash to invest must be a non-negative number. The previous saved value is unchanged.",
      };
  }
  function setFeeProfile(profile: FeeProfileId) {
    portfolio.feeProfile = profile;
    save();
  }
  function setEligibility(eligibility: EasyEquitiesEligibility) {
    portfolio.easyEquities = eligibility;
    save();
  }
  function updateOptional(
    event: Event,
    field: "buyFee" | "buyMinimum" | "sellFee" | "sellMinimum",
  ) {
    const input = event.currentTarget as HTMLInputElement;
    const amount = Number(input.value);
    const label = {
      buyFee: "Buy fee rate",
      buyMinimum: "Buy minimum fee",
      sellFee: "Sell fee rate",
      sellMinimum: "Sell minimum fee",
    }[field];
    if (
      input.validity.badInput ||
      (input.value !== "" && (!Number.isFinite(amount) || amount < 0))
    ) {
      inputErrors = {
        ...inputErrors,
        [field]: `${label} must be a non-negative number. The previous saved value is unchanged.`,
      };
    } else if (input.value === "") {
      inputErrors = { ...inputErrors, [field]: "" };
      delete portfolio[field];
      save();
    } else {
      inputErrors = { ...inputErrors, [field]: "" };
      portfolio[field] = amount;
      save();
    }
  }
  async function analyse(refresh = false, allowStale = false) {
    analysis = undefined;
    analysisError = "";
    offerStandardSwitch = false;
    useStaleAvailable = false;
    if (!portfolio.holdings.length) {
      analysisError = "Add at least one supported holding before analysing.";
      return;
    }
    const choice = chooseFeeSchedule(portfolio, bundledEasyEquitiesTariff);
    const blockers = choice.ok
      ? pricingBlockers(
          choice.schedule,
          portfolio.holdings.map((holding) => holding.ticker),
        )
      : [choice.reason];
    if (blockers.length) {
      analysisError = `Trades cannot be priced with the EasyEquities estimate: ${blockers.join(" ")}`;
      offerStandardSwitch = selectedProfile(portfolio) === "easyequities";
      if (!offerStandardSwitch) analysisError = blockers.join(" ");
      return;
    }
    const feeSchedule = choice.ok ? choice.schedule : undefined!;
    analysisInProgress = true;
    const holdings = Object.fromEntries(
      portfolio.holdings.map((holding) => [holding.ticker, holding.value]),
    );
    try {
      const fetched = await Promise.all(
        portfolio.holdings.map(async ({ ticker }) => ({
          ticker,
          result: await getHistory(ticker, { refresh, allowStale }),
        })),
      );
      const aligned = alignHistory(
        Object.fromEntries(fetched.map(({ ticker, result }) => [ticker, result.series])),
        lookbackYears,
        { allowStale },
      );
      const weights = optimiseHrp(aligned.returns);
      const plan = planTrades({
        holdings,
        targetWeights: weights,
        cashToInvest: portfolio.cashToInvest,
        feeSchedule,
      });
      analysis = {
        weights,
        plan,
        review: reviewAllocation(holdings, weights, plan),
        profile: selectedProfile(portfolio),
        startDate: aligned.startDate,
        endDate: aligned.endDate,
        stale: aligned.stale || fetched.some(({ result }) => result.stale),
        storageAvailable: fetched.every(({ result }) => result.storageAvailable),
      };
    } catch (error) {
      analysisError = error instanceof Error ? error.message : "Unable to analyse this portfolio.";
      offerStandardSwitch =
        error instanceof FeeUnavailableError && selectedProfile(portfolio) === "easyequities";
      useStaleAvailable =
        !allowStale &&
        (analysisError.includes("cached history is preserved") ||
          analysisError.includes("explicitly allow stale data"));
    } finally {
      analysisInProgress = false;
    }
  }
  function updateLookback(event: Event) {
    lookbackYears = Number((event.currentTarget as HTMLSelectElement).value) as LookbackYears;
    analysis = undefined;
    analysisError = "";
  }
  function parseCsv(text: string): Holding[] {
    const rows: string[][] = [];
    let row: string[] = [],
      cell = "",
      quoted = false,
      closed = false;
    text = text.replace(/^\uFEFF/, "");
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          quoted = false;
          closed = true;
        } else cell += ch;
      } else if (ch === '"' && !cell && !closed) quoted = true;
      else if (ch === "," || ch === "\n" || ch === "\r") {
        row.push(cell);
        cell = "";
        closed = false;
        if (ch !== ",") {
          rows.push(row);
          row = [];
          if (ch === "\r" && text[i + 1] === "\n") i++;
        }
      } else {
        if (closed || ch === '"') throw new Error("Malformed CSV quoting.");
        cell += ch;
      }
    }
    if (quoted) throw new Error("Malformed CSV quoting.");
    if (cell || row.length || closed) {
      row.push(cell);
      rows.push(row);
    }
    const header = rows.shift()?.map((value) => value.trim().toLowerCase());
    if (
      !header ||
      header.length !== 2 ||
      !(
        (header[0] === "ticker" && ["value", "amount"].includes(header[1])) ||
        (header[0] === "" && header[1] === "amount")
      )
    )
      throw new Error("Expected ticker,value or a ticker-indexed amount CSV.");
    const seen = new Set<string>();
    return rows.map((cells, index) => {
      const symbol = cells[0]?.trim().toUpperCase();
      const raw = cells[1]?.trim();
      const amount = Number(raw);
      if (
        cells.length !== 2 ||
        !symbol ||
        !supported(symbol) ||
        !raw ||
        !Number.isFinite(amount) ||
        amount < 0 ||
        seen.has(symbol)
      ) {
        throw new Error(`Invalid or duplicate holding on row ${index + 2}.`);
      }
      seen.add(symbol);
      return { ticker: symbol, value: amount };
    });
  }
  async function importCsv(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    message = "";
    try {
      const holdings = parseCsv(await file.text());
      if (!confirm("Replace all holdings in this portfolio?")) return;
      portfolio.holdings = holdings;
      save();
      if (!unsaved) message = "Holdings imported.";
    } catch (error) {
      message = error instanceof Error ? error.message : "Unable to import CSV.";
    }
  }
  $: csv =
    "ticker,value\n" +
    portfolio.holdings.map((holding) => `${holding.ticker},${holding.value}\n`).join("");
</script>

<main class="mx-auto w-full min-w-0 max-w-3xl space-y-6 px-6 py-12">
  <h1 class="text-3xl font-bold">MPT Optimiser</h1>
  <p>One portfolio, stored in this browser. Holding values and cash are in ZAR.</p>
  <fieldset disabled={!!storageError || analysisInProgress} class="min-w-0 space-y-6">
    <label class="block"
      >Cash to invest (ZAR)
      <input
        type="number"
        min="0"
        step="0.01"
        value={portfolio.cashToInvest}
        oninput={updateCashToInvest}
        aria-invalid={!!inputErrors.cashToInvest}
        aria-describedby={inputErrors.cashToInvest ? "cash-error" : undefined}
        class="block border p-2"
      />
    </label>
    {#if inputErrors.cashToInvest}<p id="cash-error" role="alert">
        {inputErrors.cashToInvest}
      </p>{/if}
    <FeeProfilePanel
      profile={selectedProfile(portfolio)}
      eligibility={portfolio.easyEquities}
      tickers={portfolio.holdings.map((holding) => holding.ticker)}
      tariff={bundledEasyEquitiesTariff}
      onProfile={setFeeProfile}
      onEligibility={setEligibility}
    />
    <fieldset class="min-w-0 space-y-2" hidden={selectedProfile(portfolio) !== "standard"}>
      <legend class="font-semibold">Fee assumptions</legend>
      <p>
        Enter your own rates and per-trade minimums. No broker defaults are assumed; estimates use
        these inputs and may not match published charges or transaction-level costs.
      </p>
      <label class="block"
        >Buy fee (%)
        <input
          id="buy-fee-rate"
          type="number"
          min="0"
          step="any"
          value={portfolio.buyFee ?? ""}
          oninput={(event) => updateOptional(event, "buyFee")}
          aria-invalid={!!inputErrors.buyFee}
          aria-describedby={inputErrors.buyFee ? "buy-error" : undefined}
          class="block border p-2"
        />
      </label>
      {#if inputErrors.buyFee}<p id="buy-error" role="alert">{inputErrors.buyFee}</p>{/if}
      <label class="block"
        >Buy minimum fee (ZAR)
        <input
          id="buy-fee-minimum"
          type="number"
          min="0"
          step="0.01"
          value={portfolio.buyMinimum ?? ""}
          oninput={(event) => updateOptional(event, "buyMinimum")}
          aria-invalid={!!inputErrors.buyMinimum}
          aria-describedby={inputErrors.buyMinimum ? "buy-minimum-error" : undefined}
          class="block border p-2"
        />
      </label>
      {#if inputErrors.buyMinimum}<p id="buy-minimum-error" role="alert">
          {inputErrors.buyMinimum}
        </p>{/if}
      <label class="block"
        >Sell fee (%)
        <input
          id="sell-fee-rate"
          type="number"
          min="0"
          step="any"
          value={portfolio.sellFee ?? ""}
          oninput={(event) => updateOptional(event, "sellFee")}
          aria-invalid={!!inputErrors.sellFee}
          aria-describedby={inputErrors.sellFee ? "sell-error" : undefined}
          class="block border p-2"
        />
      </label>
      {#if inputErrors.sellFee}<p id="sell-error" role="alert">{inputErrors.sellFee}</p>{/if}
      <label class="block"
        >Sell minimum fee (ZAR)
        <input
          id="sell-fee-minimum"
          type="number"
          min="0"
          step="0.01"
          value={portfolio.sellMinimum ?? ""}
          oninput={(event) => updateOptional(event, "sellMinimum")}
          aria-invalid={!!inputErrors.sellMinimum}
          aria-describedby={inputErrors.sellMinimum ? "sell-minimum-error" : undefined}
          class="block border p-2"
        />
      </label>
      {#if inputErrors.sellMinimum}<p id="sell-minimum-error" role="alert">
          {inputErrors.sellMinimum}
        </p>{/if}
    </fieldset>
    <section class="space-y-3">
      <h2 class="text-xl font-semibold">Holdings</h2>
      <p>
        Enter JSE-listed ticker identifiers. A valid ticker is not a statement of broker eligibility
        or reliable market history.
      </p>
      <form
        onsubmit={(event) => {
          event.preventDefault();
          addHolding();
        }}
        class="space-y-3"
      >
        <label class="block min-w-0"
          >Ticker <input bind:value={ticker} class="block border p-2" /></label
        >
        <label class="block min-w-0"
          >Value (ZAR) <input
            type="number"
            min="0"
            step="0.01"
            bind:value
            class="block border p-2"
          /></label
        >
        <button class="border px-3 py-2">Add holding</button>
      </form>
      <ul>
        {#each portfolio.holdings as holding}<li>{holding.ticker}: {holding.value} ZAR</li>{/each}
      </ul>
      <button
        class="border px-3 py-2"
        disabled={!portfolio.holdings.length}
        onclick={() => {
          if (confirm("Clear all holdings in this portfolio?")) {
            portfolio.holdings = [];
            save();
          }
        }}>Clear holdings</button
      >
      <label class="block min-w-0"
        >Import holdings CSV
        <input type="file" accept=".csv,text/csv" onchange={importCsv} class="block max-w-full" />
      </label>
      {#if !storageError}<a
          class="inline-block border px-3 py-2"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
          download="holdings.csv">Export holdings CSV</a
        >{/if}
    </section>
    <section class="space-y-3" aria-labelledby="analysis-heading">
      <h2 id="analysis-heading" class="text-xl font-semibold">History and rebalance estimate</h2>
      <p>
        Prices are requested only for held ticker symbols and accepted only when Yahoo identifies a
        JSE instrument with ZAR/ZAc prices and Johannesburg exchange time. Yahoo provider rights and
        adjusted-price accuracy remain release concerns.
      </p>
      <p>
        JSE session dates are checked against the bounded 2023–2027 calendar fixture. A missing
        latest completed session requires explicit stale opt-in; interior gaps still block analysis.
        Review the market-data policy before relying on an estimate.
      </p>
      <label class="block"
        >Analysis window
        <select value={lookbackYears} onchange={updateLookback} class="block border p-2">
          <option value="3">3 years</option>
          <option value="1">1 year (opt in)</option>
        </select>
      </label>
      <div class="flex flex-wrap gap-3">
        <button
          type="button"
          class="border px-3 py-2"
          disabled={!portfolio.holdings.length}
          onclick={() => analyse()}>Analyse portfolio</button
        >
        <button
          type="button"
          class="border px-3 py-2"
          disabled={!portfolio.holdings.length}
          onclick={() => analyse(true)}>Refresh history and analyse</button
        >
      </div>
      {#if analysisError}
        <p role="alert">{analysisError}</p>
        {#if offerStandardSwitch}
          <button type="button" class="border px-3 py-2" onclick={() => setFeeProfile("standard")}
            >Switch to Standard fees</button
          >
        {/if}
        {#if useStaleAvailable}
          <button type="button" class="border px-3 py-2" onclick={() => analyse(false, true)}
            >Allow stale history for this analysis</button
          >
        {/if}
      {/if}
      {#if analysis}
        <div role="status" aria-live="polite">
          <p>
            Aligned return window: {analysis.startDate} to {analysis.endDate} ({lookbackYears}-year
            window).
          </p>
          {#if analysis.stale}<p>
              Using stale history by your explicit choice; the effective end date is {analysis.endDate}.
            </p>{/if}
          {#if !analysis.storageAvailable}<p>
              Browser storage is unavailable; fetched history is only available in memory for this
              session.
            </p>{/if}
        </div>
        <h3 class="font-semibold">HRP target weights</h3>
        <ul>
          {#each Object.entries(analysis.weights) as [symbol, weight]}<li>
              {symbol}: {(weight * 100).toFixed(2)}%
            </li>{/each}
        </ul>
        <h3 class="font-semibold">Allocation: current, target and projected</h3>
        <AllocationTable review={analysis.review} />
        <h3 class="font-semibold">Manual trade estimates (ZAR)</h3>
        {#if analysis.plan.trades.length}
          <ul>
            {#each analysis.plan.trades as trade}<li>
                {trade.side === "buy" ? "Buy" : "Sell"}
                {trade.ticker}: {trade.grossZar.toFixed(2)} gross; {trade.estimatedFeeZar.toFixed(
                  2,
                )} estimated fee; {trade.cashImpactZar.toFixed(2)} cash impact
              </li>{/each}
          </ul>
        {:else}
          <p>No trades are estimated for the current holdings and investment amount.</p>
        {/if}
        <p>
          Estimated fees: {analysis.plan.totalFeesZar.toFixed(2)}. Residual cash: {analysis.plan.residualCashZar.toFixed(
            2,
          )}.
        </p>
        <p>
          Fee profile: {analysis.profile === "easyequities"
            ? `EasyEquities estimate, tariff ${bundledEasyEquitiesTariff.ok ? bundledEasyEquitiesTariff.tariff.version : "unavailable"}`
            : "Standard (your own rates)"}.
        </p>
        <p>Estimate for manual review only; no broker connection or orders.</p>
      {/if}
    </section>
  </fieldset>
  {#if analysisInProgress}<p role="status" aria-live="polite">
      Fetching market history and calculating local estimates…
    </p>{/if}
  {#if message}<p role="status">{message}</p>{/if}
  {#if storageError}<p role="alert">{storageError}</p>{/if}
</main>
