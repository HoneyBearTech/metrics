//Tests for keeping tokens out of the errors of failed requests
const esm = require("./esm")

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
})
