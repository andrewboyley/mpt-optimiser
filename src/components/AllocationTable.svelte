<script lang="ts">
  import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
  } from "carbon-components-svelte";
  import type { AllocationReview } from "../allocation-review.ts";

  export let review: AllocationReview;
  const pct = (weight: number) => `${(weight * 100).toFixed(2)}%`;
</script>

<p class="bx--type-helper-text-01 caption">
  Current weights are shares of invested holdings, excluding cash. Projected weights include
  residual cash after the trades. Gap is target minus projected.
</p>
<div class="scroll">
  <Table size="short" useStaticWidth>
    <TableHead>
      <TableRow>
        <TableHeader>Ticker</TableHeader>
        <TableHeader class="numeric">Current (excl. cash)</TableHeader>
        <TableHeader class="numeric">Target</TableHeader>
        <TableHeader class="numeric">Projected (incl. cash)</TableHeader>
        <TableHeader class="numeric">Gap</TableHeader>
      </TableRow>
    </TableHead>
    <TableBody>
      {#each review.rows as row (row.ticker)}
        <TableRow>
          <TableCell>{row.ticker}</TableCell>
          <TableCell class="numeric">{pct(row.currentWeight)}</TableCell>
          <TableCell class="numeric">{pct(row.targetWeight)}</TableCell>
          <TableCell class="numeric">{pct(row.projectedWeight)}</TableCell>
          <TableCell class="numeric">{pct(row.gap)}</TableCell>
        </TableRow>
      {/each}
      <TableRow>
        <TableCell>Residual cash</TableCell>
        <TableCell class="numeric">n/a</TableCell>
        <TableCell class="numeric">n/a</TableCell>
        <TableCell class="numeric">{pct(review.projectedCashWeight)}</TableCell>
        <TableCell class="numeric">n/a</TableCell>
      </TableRow>
    </TableBody>
  </Table>
</div>

<style>
  .caption {
    margin-block-end: var(--cds-spacing-03);
    color: var(--cds-text-secondary);
  }
  .scroll {
    max-inline-size: 100%;
    overflow-x: auto;
  }
</style>
