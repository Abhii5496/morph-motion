import {
  between,
  boxWithin,
  clamp,
  feel,
  isCalm,
  mix,
  onCalmChange,
  pick,
  pickAll,
  smooth,
  spring,
  watchLayout,
  type Box,
  type Stop,
} from "./engine"

const HEAD = 0.1
const REACH = 0.92

export function restAt(index: number, count: number) {
  if (index === 0) return 0.03
  if (index === count - 1) return 0.96
  const gap = REACH / (count - 1)
  return HEAD + gap * (index - 1) + gap * 0.825
}

export function stepAt(progress: number, count: number) {
  const gap = REACH / Math.max(1, count - 1)
  let total = 0
  for (let index = 0; index < count - 1; index++) {
    const start = HEAD + gap * index
    total += smooth(between(progress, start, start + gap * 0.65))
  }
  return total
}

export function pinned(
  track: HTMLElement,
  count: number,
  change: (step: number, active: number) => void,
  travel = 57,
) {
  let from = 0
  let length = 1
  let locked = false
  const value = spring(
    0,
    (step) => change(step, clamp(Math.round(step), 0, count - 1)),
    { stiffness: 260, damping: 34 },
  )
  const measure = () => {
    locked = !isCalm() && window.innerHeight >= 560
    track.toggleAttribute("data-pinned", locked)
    track.style.height = locked ? `${100 + (count - 1) * travel}vh` : ""
    from = boxWithin(track).top
    length = Math.max(1, track.offsetHeight - window.innerHeight)
  }
  const update = () => {
    if (!locked) return
    value.set(stepAt(between(window.scrollY, from, from + length), count))
  }
  const unwatch = watchLayout(measure, update)
  const uncalm = onCalmChange(measure)
  return {
    go: (index: number) => {
      if (!locked) {
        value.set(index)
        return
      }
      window.scrollTo({
        top: from + length * restAt(index, count),
        behavior: "smooth",
      })
    },
    stop: () => {
      unwatch()
      uncalm()
      value.stop()
      track.style.height = ""
      track.removeAttribute("data-pinned")
    },
  }
}

export function shapes(track: HTMLElement): Stop {
  const room = pick(track, "[data-shape-room]")
  const frame = pick(track, "[data-shape-frame]")
  const marker = pick(track, "[data-shape-marker]")
  const buttons = pickAll<HTMLButtonElement>(track, "[data-shape-ratio]")
  if (!room || !frame || buttons.length < 2) return () => {}
  let step = 0

  const paint = () => {
    const sizes = buttons.map((button) => {
      const ratio = Number(button.dataset.shapeRatio) || 1
      const width = Math.min(
        Number(button.dataset.shapeWidth) || Infinity,
        room.clientWidth,
        room.clientHeight * ratio,
      )
      return { width, height: width / ratio }
    })
    const value = clamp(step, 0, sizes.length - 1)
    const from = Math.min(sizes.length - 2, Math.floor(value))
    const rest = value - from
    frame.style.width = `${mix(sizes[from].width, sizes[from + 1].width, rest)}px`
    frame.style.height = `${mix(sizes[from].height, sizes[from + 1].height, rest)}px`
    if (marker) marker.style.translate = `${value * 100}% 0`
    const active = Math.round(value)
    buttons.forEach((button, index) =>
      button.setAttribute("aria-pressed", String(index === active)),
    )
  }
  const pin = pinned(track, buttons.length, (next) => {
    step = next
    paint()
  })
  const clicks = buttons.map((button, index) => {
    const click = () => pin.go(index)
    button.addEventListener("click", click)
    return () => button.removeEventListener("click", click)
  })
  const observer = new ResizeObserver(paint)
  observer.observe(room)
  paint()
  return () => {
    observer.disconnect()
    clicks.forEach((undo) => undo())
    pin.stop()
  }
}

