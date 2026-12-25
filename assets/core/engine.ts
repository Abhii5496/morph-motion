export type Pair = [number, number]
export type Feel = { stiffness: number; damping: number }
export type Stop = () => void

export const clamp = (value: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, value))
export const between = (value: number, start: number, end: number) =>
  end === start ? (value >= end ? 1 : 0) : clamp((value - start) / (end - start))
export const mix = (from: number, to: number, amount: number) =>
  from + (to - from) * amount
export const smooth = (value: number) => value * value * (3 - 2 * value)
export const smoother = (value: number) =>
  value * value * value * (value * (value * 6 - 15) + 10)
export const wrap = (value: number, size: number) =>
  ((value % size) + size) % size

export function staggered(phase: number, lag: number) {
  const shift = (amount: number) =>
    smooth(clamp((amount - lag) / Math.max(0.0001, 1 - lag)))
  return phase < 0 ? shift(1 + phase) - 1 : shift(phase)
}

export function feel(duration: number, bounce = 0): Feel {
  const root = (2 * Math.PI) / (1.2 * duration)
  return { stiffness: root * root, damping: 2 * (1 - bounce) * root }
}

const RESPECT = "morph-respect-motion"
const calmListeners = new Set<() => void>()
const calmQuery = () =>
  typeof window === "undefined"
    ? null
    : window.matchMedia("(prefers-reduced-motion: reduce)")

export const isCalm = () =>
  typeof document !== "undefined" &&
  document.documentElement.classList.contains(RESPECT) &&
  (calmQuery()?.matches ?? false)

export function respectReducedMotion(on = true) {
  if (typeof document === "undefined") return
  const { classList } = document.documentElement
  if (classList.contains(RESPECT) === on) return
  classList.toggle(RESPECT, on)
  Array.from(calmListeners).forEach((change) => change())
}

export function onCalmChange(change: () => void): Stop {
  const query = calmQuery()
  const listener = () => change()
  calmListeners.add(listener)
  query?.addEventListener("change", listener)
  return () => {
    calmListeners.delete(listener)
    query?.removeEventListener("change", listener)
  }
}

type Tick = (seconds: number) => void
const ticks = new Set<Tick>()
let frame = 0
let last = 0

function loop(now: number) {
  const seconds = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
  last = now
  ticks.forEach((tick) => tick(seconds))
  frame = ticks.size ? requestAnimationFrame(loop) : 0
}

export function onTick(tick: Tick): Stop {
  ticks.add(tick)
  if (!frame) {
    last = performance.now()
    frame = requestAnimationFrame(loop)
  }
  return () => {
    ticks.delete(tick)
  }
}

export type Spring = {
  get: () => number
  target: () => number
  set: (to: number, velocity?: number, feel?: Feel) => void
  jump: (to: number) => void
  stop: Stop
}

export function spring(
  initial: number,
  change: (value: number) => void,
  settings: Feel = { stiffness: 250, damping: 32 },
  rest?: () => void,
): Spring {
  let value = initial
  let goal = initial
  let speed = 0
  let current = settings
  let running: Stop | null = null

  const stop = () => {
    running?.()
    running = null
  }
  const tick = (seconds: number) => {
    const steps = Math.ceil(seconds / 0.004)
    const slice = seconds / steps
    for (let step = 0; step < steps; step++) {
      speed +=
        ((goal - value) * current.stiffness - speed * current.damping) * slice
      value += speed * slice
    }
    const settled = Math.abs(goal - value) < 0.0004 && Math.abs(speed) < 0.004
    if (settled) {
      value = goal
      speed = 0
      stop()
    }
    change(value)
    if (settled) rest?.()
  }

  return {
    get: () => value,
    target: () => goal,
    set: (to, velocity, next) => {
      goal = to
      if (next) current = next
      if (velocity !== undefined) speed = velocity
      if (isCalm()) {
        stop()
        value = to
        speed = 0
        change(value)
        rest?.()
        return
      }
      if (!running) running = onTick(tick)
    },
    jump: (to) => {
      stop()
      value = to
      goal = to
      speed = 0
      change(value)
    },
    stop,
  }
}

export type Box = { left: number; top: number; width: number; height: number }

export function boxWithin(
  element: HTMLElement,
  ancestor: HTMLElement | null = null,
): Box {
  let left = 0
  let top = 0
  let node: HTMLElement | null = element
  while (node && node !== ancestor) {
    left += node.offsetLeft
    top += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return {
    left,
    top,
    width: element.offsetWidth,
    height: element.offsetHeight,
  }
}

export function watchLayout(measure: () => void, update: () => void): Stop {
  const both = () => {
    measure()
    update()
  }
  both()
  const observer = new ResizeObserver(both)
  observer.observe(document.documentElement)
  if (document.body) observer.observe(document.body)
  window.addEventListener("resize", both)
  window.addEventListener("scroll", update, { passive: true })
  return () => {
    observer.disconnect()
    window.removeEventListener("resize", both)
    window.removeEventListener("scroll", update)
  }
}

export const inset = (sides: number[], unit: string, radius: number) =>
  `inset(${sides.map((side) => `${side.toFixed(3)}${unit}`).join(" ")} round ${radius.toFixed(1)}px)`

export const pick = <T extends HTMLElement = HTMLElement>(
  root: ParentNode,
  selector: string,
) => root.querySelector<T>(selector)

export const pickAll = <T extends HTMLElement = HTMLElement>(
  root: ParentNode,
  selector: string,
) => Array.from(root.querySelectorAll<T>(selector))
