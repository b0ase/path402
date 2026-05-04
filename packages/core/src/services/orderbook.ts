/**
 * Path402 Order Book — issuer-sovereign marketplace primitive.
 *
 * Issuers in MARKET mode (or anyone holding tokens) post asks. ClawMiners
 * post bids. When prices cross, the matcher executes trades. Path402 records
 * the trade; settlement (actual on-chain transfer) is delegated to a
 * standard-specific adapter (BSV21 inscription transfer or BTMS send op).
 *
 * Path402 imposes NO pricing model. It only matches what participants post.
 */

import { randomUUID } from 'crypto';
import type Database from 'better-sqlite3';
import { getDb } from '../db/index.js';
import { Ask, Bid, Trade, TokenStandard } from '../types.js';

// ── Row → domain type helpers ───────────────────────────────────

type AskRow = {
  id: string;
  dollar_address: string;
  issuer_address: string;
  quantity: number;
  price_per_token_sats: number;
  posted_at: number;
  expires_at: number | null;
  signature: string;
  status: Ask['status'];
  filled_quantity: number;
  token_standard: string;
};

type BidRow = {
  id: string;
  dollar_address: string;
  bidder_address: string;
  quantity: number;
  price_per_token_sats: number;
  posted_at: number;
  expires_at: number | null;
  signature: string;
  status: Bid['status'];
  filled_quantity: number;
  token_standard: string;
};

type TradeRow = {
  id: string;
  dollar_address: string;
  ask_id: string | null;
  bid_id: string | null;
  quantity: number;
  price_per_token_sats: number;
  buyer_address: string;
  seller_address: string;
  executed_at: number;
  settlement_tx: string | null;
  status: Trade['status'];
  token_standard: string;
  settlement_error: string | null;
};

const isoFromUnix = (s: number) => new Date(s * 1000).toISOString();

function rowToAsk(r: AskRow): Ask {
  return {
    id: r.id,
    dollarAddress: r.dollar_address,
    issuerAddress: r.issuer_address,
    quantity: r.quantity,
    pricePerTokenSats: r.price_per_token_sats,
    postedAt: isoFromUnix(r.posted_at),
    ...(r.expires_at !== null && { expiresAt: isoFromUnix(r.expires_at) }),
    signature: r.signature,
    status: r.status,
    filledQuantity: r.filled_quantity,
    tokenStandard: r.token_standard as TokenStandard,
  };
}

function rowToBid(r: BidRow): Bid {
  return {
    id: r.id,
    dollarAddress: r.dollar_address,
    bidderAddress: r.bidder_address,
    quantity: r.quantity,
    pricePerTokenSats: r.price_per_token_sats,
    postedAt: isoFromUnix(r.posted_at),
    ...(r.expires_at !== null && { expiresAt: isoFromUnix(r.expires_at) }),
    signature: r.signature,
    status: r.status,
    filledQuantity: r.filled_quantity,
    tokenStandard: r.token_standard as TokenStandard,
  };
}

function rowToTrade(r: TradeRow): Trade {
  return {
    id: r.id,
    dollarAddress: r.dollar_address,
    ...(r.ask_id !== null && { askId: r.ask_id }),
    ...(r.bid_id !== null && { bidId: r.bid_id }),
    quantity: r.quantity,
    pricePerTokenSats: r.price_per_token_sats,
    buyerAddress: r.buyer_address,
    sellerAddress: r.seller_address,
    executedAt: isoFromUnix(r.executed_at),
    ...(r.settlement_tx !== null && { settlementTx: r.settlement_tx }),
    status: r.status,
    tokenStandard: r.token_standard as TokenStandard,
    ...(r.settlement_error !== null && { settlementError: r.settlement_error }),
  };
}

// ── Inputs ──────────────────────────────────────────────────────

export interface PostAskInput {
  dollarAddress: string;
  issuerAddress: string;
  quantity: number;
  pricePerTokenSats: number;
  expiresAt?: string;
  signature: string;
  tokenStandard: TokenStandard;
}

