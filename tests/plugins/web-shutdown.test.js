//Tests for the web server's clean stop (it closes its server and timers and exits normally when asked to stop)
const processes = require("child_process")
const net = require("net")
const path = require("path")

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

//Start the sandbox web server, ask it to stop once it is ready, and tell how it exited and how long it took
async function stopped(signal) {
  const port = await free()
  const child = processes.spawn(process.execPath, ["source/app/web/index.mjs"], {cwd: path.join(__dirname, "../.."), env: {...process.env, SANDBOX: true, METRICS_SANDBOX_PORT: `${port}`}})
  let output = ""
  child.stderr.on("data", data => output += data)
  const exited = new Promise(solve => child.once("exit", (code, signal) => solve({code, signal})))
  await new Promise((solve, reject) => {
    child.stdout.on("data", data => (output += data, /Server ready !/.test(output) ? solve() : null))
    exited.then(({code, signal}) => reject(new Error(`Web server exited before it was ready (code: ${code}, signal: ${signal})\n${output}`)))
  })
  //Something answers on the port before the stop, nothing after
  const before = (await fetch(`http://127.0.0.1:${port}/.version`)).status
  const start = Date.now()
  child.kill(signal)
  const fallback = setTimeout(() => child.kill("SIGKILL"), 15 * 1000)
  const result = await exited
  clearTimeout(fallback)
  const after = await fetch(`http://127.0.0.1:${port}/.version`).then(() => "answered", () => "refused")
  return {...result, before, after, duration: Date.now() - start}
}

describe("Web server stop", () => {
  for (const signal of ["SIGTERM", "SIGINT"]) {
    test(`exits cleanly and promptly on ${signal}`, async () => {
      const {code, signal: killed, before, after, duration} = await stopped(signal)
      expect(before).toBe(200)
      expect({code, killed}).toEqual({code: 0, killed: null})
      expect(duration).toBeLessThan(10 * 1000)
      expect(after).toBe("refused")
    })
  }
})
