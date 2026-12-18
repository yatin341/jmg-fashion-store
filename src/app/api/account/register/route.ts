import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CUSTOMER_COOKIE_NAME,
  checkRateLimit,
  createCustomerSessionToken,
  hashCustomerPassword,
  isHttpsRequest,
  verifySameOrigin,
} from "@/lib/security";
import { createCustomerAccount } from "@/lib/store-db";
import { sendCustomerWelcomeEmail } from "@/lib/email";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(100),
  email: z.string().trim().email("Valid email address is required").max(160),
  phone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((v) => v || undefined),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(128),
  notify_new_products: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const limit = checkRateLimit(`cust-reg:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many sign-up attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid account details" },
        { status: 400 }
      );
    }

    const passwordHash = hashCustomerPassword(parsed.data.password);
    const customer = await createCustomerAccount({
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      passwordHash,
      notify_new_products: parsed.data.notify_new_products,
    });

    const welcomeSent = await sendCustomerWelcomeEmail({
      name: customer.name,
      email: customer.email,
      notifyNewProducts: customer.notify_new_products,
    });

    const token = createCustomerSessionToken(customer.id, customer.email);
    const res = NextResponse.json(
      { customer, welcomeEmailSent: welcomeSent },
      { status: 201 }
    );
    res.cookies.set(CUSTOMER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(req),
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Could not create customer account";
    const status = msg.toLowerCase().includes("already exists") ? 409 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
