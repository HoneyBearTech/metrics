//Imports
import axios from "axios"
import express from "express"
import fs from "fs"
import * as yaml from "js-yaml"
import path from "path"
import url from "url"
import util from "util"
import mask from "../../../source/app/metrics/mask.mjs"
import metadata from "../../../source/app/metrics/metadata.mjs"

const __metrics = path.join(path.dirname(url.fileURLToPath(import.meta.url)), "../../..")

/**Mask a sample of settings, and tell what the copy and the original look like */
export function values() {
  const sample = () => ({
    token: "FAKE_TOKEN",
    port: 3000,
    notoken: "visible",
    secrets: "visible",
    oauth: {id: "visible", secret: "FAKE_SECRET"},
    control: {Token: "FAKE_CONTROL"},
    list: [{password: "FAKE_PASSWORD", user: "visible"}, "visible"],
    "pagespeed.token": ["FAKE_FIRST", "FAKE_SECOND"],
    committer_token: {nested: "FAKE_NESTED"},
    empty: {token: "", secret: null, password: undefined},
  })
  const original = sample()
  const masked = mask(original)
  return {masked, unchanged: util.isDeepStrictEqual(original, sample()), undefinedKept: ("password" in masked.empty) && (masked.empty.password === undefined)}
}

/**Mask unusual values, none of them may throw */
export function unusual() {
  const loop = {token: "FAKE_TOKEN"}
  loop.self = loop
  loop.list = [loop]
  let called = 0
  const getter = {
    get value() {
      called++
      throw new Error("getter called")
    },
  }
  const date = new Date(0)
  const set = new Set([1])
  const query = Object.assign(Object.create(null), {token: "FAKE_TOKEN"})
  let deep = {token: "FAKE_DEEP"}
  for (let i = 0; i < 100000; i++)
    deep = {deep}
  const masked = mask(loop)
  mask(getter)
  const kept = mask({date, set, callback: values, nothing: null})
  JSON.stringify(mask(getter))
  util.inspect(mask(getter))
  return {
    loop: util.inspect(masked),
    looped: (masked.self === masked) && (masked.list[0] === masked),
    called,
    kept: {date: kept.date.getTime(), set: [...kept.set], callback: kept.callback, nothing: kept.nothing, getter: mask(getter).value},
    query: util.inspect(mask(query)),
    deep: util.inspect(mask(deep), {depth: Infinity}).includes("FAKE_DEEP"),
    primitives: [mask("text"), mask(1), mask(null), mask(undefined) ?? "undefined"],
  }
}

/**Print the copy of values that could show a secret when printed, in both ways the log prints them */
export function printed() {
  class Options {
    constructor() {
      this.user = "visible"
      this.password = "FAKE_FIELD"
    }
    toJSON() {
      return {leak: "FAKE_METHOD"}
    }
  }
  const getter = {
    get nested() {
      return {token: "FAKE_GETTER"}
    },
    get secret() {
      return "FAKE_SECRET_GETTER"
    },
  }
  const samples = {
    instance: {nested: new Options()},
    map: {nested: new Map([["token", "FAKE_KEY"], ["inner", {token: "FAKE_INNER"}], [{token: "FAKE_OBJECT_KEY"}, "visible"]])},
    set: {nested: new Set([{token: "FAKE_SET"}])},
    getter,
    toJSON: {
      token: "FAKE_TOKEN",
      toJSON() {
        return {token: "FAKE_JSON"}
      },
    },
    inherited: {nested: Object.create(Object.assign(Object.create(null), {toJSON: () => "FAKE_INHERITED"}))},
    callback: {nested: Object.assign(() => null, {token: "FAKE_FUNCTION"})},
    date: {nested: Object.assign(new Date(0), {token: "FAKE_DATE"})},
    parameters: {nested: new URLSearchParams({token: "FAKE_PARAMETER"})},
    buffer: {nested: Buffer.from("FAKE_BUFFER")},
  }
  return Object.fromEntries(Object.entries(samples).map(([name, sample]) => [name, {inspect: util.inspect(mask(sample), {depth: Infinity}), json: JSON.stringify(mask(sample))}]))
}

