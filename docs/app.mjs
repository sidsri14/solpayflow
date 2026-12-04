import { SUPPORTED_TOKENS as TOKENS, buildSolanaPayQuote, validateMerchantRecipient } from "./quote.mjs";

const element = (id) => document.getElementById(id);
let generation = 0;

function clearQuote() {
  generation++;
  element("checkout").hidden = true;
  element("payLink").removeAttribute("href");
  element("uri").textContent = "";
  element("status").textContent = "Enter the merchant address and request a fresh quote.";
}
for (const id of ["fiatAmount", "fiatCurrency", "tokenSymbol", "recipient"]) {
  element(id).addEventListener("input", clearQuote);
  element(id).addEventListener("change", clearQuote);
}

element("walletBtn").addEventListener("click", async () => {
  const provider = window.solana || window.phantom?.solana;
  if (!provider) { alert("No Solana wallet extension (Phantom/Solflare) detected."); return; }
  try {
    const result = await provider.connect();
    element("walletBtn").textContent = "Connected: " + result.publicKey.toString().slice(0, 6) + "...";
  } catch (error) {
    alert("Cancelled: " + error.message);
  }
});

element("quoteBtn").addEventListener("click", async () => {
  clearQuote();
  const current = generation;
  try {
    const recipient = validateMerchantRecipient(element("recipient").value.trim());
    const fiatAmount = Number(element("fiatAmount").value);
    if (!Number.isFinite(fiatAmount) || fiatAmount <= 0) throw new Error("Bill amount must be finite and positive");
    const fiatCurrency = element("fiatCurrency").value;
    const tokenSymbol = element("tokenSymbol").value;
    const token = TOKENS[tokenSymbol];
    if (!token) throw new Error("Unsupported token");
    element("status").textContent = "Fetching CoinGecko rates and Solana Mainnet slot...";
    const [cgRes, rpcRes] = await Promise.all([
      fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${token.id}&vs_currencies=${fiatCurrency},usd&include_24hr_vol=true`),
      fetch("https://solana-rpc.publicnode.com", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSlot" }),
      }),
    ]);
    if (!cgRes.ok) throw new Error(`CoinGecko HTTP ${cgRes.status}`);
    if (!rpcRes.ok) throw new Error(`Solana RPC HTTP ${rpcRes.status}`);
    const [rates, rpc] = await Promise.all([cgRes.json(), rpcRes.json()]);
    if (rpc?.error || !Number.isSafeInteger(rpc?.result) || rpc.result < 0) throw new Error("Invalid Solana RPC slot response");
    const quote = buildSolanaPayQuote({ rates, fiatAmount, fiatCurrency, tokenSymbol, recipient,
      memo: `${fiatAmount} ${fiatCurrency.toUpperCase()} checkout` });
    if (current !== generation) return;
    element("amount").textContent = `Pay ${quote.tokenAmountText} ${quote.tokenSymbol}`;
    element("summary").textContent = quote.plainEnglishSummary;
    element("slot").textContent = `Solana Mainnet slot: ${rpc.result}`;
    element("uri").textContent = quote.solanaPayUri;
    element("payLink").href = quote.solanaPayUri;
    element("checkout").hidden = false;
    element("status").textContent = "Indicative quote. Verify the merchant address and token amount in your wallet.";
  } catch (error) {
    if (current === generation) element("status").textContent = "Error: " + error.message;
  }
});

element("copyBtn").addEventListener("click", async () => {
  if (element("checkout").hidden) return;
  try {
    await navigator.clipboard.writeText(element("uri").textContent);
    element("status").textContent = "Solana Pay URI copied.";
  } catch {
    element("status").textContent = "Clipboard unavailable. Select and copy the URI manually.";
  }
});
