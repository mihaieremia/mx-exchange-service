import { ObjectType, Field } from '@nestjs/graphql';
import { TransactionModel } from 'src/models/transaction.model';
import { PairModel } from 'src/modules/pair/models/pair.model';
import { nestedFieldComplexity } from 'src/helpers/complexity/field.estimators';

// ============================================================================
// API Request/Response Types (internal use)
// ============================================================================

export interface XoxnoQuoteRequest {
    from: string;
    to: string;
    amountIn?: string;
    amountOut?: string;
    tolerance: number;
    sender?: string;
}

export interface XoxnoSwapStep {
    dex: string;
    address: string;
    from: string;
    to: string;
    amountIn: string;
    amountOut: string;
    amountInShort: number;
    amountOutShort: number;
}

export interface XoxnoPath {
    amountIn: string;
    amountOut: string;
    amountInShort: number;
    amountOutShort: number;
    splitPpm: number;
    swaps: XoxnoSwapStep[];
}

export interface XoxnoTransactionData {
    sender: string;
    receiver: string;
    value: string;
    nonce: number;
    data: string;
    gasLimit: number;
    gasPrice: number;
    chainId: string;
    version: number;
}

export interface XoxnoQuoteResponse {
    from: string;
    to: string;
    amountIn: string;
    amountOut: string;
    amountInShort: number;
    amountOutShort: number;
    amountOutMin: string;
    amountOutMinShort: number;
    amountInUsd: number;
    amountOutUsd: number;
    amountOutMinUsd: number;
    slippage: number;
    priceImpact: number;
    rate: number;
    rateInverse: number;
    paths?: XoxnoPath[];
    txData?: string;
    transaction?: XoxnoTransactionData;
}

// ============================================================================
// GraphQL Models (exposed via API)
// ============================================================================

@ObjectType()
export class XoxnoSwapStepModel {
    @Field()
    dex: string;

    @Field()
    address: string;

    @Field()
    from: string;

    @Field()
    to: string;

    @Field()
    amountIn: string;

    @Field()
    amountOut: string;

    constructor(init?: Partial<XoxnoSwapStepModel>) {
        Object.assign(this, init);
    }
}

@ObjectType()
export class XoxnoRouteModel {
    @Field()
    amountIn: string;

    @Field()
    amountOut: string;

    @Field()
    splitPercentage: number;

    @Field(() => [XoxnoSwapStepModel])
    swaps: XoxnoSwapStepModel[];

    /**
     * Token route derived from swaps - compatible with SmartSwapRoute.tokenRoute
     */
    @Field(() => [String])
    tokenRoute: string[];

    /**
     * Intermediary amounts derived from swaps - compatible with SmartSwapRoute.intermediaryAmounts
     */
    @Field(() => [String])
    intermediaryAmounts: string[];

    /**
     * Pairs for each swap step - compatible with SmartSwapRoute.pairs
     * Populated from swap addresses when available
     */
    @Field(() => [PairModel], {
        nullable: true,
        complexity: nestedFieldComplexity,
    })
    pairs?: PairModel[];

    /**
     * Fees for each swap - compatible with SmartSwapRoute.fees
     */
    @Field(() => [String], { nullable: true })
    fees?: string[];

    /**
     * Price impact for each swap - compatible with SmartSwapRoute.pricesImpact
     */
    @Field(() => [String], { nullable: true })
    pricesImpact?: string[];

    constructor(init?: Partial<XoxnoRouteModel>) {
        Object.assign(this, init);
    }
}

@ObjectType()
export class XoxnoAggregatorModel {
    @Field()
    amountIn: string;

    @Field()
    amountOut: string;

    @Field()
    amountOutMin: string;

    @Field()
    priceImpact: number;

    @Field()
    rate: number;

    /**
     * Routes - renamed from paths for UI compatibility with SmartSwapModel
     */
    @Field(() => [XoxnoRouteModel], { nullable: true })
    routes?: XoxnoRouteModel[];

