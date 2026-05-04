/**
 * $402 Protocol Types
 * 
 * Core type definitions for the $402 tokenised content protocol.
 * $402 extends HTTP 402 (Payment Required) with token economics,
 * serving rights, and dynamic pricing.
 */

// ── Pricing Models ──────────────────────────────────────────────

export enum PricingModel {
  FIXED = "fixed",                  // issuer asks a flat price per token
  SQRT_DECAY = "sqrt_decay",        // issuer-chosen bonding curve
  LOG_DECAY = "log_decay",          // issuer-chosen bonding curve
  LINEAR_FLOOR = "linear_floor",    // issuer-chosen bonding curve
  MARKET = "market"                 // no algorithmic ask; bid/ask order book
}

// Pricing models are **issuer choices**, not Path402 mandates.
// Path402 reflects what the issuer declared; it does not impose any model.
// An issuer may also leave PricingRules entirely undeclared — in that case
// the marketplace simply shows what's available and ClawMiners post bids.
export interface PricingRules {
  model: PricingModel;
  basePrice: number;       // in satoshis (irrelevant for MARKET)
  floor?: number;          // minimum price (satoshis); issuer-set
  decayRate?: number;      // for linear decay
  currency: string;        // e.g. "BSV", "SAT"
  maxSupply?: number;      // issuer-declared cap (advisory metadata).
                           // If set, calculatePrice returns null beyond it,
                           // signaling "issuer says no more tokens at this position."
                           // Path402 does NOT impose caps; this is the issuer's word.
}

// ── Revenue Distribution ────────────────────────────────────────

export enum RevenueModel {
  FIXED_ISSUER = "fixed_issuer",
  EQUAL_SPLIT = "equal_split",
  DECAYING_ISSUER = "decaying_issuer"
}

export interface RevenueRules {
  model: RevenueModel;
  issuerShare: number;     // 0.0 to 1.0
  issuerFloor?: number;    // minimum issuer share for decaying model
  decayRate?: number;      // for decaying issuer model
}

// ── Token ───────────────────────────────────────────────────────

export interface Dollar402Token {
  id: string;                    // unique token ID
  dollarAddress: string;         // the $address this token grants access to
  acquiredAt: string;            // ISO timestamp
  pricePaid: number;             // satoshis paid
  supply: number;                // supply at time of purchase (position in queue)
  servingRights: boolean;        // whether holder can serve this content
  issuer: string;                // creator's payment address
}

// ── $402 Response (what a server returns on 402) ────────────────

export interface Dollar402Response {
  protocol: "$402";
  version: "0.1.0";
  dollarAddress: string;         // e.g. "$b0ase.com/$blog/$my-post"
  pricing: PricingRules;
  revenue: RevenueRules;
  currentSupply: number;         // tokens already issued
  currentPrice: number;          // price for the next buyer (satoshis)
  paymentAddress: string;        // where to send payment (e.g. HandCash handle)
  contentType?: string;          // MIME type of gated content
  contentPreview?: string;       // optional teaser
  children?: string[];           // nested $addresses below this one

  // Optional ticket-access surface — flat-rate consumer access in addition
  // to bonded-curve token acquisition. Populated when the content supports
  // $2.99-style ticketed viewing with royalty distribution to token holders.
  ticket?: TicketRules;
  royalty?: RoyaltyRules;
  supplyExhausted?: boolean;     // true if pricing.maxSupply reached
}

// ── Wallet State ────────────────────────────────────────────────

export interface WalletState {
  tokens: Dollar402Token[];
  balance: number;               // available satoshis
  totalSpent: number;
  totalEarned: number;
}

// ── Discovery Result ────────────────────────────────────────────

export interface DiscoveryResult {
  [key: string]: unknown;
  dollarAddress: string;
  protocol: string;
  currentPrice: number;
  currentSupply: number;
  pricing: PricingRules;
  revenue: RevenueRules;
  children: string[];
  alreadyOwned: boolean;
  contentPreview?: string;
}

// ── Acquisition Result ──────────────────────────────────────────

