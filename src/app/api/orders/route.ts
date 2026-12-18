import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createOrderAndAdjustStock,
  updateOrderEmailFlags,
} from "@/lib/store-db";
import { sendOrderConfirmationEmails } from "@/lib/email";
import { checkRateLimit } from "@/lib/security";

const orderSchema = z.object({
  customer_name: z.string().trim().min(2, "Full name is required").max(100),
  customer_email: z.string().trim().email("Valid email address is required"),
  customer_phone: z
    .string()
    .trim()
    .min(7, "Valid phone number is required")
    .max(20),
  shipping_address: z
    .string()
    .trim()
    .min(5, "Shipping address is required")
    .max(300),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.string().trim().min(2, "State is required").max(80),
  pincode: z.string().trim().min(4, "Postal code is required").max(12),
  payment_method: z.literal("Cash on Delivery"),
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
    const limit = checkRateLimit(`order:${ip}`, 8, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many checkout attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Invalid checkout details. UPI orders must complete Razorpay verification.",
        },
        { status: 400 }
      );
    }

    const order = await createOrderAndAdjustStock(parsed.data);

    const emailResult = await sendOrderConfirmationEmails(order);
    await updateOrderEmailFlags(
      order.id,
      emailResult.customerEmailSent,
      emailResult.adminEmailSent
    );

    return NextResponse.json(
      {
        order: {
          ...order,
          customer_email_sent: emailResult.customerEmailSent,
          admin_email_sent: emailResult.adminEmailSent,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Order could not be placed";
    console.error("[POST /api/orders]", err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
