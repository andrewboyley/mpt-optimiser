<script lang="ts">
  import {
    InlineNotification,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
  } from "carbon-components-svelte";
  import type { Analysis } from "../analysis";
  import AllocationTable from "./AllocationTable.svelte";
  import TradeReview from "./TradeReview.svelte";

  export let result: Analysis;
  export let onSwitchToStandard: () => void;
</script>

<Stack gap={5}>
  <div role="status" aria-live="polite" class="bx--type-body-01">
    <p>
      Aligned return window: {result.startDate} to {result.endDate} ({result.lookbackYears}-year
      window).
    </p>
  </div>
  {#if result.stale}
    <InlineNotification
      lowContrast
      hideCloseButton
      kind="warning"
      title="Stale history:"
      subtitle="Using stale history by your explicit choice; the effective end date is {result.endDate}."
    />
  {/if}
  {#if !result.storageAvailable}
    <InlineNotification
      lowContrast
      hideCloseButton
      kind="info"
      title="Storage unavailable:"
      subtitle="Browser storage is unavailable; fetched history is only available in memory for this session."
    />
  {/if}
  <TradeReview review={result.tradeReview} {onSwitchToStandard} />
  <section>
    <h3 class="bx--type-heading-02">HRP target weights</h3>
    {#if result.tradeReview.kind === "unavailable"}
      <p class="bx--type-helper-text-01 secondary">
        Allocation only: these weights are the intended asset mix, not a trade recommendation.
      </p>
    {/if}
    <Table size="short" useStaticWidth>
      <TableHead>
        <TableRow>
          <TableHeader>Ticker</TableHeader>
          <TableHeader class="numeric">Weight</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {#each Object.entries(result.weights) as [symbol, weight]}
          <TableRow>
            <TableCell>{symbol}</TableCell>
            <TableCell class="numeric">{(weight * 100).toFixed(2)}%</TableCell>
          </TableRow>
        {/each}
      </TableBody>
    </Table>
  </section>
  {#if result.review}
    <section>
      <h3 class="bx--type-heading-02">Allocation: current, target and projected</h3>
      <p class="bx--type-helper-text-01 secondary">
        Explains the effect of the proposed trades above. Target is the intended asset mix.
      </p>
      <AllocationTable review={result.review} />
    </section>
  {/if}
  <p class="bx--type-body-01">
    Fee profile: {result.feeProfileLabel}.
  </p>
  <p class="bx--type-helper-text-01 secondary">
    Estimate for manual review only; no broker connection or orders.
  </p>
</Stack>

<style>
  .secondary {
    color: var(--cds-text-secondary);
  }
  :global(.numeric) {
    text-align: end;
    font-variant-numeric: tabular-nums;
  }
</style>
