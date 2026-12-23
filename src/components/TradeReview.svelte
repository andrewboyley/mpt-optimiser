<script lang="ts">
  import { tick } from "svelte";
  import {
    Button,
    CopyButton,
    InlineNotification,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
  } from "carbon-components-svelte";
  import ArrowDown from "carbon-components-svelte/src/icons/ArrowDown.svelte";
  import ArrowUp from "carbon-components-svelte/src/icons/ArrowUp.svelte";
  import ChevronDown from "carbon-components-svelte/src/icons/ChevronDown.svelte";
  import Download from "carbon-components-svelte/src/icons/Download.svelte";
  import type { AllocationReview } from "../allocation-review.ts";
  import { formatMoney, walletLabel } from "../format.ts";
  import { tradesCsv, tradesText } from "../trade-export.ts";
  import type { TradeReview, TradeReviewRow } from "../trade-review.ts";
  import {
    amountShare,
    feeFlag,
    largestByWallet,
    signedAmount,
    walletOverview,
    weightBar,
    weightScale,
  } from "../trade-visuals.ts";
  import TradeSummary from "./TradeSummary.svelte";
  import TradeWeightBar from "./TradeWeightBar.svelte";

  /** A plain space after the currency code lets a narrow cell wrap it. */
  const money = (amount: number, currency: string) =>
    formatMoney(amount, currency).replace("\u00a0", " ");

  export let review: TradeReview;
  export let allocation: AllocationReview | undefined = undefined;
  export let heading: HTMLElement | undefined = undefined;

  $: largest = review.kind === "ready" ? largestByWallet(review.rows) : {};
  $: scale = weightScale(allocation?.rows ?? []);
  $: overview = review.kind === "ready" ? walletOverview(review) : [];
  let folded: Record<string, boolean> = {};
  const slug = (name: string) =>
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const csvHref = (rows: TradeReviewRow[]) =>
    "data:text/csv;charset=utf-8," + encodeURIComponent(tradesCsv(rows));
  /** Opens the wallet if folded, then moves focus to its heading so a screen reader lands there. */
  async function jump(event: Event, id: string) {
    event.preventDefault();
    folded[id] = false;
    await tick();
    const target = document.getElementById(`wallet-${id}`);
    target?.focus();
    target?.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }
  const weightBarFor = (ticker: string) => {
    const row = allocation?.rows.find((r) => r.ticker === ticker);
    return row ? weightBar(row, scale) : undefined;
  };
</script>

