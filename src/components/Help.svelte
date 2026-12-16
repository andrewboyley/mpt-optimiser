<script lang="ts">
  import { Tag, Tile } from "carbon-components-svelte";
  import { defaultMarket as market } from "../market/default";
  import HelpDiversification from "./HelpDiversification.svelte";
  import HelpHeatmap from "./HelpHeatmap.svelte";
  import HelpSplit from "./HelpSplit.svelte";
  import HelpTrades from "./HelpTrades.svelte";
  import HelpTree from "./HelpTree.svelte";
  import "./help.css";

  const steps = [
    "Enter holdings and cash",
    "Analyse",
    "Review trades",
    "Place orders yourself at your broker",
  ];

  export let h1: HTMLElement | undefined = undefined;
</script>

<div class="help-page">
  <p><a class="help-back" href="#/">Back to portfolio</a></p>
  <h1 bind:this={h1} tabindex="-1" class="bx--type-heading-05 help-title">Help</h1>
  <p class="help-kicker">
    <Tag type="gray">Example portfolio, not yours</Tag> Five made-up tickers. Amounts in {market.currency}.
  </p>
  <p class="help-kicker">The app uses daily price changes over your chosen window.</p>
  <ol class="help-steps" aria-label="How to use the app">
    {#each steps as step, i}
      <li><span class="help-step-number" aria-hidden="true">{i + 1}</span>{step}</li>
    {/each}
  </ol>
  <div class="help-grid">
    <Tile class="help-wide">
      <section class="help-tile" aria-labelledby="help-div-heading">
        <h2 id="help-div-heading" class="bx--type-heading-03">Why spread your money</h2>
        <p class="help-kicker">The idea behind it. Returns and mixes here are illustrative.</p>
        <HelpDiversification />
        <p class="help-caption">
          Assets that move differently cancel some of each other's swings. The app does not forecast
          returns.
        </p>
      </section>
    </Tile>
    <Tile>
      <section class="help-tile" aria-labelledby="help-group-heading">
        <h2 id="help-group-heading" class="bx--type-heading-03">Grouping by how assets move</h2>
        <p class="help-kicker">Correlation of the example tickers</p>
        <HelpHeatmap />
        <p class="help-caption">
          Darker cells move together more. Grouped order puts similar assets side by side.
        </p>
      </section>
    </Tile>
    <Tile>
      <section class="help-tile" aria-labelledby="help-tree-heading">
        <h2 id="help-tree-heading" class="bx--type-heading-03">The tree</h2>
        <p class="help-kicker">Same tickers, same order as the grouped heatmap</p>
        <HelpTree />
        <p class="help-caption">
          Closest pairs join first. Distance = sqrt((1 − correlation) / 2): 0 for identical movers,
          1 for opposites.
        </p>
      </section>
    </Tile>
    <Tile class="help-wide">
      <section class="help-tile" aria-labelledby="help-split-heading">
        <h2 id="help-split-heading" class="bx--type-heading-03">How weight is split</h2>
        <p class="help-kicker">The app's method: Hierarchical Risk Parity</p>
        <HelpSplit />
        <p class="help-caption">
          The tree sets the order of the tickers. The app then cuts that ordered list in half, again
          and again, and the calmer half gets more.
        </p>
      </section>
    </Tile>
    <Tile class="help-wide">
      <section class="help-tile" aria-labelledby="help-trades-heading">
        <h2 id="help-trades-heading" class="bx--type-heading-03">From weights to trades</h2>
        <p class="help-kicker" id="help-not-advice">Example only. Not a recommendation.</p>
        <HelpTrades />
        <p class="help-caption">
          Green ▲ + is an increase, red ▼ − a decrease. Sales fund the buys and fees come out of
          cash.
        </p>
      </section>
    </Tile>
  </div>
  <p class="help-caption help-footer">An estimate only. The app places no orders.</p>
  <p><a href="#/">Back to portfolio</a></p>
</div>
