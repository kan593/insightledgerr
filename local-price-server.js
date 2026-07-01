const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = Number(process.env.PORT || 5173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};
const allowedHosts = new Set([
  "api.coingecko.com",
  "api.coinbase.com",
  "api.binance.com"
]);
const providerSymbols = {
  bitcoin: "BTC",
  ethereum: "ETH",
  solana: "SOL",
  tether: "USDT",
  "usd-coin": "USDC",
  binancecoin: "BNB",
  ripple: "XRP",
  cardano: "ADA",
  dogecoin: "DOGE",
  "avalanche-2": "AVAX",
  tron: "TRX",
  chainlink: "LINK",
  polkadot: "DOT",
  litecoin: "LTC",
  "bitcoin-cash": "BCH",
  uniswap: "UNI",
  cosmos: "ATOM",
  stellar: "XLM",
  near: "NEAR",
  "matic-network": "MATIC"
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store",
    ...headers
  });
  res.end(body);
}

async function fetchJson(url) {
  const upstream = await fetch(url, {
    headers: {
      "Accept": "application/json",
      "User-Agent": "InsightLedgerLocalPriceProxy/1.0"
    }
  });
  const text = await upstream.text();
  if (!upstream.ok) throw new Error(`${url} returned ${upstream.status}: ${text.slice(0, 180)}`);
  return JSON.parse(text);
}

async function fetchFallbackPrices(parsed) {
  if (parsed.hostname !== "api.coingecko.com" || !parsed.pathname.includes("/simple/price")) return null;
  const vs = parsed.searchParams.get("vs_currencies") || "usd";
  if (vs !== "usd") return null;
  const ids = (parsed.searchParams.get("ids") || "").split(",").filter(Boolean);
  if (!ids.length) return null;
  const entries = await Promise.all(ids.map(async (id) => {
    const symbol = providerSymbols[id];
    if (!symbol) return null;
    if (symbol === "USDT" || symbol === "USDC") return [id, { usd: 1, usd_24h_change: 0 }];
    try {
      const ticker = await fetchJson(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}USDT`);
      return [id, { usd: Number(ticker.lastPrice), usd_24h_change: Number(ticker.priceChangePercent) }];
    } catch {
      const spot = await fetchJson(`https://api.coinbase.com/v2/prices/${symbol}-USD/spot`);
      return [id, { usd: Number(spot?.data?.amount), usd_24h_change: 0 }];
    }
  }));
  return Object.fromEntries(entries.filter((entry) => entry && Number.isFinite(entry[1].usd) && entry[1].usd > 0));
}

async function proxyPrice(req, res, requestUrl) {
  const target = requestUrl.searchParams.get("url");
  if (!target) return send(res, 400, JSON.stringify({ error: "Missing url" }), { "Content-Type": types[".json"] });
  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    return send(res, 400, JSON.stringify({ error: "Bad url" }), { "Content-Type": types[".json"] });
  }
  if (parsed.protocol !== "https:" || !allowedHosts.has(parsed.hostname)) {
    return send(res, 403, JSON.stringify({ error: "Blocked host" }), { "Content-Type": types[".json"] });
  }
  try {
    const upstream = await fetch(parsed.href, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "InsightLedgerLocalPriceProxy/1.0"
      }
    });
    const text = await upstream.text();
    send(res, upstream.status, text, { "Content-Type": upstream.headers.get("content-type") || types[".json"] });
  } catch (error) {
    try {
      const fallback = await fetchFallbackPrices(parsed);
      if (fallback && Object.keys(fallback).length) {
        return send(res, 200, JSON.stringify(fallback), { "Content-Type": types[".json"] });
      }
    } catch (fallbackError) {
      return send(res, 502, JSON.stringify({ error: error.message, fallbackError: fallbackError.message }), { "Content-Type": types[".json"] });
    }
    send(res, 502, JSON.stringify({ error: error.message }), { "Content-Type": types[".json"] });
  }
}

function staticFile(req, res, requestUrl) {
  const pathname = decodeURIComponent(requestUrl.pathname === "/" ? "/dashboard.html" : requestUrl.pathname);
  const filePath = path.resolve(root, `.${pathname}`);
  if (!filePath.startsWith(root)) return send(res, 403, "Forbidden", { "Content-Type": "text/plain; charset=utf-8" });
  fs.readFile(filePath, (error, data) => {
    if (error) return send(res, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });
    send(res, 200, data, { "Content-Type": types[path.extname(filePath).toLowerCase()] || "application/octet-stream" });
  });
}

http.createServer((req, res) => {
  const requestUrl = new URL(req.url, `http://${req.headers.host}`);
  if (requestUrl.pathname === "/api/price") return proxyPrice(req, res, requestUrl);
  staticFile(req, res, requestUrl);
}).listen(port, () => {
  console.log(`Insight Ledger running at http://localhost:${port}/dashboard.html`);
});
