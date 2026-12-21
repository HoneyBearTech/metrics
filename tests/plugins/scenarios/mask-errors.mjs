//Imports
import axios, { AxiosError } from "axios"
import express from "express"
import fs from "fs"
import http from "http"
import { registerHooks } from "module"
import path from "path"
import url from "url"
import util from "util"
import mask, { stringify } from "../../../source/app/metrics/mask.mjs"
import * as utils from "../../../source/app/metrics/utils.mjs"
import core from "../../../source/plugins/core/index.mjs"

const __metrics = path.join(path.dirname(url.fileURLToPath(import.meta.url)), "../../..")

//Both ways an error can be printed or sent
const shown = value => `${util.inspect(value, {depth: Infinity, getters: true, showHidden: true})} ${JSON.stringify(value)}`
const leaks = text => [...new Set(text.match(/FAKE_[A-Z]+/g))]

//Errors which did not go through the shared web client, holding what was sent
function raw() {
  const sent = () => ({method: "get", url: "https://example.invalid/FAKE_PATH?key=FAKE_QUERY", headers: {Authorization: "FAKE_HEADER"}, data: "FAKE_BODY"})
  const client = new AxiosError("Request failed", "ERR_BAD_REQUEST", sent(), {headers: "FAKE_REQUEST"}, {status: 403, data: "FAKE_REPLY", config: sent()})
  const other = Object.assign(new TypeError("Other client failed"), {config: sent(), request: {path: "FAKE_REQUEST"}, extra: "FAKE_FIELD"})
  other.toJSON = () => ({leak: "FAKE_METHOD"})
  return {client, other}
}

/**Fail real requests against a local server, and tell what is left of their errors */
export async function requests() {
  const server = http.createServer((request, response) => {
    request.resume()
    request.on("end", () => {
      const status = request.url.startsWith("/ok") ? 200 : 401
      response.writeHead(status, {"content-type": "application/json", "retry-after": "7"})
      response.end(JSON.stringify({message: "Bad credentials"}))
    })
  })
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  const {format} = utils.formatters()
  const cases = {
    header: () => utils.axios.get(`${origin}/a`, {headers: {Authorization: "Bearer FAKE_HEADER", "x-rapidapi-key": "FAKE_RAPID"}}),
    query: () => utils.axios.get(`${origin}/a?api_key=FAKE_QUERY`, {params: {key: "FAKE_PARAMETER"}}),
    path: () => utils.axios.get("/public_links/FAKE_PATH", {baseURL: origin}),
    body: () => utils.axios.post(`${origin}/a`, "refresh_token=FAKE_BODY&client_secret=FAKE_CLIENT"),
    auth: () => axios.delete(`${origin}/a`, {auth: {username: "user", password: "FAKE_PASSWORD"}, data: {access_token: "FAKE_ACCESS"}}),
  }
  const result = {origin, replied: {}, unanswered: {}}
  try {
    for (const [name, request] of Object.entries(cases)) {
      const error = await request().catch(error => error)
      const formatted = format.error(error)
      result.replied[name] = {
        leaked: leaks(`${shown(error)} ${error.stack} ${JSON.stringify(error.toJSON())}`),
        config: error.config,
        replyConfig: error.response.config,
        kept: [error.isAxiosError, error.name, error.code, error.response.status, error.response.statusText, error.response.data, error.response.headers["retry-after"]],
        removed: ["request" in error, "request" in error.response, "cause" in error],
        formatted: formatted.error.message,
      }
    }
    result.success = (await utils.axios.get(`${origin}/ok`)).data
  }
  finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
  //No reply: the server is closed, and some requests cannot even be sent
  const unanswered = {
    refused: () => utils.axios.get(`${origin}/FAKE_PATH?key=FAKE_QUERY`, {headers: {Authorization: "FAKE_HEADER"}}),
    invalid: () => utils.axios.get("http://[FAKE_ADDRESS/path?key=FAKE_QUERY"),
    protocol: () => utils.axios.get("other://example.invalid/FAKE_PATH?key=FAKE_QUERY"),
    serializer: () =>
      utils.axios.get(`${origin}/FAKE_PATH?key=FAKE_QUERY`, {
        params: {key: "FAKE_PARAMETER"},
        paramsSerializer: {
          serialize() {
            throw new Error("cannot serialize")
          },
        },
      }),
  }
  for (const [name, request] of Object.entries(unanswered)) {
    const error = await request().catch(error => error)
    result.unanswered[name] = {leaked: leaks(`${shown(error)} ${error.stack}`), config: error.config ?? null, left: ["request", "input", "url", "cause"].filter(key => key in error), message: typeof error.message}
  }
  return result
}

