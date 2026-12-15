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
  import type { LookbackYears } from "../alignment";
  import type { TradePlan } from "../trade-plan";
  import type { AllocationReview } from "../allocation-review";
  import type { TariffResult } from "../fees/easyequities-tariff";
  import type { FeeProfileId } from "../fees/fee-profile";
  import AllocationTable from "./AllocationTable.svelte";

  export let weights: Record<string, number>;
  export let plan: TradePlan;
  export let review: AllocationReview;
  export let profile: FeeProfileId;
  export let tariff: TariffResult;
  export let startDate: string;
  export let endDate: string;
  export let stale: boolean;
  export let storageAvailable: boolean;
  export let lookbackYears: LookbackYears;
</script>

<Stack gap={5}>
  <div role="status" aria-live="polite" class="bx--type-body-01">
    <p>
      Aligned return window: {startDate} to {endDate} ({lookbackYears}-year window).
    </p>
  </div>
  {#if stale}
    <InlineNotification
      lowContrast
      hideCloseButton
      kind="warning"
      title="Stale history:"
      subtitle="Using stale history by your explicit choice; the effective end date is {endDate}."
    />
  {/if}
  {#if !storageAvailable}
    <InlineNotification
      lowContrast
      hideCloseButton
      kind="info"
      title="Storage unavailable:"
      subtitle="Browser storage is unavailable; fetched history is only available in memory for this session."
    />
  {/if}
  <section>
    <h3 class="bx--type-heading-02">HRP target weights</h3>
    <Table size="short" useStaticWidth>
      <TableHead>
        <TableRow>
          <TableHeader>Ticker</TableHeader>
          <TableHeader class="numeric">Weight</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {#each Object.entries(weights) as [symbol, weight]}
          <TableRow>
            <TableCell>{symbol}</TableCell>
            <TableCell class="numeric">{(weight * 100).toFixed(2)}%</TableCell>
          </TableRow>
        {/each}
      </TableBody>
    </Table>
  </section>
  <section>
    <h3 class="bx--type-heading-02">Allocation: current, target and projected</h3>
    <AllocationTable {review} />
  </section>
  <section>
    <h3 class="bx--type-heading-02">Manual trade estimates (ZAR)</h3>
    {#if plan.trades.length}
      <Table size="short" useStaticWidth>
        <TableHead>
          <TableRow>
            <TableHeader>Trade</TableHeader>
            <TableHeader class="numeric">Gross</TableHeader>
            <TableHeader class="numeric">Estimated fee</TableHeader>
            <TableHeader class="numeric">Cash impact</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {#each plan.trades as trade}
            <TableRow>
              <TableCell>{trade.side === "buy" ? "Buy" : "Sell"} {trade.ticker}</TableCell>
              <TableCell class="numeric">{trade.grossZar.toFixed(2)}</TableCell>
              <TableCell class="numeric">{trade.estimatedFeeZar.toFixed(2)}</TableCell>
              <TableCell class="numeric">{trade.cashImpactZar.toFixed(2)}</TableCell>
            </TableRow>
          {/each}
        </TableBody>
      </Table>
    {:else}
      <p class="bx--type-body-01">
        No trades are estimated for the current holdings and investment amount.
      </p>
    {/if}
  </section>
  <p class="bx--type-body-01">
    Estimated fees: {plan.totalFeesZar.toFixed(2)}. Residual cash: {plan.residualCashZar.toFixed(
      2,
    )}.
  </p>
  <p class="bx--type-body-01">
    Fee profile: {profile === "easyequities"
      ? `EasyEquities estimate, tariff ${tariff.ok ? tariff.tariff.version : "unavailable"}`
      : "Standard (your own rates)"}.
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
