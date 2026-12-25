import { clamp, isCalm, mix, smoother, type Stop } from "./engine"

export type TearColors = {
  cover: string
  cursor: string[]
  top: [string, string]
  bottom: [string, string]
  band: string
  sparkles: string[]
}

export type TearOptions = {
  colors?: Partial<TearColors>
  pace?: number
  skipLabel?: string
  onOpening?: () => void
  onDone?: () => void
}

const DEFAULTS: TearColors = {
  cover: "#0C324F",
  cursor: ["#00B72B", "#F5D451", "#C88AFA"],
  top: ["#F5D451", "#FA5D1E"],
  bottom: ["#9DE6EC", "#A3349B"],
  band: "#00B72B",
  sparkles: ["#00B72B", "#FA5D1E", "#A3349B", "#F5D451", "#FA5D1E", "#0C324F"],
}

const APPEAR = 0.4
const SPIN = 1.4
const TRAVEL = 2.5
const TEAR = 3.8
const END = 6.4
const SPOTS = [
  [0.24, 0.34, 13],
  [0.42, 0.68, 10],
  [0.58, 0.26, 17],
  [0.69, 0.57, 12],
  [0.81, 0.34, 15],
  [0.9, 0.7, 11],
]

const ramp = (time: number, from: number, to: number) =>
  clamp((time - from) / (to - from))

