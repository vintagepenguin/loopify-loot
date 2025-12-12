import { Money } from '../../utils/money';

export const moneyResolvers = {
  Money: {
    currency: (parent: Money) => {
      return { code: parent.getCurrency() };
    },
    cents: (parent: Money) => parent.getCents(),
    float: (parent: Money) => parent.toFloat(),
    formatted: (parent: Money) => parent.format(),
  },
};

