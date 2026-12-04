import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { SUPPORTED_TOKENS as TOKENS, buildSolanaPayQuote, validateMerchantRecipient } from "../docs/quote.mjs";

const recipient = "mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN";
function page(fetcher) {
  const elements = new Map();
  const get = (id) => {
    if (!elements.has(id)) elements.set(id, {
      value: "", textContent: "", innerHTML: "", hidden: true, style: {}, handlers: {},
      addEventListener(name, fn) { this.handlers[name] = fn; },
      removeAttribute(name) { delete this[name]; },
    });
    return elements.get(id);
  };
  get("fiatAmount").value = "0.0000004";
  get("fiatCurrency").value = "usd";
  get("tokenSymbol").value = "SOL";
  get("recipient").value = recipient;
  let calls = 0;
  const context = vm.createContext({
    document: { getElementById: get }, window: {}, alert() {}, URLSearchParams,
    navigator: { clipboard: { writeText: async () => {} } },
    TOKENS, buildSolanaPayQuote, validateMerchantRecipient,
    fetch: (...args) => { calls++; return fetcher(...args); },
  });
  const app = new URL("../docs/app.mjs", import.meta.url);
  const source = readFileSync(app, "utf8").replace(/^import .*;\r?\n/, "");
  vm.runInContext(source, context);
  return { get, calls: () => calls, quote: () => get("quoteBtn").handlers.click() };
}
const ok = (body) => ({ ok: true, json: async () => body });
const provider = async (url) => ok(url.includes("coingecko") ? { solana: { usd: 100 } } : { result: 123 });

test("browser rejects invalid recipient before any provider request", async () => {
  const p = page(provider);
  p.get("recipient").value = "<img src=x onerror=alert(1)>";
  await p.quote();
  assert.equal(p.calls(), 0);
  assert.match(p.get("status").textContent, /recipient/i);
  assert.equal(p.get("checkout").hidden, true);
});

test("browser preserves decimal amounts and removes links after editing", async () => {
  const p = page(provider);
  await p.quote();
  assert.equal(new URL(p.get("payLink").href).searchParams.get("amount"), "0.000000004");
  assert.equal(p.get("checkout").hidden, false);
  p.get("fiatAmount").value = "45";
  p.get("fiatAmount").handlers.input();
  assert.equal(p.get("checkout").hidden, true);
  assert.equal(p.get("payLink").href, undefined);
});

test("browser withholds checkout for failed HTTP and malformed RPC responses", async () => {
  for (const bad of [{ ok: false, status: 429 }, ok({ error: { message: "Unavailable" } })]) {
    const p = page(async (url) => url.includes("coingecko") ? provider(url) : bad);
    await p.quote();
    assert.equal(p.get("checkout").hidden, true);
    assert.match(p.get("status").textContent, /Error/);
    assert.equal(p.get("payLink").href, undefined);
  }
});

test("browser ignores an old response after the bill changes", async () => {
  const pending = [];
  const p = page((url) => new Promise((resolve) => pending.push(() => provider(url).then(resolve))));
  const first = p.quote();
  p.get("fiatAmount").value = "45";
  p.get("fiatAmount").handlers.input();
  for (const resolve of pending) resolve();
  await first;
  assert.equal(p.get("checkout").hidden, true);
  assert.equal(p.get("payLink").href, undefined);
});
