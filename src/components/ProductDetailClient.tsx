"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronRight,
  Heart,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from "lucide-react";
import { Product, Review } from "@/lib/types";
import { useStore } from "@/context/StoreContext";

interface ProductDetailClientProps {
  product: Product;
  initialReviews: Review[];
}

export function ProductDetailClient({
  product,
  initialReviews,
}: ProductDetailClientProps) {
  const router = useRouter();
  const { addToCart, toggleWishlist, isWishlisted, showToast } = useStore();

  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || "M");
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [authorName, setAuthorName] = useState("");
  const [authorEmail, setAuthorEmail] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const outOfStock = !product.in_stock || product.stock_quantity <= 0;
  const wished = isWishlisted(product.id);
  const discountPct =
    product.compare_at_price > product.price
      ? Math.round(
          ((product.compare_at_price - product.price) /
            product.compare_at_price) *
            100
        )
      : 0;

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((s, r) => s + r.rating, 0);
    return Number((sum / reviews.length).toFixed(1));
  }, [reviews]);

  const handleBuyNow = () => {
    if (outOfStock) return;
    addToCart(product, selectedSize, 1);
    router.push("/checkout");
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: product.id,
          author_name: authorName,
          author_email: authorEmail,
          rating,
          title,
          comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error || "Could not submit review");
        return;
      }
      setReviews((prev) => [data.review as Review, ...prev]);
      setAuthorName("");
      setAuthorEmail("");
      setRating(5);
      setTitle("");
      setComment("");
      showToast("Review published! Thank you for the feedback.");
    } catch {
      setReviewError("Network error while submitting review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-10 py-8 sm:py-12">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#66625c] mb-8"
      >
        <Link href="/" className="hover:text-[#151413]">
          Home
        </Link>
        <ChevronRight size={12} />
        <Link
          href={`/?category=${product.category}#catalog`}
          className="hover:text-[#151413]"
        >
          {product.category === "bottoms" ? "Pants & Denim" : product.category}
        </Link>
        <ChevronRight size={12} />
        <span className="text-[#151413] font-semibold truncate">
          {product.name}
        </span>
      </nav>

      {/* Main Product Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 pb-16 border-b border-[#e4e4e4]">
        {/* Left: Studio Image */}
        <div className="lg:col-span-7 bg-[#f5f5f5] relative aspect-[3/4] max-h-[760px] w-full overflow-hidden">
          <img
            src={product.image_url}
            alt={product.name}
            className={`w-full h-full object-cover ${
              outOfStock ? "opacity-65 grayscale-[30%]" : ""
            }`}
          />
          {outOfStock ? (
            <span className="absolute top-4 left-4 bg-[#151413] text-white text-[11px] font-bold tracking-[0.16em] uppercase px-3 py-1.5">
              OUT OF STOCK
            </span>
          ) : discountPct > 0 ? (
            <span className="absolute top-4 left-4 bg-[#c92027] text-white text-[11px] font-bold tracking-[0.14em] uppercase px-3 py-1.5">
              SAVE {discountPct}%
            </span>
          ) : null}
        </div>

        {/* Right: Info & Actions */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#66625c]">
              JMG STUDIO •{" "}
              {product.category === "bottoms"
                ? "PANTS & DENIM"
                : product.category.toUpperCase()}
            </span>
            {reviews.length > 0 && (
              <a
                href="#reviews"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#151413]"
              >
                <Star size={13} fill="currentColor" />
                <span>{avgRating}</span>
                <span className="text-[#66625c]">({reviews.length} reviews)</span>
              </a>
            )}
          </div>

          <h1 className="font-brand text-2xl sm:text-3xl font-bold tracking-tight text-[#151413] mt-2">
            {product.name}
          </h1>

          <div className="flex items-baseline gap-3 mt-4 tabular-nums">
            <span className="text-2xl font-bold text-[#151413]">
              ₹{product.price.toLocaleString("en-IN")}
            </span>
            {product.compare_at_price > product.price && (
              <>
                <span className="text-sm text-[#8c8c8c] line-through">
                  ₹{product.compare_at_price.toLocaleString("en-IN")}
                </span>
                <span className="text-xs font-semibold text-[#c92027]">
                  ({discountPct}% OFF)
                </span>
              </>
            )}
          </div>
          <p className="text-[11px] text-[#66625c] mt-1">
            Inclusive of all taxes. Free express delivery above ₹1,999.
          </p>

          {/* Stock Badge */}
          <div className="mt-5">
            {outOfStock ? (
              <div className="inline-flex items-center gap-2 bg-[#fef2f2] border border-[#fecaca] text-[#c92027] px-3 py-1.5 text-xs font-semibold">
                Currently Out of Stock — Check back soon
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 bg-[#f5f5f5] border border-[#e4e4e4] text-[#151413] px-3 py-1.5 text-xs font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                In Stock ({product.stock_quantity} available — Ready to ship)
              </div>
            )}
          </div>

          {/* Size Selector */}
          <div className="mt-7">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#151413]">
                Select Size: {selectedSize}
              </span>
              <span className="text-[11px] text-[#66625c]">
                Color: {product.colors.join(", ")}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className={`min-w-[52px] h-11 px-4 text-xs font-semibold border transition-colors ${
                    selectedSize === sz
                      ? "bg-[#151413] text-white border-[#151413]"
                      : "bg-white text-[#151413] border-[#d4d4d4] hover:border-[#151413]"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons (No password required!) */}
          <div className="mt-8 space-y-3">
            <div className="flex gap-3">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(product, selectedSize, 1)}
                className="flex-1 h-12 bg-[#151413] text-white text-xs font-semibold tracking-[0.16em] uppercase flex items-center justify-center gap-2 hover:bg-[#2a2a2a] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ShoppingBag size={15} />
                {outOfStock ? "Out of Stock" : "Add to Bag"}
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className={`w-12 h-12 border grid place-items-center transition-colors ${
                  wished
                    ? "border-[#c92027] text-[#c92027] bg-[#fff5f5]"
                    : "border-[#d4d4d4] text-[#151413] hover:border-[#151413]"
                }`}
              >
                <Heart size={18} fill={wished ? "currentColor" : "none"} />
              </button>
            </div>

            {!outOfStock && (
              <button
                type="button"
                onClick={handleBuyNow}
                className="w-full h-12 border border-[#151413] text-[#151413] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#151413] hover:text-white transition-colors"
              >
                Buy Now
              </button>
            )}
          </div>

          {/* Description & Fabric */}
          <div className="mt-8 pt-6 border-t border-[#e4e4e4] space-y-4">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] mb-1.5">
                Description
              </h2>
              <p className="text-sm text-[#4a4a4a] leading-relaxed">
                {product.description}
              </p>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] mb-1.5">
                Fabric &amp; Construction
              </h2>
              <p className="text-xs text-[#66625c] leading-relaxed">
                {product.fabric_details}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#fafafa] border border-[#ebebeb] flex items-center gap-2.5 text-xs">
                <Truck size={16} className="shrink-0" />
                <span>Fast Dispatch &amp; Order Tracking</span>
              </div>
              <div className="p-3 bg-[#fafafa] border border-[#ebebeb] flex items-center gap-2.5 text-xs">
                <ShieldCheck size={16} className="shrink-0" />
                <span>Instant Email Receipt</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CUSTOMER REVIEWS SECTION */}
      <section id="reviews" className="pt-14 grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#66625c]">
              VERIFIED FEEDBACK
            </span>
            <h2 className="font-brand text-2xl font-bold text-[#151413] mt-1">
              Customer Reviews
            </h2>
          </div>

          <div className="p-6 bg-[#fafafa] border border-[#e4e4e4] flex items-center gap-6">
            <div>
              <div className="text-4xl font-bold text-[#151413] tabular-nums">
                {reviews.length > 0 ? avgRating : "—"}
              </div>
              <div className="flex items-center gap-0.5 mt-1 text-[#151413]">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    size={13}
                    fill={n <= Math.round(avgRating) ? "currentColor" : "none"}
                  />
                ))}
              </div>
              <div className="text-xs text-[#66625c] mt-1">
                Based on {reviews.length}{" "}
                {reviews.length === 1 ? "review" : "reviews"}
              </div>
            </div>

            <div className="flex-1 space-y-1.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = reviews.filter((r) => r.rating === star).length;
                const pct =
                  reviews.length > 0
                    ? Math.round((count / reviews.length) * 100)
                    : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-[11px]">
                    <span className="w-4 text-right tabular-nums">{star}★</span>
                    <div className="flex-1 h-1.5 bg-[#e5e5e5]">
                      <div
                        className="h-full bg-[#151413]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-6 text-[#66625c] tabular-nums">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Write a Review Form */}
          <form
            onSubmit={handleReviewSubmit}
            className="p-6 border border-[#e4e4e4] bg-white space-y-4"
          >
            <h3 className="text-sm font-bold uppercase tracking-[0.14em]">
              Write a Review
            </h3>

            {reviewError && (
              <p className="text-xs text-[#c92027] font-medium">{reviewError}</p>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5">
                Rating
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    aria-label={`${n} stars`}
                    className="p-1 text-[#151413]"
                  >
                    <Star
                      size={20}
                      fill={n <= rating ? "currentColor" : "none"}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Your name"
                  className="w-full h-10 px-3 text-xs border border-[#d4d4d4] focus:border-[#151413] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Email (for verified tag)
                </label>
                <input
                  type="email"
                  value={authorEmail}
                  onChange={(e) => setAuthorEmail(e.target.value)}
                  placeholder="Email address (optional)"
                  className="w-full h-10 px-3 text-xs border border-[#d4d4d4] focus:border-[#151413] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Review Headline *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Review headline"
                className="w-full h-10 px-3 text-xs border border-[#d4d4d4] focus:border-[#151413] outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Your Review *
              </label>
              <textarea
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write your review"
                className="w-full p-3 text-xs border border-[#d4d4d4] focus:border-[#151413] outline-none resize-y"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 bg-[#151413] text-white text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#2a2a2a] disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Publish Review"}
            </button>
          </form>
        </div>

        {/* Review List */}
        <div className="lg:col-span-7 divide-y divide-[#e4e4e4]">
          {reviews.length === 0 ? (
            <div className="py-12 text-center border border-[#e4e4e4] bg-[#fafafa]">
              <p className="text-sm text-[#66625c]">
                No reviews yet. Be the first to review {product.name}!
              </p>
            </div>
          ) : (
            reviews.map((rev) => (
              <article key={rev.id} className="py-6 first:pt-0">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-1 text-[#151413]">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        size={13}
                        fill={n <= rev.rating ? "currentColor" : "none"}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-[#66625c]">
                    {new Date(rev.created_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-[#151413] mt-2">
                  {rev.title}
                </h3>
                <p className="text-sm text-[#4a4a4a] leading-relaxed mt-1.5">
                  {rev.comment}
                </p>

                <div className="flex items-center gap-2 mt-3 text-xs text-[#66625c]">
                  <span className="font-semibold text-[#151413]">
                    {rev.author_name}
                  </span>
                  {rev.verified_purchase && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                      <CheckCircle2 size={12} /> Verified Buyer
                    </span>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
