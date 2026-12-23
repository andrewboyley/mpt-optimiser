<script lang="ts">
  import {
    AccordionItem,
    Accordion,
    Button,
    FormGroup,
    InlineNotification,
    TextInput,
  } from "carbon-components-svelte";
  import Add from "carbon-components-svelte/src/icons/Add.svelte";
  import Close from "carbon-components-svelte/src/icons/Close.svelte";
  import ChevronDown from "carbon-components-svelte/src/icons/ChevronDown.svelte";
  import Edit from "carbon-components-svelte/src/icons/Edit.svelte";
  import { tick } from "svelte";
  import { formatMoney, walletLabel } from "../format";
  import { AMOUNT_HINT, parseAmount, type FeeField, type Wallet } from "../portfolio";
  import { noCashNote } from "../trade-review";
  import { isSymbol, normaliseSymbol } from "../market/symbol";
  import HoldingsTable from "./HoldingsTable.svelte";
  import NumberField from "./NumberField.svelte";
  import TickerSearch from "./TickerSearch.svelte";
  import UndoNotice from "./UndoNotice.svelte";

  export let wallet: Wallet;
  export let errors: Record<string, string>;
  /** A symbol refused here for trading in another currency, with the wallet that could take it. */
  export let mismatch: { symbol: string; currency: string } | undefined = undefined;
  export let target: Wallet | undefined = undefined;
  export let canRemove: boolean;
  export let collapsed = false;
  export let onToggle: (id: string) => void;

  export let adding = false;
  export let onField: (
    input: HTMLInputElement,
    field: "walletAmount" | FeeField,
    id: string,
  ) => void;
  /** Return the refusal message, or "" when saved. */
  export let onRename: (id: string, name: string) => string;
  export let onRemove: (id: string) => string;
  export let onUpdate: (id: string, ticker: string, value: number | null) => boolean;
  export let onDelete: (id: string, ticker: string) => void;
  /** Resolves true when the holding was added, or the refusal text for the Symbol field. */
  export let onAdd: (id: string, symbol: string, amount: number) => Promise<boolean | string>;
  /** The holding just removed from this wallet, while its undo is offered. */
  export let undo: { holding: { ticker: string } } | undefined = undefined;
  export let onUndo: () => void;
  export let onCloseUndo: (walletId: string, hadFocus: boolean) => void;
  export let onMove: () => void;
  export let onDismiss: () => void;

  let ticker = "";
  let valueText = "";
  let tickerError = "";
  let valueError = "";
  let nameText = wallet.name;
  let nameError = "";
  let renaming = false;
  let nameInput: HTMLInputElement | null = null;
  let feesOpen = false;
  let removeError = "";
  // A new symbol clears the last refusal; the message set after a failed add stays until then.
  let shownTicker = ticker;
  $: if (ticker !== shownTicker) {
    shownTicker = ticker;
    tickerError = "";
  }
  // Follows the saved name unless the user is mid-edit with a refused one.
  $: if (!nameError) nameText = wallet.name;

  const fees: { field: FeeField; label: (c: string) => string }[] = [
    { field: "buyFee", label: () => "Buy fee (%)" },
    { field: "buyMinimum", label: (c) => `Buy minimum fee (${c})` },
    { field: "sellFee", label: () => "Sell fee (%)" },
    { field: "sellMinimum", label: (c) => `Sell minimum fee (${c})` },
  ];

  // A refused fee must be visible, so App can focus it.
  $: if (fees.some(({ field }) => errors[`${field}-${wallet.id}`])) feesOpen = true;
  $: invested = wallet.holdings.reduce((sum, h) => sum + h.value, 0);
  $: count = wallet.holdings.length;
  $: noCash = count > 0 && wallet.amount === 0;
  const feeSummary = (w: Wallet) => {
    const f = w.fees;
    if (!f.buyFee && !f.buyMinimum && !f.sellFee && !f.sellMinimum) return "Fees: none";
    const side = (rate: number, min: number) => `${rate}% (min ${w.currency} ${min})`;
    return `Fees: buy ${side(f.buyFee, f.buyMinimum)}, sell ${side(f.sellFee, f.sellMinimum)}`;
  };

  async function startRename() {
    renaming = true;
    nameError = "";
    await tick();
    nameInput?.focus();
  }
  async function stopRename(restoreFocus: boolean) {
    renaming = false;
    nameError = "";
    nameText = wallet.name;
    if (!restoreFocus) return;
    await tick();
    document.getElementById(`rename-${wallet.id}`)?.focus();
  }
  function rename(viaKeyboard = false) {
    if (!renaming) return;
    if (nameText === wallet.name) return stopRename(viaKeyboard);
    nameError = onRename(wallet.id, nameText);
    if (!nameError) stopRename(viaKeyboard);
  }
  function nameKey(event: KeyboardEvent) {
    if (event.key === "Enter") {
      event.preventDefault();
      rename(true);
    } else if (event.key === "Escape") stopRename(true);
  }
  function remove() {
    removeError = onRemove(wallet.id);
  }
  async function add() {
    const symbol = normaliseSymbol(ticker);
    const amount = parseAmount(valueText);
    tickerError = isSymbol(symbol) ? "" : "Enter a symbol, like AAPL, VOD.L or BTC-USD.";
    valueError = amount === undefined ? AMOUNT_HINT : "";
    if (tickerError || amount === undefined) {
      document.getElementById(tickerError ? `ticker-${wallet.id}` : `value-${wallet.id}`)?.focus();
      return;
    }
    const result = await onAdd(wallet.id, ticker, amount);
    if (result === true) ticker = valueText = "";
    else if (typeof result === "string") {
      tickerError = result;
      document.getElementById(`ticker-${wallet.id}`)?.focus();
    }
  }