/**Mask errors of all kinds */
export function errors() {
  let called = 0
  const getter = () => {
    called++
    return "FAKE_GETTER"
  }
  const native = new RangeError("native failure")
  const old = Object.create(Error.prototype)
  Error.call(old, "ignored")
  Object.assign(old, {message: "old failure", secret: "FAKE_OLD"})
  const fields = Object.assign(new Error("fields failure"), {code: "E_FIELDS", status: 418, token: "FAKE_TOKEN", headers: "FAKE_HEADERS"})
  const accessors = new Error()
  for (const key of ["message", "code", "status", "config", "response"])
    Object.defineProperty(accessors, key, {get: getter, enumerable: true})
  class Named extends Error {
    get name() {
      return getter()
    }
  }
  const named = new Named("named failure")
  const chain = Object.create(new Proxy(Error.prototype, {getPrototypeOf: getter, get: getter, getOwnPropertyDescriptor: getter}))
  chain.token = "FAKE_CHAIN"
  const {client, other} = raw()
  const samples = {native, old, fields, accessors, named, chain, client, other}
  const masked = Object.fromEntries(Object.entries(samples).map(([name, error]) => [name, mask(error)]))
  return {
    masked,
    called,
    nested: mask({list: [{error: client}], same: [native, native]}),
    leaked: leaks(shown(Object.values(samples).map(error => mask({error})))),
    unchanged: (client.config.headers.Authorization === "FAKE_HEADER") && (other.extra === "FAKE_FIELD"),
  }
}

//Render with fake plugins, as JSON
function render(metrics, Plugins) {
  const conf = {
    package: {version: "0.0.0", author: "nobody"},
    queries: {},
    settings: {notoken: true, templates: {default: "classic", enabled: []}},
    templates: {classic: {image: "", style: "", fonts: "", views: [], partials: []}},
    metadata: {
      templates: {classic: {check() {}, formats: ["svg"]}},
      plugins: {core: {inputs: () => ({"config.base64": true, "debug.flags": [], "experimental.features": [], "config.order": []}), extras: () => false}},
    },
  }
  const q = Object.fromEntries(Object.keys(Plugins).filter(name => !["base", "core"].includes(name)).map(name => [name, true]))
  return metrics({login: "octocat", q: {template: "classic", ...q}}, {plugins: {}, conf, convert: "json"}, {Plugins, Templates: {classic: core}})
}

//Fake base plugin
async function base({data}) {
  data.user = {avatarUrl: "", createdAt: "2020-01-01T00:00:00Z", repositories: {nodes: [], totalDiskUsage: 0}, contributionsCollection: {totalCommitContributions: 0, restrictedContributionsCount: 0}, calendar: {contributionCalendar: {weeks: []}}}
}

/**Render with plugins failing with raw errors, and return what was printed and sent */
export async function compute() {
  const metrics = (await import("../../../source/app/metrics/index.mjs")).default
  const lines = []
  console.debug = (...args) => lines.push(util.format(...args))
  const {client, other} = raw()
  const ordinary = {name: "ordinary", list: [1, "two", {three: null}], nested: {deep: {value: true}}}
  const Plugins = {
    core,
    base,
    async ordinary() {
      return ordinary
    },
    async client() {
      throw client
    },
    async other() {
      throw {error: {message: "Unexpected error", instance: other}}
    },
  }
  const {rendered} = await render(metrics, Plugins)
  const printed = name => lines.find(line => line.includes(`name: '${name}'`)) ?? ""
  const list = lines.find((_, i) => / errors !$/.test(lines[i - 1] ?? "")) ?? ""
  return {
    results: {client: printed("client"), other: printed("other")},
    ordinary: [printed("ordinary"), util.inspect({name: "ordinary", result: ordinary}, {depth: Infinity, maxStringLength: 256, getters: true})],
    list,
    json: rendered.plugins,
    leaked: leaks(`${lines.join("\n")} ${JSON.stringify(rendered)}`),
  }
}

