import {
  between,
  boxWithin,
  clamp,
  feel,
  isCalm,
  mix,
  pick,
  pickAll,
  smooth,
  spring,
  watchLayout,
  wrap,
  type Stop,
} from "./engine"

export function surface(
  root: HTMLElement,
  initial: string,
  duration = 0.6,
  bounce = 0,
) {
  const faces = pickAll(root, ":scope > [data-face]")
  const find = (name: string) =>
    faces.find((face) => face.dataset.face === name) ?? faces[0]
  let current = find(initial)
  const width = spring(
    current.offsetWidth,
    (value) => {
      root.style.width = `${Math.max(0, value)}px`
    },
    feel(duration, bounce),
  )
  const height = spring(
    current.offsetHeight,
    (value) => {
      root.style.height = `${Math.max(0, value)}px`
    },
    feel(duration, bounce),
  )
  const paint = () =>
    faces.forEach((face) => {
      const active = face === current
      face.toggleAttribute("data-active", active)
      face.inert = !active
    })
  const fit = () => {
    width.set(current.offsetWidth)
    height.set(current.offsetHeight)
  }
  root.classList.add("morph-surface")
  root.dataset.shown = initial
  width.jump(current.offsetWidth)
  height.jump(current.offsetHeight)
  paint()
  const observer = new ResizeObserver(fit)
  faces.forEach((face) => observer.observe(face))
  return {
    show: (name: string) => {
      current = find(name)
      root.dataset.shown = name
      paint()
      fit()
    },
    stop: () => {
      observer.disconnect()
      width.stop()
      height.stop()
    },
  }
}

export function follow(
  list: HTMLElement,
  { selector = "a, button", keep = "" }: { selector?: string; keep?: string } = {},
): Stop {
  const across = list.dataset.followAxis === "x"
  const marker = document.createElement("span")
  marker.className = "morph-follow"
  marker.setAttribute("aria-hidden", "true")
  list.classList.add("morph-follow-list")
  list.prepend(marker)
  const lead = { stiffness: 520, damping: 34 }
  const trail = { stiffness: 210, damping: 24 }
  let shown = false
  const abort = new AbortController()
  const { signal } = abort
  const near = spring(0, (value) => {
    marker.style[across ? "left" : "top"] = `${value}px`
  })
  const far = spring(0, (value) => {
    marker.style[across ? "right" : "bottom"] = `${value}px`
  })

  const mark = (item: HTMLElement) => {
    const outer = list.getBoundingClientRect()
    const inner = item.getBoundingClientRect()
    const from = across ? inner.left - outer.left : inner.top - outer.top
    const to = across ? outer.right - inner.right : outer.bottom - inner.bottom
    if (across) {
      marker.style.top = `${inner.top - outer.top}px`
      marker.style.height = `${inner.height}px`
    } else {
      marker.style.left = `${inner.left - outer.left}px`
      marker.style.width = `${inner.width}px`
    }
    if (!shown) {
      near.jump(from)
      far.jump(to)
    } else {
      const forward = from > near.target()
      near.set(from, undefined, forward ? trail : lead)
      far.set(to, undefined, forward ? lead : trail)
    }
    shown = true
    marker.toggleAttribute("data-shown", true)
  }
  const rest = () => {
    const item = keep ? pick(list, keep) : null
    if (item) {
      mark(item)
      return
    }
    shown = false
    marker.removeAttribute("data-shown")
  }
  const touch = (event: Event) => {
    const item = (event.target as HTMLElement).closest<HTMLElement>(selector)
    if (item && list.contains(item)) mark(item)
  }
  list.addEventListener("pointerover", touch, { signal })
  list.addEventListener("pointerdown", touch, { signal })
  list.addEventListener("focusin", touch, { signal })
  list.addEventListener("pointerleave", rest, { signal })
  list.addEventListener(
    "focusout",
    (event) => {
      if (!list.contains(event.relatedTarget as Node | null)) rest()
    },
    { signal },
  )
  if (keep) rest()
  return () => {
    abort.abort()
    near.stop()
    far.stop()
    marker.remove()
  }
}

