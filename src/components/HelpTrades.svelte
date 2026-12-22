<script lang="ts">
  import { buildHelpExample, EXAMPLE_CASH, EXAMPLE_CURRENCY } from "../help-example";
  import { formatMoney } from "../format";

  const { tickers, currentWeights, hrp, plan } = buildHelpExample();
  const money = (amount: number) => formatMoney(amount, EXAMPLE_CURRENCY);
  const names = [...tickers].sort();
  const MINUS = "\u2212";
  const left = 40;
  const right = 84;
  const W = 272;
  const rowGap = 34;
  const top = 30;
  const axisMax = 0.5;
  const x = (weight: number) => left + (weight / axisMax) * (W - left - right);
  const rows = names.map((name, i) => {
    const from = currentWeights[name];
    const to = hrp.weights[name];
    const points = (to - from) * 100;
    const dir = points > 0 ? "up" : "down";
    return {
      name,
      from,
      to,
      dir,
      y: top + rowGap * i,
      text: `${points > 0 ? "+" : MINUS}${Math.abs(points).toFixed(1)} pt`,
      word: dir === "up" ? "buy" : "sell",
    };
  });
  const H1 = top + rowGap * (names.length - 1) + 24;
  const ticks = [0, 0.2, 0.4];
  const description = `Current and target weight per ticker. ${rows
    .map(
      (r) =>
        `${r.name}: ${(r.from * 100).toFixed(1)}% to ${(r.to * 100).toFixed(1)}%, ${r.word} (${r.text})`,
    )
    .join("; ")}.`;

  const sells = plan.trades.filter((t) => t.side === "sell");
  const buys = plan.trades.filter((t) => t.side === "buy");
  const steps = [
    { label: "Sales in", amount: plan.netSaleProceedsAmount, kind: "up", sign: "+" },
    { label: "Cash to invest", amount: EXAMPLE_CASH, kind: "up", sign: "+" },
    {
      label: "Buys out",
      amount: -buys.reduce((s, t) => s + t.grossAmount, 0),
      kind: "down",
      sign: MINUS,
    },
    {
      label: "Buy fees out",
      amount: -buys.reduce((s, t) => s + t.estimatedFeeAmount, 0),
      kind: "down",
      sign: MINUS,
    },
    { label: "Cash left", amount: plan.residualCashAmount, kind: "neutral", sign: "" },
  ];
  const sellFees = sells.reduce((s, t) => s + t.estimatedFeeAmount, 0);
  const wMax = plan.netSaleProceedsAmount + EXAMPLE_CASH;
  const wLeft = 92;
  const wRight = 96;
  const wx = (amount: number) => wLeft + (amount / wMax) * (W - wLeft - wRight);
  let running = 0;
  const bars = steps.map((step, i) => {
    const start = step.kind === "neutral" ? 0 : running;
    const end = step.kind === "neutral" ? step.amount : running + step.amount;
    running = end;
    return {
      ...step,
      y: 22 + i * 30,
      a: Math.min(wx(start), wx(end)),
      b: Math.max(wx(start), wx(end)),
    };
  });
  const H2 = 22 + steps.length * 30 + 4;
  const stepDescription = `Money in and out, in ${EXAMPLE_CURRENCY}. ${steps
    .map((s) => `${s.label} ${s.sign}${money(Math.abs(s.amount))}`)
    .join("; ")}. Sale proceeds are after sell fees of ${money(sellFees)}.`;
</script>

<div class="help-figures">
  <svg
    class="help-fig"
    viewBox="0 0 {W} {H1}"
    role="img"
    aria-labelledby="help-drift-title help-drift-desc"
  >
    <title id="help-drift-title">Current and target weight per example ticker</title>
    <desc id="help-drift-desc">{description}</desc>
    <g aria-hidden="true">
      {#each ticks as tick}
        <line class="gridline" x1={x(tick)} x2={x(tick)} y1="14" y2={H1 - 18} />
        <text class="muted" x={x(tick)} y={H1 - 4} text-anchor="middle"
          >{Math.round(tick * 100)}%</text
        >
      {/each}
      <text class="muted" x={left} y="9">Weight in portfolio</text>
      <defs>
        <marker
          id="help-arrow-up"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="8"
          markerHeight="8"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M0 0 L8 4 L0 8 z" fill="var(--cds-support-success)" />
        </marker>
        <marker
          id="help-arrow-down"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="8"
          markerHeight="8"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M0 0 L8 4 L0 8 z" fill="var(--cds-support-error)" />
        </marker>
      </defs>
      {#each rows as row}
        <text class="strong" x={left - 8} y={row.y + 4} text-anchor="end">{row.name}</text>
        <line
          class={row.dir}
          x1={x(row.from)}
          x2={x(row.to) + (row.dir === "up" ? -7 : 7)}
          y1={row.y}
          y2={row.y}
          stroke-width="3"
          marker-end="url(#help-arrow-{row.dir})"
        />
        <circle class="layer ink" cx={x(row.from)} cy={row.y} r="5" stroke-width="2" />
        <circle class={row.dir} cx={x(row.to)} cy={row.y} r="5" />
        <text x={W - right + 10} y={row.y + 4}>{row.dir === "up" ? "▲" : "▼"} {row.text}</text>
      {/each}
    </g>
  </svg>

  <svg
    class="help-fig"
    viewBox="0 0 {W} {H2}"
    role="img"
    aria-labelledby="help-flow-title help-flow-desc"
  >
    <title id="help-flow-title">How sales fund the buys</title>
    <desc id="help-flow-desc">{stepDescription}</desc>
    <g aria-hidden="true">
      <line class="axis" x1={wLeft} x2={wLeft} y1="10" y2={H2 - 4} />
      {#each bars as bar}
        <text x={wLeft - 8} y={bar.y + 4} text-anchor="end">{bar.label}</text>
        <rect
          class={bar.kind}
          x={bar.a}
          y={bar.y - 10}
          width={Math.max(2, bar.b - bar.a)}
          height="20"
          stroke="none"
        />
        <text x={bar.b + 6} y={bar.y + 4}>{bar.sign}{money(Math.abs(bar.amount))}</text>
      {/each}
    </g>
  </svg>
</div>
