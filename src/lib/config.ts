/**
 * ============================================================================
 * JMG STORE — CENTRAL CONFIGURATION (SUPABASE, EMAIL & ADMIN SECURITY)
 * ============================================================================
 *
 * You can configure your keys in TWO ways:
 *   1. RECOMMENDED FOR HOSTING: Set them in `.env.local` (locally) or in your
 *      hosting provider's Environment Variables dashboard (Vercel / Render / Railway).
 *   2. SOURCE CODE FALLBACK: Paste your keys directly into the fallback strings
 *      below if you want them embedded right here.
 *
 * SECURITY NOTE:
 *   - NEVER expose `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `SMTP_PASS`,
 *     `ADMIN_PASSWORD`, or `SESSION_SECRET` to client components!
 *   - Only `src/lib/server-config.ts` and API routes read server secrets.
 */

export const PUBLIC_CONFIG = {
  storeName: "JMG",
  storeTagline: "ENGINEERED MENSWEAR",
  currencySymbol: "₹",
  freeShippingThreshold: 1999,
  standardShippingFee: 99,

  // Public Supabase URL & Anon Key (safe for browser use with RLS enabled)
  supabaseUrl:
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "https://YOUR_PROJECT_ID.supabase.co",
  supabaseAnonKey:
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "YOUR_SUPABASE_ANON_KEY",

  // Public Razorpay Key ID (for automatic UPI / GPay / PhonePe / Paytm checkout)
  razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
};

export function isSupabasePublicConfigured(): boolean {
  return (
    Boolean(PUBLIC_CONFIG.supabaseUrl) &&
    !PUBLIC_CONFIG.supabaseUrl.includes("YOUR_PROJECT_ID") &&
    Boolean(PUBLIC_CONFIG.supabaseAnonKey) &&
    !PUBLIC_CONFIG.supabaseAnonKey.includes("YOUR_SUPABASE_ANON_KEY")
  );
}
