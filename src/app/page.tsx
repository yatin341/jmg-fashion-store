import React, { Suspense } from "react";
import { getAllProducts, getRunwayLooks } from "@/lib/store-db";
import { RunwayShowcase } from "@/components/RunwayShowcase";
import { CatalogSection } from "@/components/CatalogSection";
import { ContactSection } from "@/components/ContactSection";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [products, looks] = await Promise.all([
    getAllProducts(),
    getRunwayLooks(),
  ]);

  return (
    <>
      <RunwayShowcase products={products} initialLooks={looks} />
      <Suspense fallback={<div className="py-16 text-center text-xs">Loading catalog...</div>}>
        <CatalogSection products={products} />
      </Suspense>
      <ContactSection />
    </>
  );
}
