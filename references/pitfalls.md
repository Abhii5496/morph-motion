# Pitfalls

Each of these happened while building or testing the system.

| Symptom | Cause | Fix |
|---|---|---|
| Last items on the page stay half hidden | The page ends before they reach their finish line | The engine and `usePageEnding` treat the page bottom as arrived. Do the same in custom effects |
| Text at the very top looks faded before scrolling | It already sits inside its exit zone at scroll 0 | Exits only count once the page has moved (built in) |
| Page can be pushed sideways | `overflow-x: clip` on `body` is handed to the viewport | Put it on a wrapper such as `<main>`. Not `hidden`, which breaks `position: sticky` |
| Pinned section scrolls away | An ancestor has `overflow: hidden` or `auto` | Use `overflow: clip` on ancestors |
| Effect jitters or drifts | It measures its own moving box with `getBoundingClientRect` | Measure layout with `offsetTop` chains (`boxWithin`), which ignore transforms |
| Marker lands slightly off | Measured while its parent was scaled down | Same fix: layout sizes, not visual ones |
| React value freezes one step short after a jump | A Motion value reads both a source and a value derived from that source; the final update in the frame is dropped | Read the source values directly in one `useTransform` |
| React value never updates | A `.get()` behind a condition was skipped in the first run, so it was never tracked | Read every value first, then branch |
| Thumbnail flight seems done but the picture swaps late | Waiting for the spring's invisible tail | Finish at 99.5% |
| Panel stuck half open with reduced motion | Only the delay was removed, not the starting state | Jump to the final state; test it whenever the switch is used |
| Text looks squashed during a morph | The whole block was scaled | Animate `width` and `height` or `clip-path` of the container, keep text in an unscaled layer |
| Focus ring cut off | `clip-path` also clips the outline | Draw the focus ring on an unclipped parent, or set `clip-path: none` at rest (built in) |
| Shadow missing on a morphing panel | `clip-path` clips shadows | Put the shadow on a separate layer and fade it in at the end |
| Hero is blank for a moment | Script loads after first paint | Use the `morph-js` class in `<head>` |
| Fixed toolbar covers the footer | Always visible | Hide it when the footer enters |
| Drag also triggers a click | The click follows the pointer release | Swallow the click after a real drag (built into `cylinder` and `scrubber`) |
| Dragging selects text | Browser default on pointer down | Prevent it and clear the selection (built in) |
| Whole group lights up on hover | The hover area is the group, not the item | Put hover on each item, or use `follow` |
| Intro replays or lands mid-page on refresh | The browser restores scroll | Set `history.scrollRestoration = "manual"` when the intro plays, and leave `#section` links alone |
| Page tint does nothing | `body` or the section paints over it | Move the background to `html` |
| Overlapping text layers sit side by side | The site sets `display` on the element | The effect sets its own grid inline (built in) |
| Sticky card measures wrong | `offsetTop` of a sticky element includes its sticking | Add up the heights before it instead (as `stack` does) |
| Swapped symbols overlap or stick out | They are wider than the letters whose space they use | Choose thin symbols for narrow letters after measuring them (`decode` does) |

## Performance

- Prefer opacity, transform and `clip-path`. `shapes`, `surface`, `menu` and `traveller` change width and height on one isolated element, which is fine; do not do that to long lists.
- Avoid animating `filter: blur()` on large areas.
- Size pictures for their largest moment, and load the next slide's picture early so it does not pop in.
- Keep animated picture walls to about 16 tiles.
- Canvas intro resolution is capped at 1.5x on purpose.
