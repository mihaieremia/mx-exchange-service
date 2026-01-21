import { Injectable } from '@nestjs/common';
import {
    XoxnoQuoteRequest,
    XoxnoQuoteResponse,
} from '../models/xoxno.aggregator.model';
import { XoxnoAggregatorService } from '../services/xoxno.aggregator.service';

@Injectable()
export class XoxnoAggregatorServiceMock {
    async getQuote(
        request: XoxnoQuoteRequest,
    ): Promise<XoxnoQuoteResponse | undefined> {
        return undefined;
    }

    async getQuoteWithTransaction(
        request: XoxnoQuoteRequest & { sender: string },
    ): Promise<XoxnoQuoteResponse | undefined> {
        return undefined;
    }
}

export const XoxnoAggregatorServiceProvider = {
    provide: XoxnoAggregatorService,
    useClass: XoxnoAggregatorServiceMock,
};
