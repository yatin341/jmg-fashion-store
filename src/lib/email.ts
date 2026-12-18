import "server-only";
import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";
import { SERVER_CONFIG } from "./server-config";
import { PUBLIC_CONFIG } from "./config";
import { Order } from "./types";
import { sanitizeHtmlText } from "./security";

interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
}

interface OutboxRecord {
  id: string;
  to: string;
  subject: string;
  provider: "resend" | "smtp" | "local-outbox";
  sentAt: string;
  previewText: string;
}

const SHARED_DATA_DIR =
  process.env.JMG_SHARED_DATA_DIR ||
  path.resolve(process.cwd(), "..", "jmg-shared-data");
const OUTBOX_PATH = path.join(SHARED_DATA_DIR, "email-outbox.json");

function recordLocalOutbox(entry: OutboxRecord) {
  try {
    const dir = path.dirname(OUTBOX_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    let list: OutboxRecord[] = [];
    if (fs.existsSync(OUTBOX_PATH)) {
      list = JSON.parse(fs.readFileSync(OUTBOX_PATH, "utf8")) as OutboxRecord[];
    }
    list.unshift(entry);
    fs.writeFileSync(OUTBOX_PATH, JSON.stringify(list.slice(0, 100), null, 2));
  } catch {
    // Non-fatal in read-only serverless environments
  }
}

export function getRecentOutboxEmails(): OutboxRecord[] {
  try {
    if (!fs.existsSync(OUTBOX_PATH)) return [];
    return JSON.parse(fs.readFileSync(OUTBOX_PATH, "utf8")) as OutboxRecord[];
  } catch {
    return [];
  }
}

async function sendEmail(payload: EmailPayload): Promise<boolean> {
  // 1. Try Resend REST API if configured
  if (SERVER_CONFIG.resendApiKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${SERVER_CONFIG.resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: SERVER_CONFIG.emailFrom,
          to: [payload.to],
          subject: payload.subject,
          html: payload.html,
          text: payload.text,
        }),
      });
      if (res.ok) {
        recordLocalOutbox({
          id: `resend-${Date.now()}`,
          to: payload.to,
          subject: payload.subject,
          provider: "resend",
          sentAt: new Date().toISOString(),
          previewText: payload.text.slice(0, 280),
        });
        return true;
      }
      console.error("[JMG Email] Resend API error:", await res.text());
      return false;
    } catch (err) {
      console.error("[JMG Email] Resend fetch failed:", err);
      return false;
    }
  }

  // 2. Try SMTP via Nodemailer if configured
  if (SERVER_CONFIG.smtpHost && SERVER_CONFIG.smtpUser && SERVER_CONFIG.smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: SERVER_CONFIG.smtpHost,
        port: SERVER_CONFIG.smtpPort,
        secure: SERVER_CONFIG.smtpPort === 465,
        auth: {
          user: SERVER_CONFIG.smtpUser,
          pass: SERVER_CONFIG.smtpPass,
        },
      });
      await transporter.sendMail({
        from: SERVER_CONFIG.emailFrom,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      });
      recordLocalOutbox({
        id: `smtp-${Date.now()}`,
        to: payload.to,
        subject: payload.subject,
        provider: "smtp",
        sentAt: new Date().toISOString(),
        previewText: payload.text.slice(0, 280),
      });
      return true;
    } catch (err) {
      console.error("[JMG Email] SMTP send failed:", err);
      return false;
    }
  }

  // 3. Fallback local preview log (when email provider keys are not yet added)
  recordLocalOutbox({
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    to: payload.to,
    subject: payload.subject,
    provider: "local-outbox",
    sentAt: new Date().toISOString(),
    previewText: payload.text.slice(0, 350),
  });
  return true;
}

