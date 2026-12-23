GOAL:    A README visitor sees one portfolio rebalanced across several wallets, each with its own trades, and learns money never moves between wallets.
OUTPUT:  HyperFrames, 1280 x 720, 30 fps. GIF render later at --fps 15, target under 5 MB, loops.
TIME:    18.5 s x 30 fps = 555 frames. The last frame is frame 0, so the loop is seamless.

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
  0   0.0-1.5  s  Frame 0. Camera 2.0x on the wallet strip (real, filled), starting at the Prices tags. Reads: "One plan for every wallet" (0-2.9). Hand-off: pull back.
  1   1.5-3.0  s  Pull back to the whole page (0.89x), power2.inOut 0.6 s: wallet cards left, results right.
  2   3.0-5.5  s  Punch 1.8x on the ZAR card (cash 1200, fees, holdings), then pan to the USD card (4.3). Results layer hidden. Reads: "Each wallet has its own cash" (3.0-5.5).
  3   5.5-6.7  s  Punch 2.2x on Analyse portfolio. Cursor enters from off frame (5.6), presses at 6.45, the button dims 22% for 0.1 s, results appear at 6.55. Reads: "Press Analyse" (5.7-7.1).
  4   6.7-9.2  s  Camera 1.9x on the ZAR trades table, masked to the panel on the #f4f4f4 ground. 1 Sell NPN.JO, 2 Buy SOL.JO, 3 Buy MTN.JO land at 7.4, 7.8, 8.2. Reads: "Sell first, then buy" (7.3-9.1).
  5   9.2-11.5 s  TFSA table 1.65x: CPI.JO and STXWDM.JO land at 10.0, 10.4. Reads: "Each wallet gets its own steps" (9.2-11.5).
  6   11.5-14.2 s USD and GBP "No trades" sections at 1.8x. Reads: "Money stays in each wallet" (11.5-14.2, held 2.7 s).
  7   14.2-18.5 s End card: blue rises 0.45 s; "MPT Optimiser" typed 14.7-15.5; subtitle "Rebalance across markets and currencies" (15.65); "Illustrative prices" (15.95). At 17.9 s the blue wipes off to the right in 0.5 s, revealing frame 0's composition. Last frame equals frame 0 (pixel diff 0), so the GIF loops.
SOUND:   None. The GIF is silent.
BANNED:  Defaults in spec.md plus: a title over a dimmed screenshot, any drawn mock UI, a docked logo, a dark ground, click rings,
         pulsing loops, stray edges of neighbouring UI at a crop (mask to the panel), a half-cut button at the frame edge, em dashes in copy, more than 6 words a line, fake tickers, live prices.
QA:      Frame 0 (0.5 s): strip with four wallets, status text legible. 2.6 s: both columns visible. 6.9 s: cursor on the button label.
         8.6 s: three rows with weight bars. 12.5 s: both "No trades" sections. 16.2 s: name, subtitle, note on blue. 18.45 s: equals 0 s.
         Text at 720p is at least 19 px at every claim line (32 px) and the end note (22 px).