export function menu(root: HTMLElement) {
  const button = pick<HTMLButtonElement>(root, "[data-menu-button]")
  const card = pick(root, "[data-menu-card]")
  const body = pick(root, "[data-menu-body]")
  const shade = pick(root, "[data-menu-shade]")
  if (!button || !card || !body) throw new Error("menu markup is incomplete")
  const abort = new AbortController()
  const { signal } = abort
  const small = button.offsetWidth
  let open = false
  let overflow = ""
  const amount = spring(
    0,
    (value) => {
      const width = body.offsetWidth
      const height = Math.min(body.offsetHeight, window.innerHeight - 32)
      Object.assign(card.style, {
        width: `${mix(small, width, value)}px`,
        height: `${mix(small, height, value)}px`,
        borderRadius: `${mix(small / 2, 28, clamp(value))}px`,
      })
    },
    feel(0.55, 0.22),
  )
  const set = (next: boolean, focus = false) => {
    if (open === next) return
    open = next
    if (open) {
      overflow = document.documentElement.style.overflow
      document.documentElement.style.overflow = "hidden"
    } else {
      document.documentElement.style.overflow = overflow
    }
    root.toggleAttribute("data-open", open)
    button.setAttribute("aria-expanded", String(open))
    button.setAttribute("aria-label", open ? "Close menu" : "Open menu")
    body.inert = !open
    amount.set(open ? 1 : 0)
    if (!open && focus) button.focus()
  }
  pickAll(body, "[data-menu-item]").forEach((item, index) =>
    item.style.setProperty("--order", String(index)),
  )
  body.inert = true
  button.setAttribute("aria-expanded", "false")
  amount.jump(0)
  button.addEventListener("click", () => set(!open), { signal })
  shade?.addEventListener("click", () => set(false), { signal })
  body.addEventListener(
    "click",
    (event) => {
      if ((event.target as HTMLElement).closest("a")) set(false)
    },
    { signal },
  )
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && open) set(false, true)
    },
    { signal },
  )
  root.addEventListener(
    "focusout",
    (event) => {
      const next = event.relatedTarget as Node | null
      if (open && next && !root.contains(next)) set(false)
    },
    { signal },
  )
  return {
    set,
    stop: () => {
      set(false)
      abort.abort()
      amount.stop()
    },
  }
}

