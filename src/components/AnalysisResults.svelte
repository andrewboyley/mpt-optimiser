<script lang="ts">
  import {
    Accordion,
    AccordionItem,
    InlineNotification,
    Stack,
    Tag,
  } from "carbon-components-svelte";
  import type { Analysis } from "../analysis";
  import WeightMoves from "./WeightMoves.svelte";
  import { targetMoves, weightMoves } from "../allocation-review.ts";
  import RiskReview from "./RiskReview.svelte";
  import TradeReview from "./TradeReview.svelte";

  export let result: Analysis;
  /** Bound by the parent so focus can move to the trades heading after an analysis. */
  export let tradesHeading: HTMLElement | undefined = undefined;
</script>

<Stack gap={5}>
  <div role="status" aria-live="polite">
    <span title="{result.startDate} to {result.endDate} ({result.lookbackYears}-year window)">
      <Tag type={result.stale ? "warm-gray" : "gray"}>
        {result.stale ? "Old prices" : "Prices"} to {result.endDate}
      </Tag>
    </span>
    <Tag type="gray">Measured in {result.homeCurrency}</Tag>
    {#each result.unadjusted as symbol}
      <Tag type="warm-gray" title="No adjusted close; close prices are used"
        >{symbol}: unadjusted</Tag
      >
    {/each}
  </div>
  {#if !result.storageAvailable}
    <InlineNotification
      lowContrast
      hideCloseButton
      kind="info"
      title="Storage unavailable:"
      subtitle="Browser storage is unavailable; fetched history is only available in memory for this session."
    />
  {/if}
  <TradeReview
    review={result.tradeReview}
    allocation={result.review}
    bind:heading={tradesHeading}
  />
  <Accordion>
    <AccordionItem title="Target weights">
      <WeightMoves
        moves={result.review ? weightMoves(result.review) : targetMoves(result.weights)}
        review={result.review}
      />
    </AccordionItem>
    <AccordionItem title="Charts">
      {#await import("./ChartsPanel.svelte") then { default: ChartsPanel }}
        <ChartsPanel {result} />
      {/await}
    </AccordionItem>
    <AccordionItem title="Risk">
      <RiskReview risk={result.risk} startDate={result.startDate} endDate={result.endDate} />
    </AccordionItem>
  </Accordion>
  <p class="bx--type-helper-text-01 secondary">
    Prices to {result.endDate}. Estimate only; no orders.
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