const radiusOf = (element: HTMLElement) => {
  const raw = getComputedStyle(element).borderTopLeftRadius
  const value = parseFloat(raw) || 0
  const half = Math.min(element.offsetWidth, element.offsetHeight) / 2
  return Math.min(half, raw.endsWith("%") ? (value / 50) * half : value)
}

export function traveller(
  root: HTMLElement,
  { minWidth = 1024, land = 0.54 }: { minWidth?: number; land?: number } = {},
): Stop {
  const source = pick(root, "[data-travel-from]")
  const target = pick(root, "[data-travel-to]")
  if (!source || !target) return () => {}
  if (getComputedStyle(root).position === "static") {
    root.style.position = "relative"
  }
  const flyer = source.cloneNode(true) as HTMLElement
  flyer.removeAttribute("id")
  flyer.removeAttribute("data-travel-from")
  flyer.removeAttribute("data-morph")
  flyer.removeAttribute("data-morph-ready")
  flyer.removeAttribute("style")
  flyer.setAttribute("aria-hidden", "true")
  flyer.classList.add("morph-flyer")
  root.append(flyer)

  let route: {
    from: Box
    to: Box
    start: number
    end: number
    length: number
  } | null = null

  const paint = (progress: number) => {
    if (!route) return
    const { from, to } = route
    const amount = smooth(progress)
    const width = mix(from.width, to.width, amount)
    const height = mix(from.height, to.height, amount)
    const circle = Math.min(width, height) / 2
    const radius =
      progress < 0.5
        ? mix(route.start, circle, smooth(progress * 2))
        : mix(circle, route.end, smooth(progress * 2 - 1))
    const flying = progress > 0 && progress < 1
    Object.assign(flyer.style, {
      left: `${mix(from.left, to.left, amount)}px`,
      top: `${mix(from.top, to.top, amount)}px`,
      width: `${width}px`,
      height: `${height}px`,
      borderRadius: `${radius}px`,
      rotate: `${Math.sin(progress * Math.PI) * -10}deg`,
      visibility: flying ? "visible" : "hidden",
    })
    source.style.visibility = progress > 0 ? "hidden" : ""
    target.style.visibility = progress < 1 ? "hidden" : ""
    root.toggleAttribute("data-landed", progress >= 1)
  }

  const measure = () => {
    const from = boxWithin(source, root)
    const to = boxWithin(target, root)
    const length =
      boxWithin(root).top +
      to.top +
      to.height / 2 -
      window.innerHeight * land
    const allowed =
      !isCalm() && window.innerWidth >= minWidth && length > 80
    route = allowed
      ? {
          from,
          to,
          length,
          start: radiusOf(source),
          end: radiusOf(target),
        }
      : null
    if (!route) {
      flyer.style.visibility = "hidden"
      source.style.visibility = ""
      target.style.visibility = ""
      root.setAttribute("data-landed", "")
    }
  }
  const update = () => {
    if (route) paint(between(window.scrollY, 0, route.length))
  }
  const unwatch = watchLayout(measure, update)
  const uncalm = onCalmChange(() => {
    measure()
    update()
  })
  return () => {
    unwatch()
    uncalm()
    flyer.remove()
    source.style.visibility = ""
    target.style.visibility = ""
  }
}

const COLUMN_REST = [18, 0, 46, 26]
const COLUMN_ENTRY = [70, 0, 115, 35]
const PILE_COLUMNS = 4
const NUDGE_X = [-0.06, 0.05, -0.03, 0.08]
const NUDGE_Y = [-0.08, 0.1, -0.04, 0.12]
const PILE_SHRINK = 0.56
const FLAP = 0.8
const SOFT = 80

type Tile = {
  x: number
  y: number
  width: number
  height: number
  column: number
  order: number
}

type Plan = {
  tiles: Tile[]
  height: number
  target: { x: number; y: number; width: number; height: number }
  pileWidth: number
  pileRows: number
  gatherFrom: number
  gatherTo: number
  dockAt: number
  filledAt: number
  length: number
}

