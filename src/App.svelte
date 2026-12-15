<script lang="ts">
  import {
    Button,
    Content,
    ContainedList,
    ContainedListItem,
    FileUploaderButton,
    Header,
    InlineLoading,
    InlineNotification,
    Select,
    SelectItem,
    SkipToContent,
    Stack,
    Tile,
    TextInput,
  } from "carbon-components-svelte";
  import Add from "carbon-components-svelte/src/icons/Add.svelte";
  import Download from "carbon-components-svelte/src/icons/Download.svelte";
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
  import AnalysisResults from "./components/AnalysisResults.svelte";
  import FeeAssumptions from "./components/FeeAssumptions.svelte";
  import FeeProfilePanel from "./components/FeeProfilePanel.svelte";
  import NumberField from "./components/NumberField.svelte";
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
  let value: number | null | undefined;
  let unsaved = false;
  let analysis: Analysis | undefined;
  let analysisError = "";
  let offerStandardSwitch = false;
  let useStaleAvailable = false;
  let analysisInProgress = false;
  let lookbackYears: LookbackYears = 3;
  let importFiles: File[] = [];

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
    if (!supported(symbol) || amount == null || !Number.isFinite(amount) || amount < 0) {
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
  function updateCashToInvest(input: HTMLInputElement) {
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
    input: HTMLInputElement,
    field: "buyFee" | "buyMinimum" | "sellFee" | "sellMinimum",
  ) {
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
      offerStandardSwitch = selectedProfile(portfolio) === "easyequities";
      analysisError = offerStandardSwitch
        ? `Trades cannot be priced with the EasyEquities estimate: ${blockers.join(" ")}`
        : blockers.join(" ");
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
  function updateLookback(event: CustomEvent<number | string | null>) {
    lookbackYears = Number(event.detail) as LookbackYears;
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
  async function importCsv(event: CustomEvent<readonly File[]>) {
    const file = event.detail[0];
    importFiles = [];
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
  $: messageKind = (message === "Holdings imported." ? "success" : "error") as "success" | "error";
</script>

<Header platformName="MPT Optimiser" href="/" uiShellAriaLabel="MPT Optimiser">
  <svelte:fragment slot="skipToContent"><SkipToContent /></svelte:fragment>
</Header>
<Content>
  <div class="workspace">
    <Stack gap={5}>
      <div>
        <h1 class="bx--type-heading-05">Rebalance a JSE portfolio</h1>
        <p class="bx--type-body-02 secondary">
          One portfolio, stored in this browser. Holding values and cash are in ZAR.
        </p>
      </div>
      {#if storageError}
        <InlineNotification
          role="alert"
          hideCloseButton
          lowContrast
          kind="error"
          title="Storage:"
          subtitle={storageError}
        />
      {/if}
      {#if message}
        <InlineNotification
          hideCloseButton
          lowContrast
          kind={messageKind}
          title={messageKind === "success" ? "Done:" : "Check your input:"}
          subtitle={message}
        />
      {/if}
      <fieldset disabled={!!storageError || analysisInProgress} class="workspace-fieldset">
        <div class="workspace-grid">
          <Tile>
            <Stack gap={6}>
              <NumberField
                id="cash-to-invest"
                labelText="Cash to invest (ZAR)"
                value={portfolio.cashToInvest}
                invalidText={inputErrors.cashToInvest ?? ""}
                onInput={updateCashToInvest}
              />
              <FeeProfilePanel
                profile={selectedProfile(portfolio)}
                eligibility={portfolio.easyEquities}
                tickers={portfolio.holdings.map((holding) => holding.ticker)}
                tariff={bundledEasyEquitiesTariff}
                onProfile={setFeeProfile}
                onEligibility={setEligibility}
              />
              <div hidden={selectedProfile(portfolio) !== "standard"}>
                <FeeAssumptions fees={portfolio} errors={inputErrors} onInput={updateOptional} />
              </div>
              <section aria-labelledby="holdings-heading">
                <Stack gap={5}>
                  <div>
                    <h2 id="holdings-heading" class="bx--type-heading-03">Holdings</h2>
                    <p class="bx--type-body-01 secondary">
                      Enter JSE-listed ticker identifiers. A valid ticker is not a statement of
                      broker eligibility or reliable market history.
                    </p>
                  </div>
                  <form
                    class="holding-form"
                    onsubmit={(event) => {
                      event.preventDefault();
                      addHolding();
                    }}
                  >
                    <TextInput id="holding-ticker" labelText="Ticker" bind:value={ticker} />
                    <TextInput
                      id="holding-value"
                      labelText="Value (ZAR)"
                      type="number"
                      min="0"
                      step="0.01"
                      bind:value
                    />
                    <Button type="submit" icon={Add}>Add holding</Button>
                  </form>
                  {#if portfolio.holdings.length}
                    <ContainedList labelText="Current holdings" size="sm">
                      {#each portfolio.holdings as holding (holding.ticker)}
                        <ContainedListItem>{holding.ticker}: {holding.value} ZAR</ContainedListItem>
                      {/each}
                    </ContainedList>
                  {:else}
                    <p class="bx--type-body-01 secondary">No holdings yet.</p>
                  {/if}
                  <div class="button-row">
                    <FileUploaderButton
                      id="holdings-csv"
                      labelText="Import holdings CSV"
                      accept={[".csv", "text/csv"]}
                      kind="tertiary"
                      disableLabelChanges
                      bind:files={importFiles}
                      on:change={importCsv}
                    />
                    {#if !storageError}
                      <Button
                        kind="tertiary"
                        icon={Download}
                        href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
                        download="holdings.csv">Export holdings CSV</Button
                      >
                    {/if}
                    <Button
                      kind="danger-tertiary"
                      disabled={!portfolio.holdings.length}
                      on:click={() => {
                        if (confirm("Clear all holdings in this portfolio?")) {
                          portfolio.holdings = [];
                          save();
                        }
                      }}>Clear holdings</Button
                    >
                  </div>
                </Stack>
              </section>
            </Stack>
          </Tile>
          <Tile>
            <section aria-labelledby="analysis-heading">
              <Stack gap={5}>
                <h2 id="analysis-heading" class="bx--type-heading-03">
                  History and rebalance estimate
                </h2>
                <p class="bx--type-body-01 secondary">
                  Prices are requested only for held ticker symbols and accepted only when Yahoo
                  identifies a JSE instrument with ZAR/ZAc prices and Johannesburg exchange time.
                  Yahoo provider rights and adjusted-price accuracy remain release concerns.
                </p>
                <p class="bx--type-body-01 secondary">
                  JSE session dates are checked against the bounded 2023–2027 calendar fixture. A
                  missing latest completed session requires explicit stale opt-in; interior gaps
                  still block analysis. Review the market-data policy before relying on an estimate.
                </p>
                <Select
                  id="analysis-window"
                  labelText="Analysis window"
                  selected={lookbackYears}
                  on:update={updateLookback}
                >
                  <SelectItem value={3} text="3 years" />
                  <SelectItem value={1} text="1 year (opt in)" />
                </Select>
                <div class="button-row">
                  <Button disabled={!portfolio.holdings.length} on:click={() => analyse()}
                    >Analyse portfolio</Button
                  >
                  <Button
                    kind="tertiary"
                    disabled={!portfolio.holdings.length}
                    on:click={() => analyse(true)}>Refresh history and analyse</Button
                  >
                </div>
                {#if analysisInProgress}
                  <InlineLoading
                    description="Fetching market history and calculating local estimates…"
                  />
                {/if}
                {#if analysisError}
                  <InlineNotification
                    role="alert"
                    hideCloseButton
                    lowContrast
                    kind="error"
                    title="Analysis stopped:"
                    subtitle={analysisError}
                  />
                  {#if offerStandardSwitch}
                    <div>
                      <Button kind="secondary" on:click={() => setFeeProfile("standard")}
                        >Switch to Standard fees</Button
                      >
                    </div>
                  {/if}
                  {#if useStaleAvailable}
                    <div>
                      <Button kind="secondary" on:click={() => analyse(false, true)}
                        >Allow stale history for this analysis</Button
                      >
                    </div>
                  {/if}
                {/if}
                {#if analysis}
                  <AnalysisResults
                    {...analysis}
                    {lookbackYears}
                    tariff={bundledEasyEquitiesTariff}
                  />
                {/if}
              </Stack>
            </section>
          </Tile>
        </div>
      </fieldset>
    </Stack>
  </div>
</Content>