export function scrubber(
  bar: HTMLElement,
  {
    line = 0.45,
    jump = (top: number) =>
      window.scrollTo({ top, behavior: "instant" as ScrollBehavior }),
  }: { line?: number; jump?: (top: number) => void } = {},
): Stop {
  const buttons = pickAll<HTMLButtonElement>(bar, "[data-scrub-section]")
  const marker = pick(bar, "[data-scrub-marker]")
  const label = pick(bar, "[data-scrub-label]")
  if (!marker || !buttons.length) return () => {}
  const abort = new AbortController()
  const { signal } = abort
  let stops: number[] = []
  let edges: number[] = []
  let place = 0
  let drag: { id: number; from: number; moving: boolean } | null = null
  let suppress = false
  const at = (values: number[], point: number) => {
    const safe = clamp(point, 0, values.length - 1)
    const index = Math.min(values.length - 2, Math.floor(safe))
    return mix(values[index], values[index + 1], safe - index)
  }
  const eased = spring(
    0,
    (value) => {
      marker.style.translate = `${at(stops, value)}px 0`
    },
    { stiffness: 440, damping: 60 },
  )
  const measure = () => {
    const boxes = buttons.map((button) => boxWithin(button, bar))
    const final = boxes[boxes.length - 1]
    stops = [
      boxes[0].left + 12,
      ...boxes.map((box) => box.left + box.width / 2),
      final.left + final.width - 12,
    ]
    const sections = buttons.map(
      (button) =>
        (pick(document, button.dataset.scrubSection ?? "")
          ?.getBoundingClientRect().top ?? 0) + window.scrollY,
    )
    const before = bar.dataset.scrubFrom
    const after = bar.dataset.scrubTo
    const first = before ? pick(document, before) : null
    const end = after ? pick(document, after) : null
    edges = [
      first
        ? first.getBoundingClientRect().bottom + window.scrollY
        : Math.min(0, sections[0]),
      ...sections,
      end
        ? end.getBoundingClientRect().top + window.scrollY
        : document.documentElement.scrollHeight,
    ]
  }
  const update = () => {
    const y = window.scrollY + window.innerHeight * line
    let next = 0
    for (let index = 0; index < edges.length - 1; index++) {
      if (edges[index] > y) break
      next =
        index +
        Math.min(
          0.999,
          (y - edges[index]) / Math.max(1, edges[index + 1] - edges[index]),
        )
    }
    place = next
    if (drag?.moving) eased.jump(next)
    else eased.set(next)
    const active = clamp(Math.floor(next) - 1, 0, buttons.length - 1)
    buttons.forEach((button, index) => {
      if (index === active) button.setAttribute("aria-current", "true")
      else button.removeAttribute("aria-current")
    })
    const name = buttons[active].textContent?.trim() ?? ""
    if (label) label.textContent = name
    marker.setAttribute("aria-valuenow", String(active + 1))
    marker.setAttribute("aria-valuetext", name)
  }
  const scrub = (point: number) => {
    const limit = edges[edges.length - 1] - window.innerHeight
    jump(
      clamp(
        at(edges, point) - window.innerHeight * line,
        0,
        Math.max(0, limit),
      ),
    )
  }
  const trace = (clientX: number) => {
    const x = clientX - bar.getBoundingClientRect().left
    let index = 0
    while (index < stops.length - 2 && x > stops[index + 1]) index++
    scrub(
      index +
        (x - stops[index]) / Math.max(1, stops[index + 1] - stops[index]),
    )
  }
  const release = () => {
    if (drag?.moving) {
      setTimeout(() => {
        suppress = false
      }, 0)
    }
    drag = null
    bar.removeAttribute("data-dragging")
  }

  marker.setAttribute("role", "slider")
  marker.setAttribute("tabindex", "0")
  marker.setAttribute("aria-valuemin", "1")
  marker.setAttribute("aria-valuemax", String(buttons.length))
  if (!marker.hasAttribute("aria-label")) {
    marker.setAttribute("aria-label", "Scroll through the page")
  }
  bar.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0) return
      suppress = false
      drag = { id: event.pointerId, from: event.clientX, moving: false }
      window.getSelection()?.removeAllRanges()
      event.preventDefault()
    },
    { signal },
  )
  window.addEventListener(
    "pointermove",
    (event) => {
      if (!drag || drag.id !== event.pointerId) return
      if (!drag.moving) {
        if (Math.abs(event.clientX - drag.from) < 5) return
        drag.moving = true
        suppress = true
        bar.toggleAttribute("data-dragging", true)
      }
      trace(event.clientX)
    },
    { signal },
  )
  window.addEventListener("pointerup", release, { signal })
  window.addEventListener("pointercancel", release, { signal })
  bar.addEventListener(
    "click",
    (event) => {
      if (!suppress) return
      suppress = false
      event.preventDefault()
      event.stopPropagation()
    },
    { capture: true, signal },
  )
  buttons.forEach((button) =>
    button.addEventListener(
      "click",
      () =>
        pick(document, button.dataset.scrubSection ?? "")?.scrollIntoView({
          behavior: isCalm() ? "auto" : "smooth",
        }),
      { signal },
    ),
  )
  marker.addEventListener(
    "keydown",
    (event) => {
      const step =
        event.key === "ArrowRight" ? 0.25 : event.key === "ArrowLeft" ? -0.25 : 0
      if (!step) return
      event.preventDefault()
      scrub(place + step)
    },
    { signal },
  )
  const unwatch = watchLayout(measure, update)
  return () => {
    unwatch()
    abort.abort()
    eased.stop()
  }
}

const curve = (
  from: number,
  to: number,
  leaving: number,
  arriving: number,
  t: number,
) => {
  const t2 = t * t
  const t3 = t2 * t
  return (
    from * (2 * t3 - 3 * t2 + 1) +
    leaving * (t3 - 2 * t2 + t) +
    to * (3 * t2 - 2 * t3) +
    arriving * (t3 - t2)
  )
}

export const cylinderReach = (offset: number) => {
  const distance = Math.abs(offset)
  const reach =
    distance <= 1
      ? curve(0, 1, 0.8, 0.5, distance)
      : curve(1, 0.75, 0.5, -0.82, Math.min(1, distance - 1))
  return Math.sign(offset) * reach
}

