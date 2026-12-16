<script lang="ts">
  import { niceTicks } from "../charts-data.ts";
  import type { DotRow, Mark, Series } from "./chart-style.ts";

  export let name: string;
  export let rows: DotRow[];
  export let series: Series[];
  /** Series index pair whose change is printed as an arrow at the end of each row. */
  export let change: [number, number] | undefined = undefined;
  export let axisLabel: string;

  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  const rowH = 28;
  const margin = { top: 4, right: 58, bottom: 22, left: 44 };
  let width = 320;
  let active = 0;

  $: max = Math.max(0.01, ...rows.flatMap((row) => row.values));
  $: ticks = niceTicks(0, max, 4);
  $: hi = ticks[ticks.length - 1];
  $: innerW = Math.max(40, width - margin.left - margin.right);
  $: height = margin.top + rows.length * rowH + margin.bottom;
  $: x = (v: number) => margin.left + (v / hi) * innerW;
  $: if (active > rows.length - 1) active = Math.max(0, rows.length - 1);

  const shape = (mark: Mark, cx: number, cy: number) =>
    mark === "diamond"
      ? `M${cx},${cy - 5.5}L${cx + 5.5},${cy}L${cx},${cy + 5.5}L${cx - 5.5},${cy}Z`
      : `M${cx},${cy - 5.5}L${cx + 5.5},${cy + 4.5}L${cx - 5.5},${cy + 4.5}Z`;
  const arrow = (row: DotRow) => {
    if (!change) return "";
    const delta = (row.values[change[1]] - row.values[change[0]]) * 100;
    if (Math.abs(delta) < 0.05) return "= 0.0";
    return `${delta > 0 ? "\u2191 +" : "\u2193 \u2212"}${Math.abs(delta).toFixed(1)}`;
  };
  const describe = (row: DotRow) =>
    `${row.label}: ${series.map((s, i) => `${s.name} ${pct(row.values[i])}`).join(", ")}`;
  function move(event: KeyboardEvent) {
    const next = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: rows.length - 1 }[
      event.key as "ArrowDown"
    ];
    if (next === undefined) return;
    event.preventDefault();
    active = Math.min(rows.length - 1, Math.max(0, next));
    (event.currentTarget as Element).querySelectorAll<SVGGElement>("[data-row]")[active]?.focus();
  }
</script>

<div class="dots" bind:clientWidth={width}>
  <ul class="legend bx--type-label-01">
    {#each series as s (s.name)}
      <li>
        <svg width="14" height="14" aria-hidden="true">
          {#if s.mark === "circle"}
            <circle cx="7" cy="7" r="5" fill="#161616" />
          {:else}
            <path d={shape(s.mark, 7, 7)} fill="#161616" />
          {/if}
        </svg>
        {s.name}
      </li>
    {/each}
  </ul>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <svg
    {width}
    {height}
    viewBox="0 0 {width} {height}"
    role="group"
    aria-label="{name}. Use up and down arrow keys to move between tickers."
    on:keydown={move}
  >
    {#each ticks as tick (tick)}
      <line class="grid" x1={x(tick)} x2={x(tick)} y1={margin.top} y2={height - margin.bottom} />
      <text class="tick" x={x(tick)} y={height - 6} text-anchor="middle">{tick * 100}%</text>
    {/each}
    {#each rows as row, r (row.label)}
      {@const cy = margin.top + r * rowH + rowH / 2}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <g
        data-row
        role="img"
        aria-label={describe(row)}
        tabindex={r === active ? 0 : -1}
        class:on={r === active}
        on:focus={() => (active = r)}
        on:pointerenter={() => (active = r)}
      >
        <rect class="hit" x="0" y={cy - rowH / 2} {width} height={rowH} />
        <text class="tick name" x={margin.left - 6} y={cy} text-anchor="end" dy="0.32em">
          {row.label}
        </text>
        <line
          class="span"
          x1={x(Math.min(...row.values))}
          x2={x(Math.max(...row.values))}
          y1={cy}
          y2={cy}
        />
        {#each series as s, i (s.name)}
          {#if s.mark === "circle"}
            <circle class="mark" cx={x(row.values[i])} {cy} r="5" />
          {:else}
            <path class="mark" d={shape(s.mark, x(row.values[i]), cy)} />
          {/if}
        {/each}
        {#if change}
          <text class="tick delta" x={width - 4} y={cy} text-anchor="end" dy="0.32em">
            {arrow(row)}
          </text>
        {/if}
      </g>
    {/each}
  </svg>
  <p class="readout bx--type-label-01" aria-live="polite">
    {rows[active] ? describe(rows[active]) : ""}
  </p>
  <p class="axis bx--type-label-01">{axisLabel}</p>
  <div class="sr">
    <table>
      <caption>{name}</caption>
      <thead>
        <tr
          ><th>Ticker</th>{#each series as s (s.name)}<th>{s.name}</th>{/each}</tr
        >
      </thead>
      <tbody>
        {#each rows as row (row.label)}
          <tr
            ><td>{row.label}</td>{#each row.values as v}<td>{pct(v)}</td>{/each}</tr
          >
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .dots {
    min-inline-size: 0;
  }
  svg {
    display: block;
    max-inline-size: 100%;
  }
  .legend {
    list-style: none;
    padding: 0;
    margin: 0 0 var(--cds-spacing-03);
    display: flex;
    flex-wrap: wrap;
    gap: var(--cds-spacing-02) var(--cds-spacing-05);
  }
  .legend li {
    display: inline-flex;
    align-items: center;
    gap: var(--cds-spacing-02);
  }
  .grid {
    stroke: var(--cds-border-subtle);
  }
  .tick {
    font-size: 12px;
    fill: var(--cds-text-secondary);
    font-variant-numeric: tabular-nums;
  }
  .name,
  .delta {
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
  .span {
    stroke: var(--cds-icon-secondary);
    stroke-width: 2;
  }
  .mark {
    fill: #161616;
    stroke: #ffffff;
    stroke-width: 1;
  }
  .readout {
    margin-block-start: var(--cds-spacing-03);
    min-block-size: 1rem;
  }
  .axis {
    color: var(--cds-text-secondary);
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
