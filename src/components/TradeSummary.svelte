<script lang="ts">
  import { formatMoney } from "../format.ts";
  import type { WalletTotals } from "../trade-plan.ts";
  import type { TradeReviewRow } from "../trade-review.ts";
  import {
    fundingSegments,
    fundingText,
    showFundingBar,
    summaryFigures,
  } from "../trade-visuals.ts";

  export let wallet: WalletTotals;
  /** This wallet's trade rows. */
  export let rows: TradeReviewRow[];
  /** Names the group when the plan has several wallets. */
  export let label = "Trade totals";

  $: items = summaryFigures(wallet);
  $: segments = wallet.purchasesAmount > 0 ? fundingSegments(rows, wallet.residualAmount) : [];
  $: bar = showFundingBar(segments);
</script>

<div class="summary" role="group" aria-label={label}>
  {#if label !== "Trade totals"}<h4 class="bx--type-heading-01">{wallet.currency} wallet</h4>{/if}
  <dl>
    {#each items as item (item.label)}
      <div>
        <dt class="bx--type-label-01">{item.label}</dt>
        <dd>{item.text}</dd>
      </div>
    {/each}
  </dl>
  <p class="bx--type-label-01 note">Amounts are before fees. Buy fees are paid on top.</p>
  {#if segments.length}
    <div
      class="funding"
      role="img"
      aria-label={`Purchases and buy fees paid from ${segments.map((s) => `${s.label.toLowerCase()} ${formatMoney(s.amount, wallet.currency)}`).join(", ")}`}
    >
      <p class="bx--type-label-01 caption" aria-hidden="true">
        Purchases plus buy fees, paid from:
      </p>
      {#if bar}
        <div class="bar" aria-hidden="true">
          {#each segments as segment (segment.key)}
            {#if segment.pct > 0}
              <span class="seg {segment.key}" style="inline-size: {segment.pct}%"></span>
            {/if}
          {/each}
        </div>
        <ul class="legend bx--type-label-01" aria-hidden="true">
          {#each segments as segment (segment.key)}
            {#if segment.amount > 0}
              <li>
                <span class="swatch {segment.key}"></span>{segment.label}
                {formatMoney(segment.amount, wallet.currency)}
              </li>
            {/if}
          {/each}
        </ul>
      {:else}
        <p class="bx--type-label-01 single" aria-hidden="true">{fundingText(segments)}</p>
      {/if}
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
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--cds-spacing-04) var(--cds-spacing-03);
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
    overflow-wrap: anywhere;
  }
  dl div:last-child {
    grid-column: 1 / -1;
  }
  h4 {
    margin: 0 0 var(--cds-spacing-04);
  }
  .funding {
    margin-block-start: var(--cds-spacing-03);
  }
  .note {
    margin: var(--cds-spacing-04) 0 0;
    color: var(--cds-text-secondary);
  }
  .caption,
  .single {
    margin: 0 0 var(--cds-spacing-02);
    color: var(--cds-text-secondary);
  }
  .single {
    margin: 0;
  }
  .bar {
    display: flex;
    block-size: 0.75rem;
    background: var(--cds-layer);
    border: 1px solid var(--cds-border-strong);
    box-sizing: border-box;
  }
  .seg {
    block-size: 100%;
  }
  .seg + .seg {
    border-inline-start: 1px solid var(--cds-layer);
  }
  .seg.cash,
  .swatch.cash {
    background: #161616;
  }
  .seg.sales,
  .swatch.sales {
    background: #6f6f6f;
  }
  .seg.left,
  .swatch.left {
    background: var(--cds-layer);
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
  .swatch {
    display: inline-block;
    inline-size: 0.75rem;
    block-size: 0.75rem;
    margin-inline-end: var(--cds-spacing-02);
    vertical-align: -1px;
    border: 1px solid var(--cds-border-strong);
    box-sizing: border-box;
  }
</style>
