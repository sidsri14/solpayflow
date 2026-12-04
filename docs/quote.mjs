export const SUPPORTED_TOKENS = {
  SOL: { id: "solana", mint: null, decimals: 9, name: "Solana" },
  USDC: { id: "usd-coin", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", decimals: 6, name: "USD Coin" },
  JUP: { id: "jupiter-exchange-solana", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", decimals: 6, name: "Jupiter" },
  BONK: { id: "bonk", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", decimals: 5, name: "Bonk" },
  RAY: { id: "raydium", mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", decimals: 6, name: "Raydium" },
  WIF: { id: "dogwifcoin", mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", decimals: 6, name: "dogwifhat" },
};
export const SUPPORTED_FIATS = ["usd", "eur", "gbp", "inr", "ngn", "php", "cad", "aud"];

export function validateMerchantRecipient(recipient) {
  const invalid = () => new Error("recipient must be an explicit base58 32-byte merchant address, not the system-program placeholder");
  if (typeof recipient !== "string" || recipient.length < 32 || recipient.length > 44 || recipient === "1".repeat(32)) throw invalid();
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let value = 0n;
  for (const character of recipient) {
    const digit = alphabet.indexOf(character);
    if (digit < 0) throw invalid();
    value = value * 58n + BigInt(digit);
  }
  const leadingZeros = recipient.match(/^1*/)[0].length;
  const bytes = leadingZeros + (value === 0n ? 0 : Math.ceil(value.toString(16).length / 2));
  if (bytes !== 32) throw invalid();
  return recipient;
}

export function buildSolanaPayQuote({ rates, fiatAmount, fiatCurrency = "usd", tokenSymbol = "SOL", recipient, label = "SolPayFlow Merchant", memo = "Checkout" }) {
  validateMerchantRecipient(recipient);
  const sym = tokenSymbol.toUpperCase();
  const fiat = fiatCurrency.toLowerCase();
  const token = SUPPORTED_TOKENS[sym];
  if (!token) throw new Error(`Unsupported token: ${sym}`);
  if (!SUPPORTED_FIATS.includes(fiat)) throw new Error(`Unsupported fiat: ${fiat}`);
  if (!Number.isFinite(fiatAmount) || fiatAmount <= 0) throw new Error("fiatAmount must be a finite positive numeric value");
  const priceObj = rates?.[token.id];
  const unitFiatPrice = priceObj?.[fiat];
  if (!Number.isFinite(unitFiatPrice) || unitFiatPrice <= 0) throw new Error(`Missing or invalid CoinGecko rate for ${sym}/${fiat.toUpperCase()}`);
  const rawAmount = fiatAmount / unitFiatPrice;
  if (!Number.isFinite(rawAmount) || rawAmount >= 1e21) throw new Error("Token amount cannot be represented as a finite plain decimal");
  const fixedAmount = rawAmount.toFixed(token.decimals);
  if (BigInt(fixedAmount.replace(".", "")) > 18446744073709551615n) throw new Error("Token amount exceeds the transfer base-unit limit");
  const tokenAmount = Number(fixedAmount);
  if (tokenAmount <= 0) throw new Error("Bill is too small for this token's amount precision");
  const tokenAmountText = fixedAmount.replace(/0+$/, "").replace(/\.$/, "");
  const usdPrice = priceObj?.usd;
  const usdValue = Number.isFinite(usdPrice) && usdPrice > 0 ? tokenAmount * usdPrice : NaN;
  const usdEquivalent = Number.isFinite(usdValue) && usdValue > 0 ? Number(usdValue.toFixed(2)) : null;
  const volume = priceObj?.usd_24h_vol;
  const vol24hUsd = Number.isFinite(volume) && volume > 0 ? volume : null;
  // Legacy activity proxy only: trading volume cannot establish pool liquidity.
  const liquidityOk = vol24hUsd === null ? null : vol24hUsd >= 100000;
  const params = new URLSearchParams({ amount: tokenAmountText, label, message: memo });
  if (token.mint) params.set("spl-token", token.mint);
  const solanaPayUri = `solana:${recipient}?${params.toString()}`;
  const activity = vol24hUsd === null
    ? "24h market activity is unknown (volume unavailable)."
    : `Reported 24h trading volume: $${Math.round(vol24hUsd).toLocaleString("en-US")} (not a pool-liquidity check).`;
  return {
    tokenSymbol: sym, fiatCurrency: fiat.toUpperCase(), fiatAmount, unitFiatPrice,
    tokenAmount, tokenAmountText, usdEquivalent, vol24hUsd, liquidityOk, solanaPayUri,
    plainEnglishSummary: `Pay ${tokenAmountText} ${sym} (~${fiatAmount} ${fiat.toUpperCase()}). ${activity}`,
    attribution: "Data provided by CoinGecko (https://www.coingecko.com/)",
  };
}

