# JMG Store — Men's Runway & Streetwear E-Commerce

Production-ready Next.js App Router storefront for **JMG Store** featuring:
- **Stylish JMG Store Header** (`Syne` + `Plus Jakarta Sans` typography)
- **Interactive 3D Runway ("Try the Look.") Carousel** with depth blur, drag/swipe, lightbox pins, and instant single-piece or full-look add-to-bag
- **Shop All Clothes & Pants Grid** with live filtering, sorting, discount badges, and quick size selection
- **Passwordless Customer Checkout** (`/checkout`) — no password prompt for buyers
- **Simultaneous Dual Order Emails** (Customer receipt + Admin instant order alert via Resend or SMTP)
- **Customer Reviews & Wishlist** backed by Supabase PostgreSQL
- **Protected Admin Portal** (`/admin` & `/admin/login`) with HMAC-signed `httpOnly` session cookies, rate limiting, and full clothes/pants CRUD + instant `In Stock / Out of Stock` toggles

---

## 1. Connect Your Supabase Database

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run:
   1. `supabase/schema.sql` (creates tables, triggers, indexes, and strict Row-Level Security)
   2. `supabase/seed.sql` (seeds initial JMG clothes, pants, and reviews)
3. Add your keys either in `.env.local` (recommended for hosting) or in `src/lib/config.ts` / `src/lib/server-config.ts`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
   ```

> **Security Note:** Never prefix `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `SMTP_PASS`, `ADMIN_PASSWORD`, or `SESSION_SECRET` with `NEXT_PUBLIC_`.

---

## 2. Configure Email Delivery (Customer + Admin Simultaneous Alerts)

Choose either **Resend** or **SMTP** (e.g., Gmail App Password, Brevo, Zoho, Hostinger) in `.env.local`:

```env
# Option A: Resend
RESEND_API_KEY=re_xxxxxxxxx
EMAIL_FROM="JMG Store <orders@yourdomain.com>"

# Option B: SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your-app-password
```

---

## 3. Configure Admin Login Credentials

Set your own credentials in `.env.local` (or hosting environment variables) before deploying:

```env
ADMIN_EMAIL=admin@jmgstore.com
ADMIN_PASSWORD=YourStrongUniquePassword!2026
SESSION_SECRET=64-char-random-hex-secret
```

---

## 4. Run Locally & Deploy

```bash
npm install
npm run dev
```

For production hosting (Vercel, Render, Railway, or VPS):
```bash
npm run build
npm run start
```
