# Autopilot

Link: https://launch.joinautopilot.com/. Recorded 1280 x 800. Only two scroll steps were captured (to 4,161 of 17,620 px) before the time limit, so most of the page is unseen.

Large parts are drawn on a canvas and cannot be measured.

Idea: one object, a steering wheel, links the loader icon, the logo and the full-screen scenes.

## Moves

- **Loader with three anchors.** Tagline left, wheel icon in the middle with a ring filling around it, name right. Time. The name comes from 100% below with 0.5rem blur, sits sharp, and leaves 100% upward with the same blur. Missing as a loader; `rise` is close for the text.
- **Flicker text.** Characters rise 130% in 550 ms, cubic-bezier(0.16, 1, 0.3, 1), while a blur of about 2.5 to 4.1 px clears in 350 ms, linear. Used on nearly every heading. Missing: `letters` has no blur.
- **Pinned steps over full-screen scenes.** The scene, step number and heading change together; the photo of a real wheel dissolves into dots of light. Scroll. Canvas, not measured. `pinned` covers the step logic only.
- **Step paragraph** scrubs with scroll, opacity 0.34 to 1 over about 5 px. Too subtle to copy.
- **Menu** links drop from -100% in 450 ms, cubic-bezier(0.215, 0.61, 0.355, 1), with 3.2 px blur clearing in 300 ms. `menu` covers the job.
- **Stock strip** loops by 50% in 30 s, linear. Covered by `morph-marquee`.
- **Small pills** grow from scale 0 in 1.2 s, cubic-bezier(0.5, 0, 0, 1). `drift` with `data-shrink` is close.

## Rhythm

A dark, almost empty loader, then full-screen scenes with a few words at the lower left. Later sections not seen.

## Weaknesses

- The slowest 5% of frames took 2.3 s and the loader stayed for up to 21 s here. This is software drawing in the recorder, but it shows how heavy the scenes are.
- Text is caught blurred in both captured scenes, so fast readers may meet unreadable headings.
- Layout shift 0.

## Worth taking

1. Heading that sharpens as its letters rise.
2. One object repeated at every size as the thread of the page.
