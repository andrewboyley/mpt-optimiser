# Review

## Creative calls
- Storyline 1, "Three wallets, one plan": result first (the real wallet strip), pull back, replay in order. Not built: "Type the name, get the ticker" and "The numbers land" (STORYLINES.md).
- 18.5 s at 1280x720. Real captured pixels only. The rebuilt parts are white row covers that wipe away so trade rows land in order, and a drawn cursor.
- Loop: the end card's blue wipes right over 0.5 s (17.9 s) to reveal frame 0's composition. First and last GIF frames are pixel-identical (max diff 0).
- Blue is used for the Analyse press (the app's own button) and the end card only.

## Measured
- `check --json` ok. No errors. Warnings kept: `film_silent` (the GIF is silent by request), `timeline_track_too_dense` and `nested_structure_needs_subcomposition` (one root file with a few clips; splitting would not help a 18 s film).
- `line_unread` fixed: "Trades come wallet by wallet" was removed; every line holds 0.5 s plus 0.3 s a word.
- Audio: none, nothing to measure.

## Inspected
- Stills for every frame on the board, transition mid-frames (press at 6.3 to 6.9 s, end wipe 17.95 and 18.15 s), seam sheets and phone sheet from `snapshot --review`, and 9 frames extracted from the GIF.

## Fixed from review
- Half-cut Analyse button at the top of frame 0: the camera now starts at the Prices tags.
- Stray wallet column edges beside the trades: a #f4f4f4 mask covers everything left of the results column.
- Frame 0 line was missing for the first 0.3 s: it is on from t=0 (thumbnail never empty).
- `text_occluded` on the end card: marked `data-layout-allow-occlusion` on purpose (the card covers the band).

## Weakest shot and what I would change
- 3.0 to 5.5 s (card punch-ins): two static card crops with only a pan between them. With more time: type a value into a cash field.
- Right after the press, the camera moves 0.1 s after the results appear; the ZAR rows are empty for about 0.7 s while the camera settles.

## BANNED hits found
- Stray edges of neighbouring UI at a crop and a half-cut button at the frame edge. Added to SPEC.md BANNED.
