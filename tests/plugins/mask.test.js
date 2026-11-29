//Tests for hiding tokens and secrets in the web server's log
const esm = require("./esm")

describe("Masking of secrets", () => {
  test("hides secret values at any depth, as a whole, and leaves the rest and the original alone", () => {
    const {masked, unchanged, undefinedKept} = esm("mask.mjs", "values")
    expect(masked).toEqual({
      token: "(masked)",
      port: 3000,
      notoken: "visible",
      secrets: "visible",
      oauth: {id: "visible", secret: "(masked)"},
      control: {Token: "(masked)"},
      list: [{password: "(masked)", user: "visible"}, "visible"],
      "pagespeed.token": "(masked)",
      committer_token: "(masked)",
      empty: {token: "", secret: null},
    })
    expect(unchanged).toBe(true)
    expect(undefinedKept).toBe(true)
  })

  test("copes with unusual values", () => {
    const result = esm("mask.mjs", "unusual")
    expect(result.loop).toContain("(masked)")
    expect(result.loop).not.toContain("FAKE_TOKEN")
    expect(result.looped).toBe(true)
    expect(result.called).toBe(0)
    expect(result.kept).toEqual({date: 0, set: [1], callback: "(function)", nothing: null, getter: "(getter)"})
    expect(result.query).toBe("[Object: null prototype] { token: '(masked)' }")
    expect(result.deep).toBe(false)
    expect(result.primitives).toEqual(["text", 1, null, "undefined"])
  })

  test("leaves nothing in the copy that could show a secret when printed", () => {
    const result = esm("mask.mjs", "printed")
    for (const {inspect, json} of Object.values(result)) {
      expect(inspect).not.toContain("FAKE")
      expect(json).not.toContain("FAKE")
    }
    expect(JSON.parse(result.instance.json)).toEqual({nested: {user: "visible", password: "(masked)"}})
    expect(result.map.inspect).toContain("'token' => '(masked)'")
    expect(result.set.inspect).toContain("token: '(masked)'")
    expect(JSON.parse(result.getter.json)).toEqual({nested: "(getter)", secret: "(masked)"})
    expect(JSON.parse(result.toJSON.json)).toEqual({token: "(masked)", toJSON: "(function)"})
    expect(JSON.parse(result.callback.json)).toEqual({nested: "(function)"})
    expect(JSON.parse(result.parameters.json)).toEqual({nested: {}})
    expect(JSON.parse(result.buffer.json)).toEqual({nested: "(object)"})
  })

  test("runs no code of the original, which is left unchanged", () => {
    const {original, reads, traps, proxy, printed} = esm("mask.mjs", "untouched")
    expect(original).toBe("FAKE_ORIGINAL")
    expect(reads).toBe(0)
    expect(traps).toBe(0)
    expect(proxy).toBe("(object)")
    expect(printed).toHaveLength(3)
    for (const text of printed) {
      expect(text).not.toContain("FAKE")
      expect(text).not.toContain("CHANGED")
    }
  })

  test("covers every token option declared by the plugins", () => {
    const options = esm("mask.mjs", "declared")
    expect(options.length).toBeGreaterThanOrEqual(13)
    for (const option of options)
      expect(option).toMatchObject({listed: true, masked: true})
  })

  test("keeps tokens out of the settings and request options printed by the web server", () => {
    const {leaked, ...prints} = esm("mask.mjs", "server")
    //Each print happened and shows that a value was hidden
    expect(Object.fromEntries(Object.entries(prints).map(([name, lines]) => [name, lines.length]))).toMatchObject({settings: 2, request: 1, compute: 2, embed: 1})
    expect(prints.inputs.length).toBeGreaterThan(0)
    for (const lines of Object.values(prints)) {
      for (const line of lines)
        expect(line).toContain("(masked)")
    }
    expect(leaked).toEqual([])
  })
})
