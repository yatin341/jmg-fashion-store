import { NextRequest, NextResponse } from "next/server";
import { getAllProducts } from "@/lib/store-db";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category") || "all";
    const search = searchParams.get("search") || "";
    const inStockOnly = searchParams.get("inStockOnly") === "true";
    const sort = searchParams.get("sort") || "featured";

    const products = await getAllProducts({
      category,
      search,
      inStockOnly,
      sort,
    });
    return NextResponse.json({ products });
  } catch (err) {
    console.error("[GET /api/products]", err);
    return NextResponse.json(
      { error: "Failed to load products" },
      { status: 500 }
    );
  }
}
