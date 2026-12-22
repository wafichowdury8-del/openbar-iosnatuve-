# OpenBar for iOS (unofficial)

Checks every 3 hours for a new [OpenBar](https://github.com/margbug01/OpenBar) release (MIT) and builds it as an unsigned `.ipa`.
Add `apps.json` (its raw URL) as a source in AltStore or SideStore to get updates.

## Web version

`web/` builds the same app for browsers and publishes it with GitHub Pages (Settings > Pages > Source: GitHub Actions).
Crypto data loads directly. Stocks, futures and forex need the relay in `web/worker`, on your own Cloudflare account, with its address in `web/site/config.js`.
