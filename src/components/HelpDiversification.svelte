<script lang="ts">
  import { lowestRiskMix, mixCurve, type TwoAssets } from "../help-diversification";

  const assets: TwoAssets = { riskA: 20, riskB: 16, returnA: 9, returnB: 5 };
  const W = 272;
  const H = 250;
  const left = 40;
  const right = 12;
  const top = 14;
  const bottom = 44;
  const riskMax = 24;
  const returnMin = 4;
  const returnMax = 10;
  const riskTicks = [0, 8, 16, 24];
  const returnTicks = [4, 6, 8, 10];
  const x = (risk: number) => left + (risk / riskMax) * (W - left - right);
  const y = (ret: number) =>
    top + ((returnMax - ret) / (returnMax - returnMin)) * (H - top - bottom);
  const point = (px: number, py: number) => `${px.toFixed(1)},${py.toFixed(1)}`;

  let correlation = 0.2;
  $: curve = mixCurve(assets, correlation);
  $: curvePoints = curve.map((p) => point(x(p.risk), y(p.expectedReturn)));
  $: linePoints = curve.map((p) => point(x(p.averagedRisk), y(p.expectedReturn)));
  $: best = lowestRiskMix(assets, correlation);
  $: removed = best.removed;
  $: mixText = `${bestPercentA}% A, ${100 - bestPercentA}% B`;
  $: valueText = `correlation ${correlation.toFixed(1)}: ${best.helps ? `lowest-risk mix ${mixText}, risk removed ${removed.toFixed(1)} points` : "mixing does not help"}`;
  $: bestY = y(best.expectedReturn);
  $: bestPercentA = Math.round(best.weightA * 100);
  $: description = `Risk against return for mixes of asset A and asset B at a correlation of ${correlation.toFixed(1)}. ${best.helps ? `The lowest-risk mix is ${mixText}. It removes ${removed.toFixed(1)} points of risk compared with simply averaging the two.` : "Mixing does not help: the lowest risk is all of B."} Returns and the mix are for illustration, not app output.`;
</script>

<div class="help-slider">
  <label for="help-correlation"
    >Correlation between A and B: <strong id="help-correlation-value"
      >{correlation.toFixed(1)}</strong
    ></label
  >
  <input
    id="help-correlation"
    type="range"
    min="-1"
    max="1"
    step="0.1"
    aria-valuetext={valueText}
    bind:value={correlation}
  />
</div>

<svg
  class="help-fig"
  viewBox="0 0 {W} {H}"
  role="img"
  aria-labelledby="help-div-title help-div-desc"
>
  <title id="help-div-title">Risk and return of mixing two assets</title>
  <desc id="help-div-desc">{description}</desc>
  <g aria-hidden="true">
    {#each returnTicks as tick}
      <line class="gridline" x1={left} x2={W - right} y1={y(tick)} y2={y(tick)} />
      <text class="muted" x={left - 6} y={y(tick) + 4} text-anchor="end">{tick}</text>
    {/each}
    {#each riskTicks as tick}
      <text class="muted" x={x(tick)} y={H - bottom + 16} text-anchor="middle">{tick}</text>
    {/each}
    <line class="axis" x1={left} x2={W - right} y1={H - bottom} y2={H - bottom} />
    <line class="axis" x1={left} x2={left} y1={top} y2={H - bottom} />
    <text x={(left + W - right) / 2} y={H - 8} text-anchor="middle">Risk (swing, % a year)</text>
    <text transform="translate(12 {(top + H - bottom) / 2}) rotate(-90)" text-anchor="middle"
      >Return (illustrative)</text
    >

    <polygon
      points={[...curvePoints, ...[...linePoints].reverse()].join(" ")}
      fill="color-mix(in srgb, var(--cds-interactive) 22%, var(--cds-layer))"
    />
    <polyline class="ink" points={linePoints.join(" ")} stroke-width="1.5" stroke-dasharray="5 4" />
    <polyline class="ink" points={curvePoints.join(" ")} stroke-width="2.5" />

    {#if best.helps}
      <line
        class="ink"
        x1={x(best.risk)}
        x2={x(best.averagedRisk)}
        y1={bestY}
        y2={bestY}
        stroke-width="1.5"
      />
      <line
        class="ink"
        x1={x(best.risk)}
        x2={x(best.risk)}
        y1={bestY - 4}
        y2={bestY + 4}
        stroke-width="1.5"
      />
      <line
        class="ink"
        x1={x(best.averagedRisk)}
        x2={x(best.averagedRisk)}
        y1={bestY - 4}
        y2={bestY + 4}
        stroke-width="1.5"
      />
    {/if}
    <rect
      class="layer ink"
      x={x(best.risk) - 5}
      y={bestY - 5}
      width="10"
      height="10"
      stroke-width="2"
    />

    <circle class="layer ink" cx={x(assets.riskA)} cy={y(assets.returnA)} r="5" stroke-width="2" />
    <text x={x(assets.riskA) - 9} y={y(assets.returnA) + 4} text-anchor="end">A</text>
    <circle class="layer ink" cx={x(assets.riskB)} cy={y(assets.returnB)} r="5" stroke-width="2" />
    <text x={x(assets.riskB) + 9} y={y(assets.returnB) + 4}>B</text>
  </g>
</svg>

<ul class="help-legend">
  <li>
    <svg viewBox="0 0 22 10" aria-hidden="true"
      ><line class="ink" x1="0" x2="22" y1="5" y2="5" stroke-width="2.5" /></svg
    >Mix of A and B
  </li>
  <li>
    <svg viewBox="0 0 22 10" aria-hidden="true"
      ><line
        class="ink"
        x1="0"
        x2="22"
        y1="5"
        y2="5"
        stroke-width="1.5"
        stroke-dasharray="5 4"
      /></svg
    >Risk if simply averaged
  </li>
  <li>
    <svg viewBox="0 0 22 10" aria-hidden="true"
      ><rect
        x="0"
        y="0"
        width="22"
        height="10"
        fill="color-mix(in srgb, var(--cds-interactive) 22%, var(--cds-layer))"
        stroke="var(--cds-border-strong)"
      /></svg
    >Risk removed (gap to the dashed line)
  </li>
  <li>
    <svg viewBox="0 0 22 10" aria-hidden="true"
      ><rect class="layer ink" x="6" y="0" width="10" height="10" stroke-width="2" /></svg
    >Lowest-risk mix (illustration, not an app output)
  </li>
</ul>

<dl class="help-stats">
  <div>
    <dt>Lowest-risk mix</dt>
    <dd id="help-best-mix">{mixText}</dd>
  </div>
  <div>
    <dt>Risk removed at that mix</dt>
    <dd>
      <output id="help-risk-removed" for="help-correlation"
        >{best.helps ? `${removed.toFixed(1)} points` : "None"}</output
      >
    </dd>
  </div>
</dl>
{#if !best.helps}
  <p class="help-caption" id="help-no-help">
    Mixing does not help here: the lowest risk is all of B.
  </p>
{/if}