export const cylinderScale = (offset: number, smallest = 0.24) =>
  smallest +
  ((1 - smallest) *
    (1 + Math.cos((Math.min(2, Math.abs(offset)) * Math.PI) / 2))) /
    2

export function cylinder(
  stage: HTMLElement,
  {
    interval = 4200,
    onActive,
  }: { interval?: number; onActive?: (index: number) => void } = {},
) {
  const slides = pickAll(stage, "[data-slide]")
  const pause = stage.parentElement
    ? pick<HTMLButtonElement>(stage.parentElement, "[data-carousel-pause]")
    : null
  const count = slides.length
  const abort = new AbortController()
  const { signal } = abort
  let reach = 1
  let active = -1
  let visible = false
  let hovered = false
  let focused = false
  let paused = false
  let activity = performance.now()
  let suppress = false
  let idle: ReturnType<typeof setTimeout> | undefined
  let wheelFrom = 0
  let drag: {
    id: number
    x: number
    y: number
    originX: number
    origin: number
    moving: boolean
    trail: { x: number; time: number }[]
  } | null = null
  const offsetOf = (index: number, position: number) =>
    wrap(index - position + count / 2, count) - count / 2

  const paint = (position: number) => {
    slides.forEach((slide, index) => {
      const offset = offsetOf(index, position)
      const away = Math.abs(offset)
      Object.assign(slide.style, {
        transform: `translateX(${(reach * cylinderReach(offset)).toFixed(2)}px) scale(${cylinderScale(offset).toFixed(4)})`,
        zIndex: String(Math.round(100 - away * 20)),
        opacity: String(1 - smooth(between(away, 1.7, 1.97))),
      })
      const detail = pick(slide, "[data-slide-detail]")
      if (detail) {
        detail.style.opacity = String(smooth(1 - between(away, 0.08, 0.4)))
      }
    })
    const next = wrap(Math.round(position), count)
    if (next === active) return
    active = next
    slides.forEach((slide, index) => {
      slide.inert = index !== active
      slide.toggleAttribute("data-active", index === active)
    })
    onActive?.(active)
  }
  const position = spring(0, paint, feel(0.7))
  const touch = () => {
    activity = performance.now()
  }
  const settle = (to: number, velocity = 0, glide = false) =>
    position.set(
      to,
      velocity,
      glide ? feel(1.4) : feel(0.7, velocity ? 0.12 : 0),
    )
  const measure = () => {
    const card = slides[0]?.offsetWidth ?? 0
    reach =
      window.innerWidth < 768
        ? window.innerWidth * 0.58
        : Math.max(1, stage.clientWidth / 2 - card * 0.31)
    paint(position.get())
  }
  const observer = new ResizeObserver(measure)
  observer.observe(stage)
  const watcher = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting
      touch()
    },
    { threshold: 0.35 },
  )
  watcher.observe(stage)
  const timer = setInterval(() => {
    if (isCalm() || paused) return
    const now = performance.now()
    if (!visible || document.hidden || hovered || focused || drag) {
      activity = Math.max(activity, now - interval / 2)
      return
    }
    if (now - activity < interval) return
    activity = now
    settle(Math.round(position.target()) + 1, 0, true)
  }, 100)

  stage.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0 || !event.isPrimary) return
      position.stop()
      touch()
      suppress = false
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        originX: event.clientX,
        origin: position.get(),
        moving: false,
        trail: [{ x: event.clientX, time: event.timeStamp }],
      }
    },
    { signal },
  )
  stage.addEventListener(
    "pointermove",
    (event) => {
      if (!drag || drag.id !== event.pointerId) return
      if (!drag.moving) {
        const across = Math.abs(event.clientX - drag.x)
        const down = Math.abs(event.clientY - drag.y)
        if (across < 8 || across < down) return
        drag.moving = true
        drag.originX = event.clientX
        suppress = true
        stage.setPointerCapture(event.pointerId)
      }
      drag.trail.push({ x: event.clientX, time: event.timeStamp })
      drag.trail = drag.trail.filter(
        (point) => event.timeStamp - point.time < 100,
      )
      position.jump(
        drag.origin - (event.clientX - drag.originX) / (reach * 1.08),
      )
    },
    { signal },
  )
  const release = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return
    const { moving, origin, trail } = drag
    drag = null
    touch()
    if (!moving) {
      settle(Math.round(position.get()))
      return
    }
    const recent = trail.filter((point) => event.timeStamp - point.time < 100)
    const first = recent[0]
    const final = recent[recent.length - 1]
    const elapsed = first && final ? final.time - first.time : 0
    const velocity = elapsed
      ? (-(final.x - first.x) / elapsed) * (1000 / (reach * 1.08))
      : 0
    const from = Math.round(origin)
    const moved = position.get() - origin
    const projected = Math.round(position.get() + velocity * 0.2)
    const next =
      projected === from && Math.abs(moved) > 0.15
        ? from + Math.sign(moved)
        : projected
    settle(clamp(next, from - 2, from + 2), velocity)
  }
  stage.addEventListener("pointerup", release, { signal })
  stage.addEventListener("pointercancel", release, { signal })
  stage.addEventListener("dragstart", (event) => event.preventDefault(), {
    signal,
  })
  stage.addEventListener(
    "click",
    (event) => {
      if (suppress) {
        suppress = false
        event.preventDefault()
        event.stopPropagation()
        return
      }
      const box = stage.getBoundingClientRect()
      const hit = slides
        .map((slide, index) => ({
          index,
          box: slide.getBoundingClientRect(),
          depth: Number(slide.style.zIndex),
        }))
        .filter(
          (item) =>
            event.clientX >= item.box.left &&
            event.clientX <= item.box.right &&
            event.clientY >= item.box.top &&
            event.clientY <= item.box.bottom,
        )
        .sort((a, b) => b.depth - a.depth)[0]
      if (!hit || !box.width || hit.index === active) return
      touch()
      const from = Math.round(position.get())
      settle(from + offsetOf(hit.index, from))
    },
    { capture: true, signal },
  )
  stage.addEventListener(
    "wheel",
    (event) => {
      const sideways = event.shiftKey && !event.deltaX
      const delta = sideways ? event.deltaY : event.deltaX
      if (!sideways && Math.abs(delta) <= Math.abs(event.deltaY)) return
      event.preventDefault()
      event.stopPropagation()
      touch()
      if (idle === undefined) wheelFrom = Math.round(position.get())
      position.jump(
        position.get() +
          (event.deltaMode === 1 ? delta * 32 : delta) / (reach * 1.08),
      )
      clearTimeout(idle)
      idle = setTimeout(() => {
        idle = undefined
        const moved = position.get() - wheelFrom
        const nearest = Math.round(position.get())
        settle(
          nearest === wheelFrom && Math.abs(moved) > 0.15
            ? wheelFrom + Math.sign(moved)
            : nearest,
        )
      }, 130)
    },
    { passive: false, signal },
  )
  stage.addEventListener(
    "keydown",
    (event) => {
      const step =
        event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
      if (!step) return
      event.preventDefault()
      touch()
      settle(Math.round(position.target()) + step)
    },
    { signal },
  )
  stage.addEventListener(
    "pointerover",
    (event) => {
      hovered =
        event.pointerType === "mouse" &&
        (event.target as HTMLElement).closest("[data-slide]") !== null
    },
    { signal },
  )
  stage.addEventListener(
    "pointerleave",
    () => {
      hovered = false
    },
    { signal },
  )
  stage.addEventListener(
    "focusin",
    (event) => {
      focused = (event.target as HTMLElement).matches(":focus-visible")
    },
    { signal },
  )
  stage.addEventListener(
    "focusout",
    () => {
      focused = false
    },
    { signal },
  )
  pause?.addEventListener(
    "click",
    () => {
      paused = !paused
      pause.textContent = paused ? "Play" : "Pause"
      touch()
    },
    { signal },
  )
  measure()
  return {
    go: (to: number) => {
      touch()
      const from = Math.round(position.get())
      settle(from + offsetOf(to, from))
    },
    stop: () => {
      abort.abort()
      observer.disconnect()
      watcher.disconnect()
      clearInterval(timer)
      clearTimeout(idle)
      position.stop()
    },
  }
}

