<script lang="ts">
  import { Button, DataTable, InlineNotification } from "carbon-components-svelte";
  import { formatZar, type TradeReview } from "../trade-review.ts";

  export let review: TradeReview | undefined;
  export let unavailable:
    | { reason: string; nextStep: string; offerStandardSwitch?: boolean }
    | undefined = undefined;
  export let onSwitchToStandard: () => void;
</script>

<section aria-labelledby="proposed-trades">
  <h3 id="proposed-trades" class="bx--type-heading-02">Proposed trades (ZAR)</h3>
  {#if unavailable || !review}
    <InlineNotification
      lowContrast
      hideCloseButton
      kind="warning"
      title="Trade plan unavailable:"
      subtitle={`${(unavailable?.reason ?? "No trade plan was calculated").replace(/\.?$/, ".")} Next step: ${unavailable?.nextStep ?? "analyse the portfolio again."}`}
    />
    {#if unavailable?.offerStandardSwitch}
      <Button kind="secondary" on:click={onSwitchToStandard}>Switch to Standard fees</Button>
    {/if}
    <p class="bx--type-body-01">
      Any allocation shown below is a target only, not a trade recommendation.
    </p>
  {:else}
    {#if review.kind === "none"}
      <p class="bx--type-body-01 none">
        No trades needed. A trade is planned only when a holding's value differs from its target
        value (target weight × holdings plus cash to invest, to the cent). No holding is above its
        target, and cash to invest cannot buy any shortfall once the estimated fee is included.
      </p>
    {:else}
      <p class="bx--type-helper-text-01 secondary">
        Sells are listed first. Gross value is the order size before fees; cash impact is after the
        estimated fee.
      </p>
      <DataTable
        size="short"
        expandable
        expandedRowIds={review.rows.map((row) => row.id)}
        headers={[
          { key: "trade", value: "Trade" },
          { key: "gross", value: "Gross" },
        ]}
        rows={review.rows.map((row) => ({
          ...row,
          trade: `${row.sideLabel} ${row.ticker}`,
          gross: formatZar(row.grossZar),
        }))}
      >
        <svelte:fragment slot="cell" let:row let:cell>
          {#if cell.key === "gross"}
            <span class="numeric">{cell.value}</span>
          {:else}
            {cell.value}
          {/if}
        </svelte:fragment>
        <svelte:fragment slot="expandedRow" let:row>
          <div class="wrap">
            <dl class="detail">
              <div>
                <dt>Estimated fee</dt>
                <dd>{formatZar(row.estimatedFeeZar)}</dd>
              </div>
              <div>
                <dt>Cash impact</dt>
                <dd>{formatZar(row.cashImpactZar)}</dd>
              </div>
            </dl>
            {#if row.fundedBySalesZar > 0}
              <p class="bx--type-helper-text-01">
                Relies on planned sales: {formatZar(row.fundedBySalesZar)} of this buy comes from estimated
                net sale proceeds.
              </p>
            {/if}
          </div>
        </svelte:fragment>
      </DataTable>
      {#if review.settlementNote}
        <InlineNotification
          lowContrast
          hideCloseButton
          kind="info"
          title="Sale proceeds:"
          subtitle={review.settlementNote}
        />
      {/if}
    {/if}
    <dl class="summary bx--type-body-01">
      <div>
        <dt>Total estimated fees</dt>
        <dd class="num strong">{formatZar(review.totalFeesZar)}</dd>
      </div>
      <div>
        <dt>Residual cash</dt>
        <dd class="num strong">{formatZar(review.residualCashZar)}</dd>
      </div>
    </dl>
  {/if}
</section>

<style>
  @media (max-width: 41.99rem) {
    section :global(.bx--data-table td),
    section :global(.bx--data-table th) {
      padding-inline: var(--cds-spacing-03);
    }
    section :global(.bx--data-table td.bx--table-expand),
    section :global(.bx--data-table th.bx--table-expand) {
      inline-size: 2rem;
      padding-inline: 0;
    }
  }
  .secondary {
    color: var(--cds-text-secondary);
  }
  .none {
    margin-block: var(--cds-spacing-03);
  }
  .numeric {
    font-variant-numeric: tabular-nums;
  }
  .wrap {
    white-space: normal;
  }
  .detail {
    display: flex;
    flex-wrap: wrap;
    gap: var(--cds-spacing-03) var(--cds-spacing-07);
    margin: 0;
  }
  .detail dt {
    color: var(--cds-text-secondary);
    font-size: 0.75rem;
    line-height: 1rem;
  }
  .detail dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
  .summary {
    display: grid;
    gap: var(--cds-spacing-03) var(--cds-spacing-05);
    grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
    margin: var(--cds-spacing-05) 0 0;
    padding-block-start: var(--cds-spacing-04);
    border-block-start: 1px solid var(--cds-border-strong);
  }
  .summary dt {
    color: var(--cds-text-secondary);
    font-size: 0.75rem;
    line-height: 1rem;
  }
  .summary dd {
    margin: 0;
  }
  .num {
    font-variant-numeric: tabular-nums;
  }
  .strong {
    font-weight: 600;
  }
</style>
