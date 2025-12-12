export const discountMinimumPurchaseRequirementsResolvers = {
  DiscountMinimumPurchaseRequirements: {
    minimum_purchase_amount_cents: (parent: any) => parent.minimum_purchase_amount_cents ?? null,
    minimum_quantity_of_items: (parent: any) => parent.minimum_quantity_of_items ?? null,
  },
};

