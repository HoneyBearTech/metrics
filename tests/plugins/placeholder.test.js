//Tests for the example data of the web page's preview (draws it with fixed numbers and renders the real partial from disk)
const ejs = require("ejs")
const path = require("path")
const fs = require("fs")
const faker = require("@faker-js/faker").faker

describe("Preview of the wakatime plugin", () => {
  const partial = fs.readFileSync(path.join(__dirname, "../../source/templates/classic/partials/wakatime.ejs"), "utf8")
  const template = {image: "<%- await include(`partials/wakatime.ejs`) %>", style: "", fonts: "", partials: ["wakatime"]}

  //Load the preview script
  require("../../source/app/web/statics/embed/app.placeholder.js")
  const placeholder = globalThis.placeholder
  delete globalThis.placeholder

  //Always draw the highest number allowed (the real faker still refuses a range that is not valid)
  const highest = range => {
    const {min = 0, max} = typeof range === "number" ? {max: range} : range
    faker.number.int({min, max})
    return max
  }
  placeholder.init({
    ejs,
    faker: {...faker, number: {int: highest, float: options => faker.number.float(options)}},
    axios: {get: async url => ({data: url === "/.templates/classic" ? template : partial})},
  })

  test("Renders when the first entry takes the whole percentage", async () => {
    const rendered = await placeholder({
      templates: {selected: "classic"},
      plugins: {enabled: {wakatime: true, base: {}}, options: {"wakatime.sections": "languages-graphs", "wakatime.days": 7}},
      config: {},
    })
    const percentages = [...rendered.matchAll(/<span class="value">(.*?)<[/]span>/g)].map(([_, value]) => value)
    expect(rendered).toContain("Language activity")
    expect(percentages).toEqual(["100%", "0%", "0%", "0%", "0%", "0%"])
  })
})
