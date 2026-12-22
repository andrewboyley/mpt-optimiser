<script lang="ts">
  import {
    Accordion,
    AccordionItem,
    Button,
    Content,
    FileUploaderButton,
    Header,
    HeaderActionLink,
    HeaderUtilities,
    InlineLoading,
    InlineNotification,
    Select,
    Toggle,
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
  import { isTicker, normaliseTicker } from "./market/profile";
  import type { Portfolio } from "./analysis";
  import { createAnalysisLifecycle } from "./analysis-lifecycle";
  import {
    PortfolioSession,
    PortfolioStorage,
    type EditResult,
    LEGACY_RESET_PROMPT,
    browserStorage,
    editField,
    type EditableField,
    emptyPortfolio,
    holdingsCsv,
    parseHoldingsCsv,
    AMOUNT_HINT,
    parseAmount,
    parseDecimal,
  } from "./portfolio";
  import Help from "./components/Help.svelte";
  import GithubIcon from "./components/GithubIcon.svelte";
  import AnalysisResults from "./components/AnalysisResults.svelte";
  import FeeAssumptions from "./components/FeeAssumptions.svelte";
  import HoldingsTable from "./components/HoldingsTable.svelte";
  import UndoNotice from "./components/UndoNotice.svelte";
  import NumberField from "./components/NumberField.svelte";
  const session = new PortfolioSession(new PortfolioStorage(browserStorage()));
  let storageError = "";
  let message = "";
  let inputErrors: Record<string, string> = {};
  let portfolio = emptyPortfolio();
  let ticker = "";
  let valueText = "";
  let valueError = "";
  let tickerError = "";
  let unsaved = false;
  const lifecycle = createAnalysisLifecycle(getHistory);
  let lookbackYears: LookbackYears = 3;
  let importFiles: File[] = [];
  let feesOpen = false;
  let allowConversion = false;
  let conversionFeeText = "0";
  let conversionFeeError = "";
  let tradesHeading: HTMLElement | undefined;
  let focusedAnalysis: unknown;
  let removed: { holding: Portfolio["holdings"][number]; index: number } | undefined;

  function publish() {
    window.dispatchEvent(
      new CustomEvent("portfoliochange", { detail: structuredClone(portfolio) }),
    );
  }
  /** Mirrors a session edit into the page; returns false when nothing was saved. */
  function applied(result: EditResult) {
    portfolio = session.portfolio;
    removed = session.removed;
    if (
      result.status === "invalid" ||
      result.status === "declined" ||
      result.status === "read-only"
    )
      return false;
    lifecycle.reset();
    publish();
    unsaved = result.status === "failed";
    message = unsaved ? "Unable to save in this browser. Your changes may be lost on reload." : "";
    return true;
  }
  function initialize() {
    session.load(() => confirm(LEGACY_RESET_PROMPT));
    portfolio = session.portfolio;
    storageError = session.readOnlyReason;
    if (!storageError) publish();
  }
  let helpOpen = false;
  const homeTitle = document.title;
  let helpHeading: HTMLElement | undefined;
  let workspaceScroll = 0;
  async function syncRoute() {
    const wasOpen = helpOpen;
    helpOpen = location.hash === "#/help";
    document.title = helpOpen ? "Help - MPT Optimiser" : homeTitle;
    if (helpOpen === wasOpen) return;
    if (helpOpen) workspaceScroll = window.scrollY;
    await tick();
    await tick();
    if (helpOpen) {
      helpHeading?.focus();
      window.scrollTo(0, 0);
    } else {
      window.scrollTo(0, workspaceScroll);
      document.getElementById("help-link")?.focus({ preventScroll: true });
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
    const symbol = normaliseTicker(market, ticker);
    const amount = parseAmount(valueText);
    tickerError = isTicker(market, symbol)
      ? ""
      : `Enter a valid ${market.name} ticker, like STX40.`;
    valueError = amount === undefined ? AMOUNT_HINT : "";
    if (tickerError || amount === undefined) {
      document.getElementById(tickerError ? "holding-ticker" : "holding-value")?.focus();
      return;
    }
    const result = session.add(ticker, amount, (held) =>
      confirm(`Replace the ${held} holding value?`),
    );
    if (result.status === "invalid") message = result.message;
    if (!applied(result)) return;
    ticker = "";
    valueText = "";
  }
  function updateHoldingValue(symbol: string, amount: number | null) {
    return applied(session.updateValue(symbol, amount));
  }
  async function removeHoldingRow(symbol: string) {
    if (!applied(session.remove(symbol))) return;
    // Focus the Undo button so one more Enter cannot remove the next row.
    await tick();
    document.getElementById("undo-remove")?.focus();
  }
  async function undoRemove() {
    const restored = session.removed?.holding.ticker;
    const result = session.undo();
    if (!result) return;
    applied(result);
    await tick();
    document.getElementById(`edit-button-${restored}`)?.focus();
  }
  function updateField(input: HTMLInputElement, field: EditableField) {
    const result = session.edit(field, { text: input.value });
    inputErrors = { ...inputErrors, [field]: result.status === "invalid" ? result.message : "" };
    applied(result);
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
    const invalid = firstInvalidVisibleInput();
    if (invalid) {
      feesOpen ||= invalid !== "cash-to-invest";
      lifecycle.reset();
      await tick();
      document.getElementById(invalid)?.focus();
      return;
    }
    if (allowConversion && conversionFee === undefined) {
      conversionFeeError = "Enter a fee between 0 and 100, like 0.5.";
      await tick();
      document.getElementById("conversion-fee")?.focus();
      return;
    }
    lifecycle.analyse(portfolio, {
      lookbackYears,
      refresh,
      allowStale,
      allowConversion,
      conversionFeePercent: allowConversion ? conversionFee : 0,
    });
  }
  $: conversionFee = (() => {
    const fee = parseDecimal(conversionFeeText, 4);
    return fee !== undefined && fee <= 100 ? fee : undefined;
  })();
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
      applied(session.replaceAll(parsed.value));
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
  let analysisError: HTMLElement | undefined;
  let failedRun: unknown;
  $: if ($lifecycle.status === "failure" && $lifecycle !== failedRun) {
    failedRun = $lifecycle;
    tick().then(() => analysisError?.focus());
  }
  $: csv = holdingsCsv(portfolio.holdings);
  $: messageKind = (message === "Holdings imported." ? "success" : "error") as "success" | "error";
</script>

<Header platformName="MPT Optimiser" href="/" uiShellAriaLabel="MPT Optimiser">
  <svelte:fragment slot="skipToContent"><SkipToContent /></svelte:fragment>
  <HeaderUtilities>
    <a
      id="help-link"
      class="bx--header__menu-item help-link"
      href="#/help"
      aria-current={helpOpen ? "page" : undefined}>Help</a
    >
    <HeaderActionLink
      href="https://github.com/andrewboyley/mpt-optimiser"
      aria-label="Source code on GitHub"
      title="Source code on GitHub"
      icon={GithubIcon}
    />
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
                    <TextInput
                      id="holding-ticker"
                      labelText="Ticker"
                      invalid={!!tickerError}
                      invalidText={tickerError}
                      bind:value={ticker}
                      on:input={() => (tickerError = "")}
                    />
                    <TextInput
                      id="holding-value"
                      labelText="Value ({market.currency})"
                      inputmode="decimal"
                      autocomplete="off"
                      invalid={!!valueError}
                      invalidText={valueError}
                      bind:value={valueText}
                      on:input={() => (valueError = "")}
                    />
                    <Button type="submit" icon={Add}>Add holding</Button>
                  </form>
                  <HoldingsTable
                    holdings={portfolio.holdings}
                    currency={market.currency}
                    onUpdate={updateHoldingValue}
                    onRemove={removeHoldingRow}
                    onClear={() => {
                      applied(session.clear());
                    }}
                  />
                  {#if removed}
                    {#key removed}
                      <UndoNotice
                        message="Removed {removed.holding.ticker}."
                        onUndo={undoRemove}
                        onClose={() => {
                          session.dismissUndo();
                          removed = undefined;
                        }}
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
                onInput={(input) => updateField(input, "cashToInvest")}
              />
              <Accordion>
                <AccordionItem bind:open={feesOpen} title="Fees">
                  <Stack gap={6}>
                    <FeeAssumptions fees={portfolio} errors={inputErrors} onInput={updateField} />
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
                <Toggle
                  id="allow-conversion"
                  labelText="Allow currency conversion"
                  labelA="Off"
                  labelB="On"
                  bind:toggled={allowConversion}
                  on:toggle={() => {
                    conversionFeeError = "";
                    lifecycle.reset();
                  }}
                />
                {#if allowConversion}
                  <TextInput
                    id="conversion-fee"
                    labelText="Conversion fee (%)"
                    inputmode="decimal"
                    autocomplete="off"
                    invalid={!!conversionFeeError}
                    invalidText={conversionFeeError}
                    bind:value={conversionFeeText}
                    on:input={() => {
                      conversionFeeError = "";
                      lifecycle.reset();
                    }}
                  />
                {/if}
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
                {#if !portfolio.holdings.length}
                  <p class="bx--type-helper-text-01 secondary">Add a holding to analyse.</p>
                {/if}
                {#if $lifecycle.status === "running"}
                  <InlineLoading
                    description="Fetching market history and calculating local estimates…"
                  />
                {/if}
                {#if $lifecycle.status === "failure"}
                  <div id="analysis-error" tabindex="-1" bind:this={analysisError}>
                    <InlineNotification
                      role={$lifecycle.offerStaleRetry ? "status" : "alert"}
                      hideCloseButton
                      lowContrast
                      kind={$lifecycle.offerStaleRetry ? "warning" : "error"}
                      title={$lifecycle.offerStaleRetry ? "Stale history:" : "Analysis stopped:"}
                      subtitle={$lifecycle.message}
                    />
                  </div>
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
  <footer class="site-footer">
    Made by <a href="https://andrewboyley.co.za">Andrew Boyley</a>
  </footer>
</Content>