export function preview(
  list: HTMLElement,
  { selector = "[data-preview-item]" }: { selector?: string } = {},
): Stop {
  const card = pick(list, "[data-preview-card]")
  if (!card) return () => {}
  const items = pickAll(list, selector)
  const pictures = Array.from(card.children) as HTMLElement[]
  const abort = new AbortController()
  const { signal } = abort
  const chase = { stiffness: 210, damping: 27 }
  let open = false
  let point = { x: 0, y: 0 }

  const place = () => {
    const lean = isCalm() ? 0 : clamp((x.target() - x.get()) / 28, -7, 7)
    card.style.translate = `${x.get().toFixed(2)}px ${y.get().toFixed(2)}px`
    card.style.rotate = `${lean.toFixed(2)}deg`
  }
  const x = spring(0, () => place(), chase)
  const y = spring(0, () => place(), chase)
  const roll = spring(
    0,
    (value) =>
      pictures.forEach((picture, index) => {
        picture.style.translate = `0 ${((index - value) * 100).toFixed(2)}%`
      }),
    { stiffness: 190, damping: 27 },
  )
  const shown = spring(
    0,
    (value) => {
      const amount = clamp(value)
      card.style.clipPath =
        amount > 0.999
          ? "none"
          : `inset(${((1 - amount) * 50).toFixed(2)}% 0% round var(--morph-preview-radius, 14px))`
      card.style.visibility = amount > 0.002 ? "visible" : "hidden"
    },
    feel(0.45),
  )

  const aim = (instant: boolean) => {
    const outer = list.getBoundingClientRect()
    const half = card.offsetWidth / 2
    const nextX =
      clamp(point.x - outer.left, half, Math.max(half, outer.width - half)) -
      half
    const nextY = point.y - outer.top - card.offsetHeight / 2
    if (instant) {
      x.jump(nextX)
      y.jump(nextY)
    } else {
      x.set(nextX)
      y.set(nextY)
    }
  }
  const show = (item: HTMLElement) => {
    const index = items.indexOf(item)
    if (index < 0 || !pictures[index]) return
    items.forEach((other) =>
      other.toggleAttribute("data-preview-on", other === item),
    )
    if (open) roll.set(index)
    else roll.jump(index)
    aim(!open && shown.get() < 0.05)
    open = true
    shown.set(1)
  }
  const hide = () => {
    open = false
    items.forEach((item) => item.removeAttribute("data-preview-on"))
    shown.set(0)
  }
  const itemAt = (event: Event) =>
    (event.target as HTMLElement).closest<HTMLElement>(selector)

  list.classList.add("morph-preview")
  card.setAttribute("aria-hidden", "true")
  shown.jump(0)
  roll.jump(0)
  list.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return
      point = { x: event.clientX, y: event.clientY }
      const item = itemAt(event)
      if (item && !item.hasAttribute("data-preview-on")) show(item)
      else if (open) aim(false)
    },
    { signal },
  )
  list.addEventListener(
    "pointerover",
    (event) => {
      if (event.pointerType !== "mouse") return
      point = { x: event.clientX, y: event.clientY }
      const item = itemAt(event)
      if (item) show(item)
    },
    { signal },
  )
  list.addEventListener("pointerleave", hide, { signal })
  list.addEventListener(
    "focusin",
    (event) => {
      const item = itemAt(event)
      if (!item || !(event.target as HTMLElement).matches(":focus-visible")) {
        return
      }
      const box = item.getBoundingClientRect()
      point = { x: box.right, y: box.top + box.height / 2 }
      show(item)
    },
    { signal },
  )
  list.addEventListener(
    "focusout",
    (event) => {
      if (!list.contains(event.relatedTarget as Node | null)) hide()
    },
    { signal },
  )
  window.addEventListener("scroll", () => open && aim(false), {
    signal,
    passive: true,
  })
  return () => {
    abort.abort()
    ;[x, y, roll, shown].forEach((value) => value.stop())
    items.forEach((item) => item.removeAttribute("data-preview-on"))
    list.classList.remove("morph-preview")
    card.removeAttribute("style")
    pictures.forEach((picture) => picture.style.removeProperty("translate"))
  }
}
