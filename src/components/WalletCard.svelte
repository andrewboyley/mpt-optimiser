<script lang="ts">
  import { Button, FormGroup, InlineNotification, TextInput } from "carbon-components-svelte";
  import Add from "carbon-components-svelte/src/icons/Add.svelte";
  import Close from "carbon-components-svelte/src/icons/Close.svelte";
  import { walletLabel } from "../format";
  import { AMOUNT_HINT, parseAmount, type FeeField, type Wallet } from "../portfolio";
  import { isSymbol, normaliseSymbol } from "../market/symbol";
  import HoldingsTable from "./HoldingsTable.svelte";
  import NumberField from "./NumberField.svelte";
  import TickerSearch from "./TickerSearch.svelte";

  export let wallet: Wallet;
  export let errors: Record<string, string>;
  /** A symbol refused here for trading in another currency, with the wallet that could take it. */
  export let mismatch: { symbol: string; currency: string } | undefined = undefined;
  export let target: Wallet | undefined = undefined;
  export let canRemove: boolean;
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
  /** Resolves true when the holding was added. */
  export let onAdd: (id: string, symbol: string, amount: number) => Promise<boolean>;
  export let onMove: () => void;
  export let onDismiss: () => void;

  let ticker = "";
  let valueText = "";
  let tickerError = "";
  let valueError = "";
  let nameText = wallet.name;
  let nameError = "";
  let removeError = "";
  $: if (ticker !== undefined) tickerError = "";
  // Follows the saved name unless the user is mid-edit with a refused one.
  $: if (!nameError) nameText = wallet.name;

  const fees: { field: FeeField; label: (c: string) => string }[] = [
    { field: "buyFee", label: () => "Buy fee (%)" },
    { field: "buyMinimum", label: (c) => `Buy minimum fee (${c})` },
    { field: "sellFee", label: () => "Sell fee (%)" },
    { field: "sellMinimum", label: (c) => `Sell minimum fee (${c})` },
  ];

  function rename() {
    nameError = onRename(wallet.id, nameText);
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
    if (await onAdd(wallet.id, ticker, amount)) ticker = valueText = "";
  }
</script>

<section class="card" aria-labelledby="card-heading-{wallet.id}">
  <div class="head">
    <h3 id="card-heading-{wallet.id}" class="bx--type-heading-02" tabindex="-1">
      {walletLabel(wallet.name, wallet.currency)}
    </h3>
    <Button
      kind="ghost"
      size="field"
      class="wallet-remove"
      icon={Close}
      iconDescription={canRemove
        ? `Remove ${wallet.name} wallet`
        : `${wallet.name} wallet stays while it has holdings or is the last wallet`}
      tooltipPosition="left"
      disabled={!canRemove}
      on:click={remove}
    />
  </div>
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
  <FormGroup legendText="Cash and fees">
    <div class="grid">
      <TextInput
        id="name-{wallet.id}"
        labelText="Wallet name"
        autocomplete="off"
        invalid={!!nameError}
        invalidText={nameError}
        bind:value={nameText}
        on:input={() => (nameError = "")}
        on:change={rename}
      />
      <NumberField
        id="walletAmount-{wallet.id}"
        labelText="Cash to invest ({wallet.currency})"
        value={wallet.amount}
        invalidText={errors[`walletAmount-${wallet.id}`] ?? ""}
        onInput={(input) => onField(input, "walletAmount", wallet.id)}
      />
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
  </FormGroup>
  <h4 class="bx--type-heading-01 holdings-heading">Holdings</h4>
  <HoldingsTable
    walletId={wallet.id}
    walletName={wallet.name}
    holdings={wallet.holdings}
    onUpdate={(symbol, value) => onUpdate(wallet.id, symbol, value)}
    onRemove={(symbol) => onDelete(wallet.id, symbol)}
  />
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
      labelText="Value"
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
  .head :global(.wallet-remove.bx--btn--icon-only) {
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
