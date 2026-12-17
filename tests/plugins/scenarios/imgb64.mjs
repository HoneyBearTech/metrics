//Imports
import fs from "fs/promises"
import http from "http"
import sharp from "sharp"
import mocks from "../../mocks/index.mjs"
import picture from "../../mocks/picture.mjs"
import { imgb64 } from "../../../source/app/metrics/utils.mjs"

const stored = () => fs.readFile(new URL("../../mocks/picture.png", import.meta.url))
const svg = `<?xml version="1.0" encoding="UTF-8"?>
<!-- A comment - with dashes -->
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>
`
//A web page which is not a picture, though it has one inside
const page = "<!DOCTYPE html>\n<html><head><title>Bot check</title></head><body><svg></svg></body></html>"

//Encode a picture, an error being returned as text so each case is judged on its own
const encode = (...args) => imgb64(...args).catch(error => `threw ${error.message}`)

//Run a callback with a local server, which answers any other address with the web page
async function served(files, callback) {
  const server = http.createServer((request, response) => {
    const [type, content] = files[request.url] ?? ["text/html", page]
    response.writeHead(files[request.url] ? 200 : 401, {"content-type": type})
    response.end(content)
  })
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve))
  try {
    return await callback(`http://127.0.0.1:${server.address().port}`)
  }
  finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
}

//Size of an encoded picture, and whether its pixels are the ones of the stored picture
async function read(encoded) {
  const content = Buffer.from(encoded.split(",").pop(), "base64")
  const {width, height} = await sharp(content).metadata()
  const same = (await sharp(content).raw().toBuffer()).equals(await sharp(await stored()).raw().toBuffer())
  return {type: encoded.split(";").shift(), width, height, same}
}

/**Whether sharp is built (it is stubbed otherwise) */
export function built() {
  return typeof sharp.prototype?.toBuffer === "function"
}

/**SVG pictures, and downloads which are not one */
export async function vectors() {
  //Address on which nothing listens anymore
  const closed = await served({}, origin => origin)
  return served({"/real.svg": ["image/svg+xml", svg]}, async origin => ({
    placeholder: await encode(null),
    real: await encode(`${origin}/real.svg`),
    expected: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
    page: [await encode(`${origin}/page.svg`), await encode(`${origin}/page.svg`, {fallback: false})],
    refused: [await encode(`${closed}/refused.svg`), await encode(`${closed}/refused.svg`, {fallback: false})],
  }))
}

/**Raster pictures, and downloads which are not one */
export async function rasters() {
  const content = await stored()
  return served({"/picture.png": ["image/png", content]}, async origin => ({
    placeholder: await encode(null),
    real: await encode(`${origin}/picture.png`),
    expected: `data:image/png;base64,${(await sharp(content).toBuffer()).toString("base64")}`,
    resized: await read(await encode(`${origin}/picture.png`, {width: 16, height: 8})),
    page: [await encode(`${origin}/page`), await encode(`${origin}/page`, {fallback: false})],
    resizedPage: [await encode(`${origin}/page`, {width: 16, height: 16}), await encode(`${origin}/page`, {width: 16, height: 16, fallback: false})],
  }))
}

/**Picture of the mocked data */
export async function mocked() {
  await mocks({graphql: () => null, rest: {}})
  return served({"/other": ["text/plain", "other"]}, async origin => ({
    placeholder: await imgb64(null),
    encoded: await imgb64(picture),
    picture: await read(await imgb64(picture)),
    resized: await read(await imgb64(picture, {width: 16, height: 16})),
    other: await (await fetch(`${origin}/other`)).text(),
  }))
}
