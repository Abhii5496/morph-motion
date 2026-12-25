import { mkdirSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { open, options, sheet, sleep } from "./browser.mjs"

const given = options(process.argv.slice(2))
const url = given._[0]
const widths = String(given.widths || "375,768,1280").split(",").map(Number).filter((width) => width > 0)
if (!url || !URL.canParse(url) || !widths.length) {
  console.log("node check.mjs <url> [--out folder] [--widths 375,768,1280] [--limit 50]")
  process.exit(1)
}
const limit = (Number(given.limit) || 50) * 1000
const out = resolve(given.out || `check-${new URL(url).hostname || "page"}`)
mkdirSync(out, { recursive: true })

function probe() {
  const layered = /(^|[-_\s])(slides?|slider|slideshow|carousel|swiper|splide|embla|marquee|ticker|tabs?|tabpanel)([-_\s]|$)/i
  const closed = /(^|[-_\s])(menu|drawer|modal|dropdown|tooltip|popover|dialog|toast|offcanvas|lightbox|submenu|accordion)([-_\s]|$)/i
  const closedParts = "dialog,details,template,noscript,[inert],[hidden],[popover],[role=dialog],[role=menu],[role=tooltip],[role=tabpanel],[role=listbox],[role=status],[role=alert]"
  const heavy = ["width", "height", "top", "left", "right", "bottom", "marginTop", "marginLeft", "marginRight", "marginBottom"]
  const wait = (ms) => new Promise((done) => setTimeout(done, ms))
  const frame = () => new Promise((done) => requestAnimationFrame(done))
  const round = (value) => Math.round(value * 10) / 10
  const fine = (value) => Number(value.toFixed(2))
  const tracks = new Map()
  const restless = new WeakSet()
  const shown = new WeakSet()
  const past = new Map()
  const suspects = new Map()
  const gaps = []
  const shifts = []
  const styles = new WeakMap()
  const pushed = { most: 0, frames: 0, names: [] }
  let touched = new Set()
  let moving = false
  let beats = 0
  let previous = performance.now()
  let styleOf = new Map()
  let stateOf = new Map()
  let hoverRules = null
  let hits = null
  let reach = 0.46
  let deepest = 0

  const label = (element) => {
    const names = (element.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((name) => `.${name}`).join("")
    if (element.id) return `${element.localName}#${element.id}${names}`
    const peers = element.parentElement ? [...element.parentElement.children].filter((peer) => peer.localName === element.localName) : []
    return `${element.localName}${names}${peers.length > 1 ? `:nth-of-type(${peers.indexOf(element) + 1})` : ""}`
  }
  const path = (element) => {
    const parts = []
    for (let node = element; node && node !== document.body && parts.length < 4; node = node.parentElement) {
      parts.unshift(label(node))
      if (node.id) break
    }
    return parts.join(" > ") || element.localName
  }
  const address = (element) => {
    const parts = []
    for (let node = element; node?.parentElement; node = node.parentElement) parts.unshift([...node.parentElement.children].indexOf(node))
    return parts.join(".")
  }
  const words = (element) => (element.textContent || "").replace(/\s+/g, " ").trim()
  const quote = (element) => (words(element) ? ` "${words(element).slice(0, 40)}"` : "")
  const kind = (element) => `${element.localName}.${element.classList[0] ?? ""}`

  const scroller = () => {
    const root = document.scrollingElement || document.documentElement
    if (root.scrollHeight > innerHeight + 2) return root
    return [...document.querySelectorAll("body *")].find((element) => element.scrollHeight > element.clientHeight + 40 && element.clientHeight > innerHeight * 0.8 && element.clientWidth > innerWidth * 0.8 && /auto|scroll/.test(getComputedStyle(element).overflowY)) || root
  }
  const top = () => scroller().scrollTop
  const end = () => scroller().scrollHeight - scroller().clientHeight

  const css = (element) => {
    let style = styleOf.get(element)
    if (!style) styleOf.set(element, (style = getComputedStyle(element)))
    return style
  }
  const clear = () => {
    styleOf = new Map()
    stateOf = new Map()
  }
  const solid = (color) => {
    const part = color.match(/\/\s*([\d.]+)(%?)\)$/) || color.match(/^rgba\([^)]*,\s*([\d.]+)()\)$/)
    if (color === "transparent") return 0
    return part ? Number(part[1]) / (part[2] ? 100 : 1) : 1
  }
  const matrix = (style) => {
    const result = new DOMMatrix(style.transform === "none" ? "" : style.transform)
    const move = style.translate === "none" ? [] : style.translate.split(" ").map((part) => (part.endsWith("%") ? 0 : parseFloat(part)))
    const size = style.scale === "none" ? 1 : parseFloat(style.scale)
    const turned = style.rotate !== "none" && parseFloat(style.rotate) !== 0
    return { x: result.e + (move[0] || 0), y: result.f + (move[1] || 0), scale: Math.hypot(result.a, result.b) * size, turned: turned || Math.abs(result.b) > 0.002 || Math.abs(result.c) > 0.002 }
  }
  const cutBox = (style, box) => {
    const shape = style.clipPath
    if (!shape || shape === "none") return null
    if (/^circle\(0(px|%)?[\s)]/.test(shape)) return { left: 0, top: 0, right: 0, bottom: 0 }
    const inside = shape.match(/^inset\((.*?)(?:\sround.*)?\)$/)
    if (!inside || inside[1].includes("(")) return null
    const sides = inside[1].trim().split(/\s+/)
    const size = (index, whole) => {
      const text = sides[index] ?? sides[index - 2] ?? sides[0]
      return text.endsWith("%") ? (parseFloat(text) / 100) * whole : parseFloat(text)
    }
    return { left: box.left + size(3, box.width), top: box.top + size(0, box.height), right: box.right - size(1, box.width), bottom: box.bottom - size(2, box.height) }
  }
  const narrow = (first, second) => ({
    left: Math.max(first.left, second.left),
    top: Math.max(first.top, second.top),
    right: Math.min(first.right, second.right),
    bottom: Math.min(first.bottom, second.bottom),
  })
  const everywhere = { left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 }
  const state = (element) => {
    const known = stateOf.get(element)
    if (known) return known
    const parent = element.parentElement
    const style = css(element)
    if (!parent) {
      const first = { opacity: Number(style.opacity), faded: null, visible: true, quiet: false, pin: null, fixed: false, clip: everywhere, within: everywhere, owner: null, slidesX: false, slidesY: false }
      stateOf.set(element, first)
      return first
    }
    const above = state(parent)
    const own = Number(style.opacity)
    const result = {
      opacity: above.opacity * own,
      faded: own < 0.95 ? (above.faded ?? element) : above.faded,
      visible: style.visibility === "visible",
      quiet: above.quiet || element.getAttribute("aria-hidden") === "true",
      pin: style.position === "fixed" || style.position === "sticky" ? element : above.pin,
      fixed: above.fixed || style.position === "fixed",
      clip: above.within,
      owner: above.owner,
      slidesX: above.slidesX,
      slidesY: above.slidesY,
    }
    if (style.position === "fixed") Object.assign(result, { clip: everywhere, owner: null, slidesX: false, slidesY: false })
    else if (style.position === "absolute" && element.offsetParent && element.offsetParent !== parent) {
      const holder = state(element.offsetParent)
      Object.assign(result, { clip: holder.within, owner: holder.owner, slidesX: holder.slidesX, slidesY: holder.slidesY })
    }
    result.within = result.clip
    result.outer = result.owner
    const inline = style.display === "inline" || style.display === "contents"
    const hidesX = !inline && style.overflowX !== "visible" && parent !== document.documentElement
    const hidesY = !inline && style.overflowY !== "visible" && parent !== document.documentElement
    if (hidesX || hidesY || style.clipPath !== "none") {
      const box = element.getBoundingClientRect()
      const cut = cutBox(style, box)
      if (cut) result.within = narrow(result.within, cut)
      if (cut) result.clip = narrow(result.clip, cut)
      if (hidesX) result.within = narrow(result.within, { ...everywhere, left: box.left, right: box.right })
      if (hidesY) result.within = narrow(result.within, { ...everywhere, top: box.top, bottom: box.bottom })
      result.owner = element
      if (/auto|scroll/.test(style.overflowX) && element.scrollWidth > element.clientWidth + 1) result.slidesX = true
      if (/auto|scroll/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 1) result.slidesY = true
    }
    stateOf.set(element, result)
    return result
  }

  const everything = () => {
    const list = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, (node) =>
      /^(script|style|noscript|template|br|option|source|track)$/.test(node.localName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    )
    while (walker.nextNode() && list.length < 8000) {
      list.push(walker.currentNode)
      if (walker.currentNode.localName === "svg") while (walker.currentNode.contains(walker.nextNode() || document.head)) {}
      if (list.at(-1).localName === "svg" && walker.currentNode !== list.at(-1)) walker.previousNode()
    }
    return [...new Set(list)].filter((element) => !element.ownerSVGElement)
  }
  const nearby = (margin = 0.2) =>
    everything().flatMap((element) => {
      const box = element.getBoundingClientRect()
      if (box.bottom < -innerHeight * margin || box.top > innerHeight * (1 + margin) || (!box.width && !box.height && !element.offsetWidth)) return []
      return [{ element, box }]
    })
  const hasText = (element) => [...element.childNodes].some((node) => node.nodeType === 3 && node.data.trim())
  const isContent = (element) => /^(img|video|canvas|svg|picture|iframe)$/.test(element.localName) || hasText(element)
  const tucked = (element) => {
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      if (node.offsetWidth !== undefined && node.offsetWidth <= 2 && node.offsetHeight <= 2 && css(node).position === "absolute") return true
      if (/inset\(50%/.test(css(node).clipPath)) return true
    }
    return false
  }
  const tokens = (element) => [element.getAttribute("class"), element.id, element.getAttribute("aria-roledescription"), ...element.getAttributeNames().filter((name) => name.startsWith("data-")).map((name) => name.slice(5))].filter(Boolean).join(" ")
  const inside = (element, pattern) => {
    for (let node = element; node && node !== document.body && node.localName !== "main"; node = node.parentElement) {
      if (node.offsetHeight <= innerHeight * 1.15 && pattern.test(tokens(node))) return node
    }
    return null
  }
  const drifting = (element) => {
    for (let node = element; node && node !== document.body; node = node.parentElement) if (restless.has(node)) return true
    return false
  }
  const waitsForPointer = (element) => {
    if (!hoverRules) {
      hoverRules = []
      const read = (rules) => [...rules].forEach((rule) => {
        if (rule.selectorText && /:hover|:focus|\[open\]|\[aria-expanded|:checked|:popover-open/.test(rule.selectorText) && /opacity|visibility|transform|translate|scale|clip-path/.test(rule.cssText)) {
          rule.selectorText.split(/,(?![^(]*\))/).filter((part) => /:hover|:focus|\[open\]|\[aria-expanded|:checked|:popover-open/.test(part)).forEach((part) => hoverRules.push(part.replace(/:(hover|focus-within|focus-visible|focus|checked|popover-open)|\[open\]|\[aria-expanded[^\]]*\]/g, "").replace(/(^|[\s>+~])(?=[\s>+~]|$)/g, "$1*").trim()))
        }
        if (rule.cssRules) read(rule.cssRules)
      })
      ;[...document.styleSheets, ...document.adoptedStyleSheets].forEach((source) => {
        try {
          read(source.cssRules)
        } catch {}
      })
    }
    return hoverRules.some((selector) => {
      try {
        return element.matches(selector)
      } catch {
        return false
      }
    })
  }

  const ray = new CSSStyleSheet()
  ray.replaceSync("*{pointer-events:auto!important}")
  const through = (work) => {
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, ray]
    try {
      return work()
    } finally {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((item) => item !== ray)
    }
  }
  const covers = (element) => {
    const style = css(element)
    return state(element).opacity > 0.9 && (/blur/.test(style.backdropFilter) || solid(style.backgroundColor) > 0.9 || /^(img|video|canvas)$/.test(element.localName) || /url\(|gradient/.test(style.backgroundImage))
  }

  const sample = () => {
    clear()
    const list = new Map()
    nearby().forEach(({ element, box }) => {
      const style = css(element)
      const opacity = Number(style.opacity)
      const place = matrix(style)
      list.set(element, [box.left, box.top, box.width, box.height, opacity * 100, style.visibility === "visible" ? 100 : 0])
      const known = tracks.get(element)
      if (!known) tracks.set(element, { low: opacity, high: opacity, x: place.x, y: place.y, scale: place.scale, moved: false })
      else {
        known.low = Math.min(known.low, opacity)
        known.high = Math.max(known.high, opacity)
        if (Math.abs(known.x - place.x) + Math.abs(known.y - place.y) > 2 || Math.abs(known.scale - place.scale) > 0.02) known.moved = true
      }
    })
    return list
  }
  const changes = (before, after) => {
    const list = []
    after.forEach((values, element) => {
      const old = before.get(element)
      if (old && values.some((value, index) => Math.abs(value - old[index]) > 0.35)) list.push(element)
    })
    return list
  }
  const running = () =>
    document.getAnimations().some((animation) => {
      const timing = animation.effect?.getComputedTiming()
      const target = animation.effect?.target
      if (!target || animation.effect.pseudoElement || animation.playState !== "running" || !(animation.timeline instanceof DocumentTimeline) || timing.endTime === Infinity || timing.endTime - timing.localTime > 5000 || restless.has(target)) return false
      const box = target.getBoundingClientRect()
      return box.bottom > 0 && box.top < innerHeight && target.isConnected && !state(target).fixed
    })
  const settle = async (longest = 2200, idle = 130) => {
    const begun = performance.now()
    let quiet = begun
    let before = sample()
    let anchor = before
    let still = 0
    let last = []
    while (performance.now() - begun < longest) {
      await wait(45)
      await frame()
      const after = sample()
      last = [...new Set([...changes(before, after), ...changes(anchor, after)])].filter((element) => !state(element).fixed && !drifting(element))
      before = after
      if (last.length || running()) {
        quiet = performance.now()
        anchor = after
        still = 0
      } else if (++still > 2 && performance.now() - quiet > idle) return before
    }
    last.forEach((element) => restless.add(element))
    return before
  }

  const lines = (element) => {
    const boxes = []
    ;[...element.childNodes].forEach((node) => {
      if (node.nodeType !== 3 || !node.data.trim()) return
      const range = document.createRange()
      range.setStart(node, node.data.length - node.data.trimStart().length)
      range.setEnd(node, node.data.trimEnd().length)
      boxes.push(...[...range.getClientRects()].filter((box) => box.width > 1 && box.height > 1))
    })
    return boxes
  }
  const blockOf = (element) => {
    let node = element
    while (node.parentElement && node.parentElement !== document.body && css(node).display.startsWith("inline") && !/flex|grid/.test(css(node.parentElement).display)) node = node.parentElement
    return node
  }
  const placed = (box, loose) => {
    const middle = (box.top + box.bottom) / 2
    const low = loose || top() <= 2 ? 0 : innerHeight * (0.48 - reach / 2)
    const high = loose || top() >= end() - 2 ? innerHeight : innerHeight * (0.48 + reach / 2)
    const across = (Math.min(box.right, innerWidth) - Math.max(box.left, 0)) / Math.max(1, box.right - box.left)
    return middle >= low && middle <= high && (across > 0.6 || (!box.width && box.left > 0 && box.left < innerWidth))
  }

  const hiddenRoot = (element, box) => {
    const now = state(element)
    if (!now.visible) {
      let root = element
      while (root.parentElement && css(root.parentElement).visibility !== "visible") root = root.parentElement
      return { root, why: "visibility hidden" }
    }
    if (now.opacity < 0.1) {
      let root = element
      for (let node = element; node; node = node.parentElement) if (Number(css(node).opacity) < 0.95) root = node
      return { root, why: `opacity ${fine(now.opacity)}` }
    }
    if ((element.offsetWidth ?? 9) > 4 && (element.offsetHeight ?? 9) > 4 && (box.width < 1.5 || box.height < 1.5)) {
      let root = element
      while (root.parentElement && root.parentElement.getBoundingClientRect().width < 1.5) root = root.parentElement
      return { root, why: "scaled down to nothing" }
    }
    const left = narrow(now.clip, box)
    if (box.width && (left.right - left.left < 1 || left.bottom - left.top < 1)) {
      for (let node = element; node && node !== document.body; node = node.parentElement) {
        const cut = cutBox(css(node), node.getBoundingClientRect())
        if (cut && (cut.right - cut.left < 1 || cut.bottom - cut.top < 1)) return { root: node, why: "clip-path closes it completely" }
      }
      const place = matrix(css(element))
      const owner = now.outer
      if (owner && Math.abs(place.y) > 2 && owner.offsetHeight < innerHeight * 0.6 && left.bottom - left.top < 1) {
        const alone = [owner, ...owner.querySelectorAll("*")].filter(hasText).every((peer) => {
          const spot = peer.getBoundingClientRect()
          return Math.min(spot.bottom, state(peer).clip.bottom) - Math.max(spot.top, state(peer).clip.top) < 1
        })
        if (alone) return { root: element, why: "still moved outside its mask" }
      }
    }
    return null
  }
  const excused = (root, element) => {
    const now = state(root)
    if (now.quiet || now.fixed || state(element).quiet || tucked(element) || drifting(root)) return true
    if (root.closest(closedParts) || element.closest(closedParts) || inside(root, closed) || waitsForPointer(root)) return true
    const carousel = inside(root, layered)
    const seen = (peer) => state(peer).visible && state(peer).opacity > 0.4 && peer.getBoundingClientRect().width > 1
    if (carousel && [...carousel.querySelectorAll("*")].some((peer) => !root.contains(peer) && !peer.contains(root) && seen(peer))) return true
    const box = root.getBoundingClientRect()
    const area = Math.max(1, box.width * box.height)
    const text = words(root)
    const twin = [...(root.parentElement?.parentElement ?? root.parentElement ?? document.body).querySelectorAll("*")].some((peer) => {
      if (peer === root || root.contains(peer) || peer.contains(root) || !seen(peer)) return false
      const spot = peer.getBoundingClientRect()
      const both = narrow(box, spot)
      const shared = Math.max(0, both.right - both.left) * Math.max(0, both.bottom - both.top)
      if (shared < area * 0.5) return false
      return (text && words(peer) === text) || (peer.parentElement === root.parentElement && (kind(peer) === kind(root) || /absolute/.test(css(root).position) || /grid/.test(css(root.parentElement).display)))
    })
    return twin
  }

  const takingTurns = (element) => {
    const pin = state(element).pin
    return Boolean(pin) && [...element.parentElement.children].some((peer) => peer !== element && kind(peer) === kind(element) && Math.abs(Number(css(peer).opacity) - Number(css(element).opacity)) > 0.05)
  }
  const travelsAcross = (element, owner) => {
    for (let node = element; node && node !== owner && node !== document.body; node = node.parentElement) {
      if (Math.max(node.offsetWidth, node.scrollWidth) > innerWidth * 1.1 && (tracks.get(node)?.moved || Math.abs(matrix(css(node)).x) > 1)) return true
      if (state(node).pin && tracks.get(node)?.moved && Math.abs(matrix(css(node)).x) > 20) return true
    }
    return false
  }
  const markShown = () => nearby(0).forEach(({ element, box }) => {
    if (isContent(element) && !shown.has(element) && state(element).opacity >= 0.9 && !hiddenRoot(element, box)) shown.add(element)
  })

  const inspect = (loose = false) => {
    clear()
    const found = new Map()
    const add = (type, elements, detail, severe = true, value = null) => {
      const key = `${type}|${elements.map(address).join("|")}`
      if (found.has(key)) return
      const box = elements[0].getBoundingClientRect()
      found.set(key, { key, kind: type, path: elements.map(path).join("  and  "), detail, root: elements[0], y: Math.round(top()), middle: (box.top + box.bottom) / 2, severe, value })
    }
    const all = nearby(0)
    const texts = new Map()
    all.forEach(({ element, box }) => {
      const now = state(element)
      if (isContent(element)) {
        const gone = hiddenRoot(element, box)
        if (!gone && now.opacity >= 0.9) shown.add(element)
        if (placed(box, loose) && !shown.has(element)) {
          const atEnd = top() >= end() - 2 && end() > 2
          if (gone && !excused(gone.root, element)) add(atEnd ? "stuck at page end" : "stuck hidden", [gone.root], `${gone.why}${quote(gone.root)}`)
          else if (!gone && now.opacity < 0.9 && now.faded) {
            const track = tracks.get(now.faded)
            if (track && track.high - track.low > 0.05 && track.high < 0.95 && !takingTurns(now.faded) && !excused(now.faded, element)) add(atEnd ? "stuck at page end" : "stuck faded", [now.faded], `opacity rests at ${fine(now.opacity)}${quote(now.faded)}`)
          }
        }
      }
      if (hasText(element) && now.visible && now.opacity >= 0.5 && !now.quiet && !drifting(element) && !tucked(element)) {
        const block = blockOf(element)
        const entry = texts.get(block) || { block, parts: [] }
        texts.set(block, entry)
        const size = parseFloat(css(element).fontSize)
        lines(element).forEach((line) => entry.parts.push({ element, line, size, clip: now.within, owner: now.owner, slidesX: now.slidesX, slidesY: now.slidesY, pin: now.pin }))
      }
    })

    all.forEach(({ element, box }) => {
      const track = tracks.get(element)
      const style = css(element)
      if (!track || !placed(box, loose) || !/static|relative/.test(style.position) || drifting(element)) return
      const place = matrix(style)
      const off = Math.abs(place.x) + Math.abs(place.y)
      if (off < 4 && place.scale > 0.95) return
      const peers = [...(element.parentElement?.children ?? [])].filter((peer) => peer !== element && kind(peer) === kind(element))
      const done = peers.filter((peer) => {
        const other = matrix(css(peer))
        return Math.abs(other.x) + Math.abs(other.y) < 1 && Math.abs(other.scale - 1) < 0.01 && !other.turned && state(peer).opacity > 0.9
      })
      const alive = track.moved || peers.some((peer) => tracks.get(peer)?.moved)
      if (!done.length || !alive || state(element).quiet || state(element).fixed || inside(element, layered)) return
      add("stuck shifted", [element], `rests ${round(place.x)}, ${round(place.y)} px away at scale ${fine(place.scale)}; its neighbours reach their place${quote(element)}`, true, [place.x, place.y, place.scale * 100])
    })

    texts.forEach(({ block, parts }) => {
      let side = null
      let worst = 0
      let owner = null
      const visibleParts = parts.filter(({ line, clip }) => Math.min(line.right, clip.right) - Math.max(line.left, clip.left) > 1 && Math.min(line.bottom, clip.bottom) - Math.max(line.top, clip.top) > 1)
      parts.forEach((part) => {
        if (part.element.closest("textarea,select") || inside(part.element, layered)) return
        const style = css(part.element)
        if (style.textOverflow === "ellipsis" || css(block).textOverflow === "ellipsis" || (part.owner && css(part.owner).webkitLineClamp !== "none") || css(block).webkitLineClamp !== "none") return
        const { line, clip, size } = part
        const overlapX = Math.min(line.right, clip.right) - Math.max(line.left, clip.left)
        const overlapY = Math.min(line.bottom, clip.bottom) - Math.max(line.top, clip.top)
        if (overlapX < 1 || (overlapY < 1 && !visibleParts.some(({ owner: other, element }) => other === part.owner && element === part.element))) return
        const across = !part.slidesX && !travelsAcross(part.element, part.owner)
        const edge = 2 + size * 0.06
        const deep = 2 + line.height * 0.26
        const tries = [
          across && ["left", clip.left - line.left, edge, part.owner],
          across && ["right", line.right - clip.right, edge, part.owner],
          across && ["left", -line.left, edge, null],
          across && ["right", line.right - innerWidth, edge, null],
          !part.slidesY && ["top", clip.top - line.top, deep, part.owner],
          !part.slidesY && ["bottom", line.bottom - clip.bottom, deep, part.owner],
        ].filter(Boolean)
        tries.forEach(([name, amount, allowed, by]) => {
          if (amount <= allowed || amount <= worst) return
          worst = amount
          side = name
          owner = by
        })
      })
      if (side && placed(block.getBoundingClientRect(), true) && parts.some((part) => placed(part.line, loose || side === "left" || side === "right"))) {
        add("text cut off", [block], `${round(worst)} px cut at the ${side} by ${owner ? path(owner) : "the screen edge"}${quote(block)}`, true, [worst])
        return
      }
      let holder = block
      let free = true
      while (holder && holder !== document.body) {
        const style = css(holder)
        const lined = ["Top", "Right", "Bottom", "Left"].filter((name) => parseFloat(style[`border${name}Width`]) > 0 && style[`border${name}Style`] !== "none" && solid(style[`border${name}Color`]) > 0.1).length > 1
        if (solid(style.backgroundColor) > 0.1 || lined || (style.backgroundImage !== "none" && style.webkitBackgroundClip !== "text")) break
        if (/absolute|fixed/.test(style.position) || matrix(style).turned) free = false
        holder = holder.parentElement
      }
      if (!free || !holder || holder === document.body || css(holder).display === "inline" || inside(block, layered)) return
      const box = holder.getBoundingClientRect()
      const track = matrix(css(holder))
      if (track.turned) return
      parts.forEach(({ line, size, clip }) => {
        if (!placed(line, loose) || line.right <= clip.left || line.left >= clip.right || line.top >= clip.bottom || line.bottom <= clip.top) return
        const out = [["left", box.left - line.left, 2 + size * 0.06], ["right", line.right - box.right, 2 + size * 0.06], ["top", box.top - line.top, 2 + line.height * 0.3], ["bottom", line.bottom - box.bottom, 2 + line.height * 0.3]].filter(([, amount, allowed]) => amount > allowed).sort((a, b) => b[1] - a[1])[0]
        if (out) add("text spills out", [block], `${round(out[1])} px past the ${out[0]} of ${path(holder)}${quote(block)}`, true, [out[1]])
      })
    })

    const blocks = [...texts.values()].flatMap(({ block, parts }) => {
      const cores = parts.flatMap((part) => {
        const trim = part.line.height * 0.22
        const core = narrow({ left: part.line.left + 1, right: part.line.right - 1, top: part.line.top + trim, bottom: part.line.bottom - trim }, narrow(part.clip, { left: 0, top: 0, right: innerWidth, bottom: innerHeight }))
        return core.right - core.left > 2 && core.bottom - core.top > 2 ? [{ ...core, element: part.element, pin: part.pin }] : []
      })
      if (!cores.length) return []
      return [{ block, cores, text: words(block), left: Math.min(...cores.map((core) => core.left)), right: Math.max(...cores.map((core) => core.right)), top: Math.min(...cores.map((core) => core.top)), bottom: Math.max(...cores.map((core) => core.bottom)) }]
    }).slice(0, 260)
    const clashes = []
    blocks.forEach((first, index) => {
      blocks.slice(index + 1).forEach((second) => {
        if (first.right <= second.left || second.right <= first.left || first.bottom <= second.top || second.bottom <= first.top) return
        if (first.block.contains(second.block) || second.block.contains(first.block) || first.text === second.text) return
        if (!placed(first, loose) && !placed(second, loose)) return
        let best = null
        first.cores.forEach((a) => second.cores.forEach((b) => {
          if (a.pin !== b.pin) return
          const both = narrow(a, b)
          const width = both.right - both.left
          const height = both.bottom - both.top
          if (width > 3 && height > 2 && (!best || width * height > best.area)) best = { a, b, area: width * height, width, height, x: (both.left + both.right) / 2, y: (both.top + both.bottom) / 2 }
        }))
        if (best) clashes.push({ first, second, ...best })
      })
    })
    if (clashes.length) {
      through(() => {
        clashes.slice(0, 60).forEach(({ first, second, a, b, width, height, x, y }) => {
          const stack = document.elementsFromPoint(x, y)
          const one = stack.findIndex((element) => a.element.contains(element) || element === a.element)
          const two = stack.findIndex((element) => b.element.contains(element) || element === b.element)
          if (one < 0 || two < 0) return
          const lower = Math.max(one, two)
          if (stack.slice(0, lower).some((layer) => !layer.contains(stack[lower]) && covers(layer))) return
          add("text over text", [first.block, second.block], `${round(width)} x ${round(height)} px shared:${quote(first.block)} and${quote(second.block)}`, true, [width, height])
        })
      })
    }

    const parents = new Set(all.map(({ element }) => element.parentElement).filter(Boolean))
    parents.forEach((parent) => {
      const style = css(parent)
      const flex = style.display.includes("flex")
      const grid = style.display.includes("grid")
      const stackedColumn = flex && style.flexDirection.startsWith("column")
      if (state(parent).quiet || inside(parent, layered)) return
      const items = [...parent.children].flatMap((element) => {
        const own = css(element)
        const box = element.getBoundingClientRect()
        if (!/static|relative/.test(own.position) || own.display === "none" || own.float !== "none" || box.width < 8 || box.height < 8 || !state(element).visible || state(element).opacity < 0.9 || state(element).quiet || matrix(own).turned || drifting(element)) return []
        if (!flex && !grid && !/^(block|list-item|flex|grid|table)$/.test(own.display)) return []
        return [{ element, box, own }]
      })
      if (items.length < 2 || (!flex && !grid && items.length < 3)) return
      const judge = (group, start, finish, choose, name) => {
        const byKind = Map.groupBy(group, (item) => `${kind(item.element)} ${choose(item)}`)
        byKind.forEach((members) => {
          if (members.length < 2) return
          const how = choose(members[0])
          if (how === "skip") return
          const value = (item) => (how === "end" ? item.box[finish] : how === "center" ? (item.box[start] + item.box[finish]) / 2 : item.box[start])
          const values = members.map(value)
          const cluster = values.map((one) => values.filter((other) => Math.abs(other - one) < 1).length)
          const strongest = Math.max(...cluster)
          if (members.length > 2 && strongest < members.length * 0.6) return
          const base = values[cluster.indexOf(strongest)]
          members.forEach((item) => {
            const off = value(item) - base
            if (Math.abs(off) < 1.5 || Math.abs(off) > 8 || !placed(item.box, loose)) return
            add("misaligned", [item.element], `${round(off)} px off the ${how === "center" ? "middle" : how === "end" ? finish : start} edge shared by its ${name}${quote(item.element)}`)
          })
        })
      }
      const reading = (value) => (/center/.test(value) ? "center" : /baseline/.test(value) ? "skip" : /end$|right/.test(value) ? "end" : "start")
      const groups = (start, finish) => {
        const sets = []
        items.forEach((item) => {
          const home = sets.find((set) => {
            const other = set[0]
            const shared = Math.min(item.box[finish], other.box[finish]) - Math.max(item.box[start], other.box[start])
            return shared > 0.5 * Math.min(item.box[finish] - item.box[start], other.box[finish] - other.box[start])
          })
          if (home) home.push(item)
          else sets.push([item])
        })
        return sets
      }
      if (grid || (flex && !stackedColumn)) {
        groups("top", "bottom").forEach((group) => judge(group, "top", "bottom", ({ own }) => reading(own.alignSelf === "auto" ? style.alignItems : own.alignSelf), "row"))
      }
      if (grid || stackedColumn || !flex) {
        groups("left", "right").forEach((group) => judge(group, "left", "right", ({ own }) => (stackedColumn ? reading(own.alignSelf === "auto" ? style.alignItems : own.alignSelf) : grid ? reading(own.justifySelf === "auto" ? style.justifyItems : own.justifySelf) : "start"), "column"))
      }
    })
    hits = found
    return found
  }

  const sideways = () => {
    const root = document.scrollingElement
    const extra = root.scrollWidth - root.clientWidth
    if (extra < 2) return null
    const old = root.scrollLeft
    root.scrollTo({ left: 60, behavior: "instant" })
    const moved = root.scrollLeft
    root.scrollTo({ left: old, behavior: "instant" })
    if (moved <= old) return null
    clear()
    let best = null
    everything().forEach((element) => {
      const now = state(element)
      if (now.fixed) return
      const box = element.getBoundingClientRect()
      const right = Math.min(box.right, now.clip.right)
      if (box.width && right > innerWidth + 1 && (!best || right > best.right + 0.5)) best = { element, right, width: box.width }
    })
    const mode = getComputedStyle(document.documentElement).overflowX
    const bodyMode = getComputedStyle(document.body).overflowX
    const held = mode !== "visible" ? /hidden|clip/.test(mode) : /hidden|clip/.test(bodyMode)
    return { kind: "sideways scroll", path: best ? path(best.element) : "html", detail: `page is ${extra} px wider than the screen${best ? `, element is ${round(best.width)} px wide and ends at ${round(best.right)}` : ""}${held ? "; only hidden by overflow on the page itself" : ""}`, y: Math.round(top()), severe: !held }
  }

  const compare = (old, now) => {
    const different = new Map()
    const lift = old.height === now.height ? 0 : (() => {
      const list = [...now.list].flatMap(([element, values]) => (old.list.has(element) ? [values[1] - old.list.get(element)[1]] : [])).sort((a, b) => a - b)
      return list[Math.floor(list.length / 2)] ?? 0
    })()
    now.list.forEach((values, element) => {
      const before = old.list.get(element)
      if (!before) return
      const inView = (box) => box[1] + box[3] > 0 && box[1] < innerHeight && box[0] < innerWidth && box[0] + box[2] > 0
      if (!inView(values) && !inView(before)) return
      const fade = Math.abs(values[4] - before[4])
      const unseen = values[4] < 3 && before[4] < 3
      const jump = Math.max(Math.abs(values[0] - before[0]), Math.abs(values[1] - before[1] - lift), Math.abs(values[2] - before[2]), Math.abs(values[3] - before[3]))
      if (fade > 3 || (jump > 1.2 && !unseen)) different.set(element, { fade: fade / 100, jump, before, values })
    })
    return new Map([...different].filter(([element]) => {
      if (different.has(element.parentElement)) return false
      return !state(element).fixed && !drifting(element) && !tucked(element) && !inside(element, layered)
    }))
  }
  const remember = () => {
    const list = sample()
    list.forEach((values, element) => {
      values[4] = state(element).visible ? state(element).opacity * 100 : 0
      values.length = 5
    })
    return { list, height: scroller().scrollHeight }
  }
  const say = ({ fade, jump, before, values }, from, to) => `${jump > 1.2 ? `${round(jump)} px apart` : ""}${jump > 1.2 && fade > 0.03 ? ", " : ""}${fade > 0.03 ? `opacity ${fine(before[4] / 100)} ${from}, ${fine(values[4] / 100)} ${to}` : ""}`

  const move = async (goal, turns = 6) => {
    const from = top()
    const area = scroller()
    moving = true
    for (let turn = 1; turn <= turns; turn++) {
      area.scrollTo({ top: from + ((goal - from) * turn) / turns, behavior: "instant" })
      await frame()
      if (turn === Math.ceil(turns / 2)) sample()
    }
    moving = false
    return top()
  }

  const beat = (now) => {
    if (moving) gaps.push(now - previous)
    previous = now
    if (beats++ % 6 === 0) {
      const names = new Set()
      document.getAnimations().slice(0, 400).forEach((animation) => {
        const target = animation.effect?.target
        if (!target || animation.playState !== "running") return
        const keys = animation.transitionProperty ? [animation.transitionProperty.replace(/-(\w)/g, (_, letter) => letter.toUpperCase())] : animation.effect.getKeyframes().flatMap(Object.keys)
        if (keys.some((key) => heavy.includes(key))) names.add(target)
      })
      names.forEach((element) => touched.add(element))
    }
    if (touched.size > 3) {
      pushed.frames += 1
      if (touched.size > pushed.most) {
        pushed.most = touched.size
        pushed.names = [...touched].slice(0, 3).map(path)
        pushed.y = Math.round(document.scrollingElement?.scrollTop ?? 0)
      }
    }
    touched = new Set()
    requestAnimationFrame(beat)
  }
  requestAnimationFrame(beat)
  new MutationObserver((records) => {
    new Set(records.map((record) => record.target)).forEach((element) => {
      if (!element.style) return
      const values = heavy.map((name) => element.style[name]).join("|")
      const old = styles.get(element)
      styles.set(element, values)
      if (old !== undefined && old !== values) touched.add(element)
    })
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ["style"] })
  try {
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => {
      if (!entry.hadRecentInput) shifts.push({ value: entry.value, names: (entry.sources ?? []).flatMap(({ node }) => (node?.nodeType === 1 ? [path(node)] : [])) })
    })).observe({ type: "layout-shift", buffered: true })
  } catch {}

  const covered = () => {
    clear()
    return through(() => {
      const first = document.elementFromPoint(innerWidth / 2, innerHeight / 2)
      let holder = null
      for (let node = first; node && node !== document.body && node !== document.documentElement; node = node.parentElement) if (css(node).position === "fixed") holder = node
      if (!holder) return null
      const box = holder.getBoundingClientRect()
      return box.width >= innerWidth * 0.95 && box.height >= innerHeight * 0.95 && covers(holder) && document.body.innerText.trim().length > holder.innerText.trim().length + 40 ? path(holder) : null
    })
  }

  window.__check = {
    ready: async (longest) => {
      const begun = performance.now()
      const late = () => performance.now() - begun > longest
      while (document.readyState !== "complete" && !late()) await wait(60)
      await Promise.race([document.fonts.ready, wait(1500)])
      await wait(500)
      while (covered() && !late()) await wait(200)
      await settle(Math.min(3500, Math.max(400, longest - (performance.now() - begun))), 450)
      const total = shifts.reduce((sum, shift) => sum + shift.value, 0)
      const largest = [...shifts].sort((a, b) => b.value - a.value)[0]
      return { covered: covered(), end: end(), top: top(), title: document.title, shift: Math.round(total * 1000) / 1000, shifted: largest?.names.slice(0, 2) ?? [] }
    },
    move,
    end,
    reach: (share) => (reach = share + 0.02),
    rest: async (goal, save) => {
      await settle()
      deepest = Math.max(deepest, top())
      const side = sideways()
      const found = inspect()
      found.forEach((item, key) => {
        const known = suspects.get(key)
        const central = Math.abs(item.middle - innerHeight * 0.45)
        if (!known) suspects.set(key, { ...item, central })
        else if (central < known.central) Object.assign(known, item, { central })
      })
      if (save) past.set(goal, remember())
      return { top: top(), side }
    },
    recheck: async (goal) => {
      const now = remember()
      if (!compare(past.get(goal), now).size) return false
      await settle()
      inspect()
      past.set(goal, remember())
      return true
    },
    firstTime: (goal, keys) => {
      const list = new Map([...past.get(goal).list].map(([element, values]) => [address(element), values]))
      return keys.map((key) => list.get(key) ?? null)
    },
    freshly: async (keys) => {
      await settle()
      const list = new Map([...remember().list].map(([element, values]) => [address(element), values]))
      return keys.map((key) => list.get(key) ?? null)
    },
    back: async (goal) => {
      await settle()
      const old = past.get(goal)
      const now = remember()
      markShown()
      const found = compare(old, now)
      return [...found].map(([element, change]) => ({ key: address(element), path: path(element), y: goal, detail: say(change, "on the way down", "on the way back"), size: change.jump + change.fade * 100 }))
    },
    doubts: () => {
      clear()
      suspects.forEach((item, key) => {
        const pin = item.root.isConnected ? state(item.root).pin : null
        if (/hidden|faded/.test(item.kind) && pin && css(pin).position === "sticky" && pin.parentElement.getBoundingClientRect().bottom + top() > deepest + innerHeight + 2) suspects.delete(key)
        if (/hidden|faded|end/.test(item.kind) && [item.root, ...item.root.querySelectorAll("*")].some((element) => shown.has(element))) suspects.delete(key)
        if (item.kind === "stuck shifted" && [...suspects.values()].some((other) => other.root === item.root && /hidden|faded|end/.test(other.kind))) suspects.delete(key)
      })
      return [...suspects.values()].map(({ key, y, middle }) => ({ key, y, middle }))
    },
    confirm: async (keys) => {
      await settle()
      inspect(true)
      return keys.map((key) => {
        const item = suspects.get(key)
        const hit = hits.get(key) ?? (item.kind === "stuck at page end" ? hits.get(key.replace("at page end", "hidden")) ?? hits.get(key.replace("at page end", "faded")) : hits.get(key.replace(/^stuck (hidden|faded)/, "stuck at page end")))
        const base = item.again ?? (item.kind === "stuck shifted" ? item.value : null)
        const steady = hit && (!hit.value || !base || hit.value.every((value, index) => Math.abs(value - base[index]) < 1))
        if (steady) {
          item.again = hit.value
          return true
        }
        suspects.delete(key)
        return false
      })
    },
    suspects: () => [...suspects.values()].map(({ key, kind: type, path: where, detail, y, severe }) => ({ key, kind: type, path: where, detail, y, severe })),
    keep: async (name) => {
      await settle()
      past.set(name, remember())
      return true
    },
    versus: (first, second) => {
      clear()
      return [...compare(past.get(first), past.get(second))].map(([element, change]) => ({ key: address(element), detail: say(change, "coming from above", "coming from below") }))
    },
    watch: async (ms) => {
      const first = remember()
      const begun = performance.now()
      const moved = new Set()
      while (performance.now() - begun < ms) {
        await wait(150)
        changes(first.list, remember().list).forEach((element) => {
          moved.add(address(element))
          restless.add(element)
        })
      }
      return [...moved]
    },
    visible: async () => {
      await settle()
      clear()
      return nearby(0).flatMap(({ element, box }) => (isContent(element) && placed(box) && !hiddenRoot(element, box) && state(element).opacity >= 0.9 && !state(element).fixed && !inside(element, layered) && !drifting(element) ? [address(element)] : []))
    },
    lost: async (addresses) => {
      await settle()
      clear()
      const wanted = new Set(addresses)
      const list = new Map()
      nearby(1).forEach(({ element, box }) => {
        if (!isContent(element) || !wanted.has(address(element))) return
        const gone = hiddenRoot(element, box)
        const now = state(element)
        if (!gone && now.opacity >= 0.9) return
        const root = gone?.root ?? now.faded ?? element
        if (excused(root, element)) return
        list.set(path(root), { path: path(root), detail: `${gone?.why ?? `opacity ${fine(now.opacity)}`}${quote(root)}, though it was visible here before the reload` })
      })
      return [...list.values()]
    },
    files: async () => {
      const broken = []
      for (const image of document.images) {
        if (!image.currentSrc && !image.getAttribute("src")) continue
        if (image.complete && !image.naturalWidth) {
          const fine = await Promise.race([image.decode().then(() => true, () => false), wait(400).then(() => false)])
          if (!fine) broken.push({ kind: "failed image", path: path(image), detail: image.currentSrc || image.src, y: Math.round(image.getBoundingClientRect().top + top()) })
        }
      }
      performance.getEntriesByType("resource").forEach((entry) => {
        if (entry.responseStatus >= 400 && !/favicon|\.map$/.test(entry.name) && !broken.some(({ detail }) => detail === entry.name)) broken.push({ kind: /\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(entry.name) ? "failed image" : "failed file", path: entry.initiatorType, detail: `${entry.name} answered ${entry.responseStatus}`, y: null })
      })
      return broken
    },
    timing: () => {
      const sorted = [...gaps].sort((a, b) => a - b)
      return { frames: gaps.length, slowest5percent: round(sorted[Math.floor(sorted.length * 0.95)] ?? 0), longFrames: gaps.filter((gap) => gap > 50).length, longest: round(sorted.at(-1) ?? 0), pushed }
    },
  }
}

