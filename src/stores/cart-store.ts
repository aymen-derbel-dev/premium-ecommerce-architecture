"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export const MIN_CART_QUANTITY = 1;
export const MAX_CART_QUANTITY = 99;

export interface CartStoreItem {
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  sku: string;
  variantTitle: string;
  unitPriceMinor: number;
  currencyCode: string | null;
  quantity: number;
}

interface CartState {
  items: CartStoreItem[];
  addItem: (item: Omit<CartStoreItem, "quantity">, quantity?: number) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
}

export function isValidCartQuantity(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= MIN_CART_QUANTITY;
}

export function clampCartQuantity(quantity: number): number {
  return Math.min(MAX_CART_QUANTITY, Math.max(MIN_CART_QUANTITY, quantity));
}

export function sanitizePersistedCartItems(rawItems: unknown): CartStoreItem[] {
  if (!Array.isArray(rawItems)) return [];

  const sanitized: CartStoreItem[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Partial<CartStoreItem>;
    if (
      typeof item.variantId !== "string" ||
      !item.variantId ||
      typeof item.productId !== "string" ||
      !item.productId ||
      typeof item.productName !== "string" ||
      typeof item.productSlug !== "string" ||
      typeof item.sku !== "string" ||
      typeof item.variantTitle !== "string" ||
      typeof item.unitPriceMinor !== "number" ||
      !Number.isInteger(item.unitPriceMinor) ||
      item.unitPriceMinor < 0 ||
      !isValidCartQuantity(item.quantity)
    ) {
      continue;
    }

    sanitized.push({
      variantId: item.variantId,
      productId: item.productId,
      productName: item.productName,
      productSlug: item.productSlug,
      sku: item.sku,
      variantTitle: item.variantTitle,
      unitPriceMinor: item.unitPriceMinor,
      currencyCode: typeof item.currencyCode === "string" ? item.currencyCode : null,
      quantity: clampCartQuantity(item.quantity),
    });
  }

  return sanitized;
}

/**
 * Client-side cart UI store (persisted to browser localStorage).
 * SECURITY NOTE: All values stored here (including unitPriceMinor and quantity)
 * are UNTRUSTED UI DATA. Prompt 10 must recalculate all prices, discounts,
 * shipping, totals, and stock availability strictly on the server from DB records.
 */
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (item, quantity = 1) =>
        set((state) => {
          if (
            !isValidCartQuantity(quantity) ||
            typeof item.unitPriceMinor !== "number" ||
            !Number.isInteger(item.unitPriceMinor) ||
            item.unitPriceMinor < 0
          ) {
            return state;
          }

          const safeQty = clampCartQuantity(quantity);
          const existing = state.items.find((i) => i.variantId === item.variantId);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.variantId === item.variantId
                  ? { ...i, quantity: clampCartQuantity(i.quantity + safeQty) }
                  : i
              ),
            };
          }
          return {
            items: [...state.items, { ...item, quantity: safeQty }],
          };
        }),
      updateQuantity: (variantId, quantity) =>
        set((state) => {
          if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 0) {
            return state;
          }
          if (quantity === 0) {
            return { items: state.items.filter((i) => i.variantId !== variantId) };
          }
          const safeQty = clampCartQuantity(quantity);
          return {
            items: state.items.map((i) =>
              i.variantId === variantId ? { ...i, quantity: safeQty } : i
            ),
          };
        }),
      removeItem: (variantId) =>
        set((state) => ({
          items: state.items.filter((i) => i.variantId !== variantId),
        })),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: "storefront-cart-ui",
      merge: (persistedState, currentState) => {
        const raw = persistedState as { items?: unknown } | undefined;
        return {
          ...currentState,
          items: sanitizePersistedCartItems(raw?.items),
        };
      },
    }
  )
);
