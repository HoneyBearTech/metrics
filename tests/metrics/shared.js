//Shared helper of the metrics tests (this is not a test file: jest only runs the *.test.js files next to it)
//Each *.test.js file calls run() with its own shard number and web server port
//Imports
const processes = require("child_process")
const yaml = require("js-yaml")
const fs = require("fs")
const path = require("path")
const url = require("url")
const axios = require("axios")
const faker = require("@faker-js/faker").faker
const ejs = require("ejs")

//Paths
const root = path.join(__dirname, "../..")

//GitHub action
const action = yaml.load(fs.readFileSync(path.join(root, "action.yml"), "utf8"))
action.defaults = Object.fromEntries(Object.entries(action.inputs).map(([key, {default: value}]) => [key, value]))
action.input = vars => Object.fromEntries([...Object.entries(action.defaults), ...Object.entries(vars)].map(([key, value]) => [`INPUT_${key.toLocaleUpperCase()}`, value]))
action.run = async vars =>
  await new Promise((solve, reject) => {
    let [stdout, stderr] = ["", ""]
    const env = {...process.env, ...action.input(vars), GITHUB_REPOSITORY: "lowlighter/metrics"}
    const child = processes.spawn("node", ["source/app/action/index.mjs"], {env})
    child.stdout.on("data", data => stdout += data)
    child.stderr.on("data", data => stderr += data)
    child.on("close", code => {
      if (code === 0)
        return solve(true)
      console.log(stdout, stderr)
      reject(stdout)
    })
  })

//Request that fails with a plain error (jest workers can't send axios errors back, as they hold sockets and so can't be serialized)
async function get(url) {
  try {
    return await axios.get(url)
  }
  catch (error) {
    throw new Error(`GET ${url.replace(/\?.*$/, "")} failed: ${error.message}${error.response ? `\n${`${error.response.data}`.substring(0, 2000)}` : ""}`)
  }
}

//Web instance (each test file starts its own, on its own port)
function webInstance(port) {
  const web = {port}
  web.run = async vars => (await get(`http://localhost:${port}/lowlighter?${new url.URLSearchParams(Object.fromEntries(Object.entries(vars).map(([key, value]) => [key.replace(/^plugin_/, "").replace(/_/g, "."), value])))}`)).status === 200
  web.start = async () =>
    new Promise((solve, reject) => {
      let [stdout, stderr] = ["", ""]
      web.instance = processes.spawn("node", ["source/app/web/index.mjs"], {env: {...process.env, SANDBOX: true, METRICS_SANDBOX_PORT: `${port}`}})
      web.instance.stdout.on("data", data => (stdout += data, /Server ready !/.test(stdout) ? solve() : null))
      web.instance.stderr.on("data", data => (stderr += data, console.error(`${data}`)))
      web.instance.on("error", error => reject(error))
      web.instance.on("exit", (code, signal) => reject(new Error(`Web instance on port ${port} exited before it was ready (code: ${code}, signal: ${signal})\n${stderr || stdout}`)))
    })
  //Ask the web instance to stop (so it can write its coverage record) and wait until it has, with a forced kill if it takes too long
  web.stop = async () =>
    new Promise(solve => {
      const {instance} = web
      //Not a clean stop (its coverage may be lost), but the tests themselves are not failed for it
      const check = (code, signal, forced = false) => {
        if ((code !== 0) || (signal) || (forced))
          console.warn(`Web instance on port ${port} did not stop cleanly (code: ${code}, signal: ${signal}${forced ? ", killed after 10s" : ""})`)
      }
      if (!instance)
        return solve()
      //Already exited before the teardown
      if ((instance.exitCode !== null) || (instance.signalCode !== null))
        return (check(instance.exitCode, instance.signalCode), solve())
      let forced = false
      const fallback = setTimeout(() => (forced = true, instance.kill("SIGKILL")), 10 * 1000)
      instance.once("exit", (code, signal) => {
        clearTimeout(fallback)
        check(code, signal, forced)
        solve()
      })
      instance.kill("SIGTERM")
    })
  return web
}