const spread = (list, amount) => (list.length <= amount ? list : Array.from({ length: amount }, (_, index) => list[Math.round((index * (list.length - 1)) / (amount - 1))]))

async function examine(width) {
  const height = width < 600 ? 780 : 800
  const begun = Date.now()
  const deadline = begun + limit
  const left = () => deadline - Date.now()
  const result = { width, height, faults: [], warnings: [], cutShort: [] }
  const add = (fault) => {
    const list = fault.severe === false ? result.warnings : result.faults
    const { severe, key, ...rest } = fault
    list.push(rest)
  }
  const page = await open({ width, height })
  const ask = (expression, longest = 15000) => {
    let timer
    const slow = new Promise((_, fail) => (timer = setTimeout(() => fail(new Error("slow")), Math.max(500, Math.min(longest, left() + 1500)))))
    return Promise.race([page.js(expression), slow]).finally(() => clearTimeout(timer))
  }
  const call = (name, ...values) => ask(`window.__check.${name}(${values.map((value) => JSON.stringify(value)).join(",")})`)
  const resting = []
  const inMotion = []
  let frames = []
  let stage = "loading"
  try {
    await page.early(`(${probe})()`)
    const stop = await page.record((frame) => frames.push(frame))
    const answer = await page.go(url)
    if (answer.result?.errorText) throw new Error(`The page did not open: ${answer.result.errorText}`)
    for (let tries = 0; tries < 40 && !(await ask("Boolean(window.__check && document.body && location.href !== 'about:blank')")); tries++) await sleep(100)
    const first = await call("ready", Math.min(14000, limit * 0.35))
    const opening = spread(frames, 5).map((frame) => ({ ...frame, label: `opening, ${Math.max(0, Math.round(frame.time - begun))} ms` }))
    result.title = first.title
    result.loadShift = first.shift
    if (first.shift > 0.1) add({ kind: "layout shift", path: first.shifted.join("  and  ") || "page", y: 0, detail: `score ${first.shift} while loading, 0.1 is the most allowed` })
    if (first.covered) {
      add({ kind: "covered", path: first.covered, y: 0, detail: "a full-screen layer still covers the page after loading", severe: false })
      result.cutShort.push("a full-screen layer never left, so results may be incomplete")
    }

    stage = "scrolling down"
    const sides = new Map()
    const goals = []
    let share = Math.min(0.85, Math.max(0.45, first.end / height / ((limit * 0.45) / 800)))
    let goal = 0
    let steps = 0
    const started = Date.now()
    while (true) {
      const finish = await call("end")
      goal = Math.min(goal, finish)
      frames = []
      await call("reach", share)
      const reached = await call("move", goal)
      const halfway = frames.at(-1)
      const { top, side } = await call("rest", Math.round(goal), true)
      if (Math.abs(reached - goal) > 3) result.steered = true
      if (side && (!sides.has(side.path) || side.severe)) sides.set(side.path, sides.get(side.path) ?? side)
      goals.push(Math.round(goal))
      if (halfway && steps) inMotion.push({ data: halfway.data, y: Math.round(top) })
      let data = await page.picture()
      if (await call("recheck", Math.round(goal))) data = await page.picture()
      resting.push({ data, y: Math.round(top) })
      steps += 1
      if (goal >= finish - 1) break
      const room = Math.max(1, (left() - limit * 0.42) / ((Date.now() - started) / steps))
      share = Math.min(0.95, Math.max(0.45, (finish - goal) / height / room))
      if (left() < limit * 0.27) {
        result.cutShort.push(`time ran out at ${Math.round(goal)} of ${Math.round(finish)} px, the rest of the page was not checked`)
        break
      }
      goal += height * share
    }
    const pace = (Date.now() - started) / steps
    result.pageHeight = goals.at(-1) + height
    result.rests = steps
    if (goals.length === 1) {
      const locked = await ask("document.documentElement.scrollHeight > innerHeight + 2 || document.querySelectorAll('canvas').length > 0 && document.body.innerText.length > 2000")
      if (locked) result.cutShort.push("the page did not scroll, only the first screen was checked")
    }
    const sideList = [...sides.values()]
    sideList.slice(0, 3).forEach(add)

    stage = "scrolling back up"
    const doubted = new Set((await call("doubts")).map(({ y, middle }) => Math.round((y + middle) / 60))).size
    const allowance = Math.max(6, Math.floor((left() - limit * 0.2 - Math.min(doubted, 8) * 1300) / pace))
    const returning = spread([...goals].reverse().slice(1), allowance)
    const turned = new Map()
    let compared = 0
    for (const spot of returning) {
      if (left() < limit * 0.16) break
      await call("move", spot, 8)
      const found = await call("back", spot)
      compared += 1
      found.forEach((item) => {
        const known = turned.get(item.key)
        if (!known || known.size < item.size) turned.set(item.key, item)
      })
    }
    result.comparedOnReturn = compared
    if (compared < Math.min(goals.length - 1, 6)) result.cutShort.push(`only ${compared} of ${goals.length - 1} positions were compared on the way back up`)

    stage = "confirming"
    const waiting = new Map()
    ;(await call("doubts")).forEach(({ key, y, middle }) => {
      const spots = [0.45, 0.3].map((share) => Math.max(0, Math.round((y + middle - height * share) / 40) * 40))
      const id = spots.join()
      const entry = waiting.get(id) ?? { spots, keys: [] }
      entry.keys.push(key)
      waiting.set(id, entry)
    })
    const unsure = new Set([...waiting.values()].flatMap(({ keys }) => keys))
    for (const { spots, keys } of waiting.values()) {
      if (left() < limit * 0.1) break
      let remaining = keys
      for (const spot of spots) {
        if (!remaining.length) break
        await call("move", Math.max(0, spot - height * 0.3), 1)
        await call("move", spot, 3)
        const held = await call("confirm", remaining)
        remaining = remaining.filter((_, index) => held[index])
      }
      keys.forEach((key) => unsure.delete(key))
    }
    if (unsure.size) result.cutShort.push(`${unsure.size} suspicions were not checked a second time, see the warnings`)
    const confirmed = await call("suspects")
    confirmed.forEach((item) => {
      if (unsure.has(item.key)) add({ ...item, detail: `${item.detail} (not checked a second time)`, severe: false })
      else add(item)
    })

    const onlyOnce = []
    const spots = Map.groupBy([...turned.values()].sort((a, b) => b.size - a.size), ({ y }) => y)
    let skipped = 0
    for (const [spot, items] of [...spots].slice(0, 6)) {
      if (left() < limit * 0.12) {
        skipped += items.length
        continue
      }
      const above = Math.max(0, spot - height * 0.7)
      const below = spot + height * 0.7
      for (const [name, from] of [["above", above], ["below", below], ["again", above]]) {
        await call("move", from, 4)
        await sleep(200)
        await call("move", spot, 4)
        await call("keep", name)
      }
      const direction = new Map((await call("versus", "above", "below")).map((item) => [item.key, item.detail]))
      const wander = new Set((await call("versus", "above", "again")).map((item) => item.key))
      const once = items.filter(({ key }) => !direction.has(key) && !wander.has(key))
      const alive = new Set(once.length ? await call("watch", Math.min(5200, Math.max(800, left() - limit * 0.1))) : [])
      items.forEach((item) => {
        if (wander.has(item.key) || alive.has(item.key)) return
        if (direction.has(item.key)) add({ kind: "not reversible", path: item.path, y: spot, detail: direction.get(item.key) })
        else onlyOnce.push(item)
      })
    }
    skipped += [...spots].slice(6).reduce((sum, [, items]) => sum + items.length, 0)
    if (skipped) add({ kind: "not reversible", path: "page", y: null, detail: `${skipped} more elements differed between down and up but were not checked a second time`, severe: false })

    const known = new Map()
    for (const [spot, items] of Map.groupBy(onlyOnce, ({ y }) => y)) {
      const keys = items.map(({ key }) => key)
      const values = await call("firstTime", spot, keys)
      keys.forEach((key, index) => known.set(key, values[index]))
    }

    const broken = await call("files")
    broken.forEach(add)
    const timing = await call("timing")
    result.frames = timing
    if (timing.slowest5percent > 40 || timing.longFrames > 3) add({ kind: "slow frames", path: "page", y: null, detail: `95% of frames within ${timing.slowest5percent} ms, ${timing.longFrames} longer than 50 ms, longest ${timing.longest} ms (rough, headless)`, severe: false })
    if (timing.pushed.frames > 2) add({ kind: "layout animation", path: timing.pushed.names.join("  and  "), y: timing.pushed.y, detail: `size, position or margin changed on up to ${timing.pushed.most} elements at once in ${timing.pushed.frames} frames`, severe: false })

    stage = "reloading half way down"
    if (goals.length > 1 && left() > 2500) {
      const middle = goals[Math.floor(goals.length / 2)]
      await call("move", middle, 4)
      const before = await call("visible")
      await page.send("Page.reload")
      await sleep(250)
      for (let tries = 0; tries < 40 && !(await ask("Boolean(window.__check && document.body)")); tries++) await sleep(100)
      const again = await call("ready", Math.max(1500, Math.min(12000, left() - 1500)))
      if (Math.abs(again.top - middle) > 2) await call("move", middle, 2)
      let lost = await call("lost", before)
      if (lost.length) {
        await sleep(900)
        lost = await call("lost", before)
      }
      lost.forEach((item) => add({ kind: "stuck after reload", y: middle, ...item }))
      resting.push({ data: await page.picture(), y: middle, after: true })
      result.reloaded = true
    } else if (goals.length > 1) result.cutShort.push("no time left for the reload check")

    stage = "repeating first arrivals"
    if (onlyOnce.length) {
      const severe = left() > 4000 && known.size > 0
      if (severe) {
        await page.go("about:blank")
        await sleep(150)
        await page.go(url)
        await sleep(200)
        for (let tries = 0; tries < 40 && !(await ask("Boolean(window.__check && document.body)")); tries++) await sleep(100)
        await call("ready", Math.max(1500, Math.min(12000, left() - 2500)))
      }
      for (const [spot, items] of [...Map.groupBy(onlyOnce, ({ y }) => y)].sort((a, b) => a[0] - b[0])) {
        const sure = severe && left() > 1200
        const keys = items.map(({ key }) => key)
        if (sure) {
          await call("move", Math.max(0, spot - height * 0.7), 2)
          await call("move", spot, 4)
        }
        const fresh = sure ? await call("freshly", keys) : []
        items.forEach((item, index) => {
          const old = known.get(item.key)
          if (sure && !(old && fresh[index]?.every((value, place) => Math.abs(value - old[place]) < 3))) return
          add({ kind: "not reversible", path: item.path, y: spot, detail: `${item.detail}; it plays once and does not go back${sure ? "" : " (not checked a second time)"}`, severe: sure })
        })
      }
    }
    await stop()
    result.pictures = opening
  } catch (error) {
    if (error.message !== "slow") {
      if (stage === "loading") result.failed = error.message
      result.cutShort.push(`stopped while ${stage}: ${error.message.split("\n")[0]}`)
    } else result.cutShort.push(`time ran out while ${stage}`)
  }
  new Map(page.errors.map((error) => [String(error).split("\n")[0], error])).forEach((_, text) => add({ kind: "console error", path: "console", y: null, detail: text.slice(0, 220) }))
  await page.close().catch(() => {})

  const marked = new Set([...result.faults, ...result.warnings].map(({ y }) => y).filter((y) => y !== null))
  const chosen = new Set([...resting.filter(({ y, after }) => after || marked.has(y)).slice(0, 12), ...spread(resting, 14)])
  const label = (y) => [...new Set(result.faults.filter((fault) => fault.y === y).map(({ kind }) => kind))].slice(0, 2).join(", ")
  const pictures = resting.flatMap((shot) => {
    if (!chosen.has(shot)) return []
    const before = shot.after ? null : inMotion.find(({ y }) => y === shot.y)
    const rest = { data: shot.data, label: `${shot.after ? "after reload" : "resting"}, ${shot.y}px ${shot.after ? "" : label(shot.y)}` }
    return before ? [{ data: before.data, label: `moving, to ${shot.y}px` }, rest] : [rest]
  })
  await sheet(join(out, `sheet-${width}.jpg`), [...(result.pictures ?? []), ...pictures], width < 600 ? 8 : 5).catch(() => {})
  delete result.pictures
  result.seconds = Math.round((Date.now() - begun) / 1000)
  return result
}

