import { ObjectType, Field } from '@nestjs/graphql';
import { nestedFieldComplexity } from 'src/helpers/complexity/field.estimators';
import { TransactionModel } from 'src/models/transaction.model';
import { PairModel } from 'src/modules/pair/models/pair.model';
import { ParallelRouteSwap } from './smart.router.types';
import {
    XoxnoAggregatorModel,
    XoxnoQuoteResponse,
} from './xoxno.aggregator.model';

@ObjectType()
export class SwapRouteModel {
    @Field()
    swapType: SWAP_TYPE;

    @Field()
    tokenInID: string;

    @Field()
    tokenOutID: string;

    @Field()
    tokenInExchangeRate: string;

    @Field()
    tokenOutExchangeRate: string;

    @Field()
    tokenInExchangeRateDenom: string;

    @Field()
    tokenOutExchangeRateDenom: string;

    @Field()
    tokenInPriceUSD: string;

    @Field()
    tokenOutPriceUSD: string;

    @Field({ nullable: true })
    amountIn: string;

    @Field({ nullable: true })
    amountOut: string;

    @Field(() => [String])
    intermediaryAmounts: string[];

    @Field(() => [String])
    tokenRoute: string[];

    @Field(() => [String])
    fees: string[];

    @Field(() => [String])
    pricesImpact: string[];

    @Field()
    maxPriceDeviationPercent: number;

    @Field({ nullable: true })
    tokensPriceDeviationPercent: number;

    @Field(() => [PairModel], { complexity: nestedFieldComplexity })
    pairs: PairModel[];

    @Field()
    tolerance: number;

    constructor(init?: Partial<SwapRouteModel>) {
        Object.assign(this, init);
    }
}

@ObjectType()
export class SmartSwapModel {
    @Field()
    amountOut: string;

    @Field()
    tokenInExchangeRate: string;

    @Field()
    tokenOutExchangeRate: string;

    @Field()
    tokenInExchangeRateDenom: string;

    @Field()
    tokenOutExchangeRateDenom: string;

    @Field({ nullable: true })
    tokensPriceDeviationPercent: number;

    @Field(() => [SmartSwapRoute])
    routes: SmartSwapRoute[];

    @Field(() => Number)
    feePercentage: number;

    @Field()
    feeAmount: string;

    constructor(init?: Partial<SmartSwapModel>) {
        Object.assign(this, init);
    }
}

@ObjectType()
export class SmartSwapRoute {
    @Field(() => [String])
    intermediaryAmounts: string[];

    @Field(() => [String])
    tokenRoute: string[];

    @Field(() => [String])
    fees: string[];

    @Field(() => [String])
    pricesImpact: string[];

    @Field(() => [PairModel], { complexity: nestedFieldComplexity })
    pairs: PairModel[];

    constructor(init?: Partial<SmartSwapRoute>) {
        Object.assign(this, init);
    }
}

@ObjectType()
export class AutoRouteModel extends SwapRouteModel {
    @Field(() => [TransactionModel], { nullable: true })
    transactions: TransactionModel[];

    @Field(() => [TransactionModel], { nullable: true })
    noAuthTransactions: TransactionModel[];

    parallelRouteSwap?: ParallelRouteSwap;

    @Field(() => SmartSwapModel, {
        nullable: true,
    })
    smartSwap?: SmartSwapModel;

    /**
     * XOXNO Aggregator quote - provides cross-DEX routing.
     * When present and has better output than smartSwap/single route,
     * this should be used for the transaction.
     */
    @Field(() => XoxnoAggregatorModel, {
        nullable: true,
    })
    xoxnoAggregator?: XoxnoAggregatorModel;

    /**
     * Internal: Raw XOXNO quote response for transaction generation.
     * Not exposed via GraphQL.
     */
    xoxnoQuoteResponse?: XoxnoQuoteResponse;

    constructor(init?: Partial<AutoRouteModel>) {
        super(init);
        Object.assign(this, init);
    }
}

export enum SWAP_TYPE {
    fixedInput = 0,
    fixedOutput = 1,
}
