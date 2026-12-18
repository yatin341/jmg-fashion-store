"use client";

import React from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { PUBLIC_CONFIG } from "@/lib/config";

export function CartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
  } = useStore();

  if (!isCartOpen) return null;

  const remainingForFreeShip = Math.max(
    0,
    PUBLIC_CONFIG.freeShippingThreshold - cartSubtotal
  );
  const progressPct = Math.min(
    100,
    Math.round((cartSubtotal / PUBLIC_CONFIG.freeShippingThreshold) * 100)
  );

  return (
    <div className="fixed inset-0 z-[9999] flex justify-end">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={() => setIsCartOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-[#e5e5e5] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag size={18} />
            <h2 className="font-display text-lg font-bold tracking-wider uppercase">
              YOUR BAG ({cartCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Close bag"
            className="p-1.5 hover:bg-[#f5f5f5] transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Free Shipping Bar */}
        <div className="px-6 py-3 bg-[#f7f7f7] border-b border-[#e5e5e5]">
          <p className="text-[11px] font-medium tracking-wide text-[#0d0d0d] mb-2">
            {remainingForFreeShip === 0
              ? "YOU UNLOCKED FREE EXPRESS SHIPPING"
              : `ADD ₹${remainingForFreeShip.toLocaleString("en-IN")} MORE FOR FREE EXPRESS SHIPPING`}
          </p>
          <div className="w-full h-1 bg-[#e0e0e0]">
            <div
              className="h-full bg-[#0d0d0d] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-[#efefef]">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag size={36} className="text-[#c4c4c4] mb-3" />
              <p className="font-display text-lg uppercase tracking-wide mb-1">
                Your bag is empty
              </p>
              <p className="text-xs text-[#6e6e6e] mb-6 max-w-xs">
                Explore JMG heavyweight tees, hoodies, and tactical bottoms to build your rotation.
              </p>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="bg-[#0d0d0d] text-white px-7 py-3 text-xs font-semibold tracking-[0.15em] uppercase hover:bg-[#262626]"
              >
                CONTINUE SHOPPING
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={`${item.productId}-${item.size}`}
                className="py-4 flex gap-4"
              >
                <Link
                  href={`/product/${item.slug}`}
                  onClick={() => setIsCartOpen(false)}
                  className="w-20 h-24 bg-[#f5f5f5] shrink-0 overflow-hidden"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </Link>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/product/${item.slug}`}
                        onClick={() => setIsCartOpen(false)}
                        className="text-xs font-semibold text-[#0d0d0d] hover:underline line-clamp-2"
                      >
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, item.size)}
                        aria-label={`Remove ${item.name}`}
                        className="text-[#8c8c8c] hover:text-[#c92027]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <p className="text-[11px] text-[#6e6e6e] mt-1 uppercase tracking-wider">
                      Size: {item.size}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-center border border-[#d9d9d9]">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQty(
                            item.productId,
                            item.size,
                            item.quantity - 1
                          )
                        }
                        aria-label="Decrease quantity"
                        className="w-7 h-7 flex items-center justify-center hover:bg-[#f5f5f5]"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQty(
                            item.productId,
                            item.size,
                            item.quantity + 1
                          )
                        }
                        aria-label="Increase quantity"
                        className="w-7 h-7 flex items-center justify-center hover:bg-[#f5f5f5]"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <p className="text-xs font-bold">
                      ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="border-t border-[#e5e5e5] p-6 bg-white space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6e6e6e] uppercase tracking-wider text-xs font-semibold">
                Subtotal
              </span>
              <span className="font-bold text-base">
                ₹{cartSubtotal.toLocaleString("en-IN")}
              </span>
            </div>
            <p className="text-[11px] text-[#6e6e6e]">
              Taxes included. Instant email confirmation sent to you on order.
            </p>
            <Link
              href="/checkout"
              onClick={() => setIsCartOpen(false)}
              className="block w-full bg-[#0d0d0d] text-white text-center py-3.5 text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#262626] transition-colors"
            >
              PROCEED TO CHECKOUT
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
