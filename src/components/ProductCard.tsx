"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart, ShoppingBag, Star } from "lucide-react";
import { Product } from "@/lib/types";
import { useStore } from "@/context/StoreContext";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || "M");
  const wished = isWishlisted(product.id);
  const outOfStock = !product.in_stock || product.stock_quantity <= 0;

  const discountPct =
    product.compare_at_price > product.price
      ? Math.round(
          ((product.compare_at_price - product.price) /
            product.compare_at_price) *
            100
        )
      : 0;

  return (
    <article className="group flex flex-col bg-white">
      {/* Studio Image Box */}
      <div className="relative aspect-[3/4] bg-[#f5f5f5] overflow-hidden">
        <Link href={`/product/${product.slug}`} className="block w-full h-full">
          <img
            src={product.image_url}
            alt={product.name}
            className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04] ${
              outOfStock ? "opacity-60 grayscale-[35%]" : ""
            }`}
          />
        </Link>

        {/* Top-left Discount or Sold Out Badge */}
        {outOfStock ? (
          <span className="absolute top-3 left-3 bg-[#151413] text-white text-[10px] font-bold tracking-[0.14em] uppercase px-2.5 py-1">
            OUT OF STOCK
          </span>
        ) : discountPct > 0 ? (
          <span className="absolute top-3 left-3 bg-[#c92027] text-white text-[10px] font-bold tracking-[0.12em] uppercase px-2.5 py-1">
            SAVE {discountPct}%
          </span>
        ) : product.badge ? (
          <span className="absolute top-3 left-3 bg-[#151413] text-white text-[10px] font-bold tracking-[0.12em] uppercase px-2.5 py-1">
            {product.badge}
          </span>
        ) : null}

        {/* Top-right Wishlist Heart */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={wished ? "Remove from wishlist" : "Save to wishlist"}
          className={`absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm grid place-items-center shadow-sm transition-colors ${
            wished
              ? "text-[#c92027]"
              : "text-[#151413] hover:text-[#c92027]"
          }`}
        >
          <Heart size={16} fill={wished ? "currentColor" : "none"} />
        </button>

        {/* Hover Quick Size & Add Bar */}
        {!outOfStock && (
          <div className="absolute inset-x-0 bottom-0 bg-white/95 backdrop-blur-sm border-t border-[#e5e5e5] p-2.5 translate-y-full group-hover:translate-y-0 transition-transform duration-300 flex flex-col gap-2">
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              {product.sizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className={`min-w-[28px] h-7 px-2 text-[10px] font-semibold border transition-colors ${
                    selectedSize === sz
                      ? "bg-[#151413] text-white border-[#151413]"
                      : "bg-white text-[#151413] border-[#d4d4d4] hover:border-[#151413]"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => addToCart(product, selectedSize, 1)}
              className="w-full h-9 bg-[#151413] text-white text-[10px] font-semibold tracking-[0.16em] uppercase flex items-center justify-center gap-1.5 hover:bg-[#2c2c2c]"
            >
              <ShoppingBag size={12} />
              ADD TO BAG ({selectedSize})
            </button>
          </div>
        )}
      </div>

      {/* Product Info */}
      <div className="pt-3.5 flex flex-col gap-1">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-[#66625c]">
          <span>
            {product.category === "bottoms" ? "Pants & Denim" : product.category}
          </span>
          {Boolean(product.review_count) && (
            <span className="inline-flex items-center gap-1 text-[#151413] font-medium">
              <Star size={11} fill="currentColor" />
              {product.rating_avg} ({product.review_count})
            </span>
          )}
        </div>

        <Link
          href={`/product/${product.slug}`}
          className="text-sm font-medium text-[#151413] hover:underline underline-offset-4 line-clamp-1"
        >
          {product.name}
        </Link>

        <div className="flex items-center gap-2 text-sm tabular-nums mt-0.5">
          <span className="font-semibold text-[#151413]">
            ₹{product.price.toLocaleString("en-IN")}
          </span>
          {product.compare_at_price > product.price && (
            <span className="text-xs text-[#8a8a8a] line-through">
              ₹{product.compare_at_price.toLocaleString("en-IN")}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
