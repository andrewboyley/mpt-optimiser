<script lang="ts">
  import {
    Accordion,
    AccordionItem,
    InlineNotification,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
    Tag,
  } from "carbon-components-svelte";
  import type { Analysis } from "../analysis";
  import { defaultMarket as market } from "../market/default";
  import ChartsPanel from "./ChartsPanel.svelte";
  import AllocationTable from "./AllocationTable.svelte";
  import RiskReview from "./RiskReview.svelte";
  import TradeReview from "./TradeReview.svelte";

  export let result: Analysis;
  /** Bound by the parent so focus can move to the trades heading after an analysis. */
  export let tradesHeading: HTMLElement | undefined = undefined;

  const provider = market.provider[0].toUpperCase() + market.provider.slice(1);
</script>

<Stack gap={5}>
  <div role="status" aria-live="polite">
    <span title="{result.startDate} to {result.endDate} ({result.lookbackYears}-year window)">
      <Tag type={result.stale ? "warm-gray" : "gray"}>
        {result.stale ? "Stale: prices" : "Prices"} to {result.endDate}
      </Tag>
    </span>
    <Tag type="gray">Home currency: {result.homeCurrency}</Tag>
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
      {#if result.review}
        <AllocationTable review={result.review} />
      {:else}
        <Table size="short" useStaticWidth>
          <TableHead>
            <TableRow>
              <TableHeader>Ticker</TableHeader>
              <TableHeader class="numeric">Target</TableHeader>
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
      {/if}
    </AccordionItem>
    <AccordionItem title="Charts">
      <ChartsPanel {result} />
    </AccordionItem>
    <AccordionItem title="Risk">
      <RiskReview risk={result.risk} startDate={result.startDate} endDate={result.endDate} />
    </AccordionItem>
  </Accordion>
  <p class="bx--type-helper-text-01 secondary">
    {provider} prices to {result.endDate}. Estimate only; no orders.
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
