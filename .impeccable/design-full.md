---
version: alpha
name: MPT Optimiser workspace
description: A calm, dense, single-page portfolio workspace built on IBM Carbon Design System v11 with the Gray 10 theme and locally bundled IBM Plex Sans.
colors:
  primary: "#0043ce"
  on-primary: "#ffffff"
  primary-hover: "#002d9c"
  secondary: "#393939"
  on-secondary: "#ffffff"
  neutral: "#f4f4f4"
  surface: "#ffffff"
  on-surface: "#161616"
  on-surface-muted: "#525252"
  error: "#da1e28"
  on-error: "#ffffff"
  increase-text: "#0e6027"
  increase-delta: "#0e6027"
  decrease-text: "#a2191f"
  fee-flag: "#8a3800"
  funding-fill: "#6f6f6f"
typography:
  heading-05:
    fontFamily: IBM Plex Sans
    fontSize: 32px
    fontWeight: 400
    lineHeight: 40px
  heading-03:
    fontFamily: IBM Plex Sans
    fontSize: 20px
    fontWeight: 400
    lineHeight: 28px
  heading-02:
    fontFamily: IBM Plex Sans
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
  body-01:
    fontFamily: IBM Plex Sans
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.16px
  body-02:
    fontFamily: IBM Plex Sans
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  label-01:
    fontFamily: IBM Plex Sans
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.32px
  helper-text-01:
    fontFamily: IBM Plex Sans
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.32px
rounded:
  none: 0px
spacing:
  mini: 8px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  control-height: 40px
  page-margin-sm: 16px
  page-margin-lg: 32px
motion:
  micro-interaction:
    duration: 70ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0.38, 0.9)
  fade:
    duration: 110ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0.38, 0.9)
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0, 0, 0.38, 0.9)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 1, 0.9)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body-01}"
    rounded: "{rounded.none}"
    height: 40px
    padding: 16px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-tertiary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-01}"
    rounded: "{rounded.none}"
    height: 40px
    padding: 16px
  button-danger:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-error}"
    typography: "{typography.body-01}"
    rounded: "{rounded.none}"
    height: 40px
    padding: 16px
  tile:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-01}"
    rounded: "{rounded.none}"
    padding: 16px
  text-input:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-01}"
    rounded: "{rounded.none}"
    height: 40px
    padding: 16px
  helper-text:
    textColor: "{colors.on-surface-muted}"
    typography: "{typography.helper-text-01}"
  delta-increase:
    textColor: "{colors.increase-text}"
    typography: "{typography.label-01}"
  delta-increase-weight:
    textColor: "{colors.increase-delta}"
    typography: "{typography.label-01}"
  delta-decrease:
    textColor: "{colors.decrease-text}"
    typography: "{typography.label-01}"
  fee-flag:
    textColor: "{colors.fee-flag}"
    typography: "{typography.label-01}"
  funding-bar:
    backgroundColor: "{colors.funding-fill}"
  page:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-01}"
---

## Overview

MPT Optimiser is a product workspace for one person who holds listings in one or more markets and wants a manual rebalance estimate. It is not a landing page: there is no hero, marketing copy, imagery or decoration. The interface should read as a calm, precise, dense tool in the register of a financial or analytics product, where the data and the next action are the content.

The system follows IBM Carbon Design System v11 with the Gray 10 theme, implemented by `carbon-components-svelte`. Carbon's guidance is the authority and this file records the subset in use. Where Carbon defines a behaviour (focus ring, form validation, notification roles), the component's behaviour is kept and not restyled.

