//Tests for the example data of the web page's preview (draws it with fixed numbers and renders the real partial from disk)
const ejs = require("ejs")
const path = require("path")
const fs = require("fs")
const faker = require("@faker-js/faker").faker

//Load the preview script
require("../../source/app/web/statics/embed/app.placeholder.js")
const placeholder = globalThis.placeholder
delete globalThis.placeholder

describe("Preview of the wakatime plugin", () => {
  const partial = fs.readFileSync(path.join(__dirname, "../../source/templates/classic/partials/wakatime.ejs"), "utf8")
  const template = {image: "<%- await include(`partials/wakatime.ejs`) %>", style: "", fonts: "", partials: ["wakatime"]}

  //Render the example with every number drawn at its lowest or highest (the real faker still refuses a range that is not valid)
  async function percentages(draw) {
    const int = range => {
      const {min = 0, max} = typeof range === "number" ? {max: range} : range
      faker.number.int({min, max})
      return {lowest: min, highest: max}[draw]
    }
    placeholder.init({
      ejs,
      faker: {...faker, number: {int, float: options => faker.number.float(options)}},
      axios: {get: async url => ({data: url === "/.templates/classic" ? template : partial})},
    })
    const rendered = await placeholder({
      templates: {selected: "classic"},
      plugins: {enabled: {wakatime: true, base: {}}, options: {"wakatime.sections": "languages-graphs", "wakatime.days": 7}},
      config: {},
    })
    expect(rendered).toContain("Language activity")
    return [...rendered.matchAll(/<span class="value">(.*?)<[/]span>/g)].map(([_, value]) => value)
  }

  test("Renders when the first entry takes the whole percentage", async () => {
    expect(await percentages("highest")).toEqual(["100%", "0%", "0%", "0%", "0%", "0%"])
  })

  test("Adds up to 100% when every number drawn is the lowest", async () => {
    expect(await percentages("lowest")).toEqual(["97%", "1%", "1%", "1%"])
  })
})

describe("Ready-made pictures of the preview", () => {
  const template = {image: "<%- plugins.isocalendar.svg %>", style: "", fonts: "", partials: []}
  const page = "<!DOCTYPE html><html><body><svg></svg>Sign in</body></html>"

  //Render the picture, with the server answering each request for it with the next answer
  async function render(duration, answers) {
    placeholder.init({ejs, faker, axios: {get: async url => ({data: url.startsWith("/.templates/") ? template : answers.shift()})}})
    return placeholder({templates: {selected: "pictures"}, plugins: {enabled: {isocalendar: true, base: {}}, options: {"isocalendar.duration": duration}}, config: {}})
  }

  test("A web page sent in place of a picture is refused, and the picture is asked for again", async () => {
    const answers = [page, "<svg>calendar</svg>"]
    expect(await render("half-year", answers)).toBe("(could not render placeholder)")
    expect(await render("half-year", answers)).toBe("<svg>calendar</svg>")
    expect(answers).toEqual([])
  })

  test("Pictures wrapped in a div are accepted", async () => {
    expect(await render("full-year", ["<div><svg>calendar</svg></div>"])).toBe("<div><svg>calendar</svg></div>")
  })
})