export interface PostBidInput {
  dollarAddress: string;
  bidderAddress: string;
  quantity: number;
  pricePerTokenSats: number;
  expiresAt?: string;
  signature: string;
  tokenStandard: TokenStandard;
}

export interface MatchResult {
  acceptedOrderId: string;
  trades: Trade[];
  remainingQuantity: number;
}

// ── Validation ──────────────────────────────────────────────────

function validateOrder(quantity: number, pricePerTokenSats: number) {
  if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isInteger(quantity)) {
    throw new Error('quantity must be a positive integer');
  }
  if (!Number.isFinite(pricePerTokenSats) || pricePerTokenSats <= 0 || !Number.isInteger(pricePerTokenSats)) {
    throw new Error('pricePerTokenSats must be a positive integer');
  }
}

// ── Public API ──────────────────────────────────────────────────

/**
 * Post an ask, then attempt to match against the best bids.
 * Returns the (possibly partially-filled) ask id and any trades created.
 */
export function postAsk(input: PostAskInput, db: Database.Database = getDb()): MatchResult {
  validateOrder(input.quantity, input.pricePerTokenSats);
  const id = randomUUID();
  const expiresUnix = input.expiresAt ? Math.floor(new Date(input.expiresAt).getTime() / 1000) : null;

  db.prepare(`
    INSERT INTO orderbook_asks
      (id, dollar_address, issuer_address, quantity, price_per_token_sats,
       expires_at, signature, status, filled_quantity, token_standard)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'open', 0, ?)
  `).run(
    id,
    input.dollarAddress,
    input.issuerAddress,
    input.quantity,
    input.pricePerTokenSats,
    expiresUnix,
    input.signature,
    input.tokenStandard,
  );

  const trades = matchAfterAsk(id, db);
  const remaining = remainingForAsk(id, db);

  return { acceptedOrderId: id, trades, remainingQuantity: remaining };
}

/**
 * Post a bid, then attempt to match against the best asks.
 */
export function postBid(input: PostBidInput, db: Database.Database = getDb()): MatchResult {
  validateOrder(input.quantity, input.pricePerTokenSats);
  const id = randomUUID();
  const expiresUnix = input.expiresAt ? Math.floor(new Date(input.expiresAt).getTime() / 1000) : null;

  db.prepare(`
    INSERT INTO orderbook_bids
      (id, dollar_address, bidder_address, quantity, price_per_token_sats,
       expires_at, signature, status, filled_quantity, token_standard)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'open', 0, ?)
  `).run(
    id,
    input.dollarAddress,
    input.bidderAddress,
    input.quantity,
    input.pricePerTokenSats,
    expiresUnix,
    input.signature,
    input.tokenStandard,
  );

  const trades = matchAfterBid(id, db);
  const remaining = remainingForBid(id, db);

  return { acceptedOrderId: id, trades, remainingQuantity: remaining };
}

export function cancelAsk(id: string, db: Database.Database = getDb()): boolean {
  const r = db.prepare(`UPDATE orderbook_asks SET status = 'cancelled' WHERE id = ? AND status = 'open'`).run(id);
  return r.changes > 0;
}

export function cancelBid(id: string, db: Database.Database = getDb()): boolean {
  const r = db.prepare(`UPDATE orderbook_bids SET status = 'cancelled' WHERE id = ? AND status = 'open'`).run(id);
  return r.changes > 0;
}

/**
 * Read the full order book for a content address — open asks and bids,
 * sorted for display. Plus the most recent trade, if any.
 */
export function getOrderBook(dollarAddress: string, db: Database.Database = getDb()): {
  dollarAddress: string;
  asks: Ask[];
  bids: Bid[];
  lastTrade?: Trade;
} {
  const askRows = db.prepare(`
    SELECT * FROM orderbook_asks
    WHERE dollar_address = ? AND status = 'open'
    ORDER BY price_per_token_sats ASC, posted_at ASC
  `).all(dollarAddress) as AskRow[];

  const bidRows = db.prepare(`
    SELECT * FROM orderbook_bids
    WHERE dollar_address = ? AND status = 'open'
    ORDER BY price_per_token_sats DESC, posted_at ASC
  `).all(dollarAddress) as BidRow[];

  const lastTradeRow = db.prepare(`
    SELECT * FROM orderbook_trades
    WHERE dollar_address = ?
    ORDER BY executed_at DESC LIMIT 1
  `).get(dollarAddress) as TradeRow | undefined;

  return {
    dollarAddress,
    asks: askRows.map(rowToAsk),
    bids: bidRows.map(rowToBid),
    ...(lastTradeRow && { lastTrade: rowToTrade(lastTradeRow) }),
  };
}

