import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getWishlistProductIds, toggleWishlistItem } from "@/lib/store-db";

const WISHLIST_COOKIE = "jmg_wishlist_token";

function getOrCreateToken(req: NextRequest): { token: string; isNew: boolean } {
  const existing = req.cookies.get(WISHLIST_COOKIE)?.value;
  if (existing && /^[a-f0-9-]{16,64}$/i.test(existing)) {
    return { token: existing, isNew: false };
  }
  return { token: crypto.randomUUID(), isNew: true };
}

export async function GET(req: NextRequest) {
  try {
    const { token, isNew } = getOrCreateToken(req);
    const productIds = await getWishlistProductIds(token);
    const res = NextResponse.json({ productIds });
    if (isNew) {
      res.cookies.set(WISHLIST_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 180,
      });
    }
    return res;
  } catch (err) {
    console.error("[GET /api/wishlist]", err);
    return NextResponse.json({ productIds: [] });
  }
}

const toggleSchema = z.object({
  productId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid productId" }, { status: 400 });
    }
    const { token } = getOrCreateToken(req);
    const result = await toggleWishlistItem(token, parsed.data.productId);
    const res = NextResponse.json(result);
    res.cookies.set(WISHLIST_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
    });
    return res;
  } catch (err) {
    console.error("[POST /api/wishlist]", err);
    return NextResponse.json(
      { error: "Unable to update wishlist" },
      { status: 500 }
    );
  }
}
