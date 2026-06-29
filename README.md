# Private Tip Jar — a privacy dApp on Midnight (deployed on Preview testnet)

A small dApp I built on the Midnight blockchain: a tip jar where people pledge
toward a public goal, but who pledged stays private.

The running total, the goal, and the number of pledges are all public, so anyone
can verify the progress. But the donors are anonymous — each pledge is authorized
by a private key (a witness) that is never written on-chain; only a one-way hash
of the identity is recorded. That is Midnight's selective disclosure in practice:
reveal the public total people need to trust, keep the donor identity hidden.

## Deployed on testnet

This contract is deployed and live on Midnight's **Preview** testnet.

Contract address: `d95c192cf4e8267dddfb32182be1fbfb9db9fe7e7810f3721584f3702e7c4bf0`

I deployed it, set a goal, and made a pledge — all real on-chain transactions. The
on-chain ledger reads: goal 1000, total pledged 100, 1 pledge, 1 unique donor, and
the owner recorded only as a hash.

## What it demonstrates (Academy core concepts)

- **Smart contract deployment and interaction** — deploy + `setGoal` + `pledge`,
  all as transactions on the live testnet.
- **Wallet integration and transaction signing** — the wallet signs every
  transaction; the proof server generates the zero-knowledge proofs.
- **Zero-knowledge / selective disclosure** — the donor's identity is proven with
  a private key and recorded only as a one-way hash, never the key itself.

## The contract

`contract/src/bboard.compact` is the Compact smart contract (the Tip Jar logic):

- `setGoal(amount)` — owner-only, set once.
- `pledge(amount)` — adds to the public total; records the donor only as a hash;
  tracks total pledges and unique donors.
- `hasPledged(account)` / `goalReached()` — read helpers.

It comes with a passing test suite:

```
cd contract
npm install
npm run compact
npm test
```

## How it is built

This is built on Midnight's official example-bboard scaffold, which provides the
wallet, the providers, the proof-server wiring, and the testnet CLI launchers. I
replaced the bulletin-board contract with my own Tip Jar contract and adapted the
API (`api/src`) and the CLI (`bboard-cli/src`) to it. The wallet/network plumbing
is the proven scaffold; the contract logic and the goal/pledge flow are mine.

## Run it on testnet yourself

1. Make sure Docker is running (for the proof server).
2. `npm install` at the repo root.
3. Compile the contract: `cd contract && npm run compact`.
4. From `bboard-cli`: `npm run preview-remote`.
5. Build a fresh wallet, fund its `mn_addr_preview1…` address from the Preview
   faucet, let it register DUST, then deploy the jar, set a goal, and pledge.

## Credit

Built on / for **Midnight** with the **Compact** language, on top of the
[midnightntwrk/example-bboard](https://github.com/midnightntwrk/example-bboard)
scaffold.
