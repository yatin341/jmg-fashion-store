import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { SERVER_CONFIG } from "@/lib/server-config";
import { calculateVerifiedOrderTotal } from "@/lib/store-db";
import { checkRateLimit } from "@/lib/security";

const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        size: z.string().min(1).max(16),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1, "Bag cannot be empty"),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const limit = checkRateLimit(`rzp-create:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many payment attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    if (!SERVER_CONFIG.razorpayKeyId || !SERVER_CONFIG.razorpayKeySecret) {
      return NextResponse.json(
        {
          error:
            "Razorpay is not configured yet. Add NEXT_PUBLIC_RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.local to accept automatic UPI payments.",
        },
        { status: 503 }
      );
    }

    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid bag items" },
        { status: 400 }
      );
    }

    const { total } = await calculateVerifiedOrderTotal(parsed.data.items);
    const amountPaise = total * 100;

    const authHeader = Buffer.from(
      `${SERVER_CONFIG.razorpayKeyId}:${SERVER_CONFIG.razorpayKeySecret}`
    ).toString("base64");

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: `jmg_${Date.now()}`,
      }),
    });

    const rzpData = await rzpRes.json();
    if (!rzpRes.ok || !rzpData.id) {
      return NextResponse.json(
        { error: rzpData?.error?.description || "Unable to initialize Razorpay order" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      keyId: SERVER_CONFIG.razorpayKeyId,
      orderId: rzpData.id,
      amount: rzpData.amount,
      currency: rzpData.currency,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Payment setup error";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
