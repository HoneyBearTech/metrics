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

/**Deep copy of plain objects and lists, other values (dates, maps, class instances, functions...) are kept as they are */
function copy(value, copies) {
  if ((typeof value !== "object") || (value === null))
    return value
  const list = Array.isArray(value)
  const prototype = Object.getPrototypeOf(value)
  if ((!list) && (prototype !== null) && (Object.getPrototypeOf(prototype) !== null))
    return value
  //Reuse copies, so that an object referring back to itself does not loop forever
  if (copies.has(value))
    return copies.get(value)
  const result = list ? new Array(value.length) : Object.create(prototype)
  copies.set(value, result)
  for (const key of Object.keys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    //Secrets are replaced as a whole (empty ones are left, to show that they are not set)
    if (secrets.test(key)) {
      const unset = ("value" in descriptor) && (["", null, undefined].includes(descriptor.value))
      Object.defineProperty(result, key, {value: unset ? descriptor.value : "(masked)", enumerable: true, writable: true, configurable: true})
    }
    //Other values are copied
    else if ("value" in descriptor)
      Object.defineProperty(result, key, {value: copy(descriptor.value, copies), enumerable: true, writable: true, configurable: true})
    //Getters are kept without being called
    else
      Object.defineProperty(result, key, {...descriptor, configurable: true})
  }
  return result
}