function buildOrderItemsHtml(order: Order): string {
  const c = PUBLIC_CONFIG.currencySymbol;
  return (order.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #ececec;font-size:14px;color:#111;">
          <strong>${sanitizeHtmlText(item.product_name)}</strong><br/>
          <span style="color:#666;font-size:12px;">Size: ${sanitizeHtmlText(item.size)} &bull; Qty: ${item.quantity}</span>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #ececec;font-size:14px;color:#111;text-align:right;font-weight:600;">
          ${c}${(item.unit_price * item.quantity).toLocaleString("en-IN")}
        </td>
      </tr>`
    )
    .join("");
}

export async function sendOrderConfirmationEmails(order: Order): Promise<{
  customerEmailSent: boolean;
  adminEmailSent: boolean;
}> {
  const c = PUBLIC_CONFIG.currencySymbol;
  const itemsHtml = buildOrderItemsHtml(order);
  const itemsText = (order.items || [])
    .map(
      (i) =>
        `- ${i.product_name} (Size ${i.size} x${i.quantity}): ${c}${i.unit_price * i.quantity}`
    )
    .join("\n");

  const customerHtml = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e5e5;background:#fff;">
      <div style="background:#0d0d0d;color:#fff;padding:24px 28px;">
        <div style="font-size:24px;font-weight:800;letter-spacing:3px;">JMG</div>
        <div style="font-size:11px;letter-spacing:2px;color:#b5b5b5;margin-top:4px;">ORDER CONFIRMED</div>
      </div>
      <div style="padding:28px;">
        <p style="margin:0 0 12px;font-size:15px;color:#111;">Hi ${sanitizeHtmlText(order.customer_name)},</p>
        <p style="margin:0 0 20px;font-size:14px;color:#444;line-height:1.6;">
          Thank you for shopping with <strong>JMG Menswear</strong>. We have received your order
          <strong>#${sanitizeHtmlText(order.order_number)}</strong> and our studio team is preparing it for dispatch.
        </p>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
          ${itemsHtml}
        </table>
        <div style="font-size:14px;color:#444;text-align:right;line-height:1.8;">
          <div>Subtotal: ${c}${order.subtotal.toLocaleString("en-IN")}</div>
          <div>Shipping: ${order.shipping_fee === 0 ? "FREE" : `${c}${order.shipping_fee}`}</div>
          <div style="font-size:17px;font-weight:700;color:#0d0d0d;margin-top:6px;">
            Total (${sanitizeHtmlText(order.payment_method)}${
    order.upi_utr ? ` • UTR ${sanitizeHtmlText(order.upi_utr)}` : ""
  }): ${c}${order.total.toLocaleString("en-IN")}
          </div>
        </div>
        <div style="margin-top:24px;padding:16px;background:#f7f7f7;font-size:13px;color:#333;line-height:1.6;">
          <strong>Shipping Address</strong><br/>
          ${sanitizeHtmlText(order.customer_name)}<br/>
          ${sanitizeHtmlText(order.shipping_address)}<br/>
          ${sanitizeHtmlText(order.city)}, ${sanitizeHtmlText(order.state)} - ${sanitizeHtmlText(order.pincode)}<br/>
          Phone: ${sanitizeHtmlText(order.customer_phone)}
        </div>
      </div>
    </div>
  `;

  const adminHtml = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e5e5;background:#fff;">
      <div style="background:#c92027;color:#fff;padding:20px 28px;">
        <div style="font-size:12px;letter-spacing:2px;font-weight:700;">JMG ADMIN ALERT</div>
        <div style="font-size:20px;font-weight:800;margin-top:4px;">New Order #${sanitizeHtmlText(order.order_number)}</div>
      </div>
      <div style="padding:24px 28px;">
        <p style="font-size:14px;color:#111;margin:0 0 14px;">
          <strong>Customer:</strong> ${sanitizeHtmlText(order.customer_name)} (${sanitizeHtmlText(order.customer_email)})<br/>
          <strong>Phone:</strong> ${sanitizeHtmlText(order.customer_phone)}<br/>
          <strong>Payment:</strong> ${sanitizeHtmlText(order.payment_method)}${
    order.upi_utr
      ? ` (UPI Ref/UTR: ${sanitizeHtmlText(order.upi_utr)})`
      : ""
  }<br/>
          <strong>Total:</strong> ${c}${order.total.toLocaleString("en-IN")}
        </p>
        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
          ${itemsHtml}
        </table>
        <div style="padding:14px;background:#f5f5f5;font-size:13px;color:#222;">
          <strong>Deliver To:</strong> ${sanitizeHtmlText(order.shipping_address)}, ${sanitizeHtmlText(order.city)}, ${sanitizeHtmlText(order.state)} - ${sanitizeHtmlText(order.pincode)}
        </div>
      </div>
    </div>
  `;

  // Dispatch both customer & admin notifications simultaneously
  const [customerRes, adminRes] = await Promise.allSettled([
    sendEmail({
      to: order.customer_email,
      subject: `JMG Store — Order #${order.order_number} Confirmed`,
      html: customerHtml,
      text: `Hi ${order.customer_name}, thank you for shopping at JMG Store. Your order #${order.order_number} is confirmed.\n\nItems:\n${itemsText}\n\nTotal: ${c}${order.total}\nShipping to: ${order.shipping_address}, ${order.city}, ${order.state} - ${order.pincode}\n\nFor help, contact anavkhera77@gmail.com or 9855433760.`,
    }),
    sendEmail({
      to: SERVER_CONFIG.adminEmail,
      subject: `JMG Store: One New Order Placed (#${order.order_number}) — ${c}${order.total}`,
      html: adminHtml,
      text: `One new order has been placed on JMG Store.\n\nOrder #${order.order_number}\nCustomer: ${order.customer_name} (${order.customer_email}, ${order.customer_phone})\nTotal: ${c}${order.total} (${order.payment_method})\n\nItems:\n${itemsText}\n\nAddress: ${order.shipping_address}, ${order.city}, ${order.state} - ${order.pincode}`,
    }),
  ]);

  return {
    customerEmailSent:
      customerRes.status === "fulfilled" && customerRes.value === true,
    adminEmailSent: adminRes.status === "fulfilled" && adminRes.value === true,
  };
}

