"use client"

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ElementType,
  type ReactNode,
} from "react"
import { start, type Motion } from "../core/effects"
import { isCalm, type Stop } from "../core/engine"
import { tear, type TearOptions } from "../core/tear"
import { GateContext, useGate, type Gate } from "./appear"

type Mounted = Stop | { stop: Stop }

export function useScene<T extends HTMLElement = HTMLDivElement>(
  mount: (element: T) => Mounted,
) {
  const ref = useRef<T>(null)
  const mountRef = useRef(mount)
  useEffect(() => {
    if (!ref.current) return
    const mounted = mountRef.current(ref.current)
    return typeof mounted === "function" ? mounted : mounted.stop
  }, [])
  return ref
}

const useEarlyEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect

let played = false

export function TearGate({
  children,
  once = false,
  colors,
  pace,
  skipLabel,
}: Pick<TearOptions, "colors" | "pace" | "skipLabel"> & {
  children: ReactNode
  once?: boolean
}) {
  const cover = useRef<HTMLDivElement>(null)
  const options = useRef({ colors, pace, skipLabel })
  const [gate, setGate] = useState<Gate>("covered")

  useEarlyEffect(() => {
    const seen = () => {
      try {
        return once && sessionStorage.getItem("morph-tear") === "1"
      } catch {
        return false
      }
    }
    if (!cover.current || played || isCalm() || location.hash || seen()) {
      setGate("done")
      return
    }
    window.scrollTo(0, 0)
    return tear(cover.current, {
      ...options.current,
      onOpening: () => setGate("opening"),
      onDone: () => {
        played = true
        try {
          if (once) sessionStorage.setItem("morph-tear", "1")
        } catch {}
        setGate("done")
      },
    })
  }, [once])

  return (
    <GateContext.Provider value={gate}>
      <div ref={cover} className="morph-tear" hidden={gate === "done"} />
      {children}
    </GateContext.Provider>
  )
}

export function MorphText({
  effect,
  text,
  as: Tag = "span",
  className,
  options,
}: {
  effect: "letters" | "decode" | "lines" | "read" | "count" | "type"
  text: string
  as?: ElementType
  className?: string
  options?: Record<`data-${string}`, string | number>
}) {
  const ref = useRef<HTMLElement>(null)
  const motion = useRef<Motion | null>(null)
  const waiting = useGate() === "covered"
  const waitingRef = useRef(waiting)
  useEarlyEffect(() => {
    if (!ref.current) return
    const running = start(ref.current, { hold: waitingRef.current })
    motion.current = running
    return () => running.stop()
  }, [effect, text])
  useEffect(() => {
    waitingRef.current = waiting
    if (!waiting) motion.current?.release()
  }, [waiting])
  return (
    <Tag
      key={`${effect} ${text}`}
      ref={ref}
      data-morph={effect}
      className={className}
      {...options}
    >
      {text}
    </Tag>
  )
}
