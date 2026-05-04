/**
 * POST /api/orderbook/cancel
 *
 * Cancel an open ask or bid. Body: { kind: 'ask' | 'bid', id, signature }.
 * Returns success only if the order was open and is now cancelled.
 *
 * The signature is the order owner's authorization to cancel; verification
 * against the order's original signing pubkey happens in the settlement
 * layer. This route currently records the cancel; cryptographic verification
 * of the cancel signature is a TODO before going to public production.
 */
import { NextRequest, NextResponse } from 'next/server';
import { cancelAsk, cancelBid } from '@b0ase/path402-core';

interface CancelBody {
    kind: 'ask' | 'bid';
    id: string;
    signature: string;
}

export async function POST(request: NextRequest) {
    try {
        const body: CancelBody = await request.json();

        if (!body.kind || !body.id || !body.signature) {
            return NextResponse.json(
                { error: 'Missing required fields: kind, id, signature' },
                { status: 400 }
            );
        }
        if (body.kind !== 'ask' && body.kind !== 'bid') {
            return NextResponse.json(
                { error: 'kind must be "ask" or "bid"' },
                { status: 400 }
            );
        }

        const cancelled = body.kind === 'ask' ? cancelAsk(body.id) : cancelBid(body.id);

        if (!cancelled) {
            return NextResponse.json(
                { error: 'Order not found, already filled, or already cancelled' },
                { status: 404 }
            );
        }

        return NextResponse.json({ success: true, kind: body.kind, id: body.id });
    } catch (error: any) {
        console.error('[Orderbook/cancel] Error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to cancel order' },
            { status: 500 }
        );
    }
}