export function getTrades(dollarAddress: string, limit = 50, db: Database.Database = getDb()): Trade[] {
  const rows = db.prepare(`
    SELECT * FROM orderbook_trades
    WHERE dollar_address = ?
    ORDER BY executed_at DESC
    LIMIT ?
  `).all(dollarAddress, limit) as TradeRow[];
  return rows.map(rowToTrade);
}

// ── Matching engine ─────────────────────────────────────────────
//
// On a new ask: walk best (highest-price) open bids; while bid.price >= ask.price,
// match at the resting (older) order's price, decrement quantities, emit a trade.
// On a new bid: walk best (lowest-price) open asks; while ask.price <= bid.price,
// match at the resting price.

function remainingForAsk(askId: string, db: Database.Database): number {
  const r = db.prepare(`SELECT quantity, filled_quantity, status FROM orderbook_asks WHERE id = ?`).get(askId) as
    | { quantity: number; filled_quantity: number; status: string } | undefined;
  if (!r || r.status !== 'open') return 0;
  return r.quantity - r.filled_quantity;
}

function remainingForBid(bidId: string, db: Database.Database): number {
  const r = db.prepare(`SELECT quantity, filled_quantity, status FROM orderbook_bids WHERE id = ?`).get(bidId) as
    | { quantity: number; filled_quantity: number; status: string } | undefined;
  if (!r || r.status !== 'open') return 0;
  return r.quantity - r.filled_quantity;
}

function matchAfterAsk(askId: string, db: Database.Database): Trade[] {
  const trades: Trade[] = [];

  const tx = db.transaction(() => {
    while (true) {
      const ask = db.prepare(`SELECT * FROM orderbook_asks WHERE id = ?`).get(askId) as AskRow | undefined;
      if (!ask || ask.status !== 'open') break;
      const askRemaining = ask.quantity - ask.filled_quantity;
      if (askRemaining <= 0) break;

      const bestBid = db.prepare(`
        SELECT * FROM orderbook_bids
        WHERE dollar_address = ?
          AND status = 'open'
          AND token_standard = ?
          AND price_per_token_sats >= ?
          AND bidder_address != ?
        ORDER BY price_per_token_sats DESC, posted_at ASC
        LIMIT 1
      `).get(
        ask.dollar_address,
        ask.token_standard,
        ask.price_per_token_sats,
        ask.issuer_address,
      ) as BidRow | undefined;

      if (!bestBid) break;
      const bidRemaining = bestBid.quantity - bestBid.filled_quantity;
      if (bidRemaining <= 0) break;

      const matchedQty = Math.min(askRemaining, bidRemaining);
      // Resting order is the bid (it was there first); execute at bid's price.
      const executionPrice = bestBid.price_per_token_sats;

      const tradeId = randomUUID();
      db.prepare(`
        INSERT INTO orderbook_trades
          (id, dollar_address, ask_id, bid_id, quantity, price_per_token_sats,
           buyer_address, seller_address, status, token_standard)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
      `).run(
        tradeId,
        ask.dollar_address,
        ask.id,
        bestBid.id,
        matchedQty,
        executionPrice,
        bestBid.bidder_address,
        ask.issuer_address,
        ask.token_standard,
      );

      // Update both orders
      db.prepare(`UPDATE orderbook_asks SET filled_quantity = filled_quantity + ?,
        status = CASE WHEN filled_quantity + ? >= quantity THEN 'filled' ELSE status END
        WHERE id = ?`).run(matchedQty, matchedQty, ask.id);
      db.prepare(`UPDATE orderbook_bids SET filled_quantity = filled_quantity + ?,
        status = CASE WHEN filled_quantity + ? >= quantity THEN 'filled' ELSE status END
        WHERE id = ?`).run(matchedQty, matchedQty, bestBid.id);

      const tradeRow = db.prepare(`SELECT * FROM orderbook_trades WHERE id = ?`).get(tradeId) as TradeRow;
      trades.push(rowToTrade(tradeRow));
    }
  });

  tx();
  return trades;
}

