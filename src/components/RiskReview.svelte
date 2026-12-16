<script lang="ts">
  import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
  } from "carbon-components-svelte";
  import { NEAR_DUPLICATE_CORRELATION, type Risk } from "../risk.ts";

  export let risk: Risk;
  export let startDate: string;
  export let endDate: string;

  const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
  const span = () => `${startDate} to ${endDate}`;
  $: scale = Math.max(0.01, ...risk.rows.flatMap((row) => [row.weight, row.riskShare]));
  $: width = (value: number) => `${(value / scale) * 100}%`;
  $: ({ current, target } = risk.volatility);
</script>

<div class="risk">
  <section aria-labelledby="risk-share-heading">
    <h4 id="risk-share-heading" class="bx--type-heading-02">Risk share and weight</h4>
    <p class="bx--type-helper-text-01 secondary">
      HRP balances risk between groups, not equally per ticker.
    </p>
    <div class="legend bx--type-helper-text-01" aria-hidden="true">
      <span><i class="key weight"></i>Target weight</span>
      <span><i class="key share"></i>Share of variance</span>
    </div>
    <Table size="short">
      <caption class="sr">
        Target weight and share of historical portfolio variance by holding, {span()}
      </caption>
      <TableHead>
        <TableRow>
          <TableHeader>Ticker</TableHeader>
          <TableHeader class="numeric">Weight</TableHeader>
          <TableHeader class="numeric">Risk share</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {#each risk.rows as row (row.ticker)}
          <TableRow>
            <TableCell>{row.ticker}</TableCell>
            <TableCell class="numeric">
              <span class="value">{pct(row.weight)}</span>
              <span class="track" aria-hidden="true">
                <span class="bar weight" style="inline-size: {width(row.weight)}"></span>
              </span>
            </TableCell>
            <TableCell class="numeric">
              <span class="value">{pct(row.riskShare)}</span>
              <span class="track" aria-hidden="true">
                <span class="bar share" style="inline-size: {width(row.riskShare)}"></span>
              </span>
            </TableCell>
          </TableRow>
        {/each}
      </TableBody>
    </Table>
  </section>

  <section aria-labelledby="risk-vol-heading">
    <h4 id="risk-vol-heading" class="bx--type-heading-02">Historical volatility</h4>
    <p class="bx--type-body-01">
      In this window ({span()}), annualised volatility would have been
      {#if current !== null}
        <strong>{pct(current)}</strong> with current weights and
      {/if}
      <strong>{pct(target)}</strong> with target weights.
    </p>
  </section>

  <section aria-labelledby="risk-pairs-heading">
    <h4 id="risk-pairs-heading" class="bx--type-heading-02">Near-duplicate pairs</h4>
    {#if risk.pairs.length}
      <p class="bx--type-helper-text-01 secondary">
        Correlation at or above {NEAR_DUPLICATE_CORRELATION.toFixed(2)}, in this window.
      </p>
      <ol class="pairs">
        {#each risk.pairs as pair (pair.a + pair.b)}
          <li>
            <span>{pair.a} and {pair.b}</span>
            <strong class="numeric">{pair.correlation.toFixed(2)}</strong>
          </li>
        {/each}
      </ol>
    {:else}
      <p class="bx--type-body-01">No pairs at or above {NEAR_DUPLICATE_CORRELATION.toFixed(2)}.</p>
    {/if}
  </section>
</div>

<style>
  .risk {
    display: grid;
    gap: var(--cds-spacing-06);
    min-inline-size: 0;
  }
  h4 {
    margin-block-end: var(--cds-spacing-02);
  }
  .secondary {
    color: var(--cds-text-secondary);
    margin-block-end: var(--cds-spacing-03);
  }
  .sr {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--cds-spacing-05);
    margin-block-end: var(--cds-spacing-03);
  }
  .key {
    display: inline-block;
    inline-size: 0.75rem;
    block-size: 0.5rem;
    margin-inline-end: var(--cds-spacing-02);
  }
  .key.weight,
  .bar.weight {
    background: var(--cds-icon-secondary);
  }
  .key.share,
  .bar.share {
    background: var(--cds-interactive);
  }
  .risk :global(.bx--data-table) {
    inline-size: 100%;
    table-layout: fixed;
  }
  .risk :global(.bx--data-table td),
  .risk :global(.bx--data-table th) {
    padding-inline: var(--cds-spacing-04);
  }
  .value {
    display: block;
  }
  .track {
    display: block;
    block-size: 0.5rem;
    background: var(--cds-layer-accent);
    margin-block-start: var(--cds-spacing-02);
  }
  .bar {
    display: block;
    block-size: 100%;
  }
  .pairs {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .pairs li {
    display: flex;
    justify-content: space-between;
    gap: var(--cds-spacing-05);
    padding-block: var(--cds-spacing-03);
    border-block-end: 1px solid var(--cds-border-subtle);
  }
</style>
