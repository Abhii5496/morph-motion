import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const places = [
  process.env.CHROME,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
]

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

export const options = (list) => {
  const found = { _: [] }
  for (let index = 0; index < list.length; index++) {
    if (!list[index].startsWith("--")) found._.push(list[index])
    else if (list[index + 1] === undefined || list[index + 1].startsWith("--"))
      found[list[index].slice(2)] = true
    else found[list[index].slice(2)] = list[++index]
  }
  return found
}

export async function open({ width = 1280, height = 800, calm = false } = {}) {
  const program = places.find((place) => place && existsSync(place))
  if (!program) throw new Error("Chrome not found. Set CHROME to its path.")
  const profile = mkdtempSync(join(tmpdir(), "morph-"))
  const chrome = spawn(
    program,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--hide-scrollbars",
      "--mute-audio",
      "--enable-unsafe-swiftshader",
      "about:blank",
    ],
    { stdio: "ignore" },
  )
  const leave = () => {
    chrome.kill("SIGKILL")
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
    } catch {}
  }
  const interrupted = () => {
    leave()
    process.exit(1)
  }
  process.once("exit", leave)
  process.once("SIGTERM", interrupted)
  process.once("SIGINT", interrupted)
  const portFile = join(profile, "DevToolsActivePort")
  let pages = []
  for (let tries = 0; tries < 80 && !pages.length; tries++) {
    await sleep(150)
    try {
      const port = readFileSync(portFile, "utf8").split("\n")[0]
      const all = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
      pages = all.filter((page) => page.type === "page")
    } catch {}
  }
  if (!pages.length) {
    chrome.kill()
    throw new Error("Chrome did not start")
  }
  const socket = new WebSocket(pages[0].webSocketDebuggerUrl)
  await new Promise((done) => (socket.onopen = done))
  let last = 0
  const waiting = new Map()
  const errors = []
  let onFrame = null
  const send = (method, params = {}) =>
    new Promise((done) => {
      last += 1
      waiting.set(last, done)
      socket.send(JSON.stringify({ id: last, method, params }))
    })
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    if (message.id) {
      waiting.get(message.id)?.(message)
      waiting.delete(message.id)
    } else if (message.method === "Runtime.exceptionThrown") {
      const detail = message.params.exceptionDetails
      errors.push(detail.exception?.description ?? detail.text)
    } else if (
      message.method === "Runtime.consoleAPICalled" &&
      message.params.type === "error"
    ) {
      errors.push(
        message.params.args
          .map((part) => part.value ?? part.description)
          .join(" "),
      )
    } else if (message.method === "Page.screencastFrame") {
      send("Page.screencastFrameAck", { sessionId: message.params.sessionId })
      onFrame?.({
        time: message.params.metadata.timestamp * 1000,
        data: message.params.data,
      })
    }
  }
  await send("Runtime.enable")
  await send("Page.enable")
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  })
  if (calm) {
    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    })
  }
  const js = async (expression) => {
    const { result } = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    if (result?.exceptionDetails) {
      throw new Error(
        result.exceptionDetails.exception?.description ?? "Script failed",
      )
    }
    return result?.result?.value
  }
  return {
    send,
    js,
    errors,
    early: (source) =>
      send("Page.addScriptToEvaluateOnNewDocument", { source }),
    go: (url) => send("Page.navigate", { url }),
    record: async (listener) => {
      onFrame = listener
      await send("Page.startScreencast", {
        format: "jpeg",
        quality: 60,
        maxWidth: 640,
        maxHeight: 640,
      })
      return async () => {
        await send("Page.stopScreencast")
        onFrame = null
      }
    },
    picture: async () =>
      (await send("Page.captureScreenshot", { format: "jpeg", quality: 60 }))
        .result?.data,
    move: (x, y) =>
      send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }),
    wheel: (x, y, deltaY) =>
      send("Input.dispatchMouseEvent", {
        type: "mouseWheel",
        x,
        y,
        deltaX: 0,
        deltaY,
      }),
    close: async () => {
      const ended = new Promise((done) => chrome.once("exit", done))
      socket.close()
      chrome.kill()
      await Promise.race([ended, sleep(3000)])
      leave()
      process.off("exit", leave)
      process.off("SIGTERM", interrupted)
      process.off("SIGINT", interrupted)
    },
  }
}

export async function sheet(file, frames, columns = 5) {
  if (!frames.length) return
  const page = await open({ width: columns * 330, height: 400 })
  try {
    const cells = frames
      .map(
        ({ data, label }) =>
          `<figure><img src="data:image/jpeg;base64,${data}"><figcaption>${label}</figcaption></figure>`,
      )
      .join("")
    const html = `<style>body{margin:0;padding:6px;display:grid;grid-template-columns:repeat(${columns},1fr);gap:6px;background:#fff;font:14px system-ui}figure{margin:0}img{width:100%;display:block;border:1px solid #999}</style>${cells}`
    await page.js(`document.body.outerHTML=${JSON.stringify(`<body>${html}</body>`)}`)
    await page.js(
      "Promise.all([...document.images].map((image)=>image.decode().catch(()=>{}))).then(()=>true)",
    )
    const height = await page.js("document.documentElement.scrollHeight")
    const shot = await page.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 72,
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: columns * 330, height, scale: 1 },
    })
    writeFileSync(file, Buffer.from(shot.result.data, "base64"))
  } finally {
    await page.close()
  }
}
