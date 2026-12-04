import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { buildSolanaPayQuote } from "../src/core.mjs";

const sampleRates = {
  solana: { usd: 100, eur: 90, inr: 8400, usd_24h_vol: 2500000000 },
  "jupiter-exchange-solana": { usd: 0.25, eur: 0.225, usd_24h_vol: 60000000 },
};
const recipient = "mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN";

test("converts fiat amount to exact SOL amount and builds valid solana: URI", () => {
  const q = buildSolanaPayQuote({ rates: sampleRates, fiatAmount: 45, fiatCurrency: "eur", tokenSymbol: "SOL", recipient });
  assert.equal(q.tokenAmount, 0.5);
  assert.ok(q.solanaPayUri.startsWith(`solana:${recipient}?`));
  assert.ok(q.solanaPayUri.includes("amount=0.5"));
  assert.equal(q.liquidityOk, true);
});

test("includes spl-token parameter for SPL tokens like JUP", () => {
  const q = buildSolanaPayQuote({ rates: sampleRates, fiatAmount: 25, fiatCurrency: "usd", tokenSymbol: "JUP", recipient });
  assert.equal(q.tokenAmount, 100);
  assert.ok(q.solanaPayUri.includes("spl-token=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN"));
});

test("rejects unsupported tokens and non-positive amounts", () => {
  assert.throws(() => buildSolanaPayQuote({ rates: sampleRates, recipient, fiatAmount: -5, fiatCurrency: "usd", tokenSymbol: "SOL" }));
  assert.throws(() => buildSolanaPayQuote({ rates: sampleRates, recipient, fiatAmount: 10, fiatCurrency: "usd", tokenSymbol: "FAKE" }));
});

test("includes CoinGecko attribution", () => {
  const q = buildSolanaPayQuote({ rates: sampleRates, fiatAmount: 10, fiatCurrency: "usd", tokenSymbol: "SOL", recipient });
  assert.ok(q.attribution.includes("CoinGecko"));
});

test("rejects non-finite and non-numeric positive bills", () => {
  for (const fiatAmount of [Infinity, -Infinity, NaN, "25"]) {
    assert.throws(() => buildSolanaPayQuote({ rates: sampleRates, fiatAmount, recipient }), /finite|numeric/i);
  }
});

test("rejects non-finite or absent exchange rates", () => {
  for (const usd of [Infinity, NaN, 0, undefined]) {
    assert.throws(() => buildSolanaPayQuote({ rates: { solana: { usd } }, fiatAmount: 25, recipient }), /rate/i);
  }
});

test("requires an explicit canonical-size merchant address, never a system placeholder", () => {
  for (const address of [undefined, "", "MerchantPubkey111", "1".repeat(32), "1".repeat(33), "z".repeat(44), "<img src=x onerror=alert(1)>"]) {
    assert.throws(() => buildSolanaPayQuote({ rates: sampleRates, fiatAmount: 25, recipient: address }), /recipient/i);
  }
});

test("preserves nine-decimal SOL amounts using URI-compatible decimal notation", () => {
  const q = buildSolanaPayQuote({ rates: sampleRates, fiatAmount: 0.0000004, recipient });
  assert.equal(q.tokenAmount, 0.000000004);
  assert.equal(new URL(q.solanaPayUri).searchParams.get("amount"), "0.000000004");
});

test("never turns a positive bill into a zero-token checkout", () => {
  assert.throws(() => buildSolanaPayQuote({ rates: sampleRates, fiatAmount: 1e-12, recipient }), /small|precision|amount/i);
});

test("rejects a quote that cannot be represented as a finite plain decimal", () => {
  assert.throws(() => buildSolanaPayQuote({ rates: { solana: { usd: 1 } }, fiatAmount: 1e22, recipient }), /represent|amount/i);
  assert.throws(() => buildSolanaPayQuote({ rates: { solana: { usd: 1e-300 } }, fiatAmount: 1e300, recipient }), /represent|amount/i);
});

test("does not label missing or invalid volume as healthy liquidity", () => {
  for (const usd_24h_vol of [undefined, 0, -1, Infinity, NaN]) {
    const q = buildSolanaPayQuote({ rates: { solana: { usd: 100, usd_24h_vol } }, fiatAmount: 25, recipient });
    assert.equal(q.liquidityOk, null);
    assert.match(q.plainEnglishSummary, /unknown|unavailable/i);
    assert.doesNotMatch(q.plainEnglishSummary, /healthy/i);
  }
});

test("rejects malformed JSON price types instead of coercing them", () => {
  for (const usd of [true, [2], "100", {}, null]) {
    assert.throws(() => buildSolanaPayQuote({ rates: { solana: { usd } }, fiatAmount: 10, recipient }), /rate/i);
  }
});

test("malformed optional USD and volume fields remain unknown", () => {
  for (const value of [true, [200000], "200000", {}, null]) {
    const q = buildSolanaPayQuote({ rates: { solana: { eur: 90, usd: value, usd_24h_vol: value } }, fiatAmount: 45, fiatCurrency: "eur", recipient });
    assert.equal(q.usdEquivalent, null);
    assert.equal(q.vol24hUsd, null);
    assert.equal(q.liquidityOk, null);
  }
});

test("rejects rounded base-unit amounts above the transfer u64 limit", () => {
  for (const [tokenSymbol, id, fiatAmount] of [["SOL", "solana", 2e10], ["USDC", "usd-coin", 2e13]]) {
    assert.throws(() => buildSolanaPayQuote({ rates: { [id]: { usd: 1 } }, fiatAmount, tokenSymbol, recipient }), /transfer|limit/i);
  }
  assert.equal(buildSolanaPayQuote({ rates: { solana: { usd: 1 } }, fiatAmount: 1e10, recipient }).tokenAmountText, "10000000000");
});

test("CLI rejects supplied flags without values before requesting prices", () => {
  for (const flag of ["--amount", "--token", "--fiat", "--to"]) {
    const args = flag === "--to" ? [flag] : ["--to", recipient, flag];
    const code = `globalThis.fetch = async () => { throw new Error("Network forbidden in CLI regression test"); }; process.argv = ["node", "cli", ...${JSON.stringify(args)}]; await import(${JSON.stringify(new URL("../src/cli.mjs", import.meta.url).href)});`;
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8", timeout: 3000 });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /requires a value/i);
  }
});
