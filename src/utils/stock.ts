import { CartItem, Product } from '../types';

export function getProductStockLimit(product?: Product): number | null {
  if (!product) return null;
  if (product.inStock === false || product.stockStatus === 'out_of_stock') {
    return 0;
  }
  if (typeof product.stock === 'number' && !Number.isNaN(product.stock)) {
    return Math.max(0, Math.floor(product.stock));
  }
  return null;
}

export function getProductQtyInCart(items: CartItem[], productId: string): number {
  return items.reduce(
    (sum, item) => (item.productId === productId ? sum + Math.max(0, item.quantity) : sum),
    0
  );
}

export function getRemainingStockForProduct(
  items: CartItem[],
  product?: Product
): {
  stockLimit: number | null;
  inBag: number;
  remaining: number | null;
  isOutOfStock: boolean;
  isMaxedInBag: boolean;
} {
  const stockLimit = getProductStockLimit(product);
  const inBag = product ? getProductQtyInCart(items, product.id) : 0;

  if (stockLimit === null) {
    return {
      stockLimit: null,
      inBag,
      remaining: null,
      isOutOfStock: false,
      isMaxedInBag: false,
    };
  }

  const remaining = Math.max(0, stockLimit - inBag);
  return {
    stockLimit,
    inBag,
    remaining,
    isOutOfStock: stockLimit <= 0,
    isMaxedInBag: stockLimit > 0 && remaining === 0,
  };
}
