'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { guestCartSchema, LIMITS, type CartView, type GuestCart } from '@shop/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { api } from '@/lib/api-client';

const KEY = 'guest-cart';
const EMPTY_GUEST: GuestCart = { items: [], couponCode: null };
const EMPTY_VIEW: CartView = {
  lines: [],
  itemCount: 0,
  subtotalPaise: 0,
  discountPaise: 0,
  taxPaise: 0,
  totalPaise: 0,
  coupon: null,
  delivery: null,
};

/** Anything unreadable or tampered with in browser storage is treated as an empty cart. */
function readGuest(): GuestCart {
  try {
    const parsed = guestCartSchema.safeParse(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
    return parsed.success ? parsed.data : EMPTY_GUEST;
  } catch {
    return EMPTY_GUEST;
  }
}

const writeGuest = (cart: GuestCart) => localStorage.setItem(KEY, JSON.stringify(cart));
const isEmpty = (cart: GuestCart) => cart.items.length === 0 && !cart.couponCode;

async function quote(cart: GuestCart) {
  if (isEmpty(cart)) return EMPTY_VIEW;
  return (await api<CartView>('/cart/quote', { method: 'POST', body: cart })).data;
}

/** Saves the guest cart, forgetting anything the server no longer knows about. */
async function saveGuest(cart: GuestCart) {
  const view = await quote(cart);
  const known = new Set(view.lines.map((l) => l.variantId));
  writeGuest({ ...cart, items: cart.items.filter((i) => known.has(i.variantId)) });
  return view;
}

async function loadSaved() {
  const guest = readGuest();
  if (isEmpty(guest)) return (await api<CartView>('/me/cart')).data;
  const { data } = await api<CartView>('/me/cart/merge', { method: 'POST', body: guest });
  localStorage.removeItem(KEY);
  return data;
}

interface CartState {
  /** null = still loading */
  cart: CartView | null;
  problem: string;
  add: (variantId: string, quantity: number) => Promise<void>;
  setQuantity: (variantId: string, quantity: number) => Promise<void>;
  remove: (variantId: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  removeCoupon: () => Promise<void>;
  /** Reload after something else changed the saved cart, e.g. placing an order. */
  refresh: () => Promise<void>;
}

const CartContext = createContext<CartState | null>(null);

/**
 * One cart for the whole site. Visitors keep theirs in the browser; logged-in customers
 * keep it on the server, and the browser one is folded in when they log in.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [cart, setCart] = useState<CartView | null>(null);
  const [problem, setProblem] = useState('');
  const userId = user === undefined ? undefined : (user?.id ?? null);

  useEffect(() => {
    if (userId === undefined) return; // still checking who this is
    let current = true;
    (userId ? loadSaved() : saveGuest(readGuest())).then(
      (view) => {
        if (!current) return;
        setCart(view);
        setProblem('');
      },
      (err: Error) => current && setProblem(err.message),
    );
    return () => {
      current = false;
    };
  }, [userId]);

  const server = useCallback(async (path: string, method: string, body?: object) => {
    setCart((await api<CartView>(`/me/cart${path}`, { method, body })).data);
  }, []);

  const add = async (variantId: string, quantity: number) => {
    if (userId) return server('/items', 'POST', { variantId, quantity });
    const guest = readGuest();
    const existing = guest.items.find((i) => i.variantId === variantId);
    const total = (existing?.quantity ?? 0) + quantity;
    if (total > LIMITS.maxCartQuantityPerItem) {
      throw new Error(`You can buy up to ${LIMITS.maxCartQuantityPerItem} of each item`);
    }
    if (!existing && guest.items.length >= LIMITS.maxCartLines)
      throw new Error('Your cart is full');
    const items = existing
      ? guest.items.map((i) => (i === existing ? { variantId, quantity: total } : i))
      : [...guest.items, { variantId, quantity }];
    const next = { ...guest, items };
    const view = await quote(next);
    const line = view.lines.find((l) => l.variantId === variantId);
    // Don't save something the server says can't be bought.
    if (!line || line.problem) throw new Error(line?.problem ?? 'That item is no longer available');
    writeGuest(next);
    setCart(view);
  };

  const changeGuest = async (change: (guest: GuestCart) => GuestCart) => {
    const next = change(readGuest());
    writeGuest(next);
    setCart(await quote(next));
  };

  const value: CartState = {
    cart,
    problem,
    add,
    refresh: async () => {
      if (userId) await server('', 'GET');
    },
    setQuantity: (variantId, quantity) =>
      userId
        ? server(`/items/${variantId}`, 'PATCH', { quantity })
        : changeGuest((g) => ({
            ...g,
            items: g.items.map((i) => (i.variantId === variantId ? { variantId, quantity } : i)),
          })),
    remove: (variantId) =>
      userId
        ? server(`/items/${variantId}`, 'DELETE')
        : changeGuest((g) => ({ ...g, items: g.items.filter((i) => i.variantId !== variantId) })),
    applyCoupon: async (code) => {
      if (userId) return server('/coupon', 'POST', { code });
      const next = { ...readGuest(), couponCode: code };
      const view = await quote(next);
      if (!view.coupon?.applied) throw new Error(view.coupon?.message ?? 'This code is not valid');
      writeGuest(next);
      setCart(view);
    },
    removeCoupon: () =>
      userId ? server('/coupon', 'DELETE') : changeGuest((g) => ({ ...g, couponCode: null })),
  };

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside <CartProvider>');
  return context;
}
