<script lang="ts">
  import { Button, ComboBox, InlineNotification } from "carbon-components-svelte";
  import Add from "carbon-components-svelte/src/icons/Add.svelte";
  import Close from "carbon-components-svelte/src/icons/Close.svelte";
  import type { Holding, Wallet } from "../portfolio";
  import { isCurrency } from "../portfolio";
  import NumberField from "./NumberField.svelte";

  export let wallets: Wallet[];
  export let holdings: Holding[];
  export let errors: Record<string, string>;
  export let onAmount: (input: HTMLInputElement, currency: string) => void;
  /** Return the refusal message, or "" when the change was saved. */
  export let onAdd: (currency: string) => string;
  export let onRemove: (currency: string) => string;

  const names = new Intl.DisplayNames("en", { type: "currency" });
  // Crypto is not an ISO currency, so the browser's list already leaves it out.
  const currencies = Intl.supportedValuesOf("currency").map((id) => ({
    id,
    text: `${id} — ${names.of(id)}`,
  }));
  let chosen = "";
  let value = "";
  let message = "";
  $: held = new Set(holdings.map((h) => h.currency));
  $: items = currencies.filter((c) => !wallets.some((w) => w.currency === c.id));

  function add() {
    const currency = chosen || value.trim().toUpperCase();
    message = isCurrency(currency) ? onAdd(currency) : `${value.trim() || "That"} is not a currency.`;
    if (!message) chosen = value = "";
  }
  const remove = (currency: string) => (message = onRemove(currency));
</script>

<section aria-labelledby="wallets-heading">
  <h2 id="wallets-heading" class="bx--type-heading-03">Wallets</h2>
  <ul class="wallets">
    {#each wallets as wallet (wallet.currency)}
      <li>
        <NumberField
          id="wallet-{wallet.currency}"
          labelText="{wallet.currency} wallet"
          value={wallet.amount}
          invalidText={errors[`walletAmount-${wallet.currency}`] ?? ""}
          onInput={(input) => onAmount(input, wallet.currency)}
        />
        <Button
          kind="ghost"
          size="field"
          class="wallet-remove"
          icon={Close}
          iconDescription={held.has(wallet.currency)
            ? `${wallet.currency} wallet stays while ${wallet.currency} is held`
            : `Remove ${wallet.currency} wallet`}
          tooltipPosition="left"
          disabled={held.has(wallet.currency) || wallets.length === 1}
          on:click={() => remove(wallet.currency)}
        />
      </li>
    {/each}
  </ul>
  <div class="add-wallet">
    <ComboBox
      id="new-wallet"
      labelText="Add a wallet"
      placeholder="Currency, like USD"
      {items}
      shouldFilterItem={(item, input) => item.text.toLowerCase().includes(input.toLowerCase())}
      bind:value
      bind:selectedId={chosen}
    />
    <Button kind="tertiary" icon={Add} on:click={add}>Add wallet</Button>
  </div>
  {#if message}
    <InlineNotification
      role="alert"
      hideCloseButton
      lowContrast
      kind="error"
      title="Wallet:"
      subtitle={message}
    />
  {/if}
</section>

<style>
  .wallets {
    list-style: none;
    padding: 0;
    margin: 0 0 var(--cds-spacing-05);
    display: grid;
    gap: var(--cds-spacing-04);
  }
  .wallets li {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: end;
    gap: var(--cds-spacing-03);
  }
  .wallets :global(.wallet-remove.bx--btn--icon-only) {
    inline-size: 2.75rem;
    block-size: 2.75rem;
    min-block-size: 2.75rem;
    padding: 0;
    justify-content: center;
  }
  .add-wallet {
    display: grid;
    gap: var(--cds-spacing-04);
    grid-template-columns: 1fr;
    align-items: end;
  }
  @media (min-width: 42rem) {
    .add-wallet {
      grid-template-columns: 1fr auto;
    }
  }
</style>
