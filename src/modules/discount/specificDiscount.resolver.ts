import { GraphQLContext } from '../index';
import { Money } from '../../utils/money';

export const specificDiscountResolvers = {
  SpecificDiscount: {
    handle: (parent: any) => parent.handle || null,
    id: (parent: any) => {
      // Rails: if object.instance_of?(::Hash) then object['id'] else object.uuid
      if (typeof parent === 'object' && parent !== null && !parent.uuid) {
        return parent.id || null;
      }
      return parent.uuid || parent.id || null;
    },
    image: (parent: any) => parent.image || parent.imageUrl || null,
    price: (parent: any) => {
      if (parent.priceCents) {
        return Money.fromCents(parent.priceCents);
      }
      return null;
    },
    shopify_id: (parent: any) => parent.shopifyId || parent.shopify_id || null,
    sub_products: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: All variants associated with the product OR all products associated with the collection
      // TODO: Implement based on product type
      return [];
    },
    title: (parent: any) => parent.title || null,
    type: (parent: any) => {
      // Rails: Types::EnumTypes::CampaignSpecificDiscountTypeEnum
      // Values: 'ShopifyCollection', 'ShopifyProduct'
      if (parent.productType === 'SHOPIFY_COLLECTION' || parent.productType === 'COLLECTION') {
        return 'SHOPIFY_COLLECTION';
      }
      if (parent.productType === 'SHOPIFY_PRODUCT' || parent.productType === 'PRODUCT') {
        return 'SHOPIFY_PRODUCT';
      }
      return null;
    },
  },
};

