export declare enum QueueName {
    ShopifyHistoricalOrders = "shopify.historicalOrders",
    ShopifyProductUpdate = "shopify.productUpdate",
    MarketingSyncToKlaviyo = "marketing.syncToKlaviyo",
    Test = "test.basic"
}
export type QueueOptions = {
    name: QueueName;
    concurrency: number;
};
export declare const queueCatalog: QueueOptions[];
export declare const resolveQueueKey: (queueName: QueueName, prefix: string) => string;
//# sourceMappingURL=queues.d.ts.map