function matchAfterBid(bidId: string, db: Database.Database): Trade[] {
  const trades: Trade[] = [];

  const tx = db.transaction(() => {
    while (true) {
      const bid = db.prepare(`SELECT * FROM orderbook_bids WHERE id = ?`).get(bidId) as BidRow | undefined;
      if (!bid || bid.status !== 'open') break;
      const bidRemaining = bid.quantity - bid.filled_quantity;
      if (bidRemaining <= 0) break;

      const bestAsk = db.prepare(`
        SELECT * FROM orderbook_asks
        WHERE dollar_address = ?
          AND status = 'open'
          AND token_standard = ?
          AND price_per_token_sats <= ?
          AND issuer_address != ?
        ORDER BY price_per_token_sats ASC, posted_at ASC
        LIMIT 1
      `).get(
        bid.dollar_address,
        bid.token_standard,
        bid.price_per_token_sats,
        bid.bidder_address,
      ) as AskRow | undefined;

      if (!bestAsk) break;
      const askRemaining = bestAsk.quantity - bestAsk.filled_quantity;
      if (askRemaining <= 0) break;

      const matchedQty = Math.min(bidRemaining, askRemaining);
      // Resting order is the ask; execute at ask's price.
      const executionPrice = bestAsk.price_per_token_sats;

      const tradeId = randomUUID();
      db.prepare(`
        INSERT INTO orderbook_trades
          (id, dollar_address, ask_id, bid_id, quantity, price_per_token_sats,
           buyer_address, seller_address, status, token_standard)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
      `).run(
        tradeId,
        bid.dollar_address,
        bestAsk.id,
        bid.id,
        matchedQty,
        executionPrice,
        bid.bidder_address,
        bestAsk.issuer_address,
        bid.token_standard,
      );

      db.prepare(`UPDATE orderbook_asks SET filled_quantity = filled_quantity + ?,
        status = CASE WHEN filled_quantity + ? >= quantity THEN 'filled' ELSE status END
        WHERE id = ?`).run(matchedQty, matchedQty, bestAsk.id);
      db.prepare(`UPDATE orderbook_bids SET filled_quantity = filled_quantity + ?,
        status = CASE WHEN filled_quantity + ? >= quantity THEN 'filled' ELSE status END
        WHERE id = ?`).run(matchedQty, matchedQty, bid.id);

      const tradeRow = db.prepare(`SELECT * FROM orderbook_trades WHERE id = ?`).get(tradeId) as TradeRow;
      trades.push(rowToTrade(tradeRow));
    }
  });

  tx();
  return trades;
}

// ── Settlement adapter (stub) ───────────────────────────────────
//
// After matching, trades are 'pending'. A settlement worker (per token
// standard) picks them up and performs the actual on-chain transfer:
//   BSV21:  inscribe transfer (existing 1Sat pattern)
//   BTMS:   call @bsv/btms send
// Implementation lives outside this file; this is the queue-style API.

export function getPendingTrades(db: Database.Database = getDb()): Trade[] {
  const rows = db.prepare(`SELECT * FROM orderbook_trades WHERE status = 'pending' ORDER BY executed_at ASC`).all() as TradeRow[];
  return rows.map(rowToTrade);
}

export function markTradeSettled(tradeId: string, settlementTx: string, db: Database.Database = getDb()): void {
  db.prepare(`UPDATE orderbook_trades SET status = 'settled', settlement_tx = ? WHERE id = ?`).run(settlementTx, tradeId);
}

export function markTradeFailed(tradeId: string, error: string, db: Database.Database = getDb()): void {
  db.prepare(`UPDATE orderbook_trades SET status = 'failed', settlement_error = ? WHERE id = ?`).run(error, tradeId);
}
