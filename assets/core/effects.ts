import {
  between,
  boxWithin,
  clamp,
  feel,
  inset,
  isCalm,
  mix,
  onCalmChange,
  pickAll,
  smooth,
  spring,
  staggered,
  watchLayout,
  type Feel,
  type Pair,
  type Spring,
  type Stop,
} from "./engine"

type Read = {
  number: (name: string, fallback: number) => number
  pair: (name: string, fallback: Pair) => Pair
  list: (name: string, fallback: number[]) => number[]
  flag: (name: string) => boolean
}

type Effect = {
  kind: "phase" | "scrub"
  enter: Pair
  exit?: Pair
  until?: "start" | "end"
  feel?: Feel
  measure?: () => void
  render: (value: number, calm: boolean) => void
  dispose?: Stop
}

type Factory = (element: HTMLElement, read: Read) => Effect

const reader = (element: HTMLElement): Read => {
  const list = (name: string, fallback: number[]) => {
    const parts = (element.dataset[name] ?? "")
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number)
    return parts.length && parts.every(Number.isFinite) ? parts : fallback
  }
  return {
    list,
    number: (name, fallback) => list(name, [fallback])[0],
    pair: (name, fallback) => {
      const parts = list(name, fallback)
      return parts.length === 2 ? [parts[0], parts[1]] : fallback
    },
    flag: (name) =>
      element.dataset[name] !== undefined && element.dataset[name] !== "false",
  }
}

const put = (element: HTMLElement, styles: Partial<CSSStyleDeclaration>) =>
  Object.assign(element.style, styles)

const layered = (element: HTMLElement) => {
  element.style.display = getComputedStyle(element).display.startsWith("inline")
    ? "inline-grid"
    : "grid"
}

const rise: Factory = (element, read) => {
  const distance = read.number("distance", 36)
  const lag = read.number("lag", 0)
  const scale = read.flag("scale")
  return {
    kind: "phase",
    enter: [0.98, 0.72],
    exit: scale ? [0.25, 0] : [0.12, 0],
    render: (phase, calm) => {
      const value = staggered(phase, lag)
      put(element, {
        opacity: String(1 - Math.abs(value)),
        translate: calm ? "none" : `0 ${(-value * distance).toFixed(2)}px`,
        scale: calm || !scale ? "none" : String(1 - 0.05 * Math.abs(value)),
      })
    },
  }
}

const drift: Factory = (element, read) => {
  const x = read.number("x", 0)
  const y = read.number("y", 0)
  const rotate = read.number("rotate", 0)
  const shrink = read.number("shrink", 0)
  const lag = read.number("lag", 0)
  return {
    kind: "phase",
    enter: [0.98, 0.72],
    exit: [0.12, 0],
    render: (phase, calm) => {
      const value = staggered(phase, lag)
      const away = Math.abs(value)
      put(element, {
        opacity: String(1 - away),
        translate: calm
          ? "none"
          : `${(away * x).toFixed(2)}px ${(-value * y).toFixed(2)}px`,
        rotate: calm ? "none" : `${(-value * rotate).toFixed(3)}deg`,
        scale: calm ? "none" : String(1 - away * shrink),
      })
    },
  }
}

const photo: Factory = (element, read) => {
  const x = read.number("x", 0)
  const y = read.number("y", 0)
  const rotate = read.number("rotate", 0)
  const shrink = read.number("shrink", 0.12)
  const zoom = read.number("zoom", 0.3)
  const inner = element.firstElementChild as HTMLElement | null
  element.style.overflow = "hidden"
  return {
    kind: "phase",
    enter: [0.98, 0.55],
    exit: [0.42, 0.08],
    render: (phase, calm) => {
      const away = Math.abs(staggered(phase, 0))
      const apart = calm ? 0 : away
      put(element, {
        opacity: String(
          calm ? 1 - away : 1 - smooth(between(away, 0.45, 1)),
        ),
        translate: `${(apart * x).toFixed(3)}% ${(apart * y).toFixed(3)}%`,
        rotate: `${(apart * rotate).toFixed(3)}deg`,
        scale: String(1 - apart * shrink),
      })
      if (inner) inner.style.scale = String(1 + apart * zoom)
    },
  }
}

