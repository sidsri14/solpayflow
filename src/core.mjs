export const SUPPORTED_TOKENS = {
  SOL: { id: "solana", mint: null, decimals: 9, name: "Solana" },
  USDC: { id: "usd-coin", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", decimals: 6, name: "USD Coin" },
  JUP: { id: "jupiter-exchange-solana", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", decimals: 6, name: "Jupiter" },
  BONK: { id: "bonk", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", decimals: 5, name: "Bonk" },
  RAY: { id: "raydium", mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", decimals: 6, name: "Raydium" },
  WIF: { id: "dogwifcoin", mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", decimals: 6, name: "dogwifhat" },
};

export const SUPPORTED_FIATS = ["usd", "eur", "gbp", "inr", "ngn", "php", "cad", "aud"];

export async function fetchMultiCurrencyRates(apiKey = process.env.COINGECKO_API_KEY) {
  const base = apiKey ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
  const headers = apiKey ? { "x-cg-pro-api-key": apiKey } : {};
  const ids = Object.values(SUPPORTED_TOKENS).map((t) => t.id).join(",");
  const vs = SUPPORTED_FIATS.join(",");
  const url = `${base}/simple/price?ids=${ids}&vs_currencies=${vs}&include_24hr_vol=true`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`CoinGecko simple/price error ${res.status}`);
  return res.json();
}

export async function fetchTokenPoolReserve(mint, apiKey = process.env.COINGECKO_API_KEY) {
  if (!apiKey || !mint) return null;
  try {
    const res = await fetch(
      `https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools`,
      { headers: { "x-cg-pro-api-key": apiKey } }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const reserves = (json.data || []).map((p) => Number(p.attributes?.reserve_in_usd || 0));
    return reserves.length > 0 ? Math.max(...reserves) : null;
  } catch {
    return null;
  }
}

export function buildSolanaPayQuote({
  rates,
  fiatAmount,
  fiatCurrency = "usd",
  tokenSymbol = "SOL",
  recipient = "11111111111111111111111111111111",
  label = "SolPayFlow Merchant",
  memo = "Checkout",
  poolReserveUsd = null,
}) {
  const sym = tokenSymbol.toUpperCase();
  const fiat = fiatCurrency.toLowerCase();
  const token = SUPPORTED_TOKENS[sym];
  if (!token) throw new Error(`Unsupported token: ${sym}`);
  if (!SUPPORTED_FIATS.includes(fiat)) throw new Error(`Unsupported fiat: ${fiat}`);
  if (!(fiatAmount > 0)) throw new Error("fiatAmount must be positive");

  const priceObj = rates?.[token.id];
  const unitFiatPrice = Number(priceObj?.[fiat] || 0);
  if (!(unitFiatPrice > 0)) throw new Error(`Missing CoinGecko rate for ${sym}/${fiat.toUpperCase()}`);

  const vol24hUsd = Number(priceObj?.usd_24h_vol || 0);
  const tokenAmount = Number((fiatAmount / unitFiatPrice).toFixed(Math.min(6, token.decimals)));
  const usdEquivalent = priceObj?.usd ? Number((tokenAmount * Number(priceObj.usd)).toFixed(2)) : null;

  const params = new URLSearchParams({
    amount: String(tokenAmount),
    label,
    message: memo,
  });
  if (token.mint) {
    params.set("spl-token", token.mint);
  }
  const solanaPayUri = `solana:${recipient}?${params.toString()}`;

  const liquidityOk = (vol24hUsd === 0 ? true : vol24hUsd >= 100000) && (poolReserveUsd === null || poolReserveUsd >= 25000);
  const poolNote = poolReserveUsd !== null ? ` Deepest DEX pool reserve: $${Math.round(poolReserveUsd).toLocaleString("en-US")}.` : "";
  const plainEnglishSummary = liquidityOk
    ? `Pay ${tokenAmount} ${sym} (~${fiatAmount} ${fiat.toUpperCase()}). Healthy 24h market liquidity ($${Math.round(vol24hUsd).toLocaleString("en-US")}).${poolNote}`
    : `Pay ${tokenAmount} ${sym} (~${fiatAmount} ${fiat.toUpperCase()}). Caution: thin liquidity ($${Math.round(vol24hUsd).toLocaleString("en-US")}).${poolNote}`;

  return {
    tokenSymbol: sym,
    fiatCurrency: fiat.toUpperCase(),
    fiatAmount,
    unitFiatPrice,
    tokenAmount,
    usdEquivalent,
    vol24hUsd,
    poolReserveUsd,
    liquidityOk,
    solanaPayUri,
    plainEnglishSummary,
    attribution: "Data provided by CoinGecko (https://www.coingecko.com/)",
  };
}
