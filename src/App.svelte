<script lang="ts">
  import {
    Accordion,
    AccordionItem,
    Button,
    Content,
    FileUploaderButton,
    Header,
    HeaderUtilities,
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
    removeHolding,
    replaceHoldings,
    restoreHolding,
    setCashToInvest,
    updateHolding,
  } from "./portfolio";
  import Help from "./components/Help.svelte";
  import AnalysisResults from "./components/AnalysisResults.svelte";
  import FeeAssumptions from "./components/FeeAssumptions.svelte";
  import HoldingsTable from "./components/HoldingsTable.svelte";
  import UndoNotice from "./components/UndoNotice.svelte";
  import NumberField from "./components/NumberField.svelte";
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
  let feesOpen = false;
  let tradesHeading: HTMLElement | undefined;
  let focusedAnalysis: unknown;
  let removed: { holding: Portfolio["holdings"][number]; index: number } | undefined;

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
  let helpOpen = false;
  let helpHeading: HTMLElement | undefined;
  async function syncRoute() {
    helpOpen = location.hash === "#/help";
    document.title = helpOpen ? "Help - MPT Optimiser" : "MPT Optimiser";
    if (helpOpen) {
      await tick();
      await tick();
      helpHeading?.focus();
      window.scrollTo(0, 0);
    }
  }
  onMount(() => {
    initialize();
    syncRoute();
    const route = () => syncRoute();
    window.addEventListener("hashchange", route);
    const warn = (event: BeforeUnloadEvent) => {
      if (unsaved) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("hashchange", route);
    };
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
  function updateHoldingValue(symbol: string, amount: number | null) {
    const updated = updateHolding(portfolio, symbol, amount);
    if (!updated.ok) return false;
    portfolio = updated.value;
    save();
    return true;
  }
  function removeHoldingRow(symbol: string) {
    const index = portfolio.holdings.findIndex((h) => h.ticker === symbol);
    const next = removeHolding(portfolio, symbol);
    if (!next.ok) return;
    removed = { holding: portfolio.holdings[index], index };
    portfolio = next.value;
    save();
  }
  function undoRemove() {
    if (!removed) return;
    portfolio = restoreHolding(portfolio, removed.holding, removed.index);
    removed = undefined;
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
  /** Inputs in page order. */
  function firstInvalidVisibleInput() {
    const visible = [["cashToInvest", "cash-to-invest"], ...Object.entries(feeFieldIds)];
    return visible.find(([field]) => inputErrors[field])?.[1];
  }
  async function analyse(refresh = false, allowStale = false) {
    if (
      Object.keys(feeFieldIds).some((f) => portfolio[f as keyof typeof feeFieldIds] === undefined)
    )
      feesOpen = true;
    const invalid = firstInvalidVisibleInput();
    if (invalid) {
      feesOpen ||= invalid !== "cash-to-invest";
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
  $: if ($lifecycle.status === "success" && $lifecycle.analysis !== focusedAnalysis) {
    focusedAnalysis = $lifecycle.analysis;
    tick().then(() => {
      tradesHeading?.focus();
      tradesHeading?.scrollIntoView({ block: "start" });
    });
  }
  $: csv = holdingsCsv(portfolio.holdings);
  $: messageKind = (message === "Holdings imported." ? "success" : "error") as "success" | "error";
</script>

<Header platformName="MPT Optimiser" href="/" uiShellAriaLabel="MPT Optimiser">
  <svelte:fragment slot="skipToContent"><SkipToContent /></svelte:fragment>
  <HeaderUtilities>
    <a
      class="bx--header__menu-item help-link"
      href="#/help"
      aria-current={helpOpen ? "page" : undefined}>Help</a
    >
  </HeaderUtilities>
</Header>
<Content>
  {#if helpOpen}<Help bind:h1={helpHeading} />{/if}
  <div class="workspace" hidden={helpOpen}>
    <Stack gap={5}>
      <h1 class="bx--type-heading-05">Rebalance a {market.name} portfolio</h1>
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
              <section aria-labelledby="holdings-heading">
                <Stack gap={5}>
                  <h2 id="holdings-heading" class="bx--type-heading-03">Holdings</h2>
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
                  <HoldingsTable
                    holdings={portfolio.holdings}
                    currency={market.currency}
                    onUpdate={updateHoldingValue}
                    onRemove={removeHoldingRow}
                    onClear={() => {
                      removed = undefined;
                      portfolio = replaceHoldings(portfolio, []);
                      save();
                    }}
                  />
                  {#if removed}
                    {#key removed}
                      <UndoNotice
                        message="Removed {removed.holding.ticker}."
                        onUndo={undoRemove}
                        onClose={() => (removed = undefined)}
                      />
                    {/key}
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
                  </div>
                </Stack>
              </section>
              <NumberField
                id="cash-to-invest"
                labelText="Cash to invest ({market.currency})"
                value={portfolio.cashToInvest}
                invalidText={inputErrors.cashToInvest ?? ""}
                onInput={updateCashToInvest}
              />
              <Accordion>
                <AccordionItem bind:open={feesOpen} title="Fees">
                  <Stack gap={6}>
                    <FeeAssumptions
                      fees={portfolio}
                      errors={inputErrors}
                      onInput={updateOptional}
                    />
                  </Stack>
                </AccordionItem>
              </Accordion>
            </Stack>
          </Tile>
          <Tile>
            <section aria-labelledby="analysis-heading">
              <Stack gap={5}>
                <h2 id="analysis-heading" class="bx--type-heading-03">Analyse</h2>
                <Select
                  id="analysis-window"
                  labelText="Analysis window"
                  selected={lookbackYears}
                  on:update={updateLookback}
                >
                  <SelectItem value={3} text="3 years" />
                  <SelectItem value={1} text="1 year" />
                </Select>
                <div class="button-row">
                  <Button disabled={!portfolio.holdings.length} on:click={() => analyse()}
                    >Analyse portfolio</Button
                  >
                  <Button
                    kind="ghost"
                    disabled={!portfolio.holdings.length}
                    on:click={() => analyse(true)}>Refresh prices</Button
                  >
                </div>
                {#if $lifecycle.status === "running"}
                  <InlineLoading
                    description="Fetching market history and calculating local estimates…"
                  />
                {/if}
                {#if $lifecycle.status === "failure"}
                  <InlineNotification
                    role={$lifecycle.offerStaleRetry ? "status" : "alert"}
                    hideCloseButton
                    lowContrast
                    kind={$lifecycle.offerStaleRetry ? "warning" : "error"}
                    title={$lifecycle.offerStaleRetry ? "Stale history:" : "Analysis stopped:"}
                    subtitle={$lifecycle.message}
                  />
                  {#if $lifecycle.status === "failure" && $lifecycle.offerStaleRetry}
                    <div>
                      <Button kind="secondary" on:click={() => analyse(false, true)}
                        >Allow stale history for this analysis</Button
                      >
                    </div>
                  {/if}
                {/if}
                {#if $lifecycle.status === "success"}
                  <AnalysisResults result={$lifecycle.analysis} bind:tradesHeading />
                {/if}
              </Stack>
            </section>
          </Tile>
        </div>
      </fieldset>
    </Stack>
  </div>
</Content>
