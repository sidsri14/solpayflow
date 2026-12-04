# SolPayFlow — Pay With Any Token on Solana

Built for the **Long Tail: Consumer Apps with CoinGecko Data** Solana hackathon.

SolPayFlow lets merchants price bills in their own local currency (`USD`, `EUR`, `GBP`, `INR`, `NGN`, `PHP`, `CAD`, `AUD`) while consumers pay with whatever Solana token they hold (`SOL`, `USDC`, `JUP`, `BONK`, `RAY`, `WIF`) using a live Solana Pay URI and plain-English liquidity check.

## How CoinGecko API is used
- Queries `GET /api/v3/simple/price` across `usd,eur,gbp,inr,ngn,php,cad,aud` with `include_24hr_vol=true` to convert merchant fiat bills into exact token amounts and verify 24h liquidity before checkout.
- Data provided by [CoinGecko](https://www.coingecko.com/).

## How Solana is used
- Generates standard `solana:<recipient>?amount=...&spl-token=...` Solana Pay URIs for native SOL and SPL tokens.
- Supports Phantom/Solflare wallet connection (`window.solana`) and anchors quotes to live Solana Mainnet JSON-RPC (`getSlot`).

## Screenshots

![Overview](docs/screenshots/01-overview.png)
![Live Checkout](docs/screenshots/02-checkout.png)
![Solana Pay URI](docs/screenshots/03-uripay.png)
![Tests and CI](docs/screenshots/04-tests.png)

## Setup & Usage
```bash
cp .env.example .env
npm test
npm run quote -- --amount 25 --fiat eur --token JUP
```
