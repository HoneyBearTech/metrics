//Imports
import util from "util"

//Names of secret settings and request options (such as "token", "oauth.secret" or "committer_token")
const secrets = /(^|[._])(token|secret|password)$/i

//Reader of the list of code lines, which native errors give through their own accessor
const trace = Object.getOwnPropertyDescriptor(new Error(), "stack")?.get

/**Copy of settings, request options or results with secret values hidden and errors summarized, to be printed in logs (the original is never changed, and it never throws) */
export default function mask(value) {
  try {
    return copy(value, new Map())
  }
  catch {
    //Nothing is shown rather than the original
    return "(masked)"
  }
}

/**Tell if a value is an error, including one built the old way (none of its code is run) */
export function isError(value) {
  if ((typeof value !== "object") || (value === null) || (util.types.isProxy(value)))
    return false
  if (util.types.isNativeError(value))
    return true
  for (let prototype = Object.getPrototypeOf(value); prototype; prototype = Object.getPrototypeOf(prototype)) {
    //A proxy cannot be looked into, so less is shown
    if ((util.types.isProxy(prototype)) || (prototype === Error.prototype))
      return true
  }
  return false
}

/**
 * Text of a value in JSON, with errors shown as their summary, as they may hold what was sent with a failed request.
 * JSON.stringify runs the toJSON of a value before its replacer sees it, so errors are replaced in the object holding them, before they are reached.
 * "convert" is a replacer applied to the other values.
 */
export function stringify(value, convert = (_, value) => value) {
  const copies = new WeakMap()
  return JSON.stringify(isError(value) ? mask(value) : value, function(key, value) {
    return isError(value) ? mask(value) : replaced(convert.call(this, key, value), copies)
  })
}

/**Value with the errors it directly holds replaced by their summary, in a shallow copy if needed (each property is read only once) */
function replaced(value, copies) {
  if ((typeof value !== "object") || (value === null))
    return value
  //The same copy is given again, so that JSON.stringify still finds objects referring back to themselves
  if (copies.has(value))
    return copies.get(value)
  const list = Array.isArray(value)
  const keys = list ? Array.from({length: value.length}, (_, i) => i) : Object.keys(value)
  //Getters are copied too: their value is read here, instead of by JSON.stringify
  //JSON.stringify also reads the inherited items of a list, but only the own keys of an object
  const needed = (util.types.isProxy(value)) || (keys.some(key => {
    const descriptor = list ? lookup(value, key) : Object.getOwnPropertyDescriptor(value, key)
    return (descriptor !== undefined) && ((descriptor === null) || (!("value" in descriptor)) || (isError(descriptor.value)))
  }))
  if (!needed)
    return value
  const result = list ? new Array(keys.length) : {}
  copies.set(value, result)
  for (const key of keys) {
    const member = value[key]
    Object.defineProperty(result, key, {value: isError(member) ? mask(member) : member, enumerable: true, writable: true, configurable: true})
  }
  return result
}

/**Descriptor of a property, own or inherited (null when it cannot be read without running code) */
function lookup(value, key) {
  for (let target = value; target; target = Object.getPrototypeOf(target)) {
    if (util.types.isProxy(target))
      return null
    const descriptor = Object.getOwnPropertyDescriptor(target, key)
    if (descriptor)
      return descriptor
  }
  return undefined
}

/**Value of an own data property (getters are never called) */
function own(value, key) {
  if ((typeof value !== "object") || (value === null) || (util.types.isProxy(value)))
    return undefined
  return Object.getOwnPropertyDescriptor(value, key)?.value
}

/**
 * Read a list of code lines with no hook set to write it, as one could copy any field of the error (the list is then written the standard way).
 * An own empty "prepareStackTrace" hides any inherited one, and what was there is put back right after. Nothing is returned if that fails.
 */
function unhooked(read) {
  try {
    const saved = Object.getOwnPropertyDescriptor(Error, "prepareStackTrace")
    try {
      Object.defineProperty(Error, "prepareStackTrace", {value: undefined, writable: true, enumerable: false, configurable: true})
      return read()
    }
    finally {
      if (saved)
        Object.defineProperty(Error, "prepareStackTrace", saved)
      else
        delete Error.prepareStackTrace
    }
  }
  catch {
    return undefined
  }
}

/**List of code lines of an error */
function stack(error) {
  const descriptor = Object.getOwnPropertyDescriptor(error, "stack")
  if ((!trace) || (descriptor?.get !== trace))
    return descriptor?.value
  //The list is written on its first read, using the name and message: it is only read when neither would run code
  const plain = ["name", "message"].every(key => {
    const found = lookup(error, key)
    return (found === undefined) || ((found !== null) && ("value" in found) && (!["object", "function"].includes(typeof found.value) || (found.value === null)))
  })
  return plain ? unhooked(() => trace.call(error)) : undefined
}

/**Short summary of an error: what was sent with a failed request, and any other field, is left out */
function summary(error) {
  let site
  //Only text is read as an address, as turning another value into text would run its code
  const address = own(own(error, "config"), "url")
  if (typeof address === "string") {
    try {
      site = new URL(address).origin
    }
    catch {
      site = undefined
    }
  }
  const fields = {
    //The name is usually inherited from the kind of error
    name: lookup(error, "name")?.value,
    message: own(error, "message"),
    code: own(error, "code"),
    status: own(error, "status") ?? own(own(error, "response"), "status"),
    site: site === "null" ? undefined : site,
    stack: stack(error),
  }
  return Object.fromEntries(Object.entries(fields).filter(([_, field]) => ["string", "number"].includes(typeof field)))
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
  //The kind of a value is found without reading it, as reading may run its code (a proxy can do so on every look, so it comes first)
  if (util.types.isProxy(value))
    return "(object)"
  if (isError(value))
    return summary(value)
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
  //Buffers and other built-in kinds that hold data which can't be copied safely are not shown
  const {isAnyArrayBuffer, isBoxedPrimitive, isPromise, isRegExp, isWeakMap, isWeakSet} = util.types
  if ((ArrayBuffer.isView(value)) || ([isAnyArrayBuffer, isBoxedPrimitive, isPromise, isRegExp, isWeakMap, isWeakSet].some(is => is(value))))
    return "(object)"
  //Lists, plain objects and class instances are copied
  const list = Array.isArray(value)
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
