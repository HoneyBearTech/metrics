# Plan: keep tokens out of error messages

## What Sean asked for

"yes, start the error message tokens job": the roadmap item "Tokens in error messages: some error logs print the failed request, which can include a token in a header or an address".

## What we found

- **No token reaches a log or a visitor today, as far as we could find.** Almost every plugin (51 places) hands its failures to one shared error handler (`format.error` in `source/app/metrics/utils.mjs`). For a failed web request it keeps only the status code and the reply's error text, and drops the request, so the token in it never goes further.
- **The risk is one step away.** A failed web request carries the whole request: the token in a header (Spotify, Twitter, chess, stock), in the address (Last.fm `api_key=`, PageSpeed `key=`, Steam `key=`, WakaTime `api_key=`, the PoopMap token in the path), in the body (Spotify refresh, the sign-in secret) or as a sign-in password (`source/app/web/instance.mjs:327`). If a plugin, a community plugin or a future change printed such an error directly, or skipped the shared handler, these would print it in full:
  - three log lines that print plugin results: `source/plugins/core/index.mjs:76` (every plugin's result), `source/app/metrics/index.mjs:92` and `source/app/action/index.mjs:410` (the failed plugins);
  - three lines that print a crash: `source/app/web/instance.mjs:436` and `:570`, and `source/app/action/index.mjs:719`;
  - the JSON output a visitor can ask for (`source/app/metrics/index.mjs:99-110`, and the insights output at `:304`).
- **Most web requests go through one shared client** (`imports.axios`, set up in `source/app/metrics/utils.mjs`, also used by the web server). A few use their own: the world map (Google's maps client, with the token in the address), the feed reader, link previews, the splatoon plugin and picture downloads (`fetch`). Their errors are printed as short messages today.
- **The GitHub clients already hide their token** in errors, and other kinds of errors (address lookups, `git`) only print a short message without the token. Two places read the reply's headers from an error (anilist's retry wait, the rate-limit check in `utils.mjs`); nothing reads the request back.

So this job is prevention: it makes sure that a failed web request can't carry a token anywhere, whatever prints it.

## What we'll change

1. **A safety catch on the shared web client.** In `source/app/metrics/utils.mjs`, add an error hook to `imports.axios`. Before a failed request's error goes back to the code that made it, the hook replaces what we sent with just the method and the site's name (for example `https://api.steampowered.com`, without the path or query, since the PoopMap token is in the path; left out if the address can't be read). It removes the headers, body, query, sign-in password and the raw connection, including the copies kept with the reply, and the raw address some address errors carry. The whole reply stays (status, headers, body), so the existing error handling works as before. **Checked by:** a focused test that sends real requests to a small local test server (no outside site) with fake secrets in a header, the address, the path, the body and a sign-in password, and checks that none of them appears in the error, whether it is printed to the log or turned into JSON, while the status, the reply, anilist's retry header and the shared handler's "API error: 401 (...)" message stay the same.
2. **Errors are shown as a short summary wherever plugin results or crashes are printed.** The masking function from PR #142 (`source/app/metrics/mask.mjs`) shows errors as `(object)` today. It will show any error (including errors built the old way, which its current check misses) as a short summary: kind, message, code, status, site name and the list of code lines it came from. It never copies anything else from the error. Use it:
   - at the three log lines that print plugin results and the three crash lines listed above (`core/index.mjs` gets the function the same way it gets its other helpers);
   - in the JSON output and the insights output, so an error from any client (including those that don't use the shared web client) is summarised before it reaches a visitor.
   Ordinary plugin results still print the same, except that unusual values show as the short labels from PR #142 (`(getter)`, `(function)`, `(object)`). **Checked by:** tests that a plugin failing with a raw error holding fake secrets (from the shared client and from another client) prints no secret at those lines or in the JSON output, and that an ordinary plugin result prints as before.
3. **Tests** in `tests/plugins/mask-errors.test.js` with `tests/plugins/scenarios/mask-errors.mjs`, in the same style as the other focused tests. Fake values only, so the secret scan stays quiet. The Action's crash line is checked without letting the test end early (the Action stops the program after printing it).
4. **Security notes:** `docs/security.md` and the credential row in `docs/assurance-case.md` will say that failed web requests no longer carry tokens into logs or the JSON output, and keep the advice to check a log before sharing it.
5. **Job notes:** roadmap, pass map and decisions log in `docs/`.

## Who's on it

Research (done), plan review, an engineer, QA, a security pass and a second security review (this job handles secrets), and an independent audit.

## Risks

- **Less detail when a request fails:** the log no longer shows the full address or what was sent. The site, the method, the status and the reply still show.
- **The hook affects every request on the shared web client.** It only changes the error object after a request has failed, and only the parts nothing reads; the tests check the shared handler and anilist's retry still work.
- **A detail inside an error's own message** would still show (the message is kept, and the code-line list starts with it). No client we use puts the address or a token in its message.

## Out of scope

- **A token the remote service writes back into its error text:** we know of no service that does; it can't be told apart from ordinary text.
- **A small bug in the shared handler:** a request that fails with no reply at all (a network failure or time-out) makes the handler itself fail, so the plugin shows no "API error" message (`utils.mjs:153` and `:159`; the music plugin at `:233` and `:262` and anilist at `:150` read the reply the same way). No token is involved; it goes on the roadmap.
- **The ~15 lines that print GitHub client errors directly:** the GitHub clients already hide their token.
- **The other web clients' own errors** (world map, feed reader, link previews, splatoon, picture downloads): they print short messages today, and step 2 summarises them if they ever reach a results print or the JSON output.
