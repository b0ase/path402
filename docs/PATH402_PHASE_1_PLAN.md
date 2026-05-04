# Path402 Phase 1 — End-to-End "Follow the Money" Loop

**Status:** Plan v0.1 · 2026-05-04
**Goal:** First content asset minted → first $2.99 ticket paid → first royalty distributed to token holder. End-to-end. One real loop, working.

**Defaults locked in (from conversation):**
- **Issuer sovereignty.** Path402 is a marketplace *framework*, not a pricing engine. Issuers declare their own supply, price, and pricing model — or declare none and let the order book do the work. Path402 never imposes a model.
- Per-content tokens — each work has its own ticker, but the issuer decides supply (or leaves it open).
- bMovies-as-supplier model: bMovies mints film-tokens on Path402; bMovies *users* hold those tokens and earn royalties on their own films.
- Race auction parked — separate product, separate timeline.
- Stripe + x402 both supported on the consumer side.
- Path402D real serving > simulation; IPFS-pinned content for v1, full P2P mesh deferred to v2.
- **Royalty distribution IS protocol-level.** Consumer pays $2.99 → split between serving node + token-holder royalty pool. This is the only thing Path402 enforces on the issuer's behalf.

---

## 1. The loop, drawn

```
1. Creator (bMovies app) calls path402.publishContent(asset, royaltySplit)
                                  │
2. Path402 mints a per-content token (scarce, capped, bonded)
                                  │
3. ClawMiners discover & acquire tokens via bonding curve (early = cheap)
                                  │
4. Path402D nodes pin the asset (IPFS for v1) and serve under x402 paywall
                                  │
5. Consumer hits content URL, gets HTTP 402, pays $2.99 (Stripe → x402 receipt OR direct crypto)
                                  │
6. Path402 releases content to consumer; receipt logged
                                  │
7. divvyd job (cron, every 10 min for v1) splits ticket revenue:
   ─→ serving node fee  (paid immediately, attributed to node that served)
   ─→ royalty pool      (distributed pro-rata to current token holders)
                                  │
8. Token holders' wallets show accrued royalties
```

Each numbered step is buildable independently and testable end-to-end with a stub on the next step.

---

## 2. Build order (dependency-first)

| # | Deliverable | Effort | Unblocks |
|---|---|---|---|
| 0 | **Type extensions** (this PR): per-content `maxSupply`, `TicketRules`, `RoyaltyRules`, `Ticket` | half day | everything below |
| 1 | **Per-content token issuance**: each content gets its own ticker; issuer declares whatever supply/pricing they want (or none); mint route records the declaration | 3–5 days | 2, 3 |
| 1b | **Order book** for `MARKET`-mode tokens: bid/ask posting + matching + settlement | 5–7 days | enables negotiated trade for issuers without a formula |
| 2 | **Ticket payment endpoint** `POST /api/tickets/:contentId` (x402 lane only) | 3–5 days | 4, 5, 6 |
| 3 | **Stripe adapter** — Stripe webhook → x402 receipt | 2–3 days | non-crypto consumers |
| 4 | **Royalty distribution job** (`divvyd-lite`): cron splits ticket revenue, credits holders | 5–7 days | 7 (loop closes) |
| 5 | **Real `path402_serve`**: replace simulation with IPFS-pinned delivery + signed serve receipts | 7–10 days | proof-of-serve, node payout |
| 6 | **Wallet UI** for accrued royalties (read-only, view-only v1) | 2–3 days | proof to user that money flows |

**Loop closes after item 4.** Items 5 and 6 harden it.

Total Phase 1: **roughly 4–6 weeks of focused work** from someone who knows the codebase.

---

## 3. Acceptance criteria — Phase 1 done means:

A test runner can run **two parallel scenarios** end-to-end:

**Scenario A — issuer with a declared curve:**
1. Issuer mints a film-token, declares cap 1000, sqrt-decay curve, base 100 sats. Path402 records the declaration.
2. Three ClawMiners acquire 10 tokens each at the curve price.
3. Pin the film asset; pay $2.99 ticket; verify royalty pro-rata to all three holders.

**Scenario B — issuer with no formula (MARKET mode):**
1. Issuer mints a different film-token, declares `MARKET` model, no cap, no base price. Path402 records: "available, no algorithm."
2. Issuer posts an ask: 50 tokens at 75 sats each.
3. ClawMiner posts a bid: 10 tokens at 60 sats. No match.
4. ClawMiner raises bid to 75 sats. Matches against issuer's ask. Trade settles. Tokens transfer.
5. Three more ClawMiners trade similarly at varying prices.
6. Pin the film; pay $2.99 ticket; verify royalty pro-rata to all current holders at consumption time.

**Scenario A demonstrates the curve path; Scenario B demonstrates issuer sovereignty (no formula imposed). Both should work without code change.** That's the "framework, not engine" test.

---

## 4. What is explicitly out of scope for Phase 1

- Race auction (parked)
- P2P content mesh (IPFS pinning is fine for v1)
- DHT discovery (centralized index for v1)
- Cross-chain payment (BSV + Stripe only; no ETH/SOL yet)
- Reputation/staking on Path402D nodes (track receipts only)
- Agent-paid discovery (read access free for v1)
- bMovies UI integration (bMovies pushes via API only; no UI surfaces wired yet)

---

## 5. Step 0 (this PR): Type extensions

Adds the missing primitives so the rest can be coded against types, not strings:

- `PricingRules.maxSupply?: number` — hard cap per content
- `TicketRules` — flat-rate ticket pricing (currency, amount, allowed payment rails)
- `RoyaltyRules` — how ticket revenue splits between serving node and royalty pool
- `Ticket` — a paid view receipt
- `RoyaltyAccrual` — pending payout to a token holder
- `Dollar402Response` extended with `ticket` and `royalty` blocks

See `packages/core/src/types.ts` (this PR's diff). Backward compatible — all new fields optional.

---

## 6. Open questions deferred until needed

- **What's the right per-film supply cap?** 1k? 10k? Probably depends on expected viewership. Start with sane default (1000), expose as creator-set.
- **Royalty pool: snapshot at ticket time, or rolling holder set?** Default for v1: snapshot at ticket-purchase time (pro-rata over holders at that block).
- **Who runs divvyd-lite cron?** Path402 facilitator initially; can decentralize later.
- **Stripe currency conversion:** $2.99 USD → x sats via fixed rate at purchase, or Stripe charges fiat and Path402 holds USD float? V1: Stripe charges fiat, Path402 facilitator pays out royalties in BSV at point-of-distribution rate.
