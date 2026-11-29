//Imports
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
  return {
    loop: util.inspect(masked),
    looped: (masked.self === masked) && (masked.list[0] === masked),
    called,
    kept: (kept.date === date) && (kept.set === set) && (kept.callback === values) && (kept.nothing === null),
    query: util.inspect(mask(query)),
    deep: util.inspect(mask(deep), {depth: Infinity}).includes("FAKE_DEEP"),
    primitives: [mask("text"), mask(1), mask(null), mask(undefined) ?? "undefined"],
  }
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