References: [Carbon themes](https://carbondesignsystem.com/elements/themes/overview/), [type sets](https://carbondesignsystem.com/elements/typography/type-sets/), [2x grid](https://carbondesignsystem.com/elements/2x-grid/overview/), [motion](https://carbondesignsystem.com/elements/motion/overview/), [Carbon for Svelte](https://svelte.carbondesignsystem.com/).

## Colors

Gray 10 puts white layers on a light gray page. Contrast comes from layering and one interactive blue, not from many hues.

- **Primary (#0043ce):** Carbon blue 70, the AAA step of the interactive blue. Used for the one primary action in view and for links (hover #002d9c, visited #6929c4). The 2px focus ring and chart series stay #0f62fe, as they are graphics (3:1).
- **Neutral (#f4f4f4):** the Gray 10 page background and the fill of text fields, which sit on white tiles.
- **Surface (#ffffff):** tile layers that hold forms and results, separated by subtle borders (#e0e0e0) and strong field borders (#8d8d8d).
- **On-surface (#161616) and muted (#525252):** primary and secondary text. Muted text carries explanations and helper text only.
- **Data-visual tokens (Carbon palette, not theme colours):** #0e6027 and #a2191f are text for increases and decreases (about 8:1 and 7.6:1 on white), #0e6027 is also the delta text, #198038 stays the bar fill (graphic, 3:1), #8a3800 is the fee-flag text and a chart series, and #6f6f6f is a funding-bar fill only, never text. Chart series colours live in `src/components/chart-style.ts`.
- **Error (#da1e28; field messages #a2191f for AAA text), success (#24a148), warning (#f1c21b), info (#0043ce):** status colours, used only through Carbon notifications and field validation, always paired with a title and an icon so colour is never the only signal.

## Typography

IBM Plex Sans in the Carbon productive type set. Only the 400 and 600 weights of the Latin subset are bundled from `@fontsource/ibm-plex-sans`, so no font request leaves the app. Carbon's own CSS declares IBM Plex faces on IBM's CDN; the build removes those declarations and the fallback stack stays `Helvetica Neue, Arial, sans-serif`.

- **Page title:** heading-05, one per page.
- **Section headings:** heading-03 for sections, heading-02 for result groups.
- **Body and controls:** body-01 at 14px. Explanations use body-01 in muted text.
- **Labels and helper text:** label-01 and helper-text-01 at 12px.
- **Numbers:** table figures use tabular numerals and are right-aligned.

## Layout

Carbon's 2x grid, 8px mini unit and 16px margins at small widths. The workspace is one column below 1056px and two equal tiles above it: wallet cards (cash, fees and holdings together) on the left, analysis and trades on the right. Order is Wallets, then Analyse. Under 42rem the Analyse tile follows the wallets and a fixed bottom bar holds the holdings count and the one visible "Analyse portfolio" button (44px, safe-area padding, no motion); the page pads its end so the bar covers nothing. While there are no holdings a short intro shows the purpose, three steps and a Help link. Content is capped at 1312px of workspace width.

Spacing steps are 4, 8, 16, 24 and 32px. Fields in a group sit 16px apart; sections inside a tile sit 24px apart. The layout is verified at 320, 390 and 1440px with no horizontal scrolling.

## Elevation & Depth

Flat. Depth comes from the white tile on the gray page and from 1px subtle borders. There are no shadows except those Carbon uses for overlays.

## Shapes

Square. Carbon uses no corner radius on buttons, fields and tiles, and this product keeps that.

## Motion & Micro-interaction

Carbon productive motion: short, functional, entering with deceleration and leaving with acceleration. Motion confirms a state change and nothing else; nothing loops except the activity spinner while market history loads. Under `prefers-reduced-motion: reduce`, `src/style.css` shortens every transition and animation to 0.01ms, because Carbon's released CSS does not do this for every component. No other custom motion is added.

## Voice & Content Strategy

- **Tone of voice:** plain, neutral and cautious. State what the estimate is and is not. No promotional language and no exclamation marks.
- **Capitalization:** sentence case for headings, labels and buttons.
- **Terminology:** "holding", "symbol", "wallet", "fees", "analysis window", "target weights", "proposed trades", "sales", "sell fees", "purchases", "buy fees", "cash left over". Amounts are in ZAR, named once in a column header.
- **Button and action labels:** a verb and its object, such as "Add holding", "Analyse portfolio", "Export holdings CSV".
- **Empty, loading, and error states:** empty states say what is missing ("No holdings yet."). Loading states say what is being fetched. Errors say what failed, what is unchanged, and offer one next action; stale history is only used after an explicit opt-in.
- **Numbers, dates, and units:** dates as `YYYY-MM-DD`; money to two decimals; weights as percentages to two decimals everywhere, from one shared function.

## Components

Carbon components from `carbon-components-svelte`, composed in small presentational Svelte modules (`src/components/`). Business logic stays out of them.

- **Buttons:** one primary button per tile (Add holding, Analyse portfolio). Secondary actions use tertiary buttons; destructive actions use danger-tertiary and still confirm before acting.
- **Text and number fields:** Carbon `TextInput` with a visible label, inline invalid text in an alert region, and no placeholder as label.
- **Select:** Carbon `Select` for the analysis window and for "Measure in" (the wallets' currencies, saved with the portfolio).
- **Wallet card:** one `section` per wallet, labelled by its `h3`, whose disclosure button (chevron, `aria-expanded`, 44px) collapses the card to a summary line ("ZAR 2,000.00 cash · 2 holdings · ZAR 7,500.00 invested"). Collapsed state is kept per wallet id in localStorage (`wallet-collapsed`), and a validation error or "Add AAPL to USD" reopens the card. Expand all / Collapse all shows with two or more wallets. Inside: Edit name (pencil, inline "Wallet name" field), prominent "Cash to invest", a collapsed "Fees: …" accordion that opens to the four fields (forced open by an invalid one), the holdings `DataTable` that fits 320px, and the card's own symbol search and "Add holding". A symbol in another currency is refused with one tertiary "Create a USD wallet and add AAPL" / "Add AAPL to USD" button. Remove is a 44px icon button, disabled while the wallet has holdings and for the last wallet. A "Portfolio actions" toolbar above the cards holds Import, Export, Clear all holdings, "Add a wallet" (opens its form) and Expand/Collapse all. A wallet with holdings and no cash shows "No cash to invest in this wallet, so it can only rebalance by selling to buy." under its cash field, in the collapsed summary and in its trade group. An add that fails shows its reason on the Symbol field and focuses it.
- **File upload:** `FileUploaderButton`, which keeps a real labelled file input.
- **Holdings table:** a short `DataTable` of symbol and value inside a wallet card (formatted in the wallet's currency), with an edit button and a remove button per row, each named for its ticker. Edit puts a `NumberInput` in the value cell: Enter saves, Escape cancels, and an invalid value errors at the row. Remove shows an info notification with Undo inside the card that lost the row, for 15 seconds and while the pointer or focus is inside it, with no browser dialog. "Clear all holdings" and CSV import (holdings only; cash and fees kept) each confirm in a `Modal`.
- **Trade review:** the first result group, in the Analyse tile. A summary strip shows sales, sell fees, purchases, buy fees and residual cash as text, says amounts are before fees and buy fees are paid on top, and shows one stacked bar of what pays for purchases plus buy fees (wallet, sales after sell fees, residual cash). One short `Table` follows, sells first: a plain Buy or Sell word, the ticker with a weight bar (now to after trades on one base, target as a marker, signed point change), the signed amount before fee with an arrow and a faint size bar, and the muted fee with a short text flag when it is over 1% of the trade. A single info notification says buys use sale proceeds and sales may not settle first. Copy trades and Download CSV are icon buttons beside the heading. After an analysis, focus and scroll move to the trades heading. The table stays a table at 320px with no sideways scroll. No-trade and unavailable states read differently.
- **Help page:** inline SVG diagrams in Carbon tokens, short captions, no remote assets.
- **Results status and weights:** a `Tag` states the price date and whether history is stale. Target weights sit in a collapsed `Accordion` item. Allocation columns are labelled Now, Target, After trades and Gap. Now and After trades share one base: holdings plus cash to invest, so a buy always raises a weight and a sell lowers it.
- **Risk:** a collapsed `Accordion` item after Target weights: a table of target weight and risk share with paired bars (decorative, numbers in text), one sentence of historical volatility for current and target weights with the window dates, and a ranked list of pairs at or above 0.80 correlation. No gauge or forecast wording.
- **Charts:** a collapsed `Accordion` item after Target weights with a `Select` for one chart at a time: price history rebased to 100, rolling 60-session volatility, weights now, target and after trades, a correlation heatmap with the HRP dendrogram (up to 12 tickers, else a ranked pair list), and risk share against weight. Hand-drawn SVG, a caption of two short sentences, arrow-key readouts and a hidden table for each. The Risk table stays the text alternative for risk share.
- **Out of date results:** an edit keeps the result, greyscaled, under "Your inputs changed. Analyse again to update." with an "Analyse again" button.
- **Stale history:** a warning notification, "Prices are N days old", with the "Use old prices anyway" button, not an error.
- **Notifications:** `InlineNotification` for errors, stale-history and storage warnings. Errors use `role="alert"`. `InlineLoading` shows progress.

## Data visuals

Small functional bars and ticks may show weights, trade size and funding. They use Carbon layer, border and icon tokens, with `support-success` and `support-error` fills for increase and decrease. Text beside them uses the darker green and red (#0e6027, #a2191f) for AAA contrast. Bar parts keep 3:1 against their neighbours through a bordered track, a white-outlined tick and funding segments told apart by fill and border. Every visual has its value as text or an accessible name, and colour is never the only signal. The ban on decorative imagery, gradients and shadows stays.

## Charts

Charts are the one place that needs more than one hue to tell series apart. Use at most five (#0f62fe, #9f1853, #005d5d, #6929c4, #8a3800), each always paired with its own dash pattern or marker and a direct label or legend entry, so colour is never the only signal. Axis and value text is 12px or larger and uses Carbon text tokens. Lines are 2px, with no fills, gradients, shadows or animation. The heatmap is a diverging scale from -1 to +1: white at 0, Carbon blue above, magenta below with a diagonal hatch, so negatives differ by lightness and pattern. Every cell prints its value in black or white text, at least 7:1 on the tone (mid tones print #161616 on a white chip), with a legend bar labelled -1, 0 and +1.

## Do's and Don'ts

- Do use one primary button per tile and keep tertiary for the rest.
- Do keep every field labelled and every error beside its field.
- Do keep focus indicators visible; never remove Carbon's focus outline.
- Do keep body text at 14px or larger and meet WCAG AAA contrast (7:1 text, 4.5:1 large text).
- Don't add fonts, icons or scripts from a remote origin.
- Don't use colour alone for status; always add text.
- Don't add rounded corners, shadows, gradients or decorative imagery.
- Don't use motion beyond Carbon's productive transitions.
