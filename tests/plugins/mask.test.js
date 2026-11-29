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
    expect(result.kept).toBe(true)
    expect(result.query).toBe("[Object: null prototype] { token: '(masked)' }")
    expect(result.deep).toBe(false)
    expect(result.primitives).toEqual(["text", 1, null, "undefined"])
  })

  test("covers every token option declared by the plugins", () => {
    const options = esm("mask.mjs", "declared")
    expect(options.length).toBeGreaterThanOrEqual(13)
    for (const option of options)
      expect(option).toMatchObject({listed: true, masked: true})
  })
})
