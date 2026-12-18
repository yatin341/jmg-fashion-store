import React from "react";
import { notFound } from "next/navigation";
import { getProductBySlug } from "@/lib/store-db";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { product, reviews } = await getProductBySlug(slug);
  if (!product) notFound();

  return <ProductDetailClient product={product} initialReviews={reviews} />;
}
