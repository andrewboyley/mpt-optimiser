<script lang="ts">
  import { Select, SelectItem } from "carbon-components-svelte";
  import type { Analysis } from "../analysis";
  import CorrelationMap from "./CorrelationMap.svelte";
  import DotPlot from "./DotPlot.svelte";
  import LineChart from "./LineChart.svelte";

  export let result: Analysis;

  const views = ["Prices", "Volatility", "Weights", "Correlation", "Risk share"] as const;
  let selected = 0;

  $: charts = result.charts;
  $: span = `${result.startDate} to ${result.endDate}`;
  $: priceLines = charts.tickers.map((name) => ({ name, values: charts.rebased[name] }));
  $: vol = charts.rolling;
  $: volLines = [
    ...(vol.current ? [{ name: "Current weights", values: vol.current, style: 0 }] : []),
    { name: "Target weights", values: vol.target, style: 1 },
  ];
  $: weightRows = result.review?.rows.map((row) => ({
    label: row.ticker,
    values: [row.currentWeight, row.targetWeight, row.projectedWeight],
  }));
  $: riskRows = result.risk.rows.map((row) => ({
    label: row.ticker,
    values: [row.weight, row.riskShare],
  }));
  const pct1 = (v: number) => v.toFixed(1);
</script>

<div class="charts">
  <Select
    labelText="Chart"
    size="sm"
    selected={String(selected)}
    on:update={(e) => (selected = Number(e.detail))}
  >
    {#each views as view, i (view)}<SelectItem value={String(i)} text={view} />{/each}
  </Select>

  {#if selected === 0}
    <section aria-label="Price history">
      <p class="bx--type-helper-text-01 secondary">
        Each price starts at 100 on {charts.dates[0]}. Past data in the analysis window only.
      </p>
      <LineChart
        name="Price history of each holding, rebased to 100, {span}"
        dates={charts.dates}
        lines={priceLines}
        format={pct1}
      />
    </section>
  {:else if selected === 1}
    <section aria-label="Volatility before and after">
      {#if vol.target.length}
        <p class="bx--type-helper-text-01 secondary">
          Annualised volatility over the last {vol.window} price dates would have been this high in this
          window.
        </p>
        <LineChart
          name="Rolling {vol.window}-observation annualised volatility, current and target weights, {span}"
          dates={vol.dates}
          lines={volLines}
          format={(v) => `${(v * 100).toFixed(1)}%`}
          tickFormat={(v) => `${Math.round(v * 100)}%`}
          fromZero
        />
      {:else}
        <p class="bx--type-body-01">
          The window has fewer than {vol.window} price dates, so no rolling volatility is shown.
        </p>
      {/if}
    </section>
  {:else if selected === 2}
    <section aria-label="Weights before, target and after trades">
      {#if weightRows}
        <p class="bx--type-helper-text-01 secondary">
          Each ticker's weight now, at target and after the proposed trades. Arrows show now to
          after.
        </p>
        <DotPlot
          name="Weight now, target and after trades by ticker"
          rows={weightRows}
          series={[
            { name: "Now", mark: "circle" },
            { name: "Target", mark: "diamond" },
            { name: "After trades", mark: "triangle" },
          ]}
          change={[0, 2]}
          axisLabel="Share of holdings plus cash to invest. Points of change, now to after, at the right."
        />
      {:else}
        <p class="bx--type-body-01">No trades were planned, so there is no after-trades weight.</p>
      {/if}
    </section>
  {:else if selected === 3}
    <section aria-label="Correlation of your holdings">
      <p class="bx--type-helper-text-01 secondary">
        Daily return correlation in {span}, grouped as HRP groups them. Past data only.
      </p>
      <CorrelationMap
        correlation={charts.correlation}
        name="Correlation of daily returns between holdings, {span}"
      />
    </section>
  {:else}
    <section aria-label="Risk share and weight">
      <p class="bx--type-helper-text-01 secondary">
        Target weight against share of historical variance. The Risk item has the same numbers.
      </p>
      <DotPlot
        name="Target weight and share of historical variance by ticker, {span}"
        rows={riskRows}
        series={[
          { name: "Target weight", mark: "circle" },
          { name: "Share of variance", mark: "diamond" },
        ]}
        axisLabel="Share of portfolio or of variance."
      />
    </section>
  {/if}
</div>

<style>
  .charts {
    display: grid;
    gap: var(--cds-spacing-05);
    min-inline-size: 0;
  }
  .secondary {
    color: var(--cds-text-secondary);
    margin-block-end: var(--cds-spacing-04);
  }
</style>
