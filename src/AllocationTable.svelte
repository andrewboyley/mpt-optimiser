<script lang="ts">
  import type { AllocationReview } from "./allocation-review.ts";

  export let review: AllocationReview;
  const pct = (weight: number) => `${(weight * 100).toFixed(2)}%`;
</script>

<div class="max-w-full overflow-x-auto">
  <table class="border-collapse text-left">
    <caption class="text-left"
      >Current weights are shares of invested holdings, excluding cash. Projected weights include
      residual cash after the trades. Gap is target minus projected.</caption
    >
    <thead>
      <tr>
        <th scope="col" class="pr-3">Ticker</th>
        <th scope="col" class="pr-3">Current (excl. cash)</th>
        <th scope="col" class="pr-3">Target</th>
        <th scope="col" class="pr-3">Projected (incl. cash)</th>
        <th scope="col">Gap</th>
      </tr>
    </thead>
    <tbody>
      {#each review.rows as row (row.ticker)}
        <tr>
          <th scope="row" class="pr-3">{row.ticker}</th>
          <td class="pr-3">{pct(row.currentWeight)}</td>
          <td class="pr-3">{pct(row.targetWeight)}</td>
          <td class="pr-3">{pct(row.projectedWeight)}</td>
          <td>{pct(row.gap)}</td>
        </tr>
      {/each}
      <tr>
        <th scope="row" class="pr-3">Residual cash</th>
        <td class="pr-3">n/a</td>
        <td class="pr-3">n/a</td>
        <td class="pr-3">{pct(review.projectedCashWeight)}</td>
        <td>n/a</td>
      </tr>
    </tbody>
  </table>
</div>