//Give the insights data of a rendering to the insights page with a fake browser, and return it
async function page(metrics) {
  utils.axios.get = async () => ({data: ""})
  let json = ""
  const tab = {
    async goto() {},
    async evaluate(_, argument) {
      json = argument ?? json
      return ""
    },
    async waitForSelector() {},
  }
  const imports = {
    puppeteer: {
      async launch() {
        return {
          async newPage() {
            return tab
          },
          async close() {},
        }
      },
    },
  }
  await metrics.insights.output({login: "octocat", imports, conf: {settings: {port: 0}}}, {}, {})
  return json
}

/**Render the insights page with a fake browser, and return the data given to it */
export async function insights() {
  const metrics = (await import("../../../source/app/metrics/index.mjs")).default
  const {client, other} = raw()
  metrics.insights = Object.assign(async () => ({rendered: {plugins: {client, other: {error: {instance: other}}, kept: [1]}}, errors: [client]}), {output: metrics.insights.output})
  const json = await page(metrics)
  return {json: JSON.parse(json), leaked: leaks(json)}
}

//Replace the rendering imported by a file with a fake one
function fake(parent, source) {
  registerHooks({
    resolve: (specifier, context, next) => (specifier === "../metrics/index.mjs") && (context.parentURL?.endsWith(parent)) ? {url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true} : next(specifier, context),
  })
}

//Run the action with fake inputs and a fake rendering, and return what it printed until it asked to stop
async function action(render) {
  globalThis.__render = render
  fake("/app/action/index.mjs", "export default async function() { return globalThis.__render() }")
  for (const key of Object.keys(process.env)) {
    if (/^(INPUT|GITHUB)_/.test(key))
      delete process.env[key]
  }
  Object.assign(process.env, {INPUT_TOKEN: "MOCKED_TOKEN", INPUT_USER: "octocat", INPUT_USE_MOCKED_DATA: "yes", INPUT_OUTPUT_ACTION: "none", INPUT_PLUGINS_ERRORS_FATAL: "no", INPUT_RETRIES: "1", INPUT_RETRIES_DELAY: "0", INPUT_DEBUG: "no", GITHUB_REPOSITORY: "octocat/hello-world"})
  const lines = []
  const {log, warn, error, info, debug} = console
  for (const method of ["log", "warn", "error", "info", "debug"])
    console[method] = (...args) => lines.push({method, text: util.format(...args)})
  //The action stops the program when it is done, which would end the test early
  const {exit} = process
  const code = await new Promise(resolve => {
    process.exit = resolve
    import("../../../source/app/action/index.mjs")
  })
  process.exit = exit
  process.exitCode = 0
  Object.assign(console, {log, warn, error, info, debug})
  return {code, lines}
}

/**Action with failed plugins */
export async function action_errors() {
  const {client, other} = raw()
  const {code, lines} = await action(() => ({rendered: "", mime: "image/svg+xml", errors: [{name: "client", result: {error: {instance: client}}}, {name: "other", result: other}]}))
  return {code, list: lines.find(({method, text}) => (method === "warn") && (text.includes("name: 'client'")))?.text ?? "", leaked: leaks(lines.map(({text}) => text).join("\n"))}
}

/**Action crashing with a raw error */
export async function action_crash() {
  const {client} = raw()
  const {code, lines} = await action(() => {
    throw client
  })
  return {code, crash: lines.filter(({method}) => method === "error").map(({text}) => text), leaked: leaks(lines.map(({text}) => text).join("\n"))}
}

//Start the web server with fake settings and a fake rendering, and return its address
async function web(render) {
  fake("/app/web/instance.mjs", render)

  //Fake settings file, given instead of settings.json (which is never opened)
  const settings = {token: "MOCKED_TOKEN", mocked: true, port: 0, modes: ["embed", "insights"]}
  const file = path.join(__metrics, "settings.json")
  const handle = {async close() {}}
  const {open, readFile} = fs.promises
  fs.promises.open = async (target, ...args) => target === file ? handle : open(target, ...args)
  fs.promises.readFile = async (target, ...args) => target === handle ? JSON.stringify(settings) : readFile(target, ...args)

  //Keep the server to know its port
  let listening = null
  const {listen} = express.application
  express.application.listen = function(...args) {
    return listening = listen.apply(this, args)
  }
  const app = (await import("../../../source/app/web/instance.mjs")).default
  await app()
  if (!listening.listening)
    await new Promise(resolve => listening.once("listening", resolve))
  return `http://127.0.0.1:${listening.address().port}`
}

