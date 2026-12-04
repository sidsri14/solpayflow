#!/usr/bin/env node
import { fetchMultiCurrencyRates, buildSolanaPayQuote, validateMerchantRecipient } from "./core.mjs";

function getFlag(args, name, fallback) {
  const idx = args.indexOf(name);
  if (idx === -1) return fallback;
  if (!args[idx + 1] || args[idx + 1].startsWith("--")) throw new Error(`${name} requires a value`);
  return args[idx + 1];
}

async function main() {
  const args = process.argv.slice(2);
  const amount = Number(getFlag(args, "--amount", "25"));
  const fiat = getFlag(args, "--fiat", "eur");
  const token = getFlag(args, "--token", "SOL");
  const recipient = validateMerchantRecipient(getFlag(args, "--to", ""));

  const rates = await fetchMultiCurrencyRates();
  const quote = buildSolanaPayQuote({
    rates,
    fiatAmount: amount,
    fiatCurrency: fiat,
    tokenSymbol: token,
    recipient,
  });
  console.log(JSON.stringify(quote, null, 2));
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
