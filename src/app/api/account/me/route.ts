import { NextResponse } from "next/server";
import { getAuthenticatedCustomer } from "@/lib/security";
import { getCustomerById, getOrdersByCustomerEmail } from "@/lib/store-db";

export async function GET() {
  const session = await getAuthenticatedCustomer();
  if (!session) {
    return NextResponse.json({ customer: null, orders: [] });
  }

  const customer = await getCustomerById(session.customerId);
  if (!customer) {
    return NextResponse.json({ customer: null, orders: [] });
  }

  const orders = await getOrdersByCustomerEmail(customer.email);
  return NextResponse.json({ customer, orders });
}
