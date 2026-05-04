/**
 * GET /api/orderbook/trades?dollarAddress=...&limit=50
 *
 * Read recent executed trades for a content address.
 */
import { NextRequest, NextResponse } from 'next/server';
import { getTrades } from '@b0ase/path402-core';

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const dollarAddress = searchParams.get('dollarAddress');
        const limit = Number(searchParams.get('limit') ?? '50');

        if (!dollarAddress) {
            return NextResponse.json(
                { error: 'Missing required query param: dollarAddress' },
                { status: 400 }
            );
        }

        const trades = getTrades(dollarAddress, Math.min(Math.max(limit, 1), 500));
        return NextResponse.json({ trades });
    } catch (error: any) {
        console.error('[Orderbook/trades] Error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to read trades' },
            { status: 500 }
        );
    }
}
