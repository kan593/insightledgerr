const allowedHosts = new Set([
  "api.coingecko.com",
  "api.coinbase.com",
]);

export default async function handler(request, response) {
  const target = request.query?.url;
  if (!target) {
    response.status(400).json({ error: "Missing url" });
    return;
  }

  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    response.status(400).json({ error: "Bad url" });
    return;
  }

  if (parsed.protocol !== "https:" || !allowedHosts.has(parsed.hostname)) {
    response.status(403).json({ error: "Blocked host" });
    return;
  }

  try {
    const upstream = await fetch(parsed.href, {
      headers: {
        Accept: "application/json",
        "User-Agent": "InsightLedgerPriceProxy/1.0",
      },
    });
    const text = await upstream.text();
    response
      .status(upstream.status)
      .setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=300")
      .setHeader("Content-Type", upstream.headers.get("content-type") || "application/json")
      .send(text);
  } catch (error) {
    response.status(502).json({ error: error.message });
  }
}
