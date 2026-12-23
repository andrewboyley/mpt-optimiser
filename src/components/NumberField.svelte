<script lang="ts">
  import { TextInput } from "carbon-components-svelte";
  import { parseDecimal } from "../portfolio/rules";

  export let id: string;
  export let labelText: string;
  /** The saved number, or "" when none; the field keeps its own text so a typed comma is not rewritten. */
  export let value: number | string = "";
  export let invalidText = "";
  export let helperText = "";
  export let onInput: (input: HTMLInputElement) => void;

  let ref: HTMLInputElement | null = null;
  let text = String(value);
  // Runs only when the saved value changes, so half-typed or refused text is not overwritten.
  const syncText = (saved: number | string) => {
    if ((parseDecimal(text, 4) ?? "") !== saved) text = String(saved);
  };
  $: syncText(value);
</script>

<TextInput
  {id}
  {labelText}
  {helperText}
  bind:value={text}
  inputmode="decimal"
  autocomplete="off"
  invalid={!!invalidText}
  {invalidText}
  bind:ref
  on:input={() => ref && onInput(ref)}
/>
