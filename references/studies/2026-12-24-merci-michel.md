# No Mercy Michel

Link: https://no.merci-michel.com/. Recorded 1280 x 800; the page is one screen of 800 px.

Only the loader and the start button were recorded. The rest opens with a click, which was not made. No canvas existed yet.

Idea: a game-like entrance where a polite loader turns into one big toy button.

## Moves

- **Loader ring.** An arc circles the logo once per second, linear. A line of text below hops to the next joke. Time. Old text lifts 20 px and fades in 700 ms, cubic-bezier(0.55, 0, 0.1, 1). `type` or `surface` can rotate texts.
- **Loader collapses** to scale 0 in 1 s, cubic-bezier(0.45, -0.5, 0.65, 1.25): it swells a little first, then vanishes. Time. Missing.
- **Button slams in.** It drops from above, slightly turned, and a white burst flies out on landing. Time. Last measured part: 42 px of fall and 1 deg of turn, done within 1.1 s. The frames show the burst for less than one step and it is gone by the next. Missing.
- **Button at rest** is a thick two-layer shape that sits 10 px above its base, ready to be pressed. `morph-button` gives the press, not the thickness.
- **A strip** loops by 100% in 4 s, linear. Not visible in frames. Covered by `morph-marquee`.

## Rhythm

A calm wait, one sudden hit, then stillness and a single choice.

## Weaknesses

- The loader stayed until the fifth scroll step of the recording, so well over 5 s.
- Slowest 5% of frames 333 ms, typical 16.7 ms.
- Nothing can be read or reached before the click.

## Worth taking

1. A short impact on arrival for one main button: small drop, 1 deg of turn, brief burst.
2. The anticipation curve for closing things: swell slightly, then shrink.
