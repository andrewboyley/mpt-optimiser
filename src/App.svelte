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
  import { onMount, tick } from "svelte";
  import type { LookbackYears } from "./alignment";
  import { getHistory } from "./history";
  import { defaultMarket as market } from "./market/default";
  import type { Portfolio } from "./analysis";
  import { createAnalysisLifecycle } from "./analysis-lifecycle";
  import {
    PortfolioStorage,
    LEGACY_RESET_PROMPT,
    addHolding as addPortfolioHolding,
    browserStorage,
    emptyPortfolio,
    hasHolding,
    holdingsCsv,
    parseHoldingsCsv,
    replaceHoldings,
    setCashToInvest,
  } from "./portfolio";
  import { bundledEasyEquitiesTariff } from "./fees/bundled-easyequities-tariff";
  import {
    selectedProfile,
    showsStandardFeeFields,
    type FeeProfileId,
    type FeeProfileSettings,
  } from "./fees/fee-profile";
  import AnalysisResults from "./components/AnalysisResults.svelte";
  import FeeAssumptions from "./components/FeeAssumptions.svelte";
  import FeeProfilePanel from "./components/FeeProfilePanel.svelte";
  import NumberField from "./components/NumberField.svelte";
  const providerName = market.provider[0].toUpperCase() + market.provider.slice(1);
  const store = new PortfolioStorage(browserStorage());
  let storageError = "";
  let message = "";
  let inputErrors: Record<string, string> = {};
  let portfolio = emptyPortfolio();
  let ticker = "";
  let value: number | null | undefined;
  let unsaved = false;
  const lifecycle = createAnalysisLifecycle(getHistory);
  let lookbackYears: LookbackYears = 3;
  let importFiles: File[] = [];

  function publish() {
    window.dispatchEvent(
      new CustomEvent("portfoliochange", { detail: structuredClone(portfolio) }),
    );
  }
  function save() {
    if (storageError) return;
    lifecycle.reset();
    publish();
    if (store.save(portfolio) === "saved") {
      unsaved = false;
      message = "";
    } else {
      unsaved = true;
      message = "Unable to save in this browser. Your changes may be lost on reload.";
    }
  }
  function initialize() {
    portfolio = store.load(() => confirm(LEGACY_RESET_PROMPT));
    storageError = store.readOnlyReason;
    if (!storageError) publish();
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
    const added = addPortfolioHolding(portfolio, ticker, value);
    if (!added.ok) {
      message = added.message;
      return;
    }
    const symbol = ticker.trim().toUpperCase();
    if (hasHolding(portfolio, symbol) && !confirm(`Replace the ${symbol} holding value?`)) return;
    portfolio = added.value;
    ticker = "";
    value = undefined;
    save();
  }
  function updateCashToInvest(input: HTMLInputElement) {
    const updated = setCashToInvest(portfolio, Number(input.value));
    if (input.value !== "" && !input.validity.badInput && updated.ok) {
      inputErrors = { ...inputErrors, cashToInvest: "" };
      portfolio = updated.value;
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
  function setWallet(wallet: NonNullable<FeeProfileSettings["easyEquities"]>["wallet"]) {
    portfolio.easyEquities = { wallet };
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
  const feeFieldIds = {
    buyFee: "buy-fee-rate",
    buyMinimum: "buy-fee-minimum",
    sellFee: "sell-fee-rate",
    sellMinimum: "sell-fee-minimum",
  };
  /** Visible inputs in page order; hidden Standard fee fields do not apply to other profiles. */
  function firstInvalidVisibleInput() {
    const visible = [
      ["cashToInvest", "cash-to-invest"],
      ...(showsStandardFeeFields(portfolio) ? Object.entries(feeFieldIds) : []),
    ];
    return visible.find(([field]) => inputErrors[field])?.[1];
  }
  async function analyse(refresh = false, allowStale = false) {
    const invalid = firstInvalidVisibleInput();
    if (invalid) {
      lifecycle.reset();
      await tick();
      document.getElementById(invalid)?.focus();
      return;
    }
    lifecycle.analyse(portfolio, { lookbackYears, refresh, allowStale });
  }
  function updateLookback(event: CustomEvent<number | string | null>) {
    lookbackYears = Number(event.detail) as LookbackYears;
    lifecycle.reset();
  }
  async function importCsv(event: CustomEvent<readonly File[]>) {
    const file = event.detail[0];
    importFiles = [];
    if (!file) return;
    message = "";
    try {
      const parsed = parseHoldingsCsv(await file.text());
      if (!parsed.ok) {
        message = parsed.message;
        return;
      }
      if (!confirm("Replace all holdings in this portfolio?")) return;
      portfolio = replaceHoldings(portfolio, parsed.value);
      save();
      if (!unsaved) message = "Holdings imported.";
    } catch (error) {
      message = error instanceof Error ? error.message : "Unable to import CSV.";
    }
  }
  $: csv = holdingsCsv(portfolio.holdings);
  $: messageKind = (message === "Holdings imported." ? "success" : "error") as "success" | "error";
</script>

<Header platformName="MPT Optimiser" href="/" uiShellAriaLabel="MPT Optimiser">
  <svelte:fragment slot="skipToContent"><SkipToContent /></svelte:fragment>
</Header>
<Content>
  <div class="workspace">
    <Stack gap={5}>
      <div>
        <h1 class="bx--type-heading-05">Rebalance a {market.name} portfolio</h1>
        <p class="bx--type-body-02 secondary">
          One portfolio, stored in this browser. Holding values and cash are in {market.currency}.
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
      <fieldset
        disabled={!!storageError || $lifecycle.status === "running"}
        class="workspace-fieldset"
      >
        <div class="workspace-grid">
          <Tile>
            <Stack gap={6}>
              <NumberField
                id="cash-to-invest"
                labelText="Cash to invest ({market.currency})"
                value={portfolio.cashToInvest}
                invalidText={inputErrors.cashToInvest ?? ""}
                onInput={updateCashToInvest}
              />
              <FeeProfilePanel
                profile={selectedProfile(portfolio)}
                wallet={portfolio.easyEquities?.wallet}
                tariff={bundledEasyEquitiesTariff}
                onProfile={setFeeProfile}
                onWallet={setWallet}
              />
              <div hidden={!showsStandardFeeFields(portfolio)}>
                <FeeAssumptions fees={portfolio} errors={inputErrors} onInput={updateOptional} />
              </div>
              <section aria-labelledby="holdings-heading">
                <Stack gap={5}>
                  <div>
                    <h2 id="holdings-heading" class="bx--type-heading-03">Holdings</h2>
                    <p class="bx--type-body-01 secondary">
                      Enter {market.name}-listed ticker identifiers. A valid ticker is not a
                      statement of broker eligibility or reliable market history.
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
                      labelText="Value ({market.currency})"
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
                        <ContainedListItem
                          >{holding.ticker}: {holding.value} {market.currency}</ContainedListItem
                        >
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
                          portfolio = replaceHoldings(portfolio, []);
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
                  Prices are requested only for held ticker symbols and accepted only when {providerName}
                  identifies a {market.name} instrument with {Object.keys(
                    market.sourceCurrencies,
                  ).join("/")} prices and {market.calendar.timezone} exchange time.
                  {providerName} provider rights and adjusted-price accuracy remain release concerns.
                </p>
                <p class="bx--type-body-01 secondary">
                  {market.name} session dates are checked against the exchange's public-holiday rules;
                  a day no instrument has a price for counts as a closure. A missing latest completed
                  session requires explicit stale opt-in; interior gaps still block analysis. Review the
                  market-data policy before relying on an estimate.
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
                {#if $lifecycle.status === "running"}
                  <InlineLoading
                    description="Fetching market history and calculating local estimates…"
                  />
                {/if}
                {#if $lifecycle.status === "failure"}
                  <InlineNotification
                    role="alert"
                    hideCloseButton
                    lowContrast
                    kind="error"
                    title="Analysis stopped:"
                    subtitle={$lifecycle.message}
                  />
                  {#if $lifecycle.status === "failure" && $lifecycle.offerStandardSwitch}
                    <div>
                      <Button kind="secondary" on:click={() => setFeeProfile("standard")}
                        >Switch to Standard fees</Button
                      >
                    </div>
                  {/if}
                  {#if $lifecycle.status === "failure" && $lifecycle.offerStaleRetry}
                    <div>
                      <Button kind="secondary" on:click={() => analyse(false, true)}
                        >Allow stale history for this analysis</Button
                      >
                    </div>
                  {/if}
                {/if}
                {#if $lifecycle.status === "success"}
                  <AnalysisResults
                    result={$lifecycle.analysis}
                    onSwitchToStandard={() => setFeeProfile("standard")}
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
