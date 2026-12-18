"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellOff,
  CheckCircle2,
  LogOut,
  Mail,
  Package,
  ShieldCheck,
  User,
} from "lucide-react";
import { CustomerAccount, Order } from "@/lib/types";
import { useStore } from "@/context/StoreContext";

interface AccountClientProps {
  initialCustomer: CustomerAccount | null;
  initialOrders: Order[];
}

export function AccountClient({
  initialCustomer,
  initialOrders,
}: AccountClientProps) {
  const { setCustomer, showToast } = useStore();
  const [account, setAccount] = useState<CustomerAccount | null>(initialCustomer);
  const [orders, setOrders] = useState<Order[]>(initialOrders);

  const [mode, setMode] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [notifyNewProducts, setNotifyNewProducts] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [welcomeBanner, setWelcomeBanner] = useState("");

  // Signed-in profile state
  const [editName, setEditName] = useState(initialCustomer?.name || "");
  const [editPhone, setEditPhone] = useState(initialCustomer?.phone || "");
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadAccountAndOrders = async () => {
    try {
      const res = await fetch("/api/account/me");
      if (res.ok) {
        const data = (await res.json()) as {
          customer: CustomerAccount | null;
          orders: Order[];
        };
        setAccount(data.customer);
        setOrders(data.orders || []);
        setCustomer(data.customer);
        if (data.customer) {
          setEditName(data.customer.name);
          setEditPhone(data.customer.phone || "");
        }
      }
    } catch {
      // Non-fatal
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setWelcomeBanner("");
    setSubmitting(true);

    try {
      if (mode === "register") {
        const res = await fetch("/api/account/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            email,
            phone,
            password,
            notify_new_products: notifyNewProducts,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Could not create account");
          return;
        }
        setAccount(data.customer as CustomerAccount);
        setCustomer(data.customer as CustomerAccount);
        setEditName(data.customer.name);
        setEditPhone(data.customer.phone || "");
        setWelcomeBanner(
          data.welcomeEmailSent
            ? `Account created. Welcome email sent to ${data.customer.email}.`
            : "Account created successfully."
        );
        showToast("Welcome to JMG Store");
        await loadAccountAndOrders();
      } else {
        const res = await fetch("/api/account/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Invalid email or password");
          return;
        }
        setAccount(data.customer as CustomerAccount);
        setCustomer(data.customer as CustomerAccount);
        showToast(`Signed in as ${data.customer.name}`);
        await loadAccountAndOrders();
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAlerts = async () => {
    if (!account) return;
    const nextVal = !account.notify_new_products;
    setSavingPrefs(true);
    try {
      const res = await fetch("/api/account/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notify_new_products: nextVal }),
      });
      const data = await res.json();
      if (res.ok && data.customer) {
        setAccount(data.customer);
        setCustomer(data.customer);
        showToast(
          nextVal
            ? "New product email alerts enabled"
            : "New product email alerts paused"
        );
      }
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    setSavingPrefs(true);
    try {
      const res = await fetch("/api/account/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          phone: editPhone || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.customer) {
        setAccount(data.customer);
        setCustomer(data.customer);
        showToast("Account details saved");
      }
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/account/logout", { method: "POST" });
    setAccount(null);
    setOrders([]);
    setCustomer(null);
    setPassword("");
    setWelcomeBanner("");
    showToast("Signed out");
  };

  if (account) {
    return (
      <div className="max-w-[1160px] mx-auto px-5 sm:px-10 py-10 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#e4e4e4] mb-8">
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#66625c]">
              Customer Account
            </p>
            <h1 className="font-brand text-3xl sm:text-4xl font-extrabold mt-1">
              {account.name}
            </h1>
            <p className="text-xs text-[#66625c] mt-1">{account.email}</p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/#catalog"
              className="inline-flex items-center px-4 h-10 border border-[#d4d4d4] text-xs font-semibold uppercase tracking-wider hover:border-[#151413]"
            >
              Browse Shop
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 bg-[#151413] text-white px-4 h-10 text-xs font-semibold uppercase tracking-wider hover:bg-[#2a2a2a]"
            >
              <LogOut size={13} /> Sign Out
            </button>
          </div>
        </div>

        {welcomeBanner && (
          <div className="mb-7 p-4 border border-emerald-300 bg-emerald-50 text-emerald-900 text-xs flex items-center gap-2.5">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{welcomeBanner}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Drop Alerts + Profile */}
          <div className="lg:col-span-5 space-y-6">
            <div className="border border-[#e4e4e4] bg-[#fafafa] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#66625c]">
                    Email Notifications
                  </p>
                  <h2 className="font-brand text-lg font-bold mt-1">
                    New Product Alerts
                  </h2>
                </div>
                {account.notify_new_products ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 bg-emerald-50 border border-emerald-300 text-emerald-800">
                    <Bell size={11} /> Active
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 bg-stone-100 border border-stone-300 text-stone-700">
                    <BellOff size={11} /> Paused
                  </span>
                )}
              </div>

              <p className="text-xs text-[#66625c] leading-relaxed">
                {account.notify_new_products
                  ? `You will receive an email at ${account.email} whenever new clothes or pants are added to JMG Store.`
                  : "Email alerts for newly added products are currently paused."}
              </p>

              <button
                type="button"
                disabled={savingPrefs}
                onClick={handleToggleAlerts}
                className={`w-full h-11 text-xs font-semibold uppercase tracking-[0.14em] transition-colors disabled:opacity-50 ${
                  account.notify_new_products
                    ? "border border-[#151413] bg-white text-[#151413] hover:bg-[#f0f0f0]"
                    : "bg-[#151413] text-white hover:bg-[#2a2a2a]"
                }`}
              >
                {savingPrefs
                  ? "Updating..."
                  : account.notify_new_products
                  ? "Pause New Product Emails"
                  : "Enable New Product Emails"}
              </button>
            </div>

            <form
              onSubmit={handleSaveProfile}
              className="border border-[#e4e4e4] bg-white p-6 space-y-4"
            >
              <h2 className="text-xs font-bold uppercase tracking-[0.16em]">
                Profile Details
              </h2>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#66625c] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-10 px-3 text-sm border border-[#d4d4d4] focus:border-[#151413] outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#66625c] mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="Optional phone number"
                  className="w-full h-10 px-3 text-sm border border-[#d4d4d4] focus:border-[#151413] outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingPrefs}
                className="w-full h-10 bg-[#151413] text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#2a2a2a] disabled:opacity-50"
              >
                Save Details
              </button>
            </form>
          </div>

          {/* Right: Order History */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.16em]">
                Your Orders ({orders.length})
              </h2>
            </div>

            {orders.length === 0 ? (
              <div className="border border-[#e4e4e4] bg-white p-10 text-center space-y-3">
                <Package size={28} className="mx-auto text-[#bdbdbd]" />
                <p className="text-sm font-medium">No orders placed with this email yet.</p>
                <p className="text-xs text-[#66625c]">
                  Orders placed using {account.email} automatically show up here.
                </p>
                <Link
                  href="/#catalog"
                  className="inline-block mt-2 px-5 py-2.5 bg-[#151413] text-white text-xs font-semibold uppercase tracking-wider"
                >
                  Shop Collection
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="border border-[#e4e4e4] bg-white p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#efefef]">
                      <div>
                        <span className="font-bold text-sm">
                          #{order.order_number}
                        </span>
                        <span className="text-[11px] text-[#66625c] ml-3">
                          {new Date(order.created_at).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold tabular-nums">
                          ₹{order.total.toLocaleString("en-IN")} ({order.payment_method})
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 bg-[#f4f4f4] text-[#151413]">
                          {order.status}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs text-[#4a4a4a]">
                      {(order.items || [])
                        .map((i) => `${i.product_name} (${i.size} × ${i.quantity})`)
                        .join(", ")}
                    </div>
                    <div className="text-[11px] text-[#66625c]">
                      Deliver to: {order.shipping_address}, {order.city},{" "}
                      {order.state} - {order.pincode}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[980px] mx-auto px-5 sm:px-10 py-10 sm:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-4">
          <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#66625c]">
            JMG Store Membership
          </p>
          <h1 className="font-brand text-3xl sm:text-4xl font-extrabold leading-tight">
            {mode === "register"
              ? "Create Your Account"
              : "Sign In to JMG Store"}
          </h1>
          <p className="text-sm text-[#66625c] leading-relaxed">
            Make a customer account to get instant email alerts whenever new men&apos;s clothes or pants are added to the store, plus faster checkout and order tracking.
          </p>

          <div className="pt-2 space-y-3 border-t border-[#e4e4e4] text-xs text-[#4a4a4a]">
            <div className="flex items-start gap-2.5">
              <Mail size={15} className="shrink-0 mt-0.5 text-[#151413]" />
              <span>Instant email notifications whenever a new product launches.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <User size={15} className="shrink-0 mt-0.5 text-[#151413]" />
              <span>Auto-fills your name, email, and phone at checkout.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck size={15} className="shrink-0 mt-0.5 text-[#151413]" />
              <span>Toggle drop alert emails on or off anytime from your profile.</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 border border-[#e4e4e4] bg-white p-6 sm:p-8">
          <div className="grid grid-cols-2 border-b border-[#e4e4e4] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setErrorMsg("");
              }}
              className={`pb-3 text-xs font-bold uppercase tracking-[0.14em] border-b-2 transition-colors ${
                mode === "register"
                  ? "border-[#151413] text-[#151413]"
                  : "border-transparent text-[#888]"
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg("");
              }}
              className={`pb-3 text-xs font-bold uppercase tracking-[0.14em] border-b-2 transition-colors ${
                mode === "login"
                  ? "border-[#151413] text-[#151413]"
                  : "border-transparent text-[#888]"
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full h-11 px-3 text-sm border border-[#d4d4d4] focus:border-[#151413] outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className="w-full h-11 px-3 text-sm border border-[#d4d4d4] focus:border-[#151413] outline-none"
              />
            </div>

            {mode === "register" && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Optional phone number"
                  className="w-full h-11 px-3 text-sm border border-[#d4d4d4] focus:border-[#151413] outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === "register" ? "Minimum 6 characters" : "Enter your password"
                }
                className="w-full h-11 px-3 text-sm border border-[#d4d4d4] focus:border-[#151413] outline-none"
              />
            </div>

            {mode === "register" && (
              <label className="flex items-start gap-2.5 pt-1 text-xs text-[#333] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyNewProducts}
                  onChange={(e) => setNotifyNewProducts(e.target.checked)}
                  className="mt-0.5 accent-[#151413]"
                />
                <span>
                  <strong>Notify me by email</strong> whenever JMG Store adds any new products or restocks.
                </span>
              </label>
            )}

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 text-xs text-[#c92027]">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 bg-[#151413] text-white text-xs font-bold uppercase tracking-[0.16em] hover:bg-[#2a2a2a] disabled:opacity-50"
            >
              {submitting
                ? mode === "register"
                  ? "Creating Account..."
                  : "Signing In..."
                : mode === "register"
                ? "Create Account & Get Drop Alerts"
                : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
