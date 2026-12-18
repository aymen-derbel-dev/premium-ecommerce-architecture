"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { StockStatus } from "@/features/products/types";

export interface WishlistStoreItem {
  productId: string;
  productName: string;
  productSlug: string;
  priceMinor: number;
  currencyCode: string | null;
  stockStatus: StockStatus;
}

interface WishlistState {
  items: WishlistStoreItem[];
  toggleItem: (item: WishlistStoreItem) => void;
  removeItem: (productId: string) => void;
  clearWishlist: () => void;
}

/**
 * Client-side wishlist UI store (persisted to browser localStorage).
 * Untrusted UI state only; server-side wishlist persistence (if enabled)
 * must verify authenticated ownership and live catalog records on the server.
 */
export const useWishlistStore = create<WishlistState>()(
  persist(
    (set) => ({
      items: [],
      toggleItem: (item) =>
        set((state) => {
          const exists = state.items.some((i) => i.productId === item.productId);
          if (exists) {
            return { items: state.items.filter((i) => i.productId !== item.productId) };
          }
          return { items: [...state.items, item] };
        }),
      removeItem: (productId) =>
        set((state) => ({
          items: state.items.filter((i) => i.productId !== productId),
        })),
      clearWishlist: () => set({ items: [] }),
    }),
    {
      name: "storefront-wishlist-ui",
    }
  )
);
