//Tests for encoding pictures, with a local server only
const esm = require("./esm")

//Raster pictures need the native image module (CI's Docker image has it): skipped when it is not built
const built = esm("imgb64.mjs", "built")
const native = built ? describe : describe.skip
const reason = built ? "" : " (skipped: sharp is not built)"

describe("SVG pictures", () => {
  let result
  beforeAll(() => result = esm("imgb64.mjs", "vectors"), 150 * 1000)

  test("are encoded as downloaded", () => {
    expect(result.real).toBe(result.expected)
  })

  test("are replaced when the download is a web page", () => {
    expect(result.page).toEqual([result.placeholder, null])
  })

  test("are replaced when the download fails", () => {
    expect(result.refused).toEqual([result.placeholder, null])
  })
})

native(`Raster pictures${reason}`, () => {
  let result
  beforeAll(() => result = esm("imgb64.mjs", "rasters"), 150 * 1000)

  test("are encoded, with and without resizing", () => {
    expect(result.real).toBe(result.expected)
    expect(result.resized).toMatchObject({type: "data:image/png", width: 16, height: 8})
  })

  test("are replaced when the download is a web page", () => {
    expect(result.page).toEqual([result.placeholder, null])
    expect(result.resizedPage).toEqual([result.placeholder, null])
  })
})

native(`Pictures of the mocked data${reason}`, () => {
  test("are the stored picture, and other downloads are left alone", () => {
    const {placeholder, encoded, picture, resized, other} = esm("imgb64.mjs", "mocked")
    expect(encoded).not.toBe(placeholder)
    expect(picture).toEqual({type: "data:image/png", width: 32, height: 32, same: true})
    expect(resized).toMatchObject({type: "data:image/png", width: 16, height: 16})
    expect(other).toBe("other")
  })
})
