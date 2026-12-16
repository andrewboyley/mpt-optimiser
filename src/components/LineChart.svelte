<script lang="ts">
  import { niceTicks } from "../charts-data.ts";
  import { seriesStyle, type Line } from "./chart-style.ts";

  /** Accessible name of the chart. */
  export let name: string;
  export let dates: string[];
  export let lines: Line[];
  export let format: (value: number) => string;
  export let tickFormat: (value: number) => string = format;
  /** Start the y axis at zero (volatility) instead of at the data. */
  export let fromZero = false;
  /** Rows of the text alternative, about one per month. */
  export let altStep = 21;

  let width = 320;
  const height = 220;
  const margin = { top: 8, right: 8, bottom: 26, left: 44 };
  let cursor = dates.length - 1;
  let keyboard = false;
  let svg: SVGSVGElement;

  $: all = lines.flatMap((line) => line.values);
  $: ticks = (() => {
    const lo = fromZero ? 0 : Math.min(...all);
    return niceTicks(lo, Math.max(...all), 4);
  })();
  $: lo = ticks[0];
  $: hi = ticks[ticks.length - 1];
  $: innerW = Math.max(40, width - margin.left - margin.right);
  $: innerH = height - margin.top - margin.bottom;
  $: x = (i: number) => margin.left + (dates.length < 2 ? 0 : (i / (dates.length - 1)) * innerW);
  $: y = (v: number) => margin.top + innerH - ((v - lo) / (hi - lo || 1)) * innerH;
  $: path = (values: number[]) => values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("");
  $: labelAt =
    innerW < 300
      ? [0, dates.length - 1]
      : [0, Math.floor((dates.length - 1) / 2), dates.length - 1];
  $: if (cursor > dates.length - 1) cursor = dates.length - 1;
  $: altRows = [
    ...dates.map((_, i) => i).filter((i) => i % altStep === 0),
    ...((dates.length - 1) % altStep ? [dates.length - 1] : []),
  ];

  function point(event: PointerEvent) {
    keyboard = false;
    const box = svg.getBoundingClientRect();
    const ratio = (event.clientX - box.left - margin.left) / innerW;
    cursor = Math.min(dates.length - 1, Math.max(0, Math.round(ratio * (dates.length - 1))));
  }
  function key(event: KeyboardEvent) {
    const step = event.shiftKey ? 21 : 1;
    const moves: Record<string, number> = {
      ArrowLeft: cursor - step,
      ArrowRight: cursor + step,
      Home: 0,
      End: dates.length - 1,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    keyboard = true;
    cursor = Math.min(dates.length - 1, Math.max(0, moves[event.key]));
  }
</script>

<div class="chart">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    class="plot"
    role="group"
    aria-label="{name}. Use left and right arrow keys to read values by date."
    tabindex="0"
    bind:clientWidth={width}
    on:keydown={key}
  >
    <svg
      bind:this={svg}
      {width}
      {height}
      viewBox="0 0 {width} {height}"
      aria-hidden="true"
      on:pointermove={point}
      on:pointerdown={point}
    >
      {#each ticks as tick (tick)}
        <line class="grid" x1={margin.left} x2={margin.left + innerW} y1={y(tick)} y2={y(tick)} />
        <text class="tick" x={margin.left - 6} y={y(tick)} text-anchor="end" dy="0.32em">
          {tickFormat(tick)}
        </text>
      {/each}
      {#each labelAt as i, k (i)}
        <text
          class="tick"
          x={x(i)}
          y={height - 8}
          text-anchor={k === 0 ? "start" : k === labelAt.length - 1 ? "end" : "middle"}
        >
          {dates[i]}
        </text>
      {/each}
      {#each lines as line, n (line.name)}
        {@const style = seriesStyle(line.style ?? n)}
        <path
          d={path(line.values)}
          fill="none"
          stroke={style.color}
          stroke-width="2"
          stroke-dasharray={style.dash}
        />
      {/each}
      <line class="cursor" x1={x(cursor)} x2={x(cursor)} y1={margin.top} y2={margin.top + innerH} />
      {#each lines as line, n (line.name)}
        {@const style = seriesStyle(line.style ?? n)}
        <circle
          cx={x(cursor)}
          cy={y(line.values[cursor])}
          r="4"
          fill="#ffffff"
          stroke={style.color}
          stroke-width="2"
        />
      {/each}
    </svg>
  </div>
  <p class="date bx--type-label-01">{dates[cursor]}</p>
  <ul class="legend bx--type-label-01" aria-live={keyboard ? "polite" : "off"}>
    {#each lines as line, n (line.name)}
      {@const style = seriesStyle(line.style ?? n)}
      <li>
        <svg width="24" height="8" aria-hidden="true">
          <line
            x1="0"
            x2="24"
            y1="4"
            y2="4"
            stroke={style.color}
            stroke-width="2"
            stroke-dasharray={style.dash}
          />
        </svg>
        <span>{line.name}</span>
        <strong class="num">{format(line.values[cursor])}</strong>
      </li>
    {/each}
  </ul>
  <div class="sr">
    <table>
      <caption>{name}, one row per month</caption>
      <thead>
        <tr>
          <th>Date</th>
          {#each lines as line (line.name)}<th>{line.name}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each altRows as i (i)}
          <tr>
            <td>{dates[i]}</td>
            {#each lines as line (line.name)}<td>{format(line.values[i])}</td>{/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .chart {
    min-inline-size: 0;
  }
  .plot {
    inline-size: 100%;
  }
  .plot:focus-visible {
    outline: 2px solid var(--cds-focus);
    outline-offset: 1px;
  }
  svg {
    display: block;
    max-inline-size: 100%;
    touch-action: pan-y;
  }
  .grid {
    stroke: var(--cds-border-subtle);
    stroke-width: 1;
  }
  .cursor {
    stroke: var(--cds-icon-secondary);
    stroke-width: 1;
  }
  .tick {
    font-size: 12px;
    fill: var(--cds-text-secondary);
    font-variant-numeric: tabular-nums;
  }
  .date {
    margin-block-start: var(--cds-spacing-03);
    color: var(--cds-text-secondary);
  }
  .legend {
    list-style: none;
    padding: 0;
    margin: var(--cds-spacing-02) 0 0;
    display: flex;
    flex-wrap: wrap;
    gap: var(--cds-spacing-02) var(--cds-spacing-05);
  }
  .legend li {
    display: inline-flex;
    align-items: center;
    gap: var(--cds-spacing-03);
  }
  .num {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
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
