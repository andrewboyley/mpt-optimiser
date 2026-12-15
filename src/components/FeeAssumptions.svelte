<script lang="ts">
  import { FormGroup } from "carbon-components-svelte";
  import { defaultMarket } from "../market/default.ts";
  import NumberField from "./NumberField.svelte";

  type FeeField = "buyFee" | "buyMinimum" | "sellFee" | "sellMinimum";

  export let fees: Partial<Record<FeeField, number>>;
  export let errors: Record<string, string>;
  export let onInput: (input: HTMLInputElement, field: FeeField) => void;

  const fields: { field: FeeField; id: string; label: string; step: string }[] = [
    { field: "buyFee", id: "buy-fee-rate", label: "Buy fee (%)", step: "any" },
    {
      field: "buyMinimum",
      id: "buy-fee-minimum",
      label: `Buy minimum fee (${defaultMarket.currency})`,
      step: "0.01",
    },
    { field: "sellFee", id: "sell-fee-rate", label: "Sell fee (%)", step: "any" },
    {
      field: "sellMinimum",
      id: "sell-fee-minimum",
      label: `Sell minimum fee (${defaultMarket.currency})`,
      step: "0.01",
    },
  ];
</script>

<FormGroup legendText="Fee assumptions">
  <p class="bx--type-body-01 intro">
    Enter your own rates and per-trade minimums. No broker defaults are assumed; estimates use these
    inputs and may not match published charges or transaction-level costs.
  </p>
  <div class="fee-grid">
    {#each fields as { field, id, label, step } (field)}
      <NumberField
        {id}
        labelText={label}
        {step}
        value={fees[field] ?? ""}
        invalidText={errors[field] ?? ""}
        onInput={(input) => onInput(input, field)}
      />
    {/each}
  </div>
</FormGroup>

<style>
  .intro {
    margin-block-end: var(--cds-spacing-05);
    color: var(--cds-text-secondary);
  }
  .fee-grid {
    display: grid;
    gap: var(--cds-spacing-05);
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  }
</style>
