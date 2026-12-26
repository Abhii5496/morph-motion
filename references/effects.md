# Effects and scenes

Contents: [declarative effects](#declarative-effects), [shared options](#shared-options), [scenes](#scenes), [controls](#controls), [whole page](#whole-page), [intro](#intro), [CSS-only pieces](#css-only-pieces), [making a new effect](#making-a-new-effect)

Plain sites call functions as `Morph.name()`. Module and TypeScript users import the same names. `assets/demo/index.html` has working markup for almost everything here.

## Declarative effects

Add `data-morph="name"` and call `start()` once.

| Name | Default enter / exit | Options | Markup notes |
|---|---|---|---|
| `words` | .98 .72 / .12 0 | `data-spread` .55, `data-lift` .7 | Splits text into words. Links, bold text and nested effects survive. Add `data-whole` to move an inline element as one piece |
| `letters` | .95 .6 / .14 0 | `data-spread` .6 | Letters climb out from behind an edge. For short, large, plain-text titles. Titles with links or bold parts, and joined scripts such as Arabic, use `words` automatically |
| `decode` | .95 .6 / .14 0 | `data-spread` .65, `data-changes` 6 | Each letter shows changing digits and signs, then settles from left to right. The real letters hold the space, so nothing shifts. Short plain-text titles and labels only; titles with links or bold parts, and joined scripts, use `words` automatically |
| `lines` | .95 .62 / .14 0 | `data-spread` .45 | Whole lines climb from behind their own edge without fading. Two to four lines of medium or large text. Links and bold survive; regroups when the text wraps differently |
| `read` | .82 .5, no exit | `data-dim` .28, `data-soft` 5 words | Words light up in reading order. One paragraph of 15 to 40 words, large type |
| `count` | .95 .6, no exit | none | Counts up to the number in the markup and keeps its signs and separators. Text with two numbers, like 24/7, stays as it is |
| `rise` | .98 .72 / .12 0 | `data-distance` 36, `data-lag`, `data-scale` | `data-scale` also grows it from 95% |
| `drift` | .98 .72 / .12 0 | `data-x`, `data-y`, `data-rotate`, `data-shrink`, `data-lag` | Pixels and degrees |
| `photo` | .98 .55 / .42 .08 | `data-x`, `data-y` in % of its size, `data-rotate`, `data-shrink`, `data-zoom` .3 | First child is the picture and counter-zooms. For a fan of three use x 106, 0, -106 |
| `panel` | 1 .5 / .3 .02 | `data-from` "34 38 34 38" (% cut from top, right, bottom, left), `data-start-radius` 260 | Final radius is read from CSS |
| `deal` | 1 .6 / .32 .04 | none | Put it on siblings; position in the row sets its path |
| `board` | 1.34 .7 | `data-x` 26 vw, `data-y` 34 vh | Siblings alternate left and right |
| `widen` | 1 .4 | `data-side`, `data-radius` | Wrap the full-width section |
| `ridge` | 1 .3 | `data-cut` "0.2 1 0.35 0.75 0", `data-depth` 18 (% of screen height), `data-blocks` 0 | The section's top edge arrives uneven and flattens. `data-cut` lists how deep each point is, from left to right; two values make a slant, such as "1 0". `data-blocks="28"` cuts the same line from small blocks. Needs its own background, and top padding larger than the depth so no words are cut. The gaps show the page background; to show the section above instead, add a negative `margin-top` and give that section the same amount of extra bottom padding |
| `stage` | 1 .12 | `data-side`, `data-bottom`, `data-radius` | First child is the surface. Clip sideways overflow on an ancestor |
| `marker` | .92 .6 / .2 .04 | none | Square dot turns into a circle |
| `line` | .62 .55 | `data-across` | Draws downward, or rightward with `data-across` |
| `slide` | full travel | `data-x` 11 (%) | For stripes and decoration |
| `pill` | .86 .36 | none | Exactly one child holds the content. Use inside a `words` heading |
| `grow` | measured, no exit | `data-from` (a selector, else the section above), `data-side="left"`, `data-size` 16 (% of page width, at least 120 px), `data-gap` 20, `data-corner-radius` 14 | Waits as a small card in the bottom corner of the section above, then grows into its own place as you scroll. For a film or picture under the hero. The move starts when the bottom of that section reaches the bottom of the screen and ends with the picture centred. Put it first in its section, do not clip that section, and keep words, buttons and fixed bars out of the corner it waits in, also on phones |
| `type` | .95 .8 | `data-pace` 34 ms | Reserves its final size, plays once |
| `progress` | whole page | none | Fixed bar at the top |

Useful `panel` openings: a pill `34 38 34 38`, a thin slit `4 48.5 4 48.5` with radius 40, a small window `30 36 30 36` with radius 60, a flat line `50 0 50 0`, a button stretching out `0 42 0 42`.

## Shared options

- `data-enter="1 0.5"` and `data-exit="0.3 0.02"` change the scroll range.
- `data-track="li"` follows the closest matching ancestor, so parts of one group stay in step.
- `data-load` plays on page load. Elements visible on the first screen get this automatically.
- `data-delay="0.25"` in seconds, for page load only.

`start(root, { hold })` returns `release()`, `refresh()` and `stop()`. With `hold: true` nothing plays until `release()`. Call `start()` again after adding new markup; elements already running are skipped. `stop()` restores the original markup.

## Scenes

**Pinned shapes.** The track pins while one frame changes size through every option. Buttons jump to a shape.

```html
<div class="morph-pin" id="shapes">
  <div class="morph-pin-screen">
    <div data-shape-room style="width: 100%; height: 420px">
      <div data-shape-frame><img src="photo.webp" alt="..." style="width: 100%; height: 100%; object-fit: cover"></div>
    </div>
    <span data-shape-marker aria-hidden="true"></span>
    <button data-shape-ratio="1.78" data-shape-width="680">Wide</button>
    <button data-shape-ratio="1" data-shape-width="440">Square</button>
  </div>
</div>
```

`shapes(track)`. For any other pinned story use `pinned(track, count, (step, active) => {})`: `step` moves smoothly from 0 to `count - 1` with a rest at each whole number.

**Expand.** `expand(track)`. A small picture inside a headline grows until it fills the screen, pushing the words apart, then a short story fades in on top. The track must span the full page width. `data-travel` on the track sets how far the visitor scrolls, 150 by default.

```html
<div class="morph-pin" id="open">
  <div class="morph-pin-screen" style="display: grid; place-items: center; overflow: clip">
    <h2><span data-expand-before>Made</span><span data-expand-slot style="width: 1.5em; height: 1.05em; border-radius: .22em"></span><span data-expand-after>to grow</span></h2>
    <div data-expand-picture><img src="photo.webp" alt="..."></div>
    <p class="story" data-expand-story>Then it became the whole screen.</p>
  </div>
</div>
```

Place the story over the picture only while pinned (`[data-pinned] .story { position: absolute; ... }`). With the reduced motion switch on, or on very short screens nothing pins and it stays under the headline in the normal text colour. `--morph-expand-ink` sets its colour over the picture; check contrast against the real photo.

**Stack.** `stack(list)`. Cards stop near the top and the next one slides over; covered cards shrink and keep an edge visible. Give the list `morph-stack` and each card `data-stack-card` and a solid background. On the list: `data-peek` 14, `data-shrink` .04, `data-top` in px. If a card is taller than the screen allows, the list stays a normal list.

**Cover.** `cover(pair)`. One section steps back while the next slides over it.

```html
<div class="morph-cover" id="pair">
  <section data-cover-under>...</section>
  <section data-cover-over>...</section>
</div>
```

The upper section needs a solid background.

**Spotlight.** `spotlight(track)`. A pinned list where one row at a time is lit and a picture beside it changes to match. Use `morph-pin` and `morph-pin-screen`, a `data-spot-list` holding `data-spot` rows, and optionally a positioned box of `data-spot-view` pictures in the same order. Three to six rows. On phones leave about 70px between picture and list, because lit rows rise into that gap.

**Sideways.** `sideways(track)`. The section pins and scrolling down moves a row across. One pixel of scroll is one pixel of travel, so keep the row under about four screens. Tabbing to a card brings it into view. On very short screens it stays a row that is swiped by hand.

```html
<div class="morph-pin" id="side">
  <div class="morph-pin-screen" style="display: grid; align-content: center; overflow: clip">
    <div data-side-row style="gap: 24px"><article>...</article><article>...</article></div>
  </div>
</div>
```

Add `data-side-drift="50"` to a picture inside a clipped box to make it lag behind its card. Make the picture that many pixels wider on both sides.

**Traveller.** `traveller(root, { minWidth: 1024 })`. Mark one element `data-travel-from` and one `data-travel-to` inside the same root. A copy flies between them, passing through a circle halfway. Below `minWidth` both simply stay in place. The root gets `data-landed` when it arrives, which is a good trigger for a second picture to slide out from behind.

**Pile.** `pile(section)`. Cards scroll as a masonry grid, stack, then drop into a target whose front flap tilts open.

```html
<div class="morph-pile" id="saved">
  <div data-pile-stage>
    <div data-pile-tile="0.8"><img src="a.webp" alt="..."></div>
    <div class="dock" style="position: relative">
      <div data-pile-card></div>
      <div class="folder" style="position: relative" data-pile-target>
        <div data-pile-ride="back"></div>
        <div data-pile-ride="front"><div data-pile-flap></div></div>
      </div>
      <h2 data-pile-ride="front">Everything is saved</h2>
    </div>
  </div>
</div>
```

The tile value is width divided by height. Use 12 or 16 tiles.

**Thumbnail flight.** `flyInto(thumb, frame, swap)`. `frame` must be positioned. `swap` runs on landing: change the real picture there. Call the returned function before starting the next flight.

**Slideshow.** `slideshow(root, { interval, onShow })` with `data-show-slide`, `data-show-dot` and `data-show-pause`. Each slide's first child is the picture. The next one opens as a circle from its own dot while the old one zooms slightly.

## Controls

**Menu.** `menu(root)`. Copy the markup from the demo: `morph-menu` root, `data-menu-shade`, `data-menu-card`, `data-menu-body`, `data-menu-item`, `data-menu-button` with three spans.

**Fluid highlight.** `follow(list, { selector, keep })`. One highlight stretches between items for mouse, touch and keyboard. Set `--morph-follow` for its colour, `data-follow-axis="x"` for a horizontal list, and `keep: "[aria-current]"` to rest on the current item.

**Morphing toolbar.** `surface(root, "first", duration, bounce)` with `data-face="first"` and `data-face="second"` as direct children. `.show("second")` resizes the container to that face and swaps the content. Suits floating toolbars, a nav that docks into an icon, and Copy to Copied buttons.

**Drag to scroll.** `scrubber(bar, { jump })`. Buttons carry `data-scrub-section="#id"`; add a `data-scrub-marker` with a `data-scrub-label` inside. `data-scrub-from` and `data-scrub-to` on the bar limit the range. With Lenis or another smooth scroller pass `jump: (top) => lenis.scrollTo(top, { immediate: true, force: true })`, or the page lags behind the finger.

**Depth carousel.** `cylinder(stage, { interval, onActive })` with `morph-cylinder` and 5 or more `data-slide` children. Drag, throw, trackpad, arrow keys, autoplay. Put details in `data-slide-detail`; they fade in only on the front card. Add a `data-carousel-pause` button next to the stage. Set `--card` for the size.

**Row preview.** `preview(list)`. Hovering a row opens a picture card that chases the pointer. Moving to another row rolls the card to that row's picture, and the other rows dim. Also opens on keyboard focus. It never opens on touch, so the row must make sense without it.

```html
<div id="work">
  <a data-preview-item href="/amber">Amber</a>
  <a data-preview-item href="/fern">Fern</a>
  <div data-preview-card><img src="amber.webp" alt=""><img src="fern.webp" alt=""></div>
</div>
```

Pictures go in the same order as the rows. Set `--morph-preview-width`, `--morph-preview-ratio` and `--morph-preview-radius`. Do not put a `data-morph` effect on the rows themselves, because both change opacity; animate the text inside.

## Whole page

**Bend.** `bend(element, { amount, zoom })`. The top and bottom edges of a picture bow with scroll speed and flatten when scrolling stops. The first child zooms slightly. Use it on one to three large pictures.

**Tint.** `tint()`. Mark sections with `data-tint="#0d2e30" data-tint-ink="#ffffff"`. The page takes those colours while the section is in the middle of the screen and returns to its own colours elsewhere. Put the page background on `html`, not `body`, and leave the sections transparent. Always give both colours so text stays readable.

**Page to page.** Load `morph-pages.css` on both pages and give the shared element the same name on each, for example `style="view-transition-name: work-amber"` on the row title and on the next page's heading. The title travels while the new page opens upward. A name may appear once per page. Leave `data-morph` off the shared heading, or it arrives hidden. Browsers without support simply change page. In a single-page app, wrap the update: `swap(() => render())`.

## Intro

```html
<div class="morph-tear" id="cover"></div>
```

```js
const motion = Morph.start(document, { hold: true })
Morph.tear(document.getElementById("cover"), {
  pace: 0.45,
  onOpening: motion.release,
  colors: { cover: "#0c324f", band: "#00b72b", top: ["#f5d451", "#fa5d1e"], bottom: ["#9de6ec", "#a3349b"] },
})
```

Put the cover first in `<body>` so it paints immediately, and set `--morph-tear-cover` to the same cover colour. For once per visit, check `sessionStorage` first; if already seen, hide the cover and call `motion.release()`. Skip it when the address has a `#section`.

To hand over from the intro to a toolbar, call `surface` with a round face first, then `.show()` the full face about 400 ms later in `onDone`: a dot stretches into the bar.

## CSS-only pieces

- `morph-button`: small lift on hover, press on tap.
- `morph-marquee` with `morph-marquee-track`: put the content twice, second copy `aria-hidden`. Speed is `--morph-marquee`.
- `morph-dialog` on `<dialog>` and `morph-details` on `<details>`: smooth open and close.
- `morph-stripes`: columns that widen on hover, with a `morph-bloom` child that opens as a circle.
- `morph-flow`: long articles and legal pages. Needs no script, and stays plain where unsupported.

## Making a new effect

Add a factory to `effects` in `core/effects.ts`, or register one at runtime before `start()`:

```js
Morph.effects.swing = (element, read) => {
  const angle = read.number("angle", 20)
  return {
    kind: "phase",
    enter: [1, 0.6],
    exit: [0.3, 0],
    render: (phase, calm) => {
      element.style.opacity = String(1 - Math.abs(phase))
      element.style.rotate = calm ? "none" : `${phase * angle}deg`
    },
  }
}
```

Use `kind: "scrub"` for a one-way 0 to 1 value. `render` must depend only on its arguments, must leave the element in its natural state at phase 0 (or value 1), and must respect `calm`.
