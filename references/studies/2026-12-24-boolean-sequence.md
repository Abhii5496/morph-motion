# booleanSequence

Link: https://booleansequence.niceunderground.xyz/. Recorded 1280 x 800, about 6,900 of 18,823 px scrolled.

Seven canvases draw the pattern of zeros and ones; those are described from frames only. The text motion is measured.

Idea: everything has two states, so text, colour and layout all flip between black and white.

## Moves

- **Loader closes like an old screen.** Counter to 100, then the box flattens to a line and rows of cells fill in from top and bottom. Time. scaleY 1 to 0 in 264 ms, whole cover gone in 852 ms. Missing.
- **Text resolves from digits.** Letters rise from behind an edge as 0 and 1, then turn into the right letters from left to right. Starts on time or scroll. Rise 115% to 0. The digit swap is seen in frames, not measured. Missing.
- **Small labels wipe open** from the left. clip-path right side 100% to 0 in about 1 s (58 updates at 16.7 ms), each item ending about 50 ms after the one before. Missing.
- **Hero lines part on exit.** First line slides -14%, second +10%, the title lifts 18%, small text rises 40 px and fades. Scroll, over 876 px. `drift` moves each one but only in pixels and with its own fade.
- **Paragraph lights up**, 9 words from 0.18 to 1. Scroll. Covered by `read`.
- **Masked lines** rise 110%, 18 of them. Scroll start, then time. Missing.
- **Zoom through a pattern.** A pinned field of tiny cells comes closer until single digits can be read; text sits still in a box. Scroll. Canvas, not measured. `expand` is related.
- **Four steps with one live row.** The live row opens its description (90 px to 0 for the old one, 500 ms, cubic-bezier(0.7, 0, 0.2, 1)) while one pinned picture changes. Scroll. Covered by `spotlight`, except the opening description.
- **Picture opens from its centre**, inset 50% to 0. Covered by `panel`.
- **Footer line** slides -22%. Scroll. Covered by `slide`.

## Rhythm

Noise, then black with one sentence, then noise, then a long pinned explanation, then type again. The black pauses make the pattern bearable.

## Weaknesses

- Layout shift 2.015, very high.
- About 4.7 s of loader.
- Flicker of high-contrast cells is tiring, though a pause button is offered.
- Frames are very good: 16.7 ms even for the slowest 5%.

## Worth taking

1. Left-to-right wipe for small labels, 50 ms apart.
2. Text that resolves from symbols, once per page.
