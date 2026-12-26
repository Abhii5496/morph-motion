---
name: morph-motion
description: Adds a complete, reversible motion system to any website, where elements morph into other elements - panels that open from pills, words that flow in, photos that fan or deal out, a picture that travels between sections, cards that pile into a folder, a hamburger that becomes the menu, a drag-to-scroll toolbar, fluid hover highlights, a cursor-tear intro, 3D-like carousels, a thumbnail that grows to fill the screen, rows with a chasing preview, page-to-page morphs. Ships tested code for plain HTML, WordPress, Webflow, Vue, Svelte, Astro, React and Next.js. Analyses a full existing site, suggests changes, then builds and checks them. Use it whenever the user asks to revamp, redesign or rebuild a website, gives a reference site to match, or asks for morphing, "cool animations", entry and exit animations, scroll animations, text flowing in, a website reveal or intro, a premium or award-style landing page feel, fluid hover, or says a page feels static, plain or lifeless, even if they never say "morph".
---

# Morph motion

A motion system for whole pages. The look comes from one idea: **nothing just appears; it becomes**. A pill opens into a panel, a dot stretches into a toolbar, a thumbnail grows into the picture. Everything also runs backwards, so scrolling up undoes it exactly.

Use the shipped code. It has been tested for reversibility, reduced motion, phones and the traps in `references/pitfalls.md`; rewriting it from memory reintroduces those bugs.

## The core model

Every scroll effect is a function of a single number, the **phase**:

| Phase | Meaning |
|---|---|
| -1 | waiting below the screen |
| 0 | settled, in its normal layout |
| +1 | gone past the top |

Scroll position sets the target phase, a spring follows it, and the effect draws `phase` as opacity, position, scale or `clip-path`. Because the drawing depends only on the phase, interruption and reverse come free. Keep any new effect in this form instead of using one-shot "animate once in view" triggers.

`enter` and `exit` are pairs of screen heights: `0.98 0.72` means start when the element's top is at 98% of the screen and finish at 72%. `exit` watches the element's bottom edge.

## Revamping or rebuilding a site

When the user asks to revamp, redesign, rebuild or improve a website, by link or from inside its folder, follow `references/revamp.md`: analyse the **whole** site first, page by page, then suggest the changes, and build only after the user agrees. Do not start with the page that happens to be open.

For a single named effect or section, skip that and use the workflow below.

## Ask first

Ask the user one question before building: should visitors who set "reduce motion" on their device get a still version? Never decide this for them and never switch it on silently. It is off by default, and everyone sees the full animation. If they say yes, add the class `morph-respect-motion` to `<html>` or call `respectReducedMotion()` before `start()`. If nobody can answer, leave it off and say so at the end.

## Workflow

If the user gives a website as a reference, or asks for "like this site", record and read it first: `references/improve.md`. Do that before planning.

**Mix sections, do not clone a site.** By default, choose the best idea for each section from different studied sites, using "Pick by section" in `references/studies/index.md`, and tie them together with one shared thread. A reference link adds one more source to pick from. Follow a single site's style throughout only when the user asks for that. The method is in "Mix sections" in `references/improve.md`.

1. **Read the site.** Find the framework, any existing animation library, the smooth scroll setup, colours, corner radii and dark sections. Keep the site's own palette and type and bring only the motion, unless the user wants the full look; then use `references/style.md`.
2. **Plan the story.** List the sections, give each one a job from the table below, and note which studied site its idea comes from. For a revamp this plan is the list of suggestions the user agrees to. For a small addition, build without stopping.
3. **Install the right layer** (next section).
4. **Build in this order:** text and rises, then section panels, then one or two big scenes, then controls, then the intro if wanted. Check after each stage.
5. **Verify and repair.** Run the check, fix what it finds, run it again, until it is clean. This is part of building, not an extra. Motion bugs are invisible in code review.

## Pick the layer