function splitWords(root: HTMLElement) {
  const words: HTMLElement[] = []
  const walk = (node: Node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const pieces = (child.textContent ?? "")
          .split(/(\s+)/)
          .filter((piece) => piece !== "")
        const parts = pieces.map((piece) => {
          if (!piece.trim()) return document.createTextNode(" ")
          const word = document.createElement("span")
          word.className = "morph-word"
          word.textContent = piece
          words.push(word)
          return word
        })
        child.replaceWith(...parts)
        return
      }
      if (!(child instanceof HTMLElement) || child.tagName === "BR") return
      if (child.matches("[data-morph], [data-whole], svg, img")) {
        if (!child.matches("[data-morph]")) words.push(child)
        return
      }
      walk(child)
    })
  }
  walk(root)
  return words
}

const words: Factory = (element, read) => {
  const original = element.innerHTML
  const pieces = splitWords(element)
  const spread = read.number("spread", 0.55)
  const lift = read.number("lift", 0.7)
  const final = Math.max(1, pieces.length - 1)
  return {
    kind: "phase",
    enter: [0.98, 0.72],
    exit: [0.12, 0],
    render: (phase, calm) => {
      pieces.forEach((piece, index) => {
        const value = staggered(phase, (index / final) * spread)
        put(piece, {
          opacity: String(1 - Math.abs(value)),
          translate: calm ? "none" : `0 ${(-value * lift).toFixed(4)}em`,
        })
      })
    },
    dispose: () => {
      element.innerHTML = original
    },
  }
}

const JOINED = /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Mongolian}\p{Script=Nko}]/u

const graphemes = (text: string) =>
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? Array.from(
        new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text),
        (part) => part.segment,
      )
    : Array.from(text)

const letters: Factory = (element, read) => {
  const text = element.textContent ?? ""
  if (element.childElementCount || JOINED.test(text)) {
    return words(element, read)
  }
  const spread = read.number("spread", 0.6)
  const pieces: HTMLElement[] = []
  const quiet = document.createElement("span")
  const shown = document.createElement("span")
  quiet.className = "morph-quiet"
  quiet.textContent = text
  shown.className = "morph-letters"
  shown.setAttribute("aria-hidden", "true")
  text
    .trim()
    .split(/\s+/)
    .forEach((word, index) => {
      if (index) shown.append(" ")
      const holder = document.createElement("span")
      holder.className = "morph-letters-word"
      graphemes(word).forEach((letter) => {
        const piece = document.createElement("span")
        piece.className = "morph-letter"
        piece.textContent = letter
        pieces.push(piece)
        holder.append(piece)
      })
      shown.append(holder)
    })
  element.replaceChildren(quiet, shown)
  const final = Math.max(1, pieces.length - 1)
  return {
    kind: "phase",
    enter: [0.95, 0.6],
    exit: [0.14, 0],
    render: (phase, calm) => {
      shown.toggleAttribute("data-moving", !calm && phase !== 0)
      pieces.forEach((piece, index) => {
        const value = staggered(phase, (index / final) * spread)
        put(piece, {
          opacity: calm ? String(1 - Math.abs(value)) : "",
          translate: calm
            ? "none"
            : `0 calc(${(-value * 100).toFixed(2)}% + ${(-value * 0.35).toFixed(4)}em)`,
        })
      })
    },
    dispose: () => {
      element.textContent = text
    },
  }
}

const SIGNS = "0123456789+=*"
const THIN_SIGNS = "-:;!|"

const decode: Factory = (element, read) => {
  const text = element.textContent ?? ""
  if (element.childElementCount || JOINED.test(text)) {
    return words(element, read)
  }
  const spread = read.number("spread", 0.65)
  const changes = Math.max(1, read.number("changes", 6))
  const pieces: HTMLElement[] = []
  const quiet = document.createElement("span")
  const shown = document.createElement("span")
  quiet.className = "morph-quiet"
  quiet.textContent = text
  shown.setAttribute("aria-hidden", "true")
  text
    .trim()
    .split(/\s+/)
    .forEach((word, index) => {
      if (index) shown.append(" ")
      const holder = document.createElement("span")
      holder.className = "morph-decode-word"
      graphemes(word).forEach((letter) => {
        const piece = document.createElement("span")
        piece.className = "morph-decode-letter"
        piece.textContent = letter
        pieces.push(piece)
        holder.append(piece)
      })
      shown.append(holder)
    })
  element.replaceChildren(quiet, shown)
  const final = Math.max(1, pieces.length - 1)
  let signs = pieces.map(() => SIGNS)
  return {
    kind: "phase",
    enter: [0.95, 0.6],
    exit: [0.14, 0],
    measure: () => {
      const size = parseFloat(getComputedStyle(element).fontSize) || 16
      signs = pieces.map((piece) =>
        piece.offsetWidth < size * 0.5 ? THIN_SIGNS : SIGNS,
      )
    },
    render: (phase, calm) => {
      pieces.forEach((piece, index) => {
        const away = Math.abs(staggered(phase, (index / final) * spread))
        const arrived = 1 - away
        piece.style.opacity = String(calm ? arrived : between(arrived, 0, 0.3))
        if (calm || away < 0.35) {
          delete piece.dataset.sign
          return
        }
        const turn = index * 7 + Math.floor(arrived * changes) * 5
        piece.dataset.sign = signs[index][turn % signs[index].length]
      })
    },
    dispose: () => {
      element.textContent = text
    },
  }
}

