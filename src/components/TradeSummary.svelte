<script lang="ts">
  import { formatGrouped } from "../format.ts";
  import type { PlannedTradeReview } from "../trade-review.ts";
  import { fundingSegments, fundingText, showFundingBar } from "../trade-visuals.ts";

  export let review: PlannedTradeReview;

  $: items = [
    ["Sales", review.totalSalesAmount],
    ["Purchases", review.totalPurchasesAmount],
    ["Fees", review.totalFeesAmount],
    ["Residual cash", review.residualCashAmount],
  ] as const;
  $: segments =
    review.totalPurchasesAmount > 0 ? fundingSegments(review.rows, review.residualCashAmount) : [];
</script>

<div class="summary" role="group" aria-label="Trade totals">
  <dl>
    {#each items as [label, amount] (label)}
      <div>
        <dt class="bx--type-label-01">{label}</dt>
        <dd>{formatGrouped(amount)}</dd>
      </div>
    {/each}
  </dl>
  {#if segments.length}
    {@const bar = showFundingBar(segments)}
    <div
      class="funding"
      role="img"
      aria-label={`Purchases funded by ${segments.map((s) => `${s.label.toLowerCase()} ${formatGrouped(s.amount)}`).join(", ")}`}
    >
      {#if bar}
        <div class="bar" aria-hidden="true">
          {#each segments as segment (segment.key)}
            {#if segment.pct > 0}
              <span class="seg {segment.key}" style="inline-size: {segment.pct}%"></span>
            {/if}
          {/each}
        </div>
      {/if}
      <ul class="legend bx--type-label-01" class:flat={!bar} aria-hidden="true">
        {#if bar}
          {#each segments as segment (segment.key)}
            {#if segment.amount > 0}
              <li>
                <span class="swatch {segment.key}"></span>{segment.label}
                {formatGrouped(segment.amount)}
              </li>
            {/if}
          {/each}
        {:else}
          <li>Purchases: {fundingText(segments)}</li>
        {/if}
      </ul>
    </div>
  {/if}
</div>

<style>
  .summary {
    background: var(--cds-layer);
    border: 1px solid var(--cds-border-subtle);
    padding: var(--cds-spacing-04);
    margin-block-end: var(--cds-spacing-04);
  }
  dl {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr));
    gap: var(--cds-spacing-04);
    margin: 0;
  }
  dt {
    color: var(--cds-text-secondary);
  }
  dd {
    margin: 0;
    font-size: 1rem;
    line-height: 1.5rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .funding {
    margin-block-start: var(--cds-spacing-04);
  }
  .bar {
    display: flex;
    block-size: 0.5rem;
    background: var(--cds-layer-accent);
  }
  .seg,
  .swatch {
    background: var(--cds-icon-secondary);
  }
  .sales {
    background: var(--cds-border-strong);
  }
  .left {
    background: var(--cds-layer-accent);
    box-shadow: none;
    border: 1px solid var(--cds-border-strong);
    box-sizing: border-box;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--cds-spacing-02) var(--cds-spacing-05);
    margin: var(--cds-spacing-03) 0 0;
    padding: 0;
    list-style: none;
    color: var(--cds-text-secondary);
  }
  .flat {
    margin-block-start: 0;
  }
  .swatch {
    display: inline-block;
    inline-size: 0.5rem;
    block-size: 0.5rem;
    margin-inline-end: var(--cds-spacing-02);
  }
</style>