| Site | Copy | Then |
|---|---|---|
| Plain HTML, WordPress, Webflow, Shopify | `assets/js/morph.global.js`, `assets/morph.css` | `Morph.start()` |
| Vite, Astro, Vue, Svelte, Nuxt | `assets/js/morph.js` (or `assets/core/` for TypeScript), `assets/morph.css` | `import { start } from "./morph.js"`, call on mount, call `.stop()` on unmount |
| React, Next.js | `assets/core/`, `assets/react/`, `assets/morph.css`, plus the `motion` package | read `references/react.md` |

Copy the files into the project, never link to the skill folder. Add `assets/morph-pages.css` only if pages should morph into each other: it turns transitions on for the whole site. Keep `core/` and `react/` as siblings. If the site already uses GSAP or another engine well, keep it for what exists and do not drive the same element from both.

No dependencies are needed outside React. `assets/demo/index.html` shows every effect working: serve the `assets` folder over HTTP and open `/demo/`. Add `?nointro` to skip the opening. Read its source for working markup.

Minimum plain setup:

```html
<script>document.documentElement.classList.add("morph-js")</script>
<link rel="stylesheet" href="morph.css">

<h2 data-morph="words">Words flow in one by one</h2>
<div data-morph="panel" style="border-radius: 35px">Opens from a pill</div>

<script src="morph.global.js"></script>
<script>Morph.start()</script>
```

The first script belongs in `<head>`: it hides animated elements before first paint, and CSS shows them after 4 seconds if the script never loads.

## Choose effects by what the content is

| Content | Effect | Why it fits |
|---|---|---|
| Headings | `words` | words arrive in reading order |
| One huge short title | `letters` | letters climb from behind an edge |
| Short title or label of a technical brand | `decode` | digits settle into words, like data being read |
| Large text of two to four lines | `lines` | each line climbs from behind its own edge |
| A statement worth reading slowly | `read` | words light up at scrolling speed |
| Statistics | `count` | numbers run up to their value |
| Paragraphs, buttons | `rise` | quiet support for the heading |
| Coloured section or banner | `panel` | a small shape becomes the section |
| Full-width dark section | `widen` | rounded card meets the screen edges |
| Section with its own strong colour | `ridge` | an uneven or blocky edge flattens as the section arrives |
| Big product visual | `stage` | full-bleed picture settles into its frame |
| Film or picture right below the hero | `grow` | waits small in the hero's corner, then takes its full place |
| 3 cards | `deal` | dealt from one stack |
| Photo group | `photo` | fans out while each picture zooms the other way |
| Card grid | `board` | cards fly in from both sides |
| Steps | `marker` + `line` | dots become numbers, a line joins them |
| Number or badge inside a heading | `pill` | grows between the words and pushes them apart |
| Prompt, quote, search box | `type` | writes itself |
| Footer or decorative stripes | `slide` | drifts into place |
| Several sizes or options | `shapes` scene | one frame morphs through all of them, pinned |
| Same picture in two sections | `traveller` scene | it leaves one and lands in the other |
| Features or steps that each need a full card | `stack` scene | cards pile up and stay countable |
| A row of work, a timeline, a journey | `sideways` scene | scrolling down moves across |
| Two sections with a strong turn between them | `cover` scene | the next one slides over the last |
| Three to six short claims | `spotlight` scene | one row is lit at a time, with its picture |
| One picture that deserves the whole screen | `expand` scene | grows out of the headline and pushes the words apart |
| List of projects, articles or clients | `preview` | a card follows the pointer and rolls between pictures |
| Large photo between sections | `bend` | edges bow with scroll speed |
| Sections with different moods | `tint` | the page itself changes colour |
| List page and detail page | page to page | the row title becomes the next page's heading |
| Large gallery that is "saved" or "collected" | `pile` scene | cards stack and drop into a folder |
| Thumbnail list plus preview | `flyInto` | the thumbnail becomes the preview |
| Rotating pictures | `slideshow` or `cylinder` | opens from its own dot, or turns in depth |
| Mobile navigation | `menu` + `follow` | button becomes the menu, one highlight flows between links |
| Toolbar with two states | `surface` | one shape resizes between them |
| Long page with clear sections | `scrubber` | toolbar doubles as a drag handle |
| Page opening | `tear` | cursor tears the cover open |