const lines: Factory = (element, read) => {
  const original = element.innerHTML
  const pieces = splitWords(element)
  const spread = read.number("spread", 0.45)
  const inners = pieces.map((piece) => {
    if (!piece.classList.contains("morph-word")) return piece
    const inner = document.createElement("span")
    inner.className = "morph-line-inner"
    inner.textContent = piece.textContent
    piece.replaceChildren(inner)
    piece.classList.add("morph-line-word")
    return inner
  })
  let rows: number[] = []
  return {
    kind: "phase",
    enter: [0.95, 0.62],
    exit: [0.14, 0],
    measure: () => {
      let row = -1
      let last = -Infinity
      rows = pieces.map((piece) => {
        const top = piece.offsetTop
        if (top > last + piece.offsetHeight * 0.5) {
          row += 1
          last = top
        }
        return row
      })
    },
    render: (phase, calm) => {
      const final = Math.max(1, rows[rows.length - 1] ?? 1)
      element.toggleAttribute("data-moving", !calm && phase !== 0)
      inners.forEach((inner, index) => {
        const value = staggered(phase, ((rows[index] ?? 0) / final) * spread)
        const masked = inner !== pieces[index]
        put(inner, {
          opacity: calm || !masked ? String(1 - Math.abs(value)) : "",
          translate:
            calm || !masked
              ? "none"
              : `0 calc(${(-value * 100).toFixed(2)}% + ${(-value * 0.35).toFixed(4)}em)`,
        })
      })
    },
    dispose: () => {
      element.removeAttribute("data-moving")
      element.innerHTML = original
    },
  }
}

const readAlong: Factory = (element, read) => {
  const original = element.innerHTML
  const pieces = splitWords(element)
  const dim = read.number("dim", 0.28)
  const soft = read.number("soft", 5)
  return {
    kind: "phase",
    enter: [0.82, 0.5],
    until: "end",
    render: (phase, calm) => {
      const reached = (1 + phase) * (pieces.length + soft)
      pieces.forEach((piece, index) => {
        piece.style.opacity = String(
          calm ? 1 : mix(dim, 1, between(reached, index, index + soft)),
        )
      })
    },
    dispose: () => {
      element.innerHTML = original
    },
  }
}

