<script lang="ts">
  import { buildHelpExample, dendrogram, joinTree } from "../help-example";

  const { hrp } = buildHelpExample();
  const order = hrp.order;
  const joins = dendrogram(joinTree(order, hrp.merges), order);
  const maxHeight = 0.7;
  const left = 36;
  const top = 12;
  const gap = 48;
  const plot = 190;
  const W = left + gap * (order.length - 1) + 40;
  const H = top + plot + 40;
  const x = (i: number) => left + gap * i;
  const y = (height: number) => top + plot - (height / maxHeight) * plot;
  const ticks = [0, 0.2, 0.4, 0.6];
  const pairs = hrp.merges.map(
    (m) => `${m.left.join(" and ")} join ${m.right.join(" and ")} at ${m.distance.toFixed(2)}`,
  );
  const description = `Closest assets join first: ${pairs.join("; ")}. Left to right the leaves match the grouped heatmap: ${order.join(", ")}.`;
</script>

<svg
  class="help-fig help-fig-sm"
  viewBox="0 0 {W} {H}"
  role="img"
  aria-labelledby="help-tree-title help-tree-desc"
>
  <title id="help-tree-title">Cluster tree of the example portfolio</title>
  <desc id="help-tree-desc">{description}</desc>
  <g aria-hidden="true">
    {#each ticks as tick}
      <line class="gridline" x1={left - 6} x2={W - 8} y1={y(tick)} y2={y(tick)} />
      <text class="muted" x={left - 12} y={y(tick) + 4} text-anchor="end">{tick.toFixed(1)}</text>
    {/each}
    <text class="muted" x="4" y="10">Distance</text>
    {#each joins as join}
      <path
        class="branch"
        stroke-width="2"
        d="M{x(join.xLeft)} {y(join.heightLeft)} V{y(join.height)} H{x(join.xRight)} V{y(
          join.heightRight,
        )}"
      />
    {/each}
    {#each order as name, i}
      <text class="strong" x={x(i)} y={top + plot + 20} text-anchor="middle">{name}</text>
    {/each}
    {#each joins as join}
      <text class="muted" x={x(join.xRight) + 6} y={y(join.height) - 5}
        >{join.distance.toFixed(2)}</text
      >
    {/each}
  </g>
</svg>

<ol class="help-sr-only" aria-label="Tree joins, closest first">
  {#each hrp.merges as merge}
    <li>
      {merge.left.join(" and ")} join {merge.right.join(" and ")} at distance {merge.distance.toFixed(
        2,
      )}
    </li>
  {/each}
</ol>
