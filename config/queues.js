"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveQueueKey = exports.queueCatalog = exports.QueueName = void 0;
var QueueName;
(function (QueueName) {
    QueueName["ShopifyHistoricalOrders"] = "shopify.historicalOrders";
    QueueName["ShopifyProductUpdate"] = "shopify.productUpdate";
    QueueName["MarketingSyncToKlaviyo"] = "marketing.syncToKlaviyo";
    QueueName["Test"] = "test.basic";
})(QueueName || (exports.QueueName = QueueName = {}));
exports.queueCatalog = [
    { name: QueueName.ShopifyHistoricalOrders, concurrency: 3 },
    { name: QueueName.ShopifyProductUpdate, concurrency: 5 },
    { name: QueueName.MarketingSyncToKlaviyo, concurrency: 2 },
    { name: QueueName.Test, concurrency: 1 }
];
const resolveQueueKey = (queueName, prefix) => `${prefix}:${queueName}`;
exports.resolveQueueKey = resolveQueueKey;
//# sourceMappingURL=queues.js.map