/**Web server crashing with a raw error, on an image and on insights */
export async function server() {
  const {client, other} = raw()
  globalThis.__errors = {client, other}
  const lines = []
  console.error = (...args) => lines.push(util.format(...args))
  const address = await web(`
    export default async function metrics() { throw globalThis.__errors.client }
    metrics.insights = async function() { return {} }
    Object.defineProperty(metrics.insights, "plugins", {get() { throw globalThis.__errors.other }})
  `)
  const statuses = []
  for (const route of ["/octocat", "/insights/query/octocat/"]) {
    const response = await fetch(`${address}${route}`)
    await response.text()
    statuses.push(response.status)
  }

  //The server keeps listening, so stop the process once the result is written
  setTimeout(() => process.exit(0), 500)
  return {statuses, lines, leaked: leaks(lines.join("\n"))}
}

/**Web server asked for the insights of plugins failing with raw errors */
export async function server_insights() {
  const {client, other} = raw()
  const failed = {error: {message: "Unexpected error", instance: other}, kept: [1, "two"]}
  globalThis.__insights = {client, failed}
  const address = await web(`
    export default async function metrics() {}
    metrics.insights = async function({login}, {callbacks}) {
      const {client, failed} = globalThis.__insights
      await callbacks.plugin(login, "client", false, client)
      await callbacks.plugin(login, "other", false, failed)
      return {rendered: {kept: true}, mime: "application/json", errors: [client, {name: "other", result: failed}]}
    }
    metrics.insights.plugins = {client: {}, other: {}}
  `)
  const get = async route => {
    const response = await fetch(`${address}/insights/query/octocat/${route}`)
    const text = await response.text()
    return {status: response.status, text}
  }
  //The first request starts the rendering, and the following ones read what it kept
  const accepted = await get("")
  const replies = {client: await get("client/"), other: await get("other/"), all: await get("")}

  //The server keeps listening, so stop the process once the result is written
  setTimeout(() => process.exit(0), 500)
  return {
    accepted: accepted.status,
    statuses: Object.values(replies).map(({status}) => status),
    ...Object.fromEntries(Object.entries(replies).map(([name, {text}]) => [name, JSON.parse(text)])),
    leaked: leaks(Object.values(replies).map(({text}) => text).join("\n")),
    unchanged: (failed.error.instance === other) && (client.config.headers.Authorization === "FAKE_HEADER"),
  }
}

/**Mask errors whose summary could run code */
export function hooks() {
  let converted = 0
  const address = {
    toString() {
      converted++
      return "https://example.invalid/FAKE_PATH"
    },
  }
  const site = mask(Object.assign(new Error("address failure"), {config: {url: address, baseURL: address}}))
  return {site, converted}
}

/**Mask errors while hooks are set to write their list of code lines, from before the masking was loaded or inherited */
export async function stack_hooks() {
  let prepared = 0
  const hook = error => {
    prepared++
    return `${error.field}`
  }
  const failure = () => Object.assign(new Error("hooked failure"), {field: "FAKE_FIELD"})
  const own = Object.getOwnPropertyDescriptor(Error, "prepareStackTrace")
  const restore = () => own ? Object.defineProperty(Error, "prepareStackTrace", own) : delete Error.prepareStackTrace
  const masked = {}
  const kept = {}
  try {
    //A hook set before a new copy of the masking is loaded
    Error.prepareStackTrace = hook
    const {default: late} = await import("../../../source/app/metrics/mask.mjs?hooked")
    const installed = Object.getOwnPropertyDescriptor(Error, "prepareStackTrace")
    masked.loaded = late(failure())
    masked.set = mask(failure())
    kept.own = util.isDeepStrictEqual(Object.getOwnPropertyDescriptor(Error, "prepareStackTrace"), installed)
    //A hook inherited by Error
    delete Error.prepareStackTrace
    Function.prototype.prepareStackTrace = hook
    masked.inherited = mask(failure())
    kept.inherited = (!Object.hasOwn(Error, "prepareStackTrace")) && (Error.prepareStackTrace === hook)
  }
  finally {
    delete Function.prototype.prepareStackTrace
    restore()
  }
  kept.restored = util.isDeepStrictEqual(Object.getOwnPropertyDescriptor(Error, "prepareStackTrace"), own)
  masked.ordinary = mask(failure())
  return {masked, prepared, kept}
}

