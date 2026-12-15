<script lang="ts">
  import {
    FormGroup,
    InlineNotification,
    Link,
    Select,
    SelectItem,
    TooltipDefinition,
  } from "carbon-components-svelte";
  import type { TariffResult } from "../fees/easyequities-tariff.ts";
  import {
    EASYEQUITIES_WALLETS,
    type EasyEquitiesWallet,
  } from "../fees/easyequities-fee-schedule.ts";
  import type { FeeProfileId } from "../fees/fee-profile.ts";

  export let profile: FeeProfileId;
  export let wallet: EasyEquitiesWallet | undefined;
  export let tariff: TariffResult;
  export let onProfile: (profile: FeeProfileId) => void;
  export let onWallet: (wallet: EasyEquitiesWallet | undefined) => void;

  const asWallet = (value: number | string | null) =>
    EASYEQUITIES_WALLETS.find((wallet) => wallet === value);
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
      <Select
        id="easyequities-wallet"
        labelText="EasyEquities wallet"
        selected={wallet ?? ""}
        on:update={(event) => onWallet(asWallet(event.detail))}
      >
        <SelectItem value="" text="Choose a wallet" />
        {#each EASYEQUITIES_WALLETS as option (option)}
          <SelectItem value={option} text={option} />
        {/each}
      </Select>
      {#if tariff.ok}
        <p class="bx--type-helper-text-01 secondary">
          <TooltipDefinition
            tooltipText="Brokerage, settlement, investor protection and VAT for standard market orders. Rounding: {tariff
              .tariff.roundingAssumption} Not included: {tariff.tariff.exclusions.join('; ')}."
            >Estimate, not a broker quote.</TooltipDefinition
          >
          Tariff {tariff.tariff.version}, dated {tariff.tariff.documentDate}.
          <Link href={tariff.tariff.source.url} rel="noreferrer" size="sm">Source</Link>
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
