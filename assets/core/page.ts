import {
  boxWithin,
  clamp,
  isCalm,
  pickAll,
  spring,
  watchLayout,
  type Stop,
} from "./engine"

const POINTS = 14

export function bowedShape(value: number, amount: number) {
  const depth = Math.abs(value) * amount * 100
  const down = value > 0
  const top: string[] = []
  const bottom: string[] = []
  for (let index = 0; index <= POINTS; index++) {
    const along = index / POINTS
    const middle = 4 * along * (1 - along)
    const x = (along * 100).toFixed(2)
    top.push(`${x}% ${(depth * (down ? middle : 1 - middle)).toFixed(3)}%`)
    bottom.unshift(
      `${x}% ${(100 - depth * (down ? 1 - middle : middle)).toFixed(3)}%`,
    )
  }
  return `polygon(${[...top, ...bottom].join(", ")})`
}

export function bend(
  element: HTMLElement,
  { amount = 0.08, zoom = 0.05 }: { amount?: number; zoom?: number } = {},
): Stop {
  const inner = element.firstElementChild as HTMLElement | null
  let near = false
  let lastTop = window.scrollY
  let lastTime = performance.now()
  let timer: ReturnType<typeof setTimeout> | undefined
  const value = spring(
    0,
    (now) => {
      element.style.clipPath =
        Math.abs(now) < 0.002 ? "none" : bowedShape(clamp(now, -1, 1), amount)
      if (inner) inner.style.scale = String(1 + Math.abs(now) * zoom)
    },
    { stiffness: 130, damping: 22 },
  )
  const scroll = () => {
    const top = window.scrollY
    const time = performance.now()
    const speed = (top - lastTop) / clamp(time - lastTime, 16, 100)
    lastTop = top
    lastTime = time
    if (!near || isCalm()) return
    value.set(clamp(speed / 3, -1, 1))
    clearTimeout(timer)
    timer = setTimeout(() => value.set(0), 90)
  }
  const observer = new IntersectionObserver(
    (entries) => {
      near = entries[entries.length - 1].isIntersecting
      if (!near) value.jump(0)
    },
    { rootMargin: "10%" },
  )
  observer.observe(element)
  window.addEventListener("scroll", scroll, { passive: true })
  return () => {
    observer.disconnect()
    window.removeEventListener("scroll", scroll)
    clearTimeout(timer)
    value.jump(0)
    element.style.clipPath = ""
    if (inner) inner.style.scale = ""
  }
}

export function tint(root: ParentNode = document): Stop {
  const sections = pickAll(root, "[data-tint]")
  const page = document.documentElement
  let areas: { from: number; to: number; paper: string; ink: string }[] = []
  let shown = -1
  const measure = () => {
    areas = sections.map((section) => {
      const { top, height } = boxWithin(section)
      return {
        from: top,
        to: top + height,
        paper: section.dataset.tint ?? "",
        ink: section.dataset.tintInk ?? "",
      }
    })
    shown = -2
  }
  const update = () => {
    const line = window.scrollY + window.innerHeight * 0.55
    const next = areas.findIndex(({ from, to }) => line >= from && line < to)
    if (next === shown) return
    shown = next
    page.style.backgroundColor = areas[next]?.paper ?? ""
    page.style.color = areas[next]?.ink ?? ""
  }
  const unwatch = watchLayout(measure, update)
  const timer = requestAnimationFrame(() => page.classList.add("morph-tint"))
  return () => {
    unwatch()
    cancelAnimationFrame(timer)
    page.classList.remove("morph-tint")
    page.style.backgroundColor = ""
    page.style.color = ""
  }
}

export async function swap(update: () => void | Promise<void>) {
  if (isCalm() || typeof document.startViewTransition !== "function") {
    await update()
    return
  }
  const transition = document.startViewTransition(update)
  transition.ready.catch(() => {})
  await transition.updateCallbackDone
}
