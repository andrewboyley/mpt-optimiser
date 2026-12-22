<script lang="ts">
  import { FormGroup } from "carbon-components-svelte";
  import type { FeeField } from "../portfolio";
  import NumberField from "./NumberField.svelte";

  export let currency: string;
  export let fees: Record<FeeField, number>;
  export let errors: Record<string, string>;
  export let onInput: (input: HTMLInputElement, field: FeeField, currency: string) => void;

  $: fields = [
    { field: "buyFee", label: "Buy fee (%)" },
    { field: "buyMinimum", label: `Buy minimum fee (${currency})` },
    { field: "sellFee", label: "Sell fee (%)" },
    { field: "sellMinimum", label: `Sell minimum fee (${currency})` },
  ] as { field: FeeField; label: string }[];
</script>

<FormGroup legendText="{currency} rates">
  <div class="fee-grid">
    {#each fields as { field, label } (field)}
      <NumberField
        id="{field}-{currency}"
        labelText={label}
        value={fees[field]}
        invalidText={errors[`${field}-${currency}`] ?? ""}
        onInput={(input) => onInput(input, field, currency)}
      />
    {/each}
  </div>
</FormGroup>

<style>
  .fee-grid {
    display: grid;
    gap: var(--cds-spacing-05);
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  }
</style>
