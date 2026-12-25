"use client"

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type SyntheticEvent,
} from "react"
import { AnimatePresence, motion } from "motion/react"
import { useCalm, useScrollLock } from "./appear"

const BARS = [
  { closed: { y: -6, rotate: 0 }, open: { y: 0, rotate: 45 } },
  { closed: { y: 0, rotate: 0 }, open: { y: 0, rotate: -45 } },
  { closed: { y: 6, rotate: 0 }, open: { y: 0, rotate: -45 } },
]

type Mark = { top: number; bottom: number; down: boolean }

export function useFlowMarker() {
  const listRef = useRef<HTMLDivElement>(null)
  const [marker, setMarker] = useState<Mark | null>(null)
  const mark = (event: SyntheticEvent<HTMLElement>) => {
    const list = listRef.current
    if (!list) return
    const outer = list.getBoundingClientRect()
    const inner = event.currentTarget.getBoundingClientRect()
    const top = inner.top - outer.top
    const bottom = outer.bottom - inner.bottom
    setMarker((last) => ({ top, bottom, down: last ? top > last.top : true }))
  }
  return {
    listRef,
    marker,
    clear: () => setMarker(null),
    itemProps: { onPointerEnter: mark, onPointerDown: mark, onFocus: mark },
  }
}

export function FlowMarker({
  marker,
  className,
  style,
}: {
  marker: Mark | null
  className?: string
  style?: CSSProperties
}) {
  const calm = useCalm()
  const lead = calm
    ? { duration: 0 }
    : ({ type: "spring", stiffness: 520, damping: 34 } as const)
  const trail = calm
    ? { duration: 0 }
    : ({ type: "spring", stiffness: 210, damping: 24 } as const)
  return (
    <AnimatePresence>
      {marker && (
        <motion.span
          aria-hidden
          initial={{
            opacity: 0,
            scale: 0.92,
            top: marker.top,
            bottom: marker.bottom,
          }}
          animate={{
            opacity: 1,
            scale: 1,
            top: marker.top,
            bottom: marker.bottom,
          }}
          exit={{ opacity: 0, scale: 0.92 }}
          transition={{
            default: lead,
            top: marker.down ? trail : lead,
            bottom: marker.down ? lead : trail,
          }}
          className={className}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            borderRadius: 16,
            background: "var(--morph-soft)",
            ...style,
          }}
        />
      )}
    </AnimatePresence>
  )
}

