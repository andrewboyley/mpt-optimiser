<script lang="ts">
  import type { EasyEquitiesEligibility } from "./fees/easyequities-fee-schedule.ts";
  import type { TariffResult } from "./fees/easyequities-tariff.ts";
  import type { FeeProfileId } from "./fees/fee-profile.ts";

  export let profile: FeeProfileId;
  export let eligibility: EasyEquitiesEligibility | undefined;
  export let tickers: string[];
  export let tariff: TariffResult;
  export let onProfile: (profile: FeeProfileId) => void;
  export let onEligibility: (eligibility: EasyEquitiesEligibility) => void;

  $: confirmed = eligibility?.confirmedEtfs ?? [];
  function toggle(ticker: string, checked: boolean) {
    const rest = confirmed.filter((symbol) => symbol !== ticker);
    onEligibility({
      wallet: eligibility?.wallet,
      confirmedEtfs: checked ? [...rest, ticker] : rest,
    });
  }
</script>

<fieldset class="min-w-0 space-y-2">
  <legend class="font-semibold">Fee profile</legend>
  <label class="block"
    >Fee profile
    <select
      value={profile}
      onchange={(event) => onProfile(event.currentTarget.value as FeeProfileId)}
      class="block border p-2"
    >
      <option value="standard">Standard (your own rates)</option>
      <option value="easyequities">EasyEquities estimate</option>
    </select>
  </label>
  {#if profile === "easyequities"}
    <p>
      Estimate only, not a broker quote. Covers confirmed qualifying ETFs bought or sold with
      standard market orders in one ZAR or TFSA wallet: brokerage (with its minimum per order),
      settlement, investor-protection charge and 15% VAT. Your Standard rates are kept and return
      when you switch back.
    </p>
    <label class="block"
      >EasyEquities wallet
      <select
        value={eligibility?.wallet ?? ""}
        onchange={(event) => {
          const wallet = event.currentTarget.value;
          onEligibility({
            confirmedEtfs: confirmed,
            wallet: wallet === "ZAR" || wallet === "TFSA" ? wallet : undefined,
          });
        }}
        class="block border p-2"
      >
        <option value="">Choose a wallet</option>
        <option value="ZAR">ZAR</option>
        <option value="TFSA">TFSA</option>
      </select>
    </label>
    <fieldset class="min-w-0 space-y-1">
      <legend>Confirm each holding is a qualifying ETF you will trade at market</legend>
      {#each tickers as ticker (ticker)}
        <label class="block"
          ><input
            type="checkbox"
            checked={confirmed.includes(ticker)}
            onchange={(event) => toggle(ticker, event.currentTarget.checked)}
          />
          {ticker} is a qualifying ETF</label
        >
      {:else}
        <p>Add holdings to confirm them.</p>
      {/each}
    </fieldset>
    {#if tariff.ok}
      <p>
        Tariff {tariff.tariff.version}:
        <a href={tariff.tariff.source.url} rel="noreferrer">{tariff.tariff.source.title}</a>,
        document dated {tariff.tariff.documentDate}, reviewed {tariff.tariff.reviewedOn}.
      </p>
      <p>Rounding: {tariff.tariff.roundingAssumption}</p>
      <p>Not included: {tariff.tariff.exclusions.join("; ")}.</p>
    {:else}
      <p role="alert">The EasyEquities tariff snapshot is invalid: {tariff.errors.join(" ")}</p>
    {/if}
  {/if}
</fieldset>
