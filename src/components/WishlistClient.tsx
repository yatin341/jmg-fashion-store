"use client";

import React from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Product } from "@/lib/types";
import { useStore } from "@/context/StoreContext";
import { ProductCard } from "./ProductCard";

export function WishlistClient({ products }: { products: Product[] }) {
  const { wishlistIds } = useStore();
  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-10 py-12 sm:py-16">
      <div className="flex items-end justify-between border-b border-[#e4e4e4] pb-6 mb-10">
        <div>
          <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#66625c]">
            SAVED ITEMS
          </span>
          <h1 className="font-brand text-3xl font-extrabold text-[#151413] mt-1">
            Your Wishlist
          </h1>
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#66625c]">
          {savedProducts.length} {savedProducts.length === 1 ? "ITEM" : "ITEMS"}
        </span>
      </div>

      {savedProducts.length === 0 ? (
        <div className="py-20 text-center border border-[#e4e4e4] bg-[#fafafa]">
          <Heart size={32} className="mx-auto text-[#bdbdbd] mb-3" />
          <h2 className="text-base font-semibold text-[#151413]">
            Your wishlist is empty
          </h2>
          <p className="text-xs text-[#66625c] mt-1 mb-6">
            Tap the heart icon on any JMG garment or pant to save it for later.
          </p>
          <Link
            href="/#catalog"
            className="inline-block bg-[#151413] text-white px-7 py-3 text-xs font-semibold tracking-[0.16em] uppercase"
          >
            Explore Clothes &amp; Pants
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {savedProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
