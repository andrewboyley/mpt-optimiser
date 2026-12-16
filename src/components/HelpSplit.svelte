<script lang="ts">
  import { buildHelpExample, joinTree, splitNodes } from "../help-example";

  const { hrp } = buildHelpExample();
  const order = hrp.order;
  const nodes = splitNodes(joinTree(order, hrp.splits), order);
  const pct = (share: number) => `${(share * 100).toFixed(1)}%`;
  const colX = 24;
  const colGap = 38;
  const barX = 194;
  const barScale = 80;
  const rowGap = 50;
  const top = 26;
  const W = 272;
  const H = top + rowGap * (order.length - 1) + 30;
  const x = (depth: number) => colX + colGap * depth;
  const y = (row: number) => top + rowGap * row;
  const leaves = nodes.filter((n) => n.leaf);
  const description = `The tickers are in tree order. Starting with 100%, the app cuts each ordered group in half and the calmer half gets the larger share. Final weights: ${order
    .map((name) => `${name} ${pct(hrp.weights[name])}`)
    .join(", ")}.`;
</script>

<svg
  class="help-fig"
  viewBox="0 0 {W} {H}"
  role="img"
  aria-labelledby="help-split-title help-split-desc"
>
  <title id="help-split-title">How 100% of the weight is split by halving the ordered tickers</title
  >
  <desc id="help-split-desc">{description}</desc>
  <g aria-hidden="true">
    <text class="muted" x="0" y="12">Halving the order</text>
    <text class="muted" x={barX} y="12">Final weight</text>
    {#each nodes as node}
      {#if node.parent !== undefined}
        <path
          class="branch"
          stroke-width="2"
          d="M{x(nodes[node.parent].depth)} {y(nodes[node.parent].row)} H{x(node.depth) -
            colGap / 2} V{y(node.row)} H{x(node.depth)}"
        />
      {/if}
    {/each}
    {#each leaves as node}
      <line
        class="branch"
        stroke-width="2"
        x1={x(node.depth)}
        x2={barX - 42}
        y1={y(node.row)}
        y2={y(node.row)}
        stroke-dasharray="2 4"
      />
    {/each}
    {#each nodes as node}
      <circle class="layer ink" cx={x(node.depth)} cy={y(node.row)} r="4" stroke-width="2" />
      {#if !node.leaf}
        <text x={x(node.depth) + 8} y={y(node.row) - 10}
          >{node.depth === 0 ? "100%" : pct(node.share)}</text
        >
      {/if}
    {/each}
    {#each leaves as node}
      <rect
        class="neutral"
        x={barX}
        y={y(node.row) - 11}
        width={node.share * barScale}
        height="22"
        stroke="none"
      />
      <text class="strong" x={barX - 8} y={y(node.row) + 4} text-anchor="end">{node.leaf}</text>
      <text x={barX + node.share * barScale + 6} y={y(node.row) + 4}>{pct(node.share)}</text>
    {/each}
  </g>
</svg>

<ol class="help-sr-only" aria-label="Cuts of the ordered list and final weights">
  {#each hrp.splits as split}
    <li>
      Cut {split.left.join(", ")} from {split.right.join(", ")}: the first part gets {pct(
        split.leftShare,
      )} of the group
    </li>
  {/each}
  {#each order as name}
    <li>{name} final weight {pct(hrp.weights[name])}</li>
  {/each}
</ol>
