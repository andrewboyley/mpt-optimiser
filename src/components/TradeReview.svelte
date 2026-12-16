<script lang="ts">
  import {
    Button,
    CopyButton,
    InlineNotification,
    Table,
    TableBody,
    TableCell,
    TableFoot,
    TableHead,
    TableHeader,
    TableRow,
    Tag,
  } from "carbon-components-svelte";
  import Download from "carbon-components-svelte/src/icons/Download.svelte";
  import type { AllocationReview } from "../allocation-review.ts";
  import { formatGrouped } from "../format.ts";
  import { defaultMarket } from "../market/default.ts";
  import { tradesCsv, tradesText } from "../trade-export.ts";
  import type { TradeReview } from "../trade-review.ts";

  export let review: TradeReview;
  export let allocation: AllocationReview | undefined = undefined;
  export let heading: HTMLElement | undefined = undefined;

  const percent = (weight: number | undefined) =>
    weight === undefined ? "" : `${(weight * 100).toFixed(1)}%`;
  const weights = (ticker: string) => {
    const row = allocation?.rows.find((r) => r.ticker === ticker);
    return row ? `${percent(row.currentWeight)} to ${percent(row.targetWeight)}` : "";
  };
</script>

<section aria-labelledby="proposed-trades">
  <h3 id="proposed-trades" class="bx--type-heading-02" tabindex="-1" bind:this={heading}>
    Proposed trades ({defaultMarket.currency})
  </h3>
  {#if review.kind === "unavailable"}
    <InlineNotification
      lowContrast
      hideCloseButton
      kind="warning"
      title="Trade plan unavailable:"
      subtitle={review.message}
    />
  {:else if review.kind === "none"}
    <p class="bx--type-body-01 none">{review.noTradeMessage}</p>
    {#if review.skippedNote}
      <p class="bx--type-helper-text-01 secondary">{review.skippedNote}</p>
    {/if}
  {:else}
    {#if review.settlementNote}
      <InlineNotification
        lowContrast
        hideCloseButton
        kind="info"
        title="Sale proceeds:"
        subtitle={review.settlementNote}
      />
    {/if}
    {#if review.skippedNote}
      <p class="bx--type-helper-text-01 secondary">{review.skippedNote}</p>
    {/if}
    <div class="toolbar">
      <CopyButton
        kind="ghost"
        iconDescription="Copy trades"
        feedback="Copied"
        text={tradesText(review.rows, defaultMarket.currency)}
      />
      <Button
        kind="ghost"
        size="small"
        icon={Download}
        href={"data:text/csv;charset=utf-8," + encodeURIComponent(tradesCsv(review.rows))}
        download="trades.csv">Download CSV</Button
      >
    </div>
    <Table size="short" class="trades" aria-label="Proposed trades">
      <TableHead>
        <TableRow>
          <TableHeader>Action</TableHeader>
          <TableHeader>Ticker</TableHeader>
          <TableHeader class="numeric">Amount</TableHeader>
          <TableHeader class="numeric">Fee</TableHeader>
          <TableHeader class="numeric weights">Weight now to target</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {#each review.rows as row (row.id)}
          <TableRow>
            <TableCell
              ><Tag size="sm" type={row.side === "sell" ? "red" : "green"}>{row.sideLabel}</Tag
              ></TableCell
            >
            <TableCell>{row.ticker}</TableCell>
            <TableCell class="numeric">{formatGrouped(row.grossAmount)}</TableCell>
            <TableCell class="numeric">{formatGrouped(row.estimatedFeeAmount)}</TableCell>
            <TableCell class="numeric weights">{weights(row.ticker)}</TableCell>
          </TableRow>
        {/each}
      </TableBody>
      <TableFoot>
        {#each [["Total sales", review.totalSalesAmount], ["Total purchases", review.totalPurchasesAmount], ["Estimated fees", review.totalFeesAmount], ["Residual cash", review.residualCashAmount]] as [label, amount] (label)}
          <TableRow class="total">
            <TableCell colspan={2}>{label}</TableCell>
            <TableCell class="numeric">{formatGrouped(Number(amount))}</TableCell>
            <TableCell></TableCell>
            <TableCell class="weights"></TableCell>
          </TableRow>
        {/each}
      </TableFoot>
    </Table>
  {/if}
</section>

<style>
  .secondary {
    color: var(--cds-text-secondary);
  }
  .none {
    margin-block: var(--cds-spacing-03);
  }
  .toolbar {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--cds-spacing-03);
    margin-block: var(--cds-spacing-03);
  }
  h3 {
    scroll-margin-block-start: 4rem;
  }
  section :global(.total td) {
    block-size: 2rem;
    padding-block: 0;
    background: transparent;
    font-weight: 600;
    border-block-start: 1px solid var(--cds-border-subtle);
  }
  @media (max-width: 41.99rem) {
    section :global(.weights) {
      display: none;
    }
    section :global(.bx--data-table td),
    section :global(.bx--data-table th) {
      padding-inline: var(--cds-spacing-02);
    }
    section :global(.bx--data-table .bx--tag) {
      margin-inline: 0;
    }
  }
</style>
