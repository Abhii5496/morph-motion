# The Content Architecture

Link: https://www.contentarchitecture.dev/. Recorded 1280 x 800 in two parts: 0 to 8,685 px and 11,082 to 14,111 px of 20,786 px. The rest is unseen, including pricing and questions. A newsletter window covered the lower left corner and was left alone. Hover pictures were taken while the page was still loading, so hover was not judged. Much of the page is drawn on 27 canvases; those parts were judged by eye.

Idea: everything is made of typed characters, and sections change by characters eating into each other.

## Moves

- **Split hero that opens.** Text on a pale half, rings of circling letters on a dark half. On scroll the pale half fades and the dark half fills the screen within the first 502 px. Scroll. By eye. Close to `widen`.
- **Dot that becomes the next section.** A pale dot appears in the middle of the rings, and by 1,530 px the page is pale. The frames between were not caught. Scroll. By eye. `panel` with a small opening and large radius is close.
- **Itemised bill with a running total.** The section stays while a bill prints line by line, the newest line inverted, and a huge total climbs from 0 to about 40. Scroll, over roughly 1,530 to 3,566 px. By eye. `pinned` with `count` is close; the link between list and total is missing.
- **Rolling digits.** Digits slide inside a window, -80% to 0 in 700 ms, cubic-bezier(0.23, 1, 0.32, 1). Time. Missing; `count` replaces digits without rolling.
- **Ragged character edge.** The dark section rises with a torn edge built from small blocks and letters, about a quarter of the screen high, and the same edge returns when the page goes pale. Scroll. By eye, on canvas. The block edge is covered by `ridge` with `data-blocks`; the letters are missing.
- **Editor window grows to full width.** Scale 0.864 to 1. Scroll. Covered by `widen`.
- **Pictures made of characters** in the project grid. Canvas, by eye. Missing.
- **Quotes that type themselves** with a caret. Covered by `type`.
- **Page arrival.** Blocks rise 100% of their height in 1,000 ms with the same easing; small parts fade in 400 ms, delayed 0 to 600 ms. Covered by `rise` and `lines`.

## Rhythm

Loud rings, a calm bill, a torn edge, a long dark reading section, the torn edge again, then a dense grid. Dark and pale alternate, and the edge marks each turn.

## Weaknesses

- Slow in the recorder: typical frame 50 ms in the first part and 33.4 ms in the second, slowest 5% at 200 and 383 ms.
- The newsletter window opens without being asked and covers content.
- Layout shift is very low, 0.002.

## Worth taking

1. A list that prints itself while its total climbs.
2. A ragged edge between two moods, drawn without a canvas if possible.
