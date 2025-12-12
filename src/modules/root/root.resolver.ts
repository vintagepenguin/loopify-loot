import { GraphQLContext } from '../index';

export const rootResolvers = {
  Query: {
    me: async (_parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: require_current_user! then context[:current_user]
      // TODO: Implement authentication check
      return null; // Placeholder
    },
    users: async (_parent: any, args: { ids?: string[] }, context: GraphQLContext) => {
      // Rails: User.where(uuid: ids)
      if (!args.ids || args.ids.length === 0) {
        return [];
      }
      return context.fastify.prisma.user.findMany({
        where: { uuid: { in: args.ids } },
      });
    },
    business_profile: async (_parent: any, args: { id?: string }, context: GraphQLContext) => {
      // Rails: BusinessProfile.find_by_uuid(id)
      if (!args.id) return null;
      return context.services.businessProfile.getByUuid(args.id);
    },
    business: async (_parent: any, args: { username: string }, context: GraphQLContext) => {
      // Rails: BusinessProfile.find_by_username(username)
      const businessProfile = await context.fastify.prisma.businessProfile.findFirst({
        where: { username: args.username },
      });
      if (!businessProfile) return null;
      return businessProfile;
    },
    app_config: async (_parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: AppConfigType.connection_type
      // TODO: Implement AppConfig
      return { id: 'app_config' }; // Placeholder
    },
    entity: async (_parent: any, args: { username: string }, context: GraphQLContext) => {
      // Rails: business_profile = BusinessProfile.find_by_username(username); { business_profile: }
      const businessProfile = await context.services.businessProfile.getByUsername(args.username);
      return { businessProfile };
    },
    business_profile_by_host: async (_parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: find_business_by_url(context[:host])
      // TODO: Get host from context/request
      const host = context.request?.headers?.host || '';
      // Rails: BusinessProfile.find_by(host: url) || ShopifyStore.find_by(shopify_domain: url)&.business_profile
      const businessProfile = await context.fastify.prisma.businessProfile.findFirst({
        where: { host },
      });
      if (businessProfile) {
        return businessProfile;
      }
      const shopifyStore = await context.fastify.prisma.shopifyStore.findFirst({
        where: { shopifyDomain: host },
        include: { businessProfile: true },
      });
      return shopifyStore?.businessProfile || null;
    },
    user_details_by_anon_uuid: async (
      _parent: any,
      args: { anon_uuid?: string; user_agent: string; user_identifier?: string },
      context: GraphQLContext
    ) => {
      // Rails: Sets context[:anon_uuid], context[:user_agent], context[:user_identifier]
      // TODO: Store in context if needed
      // Returns find_business_by_url(context[:host])
      const host = context.request?.headers?.host || '';
      const businessProfile = await context.fastify.prisma.businessProfile.findFirst({
        where: { host },
      });
      if (businessProfile) {
        return { id: 'anon_uuid_user_details' }; // Placeholder
      }
      return null;
    },
    segment_options: async (_parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: CustomerProfile.churn_buckets.each do |k, v| churn_bucket_options[k] = v.to_s end
      // TODO: Implement CustomerProfile.churn_buckets equivalent
      return { churn_bucket_options: {} }; // Placeholder
    },
    subscription_plans: async (_parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: SubscriptionPlan.where(is_usable: true, is_visible: true).order(monthly_cost_cents: :asc)
      // TODO: Implement SubscriptionPlan model/service
      return []; // Placeholder
    },
    html_fields: async (_parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: HtmlField.all
      // TODO: Implement HtmlField model/service
      return []; // Placeholder
    },
    customer_return_orders_by_email: async (
      _parent: any,
      args: { email: string },
      context: GraphQLContext
    ) => {
      // Rails: business_profile = find_business_by_url(context[:host])
      // return_start_window = business_profile.shopify_upsell_product.return_window.days.ago
      // Order.where(email:, created_at: return_start_window.., business_profile_id: business_profile.id)
      const host = context.request?.headers?.host || '';
      const businessProfile = await context.fastify.prisma.businessProfile.findFirst({
        where: { host },
        include: {
          shopifyStore: {
            include: {
              shopifyUpsellProduct: true,
            },
          },
        },
      });

      if (!businessProfile?.shopifyStore?.shopifyUpsellProduct) {
        return [];
      }

      const returnWindowDays = businessProfile.shopifyStore.shopifyUpsellProduct.returnWindow;
      const returnStartWindow = new Date();
      returnStartWindow.setDate(returnStartWindow.getDate() - returnWindowDays);

      return context.fastify.prisma.order.findMany({
        where: {
          email: args.email,
          createdAt: { gte: returnStartWindow },
          businessProfileId: businessProfile.id,
        },
      });
    },
  },
};

