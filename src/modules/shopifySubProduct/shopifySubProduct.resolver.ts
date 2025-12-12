import { GraphQLContext } from '../index';
import { Money } from '../../utils/money';

export const shopifySubProductResolvers = {
  ShopifySubProduct: {
    id: (parent: any) => parent.uuid || parent.id,
    image: (parent: any) => parent.image || null,
    price: (parent: any) => {
      if (parent.priceCents) {
        return Money.fromCents(parent.priceCents);
      }
      return null;
    },
    title: (parent: any) => parent.title || null,
    variant_id: (parent: any) => parent.variantId || parent.variant_id || null,
  },
};

