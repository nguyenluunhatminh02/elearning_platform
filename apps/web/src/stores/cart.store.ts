import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { CartItem } from '@/types';

interface CartState {
  items: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (courseId: string) => void;
  clearCart: () => void;
  isInCart: (courseId: string) => boolean;
  getTotal: () => number;
  getItemCount: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addToCart: (item: CartItem) => {
        const { items } = get();
        if (items.some((i) => i.courseId === item.courseId)) return;
        set({ items: [...items, item] });
      },

      removeFromCart: (courseId: string) => {
        set({ items: get().items.filter((i) => i.courseId !== courseId) });
      },

      clearCart: () => {
        set({ items: [] });
      },

      isInCart: (courseId: string) => {
        return get().items.some((i) => i.courseId === courseId);
      },

      getTotal: () => {
        return get().items.reduce((total, item) => {
          return total + (item.discountPrice ?? item.price);
        }, 0);
      },

      getItemCount: () => {
        return get().items.length;
      },
    }),
    {
      name: 'edu-cart',
      storage: createJSONStorage(() => {
        if (typeof window !== 'undefined') return localStorage;
        return {
          getItem: () => null,
          setItem: () => {},
          removeItem: () => {},
        };
      }),
    },
  ),
);