function tile(
  size: number,
  base: string,
  draw: (context: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext("2d")
  if (!context) return canvas
  context.fillStyle = base
  context.fillRect(0, 0, size, size)
  draw(context)
  return canvas
}

const stripes = ([base, ink]: [string, string]) =>
  tile(48, base, (context) => {
    context.strokeStyle = ink
    context.lineWidth = 14
    for (let shift = -48; shift <= 96; shift += 48) {
      context.beginPath()
      context.moveTo(shift, 48)
      context.lineTo(shift + 48, 0)
      context.stroke()
    }
  })

const rings = ([base, ink]: [string, string]) =>
  tile(56, base, (context) => {
    context.strokeStyle = ink
    context.lineWidth = 6
    context.beginPath()
    context.arc(28, 28, 16, 0, Math.PI * 2)
    context.stroke()
  })

const dots = (base: string) =>
  tile(18, base, (context) => {
    context.fillStyle = "rgba(255,255,255,0.45)"
    context.beginPath()
    context.arc(9, 9, 1.6, 0, Math.PI * 2)
    context.fill()
  })

type Shape = {
  width: number
  height: number
  tipX: number
  tipY: number
  spread: number
  time: number
}

function eye(
  context: CanvasRenderingContext2D,
  { width, height, tipX, tipY, spread, time }: Shape,
  extra: number,
) {
  const from = -40
  const to = Math.min(width + 40, tipX)
  const steps = 60
  const edge = (x: number, side: 1 | -1) => {
    const along = clamp(x / Math.max(1, tipX))
    const taper = Math.pow(1 - along, 1.25)
    const wave =
      Math.sin(along * 6 - time * 3 + (side > 0 ? 2.1 : 0)) *
      height *
      0.07 *
      Math.sin(along * Math.PI) *
      clamp(spread * 3)
    return tipY + side * (spread * height + extra) * taper + wave
  }
  context.beginPath()
  for (let step = 0; step <= steps; step++) {
    const x = mix(from, to, step / steps)
    if (step === 0) context.moveTo(x, edge(x, -1))
    else context.lineTo(x, edge(x, -1))
  }
  for (let step = steps; step >= 0; step--) {
    const x = mix(from, to, step / steps)
    context.lineTo(x, edge(x, 1))
  }
  context.closePath()
}

function cursorAt(time: number, width: number, height: number) {
  const wobble = (at: number) => Math.sin(Math.max(0, at - SPIN) * 5) * 14
  if (time < TRAVEL) {
    const drift = smoother(ramp(time, SPIN, TRAVEL))
    return {
      x: mix(width * 0.56, width * 0.47, drift),
      y: mix(height * 0.45, height * 0.52, drift) + wobble(time),
    }
  }
  const glide = smoother(ramp(time, TRAVEL, TEAR - 0.25))
  return {
    x: mix(width * 0.47, 6, glide),
    y:
      mix(height * 0.52 + wobble(TRAVEL), height * 0.56, glide) -
      Math.sin(glide * Math.PI) * 60,
  }
}

function sparkle(context: CanvasRenderingContext2D, size: number) {
  context.beginPath()
  context.moveTo(0, -size)
  context.quadraticCurveTo(0, 0, size, 0)
  context.quadraticCurveTo(0, 0, 0, size)
  context.quadraticCurveTo(0, 0, -size, 0)
  context.quadraticCurveTo(0, 0, 0, -size)
  context.fill()
}

const ARROW =
  '<svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l17 7.2-7.3 2.5L10.2 20z" fill="currentColor" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'

export function tear(
  cover: HTMLElement,
  {
    colors,
    pace = 1,
    skipLabel = "Skip intro",
    onOpening,
    onDone,
  }: TearOptions = {},
): Stop {
  const palette = { ...DEFAULTS, ...colors }
  const canvas = document.createElement("canvas")
  const cursor = document.createElement("div")
  const skip = document.createElement("button")
  const context = canvas.getContext("2d")
  const overflow = document.documentElement.style.overflow
  let frame = 0
  let time = 0
  let last: number | undefined
  let opening = false
  let finished = false
  let width = 0
  let height = 0
  let ratio = 1

  const resize = () => {
    width = window.innerWidth
    height = window.innerHeight
    ratio = Math.min(1.5, window.devicePixelRatio || 1)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
  }

  const clean = () => {
    cancelAnimationFrame(frame)
    window.removeEventListener("resize", resize)
    window.removeEventListener("keydown", finish)
    cover.removeEventListener("click", finish)
    document.documentElement.style.overflow = overflow
    cover.replaceChildren()
  }

  function finish() {
    if (finished) return
    finished = true
    clean()
    cover.hidden = true
    if (!opening) onOpening?.()
    onDone?.()
  }

  if (!context || isCalm()) {
    finish()
    return () => {}
  }

  canvas.className = "morph-tear-canvas"
  canvas.setAttribute("aria-hidden", "true")
  cursor.className = "morph-tear-cursor"
  cursor.innerHTML = ARROW
  skip.className = "morph-tear-skip"
  skip.type = "button"
  skip.textContent = skipLabel
  cover.hidden = false
  cover.replaceChildren(canvas, cursor, skip)
  document.documentElement.style.overflow = "hidden"

  const top = context.createPattern(stripes(palette.top), "repeat")
  const bottom = context.createPattern(rings(palette.bottom), "repeat")
  const band = context.createPattern(dots(palette.band), "repeat")
  const arrow = cursor.firstElementChild as SVGElement

  const draw = (now: number) => {
    time += Math.min(0.05, (now - (last ?? now)) / 1000) / pace
    last = now
    const progress = ramp(time, TEAR, END)
    const pulled = smoother(progress)
    const resting = cursorAt(Math.min(time, TEAR), width, height)
    const tipX = mix(resting.x, width * 3.4, pulled)
    const tipY = mix(resting.y, height * 0.5, pulled)

    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.globalCompositeOperation = "source-over"
    context.fillStyle = palette.cover
    context.fillRect(0, 0, width, height)

    if (progress > 0) {
      const shape = {
        width,
        height,
        tipX,
        tipY,
        spread: 2.6 * pulled * pulled,
        time,
      }
      const rim = 60 + 230 * pulled
      context.save()
      eye(context, shape, rim)
      context.clip()
      context.fillStyle = top ?? palette.top[0]
      context.fillRect(0, 0, width, tipY)
      context.fillStyle = bottom ?? palette.bottom[0]
      context.fillRect(0, tipY, width, height - tipY)
      context.restore()

      eye(context, shape, rim * 0.42)
      context.fillStyle = band ?? palette.band
      context.fill()

      context.globalCompositeOperation = "destination-out"
      eye(context, shape, 0)
      context.fill()
      context.globalCompositeOperation = "source-over"

      SPOTS.forEach(([left, down, size], index) => {
        const x = left * width
        if (x > tipX) return
        context.save()
        context.globalAlpha =
          ramp(tipX - x, 0, width * 0.15) * (1 - ramp(time, END - 0.6, END))
        context.fillStyle = palette.sparkles[index % palette.sparkles.length]
        context.translate(x, down * height + Math.sin(time * 4 + index) * 9)
        context.rotate(time * (index % 2 ? 0.9 : -0.9))
        sparkle(context, size)
        context.restore()
      })
    }

    const spot = progress > 0 ? { x: tipX, y: tipY } : resting
    const shade = Math.min(
      palette.cursor.length - 1,
      Math.floor(ramp(time, APPEAR, TRAVEL) * palette.cursor.length),
    )
    cursor.style.opacity = time > APPEAR ? "1" : "0"
    cursor.style.color = palette.cursor[shade]
    cursor.style.transform = `translate3d(${spot.x}px, ${spot.y}px, 0)`
    arrow.style.rotate = `${360 * smoother(ramp(time, APPEAR + 0.1, SPIN))}deg`
    cover.style.backgroundColor = "transparent"

    if (!opening && progress > 0.3) {
      opening = true
      onOpening?.()
    }
    if (time >= END) finish()
    else frame = requestAnimationFrame(draw)
  }

  resize()
  window.addEventListener("resize", resize)
  window.addEventListener("keydown", finish)
  cover.addEventListener("click", finish)
  frame = requestAnimationFrame(draw)
  return clean
}
