"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { CartItem, CustomerAccount, Product } from "@/lib/types";
import { PUBLIC_CONFIG } from "@/lib/config";

interface StoreContextValue {
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: Product, size: string, quantity?: number) => void;
  updateCartQty: (productId: string, size: string, quantity: number) => void;
  removeFromCart: (productId: string, size: string) => void;
  clearCart: () => void;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => Promise<void>;
  isWishlisted: (productId: string) => boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  customer: CustomerAccount | null;
  setCustomer: (customer: CustomerAccount | null) => void;
  refreshCustomer: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const CART_STORAGE_KEY = "jmg_cart_v1";
const WISHLIST_STORAGE_KEY = "jmg_wishlist_v1";

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [customer, setCustomer] = useState<CustomerAccount | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const refreshCustomer = useCallback(async () => {
    try {
      const res = await fetch("/api/account/me");
      if (res.ok) {
        const data = (await res.json()) as { customer?: CustomerAccount | null };
        setCustomer(data.customer || null);
      }
    } catch {
      // Ignore network error on session check
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) setCart(JSON.parse(savedCart) as CartItem[]);
      const savedWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (savedWish) setWishlistIds(JSON.parse(savedWish) as string[]);
    } catch {
      // Ignore storage parse error
    }
    setHydrated(true);

    // Sync wishlist with Supabase/server cookie session
    fetch("/api/wishlist")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { productIds?: string[] } | null) => {
        if (data?.productIds && data.productIds.length > 0) {
          setWishlistIds((prev) =>
            Array.from(new Set([...prev, ...data.productIds!]))
          );
        }
      })
      .catch(() => {});

    refreshCustomer();
  }, [refreshCustomer]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore
    }
  }, [wishlistIds, hydrated]);

  const addToCart = useCallback(
    (product: Product, size: string, quantity = 1) => {
      if (!product.in_stock || product.stock_quantity <= 0) {
        showToast("This item is currently out of stock");
        return;
      }
      setCart((prev) => {
        const existingIdx = prev.findIndex(
          (i) => i.productId === product.id && i.size === size
        );
        if (existingIdx > -1) {
          const updated = [...prev];
          const nextQty = Math.min(
            product.stock_quantity,
            updated[existingIdx].quantity + quantity
          );
          updated[existingIdx] = { ...updated[existingIdx], quantity: nextQty };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            price: product.price,
            compareAtPrice: product.compare_at_price,
            imageUrl: product.image_url,
            size,
            quantity: Math.min(product.stock_quantity, quantity),
          },
        ];
      });
      setIsCartOpen(true);
      showToast(`Added ${product.name} (${size}) to bag`);
    },
    [showToast]
  );

  const updateCartQty = useCallback(
    (productId: string, size: string, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) =>
          prev.filter((i) => !(i.productId === productId && i.size === size))
        );
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && i.size === size ? { ...i, quantity } : i
        )
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: string, size: string) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.size === size))
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const wasListed = wishlistIds.includes(productId);
      setWishlistIds((prev) =>
        wasListed ? prev.filter((id) => id !== productId) : [...prev, productId]
      );
      showToast(wasListed ? "Removed from wishlist" : "Saved to wishlist");

      try {
        const res = await fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId }),
        });
        if (res.ok) {
          const data = (await res.json()) as { productIds?: string[] };
          if (data.productIds) setWishlistIds(data.productIds);
        }
      } catch {
        // Optimistic state kept
      }
    },
    [wishlistIds, showToast]
  );

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  return (
    <StoreContext.Provider
      value={{
        cart,
        cartCount,
        cartSubtotal,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        wishlistIds,
        toggleWishlist,
        isWishlisted,
        searchQuery,
        setSearchQuery,
        toastMessage,
        showToast,
        customer,
        setCustomer,
        refreshCustomer,
      }}
    >
      {children}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-50 bg-[#0d0d0d] text-white px-5 py-3 text-xs font-medium tracking-wider uppercase shadow-xl border border-white/10 pointer-events-none"
        >
          {toastMessage}
        </div>
      )}
      <span className="sr-only">{PUBLIC_CONFIG.storeName}</span>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
