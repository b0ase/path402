/**
 * POST /api/orderbook/ask
 *
 * Holder posts an offer to sell tokens for content `dollarAddress`.
 * Path402 records the ask, then attempts to match against any open bids
 * whose price >= the new ask's price (best-priced bid wins, FIFO on ties).
 * Returns the ask id and any trades created.
 *
 * Path402 imposes nothing on price; that's the issuer/seller's decision.
 * Settlement of resulting trades happens out-of-band via the settlement
 * worker (BSV21 inscription transfer or BTMS send, by token standard).
 */
import { NextRequest, NextResponse } from 'next/server';
import { postAsk, TokenStandard } from '@b0ase/path402-core';

interface AskBody {
    dollarAddress: string;
    issuerAddress: string;
    quantity: number;
    pricePerTokenSats: number;
    expiresAt?: string;
    signature: string;
    tokenStandard?: TokenStandard;
}

export async function POST(request: NextRequest) {
    try {
        const body: AskBody = await request.json();

        if (!body.dollarAddress || !body.issuerAddress || !body.signature) {
            return NextResponse.json(
                { error: 'Missing required fields: dollarAddress, issuerAddress, signature' },
                { status: 400 }
            );
        }

        const result = postAsk({
            dollarAddress: body.dollarAddress,
            issuerAddress: body.issuerAddress,
            quantity: body.quantity,
            pricePerTokenSats: body.pricePerTokenSats,
            ...(body.expiresAt && { expiresAt: body.expiresAt }),
            signature: body.signature,
            tokenStandard: body.tokenStandard ?? TokenStandard.BSV21,
        });

        return NextResponse.json({
            success: true,
            askId: result.acceptedOrderId,
            trades: result.trades,
            remainingQuantity: result.remainingQuantity,
        });
    } catch (error: any) {
        console.error('[Orderbook/ask] Error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to post ask' },
            { status: 500 }
        );
    }
}
