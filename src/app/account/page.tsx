import React from "react";
import { getAuthenticatedCustomer } from "@/lib/security";
import { getCustomerById, getOrdersByCustomerEmail } from "@/lib/store-db";
import { AccountClient } from "@/components/AccountClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Customer Account & Drop Alerts — JMG Store",
};

export default async function AccountPage() {
  const session = await getAuthenticatedCustomer();
  const customer = session ? await getCustomerById(session.customerId) : null;
  const orders = customer ? await getOrdersByCustomerEmail(customer.email) : [];

  return <AccountClient initialCustomer={customer} initialOrders={orders} />;
}