export function MorphMenu({
  links,
  renderLink,
}: {
  links: { href: string; label: string }[]
  renderLink?: (
    link: { href: string; label: string },
    props: Record<string, unknown>,
  ) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const calm = useCalm()
  const { listRef, marker, clear, itemProps } = useFlowMarker()
  const spring = calm
    ? { duration: 0 }
    : ({ type: "spring", bounce: 0.22, duration: 0.55 } as const)
  useScrollLock(open)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open])

  const close = () => {
    setOpen(false)
    clear()
  }

  return (
    <div
      ref={rootRef}
      style={{ position: "relative", width: 44, height: 44 }}
      onBlur={(event) => {
        const next = event.relatedTarget
        if (next && !rootRef.current?.contains(next)) close()
      }}
    >
      <AnimatePresence>
        {open && (
          <motion.div
            aria-hidden
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: calm ? 0 : 0.25 }}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgb(8 29 31 / 0.35)",
              backdropFilter: "blur(3px)",
            }}
          />
        )}
      </AnimatePresence>
      <motion.div
        initial={false}
        animate={{
          width: open ? "min(340px, calc(100vw - 32px))" : "44px",
          height: open ? "auto" : 44,
          borderRadius: open ? 28 : 22,
          top: open ? -8 : 0,
          right: open ? -8 : 0,
        }}
        transition={spring}
        style={{
          position: "absolute",
          overflow: "hidden",
          background: open ? "var(--morph-paper)" : "var(--morph-soft)",
          boxShadow: open ? "0 25px 50px rgb(0 0 0 / 0.25)" : "none",
        }}
      >
        <AnimatePresence initial={false}>
          {open && (
            <motion.nav
              id={menuId}
              aria-label="Menu"
              initial="hidden"
              animate="shown"
              exit={{ opacity: 0, transition: { duration: calm ? 0 : 0.12 } }}
              variants={{
                shown: {
                  transition: {
                    delayChildren: calm ? 0 : 0.12,
                    staggerChildren: calm ? 0 : 0.045,
                  },
                },
              }}
              style={{
                boxSizing: "border-box",
                width: "min(340px, calc(100vw - 32px))",
                maxHeight: "calc(100dvh - 32px)",
                overflowY: "auto",
                padding: "64px 16px 16px",
              }}
            >
              <div
                ref={listRef}
                onPointerLeave={clear}
                style={{ position: "relative" }}
              >
                <FlowMarker marker={marker} />
                {links.map((link) => {
                  const props = {
                    ...itemProps,
                    onClick: close,
                    style: {
                      display: "block",
                      padding: "12px 16px",
                      borderRadius: 16,
                    },
                  }
                  return (
                    <motion.div
                      key={link.href}
                      variants={{
                        hidden: calm
                          ? { opacity: 0 }
                          : { opacity: 0, x: 24, filter: "blur(6px)" },
                        shown: {
                          opacity: 1,
                          x: 0,
                          filter: "blur(0px)",
                          transition: spring,
                        },
                      }}
                      style={{ position: "relative" }}
                    >
                      {renderLink ? (
                        renderLink(link, props)
                      ) : (
                        <a href={link.href} {...props}>
                          {link.label}
                        </a>
                      )}
                    </motion.div>
                  )
                })}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </motion.div>
      <button
        ref={buttonRef}
        type="button"
        aria-controls={menuId}
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((value) => !value)}
        style={{
          position: "absolute",
          inset: 0,
          border: 0,
          borderRadius: "50%",
          background: "none",
          color: "var(--morph-ink)",
          cursor: "pointer",
        }}
      >
        {BARS.map((bar, index) => (
          <motion.span
            key={index}
            aria-hidden
            initial={false}
            animate={open ? bar.open : bar.closed}
            transition={spring}
            style={{
              position: "absolute",
              left: 13,
              top: 21,
              width: 18,
              height: 2,
              borderRadius: 2,
              background: "currentColor",
            }}
          />
        ))}
      </button>
    </div>
  )
}

export function SlidingPills<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly { id: T; label: string }[]
  value: T
  onChange: (id: T) => void
  label: string
  className?: string
}) {
  const group = useId()
  const calm = useCalm()
  return (
    <div role="group" aria-label={label} className={className}>
      {options.map((option) => {
        const active = option.id === value
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            style={{
              position: "relative",
              minHeight: 44,
              padding: "0 18px",
              border: 0,
              background: "none",
              color: active ? "var(--morph-paper)" : "var(--morph-ink)",
              cursor: "pointer",
            }}
          >
            {active && (
              <motion.span
                layoutId={`${group}-pill`}
                transition={
                  calm
                    ? { duration: 0 }
                    : { type: "spring", bounce: 0, duration: 0.45 }
                }
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 999,
                  background: "var(--morph-ink)",
                }}
              />
            )}
            <span style={{ position: "relative" }}>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function MorphButton({
  done,
  idle,
  complete,
  onClick,
  className,
  style,
}: {
  done: boolean
  idle: ReactNode
  complete: ReactNode
  onClick: () => void
  className?: string
  style?: CSSProperties
}) {
  const calm = useCalm()
  return (
    <motion.button
      layout={!calm}
      type="button"
      onClick={onClick}
      data-done={done}
      transition={{ type: "spring", bounce: 0.2, duration: 0.45 }}
      className={className}
      style={{ borderRadius: 24, overflow: "hidden", ...style }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={done ? "done" : "idle"}
          layout={calm ? false : "position"}
          initial={{ opacity: 0, y: calm ? 0 : 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: calm ? 0 : -14 }}
          transition={{ type: "spring", bounce: 0, duration: 0.35 }}
          style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
        >
          {done ? complete : idle}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  )
}
