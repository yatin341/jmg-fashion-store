import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CUSTOMER_COOKIE_NAME,
  checkRateLimit,
  createCustomerSessionToken,
  isHttpsRequest,
  verifyCustomerPassword,
  verifySameOrigin,
} from "@/lib/security";
import { getCustomerAuthRecordByEmail } from "@/lib/store-db";

const loginSchema = z.object({
  email: z.string().trim().email("Valid email address is required"),
  password: z.string().min(1, "Password is required").max(128),
});

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const limit = checkRateLimit(`cust-login:${ip}`, 12, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Email and password required" },
        { status: 400 }
      );
    }

    const record = await getCustomerAuthRecordByEmail(parsed.data.email);
    if (!record || !verifyCustomerPassword(parsed.data.password, record.password_hash)) {
      return NextResponse.json(
        { error: "Incorrect email or password" },
        { status: 401 }
      );
    }

    const customer = {
      id: record.id,
      name: record.name,
      email: record.email,
      phone: record.phone ?? null,
      notify_new_products: Boolean(record.notify_new_products),
      created_at: record.created_at,
      updated_at: record.updated_at,
    };

    const token = createCustomerSessionToken(customer.id, customer.email);
    const res = NextResponse.json({ customer });
    res.cookies.set(CUSTOMER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(req),
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    console.error("[POST /api/account/login]", err);
    return NextResponse.json({ error: "Sign in failed" }, { status: 500 });
  }
}
