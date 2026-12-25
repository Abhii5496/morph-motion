"use client"

import {
  Children,
  isValidElement,
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react"
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react"
import { between, mix, smooth, staggered } from "../core/engine"
import {
  useAppear,
  useCalm,
  useMediaQuery,
  usePageEnding,
  type AppearOptions,
} from "./appear"

const visibleAt = (phase: number) => 1 - Math.abs(phase)

export function Rise({
  children,
  className,
  lag = 0,
  distance = 36,
  scale = false,
  target,
  ...options
}: AppearOptions & {
  children: ReactNode
  className?: string
  lag?: number
  distance?: number
  scale?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const calm = useCalm()
  const phase = useAppear(
    target ?? ref,
    scale ? { exit: [0.25, 0], ...options } : options,
  )
  const opacity = useTransform(phase, (value) =>
    visibleAt(staggered(value, lag)),
  )
  const y = useTransform(phase, (value) =>
    calm ? 0 : -staggered(value, lag) * distance,
  )
  const size = useTransform(phase, (value) =>
    calm || !scale ? 1 : 1 - 0.05 * Math.abs(staggered(value, lag)),
  )

  return (
    <motion.div
      ref={ref}
      style={{ opacity, y, scale: size }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function Drift({
  children,
  className,
  x = 0,
  y = 0,
  rotate = 0,
  shrink = 0,
  lag = 0,
  enter,
  exit,
}: {
  children: ReactNode
  className?: string
  x?: number
  y?: number
  rotate?: number
  shrink?: number
  lag?: number
  enter?: [number, number]
  exit?: [number, number]
}) {
  const ref = useRef<HTMLDivElement>(null)
  const calm = useCalm()
  const phase = useAppear(ref, { enter, exit })
  const shift = useTransform(phase, (value) => staggered(value, lag))
  const opacity = useTransform(shift, (value) => 1 - Math.abs(value))
  const moveX = useTransform(shift, (value) => (calm ? 0 : Math.abs(value) * x))
  const moveY = useTransform(shift, (value) => (calm ? 0 : -value * y))
  const turn = useTransform(shift, (value) => (calm ? 0 : -value * rotate))
  const scale = useTransform(shift, (value) =>
    calm ? 1 : 1 - Math.abs(value) * shrink,
  )

  return (
    <motion.div
      ref={ref}
      style={{ opacity, x: moveX, y: moveY, rotate: turn, scale }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function DriftPhoto({
  children,
  className,
  x = 0,
  y = 0,
  rotate = 0,
  shrink = 0,
  zoom = 0.3,
  gather,
  enter = [0.98, 0.55],
  exit = [0.42, 0.08],
}: {
  children: ReactNode
  className?: string
  x?: number
  y?: number
  rotate?: number
  shrink?: number
  zoom?: number
  gather?: MotionValue<number>
  enter?: [number, number]
  exit?: [number, number]
}) {
  const ref = useRef<HTMLDivElement>(null)
  const calm = useCalm()
  const phase = useAppear(ref, { enter, exit })
  const away = useTransform(phase, (value) => Math.abs(staggered(value, 0)))
  const apart = useTransform(() =>
    calm ? 0 : Math.max(away.get(), gather?.get() ?? 0),
  )
  const opacity = useTransform(away, (value) =>
    calm ? 1 - value : 1 - smooth(between(value, 0.45, 1)),
  )
  const moveX = useTransform(apart, (value) => `${(value * x).toFixed(3)}%`)
  const moveY = useTransform(apart, (value) => `${(value * y).toFixed(3)}%`)
  const turn = useTransform(apart, (value) => value * rotate)
  const scale = useTransform(apart, (value) => 1 - value * shrink)
  const inner = useTransform(apart, (value) => 1 + value * zoom)

  return (
    <motion.div
      ref={ref}
      data-photo
      style={{ opacity, x: moveX, y: moveY, rotate: turn, scale }}
      className={className}
    >
      <motion.div style={{ scale: inner, position: "absolute", inset: 0 }}>
        {children}
      </motion.div>
    </motion.div>
  )
}

function Word({
  children,
  phase,
  lag,
  graphic,
}: {
  children: ReactNode
  phase: MotionValue<number>
  lag: number
  graphic: boolean
}) {
  const calm = useCalm()
  const opacity = useTransform(phase, (value) =>
    visibleAt(staggered(value, lag)),
  )
  const y = useTransform(phase, (value) =>
    calm ? "0em" : `${(-staggered(value, lag) * 0.7).toFixed(4)}em`,
  )

  return (
    <motion.span
      style={{
        opacity,
        y,
        display: "inline-block",
        verticalAlign: graphic ? "middle" : undefined,
      }}
    >
      {children}
    </motion.span>
  )
}

const isBreak = (piece: ReactNode) =>
  isValidElement(piece) && piece.type === "br"

function splitWords(children: ReactNode) {
  const merged: ReactNode[] = []
  Children.toArray(children).forEach((child) => {
    const last = merged.length - 1
    const isText = typeof child === "string" || typeof child === "number"
    if (isText && typeof merged[last] === "string") {
      merged[last] = `${merged[last]}${child}`
    } else {
      merged.push(isText ? String(child) : child)
    }
  })
  return merged.flatMap((part) =>
    typeof part === "string"
      ? part.split(/(\s+)/).filter((piece) => piece !== "")
      : [part],
  )
}

export function SplitText({
  as,
  children,
  className,
  id,
  target,
  ...options
}: AppearOptions & {
  as: "h1" | "h2" | "h3" | "p" | "span"
  children: ReactNode
  className?: string
  id?: string
}) {
  const ref = useRef<HTMLHeadingElement>(null)
  const phase = useAppear(target ?? ref, options)
  const Tag = as as "h2"
  const pieces = splitWords(children)
  const last = Math.max(1, pieces.length - 1)

  return (
    <Tag ref={ref} id={id} className={className}>
      {pieces.map((piece, index) =>
        typeof piece === "string" && piece.trim() === "" ? (
          " "
        ) : isBreak(piece) ? (
          piece
        ) : (
          <Word
            key={index}
            phase={phase}
            lag={(index / last) * 0.55}
            graphic={typeof piece !== "string"}
          >
            {piece}
          </Word>
        ),
      )}
    </Tag>
  )
}

type Sides = [number, number, number, number]

export function MorphPanel({
  children,
  className,
  style,
  from = [34, 38, 34, 38],
  radius = 35,
  startRadius = 260,
  onLoad = false,
  delay = 0,
  enter = [1, 0.5],
  exit = [0.3, 0.02],
}: {
  children?: ReactNode
  className?: string
  style?: CSSProperties
  from?: Sides
  radius?: number
  startRadius?: number
  onLoad?: boolean
  delay?: number
  enter?: [number, number]
  exit?: [number, number]
}) {
  const ref = useRef<HTMLDivElement>(null)
  const calm = useCalm()
  const phase = useAppear(ref, { enter, exit, onLoad, delay })
  const clipPath = useTransform(phase, (value) => {
    const amount = smooth(Math.abs(value))
    if (calm || amount < 0.001) return "none"
    const sides = from.map((side) => `${(side * amount).toFixed(3)}%`)
    return `inset(${sides.join(" ")} round ${mix(radius, startRadius, Math.sqrt(amount)).toFixed(1)}px)`
  })
  const opacity = useTransform(phase, (value) =>
    calm ? 1 - Math.abs(value) : 1,
  )

  return (
    <motion.div
      ref={ref}
           style={{ ...style, clipPath, opacity }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function Deal({
  children,
  index,
  count,
  className,
}: {
  children: ReactNode
  index: number
  count: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const calm = useCalm()
  const wide = useMediaQuery("(min-width: 768px)")
  const phase = useAppear(ref, { enter: [1, 0.6], exit: [0.32, 0.04] })
  const away = useTransform(phase, (value) =>
    Math.abs(staggered(value, index * 0.08)),
  )
  const middle = (count - 1) / 2
  const reach = wide ? (middle - index) * 104 : index % 2 ? 14 : -14
  const x = useTransform(away, (value) => (calm ? "0%" : `${value * reach}%`))
  const y = useTransform(phase, (value) => (calm ? 0 : -value * 60))
  const rotate = useTransform(away, (value) =>
    calm ? 0 : value * (wide ? (index - middle) * 9 : index % 2 ? 4 : -4),
  )
  const scale = useTransform(away, (value) => (calm ? 1 : 1 - value * 0.14))
  const opacity = useTransform(away, (value) => 1 - smooth(value))

  return (
    <motion.div
      ref={ref}
      style={{ x, y, rotate, scale, opacity }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
const GAP = 0.24
const INLINE: CSSProperties = {
  display: "inline-flex",
  verticalAlign: "middle",
  translate: "0 -0.05em",
}
const STACK: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "0.06em",
  width: "1em",
}

const gapAt = (spread: number) =>
  `${(smooth(between(spread, 0, 0.5)) * GAP).toFixed(4)}em`

function useGrowth(ref: RefObject<HTMLElement | null>) {
  const calm = useCalm()
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.86", "start 0.36"],
  })
  const ending = usePageEnding()
  const reached = useTransform(() =>
    Math.max(scrollYProgress.get(), ending()),
  )
  const eased = useSpring(reached, { stiffness: 170, damping: 28 })
  return useTransform(eased, (value) => (calm ? 1 : value))
}

function useNaturalWidth(ref: RefObject<HTMLElement | null>) {
  const width = useMotionValue<number | null>(null)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => width.set(element.offsetWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, width])
  return width
}

export function GrowingPill({
  children,
  className,
  radius,
}: {
  children: ReactNode
  className: string
  radius: number
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const contentRef = useRef<HTMLSpanElement>(null)
  const growth = useGrowth(ref)
  const natural = useNaturalWidth(contentRef)
  const spread = useTransform(growth, (value) =>
    smooth(between(value, 0.05, 0.95)),
  )
  const width = useTransform(() => {
    const amount = spread.get()
    const full = natural.get()
    return full === null ? "auto" : `${(full * amount).toFixed(2)}px`
  })
  const gap = useTransform(spread, gapAt)
  const clipPath = useTransform(growth, (value) => {
    const cut = 50 * (1 - smooth(between(value, 0, 0.45)))
    return `inset(${cut.toFixed(3)}% 0% round ${radius}px)`
  })
  const words = useTransform(growth, (value) =>
    smooth(between(value, 0.55, 0.95)),
  )

  return (
    <span
      ref={ref}
      aria-hidden
      style={INLINE}
    >
      <motion.span
        style={{ width: gap, flex: "none" }}
      />
      <motion.span
        data-grow="pill"
        style={{
          width,
          clipPath,
          display: "flex",
          flex: "none",
          justifyContent: "center",
          overflow: "hidden",
        }}
        className={className}
      >
        <motion.span
          ref={contentRef}
          style={{
            opacity: words,
            display: "flex",
            flex: "none",
            alignItems: "center",
            gap: "0.5em",
            width: "max-content",
            padding: "0.6em 1em",
            fontSize: "max(12px, 0.2em)",
            lineHeight: 1,
            letterSpacing: "normal",
            whiteSpace: "nowrap",
          }}
        >
          {children}
        </motion.span>
      </motion.span>
    </span>
  )
}

const barAmount = (growth: number, index: number) =>
  smooth(between(growth, 0.05 + index * 0.13, 0.69 + index * 0.13))

function Bar({
  color,
  share,
  growth,
  index,
}: {
  color: string
  share: number
  growth: MotionValue<number>
  index: number
}) {
  const clipPath = useTransform(growth, (value) => {
    const cut = 100 * (1 - barAmount(value, index))
    return `inset(0% ${cut.toFixed(3)}% 0% 0% round 999px)`
  })
  return (
    <motion.span
      data-grow="bar"
      style={{
        clipPath,
        display: "block",
        width: `${share * 100}%`,
        height: "0.16em",
        borderRadius: 999,
        backgroundColor: color,
      }}
    />
  )
}

export function GrowingBars({
  bars,
}: {
  bars: { color: string; share: number }[]
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const stackRef = useRef<HTMLSpanElement>(null)
  const growth = useGrowth(ref)
  const natural = useNaturalWidth(stackRef)
  const spread = useTransform(growth, (value) =>
    Math.max(...bars.map((bar, index) => bar.share * barAmount(value, index))),
  )
  const width = useTransform(() => {
    const amount = spread.get()
    const full = natural.get()
    return full === null ? "auto" : `${(full * amount).toFixed(2)}px`
  })
  const gap = useTransform(spread, gapAt)

  return (
    <span
      ref={ref}
      aria-hidden
      style={INLINE}
    >
      <motion.span style={{ width: gap, flex: "none" }} />
      <motion.span data-grow="bars" style={{ width, display: "block" }}>
        <span ref={stackRef} style={STACK}>
          {bars.map((bar, index) => (
            <Bar key={bar.color} {...bar} growth={growth} index={index} />
          ))}
        </span>
      </motion.span>
    </span>
  )
}

export function WidenPanel({
  children,
  className,
  style,
  side = [20, 10],
  radius = [35, 22],
  until = 0.4,
}: {
  children: ReactNode
  className?: string
  style?: CSSProperties
  side?: [number, number]
  radius?: [number, number]
  until?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const calm = useCalm()
  const wide = useMediaQuery("(min-width: 1024px)")
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", `start ${until}`],
  })
  const ending = usePageEnding()
  const clipPath = useTransform(() => {
    const left = calm
      ? 0
      : 1 - Math.max(scrollYProgress.get(), ending())
    const at = wide ? 0 : 1
    return left < 0.001
      ? "none"
      : `inset(${(side[at] * left).toFixed(2)}px round ${(radius[at] * left).toFixed(2)}px)`
  })

  return (
    <motion.div ref={ref} style={{ ...style, clipPath }} className={className}>
      {children}
    </motion.div>
  )
}

export function FlyIn({
  children,
  index,
  className,
}: {
  children: ReactNode
  index: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const calm = useCalm()
  const left = index % 2 === 0
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 1.34", left ? "start 0.72" : "start 0.68"],
  })
  const ending = usePageEnding()
  const reached = useTransform(() =>
    Math.max(scrollYProgress.get(), ending()),
  )
  const eased = useSpring(reached, {
    stiffness: 260,
    damping: 36,
    mass: 0.5,
  })
  const remaining = useTransform(eased, (value) =>
    calm ? 0 : Math.pow(1.6 * Math.max(0, 1 - value), 2),
  )
  const x = useTransform(
    remaining,
    (value) => `${((left ? -26 : 26) * value).toFixed(3)}vw`,
  )
  const y = useTransform(
    remaining,
    (value) => `${(-34 * Math.min(1.2, value)).toFixed(3)}vh`,
  )

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ x, y, height: "100%" }}>{children}</motion.div>
    </div>
  )
}

export function FlowingWords({
  text,
  delay = 0,
  step = 0.03,
}: {
  text: string
  delay?: number
  step?: number
}) {
  const calm = useCalm()
  return text.split(/\s+/).map((word, index) => (
    <span key={`${index}-${word}`}>
      {calm ? (
        <span style={{ display: "inline-block" }}>{word}</span>
      ) : (
        <motion.span
          initial={{ opacity: 0, y: "0.7em" }}
          animate={{ opacity: 1, y: "0em" }}
          transition={{
            type: "spring",
            bounce: 0,
            duration: 0.7,
            delay: delay + index * step,
          }}
          style={{ display: "inline-block" }}
        >
          {word}
        </motion.span>
      )}{" "}
    </span>
  ))
}
