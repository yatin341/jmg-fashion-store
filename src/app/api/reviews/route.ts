import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createReview } from "@/lib/store-db";
import { checkRateLimit } from "@/lib/security";

const reviewSchema = z.object({
  product_id: z.string().min(1),
  author_name: z.string().trim().min(2).max(80),
  author_email: z.string().trim().email().optional().or(z.literal("")),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(120),
  comment: z.string().trim().min(5).max(1200),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const limit = checkRateLimit(`review:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many reviews submitted. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review fields", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const review = await createReview({
      product_id: parsed.data.product_id,
      author_name: parsed.data.author_name,
      author_email: parsed.data.author_email || undefined,
      rating: parsed.data.rating,
      title: parsed.data.title,
      comment: parsed.data.comment,
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/reviews]", err);
    return NextResponse.json(
      { error: "Unable to save review" },
      { status: 500 }
    );
  }
}
