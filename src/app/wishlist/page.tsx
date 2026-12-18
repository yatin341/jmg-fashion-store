import React from "react";
import { getAllProducts } from "@/lib/store-db";
import { WishlistClient } from "@/components/WishlistClient";

export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const products = await getAllProducts();
  return <WishlistClient products={products} />;
}
