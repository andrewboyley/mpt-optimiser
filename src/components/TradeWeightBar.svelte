<script lang="ts">
  import type { WeightBar } from "../trade-visuals.ts";

  export let bar: WeightBar;
</script>

<div class="weight" role="img" aria-label={bar.label}>
  <div class="head" aria-hidden="true">
    <span>{bar.currentText}</span><span class="to">&rarr; {bar.afterText}</span>
    <span class="delta {bar.direction}">{bar.deltaText}</span>
  </div>
  <div class="lane" aria-hidden="true">
    <div class="track">
      <span
        class="fill {bar.direction}"
        style="inset-inline-start: {bar.startPct}%; inline-size: {bar.widthPct}%"
      ></span>
    </div>
    <span class="target" style="inset-inline-start: {bar.targetPct}%"></span>
    <span class="tick" style="inset-inline-start: {bar.tickPct}%"></span>
  </div>
  <div class="foot" aria-hidden="true">Target {bar.targetText}</div>
</div>

<style>
  .weight {
    min-inline-size: 0;
    font-size: 0.75rem;
    line-height: 1rem;
    font-variant-numeric: tabular-nums;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-start;
    column-gap: var(--cds-spacing-02);
  }
  .head span {
    white-space: nowrap;
  }
  .lane {
    position: relative;
    margin: var(--cds-spacing-02) 3px;
    block-size: 0.5rem;
  }
  .track {
    position: absolute;
    inset: 0;
    background: var(--cds-layer-accent);
    border: 1px solid var(--cds-border-strong);
    box-sizing: content-box;
    margin: -1px;
    overflow: hidden;
  }
  .fill {
    position: absolute;
    inset-block: 0;
  }
  .fill.up {
    background: #198038;
  }
  .fill.down {
    background: #da1e28;
  }
  .tick,
  .target {
    position: absolute;
    transform: translateX(-50%);
    box-sizing: border-box;
  }
  .tick {
    inset-block: -2px;
    inline-size: 5px;
    background: #161616;
    border-inline: 1px solid #ffffff;
  }
  .target {
    inset-block: -4px;
    inline-size: 0;
    border-inline-start: 2px solid #0f62fe;
  }
  .foot,
  .delta {
    color: var(--cds-text-secondary);
  }
  .delta {
    margin-inline-start: auto;
  }
  .delta.up {
    color: #0e6027;
  }
  .delta.down {
    color: #a2191f;
  }
</style>
