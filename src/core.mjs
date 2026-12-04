import { SUPPORTED_TOKENS, SUPPORTED_FIATS } from "../docs/quote.mjs";
export * from "../docs/quote.mjs";

export async function fetchMultiCurrencyRates(apiKey = process.env.COINGECKO_API_KEY) {
  const base = apiKey ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
  const headers = apiKey ? { "x-cg-pro-api-key": apiKey } : {};
  const ids = Object.values(SUPPORTED_TOKENS).map((t) => t.id).join(",");
  const vs = SUPPORTED_FIATS.join(",");
  const res = await fetch(`${base}/simple/price?ids=${ids}&vs_currencies=${vs}&include_24hr_vol=true`, { headers });
  if (!res.ok) throw new Error(`CoinGecko simple/price error ${res.status}`);
  return res.json();
}