export function numberFormat(text: string) {
  const found = text.match(/^(\D*)(\d(?:[\d,.\u00a0\u202f' ]*\d)?)(\D*)$/)
  if (!found) return null
  const [, before, figure, after] = found
  const digits = figure.replace(/\D/g, "")
  const tail = figure.match(/[.,](\d+)$/)
  const decimals = tail && tail[1].length !== 3 ? tail[1].length : 0
  return (amount: number) => {
    const value = String(Math.round(Number(digits) * amount)).padStart(
      decimals + 1,
      "0",
    )
    let left = value.length
    let result = ""
    for (let index = figure.length - 1; index >= 0 && left > 0; index--) {
      result =
        (/\d/.test(figure[index]) ? value[--left] : figure[index]) + result
    }
    return before + result + after
  }
}

const count: Factory = (element) => {
  const text = (element.textContent ?? "").trim()
  const format = numberFormat(text)
  const ghost = document.createElement("span")
  const shown = document.createElement("span")
  ghost.textContent = text
  ghost.className = "morph-type-ghost"
  shown.setAttribute("aria-hidden", "true")
  element.classList.add("morph-count")
  layered(element)
  element.replaceChildren(ghost, shown)
  return {
    kind: "phase",
    enter: [0.95, 0.6],
    render: (phase, calm) => {
      shown.textContent = calm || !format ? text : format(1 + phase)
    },
    dispose: () => {
      element.classList.remove("morph-count")
      element.textContent = text
    },
  }
}

const panel: Factory = (element, read) => {
  const from = read.list("from", [34, 38, 34, 38])
  const startRadius = read.number("startRadius", 260)
  let radius = read.number("radius", 28)
  return {
    kind: "phase",
    enter: [1, 0.5],
    exit: [0.3, 0.02],
    measure: () => {
      if (element.dataset.radius === undefined) {
        radius =
          parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0
      }
    },
    render: (phase, calm) => {
      const amount = smooth(Math.abs(phase))
      put(element, {
        opacity: calm ? String(1 - Math.abs(phase)) : "",
        clipPath:
          calm || amount < 0.001
            ? "none"
            : inset(
                from.map((side) => side * amount),
                "%",
                mix(radius, startRadius, Math.sqrt(amount)),
              ),
      })
    },
  }
}

const deal: Factory = (element) => {
  const siblings = Array.from(element.parentElement?.children ?? [])
  const index = siblings.indexOf(element)
  const middle = (siblings.length - 1) / 2
  let wide = true
  return {
    kind: "phase",
    enter: [1, 0.6],
    exit: [0.32, 0.04],
    measure: () => {
      wide = window.innerWidth >= 768
    },
    render: (phase, calm) => {
      const away = Math.abs(staggered(phase, index * 0.08))
      const reach = wide ? (middle - index) * 104 : index % 2 ? 14 : -14
      const turn = wide ? (index - middle) * 9 : index % 2 ? 4 : -4
      put(element, {
        opacity: String(1 - smooth(away)),
        translate: calm
          ? "none"
          : `${(away * reach).toFixed(3)}% ${(-phase * 60).toFixed(2)}px`,
        rotate: calm ? "none" : `${(away * turn).toFixed(3)}deg`,
        scale: calm ? "none" : String(1 - away * 0.14),
      })
    },
  }
}

const widen: Factory = (element, read) => {
  let side = 20
  let radius = 35
  return {
    kind: "scrub",
    enter: [1, 0.4],
    measure: () => {
      const wide = window.innerWidth >= 1024
      side = read.number("side", wide ? 20 : 10)
      radius = read.number("radius", wide ? 35 : 22)
    },
    render: (value, calm) => {
      const left = calm ? 0 : 1 - value
      element.style.clipPath =
        left < 0.001 ? "none" : inset([side * left], "px", radius * left)
    },
  }
}

const ridge: Factory = (element, read) => {
  const cuts = read.list("cut", [0.2, 1, 0.35, 0.75, 0])
  const blocks = Math.round(clamp(read.number("blocks", 0), 0, 60))
  const share = read.number("depth", 18)
  const height = (place: number) => {
    const spot = clamp(place) * (cuts.length - 1)
    const index = Math.min(cuts.length - 2, Math.floor(spot))
    return cuts.length < 2
      ? cuts[0]
      : mix(cuts[index], cuts[index + 1], spot - index)
  }
  const corners = blocks
    ? Array.from({ length: blocks }, (_, index) => {
        const uneven = ((index * 37) % 11) / 10 - 0.5
        const depth = clamp(height((index + 0.5) / blocks) + uneven * 0.35)
        return [index / blocks, (index + 1) / blocks].map((x) => ({
          x,
          depth: Math.round(depth * 8) / 8,
          lag: ((index * 5) % 7) / 20,
        }))
      }).flat()
    : cuts.map((depth, index) => ({
        x: index / Math.max(1, cuts.length - 1),
        depth,
        lag: (index % 3) * 0.12,
      }))
  let reach = 0
  return {
    kind: "scrub",
    enter: [1, 0.3],
    measure: () => {
      reach = Math.min(
        (window.innerHeight * share) / 100,
        element.offsetHeight / 2,
      )
    },
    render: (value, calm) => {
      if (calm || value > 0.999) {
        element.style.clipPath = "none"
        return
      }
      const top = corners.map(({ x, depth, lag }) => {
        const left = -staggered(clamp(value) - 1, lag)
        return `${(x * 100).toFixed(3)}% ${(depth * reach * left).toFixed(2)}px`
      })
      element.style.clipPath = `polygon(${top.join(", ")}, 100% 100%, 0% 100%)`
    },
  }
}

const board: Factory = (element, read) => {
  const siblings = Array.from(element.parentElement?.children ?? [])
  const side = siblings.indexOf(element) % 2 === 0 ? -1 : 1
  const x = read.number("x", 26)
  const y = read.number("y", 34)
  return {
    kind: "scrub",
    enter: [1.34, side < 0 ? 0.72 : 0.68],
    feel: { stiffness: 260, damping: 40 },
    render: (value, calm) => {
      const left = calm ? 0 : Math.pow(1.6 * Math.max(0, 1 - value), 2)
      element.style.translate = `${(side * x * left).toFixed(3)}vw ${(-y * Math.min(1.2, left)).toFixed(3)}vh`
    },
  }
}

const marker: Factory = (element) => ({
  kind: "phase",
  enter: [0.92, 0.6],
  exit: [0.2, 0.04],
  render: (phase, calm) => {
    const away = smooth(Math.abs(phase))
    put(element, {
      scale: calm ? "none" : String(1 - away * 0.72),
      rotate: calm ? "none" : `${(phase * 90).toFixed(2)}deg`,
      borderRadius: calm ? "50%" : `${50 - away * 32}%`,
      opacity: calm ? String(1 - away) : "",
    })
  },
})

const line: Factory = (element, read) => {
  const across = read.flag("across")
  element.style.transformOrigin = across ? "left" : "top"
  return {
    kind: "scrub",
    enter: [0.62, 0.55],
    until: "end",
    render: (value, calm) => {
      const amount = calm ? 1 : value
      element.style.scale = across ? `${amount} 1` : `1 ${amount}`
    },
  }
}

const slide: Factory = (element, read) => {
  const x = read.number("x", 11)
  return {
    kind: "scrub",
    enter: [1, 1],
    until: "end",
    feel: { stiffness: 140, damping: 28 },
    render: (value, calm) => {
      element.style.translate = calm
        ? "none"
        : `${((1 - value) * x).toFixed(3)}% 0`
    },
  }
}

const pill: Factory = (element) => {
  const content = element.firstElementChild as HTMLElement | null
  let full = 0
  let radius = 16
  return {
    kind: "scrub",
    enter: [0.86, 0.36],
    feel: { stiffness: 170, damping: 28 },
    measure: () => {
      full = content?.offsetWidth ?? 0
      radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0
    },
    render: (raw, calm) => {
      const value = calm ? 1 : raw
      const spread = smooth(between(value, 0.05, 0.95))
      const cut = 50 * (1 - smooth(between(value, 0, 0.45)))
      put(element, {
        width: full ? `${(full * spread).toFixed(2)}px` : "",
        marginInlineStart: `${(smooth(between(spread, 0, 0.5)) * 0.24).toFixed(4)}em`,
        clipPath: `inset(${cut.toFixed(3)}% 0% round ${radius}px)`,
      })
      if (content) {
        content.style.opacity = String(smooth(between(value, 0.55, 0.95)))
      }
    },
  }
}

const stage: Factory = (element, read) => {
  const surface = element.firstElementChild as HTMLElement | null
  let growth = 1.3
  let rest = { side: 13, bottom: 14, radius: 35 }
  return {
    kind: "scrub",
    enter: [1, 0.12],
    feel: { stiffness: 220, damping: 38 },
    measure: () => {
      const wide = window.innerWidth >= 1024
      rest = {
        side: read.number("side", wide ? 13 : 4),
        bottom: read.number("bottom", wide ? 14 : 6),
        radius: read.number("radius", wide ? 35 : 24),
      }
      growth = Math.max(
        1.3,
        document.documentElement.clientWidth /
          Math.max(1, element.offsetWidth),
      )
    },
    render: (value, calm) => {
      if (!surface) return
      const settled = calm ? 1 : smooth(between(value, 0.08, 1))
      put(surface, {
        transformOrigin: "top",
        scale: String(mix(growth, 1, settled)),
        clipPath: `inset(0% ${rest.side * settled}% ${rest.bottom * settled}% ${rest.side * settled}% round ${rest.radius * settled}px)`,
      })
    },
  }
}

const grow: Factory = (element, read) => {
  const share = read.number("size", 16)
  const gap = read.number("gap", 20)
  const corner = read.number("cornerRadius", 14)
  const left = element.dataset.side === "left"
  const given = element.dataset.enter !== undefined
  const inline = element.style.borderRadius
  let radius = 0
  let shift = { x: 0, y: 0, scale: 1 }
  let shown = { value: 0, calm: false }
  element.style.transformOrigin = "0 0"
  element.style.overflow = "hidden"
  const anchor = () => {
    const chosen = element.dataset.from
    if (chosen) return document.querySelector<HTMLElement>(chosen)
    const section = element.closest("section") ?? element
    return section.previousElementSibling as HTMLElement | null
  }
  const paint = () => {
    const value = shown.calm ? 1 : clamp(shown.value)
    if (value > 0.9995) {
      put(element, { translate: "none", scale: "none", borderRadius: inline })
      return
    }
    const scale = mix(shift.scale, 1, value)
    put(element, {
      translate: `${(shift.x * (1 - value)).toFixed(2)}px ${(shift.y * (1 - value)).toFixed(2)}px`,
      scale: scale.toFixed(5),
      borderRadius: `${(mix(corner, radius, value) / scale).toFixed(2)}px`,
    })
  }
  const effect: Effect = {
    kind: "scrub",
    enter: [1, 0.1],
    feel: { stiffness: 320, damping: 40 },
    measure: () => {
      const view = window.innerHeight
      const page = document.documentElement.clientWidth
      const own = boxWithin(element)
      const source = anchor()
      const from = source
        ? boxWithin(source)
        : { left: 0, top: own.top - view, width: page, height: view }
      const bottom = from.top + from.height
      const width = Math.min(own.width, Math.max(120, (page * share) / 100))
      const scale = width / Math.max(1, own.width)
      const right = Math.min(page, from.left + from.width)
      shift = {
        scale,
        x: (left ? Math.max(0, from.left) + gap : right - gap - width) - own.left,
        y: bottom - gap - own.height * scale - own.top,
      }
      element.style.borderRadius = inline
      radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0
      if (!given) {
        effect.enter = [
          (own.top - Math.max(0, bottom - view)) / view,
          Math.max(0.04, (1 - own.height / view) / 2),
        ]
      }
      paint()
    },
    render: (value, calm) => {
      shown = { value, calm }
      paint()
    },
  }
  return effect
}

const type: Factory = (element, read) => {
  const text = element.textContent ?? ""
  const pace = read.number("pace", 34)
  const ghost = document.createElement("span")
  const shown = document.createElement("span")
  let timer: ReturnType<typeof setInterval> | undefined
  let begun = false
  ghost.textContent = text
  ghost.className = "morph-type-ghost"
  shown.className = "morph-type-shown"
  shown.setAttribute("aria-hidden", "true")
  element.classList.add("morph-type")
  layered(element)
  element.replaceChildren(ghost, shown)
  return {
    kind: "phase",
    enter: [0.95, 0.8],
    exit: [0, -0.2],
    render: (phase, calm) => {
      if (calm) {
        begun = true
        clearInterval(timer)
        shown.textContent = text
        return
      }
      if (begun || phase < -0.3) return
      begun = true
      let length = 0
      timer = setInterval(() => {
        length += 1
        shown.textContent = text.slice(0, length)
        if (length >= text.length) clearInterval(timer)
      }, pace)
    },
    dispose: () => {
      clearInterval(timer)
      element.classList.remove("morph-type")
      element.textContent = text
    },
  }
}

const progress: Factory = (element) => {
  element.style.transformOrigin = "left"
  return {
    kind: "scrub",
    enter: [0, 0],
    feel: { stiffness: 220, damping: 36 },
    render: (value) => {
      element.style.scale = `${value} 1`
    },
  }
}

export const effects: Record<string, Factory> = {
  rise,
  drift,
  photo,
  words,
  letters,
  decode,
  lines,
  read: readAlong,
  count,
  panel,
  deal,
  widen,
  ridge,
  board,
  marker,
  line,
  slide,
  pill,
  stage,
  grow,
  type,
  progress,
}

type Item = {
  effect: Effect
  tracked: HTMLElement
  whole: boolean
  load: boolean
  range: { from: number; to: number; leave: number; gone: number }
  value: Spring
  arrival: Spring
  delay: number
  render: () => void
}

export type Motion = { release: () => void; refresh: () => void; stop: Stop }

export function start(
  root: ParentNode = document,
  { hold = false }: { hold?: boolean } = {},
): Motion {
  let calm = isCalm()
  let released = false
  const timers: ReturnType<typeof setTimeout>[] = []
  const self =
    root instanceof HTMLElement && root.matches("[data-morph]") ? [root] : []
  const elements = [...self, ...pickAll(root, "[data-morph]")].filter(
    (element) =>
      effects[element.dataset.morph ?? ""] &&
      element.dataset.morphReady === undefined,
  )
  const before = new Map(
    elements.map((element) => [element, element.getAttribute("style")]),
  )

  const items: Item[] = elements.map((element) => {
    const read = reader(element)
    const effect = effects[element.dataset.morph as string](element, read)
    effect.enter = read.pair("enter", effect.enter)
    if (effect.exit) effect.exit = read.pair("exit", effect.exit)
    const selector = element.dataset.track
    const tracked =
      (selector && element.closest<HTMLElement>(selector)) || element
    const resting = effect.kind === "phase" ? -1 : 0
    const item: Item = {
      effect,
      tracked,
      whole: element.dataset.morph === "progress",
      load: read.flag("load"),
      delay: read.number("delay", 0),
      range: { from: 0, to: 1, leave: Infinity, gone: Infinity },
      value: spring(resting, () => item.render(), effect.feel),
      arrival: spring(0, () => item.render(), feel(1)),
      render: () => {
        const value = item.value.get()
        const arrived = item.load ? item.arrival.get() : 1
        effect.render(
          effect.kind === "phase"
            ? value > 0
              ? value
              : Math.min(value + 1, arrived) - 1
            : Math.min(value, arrived),
          calm,
        )
      },
    }
    element.dataset.morphReady = ""
    return item
  })

  const aim = (item: Item) => {
    const at = window.scrollY
    const { from, to, leave, gone } = item.range
    const entered = between(at, from, to)
    if (item.effect.kind === "scrub") return entered
    const leaving = between(at, leave, gone)
    return leaving > 0 ? leaving : entered - 1
  }

  const measure = () => {
    const view = window.innerHeight
    const limit = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight,
    )
    items.forEach((item) => {
      const { effect, tracked } = item
      effect.measure?.()
      if (item.whole) {
        item.range = { from: 0, to: limit, leave: Infinity, gone: Infinity }
        return
      }
      const { top, height } = boxWithin(tracked)
      const bottom = top + height
      let from = top - effect.enter[0] * view
      let to = (effect.until === "end" ? bottom : top) - effect.enter[1] * view
      const span = Math.max(1, to - from)
      if (from <= 0 && to > 0 && effect.kind === "phase") {
        if (!released) item.load = true
        from = -span
        to = 0
      }
      if (to > limit) {
        to = limit
        from = Math.min(from, limit - span)
      }
      const exit = effect.exit
      const leave = exit ? bottom - exit[0] * view : Infinity
      const gone = exit ? bottom - exit[1] * view : Infinity
      const settled = Math.max(leave, to, 0)
      item.range = {
        from,
        to,
        leave: settled,
        gone: exit
          ? Math.max(settled + 1, leave < 0 ? gone - leave : gone)
          : Infinity,
      }
    })
  }

  let first = true
  const update = () => {
    items.forEach((item) => {
      const next = aim(item)
      if (first || calm) {
        item.value.jump(next)
      } else if (next !== item.value.target()) {
        item.value.set(next)
      }
    })
    first = false
  }

  const release = () => {
    if (released) return
    released = true
    items.forEach((item) => {
      if (!item.load) return
      if (calm) {
        item.arrival.jump(1)
        return
      }
      timers.push(
        setTimeout(() => item.arrival.set(1), clamp(item.delay, 0, 20) * 1000),
      )
    })
  }

  const unwatch = watchLayout(measure, update)
  const uncalm = onCalmChange(() => {
    calm = isCalm()
    if (calm) items.forEach((item) => item.arrival.jump(1))
    update()
    items.forEach((item) => item.render())
  })
  if (!hold) release()

  return {
    release,
    refresh: () => {
      measure()
      update()
    },
    stop: () => {
      unwatch()
      uncalm()
      timers.forEach(clearTimeout)
      items.forEach((item) => {
        item.value.stop()
        item.arrival.stop()
        item.effect.dispose?.()
      })
      elements.forEach((element) => {
        const style = before.get(element)
        if (style) element.setAttribute("style", style)
        else element.removeAttribute("style")
        delete element.dataset.morphReady
      })
    },
  }
}
