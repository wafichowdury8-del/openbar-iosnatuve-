// Browsers only read servers that allow it (CORS). Requests to the others go
// through the owner's own relay (worker/), when config.js names one.
(() => {
  const real = globalThis.fetch.bind(globalThis)
  const direct = /(^|\.)(binance\.vision|binance\.com|bitstamp\.net|bybit\.com|bitget\.com|deribit\.com|hyperliquid\.xyz|api\.github\.com|gist\.github\.com|twelvedata\.com)$/
  const drop = ["user-agent", "referer", "origin", "accept-encoding", "cache-control"]
  globalThis.fetch = (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href)
    if (url.origin === location.origin || !/^https?:$/.test(url.protocol)) return real(input, init)
    const headers = new Headers(init.headers)
    for (const h of drop) headers.delete(h)
    init = { ...init, headers, credentials: "omit" }
    const relay = globalThis.OPENBAR_RELAY
    if (direct.test(url.hostname)) return real(url.href, init)
    if (!relay) return Promise.reject(new TypeError("needs the data relay: " + url.hostname))
    return real(relay.replace(/\/$/, "") + "/" + url.hostname + url.pathname + url.search, init)
  }
})()
