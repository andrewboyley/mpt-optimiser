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
    name: row.name,
    exchange: row.exchange,
    type: row.type,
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
    placeholder="AAPL, VOD.L, BTC-USD"
    {items}
    itemToString={(item) => item?.id ?? ""}
    shouldFilterItem={() => true}
    {loading}
    allowCustomValue
    helperText={failed ? "Search unavailable. Type the full symbol, like AAPL, and add it." : ""}
    {invalid}
    {invalidText}
    bind:value
    let:item
  >
    <span class="option">
      <span class="symbol-text">{item.id}</span>
      <span class="detail">{[item.name, item.exchange].filter(Boolean).join(", ")}</span>
      {#if item.type}<span class="kind">{item.type}</span>{/if}
    </span>
  </ComboBox>
</div>

<style>
  .symbol :global(.bx--list-box--expanded .bx--list-box__menu) {
    max-block-size: 21rem;
    inset-inline-start: 0;
    inset-inline-end: auto;
  }
  /* Narrow screens already give the field the full card width; widening there overflows the page. */
  @media (min-width: 42rem) {
    .symbol :global(.bx--list-box--expanded .bx--list-box__menu) {
      min-inline-size: max(100%, min(32rem, calc(100vw - 6rem)));
    }
  }
  .symbol :global(.bx--list-box__menu-item) {
    block-size: auto;
    border-block-end: 1px solid var(--cds-border-subtle);
  }
  .symbol :global(.bx--list-box__menu-item__option) {
    padding-block: var(--cds-spacing-03);
    margin-block: 0;
    border-block-start: 0;
  }
  .option {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas: "symbol kind" "detail detail";
    column-gap: var(--cds-spacing-04);
    row-gap: var(--cds-spacing-01);
    inline-size: 100%;
    min-inline-size: 0;
  }
  .symbol-text {
    grid-area: symbol;
    color: var(--cds-text-primary);
    font-weight: 600;
    white-space: nowrap;
  }
  .kind {
    grid-area: kind;
    justify-self: end;
    font-size: 0.75rem;
    line-height: 1.25rem;
  }
  .detail {
    grid-area: detail;
    font-size: 0.75rem;
    line-height: 1rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .kind,
  .detail {
    color: var(--cds-text-secondary);
  }
  /* Secondary grey is under 7:1 on the hover fill. */
  .symbol :global(.bx--list-box__menu-item:hover .kind),
  .symbol :global(.bx--list-box__menu-item:hover .detail),
  .symbol :global(.bx--list-box__menu-item--highlighted .kind),
  .symbol :global(.bx--list-box__menu-item--highlighted .detail) {
    color: var(--cds-text-primary);
  }
  /* An empty list has nothing to pick; its "No results" row would sit over the button below,
     and when search is down it would also say the wrong thing. */
  .empty :global(.bx--list-box__menu) {
    display: none;
  }
</style>
