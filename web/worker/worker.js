// A small relay for market data that browsers may not read directly.
// Deploy it on your own Cloudflare account (free plan), then put its address
// in web/site/config.js. It serves only the page below and only these hosts.
const PAGE = "https://wafichowdury8-del.github.io"
const HOSTS = new Set([
  "query1.finance.yahoo.com", "query2.finance.yahoo.com", "scanner.tradingview.com", "s3-symbol-logo.tradingview.com",
  "www.nasdaqtrader.com", "financialmodelingprep.com", "cdn.cboe.com", "www.cboe.com", "biquote.io", "nfs.faireconomy.media",
  "api.mexc.com", "contract.mexc.com", "stockanalysis.com",
])
const MAX = 20 * 1024 * 1024
export default {
  async fetch(req) {
    const cors = {
      "Access-Control-Allow-Origin": PAGE, "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept", "Access-Control-Max-Age": "86400", Vary: "Origin",
    }
    const no = (status, text) => new Response(text, { status, headers: cors })
    if (req.headers.get("Origin") !== PAGE) return no(403, "not allowed")
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors })
    if (!["GET", "HEAD", "POST"].includes(req.method)) return no(405, "method")
    const url = new URL(req.url), [, host, ...rest] = url.pathname.split("/")
    if (!HOSTS.has(host)) return no(403, "host not allowed")
    const headers = new Headers({ "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36", Accept: req.headers.get("Accept") || "*/*" })
    if (req.headers.has("Content-Type")) headers.set("Content-Type", req.headers.get("Content-Type"))
    const res = await fetch("https://" + host + "/" + rest.join("/") + url.search, {
      method: req.method, headers, body: req.method === "POST" ? await req.arrayBuffer() : undefined, redirect: "manual",
    })
    if (Number(res.headers.get("Content-Length")) > MAX) return no(502, "too large")
    const out = new Headers(cors)
    for (const h of ["Content-Type", "Cache-Control", "Retry-After"]) if (res.headers.has(h)) out.set(h, res.headers.get(h))
    return new Response(res.body, { status: res.status, headers: out })
  },
}
