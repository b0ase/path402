/**
 * GET /api/orderbook/book?dollarAddress=...
 *
 * Read the current order book for a content address.
 * Returns sorted asks (ascending price) and bids (descending price),
 * plus the most recent trade if any.
 */
import { NextRequest, NextResponse } from 'next/server';
import { getOrderBook } from '@b0ase/path402-core';

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const dollarAddress = searchParams.get('dollarAddress');

        if (!dollarAddress) {
            return NextResponse.json(
                { error: 'Missing required query param: dollarAddress' },
                { status: 400 }
            );
        }

        const book = getOrderBook(dollarAddress);
        return NextResponse.json(book);
    } catch (error: any) {
        console.error('[Orderbook/book] Error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to read order book' },
            { status: 500 }
        );
    }
}
