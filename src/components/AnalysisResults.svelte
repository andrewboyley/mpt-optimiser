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
  import { buildTradeReview } from "../trade-review.ts";
  import AllocationTable from "./AllocationTable.svelte";
  import TradeReview from "./TradeReview.svelte";

  export let weights: Record<string, number>;
  export let plan: TradePlan | undefined = undefined;
  export let review: AllocationReview | undefined = undefined;
  export let planUnavailable:
    | { reason: string; nextStep: string; offerStandardSwitch?: boolean }
    | undefined = undefined;
  export let onSwitchToStandard: () => void;
  export let profile: FeeProfileId;
  export let tariff: TariffResult;
  export let startDate: string;
  export let endDate: string;
  export let stale: boolean;
  export let storageAvailable: boolean;
  export let lookbackYears: LookbackYears;

  $: tradeReview = plan ? buildTradeReview(plan) : undefined;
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
  <TradeReview review={tradeReview} unavailable={planUnavailable} {onSwitchToStandard} />
  <section>
    <h3 class="bx--type-heading-02">HRP target weights</h3>
    {#if !tradeReview}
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
        {#each Object.entries(weights) as [symbol, weight]}
          <TableRow>
            <TableCell>{symbol}</TableCell>
            <TableCell class="numeric">{(weight * 100).toFixed(2)}%</TableCell>
          </TableRow>
        {/each}
      </TableBody>
    </Table>
  </section>
  {#if review}
    <section>
      <h3 class="bx--type-heading-02">Allocation: current, target and projected</h3>
      <p class="bx--type-helper-text-01 secondary">
        Explains the effect of the proposed trades above. Target is the intended asset mix.
      </p>
      <AllocationTable {review} />
    </section>
  {/if}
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
