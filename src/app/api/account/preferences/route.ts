import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedCustomer, verifySameOrigin } from "@/lib/security";
import { updateCustomerPreferences } from "@/lib/store-db";

const prefSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  notify_new_products: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const session = await getAuthenticatedCustomer();
  if (!session) {
    return NextResponse.json({ error: "Please sign in first" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = prefSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid account preferences" },
        { status: 400 }
      );
    }

    const updated = await updateCustomerPreferences(
      session.customerId,
      parsed.data
    );
    if (!updated) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    return NextResponse.json({ customer: updated });
  } catch (err) {
    console.error("[PATCH /api/account/preferences]", err);
    return NextResponse.json(
      { error: "Could not save preferences" },
      { status: 500 }
    );
  }
}
