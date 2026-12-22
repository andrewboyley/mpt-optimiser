<script lang="ts">
  import {
    Button,
    CopyButton,
    InlineNotification,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
  } from "carbon-components-svelte";
  import ArrowDown from "carbon-components-svelte/src/icons/ArrowDown.svelte";
  import ArrowUp from "carbon-components-svelte/src/icons/ArrowUp.svelte";
  import Download from "carbon-components-svelte/src/icons/Download.svelte";
  import type { AllocationReview } from "../allocation-review.ts";
  import { formatMoney } from "../format.ts";

  // A plain space lets the code wrap above the figure in a narrow table cell.
  const cell = (amount: number, currency: string) =>
    formatMoney(amount, currency).replace("\u00a0", " ");
  import { tradesCsv, tradesText } from "../trade-export.ts";
  import type { TradeReview } from "../trade-review.ts";
  import { amountShare, feeFlag, signedAmount, weightBar, weightScale } from "../trade-visuals.ts";
  import TradeSummary from "./TradeSummary.svelte";
  import TradeWeightBar from "./TradeWeightBar.svelte";

  export let review: TradeReview;
  export let allocation: AllocationReview | undefined = undefined;
  export let heading: HTMLElement | undefined = undefined;

  $: largest = review.kind === "ready" ? Math.max(0, ...review.rows.map((r) => r.grossAmount)) : 0;
  $: scale = weightScale(allocation?.rows ?? []);
  const weightBarFor = (ticker: string) => {
    const row = allocation?.rows.find((r) => r.ticker === ticker);
    return row ? weightBar(row, scale) : undefined;
  };
</script>

<section aria-labelledby="proposed-trades">
  <div class="head">
    <h3 id="proposed-trades" class="bx--type-heading-02" tabindex="-1" bind:this={heading}>
      Proposed trades{review.kind === "unavailable" ? "" : ` (${review.currency})`}
    </h3>
    {#if review.kind === "ready"}
      <div class="toolbar">
        <CopyButton
          iconDescription="Copy trades"
          feedback="Copied"
          text={tradesText(review.rows, review.currency)}
        />
        <Button
          kind="ghost"
          icon={Download}
          iconDescription="Download CSV"
          tooltipPosition="left"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(tradesCsv(review.rows))}
          download="trades.csv"
        />
      </div>
    {/if}
  </div>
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
    <TradeSummary {review} />
    <Table size="short" class="trades" aria-label="Proposed trades">
      <TableHead>
        <TableRow>
          <TableHeader class="nowrap">Action</TableHeader>
          <TableHeader>Ticker</TableHeader>
          <TableHeader class="numeric">Amount</TableHeader>
          <TableHeader class="numeric">Fee</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {#each review.rows as row (row.id)}
          {@const bar = weightBarFor(row.ticker)}
          {@const flag = feeFlag(row)}
          <TableRow>
            <TableCell class="side {row.side}">{row.sideLabel}</TableCell>
            <TableCell>
              <strong class="ticker">{row.ticker}</strong>
              {#if bar}<TradeWeightBar {bar} />{/if}
            </TableCell>
            <TableCell class="numeric amount {row.side}">
              <span class="figure">
                {#if row.side === "buy"}<ArrowUp size={16} aria-hidden="true" />{:else}<ArrowDown
                    size={16}
                    aria-hidden="true"
                  />{/if}
                <span class="money"
                  >{signedAmount(row.side, cell(row.grossAmount, review.currency))}</span
                >
              </span>
              <span
                class="databar {row.side}"
                style="inline-size: {amountShare(row.grossAmount, largest)}%"
                aria-hidden="true"
              ></span>
            </TableCell>
            <TableCell class="numeric fee">
              {cell(row.estimatedFeeAmount, review.currency)}
              {#if flag}<span class="flag">{flag}</span>{/if}
            </TableCell>
          </TableRow>
        {/each}
      </TableBody>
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
  .head {
    display: flex;
    flex-wrap: wrap;
    min-inline-size: 0;
    align-items: center;
    justify-content: space-between;
    gap: var(--cds-spacing-03);
    margin-block-end: var(--cds-spacing-03);
  }
  .toolbar {
    display: flex;
    align-items: center;
    gap: var(--cds-spacing-02);
  }
  h3 {
    scroll-margin-block-start: 8rem;
  }
  .ticker {
    display: block;
    font-weight: 600;
  }
  section :global(td.side) {
    font-weight: 600;
  }
  section :global(td.amount) {
    font-weight: 600;
  }
  section :global(td.amount.buy) {
    color: #0e6027;
  }
  section :global(td.amount.sell) {
    color: #a2191f;
  }
  .figure {
    display: inline-flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    gap: var(--cds-spacing-02);
    font-variant-numeric: tabular-nums;
  }
  .money {
    text-align: end;
  }
  /* Carbon keeps cells on one line; at 320px the currency code has to drop above the figure. */
  section :global(td.amount),
  section :global(td.fee) {
    white-space: normal;
  }
  .databar {
    display: block;
    block-size: 4px;
    margin-block-start: var(--cds-spacing-03);
    margin-inline-start: auto;
  }
  .databar.buy {
    background: var(--cds-support-success);
  }
  .databar.sell {
    background: var(--cds-support-error);
  }
  section :global(.bx--data-table td.numeric),
  section :global(.bx--data-table th.numeric) {
    text-align: end;
  }
  .flag {
    display: block;
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: end;
    font-size: 0.75rem;
    font-weight: 400;
    color: #8a3800;
  }
  section :global(td.fee) {
    color: var(--cds-text-secondary);
  }
  section :global(.bx--data-table td) {
    vertical-align: top;
    padding-block: var(--cds-spacing-03);
  }
  section :global(.bx--data-table--short td) {
    block-size: auto;
  }
  section :global(.bx--data-table th.nowrap) {
    white-space: nowrap;
  }
  section :global(.bx--data-table th) {
    white-space: normal;
    word-break: keep-all;
    overflow-wrap: normal;
    vertical-align: bottom;
  }
  @media (max-width: 41.99rem) {
    section :global(.bx--data-table td),
    section :global(.bx--data-table th) {
      padding-inline: var(--cds-spacing-02);
    }
    section :global(td.amount),
    section :global(td.fee),
    section :global(.bx--data-table th) {
      font-size: 0.75rem;
    }
    section :global(.bx--data-table td:first-child),
    section :global(.bx--data-table th:first-child) {
      padding-inline-start: var(--cds-spacing-02);
    }
    section :global(.bx--data-table td:last-child),
    section :global(.bx--data-table th:last-child) {
      padding-inline-end: var(--cds-spacing-02);
    }
    .figure :global(svg) {
      inline-size: 0.75rem;
      block-size: 0.75rem;
    }
    section :global(.bx--data-table td),
    section :global(.bx--data-table th) {
      letter-spacing: 0;
    }
    .figure {
      gap: 0;
    }
  }
  @media (max-width: 22.5rem) {
    section :global(.bx--data-table td),
    section :global(.bx--data-table th),
    section :global(.bx--data-table td:first-child),
    section :global(.bx--data-table th:first-child),
    section :global(.bx--data-table td:last-child),
    section :global(.bx--data-table th:last-child) {
      padding-inline: 0.25rem;
    }
    .figure :global(svg) {
      inline-size: 0.625rem;
      block-size: 0.625rem;
    }
    section :global(td.amount),
    section :global(td.fee),
    section :global(.bx--data-table th) {
      font-size: 0.75rem;
    }
  }
</style>
