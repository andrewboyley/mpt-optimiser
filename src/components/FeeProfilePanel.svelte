<script lang="ts">
  import {
    Checkbox,
    FormGroup,
    InlineNotification,
    Link,
    Select,
    SelectItem,
  } from "carbon-components-svelte";
  import type { EasyEquitiesEligibility } from "../fees/easyequities-fee-schedule.ts";
  import type { TariffResult } from "../fees/easyequities-tariff.ts";
  import type { FeeProfileId } from "../fees/fee-profile.ts";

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
  function chooseWallet(detail: number | string | null) {
    onEligibility({
      confirmedEtfs: confirmed,
      wallet: detail === "ZAR" || detail === "TFSA" ? detail : undefined,
    });
  }
</script>

<FormGroup legendText="Fee profile">
  <div class="stack">
    <Select
      id="fee-profile"
      labelText="Fee profile"
      hideLabel
      selected={profile}
      on:update={(event) => onProfile(String(event.detail) as FeeProfileId)}
    >
      <SelectItem value="standard" text="Standard (your own rates)" />
      <SelectItem value="easyequities" text="EasyEquities estimate" />
    </Select>
    {#if profile === "easyequities"}
      <p class="bx--type-body-01 secondary">
        Estimate only, not a broker quote. Covers confirmed qualifying ETFs bought or sold with
        standard market orders in one ZAR or TFSA wallet: brokerage (with its minimum per order),
        settlement, investor-protection charge and 15% VAT. Your Standard rates are kept and return
        when you switch back.
      </p>
      <Select
        id="easyequities-wallet"
        labelText="EasyEquities wallet"
        selected={eligibility?.wallet ?? ""}
        on:update={(event) => chooseWallet(event.detail)}
      >
        <SelectItem value="" text="Choose a wallet" />
        <SelectItem value="ZAR" text="ZAR" />
        <SelectItem value="TFSA" text="TFSA" />
      </Select>
      <FormGroup legendText="Confirm each holding is a qualifying ETF you will trade at market">
        {#each tickers as ticker (ticker)}
          <Checkbox
            labelText="{ticker} is a qualifying ETF"
            checked={confirmed.includes(ticker)}
            on:check={(event) => toggle(ticker, event.detail)}
          />
        {:else}
          <p class="bx--type-body-01 secondary">Add holdings to confirm them.</p>
        {/each}
      </FormGroup>
      {#if tariff.ok}
        <p class="bx--type-helper-text-01 secondary">
          Tariff {tariff.tariff.version}:
          <Link href={tariff.tariff.source.url} rel="noreferrer" size="sm"
            >{tariff.tariff.source.title}</Link
          >, document dated {tariff.tariff.documentDate}, reviewed {tariff.tariff.reviewedOn}.
        </p>
        <p class="bx--type-helper-text-01 secondary">
          Rounding: {tariff.tariff.roundingAssumption}
        </p>
        <p class="bx--type-helper-text-01 secondary">
          Not included: {tariff.tariff.exclusions.join("; ")}.
        </p>
      {:else}
        <InlineNotification
          role="alert"
          hideCloseButton
          lowContrast
          kind="error"
          title="Tariff unavailable:"
          subtitle="The EasyEquities tariff snapshot is invalid: {tariff.errors.join(' ')}"
        />
      {/if}
    {/if}
  </div>
</FormGroup>

<style>
  .stack {
    display: grid;
    gap: var(--cds-spacing-05);
  }
  .secondary {
    color: var(--cds-text-secondary);
  }
</style>