export function planPile(
  stage: HTMLElement,
  target: HTMLElement,
  ratios: number[],
): Plan {
  const height = stage.clientHeight
  const wide = stage.clientWidth >= 768
  const columns = wide ? 4 : 2
  const count = wide ? ratios.length : Math.min(12, ratios.length)
  const gap = wide ? 20 : 10
  const width = (stage.clientWidth - gap * (columns + 1)) / columns
  const bottoms = Array.from({ length: columns }, (_, column) =>
    wide ? gap + COLUMN_REST[column] : gap + column * 26,
  )
  const tiles = ratios.slice(0, count).map((ratio, index) => {
    const column = index % columns
    const tileHeight = width / ratio
    const tile = {
      x: gap + column * (width + gap) + width / 2,
      y: bottoms[column] + tileHeight / 2,
      width,
      height: tileHeight,
      column,
      order:
        Math.floor(index / columns) /
        Math.max(1, Math.ceil(count / columns) - 1),
    }
    bottoms[column] += tileHeight + gap
    return tile
  })
  const box = boxWithin(target, stage)
  const centre = {
    x: box.left + box.width / 2,
    y: box.top + box.height / 2,
    width: box.width,
    height: box.height,
  }
  const travel = Math.max(0, Math.max(...bottoms) - height * 0.9)
  const gatherFrom = Math.max(travel * 0.45, height * 0.08)
  const gatherTo = Math.max(travel, height * 0.25) + height * 0.3
  const dockAt = gatherTo + height * 0.79 - centre.y
  const filledAt = dockAt + height * 0.3
  return {
    tiles,
    height,
    target: centre,
    pileWidth: Math.min(centre.width * 0.82, stage.clientWidth * 0.25),
    pileRows: Math.ceil(count / PILE_COLUMNS),
    gatherFrom,
    gatherTo,
    dockAt,
    filledAt,
    length: Math.round(filledAt + height * 0.2),
  }
}

function dockOffset(plan: Plan, scrolled: number) {
  const left = plan.dockAt - scrolled
  if (left >= SOFT) return left
  if (left <= -SOFT) return 0
  return (left + SOFT) ** 2 / (4 * SOFT)
}

export function pilePose(
  plan: Plan,
  index: number,
  scrolled: number,
  calm: boolean,
) {
  const tile = plan.tiles[index]
  const { target, height, pileWidth, pileRows } = plan
  const entering = calm ? 0 : 1 - smooth(between(scrolled, -height, 0))
  const gridY =
    tile.y - Math.max(0, scrolled) + COLUMN_ENTRY[tile.column] * entering
  if (calm) return { x: tile.x, y: gridY, scale: 1 }

  const pileColumn = index % PILE_COLUMNS
  const pileRow = Math.floor(index / PILE_COLUMNS)
  const nudge = (pileColumn + pileRow) % PILE_COLUMNS
  const spread = pileColumn - (PILE_COLUMNS - 1) / 2
  const together = between(
    scrolled,
    plan.gatherFrom + tile.order * height * 0.08,
    plan.gatherTo,
  )
  const filling = between(
    scrolled,
    plan.gatherTo - height * 0.04,
    plan.filledAt,
  )
  const squeeze = mix(1, PILE_SHRINK, smooth(between(filling, 0, 0.62)))
  const sunk = Math.max(0, filling - 0.12) / 0.14
  const start =
    0.2 + (pileRows - 1 - pileRow) * 0.14 + ((pileColumn * 3) % 4) * 0.02
  const inserting = between(filling, start, start + 0.3)
  const narrowing = smooth(between(inserting, 0, 0.72))
  const falling = smooth(between(inserting, 0.1, 1))
  const targetY = target.y + dockOffset(plan, scrolled)
  const mouthY = targetY - target.height * 0.3
  const flap = target.height * FLAP
  const pileX =
    target.x + (spread * 0.86 + NUDGE_X[nudge]) * pileWidth * squeeze
  const pileY =
    mouthY +
    (Math.min(0, pileRow - pileRows + 1 + sunk) * 0.84 -
      0.5 +
      NUDGE_Y[nudge]) *
      pileWidth *
      squeeze
  const insideScale = Math.min(
    (flap * 0.76) / tile.height,
    (target.width * 0.5) / tile.width,
  )
  return {
    x: mix(
      mix(tile.x, pileX, smooth(together)),
      target.x + spread * target.width * 0.12,
      narrowing,
    ),
    y: mix(
      mix(gridY, pileY, smooth(between(together, 0.12, 1))),
      targetY + target.height / 2 - flap * 0.47,
      falling,
    ),
    scale: mix(
      mix(1, pileWidth / tile.width, smooth(together)) * squeeze,
      insideScale,
      narrowing,
    ),
  }
}

