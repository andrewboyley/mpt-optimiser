/** The card of a wallet, found by its heading: "ZAR wallet", or "TFSA wallet (ZAR)" when the name differs. */
export const card = (page, name = "ZAR wallet") => page.getByRole("region", { name, exact: true });

/** Adds a holding inside one card, as a user does: its own symbol search and value field. */
export async function addInCard(page, symbol, value, name = "ZAR wallet") {
  const inCard = card(page, name);
  await inCard.getByLabel("Symbol").fill(symbol);
  await inCard.getByLabel("Value", { exact: true }).fill(value);
  await inCard.getByRole("button", { name: "Add holding" }).click();
}