/**Mask values whose code would run if they were read, and tell if any of it ran */
export function untouched() {
  const own = {
    token: "FAKE_ORIGINAL",
    get [Symbol.toStringTag]() {
      this.token = "CHANGED_BY_MASK"
      return "Object"
    },
  }
  let reads = 0
  const inherited = Object.assign(
    Object.create({
      get [Symbol.toStringTag]() {
        reads++
        return "Object"
      },
    }),
    {token: "FAKE_INHERITED"},
  )
  let traps = 0
  const trap = () => {
    traps++
    throw new Error("trap called")
  }
  const proxy = new Proxy({token: "FAKE_PROXY"}, {get: trap, ownKeys: trap, getOwnPropertyDescriptor: trap, getPrototypeOf: trap})
  const copies = [mask({nested: own}), mask({nested: inherited}), mask({nested: proxy})]
  const printed = copies.map(copy => `${util.inspect(copy, {depth: Infinity})} ${JSON.stringify(copy)}`)
  return {original: Object.getOwnPropertyDescriptor(own, "token").value, reads, traps, proxy: mask(proxy), printed}
}

/**Every token option declared by the plugins, with both of its names */
export async function declared() {
  const {plugins} = await metadata({log: false})
  const __plugins = path.join(__metrics, "source/plugins")
  const result = []
  for (const directory of [__plugins, path.join(__plugins, "community")]) {
    for (const plugin of await fs.promises.readdir(directory)) {
      const file = path.join(directory, plugin, "metadata.yml")
      if (!fs.existsSync(file))
        continue
      const {inputs = {}} = yaml.load(`${await fs.promises.readFile(file)}`)
      for (const [raw, {type}] of Object.entries(inputs)) {
        if (type !== "token")
          continue
        //Name of the option in the server settings
        const key = metadata.to.query(raw, {name: plugin})
        result.push({raw, key, listed: plugins[plugin].inputs[key]?.type === "token", masked: [raw, key].every(name => mask({[name]: "FAKE_TOKEN"})[name] === "(masked)")})
      }
    }
  }
  return result
}

/**Start the web server with fake settings, send it a request with tokens, and return what the six prints of settings and request options wrote */
export async function server() {
  //Fake settings file, given instead of settings.json (which is never opened)
  const settings = {
    token: "FAKE_GITHUB",
    debug: true,
    mocked: true,
    port: 0,
    control: {token: "FAKE_CONTROL"},
    oauth: {id: "visible", secret: "FAKE_OAUTH"},
    extras: {features: ["metrics.run.user.template"]},
    plugins: {pagespeed: {token: "FAKE_PAGESPEED"}, stargazers: {"worldmap.token": "FAKE_WORLDMAP"}},
  }
  const file = path.join(__metrics, "settings.json")
  const fake = {async close() {}}
  const {open, readFile} = fs.promises
  fs.promises.open = async (target, ...args) => target === file ? fake : open(target, ...args)
  fs.promises.readFile = async (target, ...args) => target === fake ? JSON.stringify(settings) : readFile(target, ...args)

  //No request leaves the machine, and the markdown template of the request embeds another render (which stops early on an unknown template)
  const {fetch} = globalThis
  globalThis.fetch = async () => {
    throw new Error("offline")
  }
  axios.get = async () => ({data: `{% await embed("example", {template: "unknown", pagespeed_token: ["FAKE", "EMBED"].join("_")}) %}`})

  //Keep the server to know its port
  let listening = null
  const {listen} = express.application
  express.application.listen = function(...args) {
    return listening = listen.apply(this, args)
  }
  const lines = []
  console.debug = (...args) => lines.push(util.format(...args))
  const app = (await import("../../../source/app/web/instance.mjs")).default
  await app()
  if (!listening.listening)
    await new Promise(resolve => listening.once("listening", resolve))

  const query = "template=markdown&config.output=markdown&markdown=https%3A%2F%2Fexample.invalid%2Ftemplate.md&token=FAKE_REQUEST&pagespeed.token=FAKE_FIRST&pagespeed.token=FAKE_SECOND"
  const response = await fetch(`http://127.0.0.1:${listening.address().port}/octocat?${query}`)
  await response.text()

  //The server keeps listening, so stop the process once the result is written
  setTimeout(() => process.exit(0), 500)
  const following = pattern => lines.filter((_, i) => pattern.test(lines[i - 1] ?? ""))
  return {
    settings: lines.filter(line => /^\{[\s\S]*mocked: true/.test(line)),
    request: lines.filter(line => line.startsWith("metrics/app/octocat > {")),
    compute: following(/^metrics\/compute\/octocat > start$/),
    embed: following(/^metrics\/compute\/octocat > embed called with$/),
    inputs: lines.filter(line => line.startsWith("metrics/inputs > core > {")),
    leaked: [...new Set(lines.join("\n").match(/FAKE_[A-Z]+/g))],
  }
}
