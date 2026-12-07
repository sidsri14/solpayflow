import test from "node:test";
import assert from "node:assert/strict";
import { buildSolanaPayQuote } from "../src/core.mjs";

const sampleRates = {
  solana: { usd: 100, eur: 90, inr: 8400, usd_24h_vol: 2500000000 },
  "jupiter-exchange-solana": { usd: 0.25, eur: 0.225, usd_24h_vol: 60000000 },
};

test("converts fiat amount to exact SOL amount and builds valid solana: URI", () => {
  const q = buildSolanaPayQuote({ rates: sampleRates, fiatAmount: 45, fiatCurrency: "eur", tokenSymbol: "SOL", recipient: "MerchantPubkey111" });
  assert.equal(q.tokenAmount, 0.5);
  assert.ok(q.solanaPayUri.startsWith("solana:MerchantPubkey111?"));
  assert.ok(q.solanaPayUri.includes("amount=0.5"));
  assert.equal(q.liquidityOk, true);
});

test("includes spl-token parameter for SPL tokens like JUP", () => {
  const q = buildSolanaPayQuote({ rates: sampleRates, fiatAmount: 25, fiatCurrency: "usd", tokenSymbol: "JUP", recipient: "MerchantPubkey111" });
  assert.equal(q.tokenAmount, 100);
  assert.ok(q.solanaPayUri.includes("spl-token=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN"));
});

test("rejects unsupported tokens and non-positive amounts", () => {
  assert.throws(() => buildSolanaPayQuote({ rates: sampleRates, fiatAmount: -5, fiatCurrency: "usd", tokenSymbol: "SOL" }));
  assert.throws(() => buildSolanaPayQuote({ rates: sampleRates, fiatAmount: 10, fiatCurrency: "usd", tokenSymbol: "FAKE" }));
});

test("includes CoinGecko attribution", () => {
  const q = buildSolanaPayQuote({ rates: sampleRates, fiatAmount: 10, fiatCurrency: "usd", tokenSymbol: "SOL" });
  assert.ok(q.attribution.includes("CoinGecko"));
});

test("flags thin DEX pool reserve when poolReserveUsd < $25,000", () => {
  const q = buildSolanaPayQuote({ rates: sampleRates, fiatAmount: 10, fiatCurrency: "usd", tokenSymbol: "JUP", poolReserveUsd: 12000 });
  assert.equal(q.liquidityOk, false);
  assert.ok(q.plainEnglishSummary.includes("12,000"));
});
