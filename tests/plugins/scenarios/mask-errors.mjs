//Imports
import axios from "axios"
import http from "http"
import util from "util"
import * as utils from "../../../source/app/metrics/utils.mjs"

//Both ways an error can be printed or sent
const shown = value => `${util.inspect(value, {depth: Infinity, getters: true, showHidden: true})} ${JSON.stringify(value)}`
const leaks = text => [...new Set(text.match(/FAKE_[A-Z]+/g))]

/**Fail real requests against a local server, and tell what is left of their errors */
export async function requests() {
  const server = http.createServer((request, response) => {
    request.resume()
    request.on("end", () => {
      const status = request.url.startsWith("/ok") ? 200 : 401
      response.writeHead(status, {"content-type": "application/json", "retry-after": "7"})
      response.end(JSON.stringify({message: "Bad credentials"}))
    })
  })
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  const {format} = utils.formatters()
  const cases = {
    header: () => utils.axios.get(`${origin}/a`, {headers: {Authorization: "Bearer FAKE_HEADER", "x-rapidapi-key": "FAKE_RAPID"}}),
    query: () => utils.axios.get(`${origin}/a?api_key=FAKE_QUERY`, {params: {key: "FAKE_PARAMETER"}}),
    path: () => utils.axios.get("/public_links/FAKE_PATH", {baseURL: origin}),
    body: () => utils.axios.post(`${origin}/a`, "refresh_token=FAKE_BODY&client_secret=FAKE_CLIENT"),
    auth: () => axios.delete(`${origin}/a`, {auth: {username: "user", password: "FAKE_PASSWORD"}, data: {access_token: "FAKE_ACCESS"}}),
  }
  const result = {origin, replied: {}, unanswered: {}}
  try {
    for (const [name, request] of Object.entries(cases)) {
      const error = await request().catch(error => error)
      const formatted = format.error(error)
      result.replied[name] = {
        leaked: leaks(`${shown(error)} ${error.stack} ${JSON.stringify(error.toJSON())}`),
        config: error.config,
        replyConfig: error.response.config,
        kept: [error.isAxiosError, error.name, error.code, error.response.status, error.response.statusText, error.response.data, error.response.headers["retry-after"]],
        removed: ["request" in error, "request" in error.response, "cause" in error],
        formatted: formatted.error.message,
      }
    }
    result.success = (await utils.axios.get(`${origin}/ok`)).data
  }
  finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
  //No reply: the server is closed, and some requests cannot even be sent
  const unanswered = {
    refused: () => utils.axios.get(`${origin}/FAKE_PATH?key=FAKE_QUERY`, {headers: {Authorization: "FAKE_HEADER"}}),
    invalid: () => utils.axios.get("http://[FAKE_ADDRESS/path?key=FAKE_QUERY"),
    protocol: () => utils.axios.get("other://example.invalid/FAKE_PATH?key=FAKE_QUERY"),
    serializer: () =>
      utils.axios.get(`${origin}/FAKE_PATH?key=FAKE_QUERY`, {
        params: {key: "FAKE_PARAMETER"},
        paramsSerializer: {
          serialize() {
            throw new Error("cannot serialize")
          },
        },
      }),
  }
  for (const [name, request] of Object.entries(unanswered)) {
    const error = await request().catch(error => error)
    result.unanswered[name] = {leaked: leaks(`${shown(error)} ${error.stack}`), config: error.config ?? null, left: ["request", "input", "url", "cause"].filter(key => key in error), message: typeof error.message}
  }
  return result
}
