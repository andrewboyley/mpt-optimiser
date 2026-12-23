<script lang="ts">
  import {
    Button,
    Content,
    FileUploaderButton,
    Header,
    HeaderActionLink,
    HeaderUtilities,
    InlineLoading,
    InlineNotification,
    Modal,
    Select,
    SelectItem,
    SkipToContent,
    Stack,
    Tile,
  } from "carbon-components-svelte";
  import Add from "carbon-components-svelte/src/icons/Add.svelte";
  import Download from "carbon-components-svelte/src/icons/Download.svelte";
  import { onMount, tick } from "svelte";
  import type { LookbackYears } from "./alignment";
  import { getFx, getHistory } from "./history";
  import type { Portfolio } from "./portfolio";
  import { createAnalysisLifecycle } from "./analysis-lifecycle";
  import {
    PortfolioSession,
    PortfolioStorage,
    type EditResult,
    LEGACY_RESET_PROMPT,
    browserStorage,
    effectiveHomeCurrency,
    type EditableField,
    type FeeField,
    emptyPortfolio,
    freeWalletName,
    holdingCount,
    holdingsCsv,
    type ImportRow,
    parseHoldingsCsv,
    walletForCurrency,
  } from "./portfolio";
  import Help from "./components/Help.svelte";
  import GithubIcon from "./components/GithubIcon.svelte";
  import AnalysisResults from "./components/AnalysisResults.svelte";
  import AddWallet from "./components/AddWallet.svelte";
  import WalletCard from "./components/WalletCard.svelte";
  const session = new PortfolioSession(new PortfolioStorage(browserStorage()));
  let storageError = "";
  let message = "";
  let inputErrors: Record<string, string> = {};
  let portfolio = emptyPortfolio();
  let adding = false;
  /** A symbol refused for its currency, kept with its value so one action can add it elsewhere. */
  let mismatch: { walletId: string; symbol: string; currency: string; amount: number } | undefined;
  let confirmClear = false;
  let pendingImport: ImportRow[] | undefined;
  let confirmImport = false;
  let walletFormOpen = false;
  let messageTitle = "Check your input:";
  let unsaved = false;
  const lifecycle = createAnalysisLifecycle(getHistory, getFx);
  let lookbackYears: LookbackYears = 3;
  let importFiles: File[] = [];
  let tradesHeading: HTMLElement | undefined;
  let focusedAnalysis: unknown;
  let removed:
    | { walletId: string; holding: Portfolio["wallets"][number]["holdings"][number]; index: number }
    | undefined;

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
    lifecycle.invalidate();
    publish();
    unsaved = result.status === "failed";
    message = unsaved ? "Unable to save in this browser. Your changes may be lost on reload." : "";
    messageTitle = "Not saved:";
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
  // Which cards are collapsed, by wallet id. A UI preference, kept apart from the portfolio record.
  const COLLAPSED_KEY = "wallet-collapsed";
  const readCollapsed = (): Record<string, boolean> => {
    try {
      const stored = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? "{}");
      return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
    } catch {
      return {};
    }
  };
  let collapsed: Record<string, boolean> = readCollapsed();
  function setCollapsed(next: Record<string, boolean>) {
    collapsed = next;
    try {
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next));
    } catch {}
  }
  const toggleCard = (id: string) => setCollapsed({ ...collapsed, [id]: !collapsed[id] });
  const expand = (id: string) => collapsed[id] && setCollapsed({ ...collapsed, [id]: false });
  $: allCollapsed = portfolio.wallets.every(({ id }) => collapsed[id]);
  const setAll = (value: boolean) =>
    setCollapsed(Object.fromEntries(portfolio.wallets.map(({ id }) => [id, value])));
  const focusCard = async (id: string) => {
    await tick();
    document.getElementById(`card-heading-${id}`)?.focus();
  };
  async function openWalletForm() {
    walletFormOpen = !walletFormOpen;
    if (!walletFormOpen) return;
    await tick();
    document.getElementById("new-wallet-name")?.focus();
  }
  async function closeUndo(walletId: string, hadFocus: boolean) {
    session.dismissUndo();
    removed = undefined;
    if (hadFocus) await focusCard(walletId);
  }
  const walletOfField = (inputId: string) => inputId.slice(inputId.indexOf("-") + 1);
  /** Resolves true when added, or the refusal text for that card's Symbol field. */
  async function addHolding(walletId: string, symbol: string, amount: number) {
    adding = true;
    const result = await session.add(walletId, symbol, amount, (held) =>
      confirm(`Replace the ${held} holding value?`),
    );
    adding = false;
    mismatch =
      result.status === "invalid" && result.mismatch
        ? { walletId, amount, ...result.mismatch }
        : undefined;
    if (result.status === "invalid" && !result.mismatch) return result.message;
    return applied(result);
  }
  /** Adds the refused symbol to a wallet in its currency: the first one, or a new one named for it. */
  async function moveHolding() {
    if (!mismatch) return;
    const { symbol, currency, amount } = mismatch;
    let target = walletForCurrency(portfolio, currency);
    if (!target) {
      const made = session.addWallet(freeWalletName(portfolio, currency), currency);
      if (!applied(made)) return;
      target = portfolio.wallets[portfolio.wallets.length - 1];
    }
    mismatch = undefined;
    expand(target.id);
    if ((await addHolding(target.id, symbol, amount)) === true) await focusCard(target.id);
  }
  const updateHoldingValue = (walletId: string, symbol: string, amount: number | null) =>
    applied(session.updateValue(walletId, symbol, amount));
  async function removeHoldingRow(walletId: string, symbol: string) {
    if (!applied(session.remove(walletId, symbol))) return;
    // Focus the Undo button so one more Enter cannot remove the next row.
    await tick();
    document.getElementById("undo-remove")?.focus();
  }
  async function undoRemove() {
    const restored = session.removed;
    const result = session.undo();
    if (!result) return;
    applied(result);
    await tick();
    if (restored)
      document
        .getElementById(`edit-button-${restored.walletId}-${restored.holding.ticker}`)
        ?.focus();
  }
  /** Errors and input ids are keyed `field-walletId`. */
  function updateField(input: HTMLInputElement, field: EditableField, id: string) {
    const result = session.edit(field, { text: input.value }, id);
    inputErrors = {
      ...inputErrors,
      [`${field}-${id}`]: result.status === "invalid" ? result.message : "",
    };
    applied(result);
  }
  /** Runs a wallet change; returns the refusal message, or "" when it was saved. */
  const walletChange = (result: EditResult) => {
    applied(result);
    return result.status === "invalid" ? result.message : "";
  };
  function addWalletCard(name: string, currency: string) {
    const refusal = walletChange(session.addWallet(name, currency));
    if (!refusal) {
      walletFormOpen = false;
      focusCard(portfolio.wallets[portfolio.wallets.length - 1].id);
    }
    return refusal;
  }
  function firstInvalidVisibleInput() {
    for (const { id } of portfolio.wallets)
      for (const field of ["walletAmount", "buyFee", "buyMinimum", "sellFee", "sellMinimum"])
        if (inputErrors[`${field}-${id}`]) return `${field}-${id}`;
  }
  async function analyse(refresh = false, allowStale = false) {
    const invalid = firstInvalidVisibleInput();
    if (invalid) {
      lifecycle.invalidate();
      expand(walletOfField(invalid));
      await tick();
      await tick();
      document.getElementById(invalid)?.focus();
      return;
    }
    lifecycle.analyse(portfolio, {
      lookbackYears,
      refresh,
      allowStale,
      homeCurrency: measureIn,
    });
  }
  function updateMeasure(event: CustomEvent<number | string | null>) {
    applied(session.setHomeCurrency(String(event.detail)));
  }
  function updateLookback(event: CustomEvent<number | string | null>) {
    lookbackYears = Number(event.detail) as LookbackYears;
    lifecycle.invalidate();
  }
  async function importCsv(event: CustomEvent<readonly File[]>) {
    const file = event.detail[0];
    importFiles = [];
    if (!file) return;
    message = "";
    messageTitle = "Couldn't import:";
    try {
      const parsed = parseHoldingsCsv(await file.text());
      if (!parsed.ok) {
        message = parsed.message;
        return;
      }
      pendingImport = parsed.value;
      confirmImport = true;
    } catch (error) {
      message = error instanceof Error ? error.message : "Unable to import CSV.";
    }
  }
  function confirmedImport() {
    confirmImport = false;
    const rows = pendingImport ?? [];
    pendingImport = undefined;
    const result = session.importRows(rows);
    messageTitle = "Couldn't import:";
    if (result.status === "invalid") message = result.message;
    if (applied(result) && !unsaved) {
      const names = portfolio.wallets.filter((w) => w.holdings.length).map((w) => w.name);
      messageKind = "success";
      messageTitle = "Done:";
      message = `Imported ${rows.length} ${rows.length === 1 ? "holding" : "holdings"} into the ${names.join(" and ")} ${names.length === 1 ? "wallet" : "wallets"}.`;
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
  $: measureIn = effectiveHomeCurrency(portfolio);
  $: measureCurrencies = [...new Set(portfolio.wallets.map((w) => w.currency))];
  $: running = $lifecycle.status === "running";
  $: csv = holdingsCsv(portfolio);
  $: holdingTotal = holdingCount(portfolio);
  let messageKind: "success" | "error" = "error";
  $: if (!message) messageKind = "error";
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
      <h1 class="bx--type-heading-05">Rebalance a portfolio</h1>
      {#if !holdingTotal && !helpOpen}
        <section class="intro" data-intro aria-label="How it works">
          <p class="bx--type-body-02">
            See what to buy and sell to bring your holdings back to a lower-risk mix. Holdings stay
            in this browser.
          </p>
          <p class="bx--type-body-01 steps">
            <span>1 Add holdings to a wallet</span> · <span>2 Set cash and fees</span> ·
            <span>3 Analyse</span>
          </p>
          <p class="bx--type-body-01"><a href="#/help">See how it works</a></p>
        </section>
      {/if}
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
          title={messageTitle}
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
              <section aria-labelledby="wallets-heading">
                <Stack gap={5}>
                  <div>
                    <h2 id="wallets-heading" class="bx--type-heading-03">Wallets</h2>
                    <p class="bx--type-helper-text-01 secondary">
                      Each wallet is a separate account. Money stays in the wallet it's in.
                    </p>
                  </div>
                  <div class="portfolio-toolbar" role="group" aria-label="Portfolio actions">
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
                      kind="tertiary"
                      disabled={!holdingTotal}
                      on:click={() => (confirmClear = true)}>Clear all holdings</Button
                    >
                    <Button
                      kind="tertiary"
                      icon={Add}
                      aria-expanded={walletFormOpen}
                      aria-controls="add-wallet-panel"
                      on:click={openWalletForm}>Add a wallet</Button
                    >
                    {#if portfolio.wallets.length > 1}
                      <Button kind="ghost" on:click={() => setAll(!allCollapsed)}
                        >{allCollapsed ? "Expand all" : "Collapse all"}</Button
                      >
                    {/if}
                  </div>
                  <div id="add-wallet-panel" hidden={!walletFormOpen}>
                    {#if walletFormOpen}<AddWallet onAdd={addWalletCard} />{/if}
                  </div>
                  {#each portfolio.wallets as wallet (wallet.id)}
                    <WalletCard
                      {wallet}
                      errors={inputErrors}
                      {adding}
                      mismatch={mismatch?.walletId === wallet.id ? mismatch : undefined}
                      target={mismatch
                        ? walletForCurrency(portfolio, mismatch.currency)
                        : undefined}
                      canRemove={!wallet.holdings.length && portfolio.wallets.length > 1}
                      collapsed={!!collapsed[wallet.id]}
                      onToggle={toggleCard}
                      onField={updateField}
                      onRename={(id, name) => walletChange(session.renameWallet(id, name))}
                      onRemove={(id) => walletChange(session.removeWallet(id))}
                      onUpdate={updateHoldingValue}
                      onDelete={removeHoldingRow}
                      onAdd={addHolding}
                      onMove={moveHolding}
                      onDismiss={() => (mismatch = undefined)}
                      undo={removed?.walletId === wallet.id ? removed : undefined}
                      onUndo={undoRemove}
                      onCloseUndo={closeUndo}
                    />
                  {/each}
                </Stack>
              </section>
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
                <Select
                  id="measure-in"
                  labelText="Measure in"
                  helperText="Changes how risk is measured, not where your money sits."
                  selected={measureIn}
                  on:update={updateMeasure}
                >
                  {#each measureCurrencies as currency (currency)}
                    <SelectItem value={currency} text={currency} />
                  {/each}
                </Select>
                <div class="button-row">
                  <Button class="analyse-inline" disabled={!holdingTotal} on:click={() => analyse()}
                    >Analyse portfolio</Button
                  >
                  <Button kind="ghost" disabled={!holdingTotal} on:click={() => analyse(true)}
                    >Refresh prices</Button
                  >
                </div>
                {#if !holdingTotal}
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
                      title={$lifecycle.offerStaleRetry ? "Old prices:" : "Analysis stopped:"}
                      subtitle={$lifecycle.message}
                    />
                  </div>
                  {#if $lifecycle.status === "failure" && $lifecycle.offerStaleRetry}
                    <div>
                      <Button kind="secondary" on:click={() => analyse(false, true)}
                        >Use old prices anyway</Button
                      >
                    </div>
                  {/if}
                {/if}
                {#if $lifecycle.status === "success"}
                  <div
                    class="results"
                    class:outdated={$lifecycle.outdated}
                    data-results
                    data-outdated={$lifecycle.outdated}
                  >
                    {#if $lifecycle.outdated}
                      <div class="outdated-note" role="status">
                        <p class="bx--type-body-01">
                          Your inputs changed. Analyse again to update.
                        </p>
                        <Button kind="tertiary" on:click={() => analyse()}>Analyse again</Button>
                      </div>
                    {/if}
                    <div class="results-body">
                      <AnalysisResults result={$lifecycle.analysis} bind:tradesHeading />
                    </div>
                  </div>
                {/if}
              </Stack>
            </section>
          </Tile>
        </div>
      </fieldset>
    </Stack>
  </div>
  {#if !helpOpen}
    <div class="analyse-bar">
      <span class="bx--type-body-01"
        >{holdingTotal} {holdingTotal === 1 ? "holding" : "holdings"}</span
      >
      <Button disabled={!holdingTotal || running || !!storageError} on:click={() => analyse()}
        >Analyse portfolio</Button
      >
    </div>
  {/if}
  <footer class="site-footer">
    Made by <a href="https://andrewboyley.co.za">Andrew Boyley</a>
  </footer>
</Content>
<Modal
  danger
  size="xs"
  bind:open={confirmClear}
  modalHeading="Clear all holdings?"
  primaryButtonText="Clear all"
  secondaryButtonText="Cancel"
  on:click:button--secondary={() => (confirmClear = false)}
  on:submit={() => {
    confirmClear = false;
    applied(session.clear());
  }}
>
  <p>Wallets, their cash and fee settings are kept.</p>
</Modal>
<Modal
  size="xs"
  bind:open={confirmImport}
  modalHeading="Replace all holdings?"
  primaryButtonText="Replace"
  secondaryButtonText="Cancel"
  on:click:button--secondary={() => (confirmImport = false)}
  on:close={() => (pendingImport = undefined)}
  on:submit={confirmedImport}
>
  <p>Every wallet's holdings are replaced by the file. Cash and fees are kept.</p>
</Modal>