export interface AcquisitionResult {
  [key: string]: unknown;
  success: boolean;
  token?: Dollar402Token;
  content?: string;
  error?: string;
  totalCost: number;
  newBalance: number;
}

// ── Serving Result ──────────────────────────────────────────────

export interface ServingResult {
  dollarAddress: string;
  served: boolean;
  revenueEarned: number;
  error?: string;
}

// ── Budget Decision ─────────────────────────────────────────────

export interface BudgetDecision {
  [key: string]: unknown;
  dollarAddress: string;
  currentPrice: number;
  withinBudget: boolean;
  budgetRemaining: number;
  expectedROI?: number;
  recommendation: "acquire" | "skip" | "insufficient_funds";
  reasoning: string;
}

// ── Serve Event ────────────────────────────────────────────────

export interface ServeEvent {
  id: string;
  dollarAddress: string;
  tokenId: string;
  requester?: string;
  revenueEarned: number;
  servedAt: string;
}

// ── Economics Analysis ─────────────────────────────────────────

export interface EconomicsAnalysis {
  dollarAddress: string;
  currentSupply: number;
  currentPrice: number;
  projectedSupply: number;
  buyerPosition: number;
  pricePaid: number;
  breakeven: {
    buyersNeeded: number;
    supplyAtBreakeven: number;
    probability: string;
  };
  roi: {
    atProjectedSupply: number;
    at2xSupply: number;
    at10xSupply: number;
  };
  revenueProjection: {
    grossRevenue: number;
    issuerRevenue: number;
    networkRevenue: number;
    yourShare: number;
  };
  mathExplanation: string;
}

// ── Batch Discovery Result ─────────────────────────────────────

export interface BatchDiscoveryResult {
  successful: Array<{
    url: string;
    dollarAddress: string;
    currentPrice: number;
    currentSupply: number;
    alreadyOwned: boolean;
  }>;
  failed: Array<{
    url: string;
    error: string;
  }>;
}

// ── Token Standards ─────────────────────────────────────────────
//
// Issuers choose which underlying BSV token standard their tokens use.
// Path402 marketplace is standard-agnostic; settlement adapters per standard.
export enum TokenStandard {
  BSV21 = "bsv21",        // 1Sat Ordinal inscription (current default)
  BTMS = "btms"           // @bsv/btms PushDrop overlay tokens (asset class typed)
}

// ── Order Book (MARKET pricing model) ───────────────────────────
//
// Issuers who don't want an algorithmic curve can use the order book.
// The issuer posts asks (or doesn't); ClawMiners post bids; Path402
// matches them when prices cross. No protocol-mandated curve, no
// imposed supply cap — just buyers and sellers meeting.

export interface Ask {
  id: string;
  dollarAddress: string;          // content this ask is for
  issuerAddress: string;          // who's selling (may be any holder, not only mint issuer)
  quantity: number;               // tokens offered at this ask
  pricePerTokenSats: number;      // issuer's quoted ask
  postedAt: string;
  expiresAt?: string;             // optional GTD; otherwise GTC
  signature: string;              // BRC-77 over canonical(ask)
  status: "open" | "filled" | "cancelled" | "expired";
  filledQuantity?: number;
  tokenStandard: TokenStandard;   // BSV21 or BTMS — settlement adapter dispatch
}

export interface Bid {
  id: string;
  dollarAddress: string;
  bidderAddress: string;          // ClawMiner offering to buy
  quantity: number;               // tokens wanted at this bid
  pricePerTokenSats: number;      // bidder's quoted bid
  postedAt: string;
  expiresAt?: string;
  signature: string;
  status: "open" | "filled" | "cancelled" | "expired";
  filledQuantity?: number;
  tokenStandard: TokenStandard;   // must match the token's declared standard
}

export interface OrderBook {
  dollarAddress: string;
  asks: Ask[];                    // sorted ascending by pricePerTokenSats
  bids: Bid[];                    // sorted descending by pricePerTokenSats
  lastTradePriceSats?: number;
  lastTradeAt?: string;
  totalSupplyMinted: number;      // observed on-chain reality, not a cap
  declaredMaxSupply?: number;     // what the issuer said (advisory)
}

