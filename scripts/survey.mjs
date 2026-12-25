import { mkdirSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { open, options, sheet, sleep } from "./browser.mjs"

const given = options(process.argv.slice(2))
const start = given._[0]
if (!start) {
  console.log(
    "node survey.mjs <url> [--out folder] [--pages 15] [--alike 2] [--limit 100]",
  )
  process.exit(1)
}
const first = new URL(start)
const most = Number(given.pages) || 15
const alike = Number(given.alike) || 2
const deadline = Date.now() + (Number(given.limit) || 100) * 1000
const out = resolve(given.out || `survey-${first.hostname}`)
mkdirSync(out, { recursive: true })

const risky = /log-?out|sign-?out|delete|remove|unsubscribe|add-to-cart|\/api\/|\/wp-admin|\.(pdf|zip|png|jpe?g|webp|svg|mp4|xml|json|txt)$/i
const clean = (address) => {
  const url = new URL(address)
  url.hash = ""
  url.search = ""
  url.pathname = url.pathname.replace(/\/index\.(html?|php)$/, "/")
  return url.href.replace(/\/$/, "") || url.href
}
const family = (address) => {
  const parts = new URL(address).pathname.split("/").filter(Boolean)
  return parts.length > 1 ? parts.slice(0, -1).join("/") : `page:${parts[0] ?? ""}`
}

const look = `(() => {
  const shown = (element) => { const box = element.getBoundingClientRect(); const style = getComputedStyle(element); return box.width > 40 && box.height > 40 && style.visibility !== "hidden" && style.display !== "none" }
  const text = (element, length) => (element?.innerText || "").replace(/\\s+/g, " ").trim().slice(0, length)
  let blocks = [document.querySelector("main") || document.body]
  for (let depth = 0; depth < 6 && blocks.length < 3; depth++) {
    blocks = blocks.flatMap((block) => { const inside = [...block.children].filter((child) => shown(child) && !["SCRIPT","STYLE","NOSCRIPT"].includes(child.tagName)); return inside.length ? inside : [block] })
  }
  const outer = [...document.querySelectorAll("body header, body footer")].filter((element) => shown(element) && !blocks.some((block) => block.contains(element)))
  const order = [...new Set([...blocks, ...outer])].map((element) => ({ element, top: element.getBoundingClientRect().top + scrollY })).sort((a, b) => a.top - b.top)
  const rows = (element) => Math.max(0, ...[element, ...element.querySelectorAll("*")].slice(0, 400).map((parent) => { const same = [...parent.children].filter(shown); return same.length > 2 && same.length < 40 && new Set(same.map((child) => child.tagName + child.className)).size <= 2 ? same.length : 0 }))
  const sections = order.slice(0, 40).map(({ element, top }) => {
    const style = getComputedStyle(element)
    return { kind: element.tagName.toLowerCase(), top: Math.round(top), height: Math.round(element.getBoundingClientRect().height), heading: text(element.querySelector("h1,h2,h3"), 80), words: (element.innerText || "").split(/\\s+/).filter(Boolean).length, pictures: element.querySelectorAll("img,picture,video,canvas").length, repeated: rows(element), forms: element.querySelectorAll("form,input,textarea").length, buttons: element.querySelectorAll("button,a[class*=btn],a[class*=button]").length, background: style.backgroundColor }
  })
  const tally = (values) => { const counts = {}; values.filter(Boolean).forEach((value) => { counts[value] = (counts[value] || 0) + 1 }); return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6).map((pair) => pair[0]) }
  const all = [...document.querySelectorAll("body *")].slice(0, 2500)
  const styles = all.map((element) => getComputedStyle(element))
  const has = (name) => { try { return Boolean(window[name]) } catch { return false } }
  const sources = [...document.scripts].map((script) => script.src).join(" ")
  const animations = document.getAnimations()
  return {
    title: document.title, description: document.querySelector('meta[name="description"]')?.content || "", height: document.documentElement.scrollHeight, scrollsInside: Boolean(window.__scroller), innerHeightOfList: window.__scroller?.scrollHeight ?? 0, sideways: document.documentElement.scrollWidth - innerWidth,
    sections,
    look: { fonts: tally(styles.map((style) => style.fontFamily.split(",")[0].replace(/"/g, ""))), textColours: tally(styles.map((style) => style.color)), backgrounds: tally(styles.map((style) => style.backgroundColor).filter((value) => value !== "rgba(0, 0, 0, 0)")), corners: tally(styles.map((style) => style.borderTopLeftRadius).filter((value) => value !== "0px")), headingSizes: tally([...document.querySelectorAll("h1,h2,h3")].map((element) => element.tagName + " " + getComputedStyle(element).fontSize)) },
    motion: { running: animations.length, looping: animations.filter((animation) => animation.effect?.getTiming().iterations === Infinity).length, sticky: styles.filter((style) => style.position === "sticky").length, fixed: all.filter((element, index) => styles[index].position === "fixed" && shown(element)).slice(0, 6).map((element) => element.tagName.toLowerCase() + " " + text(element, 30)), transitions: styles.filter((style) => style.transitionDuration.split(",").some((part) => parseFloat(part) > 0)).length },
    built: Object.entries({ next: has("__NEXT_DATA__") || has("next"), nuxt: has("__NUXT__"), webflow: has("Webflow"), wordpress: /wp-content|wp-includes/.test(document.documentElement.innerHTML.slice(0, 200000)), shopify: has("Shopify"), framer: Boolean(document.querySelector("[data-framer-name]")), gsap: has("gsap") || /gsap/i.test(sources), lenis: has("Lenis") || document.documentElement.classList.contains("lenis"), jquery: has("jQuery"), three: has("__THREE__"), bodyMovin: /lottie|bodymovin/i.test(sources) }).filter((pair) => pair[1]).map((pair) => pair[0]),
    pictures: { total: document.images.length, broken: [...document.images].filter((image) => image.complete && image.currentSrc && !image.naturalWidth).length, withoutText: [...document.images].filter((image) => !image.hasAttribute("alt")).length },
    links: [...document.querySelectorAll("a[href]")].map((link) => link.href)
  }
})()`

const pages = []
const skipped = []
const waiting = [start]
const seen = new Set()
const met = new Set([clean(start)])
const families = new Map()
let origin = first.origin

const visit = async (browser, address, width) => {
  await browser.go(address)
  await sleep(1300)
  for (let tries = 0; tries < 25; tries++) {
    if ((await browser.js("document.readyState").catch(() => "")) === "complete") break
    await sleep(200)
  }
  for (let tries = 0; tries < 48; tries++) {
    const covered = await browser.js(`(() => {
      const spots = [[0.5, 0.5], [0.12, 0.3], [0.88, 0.7]]
      const covers = spots.map(([x, y]) => {
        let element = document.elementFromPoint(innerWidth * x, innerHeight * y)
        while (element && element !== document.body) {
          const box = element.getBoundingClientRect()
          if (getComputedStyle(element).position === "fixed" && box.width >= innerWidth * 0.98 && box.height >= innerHeight * 0.98) return element
          element = element.parentElement
        }
        return null
      })
      return Boolean(covers[0]) && covers.every((element) => element === covers[0]) && covers[0].scrollHeight <= innerHeight * 1.2
    })()`)
    if (!covered) break
    await sleep(250)
  }
  await sleep(300)
  const frames = []
  const total = await browser.js(`(() => {
    const page = document.documentElement
    window.__scroller = null
    if (page.scrollHeight > innerHeight + 40) return page.scrollHeight
    const inside = [...document.querySelectorAll("body *")].filter((element) => element.scrollHeight > element.clientHeight + 80 && element.clientHeight > innerHeight * 0.5 && /auto|scroll/.test(getComputedStyle(element).overflowY)).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
    window.__scroller = inside || null
    return inside ? inside.scrollHeight - inside.clientHeight + innerHeight : page.scrollHeight
  })()`)
  const view = await browser.js("innerHeight")
  const stops = Math.min(width > 500 ? 18 : 12, Math.max(1, Math.ceil(total / (view * 0.95))))
  for (let stop = 0; stop < stops; stop++) {
    const top = stops === 1 ? 0 : Math.round((stop * (total - view)) / (stops - 1))
    await browser.js(`(window.__scroller || window).scrollTo({ top: ${top}, behavior: "instant" })`)
    await sleep(380)
    frames.push({ data: await browser.picture(), label: `${top}px` })
  }
  return frames
}

const worker = async () => {
  const browser = await open({ width: 1280, height: 800 })
  try {
    while (Date.now() < deadline && pages.length < most) {
      const address = waiting.shift()
      if (!address) {
        if (!busy) break
        await sleep(200)
        continue
      }
      busy += 1
      try {
        const before = browser.errors.length
        const frames = await visit(browser, address, 1280)
        const landed = await browser.js("location.href")
        const found = await browser.js(look)
        if (address === start) origin = new URL(landed).origin
        if (new URL(landed).origin !== origin) {
          skipped.push(`${address} leads to another site`)
        } else {
          const { links, ...facts } = found
          const place = clean(landed)
          if (place !== clean(address) && seen.has(place)) {
            skipped.push(`${address} leads to ${new URL(place).pathname}, probably needs signing in`)
            busy -= 1
            continue
          }
          seen.add(place)
          met.add(place)
          pages.push({ address: landed, ...facts, errors: [...new Set(browser.errors.slice(before))].slice(0, 5), frames })
          links.forEach((link) => {
            try {
              if (!/^https?:/.test(link) || new URL(link).origin !== origin) return
              const next = clean(link)
              if (next !== place) linked.add(next)
              if (met.has(next)) return
              met.add(next)
              if (risky.test(link)) return skipped.push(`${next} not opened on purpose`)
              const group = family(next)
              const count = families.get(group) ?? 0
              if (!group.startsWith("page:") && count >= alike) return skipped.push(`${next} looks like others in ${group}`)
              families.set(group, count + 1)
              waiting.push(next)
            } catch {}
          })
        }
      } catch (error) {
        skipped.push(`${address} failed: ${error.message.slice(0, 80)}`)
      }
      busy -= 1
    }
  } finally {
    await browser.close()
  }
}

const linked = new Set()
const listed = []
try {
  const answer = await fetch(new URL("/sitemap.xml", first), { signal: AbortSignal.timeout(8000) })
  if (answer.ok) {
    for (const [, address] of (await answer.text()).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
      const local = new URL(address)
      if (local.hostname.replace(/^www\./, "") !== first.hostname.replace(/^www\./, "")) continue
      const next = clean(new URL(local.pathname, first).href)
      listed.push(next)
      if (met.has(next) || risky.test(next)) continue
      met.add(next)
      const group = family(next)
      const count = families.get(group) ?? 0
      if (!group.startsWith("page:") && count >= alike) skipped.push(`${next} looks like others in ${group}`)
      else {
        families.set(group, count + 1)
        waiting.push(next)
      }
    }
  }
} catch {}

let busy = 0
await Promise.all([worker(), sleep(2500).then(worker)])
waiting.forEach((address) => skipped.push(`${address} not reached`))
pages.sort((a, b) => a.address.length - b.address.length)

const phone = await open({ width: 375, height: 800 })
const small = []
try {
  for (const page of pages.slice(0, 4)) {
    const frames = await visit(phone, page.address, 375)
    page.phoneSideways = await phone.js("document.documentElement.scrollWidth - innerWidth")
    frames.forEach((frame) => small.push({ ...frame, label: `${new URL(page.address).pathname} ${frame.label}` }))
  }
} finally {
  await phone.close()
}

const named = pages.map((page, index) => ({ page, file: `${String(index + 1).padStart(2, "0")}-${new URL(page.address).pathname.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home"}.jpg` }))
for (let index = 0; index < named.length; index += 3) {
  await Promise.all(named.slice(index, index + 3).map(({ page, file }) => sheet(join(out, file), page.frames, 3)))
}
if (small.length) await sheet(join(out, "phone.jpg"), small, 6)
const report = named.map(({ page: { frames, ...facts }, file }) => ({ picture: file, ...facts }))
writeFileSync(join(out, "survey.json"), JSON.stringify({ start, pages: report, skipped, unlinked: listed.filter((address) => address !== clean(start) && !linked.has(address)) }, null, 2))
report.forEach((page) => {
  console.log(`\n${page.address} (${page.picture})\n  ${page.title} | ${page.scrollsInside ? `${page.innerHeightOfList}px inside a scrolling box` : `${page.height}px`} | built with ${page.built.join(", ") || "unknown"} | running animations ${page.motion.running} | errors ${page.errors.length} | broken pictures ${page.pictures.broken} | sideways ${page.sideways}${page.phoneSideways === undefined ? "" : `, phone ${page.phoneSideways}`}`)
  page.sections.forEach((section) => console.log(`  - ${section.kind} ${section.height}px "${section.heading}" words ${section.words}, pictures ${section.pictures}, repeated ${section.repeated}, forms ${section.forms}`))
})
const lonely = listed.filter((address) => address !== clean(start) && !linked.has(address))
if (lonely.length) console.log(`\nIn the sitemap, but no link to them on the pages seen:\n  ${lonely.slice(0, 20).join("\n  ")}`)
console.log(`\n${report.length} pages seen, ${skipped.length} not opened. Saved in ${out}`)
skipped.slice(0, 12).forEach((line) => console.log(`  ${line}`))
