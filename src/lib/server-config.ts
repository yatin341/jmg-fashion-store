import "server-only";
import { PUBLIC_CONFIG } from "./config";

/**
 * ============================================================================
 * JMG STORE — SERVER-ONLY SECRETS & CONFIGURATION
 * ============================================================================
 * Never import this file from a `"use client"` component!
 * Add your production keys in `.env.local` or paste fallback keys below.
 */
export const SERVER_CONFIG = {
  // Supabase Service Role Key (bypasses RLS strictly inside server API routes)
  supabaseUrl: PUBLIC_CONFIG.supabaseUrl,
  supabaseServiceRoleKey:
    process.env.SUPABASE_SERVICE_ROLE_KEY || "YOUR_SUPABASE_SERVICE_ROLE_KEY",

  // Email Provider 1: Resend (https://resend.com) - Recommended for hosting
  resendApiKey: process.env.RESEND_API_KEY || "",
  emailFrom:
    process.env.EMAIL_FROM ||
    (process.env.BREVO_SENDER_EMAIL
      ? `${process.env.BREVO_SENDER_NAME || "JMG Store"} <${process.env.BREVO_SENDER_EMAIL}>`
      : "JMG Store <anavkhera77@gmail.com>"),

  // Email Provider 2: Brevo / SMTP
  smtpHost: process.env.SMTP_HOST || process.env.BREVO_SMTP_HOST || "",
  smtpPort: Number(process.env.SMTP_PORT || process.env.BREVO_SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || process.env.BREVO_SMTP_LOGIN || "",
  smtpPass: process.env.SMTP_PASS || process.env.BREVO_SMTP_KEY || "",

  // Razorpay Secret (server-only, for creating orders & verifying UPI payment signatures)
  razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",

  // Admin Credentials & HMAC Cookie Secret
  adminEmail: process.env.ADMIN_EMAIL || "anavkhera77@gmail.com",
  adminPassword: process.env.ADMIN_PASSWORD || "JMG@Admin2026!",
  sessionSecret:
    process.env.SESSION_SECRET ||
    "jmg-dev-fallback-secret-change-in-production-64chars-minimum",
};

export function isSupabaseAdminConfigured(): boolean {
  return (
    Boolean(SERVER_CONFIG.supabaseUrl) &&
    !SERVER_CONFIG.supabaseUrl.includes("YOUR_PROJECT_ID") &&
    Boolean(SERVER_CONFIG.supabaseServiceRoleKey) &&
    !SERVER_CONFIG.supabaseServiceRoleKey.includes("YOUR_SUPABASE_SERVICE_ROLE_KEY")
  );
}