export function pile(section: HTMLElement): Stop {
  const stage = pick(section, "[data-pile-stage]")
  const target = pick(section, "[data-pile-target]")
  const flap = pick(section, "[data-pile-flap]")
  const card = pick(section, "[data-pile-card]")
  const riders = pickAll(section, "[data-pile-ride]")
  const tiles = pickAll(section, "[data-pile-tile]")
  if (!stage || !target || !tiles.length) return () => {}
  const ratios = tiles.map((tile) => Number(tile.dataset.pileTile) || 1)
  let plan: Plan | null = null

  const measure = () => {
    plan = planPile(stage, target, ratios)
    section.style.height = `calc(100vh + ${plan.length}px)`
    tiles.forEach((tile, index) => {
      const box = plan?.tiles[index]
      tile.style.display = box ? "" : "none"
      if (!box) return
      tile.style.width = `${box.width}px`
      tile.style.height = `${box.height}px`
      tile.style.zIndex = String(20 + Math.floor(index / PILE_COLUMNS))
    })
  }
  const update = () => {
    if (!plan) return
    const calm = isCalm()
    const at = -section.getBoundingClientRect().top
    const { height, gatherTo, dockAt, filledAt } = plan
    const shift = dockOffset(plan, at)
    plan.tiles.forEach((box, index) => {
      const pose = pilePose(plan as Plan, index, at, calm)
      const visible = calm
        ? 1 - between(at, gatherTo - height * 0.4, gatherTo - height * 0.1)
        : at > filledAt + height * 0.12
          ? 0
          : 1
      Object.assign(tiles[index].style, {
        transform: `translate3d(${pose.x - box.width / 2}px, ${pose.y - box.height / 2}px, 0) scale(${pose.scale})`,
        borderRadius: `${Math.min(40, 16 / Math.sqrt(pose.scale))}px`,
        opacity: String(visible),
      })
    })
    riders.forEach((rider) => {
      rider.style.translate = `0 ${shift}px`
    })
    if (card) {
      const shown = smooth(
        between(at, gatherTo - height * 0.35, dockAt - height * 0.05),
      )
      card.style.translate = `0 ${shift}px`
      card.style.clipPath =
        shown > 0.999
          ? "none"
          : `inset(${((1 - shown) * 100).toFixed(2)}% -60px -60px -60px)`
    }
    if (flap) {
      const open =
        smooth(between(at, gatherTo - height * 0.3, gatherTo - height * 0.05)) *
        (1 -
          smooth(between(at, filledAt - height * 0.03, filledAt + height * 0.12)))
      flap.style.transformOrigin = "bottom left"
      flap.style.transform = calm
        ? "none"
        : `skewX(${open * -15}deg) scaleY(${1 - open * 0.08})`
    }
  }
  const unwatch = watchLayout(measure, update)
  const uncalm = onCalmChange(update)
  return () => {
    unwatch()
    uncalm()
    section.style.height = ""
  }
}

