<script lang="ts">
  import { dendrogramLinks, rankedPairs } from "../charts-data.ts";
  import type { ChartData } from "../charts-data.ts";
  import { NEAR_DUPLICATE_CORRELATION } from "../risk.ts";

  export let correlation: ChartData["correlation"];
  export let name: string;

  /** Above this many tickers cells get too small to print values; a ranked list replaces the map. */
  const MAX_MAP = 12;

  const label = 52;
  const tree = 36;
  let width = 320;
  let active = { r: 0, c: 0 };

  $: order = correlation.order;
  $: n = order.length;
  $: shown = n >= 2 && n <= MAX_MAP;
  $: cell = Math.min(56, Math.max(16, Math.floor((width - label - tree) / n)));
  $: top = 20;
  $: size = cell * n;
  $: dendro = dendrogramLinks(order, correlation.merges);
  $: pairs = rankedPairs(order, correlation.matrix, 10);
  $: text = (v: number) => (cell < 44 ? v.toFixed(2).replace(/^(-?)0\./, "$1.") : v.toFixed(2));
  $: near = (v: number, r: number, c: number) => r !== c && v >= NEAR_DUPLICATE_CORRELATION;
  $: tx = (h: number) => tree - 4 - (h / dendro.maxHeight) * (tree - 8);
  $: py = (i: number) => top + i * cell + cell / 2;

  function move(event: KeyboardEvent) {
    const d = {
      ArrowRight: [0, 1],
      ArrowLeft: [0, -1],
      ArrowDown: [1, 0],
      ArrowUp: [-1, 0],
    }[event.key as "ArrowUp"];
    if (!d) return;
    event.preventDefault();
    active = {
      r: Math.min(n - 1, Math.max(0, active.r + d[0])),
      c: Math.min(n - 1, Math.max(0, active.c + d[1])),
    };
  }
  $: readout = shown
    ? `${order[active.r]} and ${order[active.c]}: correlation ${correlation.matrix[active.r][active.c].toFixed(2)}`
    : "";
</script>

<div class="corr" bind:clientWidth={width}>
  {#if shown}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <svg
      {width}
      height={top + size + 4}
      viewBox="0 0 {width} {top + size + 4}"
      role="group"
      aria-label="{name}. Use arrow keys to move between cells."
      tabindex="0"
      on:keydown={move}
    >
      <g aria-hidden="true">
        {#each dendro.links as link}
          <path
            class="link"
            d="M{tx(link.h1)},{py(link.x1)}H{tx(link.h)}V{py(link.x2)}H{tx(link.h2)}"
            fill="none"
          />
        {/each}
        {#each order as ticker, i (ticker)}
          <text class="tick" x={tree + label - 4} y={py(i)} text-anchor="end" dy="0.32em">
            {ticker}
          </text>
          <text class="tick" x={tree + label + i * cell + cell / 2} y={12} text-anchor="middle">
            {ticker.length > cell / 6.5
              ? ticker.slice(0, Math.max(2, Math.floor(cell / 6.5)))
              : ticker}
          </text>
        {/each}
        {#each correlation.matrix as row, r}
          {#each row as value, c}
            {@const strength = Math.max(0, value)}
            <g>
              <rect
                x={tree + label + c * cell}
                y={top + r * cell}
                width={cell}
                height={cell}
                fill="#0f62fe"
                fill-opacity={strength}
                stroke="#ffffff"
                stroke-width="1"
              />
              <text
                class="val"
                class:light={strength > 0.5}
                x={tree + label + c * cell + cell / 2}
                y={top + r * cell + cell / 2}
                text-anchor="middle"
                dy="0.32em"
              >
                {text(value)}
              </text>
              {#if near(value, r, c)}
                <rect
                  class="dup"
                  x={tree + label + c * cell + 1.5}
                  y={top + r * cell + 1.5}
                  width={cell - 3}
                  height={cell - 3}
                  fill="none"
                />
              {/if}
            </g>
          {/each}
        {/each}
        <rect
          class="cursor"
          x={tree + label + active.c * cell + 1}
          y={top + active.r * cell + 1}
          width={cell - 2}
          height={cell - 2}
          fill="none"
        />
      </g>
    </svg>
    <p class="readout bx--type-label-01" aria-live="polite">{readout}</p>
    <p class="key bx--type-label-01">
      <svg width="14" height="14" aria-hidden="true">
        <rect class="dup" x="2" y="2" width="10" height="10" fill="none" />
      </svg>
      Outlined: correlation at or above {NEAR_DUPLICATE_CORRELATION.toFixed(2)}.
    </p>
    <div class="sr">
      <table>
        <caption>{name}</caption>
        <thead>
          <tr
            ><th></th>{#each order as t}<th>{t}</th>{/each}</tr
          >
        </thead>
        <tbody>
          {#each correlation.matrix as row, r}
            <tr
              ><th>{order[r]}</th>{#each row as v}<td>{v.toFixed(2)}</td>{/each}</tr
            >
          {/each}
        </tbody>
      </table>
    </div>
  {:else}
    <p class="bx--type-body-01">
      {n < 2
        ? "A correlation map needs at least two holdings."
        : `Too many holdings for a readable map (${n}). Highest pairs instead.`}
    </p>
    {#if n >= 2}
      <ol class="pairs" aria-label="Highest correlations">
        {#each pairs as pair (pair.a + pair.b)}
          <li>
            <span>{pair.a} and {pair.b}</span>
            <strong class="num">{pair.correlation.toFixed(2)}</strong>
          </li>
        {/each}
      </ol>
    {/if}
  {/if}
</div>

<style>
  .corr {
    min-inline-size: 0;
  }
  svg {
    display: block;
    max-inline-size: 100%;
  }
  svg[tabindex]:focus-visible {
    outline: 2px solid var(--cds-focus);
    outline-offset: 2px;
  }
  .link {
    stroke: var(--cds-icon-secondary);
    stroke-width: 1.5;
  }
  .tick {
    font-size: 12px;
    fill: var(--cds-text-primary);
  }
  .val {
    font-size: 12px;
    fill: #161616;
    font-variant-numeric: tabular-nums;
  }
  .val.light {
    fill: #ffffff;
  }
  .dup {
    stroke: #161616;
    stroke-width: 2.5;
    stroke-dasharray: 4 2;
  }
  .cursor {
    stroke: var(--cds-focus);
    stroke-width: 2;
  }
  .readout {
    margin-block-start: var(--cds-spacing-03);
    min-block-size: 1rem;
  }
  .key {
    display: flex;
    align-items: center;
    gap: var(--cds-spacing-02);
    color: var(--cds-text-secondary);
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
  .num {
    font-variant-numeric: tabular-nums;
  }
  .sr {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