export async function sendCustomerWelcomeEmail(input: {
  name: string;
  email: string;
  notifyNewProducts: boolean;
}): Promise<boolean> {
  const firstName = sanitizeHtmlText(input.name.split(/\s+/)[0] || input.name);
  const storeUrl = process.env.NEXT_PUBLIC_STORE_URL || "http://127.0.0.1:3000";
  const alertLine = input.notifyNewProducts
    ? "New Product Alerts are ACTIVE — you will receive an email whenever we drop new clothes, pants, or restocks on JMG Store."
    : "New Product Alerts are currently OFF — you can enable them anytime inside your JMG Store account page.";

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e5e5;background:#fff;">
      <div style="background:#0d0d0d;color:#fff;padding:24px 28px;">
        <div style="font-size:24px;font-weight:800;letter-spacing:3px;">JMG STORE</div>
        <div style="font-size:11px;letter-spacing:2px;color:#b5b5b5;margin-top:4px;">CUSTOMER ACCOUNT CREATED</div>
      </div>
      <div style="padding:28px;">
        <p style="margin:0 0 12px;font-size:15px;color:#111;">Hi ${firstName},</p>
        <p style="margin:0 0 16px;font-size:14px;color:#444;line-height:1.6;">
          Welcome to <strong>JMG Store</strong>. Your customer account is ready.
        </p>
        <div style="padding:16px;background:#f7f7f7;border-left:3px solid #151413;font-size:13px;color:#222;line-height:1.6;margin-bottom:20px;">
          ${sanitizeHtmlText(alertLine)}
        </div>
        <a href="${sanitizeHtmlText(storeUrl)}/#catalog" style="display:inline-block;background:#151413;color:#fff;text-decoration:none;padding:12px 22px;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">
          Explore Collection
        </a>
        <p style="margin:24px 0 0;font-size:12px;color:#777;">
          Need help? Contact us at anavkhera77@gmail.com or +91 9855433760.
        </p>
      </div>
    </div>
  `;

  return sendEmail({
    to: input.email,
    subject: "Welcome to JMG Store — Drop Alerts Active",
    html,
    text: `Hi ${input.name},\n\nWelcome to JMG Store! Your customer account is ready.\n\n${alertLine}\n\nShop: ${storeUrl}\nManage email alerts: ${storeUrl}/account\n\nContact: anavkhera77@gmail.com | +91 9855433760`,
  });
}
