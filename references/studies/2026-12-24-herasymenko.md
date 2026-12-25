# Yehor Herasymenko

Link: https://herasymenkox.com/. Recorded 1280 x 800; the page is one fixed screen, so scrolling moves the scene and not the document.

Mostly canvas (two canvases, WebGL). Only the interface text could be measured; the scene is described from frames.

Idea: a portfolio as one full-screen stage where project films play behind a large title.

## Moves

- **Wall to single project.** After the counter, a curved wall of project pictures appears around the middle one, which then fills the screen. Time. Canvas, not measured. `expand` covers the single-picture growth, not the wall.
- **Title changes colour against the picture.** The pale green title turns teal where the background turns orange. Follows the film. Seen in frames, method not measured. Missing.
- **Wavy picture edges.** The film's outline ripples as the scene moves. Canvas, not measured. `bend` gives a calmer version of this for ordinary pictures.
- **Interface text rises** from behind an edge, 110% for small labels and 140% for lines. Time. Durations are hidden by the loading time. Missing for lines; `letters` for short titles.
- **Title letters lean with input.** 16 letters move together, up to about 12% of their height, and return. Reported as time because the page itself never scrolls. Missing.
- **Page marks** shift about 24 units sideways with the active project and a bar squeezes to 0.986. Too small to matter.

## Rhythm

One loud scene all the time. The calm comes from very small type at the screen edges and a single large title.

## Weaknesses

- Loader counter still running after the first 6.3 s of recording and three scroll steps. Software drawing makes this longer than on a real machine.
- Slowest 5% of frames 183 ms, typical 16.7 ms.
- No normal page scroll, and the headings are not marked up as headings.
- Title is hard to read over film that also contains text.

## Worth taking

1. Text whose colour answers the picture behind it, only with a contrast check.
