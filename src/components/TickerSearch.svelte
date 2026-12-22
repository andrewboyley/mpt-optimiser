<script lang="ts">
  import { ComboBox } from "carbon-components-svelte";
  import { onDestroy } from "svelte";
  import { searchSymbols, type SymbolRow } from "../symbol-search";

  // The text in the box is the symbol to add, picked or typed.
  export let value = "";
  export let invalid = false;
  export let invalidText = "";
  /** Unique per card: several wallets each have their own search. */
  export let id = "holding-ticker";

  const DEBOUNCE_MS = 250;
  let rows: SymbolRow[] = [];
  let failed = false;
  let loading = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | undefined;
  let queried = "";

  function search(query: string) {
    clearTimeout(timer);
    controller?.abort();
    queried = query;
    if (!query) {
      rows = [];
      loading = failed = false;
      return;
    }
    loading = true;
    timer = setTimeout(async () => {
      controller = new AbortController();
      try {
        const found = await searchSymbols(query, controller.signal);
        if (query !== queried) return;
        rows = found;
        failed = false;
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        rows = [];
        failed = true;
      }
      loading = false;
    }, DEBOUNCE_MS);
  }

  // A picked row fills the box with its own symbol; searching that again would reopen the list.
  $: if (value.trim() !== queried && !rows.some((row) => row.symbol === value))
    search(value.trim());
  $: items = rows.map((row) => ({
    id: row.symbol,
    text: row.symbol,
    label: [row.name, row.exchange, row.type].filter(Boolean).join(" · "),
  }));

  onDestroy(() => {
    clearTimeout(timer);
    controller?.abort();
  });
</script>

<div class="symbol" class:empty={!items.length}>
  <ComboBox
    {id}
    labelText="Symbol"
    {items}
    itemToString={(item) => item?.id ?? ""}
    shouldFilterItem={() => true}
    {loading}
    allowCustomValue
    helperText={failed ? "Search unavailable. Type a symbol, like AAPL." : ""}
    {invalid}
    {invalidText}
    bind:value
    let:item
  >
    {item.id} — {item.label}
  </ComboBox>
</div>

<style>
  /* An empty list has nothing to pick; its "No results" row would sit over the button below. */
  .empty :global(.bx--list-box__menu) {
    display: none;
  }
</style>
