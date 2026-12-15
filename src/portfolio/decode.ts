import { z } from "zod";
import type { Portfolio } from "../analysis.ts";
import type { Valid } from "./holdings.ts";
import { isAmount, isJseTicker } from "./rules.ts";

const amount = z.custom<number>(isAmount);
const holding = z.object({ ticker: z.string().refine(isJseTicker), value: amount });

/** Stored shape, including the v1 cash fields; nothing is coerced. */
const saved = z.looseObject({
  holdings: z
    .array(holding)
    .refine((list) => new Set(list.map((h) => h.ticker)).size === list.length),
  cashToInvest: amount.optional(),
  cash: amount.optional(),
  addedCash: amount.optional(),
  buyFee: amount.optional(),
  buyMinimum: amount.optional(),
  sellFee: amount.optional(),
  sellMinimum: amount.optional(),
  feeProfile: z.enum(["standard", "easyequities"]).optional(),
  easyEquities: z
    .object({
      wallet: z.enum(["ZAR", "TFSA"]).optional(),
      confirmedEtfs: z.array(z.string()),
    })
    .optional(),
});

/** Decodes an unknown stored value; a malformed record is rejected, never repaired. */
export function decodePortfolio(stored: unknown): Valid<Portfolio> {
  const result = saved.safeParse(stored);
  if (!result.success) return { ok: false, message: "Invalid saved portfolio" };
  const { cash, addedCash, cashToInvest, ...rest } = result.data;
  return {
    ok: true,
    value: { ...rest, cashToInvest: cashToInvest ?? (cash ?? 0) + (addedCash ?? 0) },
  };
}