{#snippet trades(rows: TradeReviewRow[], name: string)}
  <Table size="short" class="trades" aria-label={name}>
    <TableHead>
      <TableRow>
        <TableHeader>Step and action</TableHeader>
        <TableHeader>Ticker</TableHeader>
        <TableHeader class="numeric">Amount</TableHeader>
        <TableHeader class="numeric">Fee</TableHeader>
      </TableRow>
    </TableHead>
    <TableBody>
      {#each rows as row (row.id)}
        {@const bar = weightBarFor(row.ticker)}
        {@const flag = feeFlag(row)}
        <TableRow>
          <TableCell class="side {row.side}">
            <span class="step">{row.step}</span>
            {row.sideLabel}
          </TableCell>
          <TableCell>
            <strong class="ticker">{row.ticker}</strong>
            {#if bar}<TradeWeightBar {bar} />{/if}
          </TableCell>
          <TableCell class="numeric amount {row.side}">
            <span class="figure">
              {#if row.side === "buy"}<ArrowUp size={16} aria-hidden="true" />{:else}<ArrowDown
                  size={16}
                  aria-hidden="true"
                />{/if}
              <span class="money"
                >{signedAmount(row.side, money(row.grossAmount, row.currency))}</span
              >
            </span>
            <span
              class="databar {row.side}"
              style="inline-size: {amountShare(row.grossAmount, largest[row.walletId])}%"
              aria-hidden="true"
            ></span>
          </TableCell>
          <TableCell class="numeric fee">
            {money(row.estimatedFeeAmount, row.currency)}
            {#if flag}<span class="flag">{flag}</span>{/if}
          </TableCell>
        </TableRow>
      {/each}
    </TableBody>
  </Table>
{/snippet}

<section aria-labelledby="proposed-trades">
  <div class="head">
    <h3 id="proposed-trades" class="bx--type-heading-02" tabindex="-1" bind:this={heading}>
      {review.kind === "ready" || review.kind === "none" ? review.title : "Proposed trades"}
    </h3>
    {#if review.kind === "ready"}
      <div class="toolbar">
        <CopyButton
          iconDescription="Copy trades"
          feedback="Copied"
          text={tradesText(review.rows, review.wallets.length)}
        />
        <Button
          kind="ghost"
          icon={Download}
          iconDescription="Download CSV"
          tooltipPosition="left"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(tradesCsv(review.rows))}
          download="trades.csv"
        />
      </div>
    {/if}
  </div>
  {#if review.kind === "unavailable"}
    <InlineNotification
      lowContrast
      hideCloseButton
      kind="warning"
      title="Trade plan unavailable:"
      subtitle={review.message}
    />
  {:else if review.kind === "none"}
    <p class="bx--type-body-01 none">{review.noTradeMessage}</p>
    {#if review.limitedNote}
      <p class="bx--type-helper-text-01 secondary">{review.limitedNote}</p>
    {/if}
    {#if review.skippedNote}
      <p class="bx--type-helper-text-01 secondary">{review.skippedNote}</p>
    {/if}
  {:else}
    <p class="bx--type-body-compact-01 trades-intro order-note">
      {review.orderNote} In the trades below, pt means percentage points of your portfolio.
    </p>
    {#if overview.length > 1}
      <nav class="strip" aria-label="Wallets in proposed trades">
        <ul>
          {#each overview as item (item.id)}
            <li>
              <a href={`#wallet-${item.id}`} on:click={(e) => jump(e, item.id)}>
                <span class="bx--type-heading-compact-01">{item.label}</span>
                <span class="bx--type-helper-text-01">{item.status}</span>
              </a>
            </li>
          {/each}
        </ul>
      </nav>
    {/if}
    {#each review.walletSections as section, index (section.id)}
      {@const wallet = review.wallets.find((w) => w.id === section.id)!}
      {@const rows = review.rows.filter((r) => r.walletId === section.id)}
      {@const info = overview[index]}
      {@const open = !folded[section.id]}
      <section class="wallet" aria-labelledby={`wallet-${section.id}`}>
        <div class="wallet-head">
          <h4 class="bx--type-heading-02" id={`wallet-${section.id}`} tabindex="-1">
            {#if rows.length}
              <button
                type="button"
                class="fold"
                aria-expanded={open}
                aria-controls={`wallet-body-${section.id}`}
                on:click={() => (folded[section.id] = open)}
              >
                {info.label}
                <span class="chevron" class:open aria-hidden="true"><ChevronDown size={16} /></span>
              </button>
            {:else}
              {info.label}
            {/if}
          </h4>
          {#if rows.length}
            <span class="status bx--type-label-01">{info.status}</span>
            {#if overview.length > 1}
              <div class="toolbar">
                <CopyButton
                  iconDescription={`Copy trades for ${info.label}`}
                  feedback="Copied"
                  text={tradesText(rows, 2)}
                />
                <Button
                  kind="ghost"
                  icon={Download}
                  iconDescription={`Download CSV for ${info.label}`}
                  tooltipPosition="left"
                  href={csvHref(rows)}
                  download={`trades-${slug(wallet.name)}.csv`}
                />
              </div>
            {/if}
          {/if}
        </div>
        {#if section.emptyReason}
          <p class="bx--type-body-compact-01">{section.emptyReason}</p>
        {:else}
          <p class="wallet-line bx--type-body-compact-01">{info.line}</p>
        {/if}
        <div id={`wallet-body-${section.id}`} hidden={!open}>
          {#if open}
            {#if rows.length}
              <details class="totals">
                <summary class="bx--type-label-01">Totals and funding</summary>
                <TradeSummary {wallet} {rows} label={`Trade totals ${wallet.name}`} />
              </details>
            {/if}
            {#if section.notes.length}
              <ul class="notes bx--type-helper-text-01">
                {#each section.notes as note (note)}<li>{note}</li>{/each}
              </ul>
            {/if}
            {#if rows.length}{@render trades(rows, `${wallet.name} trades`)}{/if}
          {/if}
        </div>
      </section>
    {/each}
  {/if}
</section>

<style>
  .secondary {
    color: var(--cds-text-secondary);
  }
  .none {
    margin-block: var(--cds-spacing-03);
  }
  .trades-intro {
    margin: var(--cds-spacing-03) 0 var(--cds-spacing-07);
    color: var(--cds-text-secondary);
    max-inline-size: 65ch;
  }
  .wallet {
    margin-block-start: var(--cds-spacing-07);
    padding-block-start: var(--cds-spacing-05);
    border-block-start: 1px solid var(--cds-border-subtle);
  }
  .trades-intro + .wallet {
    margin-block-start: 0;
  }
  .wallet-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--cds-spacing-02) var(--cds-spacing-04);
    margin-block-end: var(--cds-spacing-03);
  }
  .wallet-head h4 {
    margin: 0;
    flex: 1 1 auto;
    min-inline-size: 0;
  }
  .wallet-head h4:focus-visible {
    outline: 2px solid var(--cds-focus);
    outline-offset: 2px;
  }
  .fold {
    display: inline-flex;
    align-items: center;
    gap: var(--cds-spacing-03);
    min-block-size: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    text-align: start;
  }
  .fold:focus-visible {
    outline: 2px solid var(--cds-focus);
    outline-offset: 2px;
  }
  .chevron {
    display: inline-flex;
    transition: transform 110ms ease;
  }
  .chevron.open {
    transform: rotate(180deg);
  }
  @media (prefers-reduced-motion: reduce) {
    .chevron {
      transition: none;
    }
  }
  .status {
    color: var(--cds-text-secondary);
  }
  .wallet > p {
    margin: 0 0 var(--cds-spacing-04);
  }
  .wallet-line {
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .totals {
    margin-block-end: var(--cds-spacing-04);
  }
  .totals summary {
    display: flex;
    align-items: center;
    min-block-size: 2.75rem;
    cursor: pointer;
    color: var(--cds-link-primary);
  }
  .totals summary:focus-visible {
    outline: 2px solid var(--cds-focus);
    outline-offset: 2px;
  }
  .strip ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
    gap: var(--cds-spacing-03);
    margin: 0 0 var(--cds-spacing-05);
    padding: 0;
    list-style: none;
  }
  .strip a {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-block-size: 2.75rem;
    block-size: 100%;
    box-sizing: border-box;
    padding: var(--cds-spacing-03) var(--cds-spacing-04);
    background: var(--cds-layer);
    border: 1px solid var(--cds-border-subtle);
    color: var(--cds-text-primary);
    text-decoration: none;
  }
  .strip a:hover {
    background: var(--cds-layer-hover);
  }
  .strip a:focus-visible {
    outline: 2px solid var(--cds-focus);
    outline-offset: -2px;
  }
  .strip a span + span {
    color: var(--cds-text-secondary);
  }
  .notes {
    margin: 0 0 var(--cds-spacing-05);
    padding: 0;
    list-style: none;
    color: var(--cds-text-secondary);
    display: grid;
    gap: var(--cds-spacing-03);
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    min-inline-size: 0;
    align-items: center;
    justify-content: space-between;
    gap: var(--cds-spacing-03);
    margin-block-end: var(--cds-spacing-03);
  }
  .toolbar {
    display: flex;
    align-items: center;
    gap: var(--cds-spacing-02);
  }
  .toolbar :global(.bx--btn),
  .toolbar :global(.bx--copy-btn) {
    min-inline-size: 2.75rem;
    min-block-size: 2.75rem;
  }
  h3 {
    scroll-margin-block-start: 8rem;
  }
  .ticker {
    display: block;
    font-weight: 600;
  }
  .step {
    font-variant-numeric: tabular-nums;
    margin-inline-end: var(--cds-spacing-02);
  }
  section :global(td.side) {
    font-weight: 600;
  }
  section :global(td.amount) {
    font-weight: 600;
  }
  section :global(td.amount.buy) {
    color: #0e6027;
  }
  section :global(td.amount.sell) {
    color: #a2191f;
  }
  .figure {
    display: inline-flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    gap: var(--cds-spacing-02);
    font-variant-numeric: tabular-nums;
  }
  .money {
    text-align: end;
  }
  /* Carbon keeps cells on one line; at 320px the currency code has to drop above the figure. */
  section :global(td.amount),
  section :global(td.fee) {
    white-space: normal;
  }
  .databar {
    display: block;
    block-size: 4px;
    margin-block-start: var(--cds-spacing-03);
    margin-inline-start: auto;
  }
  .databar.buy {
    background: var(--cds-support-success);
  }
  .databar.sell {
    background: var(--cds-support-error);
  }
  section :global(.bx--data-table td.numeric),
  section :global(.bx--data-table th.numeric) {
    text-align: end;
  }
  .flag {
    display: block;
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: end;
    font-size: 0.75rem;
    font-weight: 400;
    color: #8a3800;
  }
  section :global(td.fee) {
    color: var(--cds-text-secondary);
  }
  section :global(.bx--data-table td) {
    vertical-align: top;
    padding-block: var(--cds-spacing-03);
  }
  section :global(.bx--data-table--short td) {
    block-size: auto;
  }
  section :global(.bx--data-table th.nowrap) {
    white-space: nowrap;
  }
  section :global(.bx--data-table th) {
    white-space: normal;
    word-break: keep-all;
    overflow-wrap: normal;
    vertical-align: bottom;
  }
  @media (max-width: 41.99rem) {
    section :global(.bx--data-table td),
    section :global(.bx--data-table th) {
      padding-inline: var(--cds-spacing-02);
    }
    section :global(td.amount),
    section :global(td.fee),
    section :global(.bx--data-table th) {
      font-size: 0.75rem;
    }
    section :global(.bx--data-table td:first-child),
    section :global(.bx--data-table th:first-child) {
      padding-inline-start: var(--cds-spacing-02);
    }
    section :global(.bx--data-table td:last-child),
    section :global(.bx--data-table th:last-child) {
      padding-inline-end: var(--cds-spacing-02);
    }
    .figure :global(svg) {
      inline-size: 0.75rem;
      block-size: 0.75rem;
    }
    section :global(.bx--data-table td),
    section :global(.bx--data-table th) {
      letter-spacing: 0;
    }
    .figure {
      gap: 0;
    }
  }
  @media (max-width: 22.5rem) {
    section :global(.bx--data-table td),
    section :global(.bx--data-table th),
    section :global(.bx--data-table td:first-child),
    section :global(.bx--data-table th:first-child),
    section :global(.bx--data-table td:last-child),
    section :global(.bx--data-table th:last-child) {
      padding-inline: 0.25rem;
    }
    .figure :global(svg) {
      display: none;
    }
    section :global(td.amount),
    section :global(td.fee),
    section :global(.bx--data-table th) {
      font-size: 0.75rem;
    }
    section :global(.bx--data-table td.amount),
    section :global(.bx--data-table td.fee) {
      white-space: normal;
    }
  }
</style>
