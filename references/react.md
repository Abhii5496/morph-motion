# React and Next.js

Copy `assets/core`, `assets/react` and `assets/morph.css` as siblings, for example into `components/morph/`. Install `motion`. Import the CSS once in the root layout. All React files are client components; server pages can still render them and pass children in.

In Next.js, read the project's own version docs before touching layouts or scripts.

| Component | Use |
|---|---|
| `SplitText as="h2"` | flowing words; pass `onLoad` in the hero |
| `Rise`, `Drift`, `DriftPhoto` | quiet entry, directional entry, photo fan. `DriftPhoto` needs `position: relative; overflow: hidden` |
| `MorphPanel from radius startRadius` | section opens from a shape. Pass the final `radius` |
| `Deal index count` | cards from one stack |
| `FlyIn index` | grid cards from both sides |
| `WidenPanel` | card grows to the screen edges |
| `GrowingPill`, `GrowingBars` | inline shapes in a heading |
| `FlowingWords text` | time-based words for changing content; give it a `key` per text |
| `MorphText effect="letters" text as` | also `decode`, `lines`, `read`, `count` and `type`; takes plain text, follows window scroll only |
| `MorphMenu links renderLink` | hamburger that becomes the menu; use `renderLink` for the router's link |
| `useFlowMarker` + `FlowMarker` | fluid highlight for any vertical list |
| `SlidingPills` | filter tabs with one moving background |
| `MorphButton done idle complete` | Copy to Copied |
| `TearGate pace once colors` | intro; wrap the page. Children with `onLoad` wait for it |
| `ScrollArea` | wrap content that scrolls inside a panel instead of the window |
| `useAppear(ref, options)` | the raw phase, for custom effects |

`onLoad` elements start hidden and enter by time. Everything else follows scroll. For something in the first screen that should not leave while scrolling a little, also widen `enter`, for example `enter={[1.4, 1.1]}`.

## Scenes and controls from the core

Shapes, expand, stack, cover, spotlight, sideways, traveller, pile, bend, preview, slideshow, cylinder, scrubber and surface are plain functions over markup. `useScene` mounts and cleans them up:

```tsx
const stage = useScene((element) => cylinder(element, { interval: 4200 }))
return <div ref={stage} className="morph-cylinder" tabIndex={0}>{cards}</div>
```

They write inline styles on the marked elements, so do not also give those elements a changing `style` prop. Give the scene a `key` that changes when its list of items changes.

To animate a container between two faces with content that React controls, keep both faces mounted and call `surface().show()` in an effect.

Call `tint()` in one effect in the layout and return its result as cleanup. For page changes, use the router's own view transition support if it has one.

## Custom effect

```tsx
const ref = useRef<HTMLDivElement>(null)
const calm = useCalm()
const phase = useAppear(ref, { enter: [1, 0.6], exit: [0.3, 0] })
const rotate = useTransform(phase, (value) => (calm ? 0 : value * 20))
return <motion.div ref={ref} style={{ rotate }}>{children}</motion.div>
```

## Smooth scrolling

Smooth scrolling is optional. If the project uses Lenis, keep one instance, skip it when `useCalm()` is true, and destroy it on unmount. Lock scroll through `useScrollLock`, which also stops wheel events reaching Lenis.