</script>

<section class="card" aria-labelledby="card-heading-{wallet.id}">
  <div class="head">
    <h3 id="card-heading-{wallet.id}" class="bx--type-heading-02" tabindex="-1">
      <button
        type="button"
        class="toggle"
        aria-expanded={!collapsed}
        aria-controls="card-body-{wallet.id}"
        onclick={() => onToggle(wallet.id)}
      >
        <span class="chevron" class:open={!collapsed}><ChevronDown aria-hidden="true" /></span>
        {walletLabel(wallet.name, wallet.currency)}
      </button>
    </h3>
    <div class="head-actions">
      <Button
        kind="ghost"
        size="field"
        class="head-action"
        icon={Edit}
        id="rename-{wallet.id}"
        iconDescription="Edit name of {wallet.name} wallet"
        tooltipPosition="bottom"
        tooltipAlignment="end"
        on:click={startRename}
      />
      <Button
        kind="ghost"
        size="field"
        class="head-action"
        icon={Close}
        iconDescription={canRemove
          ? `Remove ${wallet.name} wallet`
          : `${wallet.name} wallet stays while it has holdings or is the last wallet`}
        tooltipPosition="bottom"
        tooltipAlignment="end"
        disabled={!canRemove}
        on:click={remove}
      />
    </div>
  </div>
  {#if renaming}
    <div class="rename">
      <TextInput
        id="name-{wallet.id}"
        labelText="Wallet name"
        autocomplete="off"
        invalid={!!nameError}
        invalidText={nameError}
        bind:value={nameText}
        bind:ref={nameInput}
        on:input={() => (nameError = "")}
        on:keydown={nameKey}
        on:blur={() => rename()}
      />
    </div>
  {/if}
  {#if collapsed}
    <p class="bx--type-body-01 summary">
      {formatMoney(wallet.amount, wallet.currency)} cash · {count}
      {count === 1 ? "holding" : "holdings"} · {formatMoney(invested, wallet.currency)} invested
    </p>
    {#if noCash}<p class="bx--type-helper-text-01 summary">{noCashNote}</p>{/if}
  {/if}
  <div id="card-body-{wallet.id}" hidden={collapsed}>
    {#if removeError}
      <InlineNotification
        role="alert"
        hideCloseButton
        lowContrast
        kind="error"
        title="Wallet:"
        subtitle={removeError}
      />
    {/if}
    <FormGroup legendText="Cash and fees" class="visually-hidden-legend">
      <div class="cash">
        <NumberField
          id="walletAmount-{wallet.id}"
          labelText="Cash to invest ({wallet.currency})"
          value={wallet.amount}
          helperText={noCash && !collapsed ? noCashNote : ""}
          invalidText={errors[`walletAmount-${wallet.id}`] ?? ""}
          onInput={(input) => onField(input, "walletAmount", wallet.id)}
        />
      </div>
      <Accordion class="fees">
        <AccordionItem lazy id="fees-{wallet.id}" title={feeSummary(wallet)} bind:open={feesOpen}>
          <div class="grid">
            {#each fees as { field, label } (field)}
              <NumberField
                id="{field}-{wallet.id}"
                labelText={label(wallet.currency)}
                value={wallet.fees[field]}
                invalidText={errors[`${field}-${wallet.id}`] ?? ""}
                onInput={(input) => onField(input, field, wallet.id)}
              />
            {/each}
          </div>
        </AccordionItem>
      </Accordion>
    </FormGroup>
    <h4 class="bx--type-heading-01 holdings-heading">Holdings</h4>
    <HoldingsTable
      walletId={wallet.id}
      walletName={wallet.name}
      holdings={wallet.holdings}
      onUpdate={(symbol, value) => onUpdate(wallet.id, symbol, value)}
      onRemove={(symbol) => onDelete(wallet.id, symbol)}
    />
    {#if undo}
      {#key undo}
        <UndoNotice
          message="Removed {undo.holding.ticker} from {wallet.name}."
          {onUndo}
          onClose={(hadFocus) => onCloseUndo(wallet.id, hadFocus)}
        />
      {/key}
    {/if}
    <form
      class="holding-form"
      onsubmit={(event) => {
        event.preventDefault();
        add();
      }}
    >
      <TickerSearch
        id="ticker-{wallet.id}"
        invalid={!!tickerError}
        invalidText={tickerError}
        bind:value={ticker}
      />
      <TextInput
        id="value-{wallet.id}"
        labelText="Amount held ({wallet.currency})"
        inputmode="decimal"
        autocomplete="off"
        invalid={!!valueError}
        invalidText={valueError}
        bind:value={valueText}
        on:input={() => (valueError = "")}
      />
      <Button type="submit" icon={Add} disabled={adding}>Add holding</Button>
    </form>
    {#if mismatch}
      <InlineNotification
        role="alert"
        lowContrast
        kind="error"
        title="Wrong currency:"
        subtitle="{mismatch.symbol} trades in {mismatch.currency}. Add it to a {mismatch.currency} wallet."
        on:close={onDismiss}
      />
      <Button kind="tertiary" class="move" on:click={onMove}>
        {target
          ? `Add ${mismatch.symbol} to ${target.name}`
          : `Create a ${mismatch.currency} wallet and add ${mismatch.symbol}`}
      </Button>
    {/if}
  </div>
</section>

<style>
  .card {
    background: var(--cds-layer);
    border: 1px solid var(--cds-border-subtle);
    padding: var(--cds-spacing-05);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--cds-spacing-03);
    margin-block-end: var(--cds-spacing-04);
  }
  h3 {
    margin: 0;
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }
  .toggle {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--cds-spacing-03);
    min-block-size: 2.75rem;
    cursor: pointer;
  }
  .toggle:focus-visible {
    outline: 2px solid var(--cds-focus);
    outline-offset: -2px;
  }
  .chevron {
    display: inline-flex;
    transform: rotate(-90deg);
  }
  .chevron.open {
    transform: none;
  }
  .summary {
    margin: 0;
    color: var(--cds-text-secondary);
  }
  .head-actions {
    display: flex;
    flex: none;
  }
  .rename {
    margin-block-end: var(--cds-spacing-04);
  }
  .cash {
    margin-block-end: var(--cds-spacing-03);
  }
  .card :global(.fees) {
    inline-size: 100%;
  }
  .card :global(.fees .bx--accordion__heading) {
    min-block-size: 2.75rem;
    block-size: auto;
    padding-block: var(--cds-spacing-03);
  }
  .card :global(.fees .bx--accordion__title) {
    overflow-wrap: anywhere;
  }
  .head :global(.head-action.bx--btn--icon-only) {
    inline-size: 2.75rem;
    block-size: 2.75rem;
    min-block-size: 2.75rem;
    padding: 0;
    justify-content: center;
    flex: none;
  }
  /* WCAG 2.5.8 AAA target size; Carbon's default text field is 40px. */
  .card :global(.bx--text-input) {
    min-block-size: 2.75rem;
  }
  .grid {
    display: grid;
    gap: var(--cds-spacing-05);
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  }
  .card :global(.visually-hidden-legend > legend) {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .holdings-heading {
    margin: var(--cds-spacing-05) 0 var(--cds-spacing-03);
  }
  .holding-form {
    margin-block-start: var(--cds-spacing-04);
  }
  .card :global(.move) {
    margin-block-start: var(--cds-spacing-04);
    max-inline-size: 100%;
  }
</style>
