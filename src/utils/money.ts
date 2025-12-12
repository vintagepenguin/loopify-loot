/**
 * Money utility class to handle currency amounts
 * Mirrors Rails Money class behavior
 */
export class Money {
  private _cents: number;
  private _currency: string;

  constructor(cents: number, currency: string = 'USD') {
    this._cents = Math.round(cents);
    this._currency = currency;
  }

  static fromCents(cents: number, currency: string = 'USD'): Money {
    return new Money(cents, currency);
  }

  /**
   * Create Money from amount (dollars)
   * Mirrors Rails: Money.from_amount
   */
  static fromAmount(amount: number, currency: string = 'USD'): Money {
    return new Money(Math.round(amount * 100), currency);
  }

  /**
   * Get cents (public accessor)
   */
  get cents(): number {
    return this._cents;
  }

  /**
   * Get amount (dollars)
   */
  get amount(): number {
    return this._cents / 100;
  }

  /**
   * Get currency
   */
  get currency(): string {
    return this._currency;
  }

  getCents(): number {
    return this._cents;
  }

  getCurrency(): string {
    return this._currency;
  }

  /**
   * Format money as string (e.g., "$10.00")
   */
  format(): string {
    const dollars = this._cents / 100;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: this._currency,
    }).format(dollars);
  }

  /**
   * Convert to float (dollars)
   */
  toFloat(): number {
    return this._cents / 100;
  }

  /**
   * Convert to string representation
   */
  toString(): string {
    return this.format();
  }

  /**
   * Add another Money amount
   */
  add(other: Money): Money {
    if (this._currency !== other._currency) {
      throw new Error('Cannot add money with different currencies');
    }
    return new Money(this._cents + other._cents, this._currency);
  }

  /**
   * Subtract another Money amount
   */
  subtract(other: Money): Money {
    if (this._currency !== other._currency) {
      throw new Error('Cannot subtract money with different currencies');
    }
    return new Money(this._cents - other._cents, this._currency);
  }

  /**
   * Multiply by a number
   */
  multiply(factor: number): Money {
    return new Money(this._cents * factor, this._currency);
  }

  /**
   * Divide by a number
   */
  divide(divisor: number): Money {
    return new Money(this._cents / divisor, this._currency);
  }
}