Markup and options for all of these: `references/effects.md`.

## Rules of taste

- **Shapes morph, text flows.** Morph a container where a section changes. Give the text inside its own entry and exit; do not stretch, squash or clip words along with the shape.
- **One big scene per two or three screens.** `shapes`, `expand`, `stack`, `spotlight`, `sideways`, `traveller` and `pile` hold the visitor's attention. Two in a row cancel each other out, so put quiet sections between them.
- **Start from something related.** The slide opens from the dot that was clicked, the menu from its button, the 404 picture from the zero. A morph with no visible origin is only a fade with extra steps.
- **No bounce on scroll.** Scroll-linked motion settles flat. Save a slight bounce (0.12 to 0.22) for things the visitor pressed or threw.
- **Lead and trail.** When something moves, let its front edge go first and its back edge catch up. This is what makes a highlight feel liquid instead of sliding.
- **Stagger by lag, not delay.** On scroll, offset items within the same phase so they still reverse together. Use time delays only for page load.
- **Pick, do not pile up.** Use `letters` once or twice per page, `read` and `decode` once, and either `bend` or `tint` as the page-wide mood. Everything at once reads as a demo.
- **Vary the entrance.** If every section uses the same rise, the page feels like a template. If every element does something different, it feels like noise. Repeat text effects, vary the shapes.

Timing: page-load arrivals about 1s, state changes 0.45 to 0.6s, large scenes 0.85 to 1.2s, list lag 0.03 to 0.08.

## The intro

`tear` covers the page, spins a cursor, drags it across and tears the cover open. At full pace it takes 6.4 seconds, which is a real cost for visitors from search or ads. Default to `pace: 0.45` and once per visit on marketing pages, and use full pace on every load only if the user asks for it. Keep the visible skip button. Start the page's own animations from `onOpening`, so the page comes alive while it is being uncovered.

## Accessibility and safety

- Reduced motion is the user's choice (see "Ask first"). When it is on, movement stops, fades stay and content always ends visible. New effects must support it through `calm`, so that the switch works.
- Move with `transform`, `opacity` and `clip-path`. For a layout change, measure before and after and animate the difference, or use `swap()`. Animate width and height only on one isolated element.
- Anything that moves by itself for more than 5 seconds needs a visible pause button. `cylinder` and `slideshow` accept one; `morph-marquee` pauses with `data-paused`.
- Decorative copies need `aria-hidden="true"`. Do not animate a focused input.
- Never put essential text only inside `pill` or an `aria-hidden` element.
- If the project has rules about code comments, attribution or libraries, follow them. The shipped files contain no comments.

## Verify before finishing

Start with the script. It checks phone, tablet and desktop widths, both scroll directions, text, alignment and frame timing:

```bash
node scripts/check.mjs http://localhost:3000 --out /tmp/check
```

Open its pictures, fix every fault at its cause, and run it again until it is clean. The repair loop is in `references/improve.md`. Then go through this list by hand in a real browser, with screenshots in the middle of motion as well as at rest:

1. Scroll down slowly, then back up. Every element returns to the same place.
2. Reload while halfway down the page. Nothing is stuck hidden.
3. Jump to the very bottom. The last elements finish entering.
4. No sideways scroll at 375, 768 and 1280 wide.
5. If the user wanted reduced motion, set the class and turn on the browser setting; it takes both. All content is visible and nothing moves.
6. Menus work by keyboard: Escape closes and focus returns to the button.
7. Click fast between slides, tabs or thumbnails. The last click wins.
8. The console is clean.

To make the skill itself better from award-winning sites, follow "Improve the skill" in `references/improve.md`.

If something misbehaves, check `references/pitfalls.md` first. After editing `assets/core/`, run `scripts/build.sh` to regenerate the JavaScript files.
