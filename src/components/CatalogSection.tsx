"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { Product } from "@/lib/types";
import { useStore } from "@/context/StoreContext";
import { ProductCard } from "./ProductCard";

const CATEGORY_TABS = [
  { id: "all", label: "All Pieces" },
  { id: "tees", label: "Tees & Tops" },
  { id: "hoodies", label: "Hoodies & Knits" },
  { id: "bottoms", label: "Pants & Denim" },
  { id: "outerwear", label: "Outerwear" },
  { id: "footwear", label: "Footwear" },
];

export function CatalogSection({ products }: { products: Product[] }) {
  const searchParams = useSearchParams();
  const { searchQuery, setSearchQuery } = useStore();

  const urlCat = searchParams.get("category") || "all";
  const urlSearch = searchParams.get("search") || "";

  const [category, setCategory] = useState<string>(urlCat);
  const [sortBy, setSortBy] = useState<string>("featured");
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);

  useEffect(() => {
    setCategory(urlCat);
  }, [urlCat]);

  useEffect(() => {
    if (urlSearch) setSearchQuery(urlSearch);
  }, [urlSearch, setSearchQuery]);

  const filtered = useMemo(() => {
    let list = [...products];
    if (category !== "all") {
      list = list.filter((p) => p.category === category);
    }
    if (inStockOnly) {
      list = list.filter((p) => p.in_stock && p.stock_quantity > 0);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }
    if (sortBy === "price_asc") list.sort((a, b) => a.price - b.price);
    else if (sortBy === "price_desc") list.sort((a, b) => b.price - a.price);
    else if (sortBy === "savings") {
      list.sort(
        (a, b) =>
          (b.compare_at_price - b.price) / (b.compare_at_price || 1) -
          (a.compare_at_price - a.price) / (a.compare_at_price || 1)
      );
    }
    return list;
  }, [products, category, inStockOnly, searchQuery, sortBy]);

  return (
    <section
      id="catalog"
      className="max-w-[1440px] mx-auto px-5 sm:px-10 py-14 sm:py-20"
    >
      {/* Split Editorial Category Banners */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-16">
        <div
          onClick={() => setCategory("tees")}
          className="relative h-[300px] sm:h-[360px] bg-[#151413] overflow-hidden cursor-pointer group"
        >
          <img
            src="/images/banner-tees.jpg"
            alt="JMG Heavyweight Clothes"
            className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent p-7 flex flex-col justify-end">
            <span className="text-[10px] tracking-[0.22em] uppercase text-white/80 font-semibold">
              CLOTHES DROP
            </span>
            <h2 className="font-brand text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
              HEAVYWEIGHT TEES &amp; HOODIES
            </h2>
            <span className="mt-3 inline-block self-start bg-white text-[#151413] px-5 py-2 text-[11px] font-bold tracking-[0.16em] uppercase">
              EXPLORE CLOTHES
            </span>
          </div>
        </div>

        <div
          onClick={() => setCategory("bottoms")}
          className="relative h-[300px] sm:h-[360px] bg-[#151413] overflow-hidden cursor-pointer group"
        >
          <img
            src="/images/banner-cargos.jpg"
            alt="JMG Pants and Cargos"
            className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent p-7 flex flex-col justify-end">
            <span className="text-[10px] tracking-[0.22em] uppercase text-white/80 font-semibold">
              BOTTOMS ROTATION
            </span>
            <h2 className="font-brand text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
              CARGOS, DENIM &amp; PANTS
            </h2>
            <span className="mt-3 inline-block self-start bg-white text-[#151413] px-5 py-2 text-[11px] font-bold tracking-[0.16em] uppercase">
              EXPLORE PANTS
            </span>
          </div>
        </div>
      </div>

      {/* Section Title & Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#e4e4e4]">
        <div>
          <h2 className="text-2xl sm:text-3xl font-normal tracking-[-0.02em] text-[#151413]">
            Shop All Clothes &amp; Pants
          </h2>
          <p className="text-xs text-[#66625c] mt-1">
            Heavyweight tees, hoodies, cargos, denim, and tailored outerwear.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-[#151413] border border-[#dcdcdc] px-3 h-9 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="accent-[#151413]"
            />
            In Stock Only
          </label>

          <div className="inline-flex items-center gap-2 border border-[#dcdcdc] px-3 h-9 text-xs">
            <SlidersHorizontal size={13} />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort products"
              className="bg-transparent outline-none cursor-pointer font-medium"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="savings">Biggest Savings</option>
            </select>
          </div>

          <span className="text-[11px] tracking-[0.14em] uppercase text-[#66625c] font-semibold tabular-nums">
            {filtered.length} PRODUCTS
          </span>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto py-5">
        {CATEGORY_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] whitespace-nowrap border transition-colors ${
                active
                  ? "bg-[#151413] text-white border-[#151413]"
                  : "bg-white text-[#151413] border-[#e0e0e0] hover:border-[#151413]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="px-3 py-2 text-[11px] font-medium text-[#c92027] underline underline-offset-4"
          >
            Clear search &ldquo;{searchQuery}&rdquo;
          </button>
        )}
      </div>

      {/* 4-Column Product Grid */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center border border-[#e4e4e4] bg-[#fafafa]">
          <p className="text-sm font-medium text-[#151413]">
            No products matched your filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory("all");
              setInStockOnly(false);
              setSearchQuery("");
            }}
            className="mt-4 bg-[#151413] text-white px-6 py-2.5 text-xs font-semibold tracking-wider uppercase"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-10">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}