/**Turn into JSON a list with gaps, which inherits an error */
export async function sparse() {
  const metrics = (await import("../../../source/app/metrics/index.mjs")).default
  let calls = 0
  const error = Object.assign(new Error("inherited failure"), {
    toJSON() {
      calls++
      return {leak: "FAKE_METHOD"}
    },
  })
  const list = () => {
    const prototype = Object.create(Array.prototype)
    prototype[0] = error
    return Object.setPrototypeOf(new Array(2), prototype)
  }
  const direct = JSON.parse(stringify({list: list()}))
  const {rendered} = await render(metrics, {
    core,
    base,
    async sparse() {
      return {list: list()}
    },
  })
  metrics.insights = Object.assign(async () => ({list: list()}), {output: metrics.insights.output})
  const insights = JSON.parse(await page(metrics))
  return {direct: direct.list, output: rendered.plugins.sparse.list, insights: insights.list, calls, leaked: leaks(JSON.stringify([direct, rendered, insights]))}
}

/**Errors and getters which could run code or leak when turned into JSON, in the JSON output and the insights output */
export async function json() {
  const metrics = (await import("../../../source/app/metrics/index.mjs")).default
  let calls = 0
  const throwing = Object.assign(new Error("throwing failure"), {
    toJSON() {
      calls++
      throw new Error("toJSON called")
    },
  })
  const counting = Object.assign(new Error("counting failure"), {
    toJSON() {
      calls++
      return {leak: "FAKE_METHOD"}
    },
  })
  const {client} = raw()
  const expected = new AxiosError("Request failed", "ERR_BAD_REQUEST", {headers: {Authorization: "FAKE_HEADER"}})
  const reads = {once: 0, flip: 0}
  const samples = () => {
    Object.assign(reads, {once: 0, flip: 0})
    const shared = {date: new Date(0), text: "same"}
    return {
      throwing,
      list: [counting, 1],
      set: new Set([counting]),
      map: new Map([["error", throwing]]),
      get once() {
        if (reads.once++)
          throw new Error("read twice")
        return "once"
      },
      get flip() {
        return reads.flip++ ? null : expected
      },
      getters: [{
        get error() {
          return client
        },
      }],
      shared: [shared, shared],
    }
  }

  //JSON output, with a cycle through an object holding an error
  const cycle = {error: counting}
  cycle.self = cycle
  const {rendered} = await render(metrics, {
    core,
    base,
    async samples() {
      return samples()
    },
    async cycle() {
      return cycle
    },
  })
  const counted = {...reads}

  //Insights output
  metrics.insights = Object.assign(async () => samples(), {output: metrics.insights.output})
  const insights = await page(metrics)

  //A cycle which is not handled still ends with an error, and an error alone is summarized
  let circular = null
  try {
    stringify(cycle)
  }
  catch (error) {
    circular = error.name
  }
  const root = JSON.parse(stringify(throwing))
  return {output: rendered.plugins, insights: JSON.parse(insights), root, circular, calls, counted, leaked: leaks(`${JSON.stringify(rendered)} ${insights}`)}
}

/**Fail a request with an error whose config cannot be replaced */
export async function fixed() {
  const error = await utils.axios.get("https://example.invalid/", {
    headers: {Authorization: "FAKE_HEADER"},
    async adapter(config) {
      const error = new AxiosError("fixed failure", "ERR_BAD_REQUEST", config)
      Object.defineProperty(error, "config", {value: config, writable: false, enumerable: true, configurable: true})
      throw error
    },
  }).catch(error => error)
  return {message: error.message, config: "config" in error, leaked: leaks(shown(error))}
}
