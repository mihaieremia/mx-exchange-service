import { Inject, Injectable } from '@nestjs/common';
import axios from 'axios';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import { ApiConfigService } from 'src/helpers/api.config.service';
import { PendingExecutor } from 'src/utils/pending.executor';
import {
    XoxnoQuoteRequest,
    XoxnoQuoteResponse,
} from '../models/xoxno.aggregator.model';
import { RemoteConfigGetterService } from 'src/modules/remote-config/remote-config.getter.service';

@Injectable()
export class XoxnoAggregatorService {
    private readonly BASE_URL: string;
    private readonly quoteExecutor: PendingExecutor<string, XoxnoQuoteResponse>;

    constructor(
        private readonly apiConfigService: ApiConfigService,
        private readonly remoteConfigGetterService: RemoteConfigGetterService,
        @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger,
    ) {
        this.BASE_URL = this.apiConfigService.getXoxnoAggregatorUrl();

        this.quoteExecutor = new PendingExecutor(
            async (url: string): Promise<XoxnoQuoteResponse> => {
                try {
                    const result = await axios.get<XoxnoQuoteResponse>(url, {
                        timeout: 5000,
                    });
                    return result.data;
                } catch (error: any) {
                    const customError = {
                        method: 'GET',
                        url,
                        response: error.response?.data,
                        status: error.response?.status,
                        message: error.message,
                        name: error.name,
                    };
                    throw customError;
                }
            },
        );
    }

    async getQuote(
        request: XoxnoQuoteRequest,
    ): Promise<XoxnoQuoteResponse | undefined> {
        try {
            const url = await this.buildQuoteUrl(request);
            return await this.quoteExecutor.execute(url);
        } catch (error) {
            this.logger.error(
                `${XoxnoAggregatorService.name}: getQuote`,
                error,
            );
            return undefined;
        }
    }

    async getQuoteWithTransaction(
        request: XoxnoQuoteRequest & { sender: string },
    ): Promise<XoxnoQuoteResponse | undefined> {
        return this.getQuote(request);
    }

    private async buildQuoteUrl(request: XoxnoQuoteRequest): Promise<string> {
        const params = new URLSearchParams();

        params.append('from', request.from);
        params.append('to', request.to);
        params.append('slippage', request.tolerance.toString());
        params.append('includePaths', 'true');

        if (request.amountIn) {
            params.append('amountIn', request.amountIn);
        } else if (request.amountOut) {
            params.append('amountOut', request.amountOut);
        }

        if (request.sender) {
            params.append('sender', request.sender);
        }

        const referralId =
            await this.remoteConfigGetterService.getXoxnoAggregatorReferralId();
        if (referralId > 0) {
            params.append('referralId', referralId.toString());
        }

        return `${this.BASE_URL}/api/v1/quote?${params.toString()}`;
    }
}
