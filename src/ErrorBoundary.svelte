<script lang="ts">
  import type { Snippet } from "svelte";
  let { children }: { children: Snippet } = $props();
</script>

<svelte:boundary>
  {@render children()}
  {#snippet failed()}
    <main class="boundary" role="alert">
      <h1>Something went wrong</h1>
      <p>The page could not be shown. Your holdings are saved on this device.</p>
      <button type="button" onclick={() => location.reload()}>Reload the page</button>
    </main>
  {/snippet}
</svelte:boundary>

<style>
  .boundary {
    max-inline-size: 40rem;
    margin: 4rem auto;
    padding: 0 1rem;
    color: #161616;
  }
  button {
    min-block-size: 44px;
    min-inline-size: 44px;
    padding: 0 1rem;
    color: #ffffff;
    background: #0043ce;
    border: 0;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 2px solid #161616;
    outline-offset: 2px;
  }
</style>
