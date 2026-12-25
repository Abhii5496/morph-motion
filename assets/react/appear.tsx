"use client"

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react"
import {
  animate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react"
import { between, isCalm, onCalmChange } from "../core/engine"

const movingOnServer = () => false

export const useCalm = () =>
  useSyncExternalStore(onCalmChange, isCalm, movingOnServer)

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(true)

  useEffect(() => {
    const mq = window.matchMedia(query)
    const update = () => setMatches(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [query])

  return matches
}

export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return

    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const keepFromPage = (event: WheelEvent) => event.stopPropagation()
    document.addEventListener("wheel", keepFromPage, true)

    return () => {
      document.body.style.overflow = previous
      document.removeEventListener("wheel", keepFromPage, true)
    }
  }, [active])
}

export type Gate = "covered" | "opening" | "done"

export const GateContext = createContext<Gate>("done")

export const useGate = () => useContext(GateContext)

const ScrollAreaContext = createContext<{
  area: RefObject<HTMLElement | null>
  ending: MotionValue<number>
} | null>(null)

export function ScrollArea({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLElement | null>(null)
  const ending = useMotionValue(0)
  const value = useMemo(() => ({ area, ending }), [ending])

  useLayoutEffect(() => {
    let node = ref.current?.parentElement ?? null
    while (node && !/auto|scroll/.test(getComputedStyle(node).overflowY)) {
      node = node.parentElement
    }
    area.current = node ?? document.documentElement
  }, [])

  useEffect(() => {
    const scroller = area.current
    const content = ref.current
    if (!scroller || !content) return
    const update = () => {
      const left =
        scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop
      ending.set(1 - between(left, 0, 200))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(scroller)
    observer.observe(content)
    scroller.addEventListener("scroll", update, { passive: true })
    return () => {
      observer.disconnect()
      scroller.removeEventListener("scroll", update)
    }
  }, [ending])

  return (
    <ScrollAreaContext.Provider value={value}>
      <div ref={ref} className={className}>
        {children}
      </div>
    </ScrollAreaContext.Provider>
  )
}

export type AppearOptions = {
  target?: RefObject<HTMLElement | null>
  enter?: [number, number]
  exit?: [number, number]
  onLoad?: boolean
  delay?: number
}

const endingAt = (scrolled: number, progress: number) =>
  progress > 0 ? 1 - between(scrolled / progress - scrolled, 0, 200) : 0

export function usePageEnding() {
  const page = useScroll()
  return () => endingAt(page.scrollY.get(), page.scrollYProgress.get())
}

export function useAppear(
  target: RefObject<HTMLElement | null>,
  {
    enter = [0.98, 0.72],
    exit = [0.12, 0],
    onLoad = false,
    delay = 0,
  }: AppearOptions = {},
) {
  const scrollArea = useContext(ScrollAreaContext)
  const { scrollYProgress } = useScroll({
    container: scrollArea?.area,
    target,
    offset: [
      `start ${enter[0]}`,
      `start ${enter[1]}`,
      `end ${exit[0]}`,
      `end ${exit[1]}`,
    ],
  })
  const page = useScroll()
  const ending = usePageEnding()
  const eased = useSpring(scrollYProgress, { stiffness: 250, damping: 32 })
  const arrival = useMotionValue(onLoad ? 0 : 1)
  const waiting = useGate() === "covered"

  useEffect(() => {
    if (!onLoad || waiting) return
    const controls = animate(arrival, 1, {
      type: "spring",
      bounce: 0,
      duration: 1,
      delay,
    })
    return () => controls.stop()
  }, [arrival, delay, onLoad, waiting])

  return useTransform(() => {
    const value = eased.get()
    const moved = scrollArea ? 1 : between(page.scrollY.get(), 0, 120)
    const leaving = between(value, 2 / 3, 1) * moved
    if (leaving > 0) return leaving
    const entered = Math.max(
      between(value, 0, 1 / 3),
      scrollArea ? scrollArea.ending.get() : ending(),
    )
    return Math.min(entered, arrival.get()) - 1
  })
}

