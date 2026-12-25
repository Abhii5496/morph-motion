import { mkdirSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { open, options, sheet, sleep } from "./browser.mjs"

const given = options(process.argv.slice(2))
const url = given._[0]
if (!url) {
  console.log(
    "node study.mjs <url> [--out folder] [--width 1280] [--height 800] [--steps 20] [--load 5000] [--limit 45]",
  )
  process.exit(1)
}
const width = Number(given.width) || 1280
const height = Number(given.height) || 800
const steps = Number(given.steps) || 20
const load = Number(given.load) || 5000
const out = resolve(given.out || `study-${new URL(url).hostname}`)
const deadline = Date.now() + (Number(given.limit) || 45) * 1000
const late = () => Date.now() > deadline
mkdirSync(out, { recursive: true })

const recorder = `(() => {
  const props = ["opacity","transform","translate","scale","rotate","clipPath","filter","width","height","borderRadius","backgroundColor","color"]
  const traces = new Map()
  const gaps = []
  let shift = 0
  const name = (element) => {
    const label = (element.getAttribute("class") || "").trim().split(/\\s+/).slice(0, 2).join(".")
    return element.tagName.toLowerCase() + (element.id ? "#" + element.id : "") + (label ? "." + label : "")
  }
  const note = (element) => {
    if (!(element instanceof Element) || (!traces.has(element) && traces.size > 1200)) return
    const entry = traces.get(element) || { name: name(element), points: [] }
    traces.set(element, entry)
    if (entry.points.length > 500) return
    const point = { t: Math.round(performance.now()), y: Math.round(scrollY) }
    props.forEach((prop) => { const value = element.style[prop]; if (value) point[prop] = value })
    entry.points.push(point)
  }
  new MutationObserver((records) => records.forEach((record) => note(record.target)))
    .observe(document, { subtree: true, attributes: true, attributeFilter: ["style"] })
  try { new PerformanceObserver((list) => list.getEntries().forEach((entry) => { if (!entry.hadRecentInput) shift += entry.value })).observe({ type: "layout-shift", buffered: true }) } catch {}
  const css = new Map()
  let last = performance.now()
  let count = 0
  const beat = (now) => {
    gaps.push(now - last)
    last = now
    if (count++ % 8 === 0) document.getAnimations().slice(0, 300).forEach((animation) => {
      const effect = animation.effect
      const target = effect && effect.target
      if (!target || animation.playState === "finished") return
      const timing = effect.getTiming()
      const frames = effect.getKeyframes()
      const changed = [...new Set(frames.flatMap((frame) => Object.keys(frame)))].filter((key) => !["offset","computedOffset","easing","composite"].includes(key))
      const id = name(target) + changed.join() + (animation.animationName || animation.transitionProperty || "")
      if (css.has(id) || css.size > 400) return
      css.set(id, { name: name(target), kind: animation.constructor.name, changed, duration: timing.duration, delay: timing.delay, easing: frames[0] && frames[0].easing !== "linear" ? frames[0].easing : timing.easing, loops: timing.iterations === Infinity, scroll: !(animation.timeline instanceof DocumentTimeline), from: frames[0] && changed.slice(0, 3).map((key) => frames[0][key]), to: frames.at(-1) && changed.slice(0, 3).map((key) => frames.at(-1)[key]) })
    })
    requestAnimationFrame(beat)
  }
  requestAnimationFrame(beat)
  window.__study = () => ({ traces: [...traces.values()], css: [...css.values()], gaps, shift })
})()`

const numbers = (value) => (String(value).match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number)

const describe = ({ name, points }) => {
  if (points.length < 4) return null
  const changed = {}
  Object.keys(points.at(-1))
    .concat(Object.keys(points[0]))
    .filter((key, index, all) => key !== "t" && key !== "y" && all.indexOf(key) === index)
    .forEach((key) => {
      const values = points.map((point) => point[key]).filter(Boolean)
      if (new Set(values).size < 3) return
      changed[key] = [values[0], values[Math.floor(values.length / 2)], values.at(-1)]
    })
  if (!Object.keys(changed).length) return null
  const time = points.at(-1).t - points[0].t
  const travelled = Math.max(...points.map((point) => point.y)) - Math.min(...points.map((point) => point.y))
  const key = Object.keys(changed)[0]
  const series = points.map((point) => numbers(point[key] ?? "").reduce((sum, value) => sum + Math.abs(value), 0))
  const still = points.filter((point, index) => index && point.y === points[index - 1].y && series[index] !== series[index - 1]).length
  let burst = 0
  let started = points[0].t
  points.forEach((point, index) => {
    if (index && point.t - points[index - 1].t > 150) started = point.t
    burst = Math.max(burst, point.t - started)
  })
  return {
    name,
    updates: points.length,
    longestMove: burst,
    firstToLast: time,
    scrolled: travelled,
    driver: travelled < 40 ? "time" : still / points.length > 0.5 ? "scroll with easing after it" : "scroll",
    changed,
  }
}

const spread = (frames, amount) => {
  if (frames.length <= amount) return frames
  return Array.from({ length: amount }, (_, index) => frames[Math.round((index * (frames.length - 1)) / (amount - 1))])
}

const page = await open({ width, height })
const report = { url, width, height }
try {
  await page.early(recorder)
  let frames = []
  let stop = await page.record((frame) => frames.push(frame))
  const begun = Date.now()
  await page.go(url)
  await sleep(load)
  await stop()
  const opening = frames
  const opened = opening.map((frame) => ({ ...frame, label: `${Math.max(0, Math.round(frame.time - begun))} ms` }))
  report.openingFrames = opening.length
  report.title = await page.js("document.title")
  report.page = await page.js(`(() => {
    const has = (name) => { try { return Boolean(window[name]) } catch { return false } }
    const sources = [...document.scripts].map((script) => script.src).join(" ")
    const pinned = [...document.querySelectorAll("body *")].filter((element) => getComputedStyle(element).position === "sticky").length
    const fonts = [...new Set([...document.querySelectorAll("h1,h2,h3,p,a,button")].slice(0, 80).map((element) => getComputedStyle(element).fontFamily.split(",")[0]))].slice(0, 5)
    const large = [...document.querySelectorAll("h1,h2,h3")].map((element) => parseFloat(getComputedStyle(element).fontSize)).sort((a, b) => b - a).slice(0, 3)
    return { height: document.documentElement.scrollHeight, canvases: document.querySelectorAll("canvas").length, videos: document.querySelectorAll("video").length, sticky: pinned, fonts, largestHeadings: large,
      libraries: Object.entries({ gsap: has("gsap") || /gsap/i.test(sources), ScrollTrigger: has("ScrollTrigger"), Lenis: has("Lenis") || document.documentElement.classList.contains("lenis"), three: has("THREE") || has("__THREE__"), barba: has("barba"), webflow: has("Webflow"), next: has("__NEXT_DATA__") || has("next"), nuxt: has("__NUXT__") }).filter((pair) => pair[1]).map((pair) => pair[0]) }
  })()`)

  frames = []
  stop = await page.record((frame) => frames.push(frame))
  const scrolled = []
  const settled = []
  for (let step = 0; step < steps && !late(); step++) {
    const from = frames.length
    for (let turn = 0; turn < 4; turn++) {
      await page.wheel(width / 2, height / 2, height * 0.16)
      await sleep(70)
    }
    const moving = frames.at(-1)
    await sleep(320)
    const top = await page.js("Math.round(scrollY)")
    if (moving && frames.length > from) scrolled.push({ ...moving, label: `step ${step + 1}, moving, ${top}px` })
    settled.push({ data: await page.picture(), label: `step ${step + 1}, resting, ${top}px` })
  }
  await stop()
  const study = await page.js("window.__study()")

  const hovers = []
  const targets = await page.js(`(() => {
    const seen = new Set()
    return [...document.querySelectorAll("a,button,[role=button]")].flatMap((element) => {
      const box = element.getBoundingClientRect()
      const kind = element.tagName + (element.getAttribute("class") || "")
      if (seen.has(kind) || box.width < 30 || box.height < 14 || box.top < 0 || box.bottom > innerHeight || box.left < 0 || box.right > innerWidth) return []
      seen.add(kind)
      return [{ x: box.left + box.width / 2, y: box.top + box.height / 2, label: (element.innerText || kind).trim().slice(0, 24).replace(/[<>&]/g, "") }]
    }).slice(0, 5)
  })()`)
  for (const target of targets) {
    if (late()) break
    await page.move(3, 3)
    await sleep(250)
    await page.move(target.x, target.y)
    for (const wait of [90, 180, 380]) {
      await sleep(wait)
      hovers.push({ data: await page.picture(), label: `hover "${target.label}"` })
    }
  }

  const gaps = study.gaps.slice(5).sort((a, b) => a - b)
  report.cutShort = late()
  report.frames = {
    typical: Number(gaps[Math.floor(gaps.length / 2)]?.toFixed(1)),
    slowest5percent: Number(gaps[Math.floor(gaps.length * 0.95)]?.toFixed(1)),
    layoutShift: Number(study.shift.toFixed(3)),
  }
  const moves = study.traces.map(describe).filter(Boolean)
  const groups = new Map()
  moves.forEach((move) => {
    const key = `${move.name.replace(/\d+/g, "n")} ${Object.keys(move.changed)} ${move.driver}`
    const group = groups.get(key)
    if (group) group.alike += 1
    else groups.set(key, { ...move, alike: 1 })
  })
  report.moves = [...groups.values()].sort((a, b) => b.updates * b.alike - a.updates * a.alike).slice(0, 40)
  report.css = study.css.slice(0, 60)
  writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2))
  await page.close()
  await Promise.all([
    sheet(join(out, "opening.jpg"), spread(opened, 15)),
    sheet(join(out, "scroll.jpg"), spread(scrolled.flatMap((frame, index) => [frame, settled[index]]).filter(Boolean), 30)),
    sheet(join(out, "hover.jpg"), hovers, 3),
  ])
  console.log(`${report.title}\n${JSON.stringify(report.page)}\n${JSON.stringify(report.frames)}`)
  report.moves.slice(0, Number(given.show) || 14).forEach((move) =>
    console.log(`${move.alike}x ${move.name.slice(0, 60)} | ${move.driver} | ${move.longestMove}ms ${move.scrolled}px | ${Object.entries(move.changed).map(([key, values]) => `${key}: ${values.map((value) => value.slice(0, 60)).join(" > ")}`).join("; ").slice(0, 330)}`),
  )
  console.log(`Saved in ${out}`)
} catch (error) {
  await page.close().catch(() => {})
  console.error(error.message)
  process.exit(1)
}
