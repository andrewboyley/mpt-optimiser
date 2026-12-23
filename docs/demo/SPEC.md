GOAL:    A README visitor sees one portfolio rebalanced across several wallets, each with its own trades, and learns money never moves between wallets.
OUTPUT:  HyperFrames, 1280 x 720, 30 fps. GIF render later at --fps 15, target under 5 MB, loops.
TIME:    20 s x 30 fps = 600 frames (hold the end card 16.0 to 20.0 s; the loop point returns to the filled strip).

LOOK:    Carbon g10, the app's own. Ground #f4f4f4, panels #ffffff, ink #161616, one accent #0f62fe.
         Accent appears only on: the Analyse press (it is the app's own blue button) and the end card flood.
         Type: IBM Plex Sans (assets/fonts, 400 and 600). Claim lines 32 px / 600 / -1% tracking in a 84 px white band
         (1 px #c6c6c6 top rule). End card name 124 px / 600 / -3% tracking, subtitle 40 px / 400, note 22 px.
         Medium: real product UI, captured at DPR 2, 1440 px wide page, camera scale 0.89 to 2.2.
         Depth: none. No shadow, no grain, no vignette, no glow.
OBJECTS: Only captured pixels (docs/demo/assets/screens). The one rebuilt piece is the trade rows: a white cover
         over each row of the "after" capture that wipes away upward (0.4 s power3.out), so each row lands in
         order. A black-and-white pointer cursor (30 x 44 px, 3.4% of frame height) for the press.

MOTION:  Camera: power2.inOut, 0.5 to 0.6 s. Cursor: power3.out 0.8 s, press scale 0.86 over 2 frames.
         Rows: power3.out 0.4 s, 12 frame stagger. Claim lines: blur 8 to 0 px in 0.18 s power4.out, then dead
         still; exit blur 0.12 s. End card: flood power2.inOut 0.45 s, name typed one letter every 2 frames.
SHOTS:
  0   0.0-1.8  s  Frame 0. Camera 2.0x on the Proposed trades wallet strip (real, filled). Reads: "One plan for every wallet" (0.3-3.0). Hold. Hand-off: camera pull back.
  1   1.8-3.2  s  Pull back to the whole page (0.89x): wallet cards left, results right. Reads: same line then "Each wallet has its own cash" (3.1). Hand-off: camera punch to ZAR card.
  2   3.2-5.9  s  Punch 1.8x on ZAR card (cash 1200, fees, holdings), then pan to USD card (4.6) so the currencies read. Results layer hidden: the replay starts from the inputs. Reads: "Each wallet has its own cash" (3.1-5.9).
  3   5.9-7.2  s  Punch 2.2x on Analyse portfolio. Cursor enters from off frame, presses at 6.9 s, blue button dims 22% for 0.1 s. Reads: "Press Analyse" (6.0-7.5).
  4   7.2-8.6  s  Results appear (rows covered). Camera 1.8x on the strip and Proposed trades heading. Reads: "Trades come wallet by wallet" (7.5-9.5).
  5   8.6-13.0 s  ZAR table 1.6x: 1 Sell NPN.JO, 2 Buy SOL.JO, 3 Buy MTN.JO land at 9.3, 9.7, 10.1. Hand-off at 11.0: TFSA table, CPI.JO and STXWDM.JO land at 11.7, 12.1. Reads: "Sell first, then buy" (9.5-11.1), "Each wallet gets its own steps" (11.1-13.1).
  6   13.1-16.0 s USD and GBP "No trades" sections, 1.8x. Reads: "Money never moves between wallets" (13.7-16.0, held).
  7   16.0-20.0 s End card: blue flood rises, "MPT Optimiser" typed 16.5-17.3, subtitle "A browser-based portfolio optimiser" (17.55), "Illustrative prices" note (17.85). Held 2.3 s.
SOUND:   None. The GIF is silent.
BANNED:  Defaults in spec.md plus: a title over a dimmed screenshot, any drawn mock UI, a docked logo, a dark ground, click rings,
         pulsing loops, em dashes in copy, more than 6 words a line, fake tickers, live prices.
QA:      Frame 0 (0.5 s): strip with four wallets, status text legible. 2.6 s: both columns visible. 6.9 s: cursor on the button label.
         10.6 s: three rows with weight bars. 14.6 s: both "No trades" sections. 18.6 s: name, subtitle, note all on blue.
         Text at 720p is at least 19 px at every claim line (32 px) and the end note (22 px).
