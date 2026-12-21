import app from "./instance.mjs"
;(async function() {
  const {close} = await app({sandbox: process.env.SANDBOX})
  //Stop cleanly when asked to (a second signal while stopping ends the process at once)
  const signals = ["SIGTERM", "SIGINT"]
  const stop = async signal => {
    for (const signal of signals)
      process.off(signal, stop)
    console.log(`metrics/app > received ${signal}, stopping server`)
    try {
      await close()
      process.exit(0)
    }
    catch (error) {
      console.error(error)
      process.exit(1)
    }
  }
  for (const signal of signals)
    process.on(signal, stop)
})()
