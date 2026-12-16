<script lang="ts">
  import type { WeightBar } from "../trade-visuals.ts";

  export let bar: WeightBar;
</script>

<div class="weight" role="img" aria-label={bar.label}>
  <div class="head" aria-hidden="true">
    <span class="range">{bar.currentText} &rarr; {bar.targetText}</span>
    <span class="delta {bar.direction}">{bar.deltaText}</span>
  </div>
  <div class="track" aria-hidden="true">
    <span
      class="fill {bar.direction}"
      style="inset-inline-start: {bar.startPct}%; inline-size: {bar.widthPct}%"
    ></span>
    <span class="tick" style="inset-inline-start: {bar.tickPct}%"></span>
  </div>
</div>

<style>
  .weight {
    min-inline-size: 0;
  }
  .track {
    position: relative;
    block-size: 0.5rem;
    background: var(--cds-layer-accent);
    overflow: hidden;
  }
  .fill {
    position: absolute;
    inset-block: 0;
  }
  .fill.up {
    background: var(--cds-support-success);
  }
  .fill.down {
    background: var(--cds-support-error);
  }
  .tick {
    position: absolute;
    inset-block: 0;
    inline-size: 2px;
    margin-inline-start: -1px;
    background: var(--cds-icon-secondary);
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    column-gap: var(--cds-spacing-03);
    margin-block-end: var(--cds-spacing-02);
    white-space: nowrap;
    font-size: 0.75rem;
    line-height: 1rem;
    font-variant-numeric: tabular-nums;
  }
  .delta {
    color: var(--cds-text-secondary);
  }
  .delta.up {
    color: #198038;
  }
  .delta.down {
    color: #a2191f;
  }
</style>