export function flyInto(
  thumb: HTMLElement,
  frame: HTMLElement,
  swap: () => void,
): Stop {
  if (isCalm()) {
    swap()
    return () => {}
  }
  const to = frame.getBoundingClientRect()
  const from = thumb.getBoundingClientRect()
  const ratio = frame.offsetWidth / Math.max(1, to.width)
  const start = {
    x: (from.left - to.left) * ratio,
    y: (from.top - to.top) * ratio,
    width: from.width * ratio,
    height: from.height * ratio,
    radius: radiusOf(thumb),
  }
  const end = radiusOf(frame)
  const flyer = thumb.cloneNode(true) as HTMLElement
  flyer.removeAttribute("id")
  flyer.setAttribute("aria-hidden", "true")
  flyer.classList.add("morph-flyer")
  frame.append(flyer)
  let landed = false
  const across = spring(
    0,
    (value) => {
      Object.assign(flyer.style, {
        left: `${mix(start.x, 0, value)}px`,
        width: `${mix(start.width, frame.offsetWidth, value)}px`,
        height: `${mix(start.height, frame.offsetHeight, value)}px`,
        borderRadius: `${mix(start.radius, end, value)}px`,
        rotate: `${Math.sin(clamp(value) * Math.PI) * -7}deg`,
        visibility: "visible",
      })
      if (value < 0.995 || landed) return
      landed = true
      swap()
      flyer.remove()
    },
    feel(0.85),
  )
  const down = spring(
    0,
    (value) => {
      flyer.style.top = `${mix(start.y, 0, value)}px`
    },
    feel(0.65),
  )
  down.jump(0)
  across.jump(0)
  down.set(1)
  across.set(1)
  return () => {
    across.stop()
    down.stop()
    flyer.remove()
  }
}

export function slideshow(
  root: HTMLElement,
  {
    interval = 5200,
    onShow,
  }: { interval?: number; onShow?: (index: number) => void } = {},
) {
  const slides = pickAll(root, "[data-show-slide]")
  const dots = pickAll<HTMLButtonElement>(root, "[data-show-dot]")
  const pause = pick<HTMLButtonElement>(root, "[data-show-pause]")
  const abort = new AbortController()
  const { signal } = abort
  let index = 0
  let layer = 1
  let held = false
  let paused = false
  let visible = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let leaving: HTMLElement | undefined
  let origin = "50% 100%"

  const mark = () =>
    dots.forEach((dot, at) =>
      dot.setAttribute("aria-pressed", String(at === index)),
    )
  const inner = (slide?: HTMLElement) =>
    slide?.firstElementChild as HTMLElement | null | undefined
  const open = spring(
    1,
    (value) => {
      const slide = slides[index]
      slide.style.clipPath =
        value > 0.999
          ? "none"
          : `circle(${Math.max(0, value * 132)}% at ${origin})`
      const picture = inner(slide)
      if (picture) picture.style.scale = String(mix(1.35, 1, value))
      const last = inner(leaving)
      if (last) last.style.scale = String(mix(1, 1.12, clamp(value)))
    },
    feel(1.15),
  )
  const queue = () => {
    clearTimeout(timer)
    if (held || paused || !visible || isCalm() || slides.length < 2) return
    timer = setTimeout(() => show((index + 1) % slides.length), interval)
  }
  const show = (next: number) => {
    if (next === index || !slides[next]) return
    open.jump(1)
    leaving = slides[index]
    index = next
    layer += 1
    const slide = slides[index]
    slide.style.zIndex = String(layer)
    slides.forEach((item) =>
      item.setAttribute("aria-hidden", String(item !== slide)),
    )
    const dot = dots[index]
    const frame = slide.getBoundingClientRect()
    if (dot && frame.width && frame.height) {
      const spot = dot.getBoundingClientRect()
      origin = `${(((spot.left + spot.width / 2 - frame.left) / frame.width) * 100).toFixed(1)}% ${(((spot.top + spot.height / 2 - frame.top) / frame.height) * 100).toFixed(1)}%`
    }
    open.jump(0)
    open.set(1)
    mark()
    onShow?.(index)
    queue()
  }
  const hold = (next: boolean) => () => {
    held = next
    queue()
  }
  slides.forEach((slide, at) => {
    slide.style.zIndex = at === 0 ? "1" : "0"
    slide.setAttribute("aria-hidden", String(at !== 0))
  })
  dots.forEach((dot, at) =>
    dot.addEventListener("click", () => show(at), { signal }),
  )
  pause?.addEventListener(
    "click",
    () => {
      paused = !paused
      pause.textContent = paused ? "Play" : "Pause"
      queue()
    },
    { signal },
  )
  root.addEventListener("pointerenter", hold(true), { signal })
  root.addEventListener("pointerleave", hold(false), { signal })
  root.addEventListener("focusin", hold(true), { signal })
  root.addEventListener("focusout", hold(false), { signal })
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    queue()
  })
  observer.observe(root)
  const uncalm = onCalmChange(queue)
  mark()
  return {
    show,
    stop: () => {
      abort.abort()
      observer.disconnect()
      uncalm()
      clearTimeout(timer)
      open.stop()
    },
  }
}

