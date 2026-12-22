<script lang="ts">
  import { niceTicks } from "../charts-data.ts";
  import type { AllocationReview, WeightMove } from "../allocation-review.ts";
  import { formatWeight } from "../format.ts";

  export let moves: WeightMove[];
  /** Full review for the text alternative, with after-trades, gap and cash; absent without a plan. */
  export let review: AllocationReview | undefined = undefined;

  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  const rowH = 48;
  const margin = { top: 4, right: 78, bottom: 22, left: 58 };
  let width = 320;
  let active = 0;

  $: paired = moves.some((m) => m.currentWeight !== null);
  $: max = Math.max(0.01, ...moves.flatMap((m) => [m.targetWeight, m.currentWeight ?? 0]));
  $: ticks = niceTicks(0, max, 3);
  $: hi = ticks[ticks.length - 1];
  $: innerW = Math.max(40, width - margin.left - margin.right);
  $: height = margin.top + moves.length * rowH + margin.bottom;
  $: x = (v: number) => margin.left + (v / hi) * innerW;
  $: if (active > moves.length - 1) active = Math.max(0, moves.length - 1);

  function move(event: KeyboardEvent) {
    const next = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: moves.length - 1 }[
      event.key as "ArrowDown"
    ];
    if (next === undefined) return;
    event.preventDefault();
    active = Math.min(moves.length - 1, Math.max(0, next));
    (event.currentTarget as Element).querySelectorAll<SVGGElement>("[data-row]")[active]?.focus();
  }
</script>

<div class="weight-moves" bind:clientWidth={width}>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <svg
    {width}
    {height}
    viewBox="0 0 {width} {height}"
    role="group"
    aria-label="Current and target weight by holding. Use up and down arrow keys to move between holdings."
    on:keydown={move}
  >
    {#each ticks as tick (tick)}
      <line class="grid" x1={x(tick)} x2={x(tick)} y1={margin.top} y2={height - margin.bottom} />
      <text class="tick" x={x(tick)} y={height - 6} text-anchor="middle">{tick * 100}%</text>
    {/each}
    {#each moves as row, r (row.ticker)}
      {@const top = margin.top + r * rowH}
      {@const hasNow = row.currentWeight !== null}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <g
        data-row
        role="img"
        aria-label={row.label}
        tabindex={r === active ? 0 : -1}
        class:on={r === active}
        on:focus={() => (active = r)}
        on:pointerenter={() => (active = r)}
      >
        <rect class="hit" x="0" y={top} {width} height={rowH} />
        <text class="name" x={margin.left - 8} y={top + 20} text-anchor="end">{row.ticker}</text>
        {#if row.moveText}
          <text class="tick" x={margin.left - 8} y={top + 36} text-anchor="end">{row.moveText}</text
          >
        {/if}
        {#if hasNow}
          <rect
            class="now"
            x={margin.left}
            y={top + 8}
            width={Math.max(1, x(row.currentWeight ?? 0) - margin.left)}
            height="14"
          />
          <text class="bar-label" x={x(row.currentWeight ?? 0) + 6} y={top + 19}>
            now {pct(row.currentWeight ?? 0)}
          </text>
        {/if}
        <rect
          class="target"
          x={margin.left}
          y={top + (hasNow ? 26 : 17)}
          width={Math.max(1, x(row.targetWeight) - margin.left)}
          height="14"
        />
        <text class="bar-label" x={x(row.targetWeight) + 6} y={top + (hasNow ? 37 : 28)}>
          {paired ? "target " : ""}{pct(row.targetWeight)}
        </text>
      </g>
    {/each}
  </svg>
  <p class="readout bx--type-label-01" aria-live="polite">
    {moves[active]?.label ?? ""}
  </p>
  <div class="sr">
    <table>
      <caption
        >Target weights by holding{review ? ", with weight now and after trades" : ""}</caption
      >
      <thead>
        <tr>
          <th>Ticker</th>
          {#if review}<th>Now</th>{/if}
          <th>Target</th>
          {#if review}<th>After trades</th><th>Gap</th>{/if}
        </tr>
      </thead>
      <tbody>
        {#if review}
          {#each review.rows as row (row.ticker)}
            <tr>
              <td>{row.ticker}</td><td>{formatWeight(row.currentWeight)}</td>
              <td>{formatWeight(row.targetWeight)}</td><td>{formatWeight(row.projectedWeight)}</td>
              <td>{formatWeight(row.gap)}</td>
            </tr>
          {/each}
          <tr>
            <td>Cash</td><td>{formatWeight(review.currentCashWeight)}</td><td>n/a</td>
            <td>{formatWeight(review.projectedCashWeight)}</td><td>n/a</td>
          </tr>
        {:else}
          {#each moves as row (row.ticker)}
            <tr><td>{row.ticker}</td><td>{formatWeight(row.targetWeight)}</td></tr>
          {/each}
        {/if}
      </tbody>
    </table>
  </div>
</div>

<style>
  .weight-moves {
    min-inline-size: 0;
  }
  svg {
    display: block;
    max-inline-size: 100%;
  }
  .grid {
    stroke: var(--cds-border-subtle);
  }
  .tick,
  .name,
  .bar-label {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .tick {
    fill: var(--cds-text-secondary);
  }
  .name {
    font-size: 14px;
    font-weight: 600;
    fill: var(--cds-text-primary);
  }
  .bar-label {
    fill: var(--cds-text-primary);
  }
  .hit {
    fill: transparent;
  }
  .on .hit {
    fill: var(--cds-layer-hover);
  }
  g:focus-visible {
    outline: 2px solid var(--cds-focus);
    outline-offset: -2px;
  }
  .now {
    fill: var(--cds-layer-accent);
    stroke: var(--cds-icon-secondary);
    stroke-width: 1.5;
  }
  .target {
    fill: var(--cds-interactive);
  }
  .readout {
    margin-block-start: var(--cds-spacing-03);
    min-block-size: 1rem;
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
