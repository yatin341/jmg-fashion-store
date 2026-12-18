"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";

const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "Runway", href: "/#runway" },
  { label: "Clothes", href: "/?category=tees#catalog" },
  { label: "Pants", href: "/?category=bottoms#catalog" },
  { label: "Shop All", href: "/#catalog" },
  { label: "Contact", href: "/#contact" },
];

export function Navbar() {
  const {
    cartCount,
    setIsCartOpen,
    wishlistIds,
    searchQuery,
    setSearchQuery,
    customer,
  } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pathname !== "/") {
      router.push(`/?search=${encodeURIComponent(searchQuery)}#catalog`);
    } else {
      const el = document.getElementById("catalog");
      el?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-[#e4e4e4] shopify-section-group-header-group">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-10 h-[76px] flex items-center justify-between gap-4">
        {/* Left: Mobile Menu + Stylish JMG STORE Brand Mark */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-1.5 text-[#151413]"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <Link
            href="/"
            className="inline-flex items-baseline gap-1.5 select-none group"
            aria-label="JMG Store Home"
          >
            <span className="font-brand text-[25px] sm:text-[28px] font-extrabold tracking-[-0.04em] text-[#151413] leading-none">
              JMG
            </span>
            <span className="font-brand text-[11px] sm:text-[12px] font-bold tracking-[0.26em] uppercase text-[#66625c] group-hover:text-[#151413] transition-colors">
              STORE
            </span>
          </Link>
        </div>

        {/* Right: Clean Navigation Links + Search + Wishlist + Bag (Zero Admin Links) */}
        <div className="flex items-center gap-5 lg:gap-7">
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-7 text-[13px] font-semibold text-[#151413]"
          >
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="py-2 hover:underline underline-offset-4 transition-all whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex items-center border border-[#dcdcdc] focus-within:border-[#151413] bg-[#fafafa] px-3 h-9 w-44 xl:w-52 transition-colors"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search clothes & pants..."
              aria-label="Search products"
              className="bg-transparent text-xs w-full outline-none placeholder:text-[#8c8c8c]"
            />
            <button
              type="submit"
              aria-label="Submit search"
              className="text-[#151413] ml-1.5"
            >
              <Search size={14} />
            </button>
          </form>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/account"
              aria-label={customer ? `Account (${customer.name})` : "Customer Account & Drop Alerts"}
              title={customer ? `Signed in as ${customer.name}` : "Account & Drop Alerts"}
              className="relative inline-flex items-center gap-1.5 p-2 text-[#151413] hover:opacity-75 transition-opacity"
            >
              <User size={19} strokeWidth={1.7} />
              {customer ? (
                <span className="hidden sm:inline text-[11px] font-semibold max-w-[84px] truncate">
                  {customer.name.split(/\s+/)[0]}
                </span>
              ) : (
                <span className="hidden sm:inline text-[11px] font-semibold">
                  Account
                </span>
              )}
              {customer?.notify_new_products && (
                <span
                  title="New product email alerts active"
                  className="absolute top-1.5 right-1 w-2 h-2 rounded-full bg-emerald-600"
                />
              )}
            </Link>

            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="relative p-2 text-[#151413] hover:text-[#c92027] transition-colors"
            >
              <Heart size={19} strokeWidth={1.7} />
              {wishlistIds.length > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-[#151413] text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Open styling bag"
              className="relative inline-flex items-center gap-1.5 p-2 text-[#151413] hover:opacity-75 transition-opacity"
            >
              <ShoppingBag size={20} strokeWidth={1.6} />
              <span className="text-[11px] font-semibold tabular-nums">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#e4e4e4] bg-white px-5 py-4 space-y-3">
          <form
            onSubmit={(e) => {
              handleSearchSubmit(e);
              setMobileOpen(false);
            }}
            className="flex items-center border border-[#d9d9d9] bg-[#fafafa] px-3 h-10"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search JMG clothes & pants..."
              className="bg-transparent text-xs w-full outline-none"
            />
            <Search size={15} />
          </form>
          <div className="flex flex-col gap-1 pt-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="text-xs font-semibold tracking-[0.12em] uppercase py-2.5 border-b border-[#f0f0f0]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/account"
              onClick={() => setMobileOpen(false)}
              className="text-xs font-semibold tracking-[0.12em] uppercase py-2.5 border-b border-[#f0f0f0]"
            >
              {customer ? `Account (${customer.name.split(/\s+/)[0]})` : "Account & Drop Alerts"}
            </Link>
            <Link
              href="/wishlist"
              onClick={() => setMobileOpen(false)}
              className="text-xs font-semibold tracking-[0.12em] uppercase py-2.5"
            >
              Wishlist ({wishlistIds.length})
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