export function expand(track: HTMLElement): Stop {
  const screen = pick(track, ".morph-pin-screen")
  const slot = pick(track, "[data-expand-slot]")
  const picture = pick(track, "[data-expand-picture]")
  if (!screen || !slot || !picture) return () => {}
  const before = pickAll(track, "[data-expand-before]")
  const after = pickAll(track, "[data-expand-after]")
  const story = pickAll(track, "[data-expand-story]")
  let step = 0

  const paint = () => {
    const small = boxWithin(slot, screen)
    const grown = smooth(between(step, 0, 0.82))
    const left = mix(small.left, 0, grown)
    const top = mix(small.top, 0, grown)
    const width = mix(small.width, screen.clientWidth, grown)
    const height = mix(small.height, screen.clientHeight, grown)
    const radius = radiusOf(slot)
    picture.style.left = `${left.toFixed(2)}px`
    picture.style.top = `${top.toFixed(2)}px`
    picture.style.width = `${width.toFixed(2)}px`
    picture.style.height = `${height.toFixed(2)}px`
    picture.style.borderRadius = `${(radius * (1 - grown)).toFixed(2)}px`
    const push = (elements: HTMLElement[], distance: number) =>
      elements.forEach((element) => {
        element.style.translate = `${distance.toFixed(2)}px 0`
      })
    push(before, left - small.left)
    push(after, left + width - small.left - small.width)
    const pinnedNow = track.hasAttribute("data-pinned")
    story.forEach((element, index) => {
      const told = pinnedNow
        ? smooth(between(step, 0.74 + index * 0.05, 0.92 + index * 0.04))
        : 1
      element.style.opacity = String(told)
      element.style.translate = `0 ${((1 - told) * 28).toFixed(2)}px`
      element.style.visibility = told > 0 ? "" : "hidden"
    })
  }
  const pin = pinned(
    track,
    2,
    (next) => {
      step = clamp(next)
      paint()
    },
    Number(track.dataset.travel) || 150,
  )
  const observer = new ResizeObserver(() => {
    if (!track.hasAttribute("data-pinned")) step = 0
    paint()
  })
  observer.observe(screen)
  observer.observe(slot)
  if (slot.parentElement) observer.observe(slot.parentElement)
  paint()
  return () => {
    observer.disconnect()
    pin.stop()
    const clear = (elements: HTMLElement[], names: string[]) =>
      elements.forEach((element) =>
        names.forEach((name) => element.style.removeProperty(name)),
      )
    clear([picture], ["left", "top", "width", "height", "border-radius"])
    clear([...before, ...after], ["translate"])
    clear(story, ["opacity", "translate", "visibility"])
  }
}

