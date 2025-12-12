export const discountCombinesWithResolvers = {
  DiscountCombinesWith: {
    order_discounts: (parent: any) => parent.order_discounts ?? false,
    product_discounts: (parent: any) => parent.product_discounts ?? false,
    shipping_discounts: (parent: any) => parent.shipping_discounts ?? true,
  },
};

