# Plan: hide tokens in the web server's debug log

## What Sean asked for

"yes, start the token masking job": the roadmap item "the debug log prints its settings, tokens included; mask them".

## What we found

- **Two places print every setting when `debug` is on.** `source/app/metrics/setup.mjs:73` and `source/app/web/instance.mjs:97` print the whole settings object. It holds the GitHub token, the sign-in secret (`oauth.secret`), the control token and every plugin token (music, PageSpeed, Steam, WakaTime and others).
- **Four more places print a visitor's request options, even without `debug`.** `source/app/metrics/index.mjs:14` and `:142`, `source/app/web/instance.mjs:510`, and the inputs line in `source/app/metrics/metadata.mjs:230`. A request can carry a plugin token (for example `pagespeed.token`), which then lands in the log. It is the visitor's own token, but it is the same problem.
- **One simple rule finds every secret.** A setting is secret when its name is `token`, `secret` or `password`, or ends in one of them right after a `.` or `_`, in any letter case (`token`, `oauth.secret`, `worldmap.token`, `statink.token`, `committer_token`, ...). Names like `notoken` or `secrets` don't count. It matches exactly the 13 token options the plugins declare (core and community) and no other option, and it needs no plugin list, so it also works for the first print, which runs before the plugin list is loaded.
- **The Action already hides its tokens** in its own log (it prints "(provided)"), and doesn't print these settings. Nothing to change there.

## What we'll change

1. **A small masking function** in a new file `source/app/metrics/mask.mjs`. It returns a copy of the settings (or request options) where every secret value is replaced by `(masked)`. Empty, `null` or missing values stay as they are, so the log still shows whether a token is set. A secret that holds a list or a group of values (a visitor can repeat `?pagespeed.token=` in an address, which arrives as a list) is replaced as a whole. It looks inside nested settings and lists, never changes the original, and never fails on unusual values (dates, a setting that refers back to itself, values that aren't text), because a failure here would stop the server. **Checked by:** new focused tests (step 3).
2. **Use it in the six places** listed above, so each prints the masked copy instead of the original. Nothing else in the log changes, except that stand-in values in test runs (`MOCKED_TOKEN`) and the default committer token also show as `(masked)`. **Checked by:** lint; the existing web server and picture tests still pass; a focused test that hands the settings load a fake settings file (with `debug` on and fake tokens) instead of the real `settings.json`, the same way `tests/plugins/scenarios/web.mjs` already swaps out web requests, and checks that no fake token appears in what both settings prints write. The four request-option prints are checked the same way with a fake request.
3. **Tests** in `tests/plugins/mask.test.js` with its scenario file `tests/plugins/scenarios/mask.mjs`, in the same style as the other focused tests:
   - top-level, nested and in-list secrets are masked, and so is a secret that holds a list; their neighbours are not, and neither are names like `notoken`;
   - empty and `null` values are left visible; the original is unchanged; a loop doesn't fail;
   - every option the plugins declare as a token matches the rule, so a future plugin token can't slip through unnoticed.
   - Fake values only (like the existing `MOCKED_TOKEN`), so the secret scan stays quiet.
4. **Security notes:** `docs/security.md` and the credential row in `docs/assurance-case.md` say today that the debug log shows tokens and secrets. Both will say they are now hidden, and that error messages in the log can still show parts of a request (see out of scope).
5. **Job notes:** roadmap (this item marked done, and the error-message follow-up added), pass map and decisions log in `docs/`.

## Who's on it

Research (done), plan review, an engineer, QA, a security pass and a second security review (this job handles secrets), and an independent audit.

## Risks

- **A secret under an unusual name** (for example a password pasted inside an address in `api.rest`) is not caught. The rule covers every secret setting the project knows today, and the new test catches new plugin tokens.
- **Less detail when debugging:** token values no longer show. Whether a token is set still shows.

## Out of scope

- **Error messages in the log:** some errors print the failed request, which can include a token in a header or address (for example the music and Steam plugins). This needs its own look and goes on the roadmap.
- **The Action's log:** already hides tokens; GitHub also hides values passed as secrets.
- **Whether the web server should print request options at all when `debug` is off:** a separate change.
- **The other web server items on the roadmap** (insights limits, sign-in rate limit, session in the address).