//Options and settings handed to the preview script, as the web page does (see source/app/web/statics/embed/app.js)
//Every option starts with its default from the plugins' metadata, then the values of the case are put on top (keys the page doesn't have are left out)
function placeholderInputs(metadata, vars) {
  const {core, ...plugins} = metadata.plugins
  const query = Object.fromEntries(Object.entries(vars).map(([key, value]) => [key.replace(/^plugin_/, "").replace(/_/g, "."), value]))
  //Yes/no values are read like the app does (see metadata.mjs), other values are kept as they are
  const read = (value, {type, defaulted}) => {
    if (type !== "boolean")
      return value
    return /^(?:[Tt]rue|[Oo]n|[Yy]es|1)$/.test(value) ? true : /^(?:[Ff]alse|[Oo]ff|[Nn]o|0)$/.test(value) ? false : defaulted
  }
  const fill = web => Object.fromEntries(Object.entries(web).map(([key, input]) => [key, key in query ? read(query[key], input) : input.defaulted]))
  //Plugins options
  const options = Object.assign({}, ...Object.values(plugins).map(({web}) => fill(web)))
  //Picture-wide settings, without their prefix (and without the two the page drops)
  const config = Object.fromEntries(Object.entries(fill(core.web)).filter(([key]) => /^config[.]/.test(key)).map(([key, value]) => [key.replace(/^config[.]/, ""), value]).filter(([key]) => !["output", "twemojis"].includes(key)))
  //Plugins switched on by their plain names, and parts of the base content
  const enabled = Object.fromEntries(Object.entries(plugins).filter(([name]) => name !== "base").map(([name, {web}]) => [name, read(vars[`plugin_${name}`] ?? false, web[name])]))
  const parts = `${vars.base || ""}`.split(",").map(part => part.trim())
  const base = Object.fromEntries(["header", "activity", "community", "repositories", "metadata"].map(part => [part, parts.includes(part)]))
  return {options, config, enabled: {...enabled, base}}
}

//Web instance placeholder
function placeholderInstance(port, metadata) {
  require("../../source/app/web/statics/embed/app.placeholder.js")
  const placeholder = globalThis.placeholder
  delete globalThis.placeholder
  placeholder.init({
    faker,
    ejs,
    axios: {
      async get(url) {
        return get(`http://localhost:${port}${url}`)
      },
    },
  })
  placeholder.render = async vars => {
    const {options, config, enabled} = placeholderInputs(metadata, vars)
    return placeholder({
      templates: {selected: vars.template},
      plugins: {enabled, options},
      config,
      version: "TEST",
      user: "lowlighter",
      avatar: "https://github.com/lowlighter.png",
    })
  }
  placeholder.run = async vars => {
    const preview = await placeholder.render(vars)
    //Shown in place of a ready-made picture that could not be loaded
    if (`${preview}`.includes("(could not render placeholder)"))
      throw new Error("A ready-made picture of the preview could not be loaded")
    return typeof preview === "string"
  }
  return placeholder
}

//Load metadata (as jest doesn't support ESM modules, we use this dirty hack)
function loadMetadata() {
  return JSON.parse(`${
    processes.spawnSync("node", [
      "--input-type",
      "module",
      "--eval",
      'import metadata from "./source/app/metrics/metadata.mjs";console.log(JSON.stringify(await metadata({log:false})))',
    ]).stdout
  }`)
}

//Build tests index
function index(metadata) {
  const tests = []
  for (const type of ["plugins", "templates"]) {
    for (const name in metadata[type]) {
      //Installed community templates (@name) have no cases file and may be left over by an interrupted run
      if (name.startsWith("@"))
        continue
      const cases = yaml
        .load(fs.readFileSync(path.join(root, "tests/cases", `${name}.${type.replace(/s$/, "")}.yml`), "utf8"))
        ?.map(({name: test, with: inputs, modes = [], timeout}) => {
          const skip = new Set(Object.entries(metadata.templates).filter(([_, {readme: {compatibility}}]) => !compatibility[name]).map(([template]) => template))
          if (!(metadata[type][name].supports?.includes("repository")))
            skip.add("repository")
          return [test, inputs, {skip: [...skip], modes, timeout, community: (type === "templates") && (name === "community")}]
        }) ?? []
      tests.push(...cases)
    }
  }
  return tests
}

