# SolPayFlow — Solana Pay quote prototype

Built for the **Long Tail: Consumer Apps with CoinGecko Data** Solana hackathon.

SolPayFlow converts a bill in USD, EUR, GBP, INR, NGN, PHP, CAD or AUD into an indicative SOL, USDC, JUP, BONK, RAY or WIF amount and builds a Solana Pay request. [Open the demo](https://sidsri14.github.io/solpayflow/), enter your merchant's address, then request a quote. Connecting a wallet is optional for quoting.

## CoinGecko and Solana integration

- CoinGecko's `/api/v3/simple/price` supplies fiat prices and reported 24h USD trading volume. [Data provided by CoinGecko](https://www.coingecko.com/).
- The browser reads a Solana Mainnet slot using `getSlot` and creates a `solana:<recipient>?amount=...` URI; SPL-token requests include the mint address. The slot is network context, not an on-chain price or payment confirmation.
- Browser and CLI share the same quote validation. Enter a real merchant address; validation checks base58 encoding and 32-byte size, not account existence, ownership or ability to receive a particular token.

## Setup and usage

Node.js 20+; no dependencies or API key required for the public endpoint:

```bash
npm test
npm run quote -- --amount 25 --fiat eur --token JUP --to YOUR_MERCHANT_ADDRESS
```

Replace `YOUR_MERCHANT_ADDRESS` before running. The CLI requires `--to`. An optional CoinGecko Pro key must be provided through the `COINGECKO_API_KEY` environment variable; `.env` files are not loaded automatically. Never commit keys.

For a local browser preview, serve `docs` over HTTP, for example `python -m http.server 8080 --directory docs`, then open `http://localhost:8080`. ES modules require HTTP rather than opening the HTML as a local file.

## Limitations

This is a prototype, not a settlement service. It does not swap tokens, settle merchants in USDC, submit transactions, confirm payments, or check balances/token-account readiness. Rates may be delayed and public providers may fail or rate-limit requests. Quotes use JavaScript numbers and round to the supported token's decimal precision; they are not exact financial arithmetic. Positive bills that round to zero and non-finite amounts are rejected. Requote after edits and verify the recipient and amount in your wallet before authorizing any payment.

Reported 24h trading volume describes market activity; it does not establish pool liquidity, slippage, or swap availability. Missing/invalid volume is shown as unknown. The legacy `liquidityOk` output field is only a volume-threshold activity proxy.

## Screenshots

These show the original contest prototype; the validated checkout now requires an explicit merchant address and labels trading volume as activity.

![Overview](docs/screenshots/01-overview.png)
![Live Checkout](docs/screenshots/02-checkout.png)
![Solana Pay URI](docs/screenshots/03-uripay.png)
![Original tests and CI](docs/screenshots/04-tests.png)
