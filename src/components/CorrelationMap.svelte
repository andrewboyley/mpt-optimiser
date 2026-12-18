<script lang="ts">
  import {
    correlationTone,
    dendrogramLinks,
    niceTicks,
    rankedPairs,
    type ChartData,
  } from "../charts-data.ts";
  import { NEAR_DUPLICATE_CORRELATION } from "../risk.ts";

  export let correlation: ChartData["correlation"];
  export let name: string;

  const MAX_MAP = 12;
  const MIN_CELL = 26;
  const TREE_MIN_WIDTH = 520;
  const label = 44;
  const top = 22;
  const legendSteps = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
  let width = 320;
  let active = { r: 0, c: 0 };

  $: order = correlation.order;
  $: n = order.length;
  $: tree = width >= TREE_MIN_WIDTH ? 112 : 0;
  $: cell = Math.min(60, Math.floor((width - label - tree) / n));
  $: shown = n >= 2 && n <= MAX_MAP && cell >= MIN_CELL;
  $: axisH = tree ? 42 : 0;
  $: size = cell * n;
  $: left = tree + label;
  $: dendro = dendrogramLinks(order, correlation.merges);
  $: pairs = rankedPairs(order, correlation.matrix, tree ? 10 : 6);
  $: ticks = niceTicks(0, dendro.maxHeight, 2).filter((t) => t <= dendro.maxHeight * 1.001);
  $: tx = (h: number) => tree - 6 - (h / dendro.maxHeight) * (tree - 14);
  $: py = (i: number) => top + i * cell + cell / 2;
  $: text = (v: number) => {
    const t = Math.abs(v).toFixed(2);
    return (v < 0 ? "\u2212" : "") + (cell < 44 ? t.replace(/^0/, "") : t);
  };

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
      height={top + size + axisH + 4}
      viewBox="0 0 {width} {top + size + axisH + 4}"
      role="group"
      aria-label="{name}. Use arrow keys to move between cells."
      tabindex="0"
      on:keydown={move}
    >
      <defs>
        <pattern
          id="hatch-dark"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="6"
            stroke="#000000"
            stroke-opacity="0.28"
            stroke-width="1.5"
          />
        </pattern>
        <pattern
          id="hatch-light"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="6"
            stroke="#ffffff"
            stroke-opacity="0.4"
            stroke-width="1.5"
          />
        </pattern>
      </defs>
      <g aria-hidden="true">
        {#if tree}
          {#each dendro.links as link}
            <path
              class="link"
              d="M{tx(link.h1)},{py(link.x1)}H{tx(link.h)}V{py(link.x2)}H{tx(link.h2)}"
              fill="none"
            />
          {/each}
          <line class="axis" x1={4} x2={tree - 6} y1={top + size + 6} y2={top + size + 6} />
          {#each ticks as tick (tick)}
            <line
              class="axis"
              x1={tx(tick)}
              x2={tx(tick)}
              y1={top + size + 6}
              y2={top + size + 11}
            />
            <text class="tick" x={tx(tick)} y={top + size + 24} text-anchor="middle">
              {tick.toFixed(1)}
            </text>
          {/each}
          <text class="tick sub" x={tree / 2} y={top + size + 40} text-anchor="middle">
            Distance
          </text>
        {/if}
        {#each order as ticker, i (ticker)}
          <text class="tick" x={tree + 2} y={py(i)} dy="0.32em">{ticker}</text>
          <text class="tick" x={left + i * cell + cell / 2} y={14} text-anchor="middle">
            {ticker.length * 7.5 > cell
              ? ticker.slice(0, Math.max(2, Math.floor(cell / 7.5)))
              : ticker}
          </text>
        {/each}
        {#each correlation.matrix as row, r}
          {#each row as value, c}
            {@const tone = correlationTone(value)}
            <g>
              <rect
                class="cell"
                x={left + c * cell}
                y={top + r * cell}
                width={cell}
                height={cell}
                fill={tone.fill}
              />
              {#if tone.negative}
                <rect
                  x={left + c * cell}
                  y={top + r * cell}
                  width={cell}
                  height={cell}
                  fill={tone.text === "#ffffff" ? "url(#hatch-light)" : "url(#hatch-dark)"}
                />
              {/if}
              {#if tone.chip}
                <rect
                  x={left + c * cell + cell / 2 - 16}
                  y={top + r * cell + cell / 2 - 9}
                  width="32"
                  height="18"
                  fill="#ffffff"
                />
              {/if}
              <text
                class="val"
                fill={tone.text}
                x={left + c * cell + cell / 2}
                y={top + r * cell + cell / 2}
                text-anchor="middle"
                dy="0.32em"
              >
                {text(value)}
              </text>
              {#if r !== c && value >= NEAR_DUPLICATE_CORRELATION}
                <rect
                  class="dup"
                  x={left + c * cell + 2}
                  y={top + r * cell + 2}
                  width={cell - 4}
                  height={cell - 4}
                  fill="none"
                />
              {/if}
            </g>
          {/each}
        {/each}
        <rect
          class="cursor"
          x={left + active.c * cell + 1}
          y={top + active.r * cell + 1}
          width={cell - 2}
          height={cell - 2}
          fill="none"
        />
      </g>
    </svg>
    <p class="readout bx--type-label-01" aria-live="polite">{readout}</p>
    <div class="legend bx--type-label-01" aria-hidden="true">
      <svg
        class="steps"
        height="14"
        viewBox="0 0 {legendSteps.length * 20} 14"
        preserveAspectRatio="none"
      >
        {#each legendSteps as step, k}
          {@const tone = correlationTone(step)}
          <rect
            x={k * 20}
            y="0"
            width="20"
            height="14"
            fill={tone.fill}
            stroke="#8d8d8d"
            stroke-width="0.5"
          />
          {#if tone.negative}
            <rect
              x={k * 20}
              y="0"
              width="20"
              height="14"
              fill={tone.text === "#ffffff" ? "url(#hatch-light)" : "url(#hatch-dark)"}
            />
          {/if}
        {/each}
      </svg>
      <div class="ends"><span>&minus;1</span><span>0</span><span>+1</span></div>
    </div>
    <p class="key bx--type-label-01">
      Hatched cells are negative. Dashed outline: correlation at or above {NEAR_DUPLICATE_CORRELATION.toFixed(
        2,
      )}.
      {#if !tree}The grouping tree is hidden at this width; the pairs below rank the closest
        holdings.{/if}
    </p>
    {#if !tree}
      <ol class="pairs" aria-label="Highest correlations">
        {#each pairs as pair (pair.a + pair.b)}
          <li>
            <span>{pair.a} and {pair.b}</span><strong class="num"
              >{pair.correlation.toFixed(2)}</strong
            >
          </li>
        {/each}
      </ol>
    {/if}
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
      {#if n < 2}
        A correlation map needs at least two holdings.
      {:else if n > MAX_MAP}
        Too many holdings for a readable map ({n}). Highest pairs instead.
      {:else}
        Too narrow for a readable map of {n} holdings. Highest pairs instead.
      {/if}
    </p>
    {#if n >= 2}
      <ol class="pairs" aria-label="Highest correlations">
        {#each pairs as pair (pair.a + pair.b)}
          <li>
            <span>{pair.a} and {pair.b}</span><strong class="num"
              >{pair.correlation.toFixed(2)}</strong
            >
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
    stroke: var(--cds-text-primary);
    stroke-width: 2;
  }
  .axis {
    stroke: var(--cds-icon-secondary);
    stroke-width: 1;
  }
  .tick {
    font-size: 12px;
    fill: var(--cds-text-primary);
  }
  .sub {
    fill: var(--cds-text-secondary);
  }
  .cell {
    stroke: #ffffff;
    stroke-width: 1;
  }
  .val {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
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
  .legend {
    margin-block-start: var(--cds-spacing-03);
    max-inline-size: 18rem;
  }
  .steps {
    inline-size: 100%;
  }
  .ends {
    display: flex;
    justify-content: space-between;
  }
  .key {
    margin-block-start: var(--cds-spacing-03);
    color: var(--cds-text-secondary);
  }
  .pairs {
    list-style: none;
    padding: 0;
    margin: var(--cds-spacing-03) 0 0;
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
