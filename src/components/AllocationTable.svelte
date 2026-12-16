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
  import { formatWeight } from "../format.ts";

  export let review: AllocationReview;
  const pct = formatWeight;
</script>

<div class="scroll">
  <Table size="short" useStaticWidth>
    <TableHead>
      <TableRow>
        <TableHeader>Ticker</TableHeader>
        <TableHeader class="numeric" title="Share of holdings plus cash to invest">Now</TableHeader>
        <TableHeader class="numeric">Target</TableHeader>
        <TableHeader class="numeric">After trades</TableHeader>
        <TableHeader class="numeric" title="Target minus after trades">Gap</TableHeader>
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
        <TableCell>Cash</TableCell>
        <TableCell class="numeric">{pct(review.currentCashWeight)}</TableCell>
        <TableCell class="numeric">n/a</TableCell>
        <TableCell class="numeric">{pct(review.projectedCashWeight)}</TableCell>
        <TableCell class="numeric">n/a</TableCell>
      </TableRow>
    </TableBody>
  </Table>
</div>

<style>
  .scroll {
    max-inline-size: 100%;
    overflow-x: auto;
  }
</style>
