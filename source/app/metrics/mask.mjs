//Imports
import util from "util"

//Names of secret settings and request options (such as "token", "oauth.secret" or "committer_token")
const secrets = /(^|[._])(token|secret|password)$/i

/**Copy of settings or request options with secret values hidden, to be printed in logs (the original is never changed, and it never throws) */
export default function mask(value) {
  try {
    return copy(value, new Map())
  }
  catch {
    //Nothing is shown rather than the original
    return "(masked)"
  }
}

/**Value shown for a secret (empty ones are left, to show that they are not set) */
function hide(value) {
  return ["", null, undefined].includes(value) ? value : "(masked)"
}

/**Deep copy made only of data, so that printing it runs no code of the original and shows nothing that was not checked */
function copy(value, copies) {
  if (typeof value === "function")
    return "(function)"
  if ((typeof value !== "object") || (value === null))
    return value
  if (util.types.isDate(value))
    return new Date(Date.prototype.getTime.call(value))
  //Reuse copies, so that an object referring back to itself does not loop forever
  if (copies.has(value))
    return copies.get(value)
  if (util.types.isMap(value)) {
    const result = new Map()
    copies.set(value, result)
    Map.prototype.forEach.call(value, (entry, key) => result.set(copy(key, copies), (typeof key === "string") && (secrets.test(key)) ? hide(entry) : copy(entry, copies)))
    return result
  }
  if (util.types.isSet(value)) {
    const result = new Set()
    copies.set(value, result)
    Set.prototype.forEach.call(value, entry => result.add(copy(entry, copies)))
    return result
  }
  //Lists, plain objects and class instances are copied, anything else (buffers, errors, address parameters...) is not shown
  const list = Array.isArray(value)
  if ((!list) && (Object.prototype.toString.call(value) !== "[object Object]"))
    return "(object)"
  //Class instances become plain objects, so that the methods of their class (such as toJSON) are left behind
  const result = list ? new Array(value.length) : Object.create(Object.getPrototypeOf(value) === null ? null : Object.prototype)
  copies.set(value, result)
  for (const key of Object.keys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    //Getters are never called
    const getter = !("value" in descriptor)
    let shown
    //Secrets are replaced as a whole
    if (secrets.test(key))
      shown = getter ? "(masked)" : hide(descriptor.value)
    else
      shown = getter ? "(getter)" : copy(descriptor.value, copies)
    Object.defineProperty(result, key, {value: shown, enumerable: true, writable: true, configurable: true})
  }
  return result
}