export interface Trade {
  id: string;
  dollarAddress: string;
  askId?: string;                 // present if matched against an ask
  bidId?: string;                 // present if matched against a bid
  quantity: number;
  pricePerTokenSats: number;      // execution price (negotiated/matched)
  buyerAddress: string;
  sellerAddress: string;
  executedAt: string;
  settlementTx?: string;          // BSV tx that moved tokens & sats
  status: "pending" | "settled" | "failed";
  tokenStandard: TokenStandard;   // settlement adapter dispatch
  settlementError?: string;       // populated on failed settlements
}

// ── Ticket Pricing (flat-rate consumer access) ──────────────────
//
// Tickets are flat-rate per-view access fees, distinct from token
// acquisition (bonded curve). A consumer pays a ticket price to view
// gated content; ticket revenue splits between the serving node and
// the royalty pool that distributes pro-rata to current token holders.

export enum PaymentRail {
  X402 = "x402",        // direct crypto via HTTP 402 settlement
  STRIPE = "stripe",    // fiat via Stripe → x402 receipt bridge
  HANDCASH = "handcash" // BSV-native HandCash payment
}

export interface TicketRules {
  amountUsdCents: number;             // e.g. 299 for $2.99
  amountSats?: number;                // optional fixed sats price; otherwise rate-converted at sale
  rails: PaymentRail[];               // which rails are accepted
  durationSec?: number;               // 0 / undefined = perpetual; otherwise rental window
}

export interface RoyaltyRules {
  servingNodeBps: number;             // basis points to serving node (e.g., 3000 = 30%)
  royaltyPoolBps: number;             // basis points to royalty pool (e.g., 6500 = 65%)
  facilitatorBps: number;             // basis points to Path402 facilitator (e.g., 500 = 5%)
                                      // bps must sum to 10000

  // How the royalty pool is divided across token holders.
  // "snapshot": pro-rata over holders at ticket-purchase time.
  // "rolling":  accrued in pool, distributed to current holders at divvyd run time.
  poolModel: "snapshot" | "rolling";
}

export interface Ticket {
  id: string;
  dollarAddress: string;              // content identifier
  consumerAddress?: string;           // BSV address (optional for fiat anonymous)
  consumerStripeId?: string;          // Stripe customer id if rail === STRIPE
  rail: PaymentRail;
  amountUsdCents: number;
  amountSats: number;                 // sats equivalent at purchase time
  paidAt: string;                     // ISO timestamp
  expiresAt?: string;                 // for rentals
  servingNodeAddress: string;         // node that delivered (gets servingNodeBps)
  receiptTx?: string;                 // BSV tx hash if x402 settlement on chain
  stripePaymentIntentId?: string;     // for stripe rail
  status: "paid" | "served" | "refunded";
}

export interface RoyaltyAccrual {
  id: string;
  ticketId: string;                   // source ticket
  holderAddress: string;              // token holder receiving royalty
  tokenId: string;                    // which token grants this share
  shareBps: number;                   // share at distribution time, in basis points of pool
  amountSats: number;                 // payout amount
  accruedAt: string;
  paidAt?: string;                    // null until divvyd actually pays out
  payoutTx?: string;                  // BSV tx hash of the payout
}

export interface RoyaltyDistribution {
  id: string;
  dollarAddress: string;
  windowStart: string;                // ISO; tickets in [start, end) covered
  windowEnd: string;
  ticketCount: number;
  totalRevenueSats: number;
  servingNodePoolSats: number;
  royaltyPoolSats: number;
  facilitatorFeeSats: number;
  accruals: RoyaltyAccrual[];
  ranAt: string;
  status: "pending" | "settled" | "failed";
}

// Optional extension to Dollar402Response so a server can advertise
// both bonded-curve token sale AND flat-rate ticket access.
export interface Dollar402TicketResponse {
  ticketAvailable: boolean;
  ticket?: TicketRules;
  royalty?: RoyaltyRules;
  currentTokenHolders?: number;       // info for prospective viewers / ClawMiners
}