export function stack(list: HTMLElement): Stop {
  const cards = pickAll(list, "[data-stack-card]")
  if (cards.length < 2) return () => {}
  const peek = Number(list.dataset.peek) || 14
  const shrink = Number(list.dataset.shrink) || 0.04
  let arrivals: { from: number; to: number }[] = []
  let flat = false
  const paint = (at: number) => {
    const still = flat || isCalm()
    const arrived = arrivals.map(({ from, to }) => between(at, from, to))
    cards.forEach((card, index) => {
      const covered = arrived
        .slice(index + 1)
        .reduce((total, amount) => total + smooth(amount), 0)
      card.style.scale = still
        ? "none"
        : String(1 - Math.min(5, covered) * shrink)
    })
  }
  const value = spring(window.scrollY, paint, { stiffness: 260, damping: 34 })
  const measure = () => {
    const view = window.innerHeight
    const style = getComputedStyle(list)
    const gap = parseFloat(style.rowGap) || 0
    const base = Number(list.dataset.top) || Math.round(view * 0.12)
    const tallest = Math.max(...cards.map((card) => card.offsetHeight))
    flat = tallest + base + peek * (cards.length - 1) > view
    list.toggleAttribute("data-flat", flat)
    let top = boxWithin(list).top + (parseFloat(style.paddingTop) || 0)
    arrivals = cards.map((card, index) => {
      const rest = base + index * peek
      card.style.top = flat ? "" : `${rest}px`
      const to = top - rest
      top += card.offsetHeight + gap
      return { from: to - card.offsetHeight, to }
    })
  }
  let first = true
  const update = () => {
    if (first) value.jump(window.scrollY)
    else value.set(window.scrollY)
    first = false
  }
  const unwatch = watchLayout(() => {
    measure()
    paint(value.get())
  }, update)
  const uncalm = onCalmChange(() => paint(value.get()))
  return () => {
    unwatch()
    uncalm()
    value.stop()
    list.removeAttribute("data-flat")
    cards.forEach((card) => {
      card.style.removeProperty("top")
      card.style.removeProperty("scale")
    })
  }
}

export function cover(pair: HTMLElement): Stop {
  const under = pick(pair, "[data-cover-under]")
  const over = pick(pair, "[data-cover-over]")
  if (!under || !over) return () => {}
  let from = 0
  let length = 1
  const value = spring(
    0,
    (raw) => {
      const amount = isCalm() ? 0 : clamp(raw)
      under.style.scale = String(1 - amount * 0.08)
      under.style.opacity = String(1 - amount * 0.65)
      over.style.borderRadius = `${((1 - smooth(between(raw, 0.55, 1))) * 35).toFixed(2)}px ${((1 - smooth(between(raw, 0.55, 1))) * 35).toFixed(2)}px 0 0`
    },
    { stiffness: 260, damping: 36 },
  )
  const measure = () => {
    const view = window.innerHeight
    const height = under.offsetHeight
    under.style.top = `${Math.min(0, view - height)}px`
    under.style.transformOrigin = `50% ${height - Math.min(view, height) / 2}px`
    from = boxWithin(over).top - view
    length = Math.max(1, Math.min(view, height))
  }
  let first = true
  const update = () => {
    const next = between(window.scrollY, from, from + length)
    if (first) value.jump(next)
    else value.set(next)
    first = false
  }
  const unwatch = watchLayout(measure, update)
  const uncalm = onCalmChange(() => value.jump(value.target()))
  return () => {
    unwatch()
    uncalm()
    value.stop()
    ;["top", "transform-origin", "scale", "opacity"].forEach((name) =>
      under.style.removeProperty(name),
    )
    over.style.removeProperty("border-radius")
  }
}

