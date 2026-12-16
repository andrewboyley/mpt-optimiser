<script lang="ts">
  import { RadioButton, RadioButtonGroup } from "carbon-components-svelte";
  import { buildHelpExample } from "../help-example";

  const { tickers, correlation, hrp } = buildHelpExample();
  const entered = [...tickers];
  const grouped = hrp.order;
  const pairs = hrp.merges.filter((m) => m.left.length + m.right.length === 2);
  const cell = 46;
  const label = 40;
  const size = label + cell * entered.length + 2;
  const at = (a: string, b: string) =>
    correlation[tickers.indexOf(a as never)][tickers.indexOf(b as never)];

  let mode = "entered";
  $: index = mode === "entered" ? 0 : 1;
  $: order = index === 0 ? entered : grouped;
  $: description = `Correlation between each pair of the five example tickers, listed in ${index === 0 ? "the order entered" : "grouped order"}. ${hrp.merges
    .filter((m) => m.left.length + m.right.length === 2)
    .map(
      (m) =>
        `${m.left[0]} and ${m.right[0]} move together at ${at(m.left[0], m.right[0]).toFixed(2)}`,
    )
    .join("; ")}.`;
</script>

<RadioButtonGroup legendText="Row and column order" orientation="horizontal" bind:selected={mode}>
  <RadioButton labelText="Order entered" value="entered" />
  <RadioButton labelText="Grouped order" value="grouped" />
</RadioButtonGroup>

<svg
  class="help-fig help-fig-sm"
  viewBox="0 0 {size} {size}"
  role="img"
  aria-labelledby="help-heat-title help-heat-desc"
>
  <title id="help-heat-title">Correlation heatmap of the example portfolio</title>
  <desc id="help-heat-desc">{description}</desc>
  <g aria-hidden="true">
    {#each order as name, i}
      <text class="strong" x={label + cell * i + cell / 2} y={label - 12} text-anchor="middle"
        >{name}</text
      >
      <text class="strong" x={label - 8} y={label + cell * i + cell / 2 + 4} text-anchor="end"
        >{name}</text
      >
    {/each}
    {#each order as row, r}
      {#each order as col, c}
        <rect
          x={label + cell * c}
          y={label + cell * r}
          width={cell}
          height={cell}
          fill="var(--cds-layer)"
          stroke="var(--cds-border-subtle)"
        />
        <rect
          x={label + cell * c}
          y={label + cell * r}
          width={cell}
          height={cell}
          fill="var(--cds-interactive)"
          fill-opacity={0.08 + 0.5 * Math.max(0, at(row, col))}
        />
        <text
          class="plain"
          x={label + cell * c + cell / 2}
          y={label + cell * r + cell / 2 + 4}
          text-anchor="middle">{at(row, col).toFixed(2)}</text
        >
      {/each}
    {/each}
    {#if index === 1}
      {#each pairs as pair}
        {@const start = order.indexOf(pair.left[0])}
        <rect
          class="ink"
          x={label + cell * start + 1}
          y={label + cell * start + 1}
          width={cell * 2 - 2}
          height={cell * 2 - 2}
          stroke-width="3"
        />
      {/each}
    {/if}
  </g>
</svg>

<div class="help-sr-only">
  <table>
    <caption
      >Correlation between the example tickers, {index === 0
        ? "order entered"
        : "grouped order"}</caption
    >
    <thead>
      <tr
        ><th scope="col">Ticker</th>{#each order as name}<th scope="col">{name}</th>{/each}</tr
      >
    </thead>
    <tbody>
      {#each order as row}
        <tr>
          <th scope="row">{row}</th>
          {#each order as col}<td>{at(row, col).toFixed(2)}</td>{/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