//Split tests between files
//Cases are spread over the shards using the time each one took (in seconds, see weights.json), heaviest first, each on the lightest shard so far
//The result only depends on the cases and on weights.json, so a file always gets the same cases
//Community template cases are not part of any shard (they run alone in their own file, see run()), so they get no shard (null)
function split(tests, shards, weights = require("./weights.json")) {
  const fallback = 10
  const load = new Array(shards).fill(0)
  const assigned = new Map()
  const rest = tests.filter(test => !test[2].community)
  const weight = test => weights[test[0]] ?? fallback
  for (const test of rest.map((test, i) => ({test, i})).sort((a, b) => (weight(b.test) - weight(a.test)) || (a.i - b.i)).map(({test}) => test)) {
    const shard = load.indexOf(Math.min(...load))
    load[shard] += weight(test)
    assigned.set(test, shard)
  }
  return tests.map(test => [test, assigned.has(test) ? assigned.get(test) : null])
}

/** Register the tests of one file
 * Either a shard of the cases ({shard, shards}), or all the community template cases ({community: true}).
 * The community cases install and delete folders in source/templates, which every other test reads, so their file must never run next to another one
 */
function run({shard, shards, port, community = false}) {
  const web = webInstance(port)
  const metadata = loadMetadata()
  const placeholder = placeholderInstance(port, metadata)
  //Cases of this file, in the same order as in the cases files
  const tests = split(index(metadata), shards ?? 1).filter(([{2: {community: isCommunity}}, assigned]) => community ? isCommunity : assigned === shard).map(([test]) => test)
  const folders = ["@classic", "@terminal", ".community"].map(folder => path.join(root, "source/templates", folder))
  const clean = async () => await Promise.all(folders.map(folder => fs.promises.rm(folder, {recursive: true, force: true})))

  //Setup
  beforeAll(async () => {
    //Clean community templates (only the file that runs the community template cases does it)
    if (community)
      await clean()
    //Start web instance
    await web.start()
  })
  //Teardown
  afterAll(async () => {
    //Stop web instance
    await web.stop()
    //Clean community templates
    if (community)
      await clean()
  })

  //Tests run
  describe("GitHub Action", () =>
    describe.each([
      ["classic", {}],
      ["terminal", {}],
      ["repository", {repo: "metrics"}],
    ])("Template : %s", (template, query) => {
      for (const [name, input, {skip = [], modes = [], timeout} = {}] of tests) {
        if ((skip.includes(template)) || ((modes.length) && (!modes.includes("action"))))
          test.skip(name, () => null)
        else
          test(name, async () => expect(await action.run({template, base: "", query: JSON.stringify(query), plugins_errors_fatal: true, dryrun: true, use_mocked_data: true, verify: true, retries: 1, ...input})).toBe(true), timeout)
      }
    }))

  describe("Web instance", () =>
    describe.each([
      ["classic", {}],
      ["terminal", {}],
      ["repository", {repo: "metrics"}],
    ])("Template : %s", (template, query) => {
      for (const [name, input, {skip = [], modes = [], timeout} = {}] of tests) {
        if ((skip.includes(template)) || ((modes.length) && (!modes.includes("web"))))
          test.skip(name, () => null)
        else
          test(name, async () => expect(await web.run({template, base: 0, ...query, plugins_errors_fatal: true, verify: true, ...input})).toBe(true), timeout)
      }
    }))

  //The template comes last, as the web page only previews these two (a case may ask for the repository template, which the page hides)
  describe("Web instance (placeholder)", () =>
    describe.each([
      ["classic", {}],
      ["terminal", {}],
    ])("Template : %s", (template, query) => {
      for (const [name, input, {skip = [], modes = [], timeout} = {}] of tests) {
        if ((skip.includes(template)) || ((modes.length) && (!modes.includes("placeholder"))))
          test.skip(name, () => null)
        else
          test(name, async () => expect(await placeholder.run({base: 0, ...query, ...input, template})).toBe(true), timeout)
      }
    }))
}

module.exports = {run, split, index, webInstance, placeholderInstance, loadMetadata}