export function spotlight(track: HTMLElement): Stop {
  const list = pick(track, "[data-spot-list]")
  const items = pickAll(track, "[data-spot]")
  const views = pickAll(track, "[data-spot-view]")
  if (!list || items.length < 2) return () => {}
  let step = 0
  const paint = () => {
    const live = track.hasAttribute("data-pinned")
    const middles = items.map((item) => item.offsetTop + item.offsetHeight / 2)
    const from = Math.min(items.length - 2, Math.floor(step))
    const middle = mix(middles[from], middles[from + 1], step - from)
    list.style.translate = live
      ? `0 ${(middles[0] - middle).toFixed(2)}px`
      : "none"
    items.forEach((item, index) => {
      item.style.opacity = live
        ? String(mix(0.3, 1, smooth(clamp(1 - Math.abs(index - step)))))
        : ""
    })
    views.forEach((view, index) => {
      const shown = index === 0 ? 1 : smooth(between(step, index - 0.85, index - 0.1))
      view.style.clipPath =
        shown > 0.999 ? "none" : `inset(${((1 - shown) * 100).toFixed(2)}% 0 0 0)`
      const picture = view.firstElementChild as HTMLElement | null
      if (picture) picture.style.scale = String(1.25 - 0.25 * shown)
    })
  }
  const pin = pinned(track, items.length, (next) => {
    step = clamp(next, 0, items.length - 1)
    paint()
  })
  const observer = new ResizeObserver(paint)
  observer.observe(list)
  observer.observe(track)
  paint()
  return () => {
    observer.disconnect()
    pin.stop()
    list.style.removeProperty("translate")
    items.forEach((item) => item.style.removeProperty("opacity"))
    views.forEach((view) => {
      view.style.removeProperty("clip-path")
      const picture = view.firstElementChild as HTMLElement | null
      picture?.style.removeProperty("scale")
    })
  }
}

export function sideways(track: HTMLElement): Stop {
  const screen = pick(track, ".morph-pin-screen")
  const row = pick(track, "[data-side-row]")
  if (!screen || !row) return () => {}
  const drifters = pickAll(row, "[data-side-drift]")
  let middles: number[] = []
  let from = 0
  let travel = 0
  let room = 1
  let locked = false
  const value = spring(
    0,
    (at) => {
      row.style.translate = locked ? `${(-at).toFixed(2)}px 0` : "none"
      drifters.forEach((element, index) => {
        const away = clamp((middles[index] - at - room / 2) / room, -1, 1)
        const reach = Number(element.dataset.sideDrift) || 60
        element.style.translate = locked
          ? `${(away * reach).toFixed(2)}px 0`
          : "none"
      })
    },
    { stiffness: 230, damping: 34 },
  )
  const measure = () => {
    room = screen.clientWidth
    travel = Math.max(0, row.scrollWidth - room)
    locked = !isCalm() && window.innerHeight >= 560 && travel > 0
    track.toggleAttribute("data-pinned", locked)
    track.style.height = locked ? `calc(100vh + ${travel}px)` : ""
    if (locked) row.scrollLeft = 0
    from = boxWithin(track).top
    middles = drifters.map((element) => {
      const box = boxWithin(element, row)
      return box.left + box.width / 2
    })
  }
  let first = true
  const update = () => {
    const next = locked ? clamp(window.scrollY - from, 0, travel) : 0
    if (first || !locked) value.jump(next)
    else value.set(next)
    first = false
  }
  const focus = (event: FocusEvent) => {
    if (!locked || !(event.target as HTMLElement).matches(":focus-visible")) {
      return
    }
    const box = boxWithin(event.target as HTMLElement, row)
    window.scrollTo({
      top: from + clamp(box.left + box.width / 2 - room / 2, 0, travel),
      behavior: "smooth",
    })
  }
  row.addEventListener("focusin", focus)
  const unwatch = watchLayout(measure, update)
  const uncalm = onCalmChange(() => {
    measure()
    update()
  })
  return () => {
    unwatch()
    uncalm()
    value.stop()
    row.removeEventListener("focusin", focus)
    track.removeAttribute("data-pinned")
    track.style.removeProperty("height")
    ;[row, ...drifters].forEach((element) =>
      element.style.removeProperty("translate"),
    )
  }
}
