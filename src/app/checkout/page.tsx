"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { CheckCircle2, Mail, ShoppingBag, Smartphone } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { PUBLIC_CONFIG } from "@/lib/config";
import { Order } from "@/lib/types";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

export default function CheckoutPage() {
  const { cart, cartSubtotal, clearCart, customer } = useStore();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  useEffect(() => {
    if (!customer) return;
    setCustomerName((prev) => prev || customer.name);
    setCustomerEmail((prev) => prev || customer.email);
    if (customer.phone) {
      setCustomerPhone((prev) => prev || customer.phone || "");
    }
  }, [customer]);
  const [shippingAddress, setShippingAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "UPI" | "Cash on Delivery"
  >("UPI");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const shippingFee =
    cartSubtotal >= PUBLIC_CONFIG.freeShippingThreshold || cartSubtotal === 0
      ? 0
      : PUBLIC_CONFIG.standardShippingFee;
  const grandTotal = cartSubtotal + shippingFee;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (paymentMethod === "Cash on Delivery") {
      setSubmitting(true);
      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customer_name: customerName,
            customer_email: customerEmail,
            customer_phone: customerPhone,
            shipping_address: shippingAddress,
            city,
            state: stateName,
            pincode,
            payment_method: "Cash on Delivery",
            items: cart.map((c) => ({
              productId: c.productId,
              size: c.size,
              quantity: c.quantity,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Unable to complete order.");
          return;
        }
        setConfirmedOrder(data.order as Order);
        clearCart();
      } catch {
        setErrorMsg("Network error while placing order. Please try again.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Automatic UPI Payment via Razorpay
    setSubmitting(true);
    try {
      const createRes = await fetch("/api/payments/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((c) => ({
            productId: c.productId,
            size: c.size,
            quantity: c.quantity,
          })),
        }),
      });
      const orderInit = await createRes.json();
      if (!createRes.ok) {
        setErrorMsg(
          orderInit.error || "Unable to open UPI payment. Please try again."
        );
        setSubmitting(false);
        return;
      }

      if (!window.Razorpay) {
        setErrorMsg(
          "Payment gateway script is still loading. Please try again in a moment."
        );
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderInit.keyId,
        amount: orderInit.amount,
        currency: orderInit.currency,
        name: "JMG Store",
        description: "JMG Menswear Order",
        order_id: orderInit.orderId,
        prefill: {
          name: customerName,
          email: customerEmail,
          contact: customerPhone,
        },
        config: {
          display: {
            blocks: {
              upi: {
                name: "Pay via UPI",
                instruments: [{ method: "upi" }],
              },
            },
            sequence: ["block.upi"],
            preferences: { show_default_blocks: true },
          },
        },
        theme: { color: "#151413" },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch("/api/payments/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...response,
                customer_name: customerName,
                customer_email: customerEmail,
                customer_phone: customerPhone,
                shipping_address: shippingAddress,
                city,
                state: stateName,
                pincode,
                items: cart.map((c) => ({
                  productId: c.productId,
                  size: c.size,
                  quantity: c.quantity,
                })),
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              setErrorMsg(
                verifyData.error || "Payment verification failed."
              );
              return;
            }
            setConfirmedOrder(verifyData.order as Order);
            clearCart();
          } catch {
            setErrorMsg("Error finalizing order after payment.");
          } finally {
            setSubmitting(false);
          }
        },
      });

      rzp.open();
    } catch {
      setErrorMsg("Unable to initialize UPI checkout.");
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-5 py-16">
        <div className="border border-[#e4e4e4] bg-white p-8 sm:p-10 space-y-6">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 size={28} />
            <div>
              <p className="text-[11px] font-bold tracking-[0.18em] uppercase">
                ORDER CONFIRMED
              </p>
              <h1 className="font-brand text-2xl font-extrabold text-[#151413]">
                Thank you, {confirmedOrder.customer_name}!
              </h1>
            </div>
          </div>

          <div className="p-4 bg-[#fafafa] border border-[#e4e4e4] text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-[#66625c]">Order Number</span>
              <span className="font-bold text-[#151413]">
                #{confirmedOrder.order_number}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#66625c]">Payment Method</span>
              <span className="font-semibold">
                {confirmedOrder.payment_method}
                {confirmedOrder.razorpay_payment_id
                  ? ` (${confirmedOrder.razorpay_payment_id})`
                  : ""}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#66625c]">Total</span>
              <span className="font-bold text-[#151413]">
                ₹{confirmedOrder.total.toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 border border-[#e4e4e4] flex items-start gap-2.5 text-xs">
              <Mail size={16} className="shrink-0 mt-0.5 text-emerald-700" />
              <div>
                <div className="font-semibold text-[#151413]">
                  Customer Confirmation Email
                </div>
                <div className="text-[#66625c] mt-0.5">
                  {confirmedOrder.customer_email_sent
                    ? `Dispatched to ${confirmedOrder.customer_email}`
                    : "Queued"}
                </div>
              </div>
            </div>
            <div className="p-3.5 border border-[#e4e4e4] flex items-start gap-2.5 text-xs">
              <Mail size={16} className="shrink-0 mt-0.5 text-[#151413]" />
              <div>
                <div className="font-semibold text-[#151413]">
                  Store Admin Alert Email
                </div>
                <div className="text-[#66625c] mt-0.5">
                  {confirmedOrder.admin_email_sent
                    ? "Admin notified simultaneously"
                    : "Queued"}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#66625c]">
              Items Ordered
            </h2>
            {(confirmedOrder.items || []).map((item) => (
              <div
                key={item.id}
                className="flex justify-between text-xs py-2 border-b border-[#efefef]"
              >
                <span>
                  {item.product_name} (Size {item.size} × {item.quantity})
                </span>
                <span className="font-semibold tabular-nums">
                  ₹{(item.unit_price * item.quantity).toLocaleString("en-IN")}
                </span>
              </div>
            ))}
          </div>

          <Link
            href="/"
            className="block w-full bg-[#151413] text-white text-center py-3.5 text-xs font-semibold tracking-[0.16em] uppercase"
          >
            Continue Shopping JMG
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-5 sm:px-10 py-12">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />

      <div className="mb-8 pb-5 border-b border-[#e4e4e4] flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#66625c]">
            JMG STORE CHECKOUT
          </span>
          <h1 className="font-brand text-3xl font-extrabold text-[#151413] mt-1">
            Shipping &amp; Order Details
          </h1>
        </div>
      </div>

      {cart.length === 0 ? (
        <div className="py-16 text-center border border-[#e4e4e4] bg-[#fafafa]">
          <ShoppingBag size={32} className="mx-auto text-[#bdbdbd] mb-3" />
          <p className="text-sm font-semibold">Your shopping bag is empty</p>
          <Link
            href="/"
            className="mt-5 inline-block bg-[#151413] text-white px-7 py-3 text-xs font-semibold tracking-[0.16em] uppercase"
          >
            Return to Store
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <form
            onSubmit={handleCheckoutSubmit}
            className="lg:col-span-7 space-y-6 bg-white border border-[#e4e4e4] p-6 sm:p-8"
          >
            <h2 className="text-sm font-bold uppercase tracking-[0.14em]">
              1. Customer &amp; Shipping Details
            </h2>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 bg-[#fef2f2] border border-[#fecaca] text-xs font-medium text-[#c92027]"
              >
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full h-11 px-3 text-xs border border-[#d4d4d4] focus:border-[#151413] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Email (For Order Receipt) *
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Enter email address"
                  className="w-full h-11 px-3 text-xs border border-[#d4d4d4] focus:border-[#151413] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Enter phone number"
                className="w-full h-11 px-3 text-xs border border-[#d4d4d4] focus:border-[#151413] outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Street Address &amp; Apartment *
              </label>
              <input
                type="text"
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="House no., street, locality"
                className="w-full h-11 px-3 text-xs border border-[#d4d4d4] focus:border-[#151413] outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="w-full h-11 px-3 text-xs border border-[#d4d4d4] focus:border-[#151413] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  State *
                </label>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="State"
                  className="w-full h-11 px-3 text-xs border border-[#d4d4d4] focus:border-[#151413] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  PIN / Postal Code *
                </label>
                <input
                  type="text"
                  required
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="PIN code"
                  className="w-full h-11 px-3 text-xs border border-[#d4d4d4] focus:border-[#151413] outline-none"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#e4e4e4]">
              <h2 className="text-sm font-bold uppercase tracking-[0.14em] mb-3">
                2. Payment Option
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`flex items-center gap-3 p-3.5 border cursor-pointer text-xs font-semibold ${
                    paymentMethod === "UPI"
                      ? "border-[#151413] bg-[#fafafa]"
                      : "border-[#d4d4d4]"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    checked={paymentMethod === "UPI"}
                    onChange={() => setPaymentMethod("UPI")}
                    className="accent-[#151413]"
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Smartphone size={13} /> Pay via UPI (Razorpay)
                    </div>
                    <div className="text-[10px] font-normal text-[#66625c] mt-0.5">
                      Opens GPay / PhonePe / Paytm &amp; confirms automatically
                    </div>
                  </div>
                </label>

                <label
                  className={`flex items-center gap-3 p-3.5 border cursor-pointer text-xs font-semibold ${
                    paymentMethod === "Cash on Delivery"
                      ? "border-[#151413] bg-[#fafafa]"
                      : "border-[#d4d4d4]"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    checked={paymentMethod === "Cash on Delivery"}
                    onChange={() => setPaymentMethod("Cash on Delivery")}
                    className="accent-[#151413]"
                  />
                  <div>
                    <div>Cash on Delivery</div>
                    <div className="text-[10px] font-normal text-[#66625c] mt-0.5">
                      Pay when delivered
                    </div>
                  </div>
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 bg-[#151413] text-white text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#2a2a2a] disabled:opacity-50"
            >
              {submitting
                ? "Processing..."
                : paymentMethod === "UPI"
                ? `Pay ₹${grandTotal.toLocaleString("en-IN")} via UPI`
                : `Place Order — ₹${grandTotal.toLocaleString("en-IN")}`}
            </button>
          </form>

          <aside className="lg:col-span-5 bg-[#fafafa] border border-[#e4e4e4] p-6 sm:p-8 h-fit space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-[0.14em]">
              Order Summary ({cart.reduce((s, i) => s + i.quantity, 0)})
            </h2>

            <div className="divide-y divide-[#e4e4e4]">
              {cart.map((item) => (
                <div
                  key={`${item.productId}-${item.size}`}
                  className="py-3.5 flex items-center gap-3.5"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-14 h-16 object-cover bg-white border border-[#e4e4e4]"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-[#151413] truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-[#66625c] mt-0.5">
                      Size {item.size} · Qty {item.quantity}
                    </div>
                  </div>
                  <div className="text-xs font-bold tabular-nums">
                    ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[#e4e4e4] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#66625c]">Subtotal</span>
                <span className="font-medium tabular-nums">
                  ₹{cartSubtotal.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#66625c]">Shipping</span>
                <span className="font-medium">
                  {shippingFee === 0 ? "FREE" : `₹${shippingFee}`}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold pt-2 border-t border-[#e4e4e4] tabular-nums">
                <span>Total</span>
                <span>₹{grandTotal.toLocaleString("en-IN")}</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
