//Imports
import octicons from "@primer/octicons"
import twemojis from "@twemoji/parser"
import axios from "axios"
import processes from "child_process"
import crypto from "crypto"
import { minify as csso } from "csso"
import * as d3 from "d3"
import emoji from "emoji-name-map"
import { fileTypeFromBuffer } from "file-type"
import fs from "fs/promises"
import { JSDOM } from "jsdom"
import linguist from "linguist-js"
import { Marked, marked, Renderer } from "marked"
import { minimatch } from "minimatch"
import opengraph from "open-graph-scraper"
import os from "os"
import paths from "path"
import prism from "prismjs"
import prism_lang from "prismjs/components/index.js"
import _puppeteer from "puppeteer"
import purgecss from "purgecss"
import readline from "readline"
import htmlsanitize from "sanitize-html"
import sharp from "sharp"
import { simpleGit as git } from "simple-git"
import * as SVGO from "svgo"
import url from "url"
import util from "util"
import xmlformat from "xml-formatter"
prism_lang()

//Failed requests keep only their method and site, as the headers, address, body and password sent may carry tokens
//This covers the shared axios instance only: one made with axios.create() would need the same hook (nothing uses one today)
axios.interceptors.response.use(undefined, error => {
  strip(error)
  throw error
})

/**Remove what was sent from the error of a failed request, which is changed in place (it never throws) */
function strip(error) {
  //Each step is tried on its own, so that one failing does not keep the others from running
  const attempt = step => {
    try {
      return step()
    }
    catch {
      return undefined
    }
  }
  const sent = config => {
    const method = attempt(() => config.method)
    const site = attempt(() => new URL(config.url, config.baseURL).origin)
    return {method, ...((site) && (site !== "null") ? {url: site} : null)}
  }
  for (const target of [error, attempt(() => error.response)]) {
    //A config which cannot be replaced is removed
    attempt(() => {
      if (!target.config)
        return
      try {
        target.config = sent(target.config)
      }
      catch {
        delete target.config
      }
    })
    attempt(() => delete target.request)
  }
  //Raw addresses of address errors, and the underlying error (which can hold them too)
  for (const key of ["input", "base", "url", "cause"])
    attempt(() => delete error[key])
}

//Exports
export { axios, d3, emoji, fs, git, minimatch, opengraph, os, paths, processes, sharp, url, util }

/**Returns module __dirname */
export function __module(module) {
  return paths.join(paths.dirname(url.fileURLToPath(module)))
}

/**Puppeteer instantier */
export const puppeteer = {
  async launch() {
    return _puppeteer.launch({
      headless: this.headless,
      executablePath: process.env.PUPPETEER_BROWSER_PATH,
      args: this.headless ? ["--no-sandbox", "--disable-extensions", "--disable-setuid-sandbox", "--disable-dev-shm-usage"] : [],
      ignoreDefaultArgs: ["--disable-extensions"],
    })
  },
  headless: "new",
  events: ["load", "domcontentloaded", "networkidle2"],
}

/**Plural formatter */
export function s(value, end = "") {
  return value !== 1 ? {y: "ies", "": "s"}[end] : end
}

/**Formatters */
export function formatters({timeZone} = {}) {
  //Check options
  try {
    new Date().toLocaleString("fr", {timeZoneName: "short", timeZone})
  }
  catch {
    timeZone = undefined
  }

  /**Formatter */
  const format = function(n, {sign = false, unit = true, fixed} = {}) {
    if (unit) {
      for (const {u, v} of [{u: "b", v: 10 ** 9}, {u: "m", v: 10 ** 6}, {u: "k", v: 10 ** 3}]) {
        if (n / v >= 1)
          return `${(sign) && (n > 0) ? "+" : ""}${(n / v).toFixed(fixed ?? 2).substr(0, 4).replace(/[.]0*$/, "")}${u}`
      }
    }
    return `${(sign) && (n > 0) ? "+" : ""}${fixed ? n.toFixed(fixed) : n}`
  }

  /**Bytes formatter */
  format.bytes = function(n) {
    for (const {u, v} of [{u: "E", v: 10 ** 18}, {u: "P", v: 10 ** 15}, {u: "T", v: 10 ** 12}, {u: "G", v: 10 ** 9}, {u: "M", v: 10 ** 6}, {u: "k", v: 10 ** 3}]) {
      if (n / v >= 1)
        return `${(n / v).toFixed(2).substr(0, 4).replace(/[.]0*$/, "")} ${u}B`
    }
    return `${n} byte${n > 1 ? "s" : ""}`
  }

  /**Percentage formatter */
  format.percentage = function(n, {rescale = true} = {}) {
    return `${
      (n * (rescale ? 100 : 1)).toFixed(2)
        .replace(/(?<=[.])(?<decimal>[1-9]*)0+$/, "$<decimal>")
        .replace(/[.]$/, "")
    }%`
  }

  /**Text ellipsis formatter */
  format.ellipsis = function(text, {length = 20} = {}) {
    text = `${text}`
    if (text.length < length)
      return text
    return `${text.substring(0, length)}…`
  }

  /**Date formatter */
  format.date = function(string, options) {
    if (options.date) {
      delete options.date
      Object.assign(options, {day: "numeric", month: "short", year: "numeric"})
    }
    if (options.time) {
      delete options.time
      Object.assign(options, {hour: "2-digit", minute: "2-digit", second: "2-digit"})
    }
    return new Intl.DateTimeFormat("en-GB", {timeZone, ...options}).format(new Date(string))
  }

  /**License formatter */
  format.license = function(license) {
    if (license.spdxId === "NOASSERTION")
      return license.name
    return license.nickname ?? license.spdxId ?? license.name
  }

  /**Error formatter */
  format.error = function(error, {descriptions = {}, ...attributes} = {}) {
    try {
      //Extras features or enable state error
      if ((error.extras) || (error.enabled))
        throw {error: {message: error.message, instance: error}}
      //Already formatted error
      if (error.error?.message)
        throw error
      //Custom description
      let message = "Unexpected error"
      if (descriptions.custom) {
        const description = descriptions.custom(error)
        if (description)
          message += ` (${description})`
      }
      //Axios error
      if (error.isAxiosError) {
        //Error code
        const status = error.response?.status
        message = `API error: ${status}`

        //Error description (optional)
        if ((descriptions) && (descriptions[status]))
          message += ` (${descriptions[status]})`
        else {
          const description = error.response?.data?.errors?.[0]?.message ?? error.response.data?.error_description ?? error.response?.data?.message ?? null
          if (description)
            message += ` (${description})`
        }

        //Error data
        console.debug(error.response.data)
        error = error.response?.data ?? null
        throw {error: {message, instance: error}}
      }
      throw {error: {message, instance: error}}
    }
    catch (error) {
      return Object.assign(error, attributes)
    }
  }

  return {format}
}

