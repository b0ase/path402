/**
 * POST /api/orderbook/bid
 *
 * ClawMiner (or any buyer) posts an offer to buy tokens. Matches against
 * the best-priced open ask whose price <= the new bid's price (FIFO on ties).
 */
import { NextRequest, NextResponse } from 'next/server';
import { postBid, TokenStandard } from '@b0ase/path402-core';

interface BidBody {
    dollarAddress: string;
    bidderAddress: string;
    quantity: number;
    pricePerTokenSats: number;
    expiresAt?: string;
    signature: string;
    tokenStandard?: TokenStandard;
}

export async function POST(request: NextRequest) {
    try {
        const body: BidBody = await request.json();

        if (!body.dollarAddress || !body.bidderAddress || !body.signature) {
            return NextResponse.json(
                { error: 'Missing required fields: dollarAddress, bidderAddress, signature' },
                { status: 400 }
            );
        }

        const result = postBid({
            dollarAddress: body.dollarAddress,
            bidderAddress: body.bidderAddress,
            quantity: body.quantity,
            pricePerTokenSats: body.pricePerTokenSats,
            ...(body.expiresAt && { expiresAt: body.expiresAt }),
            signature: body.signature,
            tokenStandard: body.tokenStandard ?? TokenStandard.BSV21,
        });

        return NextResponse.json({
            success: true,
            bidId: result.acceptedOrderId,
            trades: result.trades,
            remainingQuantity: result.remainingQuantity,
        });
    } catch (error: any) {
        console.error('[Orderbook/bid] Error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to post bid' },
            { status: 500 }
        );
    }
}
