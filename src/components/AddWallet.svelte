<script lang="ts">
  import { Button, ComboBox, TextInput } from "carbon-components-svelte";
  import Add from "carbon-components-svelte/src/icons/Add.svelte";

  /** Return the refusal message, or "" when the wallet was saved. */
  export let onAdd: (name: string, currency: string) => string;

  const names = new Intl.DisplayNames("en", { type: "currency" });
  // Crypto is not an ISO currency, so the browser's list already leaves it out.
  const currencies = Intl.supportedValuesOf("currency").map((id) => ({
    id,
    text: `${id} — ${names.of(id)}`,
  }));
  let name = "";
  let chosen = "";
  let value = "";
  let error = "";

  function add() {
    error = chosen ? onAdd(name, chosen) : "Pick a currency from the list.";
    if (!error) name = chosen = value = "";
  }
</script>

<form
  class="add-wallet"
  aria-label="Add a wallet"
  onsubmit={(event) => {
    event.preventDefault();
    add();
  }}
>
  <TextInput
    id="new-wallet-name"
    labelText="New wallet name"
    placeholder="Defaults to the currency, like TFSA"
    autocomplete="off"
    bind:value={name}
    on:input={() => (error = "")}
  />
  <ComboBox
    id="new-wallet"
    labelText="Currency"
    placeholder="Currency, like USD"
    items={currencies}
    shouldFilterItem={(item, input) => item.text.toLowerCase().includes(input.toLowerCase())}
    invalid={!!error}
    invalidText={error}
    bind:value
    bind:selectedId={chosen}
  />
  <Button type="submit" kind="tertiary" icon={Add}>Add wallet</Button>
</form>

<style>
  .add-wallet {
    display: grid;
    gap: var(--cds-spacing-04);
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
  }
  @media (min-width: 42rem) {
    .add-wallet {
      grid-template-columns: 1fr 1fr auto;
      align-items: end;
    }
  }
</style>