/**Array shuffler */
export function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[array[i], array[j]] = [array[j], array[i]]
  }
  return array
}

/**Escape html */
export function htmlescape(string, u = {"&": true, "<": true, ">": true, '"': true, "'": true}) {
  return string
    .replace(/&(?!(?:amp|lt|gt|quot|apos);)/g, u["&"] ? "&amp;" : "&")
    .replace(/</g, u["<"] ? "&lt;" : "<")
    .replace(/>/g, u[">"] ? "&gt;" : ">")
    .replace(/"/g, u['"'] ? "&quot;" : '"')
    .replace(/'/g, u["'"] ? "&apos;" : "'")
}

/**Unescape html */
export function htmlunescape(string, u = {"&": true, "<": true, ">": true, '"': true, "'": true}) {
  return string
    .replace(/&lt;/g, u["<"] ? "<" : "&lt;")
    .replace(/&gt;/g, u[">"] ? ">" : "&gt;")
    .replace(/&quot;/g, u['"'] ? '"' : "&quot;")
    .replace(/&(?:apos|#39);/g, u["'"] ? "'" : "&apos;")
    .replace(/&amp;/g, u["&"] ? "&" : "&amp;")
}

/**Strip emojis from string */
export function stripemojis(string) {
  return string.replace(/[^\p{L}\p{N}\p{P}\p{Z}^$\n]/gu, "")
}

/**Language analyzer (single file) */
export async function language({filename, patch}) {
  console.debug(`metrics/language > ${filename}`)
  const {files: {results}} = await linguist.analyseRawContent({[filename]: patch})
  const result = (results[filename] ?? "unknown").toLocaleLowerCase()
  console.debug(`metrics/language > ${filename} > result: ${result}`)
  return result
}

/**Pushed commits cache (per rest client so results are never shared between tokens, short lived and bounded as web instances keep their clients) */
const _pushed = {clients: new WeakMap(), ttl: 10 * 60 * 1000, max: 200}

/**Commits of a push event (push events payloads do not list them anymore, so they are fetched from compare api) */
export async function pushed({rest, repository = "", before = "", head = "", limit = 20}) {
  if (!rest)
    return {total: 0, commits: []}
  if (!_pushed.clients.has(rest))
    _pushed.clients.set(rest, new Map())
  const cache = _pushed.clients.get(rest)
  for (const [key, {expire}] of cache) {
    if ((expire > Date.now()) && (cache.size < _pushed.max))
      break
    cache.delete(key)
  }
  const key = `${repository}@${before}...${head}`
  if (!cache.has(key))
    cache.set(key, {expire: Date.now() + _pushed.ttl, result: pushcommits({rest, repository, before, head})})
  //Commits are listed from oldest to newest, only the most recent ones are kept
  const {total, commits} = await cache.get(key).result
  return {total, commits: commits.slice(-limit)}
}

/**Fetch commits of a push event (never throws) */
async function pushcommits({rest, repository, before, head}) {
  const missing = sha => (!sha) || (/^0+$/.test(sha))
  const [owner, repo] = repository.split("/")
  //Deleted ref or malformed event
  if ((!owner) || (!repo) || (missing(head)))
    return {total: 0, commits: []}
  //Compare previous and new head of pushed ref
  if (!missing(before)) {
    try {
      const {data: {total_commits: total, commits, files}} = await rest.repos.compareCommitsWithBasehead({owner, repo, basehead: `${before}...${head}`})
      //A single commit comparison lists the same files as this commit, which saves a request
      if ((total === 1) && (commits.length === 1) && (Array.isArray(files)))
        commits[0] = {...commits[0], files}
      return {total: total ?? commits.length, commits}
    }
    catch (error) {
      console.debug(`metrics/pushed > ${repository} > could not compare ${before}...${head} (${error})`)
    }
  }
  //New ref or failed comparison (e.g. force push or deleted repository), fallback on head commit
  try {
    const {data: commit} = await rest.repos.getCommit({owner, repo, ref: head})
    return {total: 1, commits: [commit]}
  }
  catch (error) {
    console.debug(`metrics/pushed > ${repository} > could not fetch commit ${head} (${error})`)
  }
  return {total: 0, commits: []}
}

/**Pull requests cache (per rest client so results are never shared between tokens, short lived and bounded as web instances keep their clients) */
const _pulled = {clients: new WeakMap(), ttl: 10 * 60 * 1000, max: 200}

/**Details of a pull request (pull request events payloads do not include them anymore, so they are fetched from pulls api) */
export async function pulled({rest, repository = "", number = 0}) {
  if (!rest)
    return null
  if (!_pulled.clients.has(rest))
    _pulled.clients.set(rest, new Map())
  const cache = _pulled.clients.get(rest)
  for (const [key, {expire}] of cache) {
    if ((expire > Date.now()) && (cache.size < _pulled.max))
      break
    cache.delete(key)
  }
  const key = `${repository}/pulls/${number}`
  if (!cache.has(key)) {
    //Failures that may be transient (server errors, rate limits, network errors) are not kept so a later call can retry
    const entry = {expire: Date.now() + _pulled.ttl}
    entry.result = pullrequest({rest, repository, number}).then(({data, transient}) => {
      if ((transient) && (cache.get(key) === entry))
        cache.delete(key)
      return data
    })
    cache.set(key, entry)
  }
  return cache.get(key).result
}

/**Fetch a pull request (never throws, data is null when it cannot be read and transient is set when the failure may not be permanent) */
async function pullrequest({rest, repository, number}) {
  const [owner, repo] = repository.split("/")
  const pull_number = Number(number)
  //Malformed event
  if ((!owner) || (!repo) || (!Number.isInteger(pull_number)) || (pull_number < 1))
    return {data: null, transient: false}
  try {
    const {data} = await rest.pulls.get({owner, repo, pull_number})
    if (!data)
      return {data: null, transient: false}
    return {data: {...data, merged: Boolean(data.merged || data.merged_at)}, transient: false}
  }
  catch (error) {
    console.debug(`metrics/pulled > ${repository} > could not fetch pull request ${pull_number} (${error})`)
    return {data: null, transient: !unreadable(error)}
  }
}

/**Check whether an api error means the resource cannot be read (not found, gone, forbidden without rate limit, unprocessable) rather than a transient failure */
function unreadable(error) {
  const status = Number(error?.status ?? error?.response?.status)
  const headers = error?.response?.headers ?? {}
  const ratelimited = (`${headers["x-ratelimit-remaining"]}` === "0") || (headers["retry-after"] !== undefined) || (/rate limit/i.test(`${error?.message ?? ""} ${error?.response?.data?.message ?? ""}`))
  if ([404, 410, 422].includes(status))
    return true
  if (status === 403)
    return !ratelimited
  return false
}

/**Run command (use this to execute commands and process whole output at once, may not be suitable for large outputs) */
export async function run(command, options, {prefixed = true, log = true, debug = true} = {}) {
  const prefix = {win32: "wsl"}[process.platform] ?? ""
  command = `${prefixed ? prefix : ""} ${command}`.trim()
  return new Promise((solve, reject) => {
    if (debug)
      console.debug(`metrics/command/run > ${command}`)
    const child = processes.exec(command, options)
    let [stdout, stderr] = ["", ""]
    child.stdout.on("data", data => stdout += data)
    child.stderr.on("data", data => stderr += data)
    child.on("close", code => {
      if (debug)
        console.debug(`metrics/command/run > ${command} > exited with code ${code}`)
      if (log) {
        console.debug(stdout)
        console.debug(stderr)
      }
      return code === 0 ? solve(stdout) : reject(stderr)
    })
  })
}

/**Spawn command (use this to execute commands and process output on the fly) */
export async function spawn(command, args = [], options = {}, {prefixed = true, timeout = 300 * 1000, stdout, debug = true} = {}) { //eslint-disable-line max-params
  const prefix = {win32: "wsl"}[process.platform] ?? ""
  if ((prefixed) && (prefix)) {
    args.unshift(command)
    command = prefix
  }
  if (!stdout)
    throw new Error("`stdout` argument was not provided, use run() instead of spawn() if processing output is not needed")
  return new Promise((solve, reject) => {
    if (debug)
      console.debug(`metrics/command/spawn > ${command} with ${args.join(" ")}`)
    const child = processes.spawn(command, args, {...options, shell: true, timeout})
    const reader = readline.createInterface({input: child.stdout})
    reader.on("line", stdout)
    const closed = new Promise(close => reader.on("close", close))
    child.on("close", async code => {
      if (debug)
        console.debug(`metrics/command/spawn > ${command} with ${args.join(" ")} > exited with code ${code}`)
      await closed
      if (debug)
        console.debug(`metrics/command/spawn > ${command} with ${args.join(" ")} > reader closed`)
      return code === 0 ? solve() : reject()
    })
  })
}

/**Check command existence */
export async function which(command) {
  try {
    console.debug(`metrics/command > checking existence of ${command}`)
    await run(`which ${command}`)
    return true
  }
  catch {
    console.debug(`metrics/command > checking existence of ${command} > failed`)
  }
  return false
}

/**Code highlighter */
export function highlight(code, lang) {
  return lang in prism.languages ? prism.highlight(code, prism.languages[lang]) : code
}

/**Markdown template source translator: rewrites "{{ x }}" and "{% code %}" to the default "<% %>" delimiters (existing "<% %>" blocks are left untouched) so that the source is rendered in a single pass. Tags written "{%%" and "%%}" outside of a block stay literal "{%" and "%}" (as "<%%" and "%%>" do for ejs). Source is scanned once: a delimiter without its closing one is left as text and later ones of its kind are not searched again, which keeps the time linear */
export function markdownSource(source) {
  source = `${source}`
  const tags = /<%|\{\{ |\{%%?|%%\}/g
  const closing = {"<%": "%>", "{{ ": " }}", "{%": "%}"}
  const unclosed = new Set()
  const output = []
  let copied = 0
  for (let match = tags.exec(source); match; match = tags.exec(source)) {
    const [tag] = match
    const {index} = match
    //Literal brace tags are printed by a code block, so that they are neither text left for the template nor code
    if ((tag === "{%%") || (tag === "%%}")) {
      output.push(source.slice(copied, index), `<%- ${JSON.stringify(tag === "{%%" ? "{%" : "%}")} %>`)
      copied = index + tag.length
      continue
    }
    if (unclosed.has(tag))
      continue
    const from = index + tag.length
    const to = source.indexOf(closing[tag], from)
    //No closing delimiter is left in the rest of the source, so no later one of this kind can be closed either
    if (to < 0) {
      unclosed.add(tag)
      tags.lastIndex = index + 1
      continue
    }
    const content = source.slice(from, to)
    const after = to + closing[tag].length
    output.push(source.slice(copied, index))
    output.push(tag === "<%" ? source.slice(index, after) : tag === "{{ " ? `<%= ${content} %>` : `<%${content}%>`)
    copied = after
    tags.lastIndex = after
  }
  output.push(source.slice(copied))
  return output.join("")
}

/**Escape every special character of plain text, the way marked did for code blocks */
function plain(string) {
  return `${string}`.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")
}

/**Close the empty tag that marked's own renderer wrote, the way marked did itself before (text that is not a tag stays as it is) */
function closed(html, tag, space = "") {
  return html.startsWith(`<${tag}`) ? html.replace(/>(\s*)$/, `${space}/>$1`) : html
}

/**Marked's own renderer, used to build the tags that are closed below */
const standard = new Renderer()

/**Keep the line breaks that follow a block of HTML, which marked now reports as separate "space" tokens (a block of HTML used to include them, also at the end of a quote that is followed by a blank line) */
function spacing(tokens, inherited = "") {
  for (const [index, token] of tokens.entries()) {
    const next = tokens[index + 1]
    const after = next?.type === "space" ? next.raw : (index === tokens.length - 1 ? inherited : "")
    //The source is used because the text may already include the first of these line breaks
    if ((token.type === "html") && (token.block))
      token.text = token.raw + after
    //Only quotes pass the line break on to what they contain
    if (token.type === "blockquote")
      spacing(token.tokens, next?.type === "space" ? "\n" : after)
    else if (token.type === "list")
      token.items.forEach(item => spacing(item.tokens))
  }
}

/**Markdown parser for user content. Current versions of marked no longer mark up code or close empty tags by themselves, so the render functions below do it */
const parser = new Marked({
  hooks: {
    processAllTokens(tokens) {
      spacing(tokens)
      return tokens
    },
  },
  renderer: {
    code({text, lang}) {
      //Only the first word of the code block's info text is the language
      const [language] = `${lang ?? ""}`.match(/^\S*/)
      //Known languages are marked up by prism, any other code is shown as plain escaped text
      const code = language in prism.languages ? highlight(text, language) : plain(text)
      return `<pre><code${language ? ` class="language-${plain(language)}"` : ""}>${code.replace(/\n$/, "")}\n</code></pre>\n`
    },
    //Empty tags are closed where marked writes them, so the user's own HTML is never touched
    br: token => closed(standard.br(token), "br"),
    hr: token => closed(standard.hr(token), "hr"),
    image(token) {
      return closed(standard.image.call(this, token), "img")
    },
    checkbox: token => closed(standard.checkbox(token), "input", " "),
  },
})

/**Markdown-html sanitizer-interpreter */
export async function markdown(text, {mode = "inline", codelines = Infinity} = {}) {
  //Sanitize user input once to prevent injections and parse into markdown
  let rendered = await parser.parse(htmlunescape(htmlsanitize(`${text ?? ""}`)), {silent: true})
  //Text turned back from escapes above also leaves the & of link addresses bare, and written-out control characters (&#1;) become real ones, which XML does not allow
  rendered = rendered.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\dA-Fa-f]+);)/g, "&amp;")
  //Characters that XML forbids are dropped
  rendered = rendered.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\ufffe\uffff]/g, "") //eslint-disable-line no-control-regex
  //Markdown mode
  switch (mode) {
    case "inline": {
      rendered = htmlsanitize(
        htmlsanitize(rendered, {
          allowedTags: ["h1", "h2", "h3", "h4", "h5", "h6", "br", "blockquote", "code", "span"],
          allowedAttributes: {code: ["class"], span: ["class"]},
        }),
        {
          allowedAttributes: {code: ["class"], span: ["class"]},
          transformTags: {h1: "b", h2: "b", h3: "b", h4: "b", h5: "b", h6: "b", blockquote: "i"},
        },
      )
      break
    }
    default:
      break
  }
  //Trim code snippets
  rendered = rendered.replace(/(?<open><code[\s\S]*?>)(?<code>[\s\S]*?)(?<close><\/code>)/g, (m, open, code, close) => { //eslint-disable-line max-params
    const lines = code.trim().split("\n")
    if (lines.length > 1) {
      if (/class=".*language-[\s\S]+?.*"/.test(open))
        open = open.replace(/class="/, 'class="language-multiline ').replace(/>$/, ' xml:space="preserve">')
      else if (!/class="[\s\S]*"/.test(open))
        open = open.replace(/>/g, ' class="language-multiline" xml:space="preserve">')
    }
    return `${open}${lines.slice(0, codelines).join("\n")}${lines.length > codelines ? `\n<span class="token trimmed">(${lines.length - codelines} more ${lines.length - codelines === 1 ? "line was" : "lines were"} trimmed)</span>` : ""}${close}`
  })
  return rendered
}

/**Filters */
export const filters = {
  /**GitHub query filter */
  github(text, object) {
    console.debug(`metrics/svg/ghquery > checking ${text} against ${JSON.stringify(object)}`)
    const result = text.split(/(?<!NOT) /).map(x => x.trim()).filter(x => x).map(criteria => {
      const [key, filters] = criteria.split(":")
      const value = object[/^NOT /.test(key) ? key.substring(3).trim() : /^-/.test(key) ? key.substring(1).trim() : key.trim()]
      console.debug(`metrics/svg/ghquery > checking ${criteria} against ${value}`)
      if (value === undefined) {
        console.debug(`metrics/svg/ghquery > value for ${criteria} is undefined, considering it truthy`)
        return true
      }
      return filters?.split(",").map(x => x.trim()).filter(x => x).map(filter => {
        if (!Number.isFinite(Number(value))) {
          if (/^NOT /.test(filter))
            return value !== filter.substring(3).trim()
          if (/^-/.test(key))
            return value !== filter
          return value === filter.trim()
        }
        switch (true) {
          case /^true$/.test(filter):
            return value === true
          case /^false$/.test(filter):
            return value === false
          case /^>\d+$/.test(filter):
            return value > Number(filter.substring(1))
          case /^>=\d+$/.test(filter):
            return value >= Number(filter.substring(2))
          case /^<\d+$/.test(filter):
            return value < Number(filter.substring(1))
          case /^<=\d+$/.test(filter):
            return value <= Number(filter.substring(2))
          case /^\d+$/.test(filter):
            return value === Number(filter)
          case /^\d+..\d+$/.test(filter): {
            const [a, b] = filter.split("..").map(Number)
            return (value >= a) && (value <= b)
          }
          default:
            return false
        }
      }).reduce((a, b) => a || b, false) ?? false
    }).reduce((a, b) => a && b, true)
    console.debug(`metrics/svg/ghquery > ${result ? "matching" : "not matching"}`)
    return result
  },
  /**Repository filter*/
  repo(repository, patterns, {debug = true} = {}) {
    //Disable filtering when no pattern is provided
    if (!patterns.length)
      return true

    //Normalize repository handle
    let repo, user
    if (repository.nameWithOwner)
      repository = repository.nameWithOwner
    if ((repository.name) && (repository.owner?.login)) {
      user = repository.owner.login
      repo = repository.name
    }
    user = (user ?? repository.split("/")[0]).toLocaleLowerCase()
    repo = (repo ?? repository.split("/")[1]).toLocaleLowerCase()
    const handle = `${user}/${repo}`

    let include = true
    //Advanced pattern matching
    if (patterns[0] === "@use.patterns") {
      if (debug)
        console.debug(`metrics/filters/repo > ${repo} > using advanced pattern matching`)
      const options = {nocase: true}
      for (let pattern of patterns) {
        if (pattern.startsWith("#"))
          continue
        let action = false
        if ((pattern.startsWith("+")) || (pattern.startsWith("-"))) {
          action = pattern.charAt(0) === "+"
          pattern = pattern.substring(1)
        }
        if (minimatch(handle, pattern, options)) {
          if (debug)
            console.debug(`metrics/filters/repo > ${repo} matches ${action ? "including" : "excluding"} pattern ${pattern}`)
          include = action
        }
      }
    }
    //Basic pattern matching
    else {
      if (debug)
        console.debug(`metrics/filters/repo > ${repo} > using basic pattern matching`)
      include = (!patterns.includes(repo)) && (!patterns.includes(handle))
    }

    if (debug)
      console.debug(`metrics/filters/repo > filter ${repo} (${include ? "included" : "excluded"})`)
    return include
  },
  /**Organization filter (exclusion list, same semantics as repo) */
  organization(organizationLogin, patterns, {debug = true} = {}) {
    if (!patterns.length)
      return true

    const org = `${organizationLogin}`.toLocaleLowerCase()

    let include = true
    if (patterns[0] === "@use.patterns") {
      if (debug)
        console.debug(`metrics/filters/organization > ${org} > using advanced pattern matching`)
      const options = {nocase: true}
      for (let pattern of patterns) {
        if (pattern.startsWith("#"))
          continue
        let action = false
        if ((pattern.startsWith("+")) || (pattern.startsWith("-"))) {
          action = pattern.charAt(0) === "+"
          pattern = pattern.substring(1)
        }
        if (minimatch(org, pattern, options)) {
          if (debug)
            console.debug(`metrics/filters/organization > ${org} matches ${action ? "including" : "excluding"} pattern ${pattern}`)
          include = action
        }
      }
    }
    else {
      if (debug)
        console.debug(`metrics/filters/organization > ${org} > using basic pattern matching`)
      include = !patterns.includes(org)
    }

    if (debug)
      console.debug(`metrics/filters/organization > filter ${org} (${include ? "included" : "excluded"})`)
    return include
  },
  /**Text filter*/
  text(text, patterns, {debug = true} = {}) {
    //Disable filtering when no pattern is provided
    if (!patterns.length)
      return true

    //Normalize text
    text = `${text}`.toLocaleLowerCase()

    //Basic pattern matching
    const include = !patterns.includes(text)
    if (debug)
      console.debug(`metrics/filters/text > filter ${text} (${include ? "included" : "excluded"})`)
    return include
  },
}

//Content whose first element is <svg>, after any XML declaration, comments and doctype
const svg_document = /^\s*(?:(?:<\?(?:[^?]|\?(?!>))*\?>|<!--(?:[^-]|-(?!->))*-->|<!DOCTYPE[^>[]*(?:\[[^\]]*\]\s*)?>)\s*)*<(?:[\w-]+:)?svg[\s/>]/i

/**Image to base64 */
export async function imgb64(image, {width, height, fallback = true} = {}) {
  //Ignore already encoded-base 64
  if ((typeof image === "string") && (image.startsWith("data:image/png;base64")))
    return image
  //Undefined image
  if (!image)
    return fallback ? "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mOcOnfpfwAGfgLYttYINwAAAABJRU5ErkJggg==" : null
  //Load image (anything which can't be downloaded or read as a picture is replaced by the fallback)
  try {
    //SVG image
    if ((typeof image === "string") && (image.endsWith(".svg"))) {
      const buffer = Buffer.from(await fetch(image).then(response => response.arrayBuffer()))
      const encoding = {"255": "utf-16le", "254": "utf-16be"}[buffer[0]] ?? "utf-8"
      if (!svg_document.test(new TextDecoder(encoding).decode(buffer)))
        throw new Error("Not an SVG image")
      return `data:image/svg+xml;base64,${buffer.toString("base64")}`
    }
    let ext = "png"
    if (image.startsWith("http://") || image.startsWith("https://")) {
      const buffer = Buffer.from(await fetch(image).then(response => response.arrayBuffer()))
      ext = (await fileTypeFromBuffer(buffer))?.ext ?? ext
      image = sharp(buffer)
    }
    else {
      image = sharp(image)
    }
    //Resize image
    if ((width) && (height))
      image = image.resize({width: width > 0 ? width : null, height: height > 0 ? height : null})
    return `data:image/${ext};base64,${(await image.toBuffer()).toString("base64")}`
  }
  catch (error) {
    console.debug(`metrics/imgb64 > error > ${error}${fallback ? " (using fallback image instead)" : ""}`)
    return imgb64(null, {fallback})
  }
}

/**SVG utils */
export const svg = {
  /**Render as pdf */
  async pdf(rendered, {paddings = "", style = "", twemojis = false, gemojis = false, octicons = false, rest = null, errors = []} = {}) {
    //Instantiate browser if needed
    if (!svg.resize.browser) {
      svg.resize.browser = await puppeteer.launch()
      console.debug(`metrics/svg/pdf > started ${await svg.resize.browser.version()}`)
    }
    //Additional transformations
    if (twemojis)
      rendered = await svg.twemojis(rendered, {custom: false})
    if ((gemojis) && (rest))
      rendered = await svg.gemojis(rendered, {rest})
    if (octicons)
      rendered = await svg.octicons(rendered)
    rendered = marked.parse(rendered)
    //Render through browser and print pdf
    console.debug("metrics/svg/pdf > loading svg")
    const page = await svg.resize.browser.newPage()
    page.on("console", message => console.debug(`metrics/svg/pdf > puppeteer > ${message.text()}`))
    await page.setContent(`<main class="markdown-body">${rendered}</main>`, {waitUntil: puppeteer.events})
    console.debug("metrics/svg/pdf > loaded svg successfully")
    const margins = (Array.isArray(paddings) ? paddings : paddings.split(",")).join(" ")
    console.debug(`metrics/svg/pdf > margins set to ${margins}`)
    await page.addStyleTag({
      content: `
        main { margin: ${margins}; }
        main svg { height: 1em; width: 1em; }
        ${await fs.readFile(paths.join(__module(import.meta.url), "../../../node_modules", "@primer/css/dist/markdown.css")).catch(_ => "")}${style}
      `,
    })
    rendered = Buffer.from(await page.pdf())
    //Result
    await page.close()
    console.debug("metrics/svg/pdf > rendering complete")
    return {rendered, mime: "application/pdf", errors}
  },
  /**Render and resize svg */
  async resize(rendered, {paddings, convert, scripts = []}) {
    //Instantiate browser if needed
    if (!svg.resize.browser) {
      svg.resize.browser = await puppeteer.launch()
      console.debug(`metrics/svg/resize > started ${await svg.resize.browser.version()}`)
    }
    //Format padding
    const padding = {width: 1, height: 1, absolute: {width: 0, height: 0}}
    paddings = Array.isArray(paddings) ? paddings : `${paddings}`.split(",").map(x => x.trim())
    for (const [i, dimension] of [[0, "width"], [1, "height"]]) {
      let operands = paddings?.[i] ?? paddings[0]
      let {relative} = operands.match(/(?<relative>[+-]?[\d.]+)%$/)?.groups ?? {}
      operands = operands.replace(relative, "").trim()
      let {absolute} = operands.match(/^(?<absolute>[+-]?[\d.]+)/)?.groups ?? {}
      if (Number.isFinite(Number(absolute)))
        padding.absolute[dimension] = Number(absolute)
      if (Number.isFinite(Number(relative)))
        padding[dimension] = 1 + Number(relative / 100)
    }
    console.debug(`metrics/svg/resize > padding width*${padding.width}+${padding.absolute.width}, height*${padding.height}+${padding.absolute.height}`)
    //Render through browser and resize height
    console.debug("metrics/svg/resize > loading svg")
    const page = await svg.resize.browser.newPage()
    page.setViewport({width: 980, height: 980})
    page
      .on("console", message => console.debug(`metrics/svg/resize > puppeteer > ${message.text()}`))
      .on("pageerror", error => console.debug(`metrics/svg/resize > puppeteer > ${error.message}`))
    await page.setContent(rendered, {waitUntil: puppeteer.events})
    console.debug("metrics/svg/resize > loaded svg successfully")
    await page.addStyleTag({content: "body { margin: 0; padding: 0; }"})
    let mime = "image/svg+xml"
    console.debug("metrics/svg/resize > resizing svg")
    let height, resized, width
    try {
      ;({resized, width, height} = await page.evaluate(
        async (padding, scripts) => {
          //Execute additional JavaScript
          for (const script of scripts) {
            try {
              console.debug(`metrics/svg/resize > executing ${script}`)
              await new Function("document", `return (async () => {${script}})()`)(document) //eslint-disable-line no-new-func
              console.debug("metrics/svg/resize > successfully executed user javascript")
            }
            catch (error) {
              console.debug(`an error occurred while evaluating script: ${error}`)
            }
          }
          //Disable animations
          const animated = !document.querySelector("svg").classList.contains("no-animations")
          if (animated)
            document.querySelector("svg").classList.add("no-animations")
          console.debug(`animations are ${animated ? "enabled" : "disabled"}`)
          await new Promise(solve => setTimeout(solve, 2400))
          //Get bounds and resize
          let {y: height, width} = document.querySelector("svg #metrics-end").getBoundingClientRect()
          console.debug(`bounds width=${width}, height=${height}`)
          height = Math.max(1, Math.ceil(height * padding.height + padding.absolute.height))
          width = Math.max(1, Math.ceil(width * padding.width + padding.absolute.width))
          console.debug(`bounds after applying padding width=${width} (*${padding.width}+${padding.absolute.width}), height=${height} (*${padding.height}+${padding.absolute.height})`)
          //Resize svg
          if (document.querySelector("svg").getAttribute("height") === "auto")
            console.debug('skipped height resizing because it was set to "auto"')
          else
            document.querySelector("svg").setAttribute("height", height)
          //Enable animations
          if (animated)
            document.querySelector("svg").classList.remove("no-animations")
          //Result
          return {resized: new XMLSerializer().serializeToString(document.querySelector("svg")), height, width}
        },
        padding,
        scripts,
      ))
    }
    catch (error) {
      console.debug(`metrics/svg/resize > an error occurred: ${error}`)
      throw error
    }
    //Convert if required
    if (convert) {
      console.debug(`metrics/svg/resize > convert to ${convert}`)
      resized = await page.screenshot({type: convert, clip: {x: 0, y: 0, width, height}, omitBackground: true})
      mime = `image/${convert}`
    }
    //Result
    await page.close()
    console.debug("metrics/svg/resize > rendering complete")
    return {resized, mime}
  },
  /**Hash a SVG (removing its metadata first)*/
  async hash(rendered) {
    //Handle empty case
    if (!rendered)
      return null
    //Instantiate browser if needed
    if (!svg.resize.browser) {
      svg.resize.browser = await puppeteer.launch()
      console.debug(`metrics/svg/hash > started ${await svg.resize.browser.version()}`)
    }
    //Compute hash
    const page = await svg.resize.browser.newPage()
    await page.setContent(rendered, {waitUntil: puppeteer.events})
    const data = await page.evaluate(async () => {
      document.querySelector("footer")?.remove()
      return document.querySelector("svg").outerHTML
    })
    const hash = crypto.createHash("md5").update(data).digest("hex")
    //Result
    await page.close()
    console.debug(`metrics/svg/hash > MD5=${hash}`)
    return hash
  },
  /**Render twemojis */
  async twemojis(rendered, {custom = true} = {}) {
    //Load emojis
    console.debug("metrics/svg/twemojis > rendering twemojis")
    const emojis = new Map()
    for (const {text: emoji, url} of twemojis.parse(rendered).filter(({url}) => url)) {
      if (!emojis.has(emoji))
        emojis.set(emoji, (await axios.get(url)).data.replace(/^<svg /, '<svg class="twemoji" '))
    }
    //Apply replacements
    for (const [emoji, twemoji] of emojis) {
      if (custom)
        rendered = rendered.replace(new RegExp(`<metrics[ ]*(?<attributes>[^>]*)>${emoji}</metrics>`, "g"), twemoji.replace(/(<svg class="twemoji" [\s\S]+?)(>)/, "$1 $<attributes> $2"))
      rendered = rendered.replace(new RegExp(emoji, "g"), twemoji)
    }
    return rendered
  },
  /**Render github emojis */
  async gemojis(rendered, {rest}) {
    //Load gemojis
    console.debug("metrics/svg/gemojis > rendering gemojis")
    const emojis = new Map()
    try {
      for (const [emoji, url] of Object.entries((await rest.emojis.get().catch(() => ({data: {}}))).data).map(([key, value]) => [`:${key}:`, value])) {
        if ((!emojis.has(emoji)) && (new RegExp(emoji, "g").test(rendered)))
          emojis.set(emoji, `<img class="gemoji" src="${await imgb64(url)}" height="16" width="16" alt="" />`)
      }
    }
    catch (error) {
      console.debug("metrics/svg/gemojis > could not load gemojis")
      console.debug(error)
    }
    //Apply replacements
    for (const [emoji, gemoji] of emojis)
      rendered = rendered.replace(new RegExp(emoji, "g"), gemoji)
    return rendered
  },
  /**Render github octicons */
  async octicons(rendered) {
    //Load octicons
    console.debug("metrics/svg/octicons > rendering octicons")
    const icons = new Map()
    for (const {name, heights, toSVG} of Object.values(octicons)) {
      for (const size of Object.keys(heights)) {
        const octicon = `:octicon-${name}-${size}:`
        if (new RegExp(`:octicon-${name}(?:-[0-9]+)?:`, "g").test(rendered)) {
          icons.set(octicon, toSVG({height: size, width: size}))
          if (Number(size) === 16)
            icons.set(`:octicon-${name}:`, toSVG({height: size, width: size}))
        }
      }
    }
    //Apply replacements
    for (const [octicon, image] of icons)
      rendered = rendered.replace(new RegExp(octicon, "g"), image)
    return rendered
  },
  /**Optimizers */
  optimize: {
    /**CSS optimizer */
    async css(rendered) {
      //Extract styles
      console.debug("metrics/svg/optimize/css > optimizing")
      const regex = /<style data-optimizable="true">(?<style>[\s\S]*?)<\/style>/
      const cleaned = "<!-- (optimized css) -->"
      const css = []
      while (regex.test(rendered)) {
        const style = htmlunescape(rendered.match(regex)?.groups?.style ?? "")
        rendered = rendered.replace(regex, cleaned)
        css.push({raw: style})
      }
      const content = [{raw: rendered, extension: "html"}]

      //Purge CSS
      const purged = await new purgecss.PurgeCSS().purge({content, css})
      const optimized = `<style>${csso(purged.map(({css}) => css).join("\n")).css}</style>`
      return rendered.replace(cleaned, optimized)
    },
    /**XML optimizer */
    async xml(rendered, {raw = false} = {}) {
      console.debug("metrics/svg/optimize/xml > optimizing")
      if (raw) {
        console.debug("metrics/svg/optimize/xml > skipped as raw option is enabled")
        return rendered
      }
      return xmlformat(rendered, {lineSeparator: "\n", collapseContent: true})
    },
    /**SVG optimizer */
    async svg(rendered, {raw = false} = {}, experimental = new Set()) {
      console.debug("metrics/svg/optimize/svg > optimizing")
      if (raw) {
        console.debug("metrics/svg/optimize/svg > skipped as raw option is enabled")
        return rendered
      }
      if (!experimental.has("--optimize")) {
        console.debug("metrics/svg/optimize/svg > this feature require experimental feature flag --optimize-svg")
        return rendered
      }
      const {error, data: optimized} = await SVGO.optimize(rendered, {
        multipass: true,
        plugins: SVGO.extendDefaultPlugins([
          //Additional cleanup
          {name: "cleanupListOfValues"},
          {name: "removeRasterImages"},
          {name: "removeScriptElement"},
          //Force CSS style consistency
          {name: "inlineStyles", active: false},
          {name: "removeViewBox", active: false},
        ]),
      })
      if (error)
        throw new Error(`Could not optimize SVG: \n${error}`)
      return optimized
    },
  },
}

/**Wait */
export async function wait(seconds) {
  await new Promise(solve => setTimeout(solve, seconds * 1000))
}

/**Create record from puppeteer browser */
export async function record({page, width, height, frames, scale = 1, quality = 80, x = 0, y = 0, delay = 150, background = true}) {
  //Register images frames
  const images = []
  for (let i = 0; i < frames; i++) {
    images.push(await page.screenshot({type: "png", clip: {width, height, x, y}, omitBackground: background}))
    await wait(delay / 1000)
    if (i % 10 === 0)
      console.debug(`metrics/record > processed ${i}/${frames} frames`)
  }
  console.debug(`metrics/record > processed ${frames}/${frames} frames`)
  //Post-processing
  console.debug("metrics/record > applying post-processing")
  return Promise.all(images.map(async buffer => `data:image/png;base64,${(await (sharp(buffer).resize({width: Math.round(width * scale), height: Math.round(height * scale)}).png({quality}).toBuffer())).toString("base64")}`))
}

/**Create gif from puppeteer browser*/
export async function gif({page, width, height, frames, x = 0, y = 0, repeat = true, delay = 150, quality = 10}) {
  try {
    //Register frames as raw pixels (screenshots can be larger than requested size with a device scale factor)
    const images = []
    let size = null
    for (let i = 0; i < frames; i++) {
      const image = sharp(await page.screenshot({clip: {width, height, x, y}})).ensureAlpha()
      const {data, info} = await image.raw().toBuffer({resolveWithObject: true})
      if (!size)
        size = {width: info.width, height: info.height}
      if ((info.width === size.width) && (info.height === size.height))
        images.push(data)
      else
        images.push(await sharp(data, {raw: {width: info.width, height: info.height, channels: 4}}).resize({width: size.width, height: size.height, fit: "fill"}).raw().toBuffer())
      if (frames % 10 === 0)
        console.debug(`metrics/puppeteergif > processed ${i}/${frames} frames`)
    }
    console.debug(`metrics/puppeteergif > processed ${frames}/${frames} frames`)
    //Join frames into an animated gif (delay is given for each frame because a single value only applies to the first one; quality is 1 for best to 30 for fastest, effort is 1 for fastest to 10 for best; identical frames are kept, otherwise they are merged and their delays added up)
    const effort = Math.max(1, Math.min(10, Math.round(10 - (quality - 1) * 9 / 29)))
    const result = await sharp(Buffer.concat(images), {raw: {width: size.width, height: size.height * frames, channels: 4, pageHeight: size.height}}).gif({loop: repeat ? 0 : 1, delay: Array(frames).fill(delay), effort, keepDuplicateFrames: true}).toBuffer()
    return `data:image/gif;base64,${result.toString("base64")}`
  }
  catch (error) {
    console.debug(`metrics/puppeteergif > could not create gif: ${error}`)
    return "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mOcOnfpfwAGfgLYttYINwAAAABJRU5ErkJggg=="
  }
}

/**D3 node wrapper (loosely based on https://github.com/d3-node/d3-node)*/
export class D3node {
  constructor() {
    this.jsdom = new JSDOM()
    this.document = this.jsdom.window.document
  }

  get element() {
    return d3.select(this.document.body)
  }

  createSVG(width, height) {
    const svg = this.element.append("svg").attr("xmlns", "http://www.w3.org/2000/svg")
    if ((width) && (height))
      svg.attr("width", width).attr("height", height)
    return svg
  }

  svgString() {
    return this.element.select("svg").node()?.outerHTML || ""
  }
}

/**Graph utilities */
export const Graph = {
  /**Timeline graph */
  timeline() {
    return this.graph("time", ...arguments)
  },
  /**Line graph */
  line() {
    return this.graph("line", ...arguments)
  },
  /**Basic Graph */
  graph(type, data, {area = true, points = true, text = true, low = NaN, high = NaN, match = null, labels = null, width = 480, height = 315, ticks = 0} = {}) {
    //Generate SVG
    const margin = {top: 10, left: 10, right: 10, bottom: 45}
    const d3n = new D3node()
    const svg = d3n.createSVG(width, height)

    //Data
    const X = data.map(({x}) => x)
    const start = X.at(0)
    const end = X.at(-1)
    const Y = data.map(({y}) => y)
    const extremum = Math.max(...Y)
    high = !Number.isNaN(high) ? high : extremum
    low = !Number.isNaN(low) ? low : 0
    const T = data.map(({text}, i) => text ?? Y[i])

    //Time range
    const x = (type === "time" ? d3.scaleTime() : d3.scaleLinear())
      .domain([start, end])
      .range([margin.top, width - margin.left - margin.right])
    let xticks = d3.axisBottom(x).tickSizeOuter(0)
    if (labels)
      xticks = xticks.tickFormat((_, i) => labels[i])
    if (ticks)
      xticks = xticks.ticks(ticks)
    svg.append("g")
      .attr("transform", `translate(${margin.left},${height - margin.bottom})`)
      .call(xticks)
      .call(g => g.select(".domain").attr("stroke", "rgba(127, 127, 127, .8)"))
      .call(g => g.selectAll(".tick line").attr("stroke-opacity", 0.5))
      .selectAll("text")
      .attr("transform", "translate(-5,5) rotate(-45)")
      .style("text-anchor", "end")
      .style("font-size", 20)
      .attr("fill", "rgba(127, 127, 127, .8)")

    //Data range
    const y = d3.scaleLinear()
      .domain([high, low])
      .range([margin.left, height - margin.top - margin.bottom])
    svg.append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`)
      .call(d3.axisRight(y).ticks(Math.round(height / 50)).tickSize(width - margin.left - margin.right))
      .call(g => g.select(".domain").remove())
      .call(g => g.selectAll(".tick line").attr("stroke-opacity", 0.5).attr("stroke-dasharray", "2,2"))
      .call(g => g.selectAll(".tick text").attr("x", 0).attr("dy", -4))
      .selectAll("text")
      .style("font-size", 20)
      .attr("fill", "rgba(127, 127, 127, .8)")

    //Generate graph line
    const datum = Y.map((y, i) => [X.at(i), y])
    const tdatum = Y.map((y, i) => [X.at(i), y, T[i]])
    const xticked = xticks.scale().ticks(xticks.ticks()[0])
    const yticked = match?.(tdatum, xticked) ?? tdatum
    svg.append("path")
      .datum(datum)
      .attr("transform", `translate(${margin.left},${margin.top})`)
      .attr(
        "d",
        d3.line()
          .curve(d3.curveLinear)
          .x(d => x(d[0]))
          .y(d => y(d[1])),
      )
      .attr("fill", "transparent")
      .attr("stroke", "#87ceeb")
      .attr("stroke-width", 2)

    //Generate graph area
    if (area) {
      svg.append("path")
        .datum(datum)
        .attr("transform", `translate(${margin.left},${margin.top})`)
        .attr(
          "d",
          d3.area()
            .curve(d3.curveLinear)
            .x(d => x(d[0]))
            .y0(d => y(d[1]))
            .y1(() => y(low)),
        )
        .attr("fill", "rgba(88, 166, 255, .1)")
    }

    //Generate graph points
    if (points) {
      svg.append("g")
        .selectAll("circle")
        .data(yticked)
        .join("circle")
        .attr("transform", `translate(${margin.left},${margin.top})`)
        .attr("cx", d => x(d[0]))
        .attr("cy", d => y(d[1]))
        .attr("r", 2)
        .attr("fill", "#106cbc")
    }

    //Generate graph text
    if (text) {
      svg.append("g")
        .attr("fill", "currentColor")
        .attr("text-anchor", "middle")
        .attr("font-family", "sans-serif")
        .attr("font-size", 10)
        .attr("stroke", "rgba(88, 166, 255, .05)")
        .attr("stroke-linejoin", "round")
        .attr("stroke-width", 4)
        .attr("paint-order", "stroke fill")
        .selectAll("text")
        .data(yticked)
        .join("text")
        .attr("transform", `translate(${margin.left},${margin.top - 4})`)
        .attr("x", d => x(d[0]))
        .attr("y", d => y(d[1]))
        .text(d => d[2] ? d[2] : "")
        .attr("fill", "rgba(127, 127, 127, .8)")
    }

    return d3n.svgString()
  },
  /**Pie Graph */
  pie(data, {colors, width = 480, height = 315} = {}) {
    //Generate SVG
    const radius = Math.min(width, height) / 2
    const d3n = new D3node()
    const svg = d3n.createSVG(width, height)

    //Data
    const K = Object.keys(data)
    const V = Object.values(data)
    const I = d3.range(K.length).filter(i => !Number.isNaN(V[i]))

    //Colors
    const spectral = [...d3.schemeSpectral]
    spectral[0] = ["#000000"]
    spectral[1] = spectral[3].slice(0, 1)
    spectral[2] = spectral[3].slice(0, 2)

    //Construct arcs
    const color = d3.scaleOrdinal(K, spectral[K.length])
    const arcs = d3.pie().padAngle(1 / radius).sort(null).value(i => V[i])(I)
    const arc = d3.arc().innerRadius(0).outerRadius(radius)
    const labels = d3.arc().innerRadius(radius / 2).outerRadius(radius / 2)

    svg.append("g")
      .attr("transform", `translate(${width / 2},${height / 2})`)
      .attr("stroke", "white")
      .attr("stroke-width", 1)
      .attr("stroke-linejoin", "round")
      .selectAll("path")
      .data(arcs)
      .join("path")
      .attr("fill", d => colors?.[K[d.data]] ?? color(K[d.data]))
      .attr("d", arc)
      .append("title")
      .text(d => `${K[d.data]}\n${V[d.data]}`)

    svg.append("g")
      .attr("transform", `translate(${width / 2},${height / 2})`)
      .attr("font-family", "sans-serif")
      .attr("font-size", 12)
      .attr("text-anchor", "middle")
      .attr("fill", "white")
      .attr("stroke", "rbga(0,0,0,.9)")
      .attr("paint-order", "stroke fill")
      .selectAll("text")
      .data(arcs)
      .join("text")
      .attr("transform", d => `translate(${labels.centroid(d)})`)
      .selectAll("tspan")
      .data(d => {
        const lines = `${K[d.data]}\n${V[d.data]}`.split(/\n/)
        return (d.endAngle - d.startAngle) > 0.25 ? lines : lines.slice(0, 1)
      })
      .join("tspan")
      .attr("x", 0)
      .attr("y", (_, i) => `${i * 1.1}em`)
      .attr("font-weight", (_, i) => i ? null : "bold")
      .text(d => d)

    return d3n.svgString()
  },
}
