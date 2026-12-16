import { z } from "zod";
import type { Portfolio } from "../analysis.ts";
import type { Valid } from "./holdings.ts";
import { feeProfileSettingsShape } from "../fees/fee-profile.ts";
import { defaultMarket } from "../market/default.ts";
import { isTicker } from "../market/profile.ts";
import { MAX_HOLDINGS, isAmount } from "./rules.ts";

const amount = z.custom<number>(isAmount);
const holding = z.object({
  ticker: z.string().refine((value) => isTicker(defaultMarket, value)),
  value: amount,
});

/** Stored shape, including the v1 cash fields; nothing is coerced. */
const saved = z.looseObject({
  holdings: z
    .array(holding)
    .max(MAX_HOLDINGS)
    .refine((list) => new Set(list.map((h) => h.ticker)).size === list.length),
  cashToInvest: amount.optional(),
  cash: amount.optional(),
  addedCash: amount.optional(),
  ...feeProfileSettingsShape,
  // Legacy fields from the removed EasyEquities profile; read and dropped.
  feeProfile: z.unknown().optional(),
  easyEquities: z.unknown().optional(),
});

/** Decodes an unknown stored value; a malformed record is rejected, never repaired. */
export function decodePortfolio(stored: unknown): Valid<Portfolio> {
  const result = saved.safeParse(stored);
  if (!result.success) return { ok: false, message: "Invalid saved portfolio" };
  const {
    cash,
    addedCash,
    cashToInvest,
    feeProfile: _fp,
    easyEquities: _ee,
    ...rest
  } = result.data;
  return {
    ok: true,
    value: { ...rest, cashToInvest: cashToInvest ?? (cash ?? 0) + (addedCash ?? 0) },
  };
}
