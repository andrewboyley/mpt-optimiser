<script lang="ts">
  import { Button, DataTable, TextInput } from "carbon-components-svelte";
  import Close from "carbon-components-svelte/src/icons/Close.svelte";
  import Edit from "carbon-components-svelte/src/icons/Edit.svelte";
  import { tick } from "svelte";
  import type { Holding } from "../analysis";
  import { formatMoney } from "../format";
  import { AMOUNT_HINT, parseAmount } from "../portfolio";

  /** Names the wallet in every control, because several wallets can hold the same symbol. */
  export let walletId: string;
  export let walletName: string;
  export let holdings: Holding[];
  /** Returns true when the new value was accepted and saved. */
  export let onUpdate: (ticker: string, value: number | null) => boolean;
  export let onRemove: (ticker: string) => void;

  let editing: string | undefined;
  let draft = "";
  let error = "";
  let input: HTMLInputElement | null = null;
  const buttonId = (ticker: string) => `edit-button-${walletId}-${ticker}`;

  async function edit(holding: Holding) {
    editing = holding.ticker;
    draft = String(holding.value);
    error = "";
    await tick();
    input?.focus();
  }
  /** Closes the editor; `restoreFocus` returns focus to the row's Edit button so it is not lost to the page. */
  async function cancel(restoreFocus = false) {
    const ticker = editing;
    editing = undefined;
    error = "";
    if (!restoreFocus || !ticker) return;
    await tick();
    document.getElementById(buttonId(ticker))?.focus();
  }
  function commit(viaKeyboard = false) {
    if (!editing) return;
    const amount = parseAmount(draft, holdings.find((h) => h.ticker === editing)?.currency);
    if (amount !== undefined && onUpdate(editing, amount)) cancel(viaKeyboard);
    else error = AMOUNT_HINT;
  }
  function keydown(event: KeyboardEvent) {
    if (event.key === "Enter") {
      event.preventDefault();
      commit(true);
    } else if (event.key === "Escape") cancel(true);
  }
</script>

{#if holdings.length}
  <div class="holdings">
    <DataTable
      size="lg"
      headers={[
        { key: "ticker", value: "Symbol" },
        { key: "value", value: "Amount" },
        { key: "actions", empty: true },
      ]}
      rows={holdings.map((holding) => ({ id: holding.ticker, ...holding }))}
    >
      <svelte:fragment slot="cell" let:row let:cell>
        {#if cell.key === "ticker"}
          <span class="symbol" title={row.id}>{row.id}</span>
        {:else if cell.key === "value"}
          {#if editing === row.id}
            <TextInput
              id="edit-{walletId}-{row.id}"
              size="sm"
              inputmode="decimal"
              autocomplete="off"
              hideLabel
              labelText="Value of {row.id} in {walletName}"
              bind:value={draft}
              bind:ref={input}
              invalid={!!error}
              invalidText={error}
              on:keydown={keydown}
              on:blur={() => commit()}
            />
          {:else}
            {@const money = formatMoney(Number(cell.value), row.currency)}
            {@const at = money.search(/\d/)}
            <span class="numeric"
              >{money.slice(0, at).replace("\u00a0", " ")}<span class="digits"
                >{money.slice(at)}</span
              ></span
            >
          {/if}
        {:else if cell.key === "actions"}
          <div class="actions">
            <Button
              kind="ghost"
              size="field"
              class="row-action"
              icon={Edit}
              id={buttonId(row.id)}
              iconDescription="Edit {row.id} value in {walletName}"
              tooltipPosition="left"
              on:click={() => edit(row)}
            />
            <Button
              kind="ghost"
              size="field"
              class="row-action"
              icon={Close}
              iconDescription="Remove {row.id} from {walletName}"
              tooltipPosition="left"
              on:click={() => onRemove(row.id)}
            />
          </div>
        {:else}
          {cell.value}
        {/if}
      </svelte:fragment>
    </DataTable>
  </div>
{:else}
  <p class="bx--type-body-01 empty">No holdings yet.</p>
{/if}

<style>
  .digits {
    white-space: nowrap;
  }
  .numeric {
    font-variant-numeric: tabular-nums;
  }
  .actions {
    display: flex;
    gap: var(--cds-spacing-03);
    justify-content: flex-end;
  }
  /* 44px hit area inside Carbon's 48px row. */
  .actions :global(.row-action.bx--btn--icon-only) {
    inline-size: 2.75rem;
    block-size: 2.75rem;
    min-block-size: 2.75rem;
    padding: 0;
    justify-content: center;
  }
  /* The card is narrow at every width: tight cells, and the two 44px actions share one column. */
  .holdings :global(td),
  .holdings :global(th) {
    padding-inline: var(--cds-spacing-03);
  }
  .holdings :global(td:first-child) {
    max-inline-size: 0;
    inline-size: 45%;
  }
  .symbol {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .holdings :global(td:nth-child(2)),
  .holdings :global(th:nth-child(2)) {
    padding-inline: var(--cds-spacing-02);
  }
  .holdings :global(td:last-child),
  .holdings :global(th:last-child) {
    padding-inline: 0;
    inline-size: 1%;
  }
  .holdings :global(td) {
    white-space: normal;
  }
  .empty {
    margin-block: var(--cds-spacing-03) var(--cds-spacing-05);
    color: var(--cds-text-secondary);
  }
</style>
