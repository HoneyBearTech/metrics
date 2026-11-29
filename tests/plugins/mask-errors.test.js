//Tests for keeping tokens out of the errors of failed requests
const esm = require("./esm")

//Summaries of the raw errors of the scenarios
const client = {name: "AxiosError", message: "Request failed", code: "ERR_BAD_REQUEST", status: 403, site: "https://example.invalid", stack: expect.any(String)}
const other = {name: "TypeError", message: "Other client failed", site: "https://example.invalid", stack: expect.any(String)}

describe("Errors of failed requests", () => {
  test("keep only the method, the site and the reply", () => {
    const {origin, replied, unanswered, success} = esm("mask-errors.mjs", "requests")
    expect(Object.keys(replied)).toHaveLength(5)
    for (const [name, result] of Object.entries(replied)) {
      const method = {body: "post", auth: "delete"}[name] ?? "get"
      expect(result).toEqual({
        leaked: [],
        config: {method, url: origin},
        replyConfig: {method, url: origin},
        kept: [true, "AxiosError", "ERR_BAD_REQUEST", 401, "Unauthorized", {message: "Bad credentials"}, "7"],
        removed: [false, false, false],
        formatted: "API error: 401 (Bad credentials)",
      })
    }
    expect(success).toEqual({message: "Bad credentials"})
    expect(Object.keys(unanswered)).toHaveLength(4)
    for (const result of Object.values(unanswered))
      expect(result).toMatchObject({leaked: [], left: [], message: "string"})
    expect(unanswered.refused.config).toEqual({method: "get", url: origin})
    //An address which cannot be read fails before the request is made: its raw copy of the address is removed
    expect(unanswered.invalid.config).toBeNull()
  })

  test("are shown as a short summary, without running their code", () => {
    const {masked, called, nested, leaked, unchanged} = esm("mask-errors.mjs", "errors")
    expect(masked.native).toEqual({name: "RangeError", message: "native failure", stack: expect.stringContaining("RangeError: native failure\n    at ")})
    expect(masked.old).toEqual({name: "Error", message: "old failure"})
    expect(masked.fields).toEqual({name: "Error", message: "fields failure", code: "E_FIELDS", status: 418, stack: expect.any(String)})
    //Reading the list of code lines would call the getter of the message, so it is left out
    expect(masked.accessors).toEqual({name: "Error"})
    expect(masked.named).toEqual({message: "named failure"})
    expect(masked.chain).toEqual({})
    expect(masked.client).toEqual(client)
    expect(masked.other).toEqual(other)
    expect(nested).toEqual({list: [{error: client}], same: [expect.any(Object), expect.any(Object)]})
    expect(called).toBe(0)
    expect(leaked).toEqual([])
    expect(unchanged).toBe(true)
  })

  test("are summarized in the results and errors printed, and in the JSON output", () => {
    const {results, ordinary, list, json, leaked} = esm("mask-errors.mjs", "compute")
    expect(results.client).toContain("status: 403")
    expect(results.other).toContain("Other client failed")
    expect(ordinary[0]).toBe(ordinary[1])
    expect(list).toContain("Other client failed")
    expect(json.client).toEqual(client)
    expect(json.other).toEqual({error: {message: "Unexpected error", instance: other}})
    expect(json.ordinary).toEqual({name: "ordinary", list: [1, "two", {three: null}], nested: {deep: {value: true}}})
    expect(leaked).toEqual([])
  })

  test("are summarized in the insights output", () => {
    const {json, leaked} = esm("mask-errors.mjs", "insights")
    expect(json).toEqual({rendered: {plugins: {client, other: {error: {instance: other}}, kept: [1]}}, errors: [client]})
    expect(leaked).toEqual([])
  })

  test("are summarized in the action's list of failed plugins", () => {
    const {list, leaked} = esm("mask-errors.mjs", "action_errors")
    expect(list).toContain("status: 403")
    expect(list).toContain("Other client failed")
    expect(leaked).toEqual([])
  })

  test("are summarized when the action crashes", () => {
    const {code, crash, leaked} = esm("mask-errors.mjs", "action_crash")
    expect(code).toBe(1)
    expect(crash).toHaveLength(1)
    expect(crash[0]).toContain("message: 'Request failed'")
    expect(crash[0]).toContain("site: 'https://example.invalid'")
    expect(leaked).toEqual([])
  })

  test("are summarized when the web server crashes", () => {
    const {statuses, lines, leaked} = esm("mask-errors.mjs", "server")
    //Only the two crashes are printed as objects (the GitHub client prints its own lines)
    const crashes = lines.filter(line => line.startsWith("{"))
    expect(statuses).toEqual([500, 500])
    expect(crashes).toHaveLength(2)
    expect(crashes[0]).toContain("message: 'Request failed'")
    expect(crashes[1]).toContain("message: 'Other client failed'")
    expect(leaked).toEqual([])
  })

  test("are summarized in the insights replies of the web server", () => {
    const {accepted, statuses, client: first, other: second, all, leaked, unchanged} = esm("mask-errors.mjs", "server_insights")
    const failed = {error: {message: "Unexpected error", instance: other}, kept: [1, "two"]}
    expect(accepted).toBe(202)
    expect(statuses).toEqual([200, 200, 200])
    expect(first).toEqual(client)
    expect(second).toEqual(failed)
    expect(all).toEqual({rendered: {kept: true}, mime: "application/json", errors: [client, {name: "other", result: failed}]})
    expect(leaked).toEqual([])
    expect(unchanged).toBe(true)
  })

  test("are summarized without running the code of an address", () => {
    const {site, converted} = esm("mask-errors.mjs", "hooks")
    expect(site).toEqual({name: "Error", message: "address failure", stack: expect.any(String)})
    expect(converted).toBe(0)
  })

  test("are summarized without running any hook which writes their list of code lines", () => {
    const {masked, prepared, kept} = esm("mask-errors.mjs", "stack_hooks")
    expect(Object.keys(masked)).toHaveLength(4)
    for (const summary of Object.values(masked))
      expect(summary).toEqual({name: "Error", message: "hooked failure", stack: expect.stringMatching(/^Error: hooked failure\n    at /)})
    expect(JSON.stringify(masked)).not.toContain("FAKE")
    expect(prepared).toBe(0)
    expect(kept).toEqual({own: true, inherited: true, restored: true})
  })

  test("are replaced in the inherited items of a list", () => {
    const {direct, output, insights, calls, leaked} = esm("mask-errors.mjs", "sparse")
    const summary = expect.objectContaining({name: "Error", message: "inherited failure"})
    for (const list of [direct, output, insights])
      expect(list).toEqual([summary, null])
    expect(calls).toBe(0)
    expect(leaked).toEqual([])
  })

  test("are replaced before their own conversion to JSON, and getters are read once", () => {
    const {output, insights, root, circular, calls, counted, leaked} = esm("mask-errors.mjs", "json")
    const summary = message => expect.objectContaining({name: "Error", message})
    const request = expect.objectContaining({name: "AxiosError", message: "Request failed"})
    const shared = {date: "1970-01-01T00:00:00.000Z", text: "same"}
    const kept = {throwing: summary("throwing failure"), list: [summary("counting failure"), 1], once: "once", flip: request, getters: [{error: request}], shared: [shared, shared]}
    expect(output.samples).toEqual({...kept, set: [summary("counting failure")], map: {error: summary("throwing failure")}})
    expect(output.cycle).toEqual({error: summary("counting failure"), self: {error: summary("counting failure"), self: "[Circular]"}})
    //Sets and maps are left empty by the insights output, as before
    expect(insights).toEqual({...kept, set: {}, map: {}})
    expect(root).toEqual(summary("throwing failure"))
    expect(circular).toBe("TypeError")
    expect(calls).toBe(0)
    expect(counted).toEqual({once: 1, flip: 1})
    expect(leaked).toEqual([])
  })

  test("lose a config which cannot be replaced", () => {
    expect(esm("mask-errors.mjs", "fixed")).toEqual({message: "fixed failure", config: false, leaked: []})
  })
})
