/**
 * Errors raised when an order cannot be recorded (see UserOrdersService)
 */
export class OrderCreationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderCreationError';
  }
}

export class InsufficientStockError extends OrderCreationError {
  constructor(
    readonly productName: string,
    readonly requestedQuantity: number,
    readonly availableStock: number,
  ) {
    super(
      availableStock <= 0
        ? `Le stock de ${productName} est épuisé pour cette distribution.`
        : `Le stock de ${productName} n'est pas suffisant : ${requestedQuantity} demandé(s), ${availableStock} disponible(s).`,
    );
    this.name = 'InsufficientStockError';
  }
}
