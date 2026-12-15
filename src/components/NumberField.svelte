<script lang="ts">
  import { TextInput } from "carbon-components-svelte";

  export let id: string;
  export let labelText: string;
  export let value: number | string = "";
  export let invalidText = "";
  export let step = "0.01";
  export let onInput: (input: HTMLInputElement) => void;

  let ref: HTMLInputElement | null = null;
</script>

<TextInput
  {id}
  {labelText}
  {value}
  type="number"
  min="0"
  {step}
  invalid={!!invalidText}
  {invalidText}
  bind:ref
  on:input={() => ref && onInput(ref)}
/>
