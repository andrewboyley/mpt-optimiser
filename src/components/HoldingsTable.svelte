<script lang="ts">
  import {
    Button,
    DataTable,
    Modal,
    TextInput,
    Toolbar,
    ToolbarContent,
    ToolbarMenu,
    ToolbarMenuItem,
  } from "carbon-components-svelte";
  import Close from "carbon-components-svelte/src/icons/Close.svelte";
  import Edit from "carbon-components-svelte/src/icons/Edit.svelte";
  import { tick } from "svelte";
  import type { Holding } from "../analysis";
  import { formatMoney } from "../format";
  import { AMOUNT_HINT, parseAmount } from "../portfolio";

  export let holdings: Holding[];
  /** Returns true when the new value was accepted and saved. */
  export let onUpdate: (ticker: string, value: number | null) => boolean;
  export let onRemove: (ticker: string) => void;
  export let onClear: () => void;

  let editing: string | undefined;
  let draft = "";
  let error = "";
  let input: HTMLInputElement | null = null;
  let confirmClear = false;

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
    if (!restoreFocus) return;
    await tick();
    document.getElementById(`edit-button-${ticker}`)?.focus();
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

<DataTable
  size="lg"
  headers={[
    { key: "ticker", value: "Symbol" },
    { key: "currency", value: "Currency" },
    { key: "value", value: "Value" },
    { key: "actions", empty: true },
  ]}
  rows={holdings.map((holding) => ({ id: holding.ticker, ...holding }))}
>
  <Toolbar size="sm">
    <ToolbarContent>
      <ToolbarMenu iconDescription="Holdings actions">
        <ToolbarMenuItem danger disabled={!holdings.length} on:click={() => (confirmClear = true)}
          >Clear all holdings</ToolbarMenuItem
        >
      </ToolbarMenu>
    </ToolbarContent>
  </Toolbar>
  <svelte:fragment slot="cell" let:row let:cell>
    {#if cell.key === "value"}
      {#if editing === row.id}
        <TextInput
          id="edit-{row.id}"
          size="sm"
          inputmode="decimal"
          autocomplete="off"
          hideLabel
          labelText="Value of {row.id}"
          bind:value={draft}
          bind:ref={input}
          invalid={!!error}
          invalidText={error}
          on:keydown={keydown}
          on:blur={() => commit()}
        />
      {:else}
        <span class="numeric">{formatMoney(Number(cell.value), row.currency)}</span>
      {/if}
    {:else if cell.key === "actions"}
      <div class="actions">
        <Button
          kind="ghost"
          size="field"
          class="row-action"
          icon={Edit}
          id="edit-button-{row.id}"
          iconDescription="Edit {row.id} value"
          tooltipPosition="left"
          on:click={() => edit(row)}
        />
        <Button
          kind="ghost"
          size="field"
          class="row-action"
          icon={Close}
          iconDescription="Remove {row.id}"
          tooltipPosition="left"
          on:click={() => onRemove(row.id)}
        />
      </div>
    {:else}
      {cell.value}
    {/if}
  </svelte:fragment>
</DataTable>
{#if !holdings.length}
  <p class="bx--type-body-01 empty">No holdings yet.</p>
{/if}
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
    onClear();
  }}
>
  <p>Wallets and fee settings are kept.</p>
</Modal>

<style>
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
  @media (max-width: 41.99rem) {
    :global(.bx--data-table td),
    :global(.bx--data-table th) {
      padding-inline: var(--cds-spacing-03);
    }
  }
  .empty {
    margin-block-start: var(--cds-spacing-04);
    color: var(--cds-text-secondary);
  }
</style>