const results = []
const queue = [...widths]
await Promise.all(
  Array.from({ length: Math.min(3, queue.length) }, async () => {
    while (queue.length) {
      const width = queue.shift()
      results.push(await examine(width).catch((error) => ({ width, faults: [], warnings: [], cutShort: [error.message], failed: error.message })))
    }
  }),
)
results.sort((a, b) => a.width - b.width)
const faults = results.reduce((sum, result) => sum + result.faults.length, 0)
const partial = results.some((result) => result.cutShort.length)
writeFileSync(join(out, "report.json"), JSON.stringify({ url, faults, complete: !partial, results }, null, 2))

const show = (list, mark) => {
  const groups = Map.groupBy(list, ({ kind, path, detail }) => `${kind}|${path.replace(/\d+/g, "n")}|${kind === "misaligned" || kind === "console error" ? detail : ""}`)
  ;[...groups.values()].slice(0, 25).forEach((group) => {
    const { kind, path, y, detail } = group[0]
    console.log(`  ${mark} ${kind}${group.length > 1 ? ` (${group.length} alike)` : ""} | ${path} | ${y === null ? "whole page" : `scroll ${y}`} | ${detail}`)
  })
  if (groups.size > 25) console.log(`  ${mark} and ${groups.size - 25} more in report.json`)
}
results.forEach((result) => {
  const verdict = result.failed ? "not checked" : result.faults.length ? `${result.faults.length} faults` : result.cutShort.length ? "no faults found, but NOT fully checked" : "clean"
  console.log(`\n${result.width}px: ${verdict}, ${result.warnings.length} warnings, ${result.seconds ?? 0}s, ${result.rests ?? 0} rests down, ${result.comparedOnReturn ?? 0} of them compared going up`)
  result.cutShort.forEach((reason) => console.log(`  ! cut short: ${reason}`))
  show(result.faults, "x")
  show(result.warnings, "~")
  if (result.frames) console.log(`  frames: 95% within ${result.frames.slowest5percent} ms, ${result.frames.longFrames} long; load shift ${result.loadShift}`)
})
console.log(`\n${faults ? `${faults} faults.` : partial ? results.some((result) => result.failed) ? "The page could not be checked." : "No faults found, but the check is incomplete. Raise --limit." : "Clean."} Saved in ${out}`)
process.exit(faults ? 1 : partial ? 2 : 0)
