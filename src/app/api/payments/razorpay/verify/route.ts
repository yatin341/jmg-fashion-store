import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { SERVER_CONFIG } from "@/lib/server-config";
import { safeEqual } from "@/lib/security";
import {
  createOrderAndAdjustStock,
  updateOrderEmailFlags,
} from "@/lib/store-db";
import { sendOrderConfirmationEmails } from "@/lib/email";

const verifySchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  customer_name: z.string().trim().min(2).max(100),
  customer_email: z.string().trim().email(),
  customer_phone: z.string().trim().min(7).max(20),
  shipping_address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().min(4).max(12),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        size: z.string().min(1).max(16),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    if (!SERVER_CONFIG.razorpayKeySecret) {
      return NextResponse.json(
        { error: "Razorpay secret key is not configured on the server." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payment verification payload" },
        { status: 400 }
      );
    }

    // Cryptographic HMAC-SHA256 verification of Razorpay signature
    const expectedSignature = crypto
      .createHmac("sha256", SERVER_CONFIG.razorpayKeySecret)
      .update(
        `${parsed.data.razorpay_order_id}|${parsed.data.razorpay_payment_id}`
      )
      .digest("hex");

    if (!safeEqual(expectedSignature, parsed.data.razorpay_signature)) {
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    const order = await createOrderAndAdjustStock({
      customer_name: parsed.data.customer_name,
      customer_email: parsed.data.customer_email,
      customer_phone: parsed.data.customer_phone,
      shipping_address: parsed.data.shipping_address,
      city: parsed.data.city,
      state: parsed.data.state,
      pincode: parsed.data.pincode,
      payment_method: "UPI (Razorpay)",
      razorpay_order_id: parsed.data.razorpay_order_id,
      razorpay_payment_id: parsed.data.razorpay_payment_id,
      items: parsed.data.items,
    });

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
      err instanceof Error ? err.message : "Unable to verify payment";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
