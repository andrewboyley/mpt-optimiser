<script lang="ts">
  import { Tag, Tile } from "carbon-components-svelte";
  import { defaultMarket as market } from "../market/default";
  import HelpDiversification from "./HelpDiversification.svelte";
  import HelpHeatmap from "./HelpHeatmap.svelte";
  import HelpSplit from "./HelpSplit.svelte";
  import HelpTrades from "./HelpTrades.svelte";
  import HelpTree from "./HelpTree.svelte";
  import "./help.css";

  export let h1: HTMLElement | undefined = undefined;
</script>

<div class="help-page">
  <p><a class="help-back" href="#/">Back to portfolio</a></p>
  <h1 bind:this={h1} tabindex="-1" class="bx--type-heading-05 help-title">Help</h1>
  <p class="help-kicker">
    <Tag type="gray">Example portfolio, not yours</Tag> Five made-up tickers. Amounts in {market.currency}.
  </p>
  <p class="help-kicker">The app uses daily price changes over your chosen window.</p>
  <div class="help-grid">
    <Tile class="help-wide">
      <section class="help-tile" aria-labelledby="help-div-heading">
        <h2 id="help-div-heading" class="bx--type-heading-03">Why spread your money</h2>
        <p class="help-kicker">The idea behind it</p>
        <HelpDiversification />
        <p class="help-caption">
          Assets that move differently cancel some of each other's swings. Lower correlation removes
          more risk.
        </p>
      </section>
    </Tile>
    <Tile>
      <section class="help-tile" aria-labelledby="help-group-heading">
        <h2 id="help-group-heading" class="bx--type-heading-03">Grouping by how assets move</h2>
        <p class="help-kicker">1 of 3: what the app calculates</p>
        <HelpHeatmap />
        <p class="help-caption">
          Darker cells move together more. Grouped order puts similar assets side by side.
        </p>
      </section>
    </Tile>
    <Tile>
      <section class="help-tile" aria-labelledby="help-tree-heading">
        <h2 id="help-tree-heading" class="bx--type-heading-03">The tree</h2>
        <p class="help-kicker">2 of 3: same tickers, same order</p>
        <HelpTree />
        <p class="help-caption">
          The closest pairs join first, lowest on the chart. Distance is the square root of (1 minus
          correlation) divided by 2.
        </p>
      </section>
    </Tile>
    <Tile class="help-wide">
      <section class="help-tile" aria-labelledby="help-split-heading">
        <h2 id="help-split-heading" class="bx--type-heading-03">How weight is split</h2>
        <p class="help-kicker">3 of 3: Hierarchical Risk Parity</p>
        <HelpSplit />
        <p class="help-caption">
          Each group splits its share in two, and the calmer half gets more. The app does not
          forecast returns.
        </p>
      </section>
    </Tile>
    <Tile class="help-wide">
      <section class="help-tile" aria-labelledby="help-trades-heading">
        <h2 id="help-trades-heading" class="bx--type-heading-03">From weights to trades</h2>
        <p class="help-kicker">Green ▲ + is an increase. Red ▼ − is a decrease.</p>
        <HelpTrades />
        <p class="help-caption">
          Sales fund the buys, and fees come out of cash. Fees use your own rates.
        </p>
      </section>
    </Tile>
  </div>
  <p class="help-caption help-footer">An estimate only. The app places no orders.</p>
  <p><a href="#/">See this with your portfolio</a></p>
</div>
