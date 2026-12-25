# Continuance

Link: https://continuance.ai/. Recorded 1280 x 800 and 640 x 500. The page is one screen high and waits for a key press to start, which was not given, so only the opening and the first scene were seen. Hover was not recorded. The device in the middle is drawn in 3D and was judged by eye.

Idea: a novel presented as a machine that starts up.

## Moves

- **Text that decodes.** Labels show wrong letters first and settle into the sentence. Time. 114 letters at 1280 wide, each fading from 0 to 1 in about 93 ms, 74 ms at the small size. Also seen on booleanSequence. Now in the skill as `decode`, tied to scroll.
- **Title squeezed into shape.** Each letter starts 4.5 times too wide and 50% to the left, then narrows to normal. Time. 1,000 ms after 800 ms, cubic-bezier(0.06, 0, 0, 1). Missing.
- **Two half rings close around the centre.** They come from 150% to either side at scale 0.65. Time. 1,200 ms after 700 ms, same easing; inner rings follow 45 to 65 px over 750 to 850 ms. Missing, `drift` in pairs is close.
- **Device drops in.** It falls turning from above and settles over a rippling floor. Time. By eye. Needs 3D.
- **Loader.** A bar fills in about 615 to 707 ms once it moves, while ghost folders fade in and out at the edges to 0.35. Covered by `progress` for the bar.
- **Cursor label** slides open from behind the pointer in 413 ms. Close to `preview`.

## Rhythm

A long, almost empty grey wait with small technical text, then one loud arrival where title, rings and device land together.

## Weaknesses

- The first scene appeared only after the 8 s opening and 12 more scroll steps at 1280 wide; scrolling did nothing.
- Everything runs once on time and cannot be reversed.
- Typical frame 16.8 ms, but the slowest 5% took 967 to 3,867 ms in the recorder.

## Worth taking

1. Text resolving from symbols: added as `decode`.
2. A very wide title that narrows into place, for one short word.
