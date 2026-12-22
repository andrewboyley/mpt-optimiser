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

# Design

<!-- impeccable:design-map -->

Name: MPT Optimiser workspace
Colors: primary #0043ce, on-primary #ffffff, primary-hover #002d9c, secondary #393939, on-secondary #ffffff, neutral #f4f4f4, surface #ffffff, on-surface #161616, on-surface-muted #525252, error #da1e28, on-error #ffffff, increase-text #0e6027, increase-delta #0e6027, decrease-text #a2191f, fee-flag #8a3800, funding-fill #6f6f6f
Fonts: IBM Plex Sans (heading-05, heading-03, heading-02, body-01, body-02, label-01, helper-text-01)
Type sizes: heading-05 32px, heading-03 20px, heading-02 16px, body-01 14px, body-02 16px, label-01 12px, helper-text-01 12px
Spacing: mini 8px, xs 4px, sm 8px, md 16px, lg 24px, xl 32px, control-height 40px, page-margin-sm 16px, page-margin-lg 32px
Radius: none 0px
Don't:

- Don't add fonts, icons or scripts from a remote origin.
- Don't use colour alone for status; always add text.
- Don't add rounded corners, shadows, gradients or decorative imagery.
- Don't use motion beyond Carbon's productive transitions.
  Do:
- Do use one primary button per tile and keep tertiary for the rest.
- Do keep every field labelled and every error beside its field.
- Do keep focus indicators visible; never remove Carbon's focus outline.
- Do keep body text at 14px or larger and meet WCAG AAA contrast (7:1 text, 4.5:1 large text).
  Components (12): Buttons, Select, Wallets, Fees, File upload, Holdings table, Trade review, Help page, Risk, Charts, Stale history, Notifications
  Map: src/style.css
  Map: src/components/
  Full: .impeccable/design-full.md (read a section when you need its detail)
