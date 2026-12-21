//Tests for the web server's clean stop (it closes its server and timers and exits normally when asked to stop)
const processes = require("child_process")
const net = require("net")
const path = require("path")

//Time limits (together well inside jest's 60 seconds per test)
const limits = {start: 30 * 1000, fetch: 5 * 1000, stop: 10 * 1000}

//Find a free port
async function free() {
  return new Promise((solve, reject) => {
    const server = net.createServer()
    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => {
      const {port} = server.address()
      server.close(() => solve(port))
    })
  })
}

//Wait for a promise, or fail with a message after a time limit
async function within(promise, limit, message) {
  let timer = null
  const timeout = new Promise((_, reject) => timer = setTimeout(() => reject(new Error(message)), limit))
  try {
    return await Promise.race([promise, timeout])
  }
  finally {
    clearTimeout(timer)
  }
}

//Start the sandbox web server, ask it to stop once it is ready, and tell how it exited and how long it took
async function stopped(signal) {
  const port = await free()
  const child = processes.spawn(process.execPath, ["source/app/web/index.mjs"], {cwd: path.join(__dirname, "../.."), env: {...process.env, SANDBOX: true, METRICS_SANDBOX_PORT: `${port}`}})
  let output = ""
  child.stderr.on("data", data => output += data)
  const exited = new Promise(solve => child.once("exit", (code, signal) => solve({code, signal})))
  try {
    const ready = new Promise((solve, reject) => {
      child.stdout.on("data", data => (output += data, /Server ready !/.test(output) ? solve() : null))
      exited.then(({code, signal}) => reject(new Error(`Web server exited before it was ready (code: ${code}, signal: ${signal})\n${output}`)))
    })
    await within(ready, limits.start, `Web server was not ready after ${limits.start / 1000}s\n${output}`)
    //Something answers on the port before the stop, nothing after
    const before = (await fetch(`http://127.0.0.1:${port}/.version`, {signal: AbortSignal.timeout(limits.fetch)})).status
    const start = Date.now()
    child.kill(signal)
    const result = await within(exited, limits.stop, `Web server did not exit within ${limits.stop / 1000}s of ${signal}`)
    const duration = Date.now() - start
    const after = await fetch(`http://127.0.0.1:${port}/.version`, {signal: AbortSignal.timeout(limits.fetch)}).then(() => "answered", () => "refused")
    return {...result, before, after, duration}
  }
  finally {
    //Whatever happened, the server does not outlive the test
    if ((child.exitCode === null) && (child.signalCode === null)) {
      child.kill("SIGKILL")
      await exited
    }
  }
}

describe("Web server stop", () => {
  for (const signal of ["SIGTERM", "SIGINT"]) {
    test(`exits cleanly and promptly on ${signal}`, async () => {
      const {code, signal: killed, before, after, duration} = await stopped(signal)
      expect(before).toBe(200)
      expect({code, killed}).toEqual({code: 0, killed: null})
      expect(duration).toBeLessThan(limits.stop)
      expect(after).toBe("refused")
    })
  }
})