    @Field({ nullable: true })
    warning?: string;

    constructor(init?: Partial<XoxnoAggregatorModel>) {
        Object.assign(this, init);
    }

    /**
     * Create XoxnoAggregatorModel from quote response.
     * @param response - XOXNO API quote response
     * @param allPairs - Optional array of all available pairs to match swap addresses
     * @param getFeesDenom - Optional function to calculate fees (from auto-router service)
     * @param getPriceImpactPercents - Optional function to calculate price impacts (from auto-router service)
     */
    static fromQuoteResponse(
        response: XoxnoQuoteResponse,
        allPairs?: PairModel[],
        getFeesDenom?: (
            intermediaryAmounts: string[],
            tokenRoute: string[],
            pairs: PairModel[],
        ) => string[],
        getPriceImpactPercents?: (
            intermediaryAmounts: string[],
            tokenRoute: string[],
            pairs: PairModel[],
        ) => string[],
    ): XoxnoAggregatorModel {
        return new XoxnoAggregatorModel({
            amountIn: response.amountIn,
            amountOut: response.amountOut,
            amountOutMin: response.amountOutMin,
            priceImpact: response.priceImpact,
            rate: response.rate,
            routes: response.paths?.map((path) => {
                const swaps = path.swaps.map(
                    (swap) =>
                        new XoxnoSwapStepModel({
                            dex: swap.dex,
                            address: swap.address,
                            from: swap.from,
                            to: swap.to,
                            amountIn: swap.amountIn,
                            amountOut: swap.amountOut,
                        }),
                );

                // Build tokenRoute from swaps: [first.from, ...each.to]
                const tokenRoute =
                    swaps.length > 0
                        ? [swaps[0].from, ...swaps.map((s) => s.to)]
                        : [];

                // Build intermediaryAmounts: [first.amountIn, ...each.amountOut]
                const intermediaryAmounts =
                    swaps.length > 0
                        ? [swaps[0].amountIn, ...swaps.map((s) => s.amountOut)]
                        : [];

                // Match swap addresses to pairs (only xExchange pairs will match)
                const routePairs: PairModel[] = [];
                if (allPairs) {
                    for (const swap of swaps) {
                        const matchedPair = allPairs.find(
                            (p) => p.address === swap.address,
                        );
                        if (matchedPair) {
                            routePairs.push(matchedPair);
                        }
                    }
                }

                // Calculate fees and price impacts if pairs and functions available
                let fees: string[] | undefined;
                let pricesImpact: string[] | undefined;

                if (
                    routePairs.length > 0 &&
                    routePairs.length === swaps.length
                ) {
                    if (getFeesDenom) {
                        fees = getFeesDenom(
                            intermediaryAmounts,
                            tokenRoute,
                            routePairs,
                        );
                    }
                    if (getPriceImpactPercents) {
                        pricesImpact = getPriceImpactPercents(
                            intermediaryAmounts,
                            tokenRoute,
                            routePairs,
                        );
                    }
                }

                return new XoxnoRouteModel({
                    amountIn: path.amountIn,
                    amountOut: path.amountOut,
                    splitPercentage: path.splitPpm / 10000,
                    swaps,
                    tokenRoute,
                    intermediaryAmounts,
                    pairs: routePairs.length > 0 ? routePairs : undefined,
                    fees,
                    pricesImpact,
                });
            }),
        });
    }
}

export function xoxnoTransactionToModel(
    txData: XoxnoTransactionData,
): TransactionModel {
    return new TransactionModel({
        nonce: txData.nonce,
        value: txData.value,
        sender: txData.sender,
        receiver: txData.receiver,
        gasPrice: txData.gasPrice,
        gasLimit: txData.gasLimit,
        data: txData.data,
        chainID: txData.chainId,
        version: txData.version,
    });
}
