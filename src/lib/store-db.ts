import "server-only";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { SERVER_CONFIG, isSupabaseAdminConfigured } from "./server-config";
import { PUBLIC_CONFIG } from "./config";
import { SEED_PRODUCTS, SEED_REVIEWS, RUNWAY_LOOKS } from "./seed-data";
import {
  CustomerAccount,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductCategory,
  Review,
  RunwayLookConfig,
  StoreSettings,
} from "./types";

interface StoredCustomer extends CustomerAccount {
  password_hash: string;
}

interface LocalDbSchema {
  products: Product[];
  reviews: Review[];
  wishlists: { session_token: string; product_id: string; created_at: string }[];
  orders: Order[];
  customers?: StoredCustomer[];
  runway_looks?: RunwayLookConfig[];
  store_settings?: StoreSettings;
}

const SHARED_DATA_DIR =
  process.env.JMG_SHARED_DATA_DIR ||
  path.resolve(process.cwd(), "..", "jmg-shared-data");
const LOCAL_DB_PATH = path.join(SHARED_DATA_DIR, "jmg-local-db.json");

function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseAdminConfigured()) return null;
  return createClient(
    SERVER_CONFIG.supabaseUrl,
    SERVER_CONFIG.supabaseServiceRoleKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

let memoryDbFallback: LocalDbSchema | null = null;

function resolveWritableDbPath(): string {
  try {
    const dir = path.dirname(LOCAL_DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    return LOCAL_DB_PATH;
  } catch {
    const tmpDir = path.join("/tmp", "jmg-shared-data");
    try {
      if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    } catch {}
    return path.join(tmpDir, "jmg-local-db.json");
  }
}

function readLocalDb(): LocalDbSchema {
  if (memoryDbFallback) return memoryDbFallback;
  const initial: LocalDbSchema = {
    products: SEED_PRODUCTS,
    reviews: SEED_REVIEWS,
    wishlists: [],
    orders: [],
    runway_looks: RUNWAY_LOOKS,
  };
  try {
    const dbPath = resolveWritableDbPath();
    if (!fs.existsSync(dbPath)) {
      fs.writeFileSync(dbPath, JSON.stringify(initial, null, 2));
      return initial;
    }
    return JSON.parse(fs.readFileSync(dbPath, "utf8")) as LocalDbSchema;
  } catch {
    memoryDbFallback = initial;
    return memoryDbFallback;
  }
}

function writeLocalDb(data: LocalDbSchema): void {
  memoryDbFallback = data;
  try {
    const dbPath = resolveWritableDbPath();
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
  } catch {
    // Non-fatal on read-only serverless filesystems
  }
}

function attachReviewStats(products: Product[], reviews: Review[]): Product[] {
  const stats = new Map<string, { sum: number; count: number }>();
  for (const r of reviews) {
    const cur = stats.get(r.product_id) || { sum: 0, count: 0 };
    cur.sum += r.rating;
    cur.count += 1;
    stats.set(r.product_id, cur);
  }
  return products.map((p) => {
    const s = stats.get(p.id);
    return {
      ...p,
      rating_avg: s ? Number((s.sum / s.count).toFixed(1)) : 0,
      review_count: s ? s.count : 0,
    };
  });
}

// ============================================================================
// PRODUCTS
// ============================================================================
export async function getAllProducts(options?: {
  category?: string;
  search?: string;
  inStockOnly?: boolean;
  sort?: string;
}): Promise<Product[]> {
  const sb = getSupabaseAdmin();
  let products: Product[] = [];
  let reviews: Review[] = [];

  if (sb) {
    const [{ data: prodRows, error: prodErr }, { data: revRows }] =
      await Promise.all([
        sb.from("products").select("*").order("created_at", { ascending: false }),
        sb.from("reviews").select("id,product_id,rating"),
      ]);
    if (prodErr) throw new Error(prodErr.message);
    products = (prodRows || []) as Product[];
    reviews = (revRows || []) as Review[];
  } else {
    const db = readLocalDb();
    products = db.products;
    reviews = db.reviews;
  }

  let enriched = attachReviewStats(products, reviews);

  if (options?.category && options.category !== "all") {
    enriched = enriched.filter((p) => p.category === options.category);
  }
  if (options?.inStockOnly) {
    enriched = enriched.filter((p) => p.in_stock && p.stock_quantity > 0);
  }
  if (options?.search) {
    const q = options.search.trim().toLowerCase();
    enriched = enriched.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }

  switch (options?.sort) {
    case "price_asc":
      enriched.sort((a, b) => a.price - b.price);
      break;
    case "price_desc":
      enriched.sort((a, b) => b.price - a.price);
      break;
    case "savings":
      enriched.sort((a, b) => {
        const savA =
          a.compare_at_price > a.price
            ? (a.compare_at_price - a.price) / a.compare_at_price
            : 0;
        const savB =
          b.compare_at_price > b.price
            ? (b.compare_at_price - b.price) / b.compare_at_price
            : 0;
        return savB - savA;
      });
      break;
    default:
      enriched.sort((a, b) => Number(b.featured) - Number(a.featured));
  }

  return enriched;
}

export async function getProductBySlug(slug: string): Promise<{
  product: Product | null;
  reviews: Review[];
}> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: prod } = await sb
      .from("products")
      .select("*")
      .eq("slug", slug)
      .single();
    if (!prod) return { product: null, reviews: [] };
    const { data: revRows } = await sb
      .from("reviews")
      .select("id,product_id,author_name,rating,title,comment,verified_purchase,created_at")
      .eq("product_id", prod.id)
      .order("created_at", { ascending: false });
    const reviews = (revRows || []) as Review[];
    const [enriched] = attachReviewStats([prod as Product], reviews);
    return { product: enriched, reviews };
  }

  const db = readLocalDb();
  const prod = db.products.find((p) => p.slug === slug) || null;
  if (!prod) return { product: null, reviews: [] };
  const reviews = db.reviews
    .filter((r) => r.product_id === prod.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const [enriched] = attachReviewStats([prod], reviews);
  return { product: enriched, reviews };
}

export async function createProduct(input: {
  name: string;
  category: ProductCategory;
  description: string;
  fabric_details: string;
  price: number;
  compare_at_price: number;
  in_stock: boolean;
  stock_quantity: number;
  sizes: string[];
  colors: string[];
  image_url: string;
  badge?: string | null;
  featured: boolean;
}): Promise<Product> {
  const baseSlug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("products")
      .insert({
        ...input,
        slug,
        gallery_urls: [input.image_url],
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as Product;
  }

  const db = readLocalDb();
  const newProd: Product = {
    id: crypto.randomUUID(),
    slug,
    ...input,
    gallery_urls: [input.image_url],
    created_at: now,
    updated_at: now,
  };
  db.products.unshift(newProd);
  writeLocalDb(db);
  return newProd;
}

export async function updateProduct(
  id: string,
  patch: Partial<Omit<Product, "id" | "slug" | "created_at">>
): Promise<Product | null> {
  const now = new Date().toISOString();
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("products")
      .update({ ...patch, updated_at: now })
      .eq("id", id)
      .select("*")
      .single();
    if (error) return null;
    return data as Product;
  }

  const db = readLocalDb();
  const idx = db.products.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  db.products[idx] = {
    ...db.products[idx],
    ...patch,
    updated_at: now,
  };
  writeLocalDb(db);
  return db.products[idx];
}

export async function deleteProduct(id: string): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("products").delete().eq("id", id);
    return !error;
  }
  const db = readLocalDb();
  const before = db.products.length;
  db.products = db.products.filter((p) => p.id !== id);
  db.reviews = db.reviews.filter((r) => r.product_id !== id);
  writeLocalDb(db);
  return db.products.length < before;
}

// ============================================================================
// REVIEWS
// ============================================================================
export async function createReview(input: {
  product_id: string;
  author_name: string;
  author_email?: string;
  rating: number;
  title: string;
  comment: string;
}): Promise<Review> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: paidOrder } = input.author_email
      ? await sb
          .from("orders")
          .select("id")
          .eq("customer_email", input.author_email.toLowerCase())
          .limit(1)
      : { data: null };

    const { data, error } = await sb
      .from("reviews")
      .insert({
        product_id: input.product_id,
        author_name: input.author_name,
        author_email: input.author_email?.toLowerCase() || null,
        rating: input.rating,
        title: input.title,
        comment: input.comment,
        verified_purchase: Boolean(paidOrder && paidOrder.length > 0),
      })
      .select("id,product_id,author_name,rating,title,comment,verified_purchase,created_at")
      .single();
    if (error) throw new Error(error.message);
    return data as Review;
  }

  const db = readLocalDb();
  const verified = Boolean(
    input.author_email &&
      db.orders.some(
        (o) => o.customer_email.toLowerCase() === input.author_email?.toLowerCase()
      )
  );
  const review: Review = {
    id: crypto.randomUUID(),
    product_id: input.product_id,
    author_name: input.author_name,
    rating: input.rating,
    title: input.title,
    comment: input.comment,
    verified_purchase: verified,
    created_at: new Date().toISOString(),
  };
  db.reviews.unshift(review);
  writeLocalDb(db);
  return review;
}

export async function getAllReviews(): Promise<(Review & { product_name?: string })[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const [{ data: revRows }, { data: prodRows }] = await Promise.all([
      sb
        .from("reviews")
        .select("id,product_id,author_name,rating,title,comment,verified_purchase,created_at")
        .order("created_at", { ascending: false }),
      sb.from("products").select("id,name"),
    ]);
    const nameMap = new Map<string, string>(
      (prodRows || []).map((p: { id: string; name: string }) => [p.id, p.name])
    );
    return ((revRows || []) as Review[]).map((r) => ({
      ...r,
      product_name: nameMap.get(r.product_id) || "Product",
    }));
  }

  const db = readLocalDb();
  const nameMap = new Map(db.products.map((p) => [p.id, p.name]));
  return db.reviews.map((r) => ({
    ...r,
    product_name: nameMap.get(r.product_id) || "Product",
  }));
}

export async function deleteReview(id: string): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("reviews").delete().eq("id", id);
    return !error;
  }
  const db = readLocalDb();
  const before = db.reviews.length;
  db.reviews = db.reviews.filter((r) => r.id !== id);
  writeLocalDb(db);
  return db.reviews.length < before;
}

// ============================================================================
// WISHLISTS
// ============================================================================
export async function getWishlistProductIds(sessionToken: string): Promise<string[]> {
  if (!sessionToken) return [];
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("wishlists")
      .select("product_id")
      .eq("session_token", sessionToken);
    return (data || []).map((r: { product_id: string }) => r.product_id);
  }

  const db = readLocalDb();
  return db.wishlists
    .filter((w) => w.session_token === sessionToken)
    .map((w) => w.product_id);
}

export async function toggleWishlistItem(
  sessionToken: string,
  productId: string
): Promise<{ wishlisted: boolean; productIds: string[] }> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: existing } = await sb
      .from("wishlists")
      .select("id")
      .eq("session_token", sessionToken)
      .eq("product_id", productId)
      .maybeSingle();
    let wishlisted = false;
    if (existing) {
      await sb.from("wishlists").delete().eq("id", existing.id);
      wishlisted = false;
    } else {
      await sb
        .from("wishlists")
        .insert({ session_token: sessionToken, product_id: productId });
      wishlisted = true;
    }
    const productIds = await getWishlistProductIds(sessionToken);
    return { wishlisted, productIds };
  }

  const db = readLocalDb();
  const idx = db.wishlists.findIndex(
    (w) => w.session_token === sessionToken && w.product_id === productId
  );
  let wishlisted = false;
  if (idx >= 0) {
    db.wishlists.splice(idx, 1);
    wishlisted = false;
  } else {
    db.wishlists.push({
      session_token: sessionToken,
      product_id: productId,
      created_at: new Date().toISOString(),
    });
    wishlisted = true;
  }
  writeLocalDb(db);
  return {
    wishlisted,
    productIds: db.wishlists
      .filter((w) => w.session_token === sessionToken)
      .map((w) => w.product_id),
  };
}

// ============================================================================
// ORDERS (Server-side price & stock verification)
// ============================================================================
export async function calculateVerifiedOrderTotal(
  items: { productId: string; size: string; quantity: number }[]
): Promise<{ subtotal: number; shippingFee: number; total: number }> {
  const all = await getAllProducts();
  const map = new Map(all.map((p) => [p.id, p]));
  let subtotal = 0;
  for (const item of items) {
    const prod = map.get(item.productId);
    if (!prod) throw new Error("One of the selected products no longer exists.");
    if (!prod.in_stock || prod.stock_quantity < item.quantity) {
      throw new Error(`Insufficient stock for "${prod.name}".`);
    }
    subtotal += prod.price * item.quantity;
  }
  const shippingFee =
    subtotal >= PUBLIC_CONFIG.freeShippingThreshold
      ? 0
      : PUBLIC_CONFIG.standardShippingFee;
  return { subtotal, shippingFee, total: subtotal + shippingFee };
}

export async function createOrderAndAdjustStock(input: {
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: string;
  city: string;
  state: string;
  pincode: string;
  payment_method: string;
  upi_utr?: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  items: { productId: string; size: string; quantity: number }[];
}): Promise<Order> {
  const sb = getSupabaseAdmin();
  const orderNumber = `JMG-${Date.now().toString().slice(-6)}-${Math.floor(
    100 + Math.random() * 900
  )}`;
  const cleanUtr = input.upi_utr?.trim() || null;
  const cleanRzpOrder = input.razorpay_order_id?.trim() || null;
  const cleanRzpPay = input.razorpay_payment_id?.trim() || null;
  const paymentStatus = cleanRzpPay
    ? "paid"
    : input.payment_method === "UPI"
    ? "upi_submitted"
    : "cod_pending";

  if (sb) {
    if (cleanRzpPay) {
      const { data: dupPay } = await sb
        .from("orders")
        .select("id")
        .eq("razorpay_payment_id", cleanRzpPay)
        .limit(1);
      if (dupPay && dupPay.length > 0) {
        throw new Error("This payment has already been processed.");
      }
    }
    if (cleanUtr) {
      const { data: dup } = await sb
        .from("orders")
        .select("id")
        .eq("upi_utr", cleanUtr)
        .limit(1);
      if (dup && dup.length > 0) {
        throw new Error("This UPI transaction ID has already been used.");
      }
    }
    const productIds = input.items.map((i) => i.productId);
    const { data: dbProducts, error: fetchErr } = await sb
      .from("products")
      .select("*")
      .in("id", productIds);
    if (fetchErr || !dbProducts) {
      throw new Error("Could not verify product inventory.");
    }
    const prodMap = new Map<string, Product>(
      (dbProducts as Product[]).map((p) => [p.id, p])
    );

    let subtotal = 0;
    const verifiedItems: Omit<OrderItem, "id" | "order_id">[] = [];
    for (const reqItem of input.items) {
      const prod = prodMap.get(reqItem.productId);
      if (!prod) throw new Error("One of the selected products no longer exists.");
      if (!prod.in_stock || prod.stock_quantity < reqItem.quantity) {
        throw new Error(`Insufficient stock for "${prod.name}".`);
      }
      subtotal += prod.price * reqItem.quantity;
      verifiedItems.push({
        product_id: prod.id,
        product_name: prod.name,
        size: reqItem.size,
        quantity: reqItem.quantity,
        unit_price: prod.price,
      });
    }

    const shippingFee =
      subtotal >= PUBLIC_CONFIG.freeShippingThreshold
        ? 0
        : PUBLIC_CONFIG.standardShippingFee;
    const total = subtotal + shippingFee;

    const { data: orderRow, error: orderErr } = await sb
      .from("orders")
      .insert({
        order_number: orderNumber,
        customer_name: input.customer_name,
        customer_email: input.customer_email.toLowerCase(),
        customer_phone: input.customer_phone,
        shipping_address: input.shipping_address,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        payment_method: input.payment_method,
        upi_utr: cleanUtr,
        razorpay_order_id: cleanRzpOrder,
        razorpay_payment_id: cleanRzpPay,
        payment_status: paymentStatus,
        subtotal,
        shipping_fee: shippingFee,
        total,
        status: "confirmed",
      })
      .select("*")
      .single();
    if (orderErr || !orderRow) throw new Error(orderErr?.message || "Order insert failed");

    const { data: insertedItems } = await sb
      .from("order_items")
      .insert(verifiedItems.map((vi) => ({ ...vi, order_id: orderRow.id })))
      .select("*");

    // Deduct stock quantities
    for (const reqItem of input.items) {
      const prod = prodMap.get(reqItem.productId)!;
      const remaining = Math.max(0, prod.stock_quantity - reqItem.quantity);
      await sb
        .from("products")
        .update({
          stock_quantity: remaining,
          in_stock: remaining > 0 ? prod.in_stock : false,
        })
        .eq("id", prod.id);
    }

    return {
      ...(orderRow as Order),
      items: (insertedItems || []) as OrderItem[],
    };
  }

  // Local fallback DB
  const db = readLocalDb();
  if (
    cleanRzpPay &&
    db.orders.some((o) => o.razorpay_payment_id === cleanRzpPay)
  ) {
    throw new Error("This payment has already been processed.");
  }
  if (
    cleanUtr &&
    db.orders.some(
      (o) => o.upi_utr && o.upi_utr.toLowerCase() === cleanUtr.toLowerCase()
    )
  ) {
    throw new Error("This UPI transaction ID has already been used.");
  }
  let subtotal = 0;
  const orderId = crypto.randomUUID();
  const orderItems: OrderItem[] = [];

  for (const reqItem of input.items) {
    const prod = db.products.find((p) => p.id === reqItem.productId);
    if (!prod) throw new Error("One of the selected products no longer exists.");
    if (!prod.in_stock || prod.stock_quantity < reqItem.quantity) {
      throw new Error(`Insufficient stock for "${prod.name}".`);
    }
    subtotal += prod.price * reqItem.quantity;
    orderItems.push({
      id: crypto.randomUUID(),
      order_id: orderId,
      product_id: prod.id,
      product_name: prod.name,
      size: reqItem.size,
      quantity: reqItem.quantity,
      unit_price: prod.price,
    });
  }

  // Deduct stock after validation passes for all items
  for (const reqItem of input.items) {
    const prod = db.products.find((p) => p.id === reqItem.productId)!;
    prod.stock_quantity = Math.max(0, prod.stock_quantity - reqItem.quantity);
    if (prod.stock_quantity === 0) prod.in_stock = false;
    prod.updated_at = new Date().toISOString();
  }

  const shippingFee =
    subtotal >= PUBLIC_CONFIG.freeShippingThreshold
      ? 0
      : PUBLIC_CONFIG.standardShippingFee;
  const total = subtotal + shippingFee;

  const order: Order = {
    id: orderId,
    order_number: orderNumber,
    customer_name: input.customer_name,
    customer_email: input.customer_email.toLowerCase(),
    customer_phone: input.customer_phone,
    shipping_address: input.shipping_address,
    city: input.city,
    state: input.state,
    pincode: input.pincode,
    payment_method: input.payment_method,
    upi_utr: cleanUtr,
    razorpay_order_id: cleanRzpOrder,
    razorpay_payment_id: cleanRzpPay,
    payment_status: paymentStatus,
    subtotal,
    shipping_fee: shippingFee,
    total,
    status: "confirmed",
    customer_email_sent: false,
    admin_email_sent: false,
    created_at: new Date().toISOString(),
    items: orderItems,
  };

  db.orders.unshift(order);
  writeLocalDb(db);
  return order;
}

export async function updateOrderEmailFlags(
  orderId: string,
  customerSent: boolean,
  adminSent: boolean
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb
      .from("orders")
      .update({
        customer_email_sent: customerSent,
        admin_email_sent: adminSent,
      })
      .eq("id", orderId);
    return;
  }
  const db = readLocalDb();
  const order = db.orders.find((o) => o.id === orderId);
  if (order) {
    order.customer_email_sent = customerSent;
    order.admin_email_sent = adminSent;
    writeLocalDb(db);
  }
}

export async function getAllOrders(): Promise<Order[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: orderRows } = await sb
      .from("orders")
      .select("*, items:order_items(*)")
      .order("created_at", { ascending: false });
    return (orderRows || []) as Order[];
  }
  const db = readLocalDb();
  return db.orders;
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<Order | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("orders")
      .update({ status })
      .eq("id", orderId)
      .select("*")
      .single();
    if (error) return null;
    return data as Order;
  }
  const db = readLocalDb();
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) return null;
  order.status = status;
  writeLocalDb(db);
  return order;
}

// ============================================================================
// RUNWAY LOOKS (Editable by Admin / Styled with JMG Shop products)
// ============================================================================
export async function getRunwayLooks(): Promise<RunwayLookConfig[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("runway_looks")
      .select("*")
      .order("num", { ascending: true });
    if (data && data.length > 0) {
      return data as RunwayLookConfig[];
    }
    return RUNWAY_LOOKS;
  }
  const db = readLocalDb();
  if (!db.runway_looks || db.runway_looks.length === 0) {
    db.runway_looks = RUNWAY_LOOKS;
    writeLocalDb(db);
  }
  return db.runway_looks;
}

export async function updateRunwayLook(
  num: string,
  patch: Partial<Omit<RunwayLookConfig, "num">>
): Promise<RunwayLookConfig | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("runway_looks")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("num", num)
      .select("*")
      .single();
    if (error) return null;
    return data as RunwayLookConfig;
  }
  const db = readLocalDb();
  if (!db.runway_looks) db.runway_looks = [...RUNWAY_LOOKS];
  const idx = db.runway_looks.findIndex((l) => l.num === num);
  if (idx === -1) return null;
  db.runway_looks[idx] = { ...db.runway_looks[idx], ...patch };
  writeLocalDb(db);
  return db.runway_looks[idx];
}

// ============================================================================
// STORE SETTINGS (UPI Merchant ID)
// ============================================================================
const DEFAULT_SETTINGS: StoreSettings = {
  upi_id: process.env.NEXT_PUBLIC_UPI_ID || "anavkhera77@oksbi",
  upi_payee_name: "JMG Store",
};

export async function getStoreSettings(): Promise<StoreSettings> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("store_settings")
      .select("upi_id,upi_payee_name")
      .eq("id", "default")
      .maybeSingle();
    if (data) return data as StoreSettings;
    return DEFAULT_SETTINGS;
  }
  const db = readLocalDb();
  return db.store_settings || DEFAULT_SETTINGS;
}

export async function updateStoreSettings(
  patch: Partial<StoreSettings>
): Promise<StoreSettings> {
  const current = await getStoreSettings();
  const next: StoreSettings = {
    upi_id: (patch.upi_id ?? current.upi_id).trim(),
    upi_payee_name: (patch.upi_payee_name ?? current.upi_payee_name).trim(),
  };
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from("store_settings").upsert({
      id: "default",
      upi_id: next.upi_id,
      upi_payee_name: next.upi_payee_name,
      updated_at: new Date().toISOString(),
    });
    return next;
  }
  const db = readLocalDb();
  db.store_settings = next;
  writeLocalDb(db);
  return next;
}

// ============================================================================
// CUSTOMER ACCOUNTS & NEW PRODUCT ALERT SUBSCRIBERS
// ============================================================================
function toPublicCustomer(c: StoredCustomer): CustomerAccount {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone ?? null,
    notify_new_products: Boolean(c.notify_new_products),
    created_at: c.created_at,
    updated_at: c.updated_at,
  };
}

export async function createCustomerAccount(input: {
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  notify_new_products: boolean;
}): Promise<CustomerAccount> {
  const emailLower = input.email.trim().toLowerCase();
  const now = new Date().toISOString();
  const sb = getSupabaseAdmin();

  if (sb) {
    const { data: existing } = await sb
      .from("customers")
      .select("id")
      .eq("email", emailLower)
      .maybeSingle();
    if (existing) {
      throw new Error("An account with this email already exists.");
    }
    const { data, error } = await sb
      .from("customers")
      .insert({
        name: input.name.trim(),
        email: emailLower,
        phone: input.phone?.trim() || null,
        password_hash: input.passwordHash,
        notify_new_products: input.notify_new_products,
      })
      .select("id,name,email,phone,notify_new_products,created_at,updated_at")
      .single();
    if (error) {
      if (error.message.toLowerCase().includes("duplicate")) {
        throw new Error("An account with this email already exists.");
      }
      throw new Error(error.message);
    }
    return data as CustomerAccount;
  }

  const db = readLocalDb();
  const list = db.customers || [];
  if (list.some((c) => c.email.toLowerCase() === emailLower)) {
    throw new Error("An account with this email already exists.");
  }
  const created: StoredCustomer = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    email: emailLower,
    phone: input.phone?.trim() || null,
    password_hash: input.passwordHash,
    notify_new_products: input.notify_new_products,
    created_at: now,
    updated_at: now,
  };
  list.unshift(created);
  db.customers = list;
  writeLocalDb(db);
  return toPublicCustomer(created);
}

export async function getCustomerAuthRecordByEmail(
  email: string
): Promise<StoredCustomer | null> {
  const emailLower = email.trim().toLowerCase();
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("customers")
      .select("id,name,email,phone,password_hash,notify_new_products,created_at,updated_at")
      .eq("email", emailLower)
      .maybeSingle();
    return (data as StoredCustomer) || null;
  }
  const db = readLocalDb();
  return (db.customers || []).find((c) => c.email.toLowerCase() === emailLower) || null;
}

export async function getCustomerById(
  id: string
): Promise<CustomerAccount | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("customers")
      .select("id,name,email,phone,notify_new_products,created_at,updated_at")
      .eq("id", id)
      .maybeSingle();
    return (data as CustomerAccount) || null;
  }
  const db = readLocalDb();
  const found = (db.customers || []).find((c) => c.id === id);
  return found ? toPublicCustomer(found) : null;
}

export async function updateCustomerPreferences(
  id: string,
  patch: {
    name?: string;
    phone?: string | null;
    notify_new_products?: boolean;
  }
): Promise<CustomerAccount | null> {
  const now = new Date().toISOString();
  const sb = getSupabaseAdmin();
  if (sb) {
    const updatePayload: Record<string, unknown> = { updated_at: now };
    if (typeof patch.name === "string") updatePayload.name = patch.name.trim();
    if (patch.phone !== undefined) updatePayload.phone = patch.phone?.trim() || null;
    if (typeof patch.notify_new_products === "boolean") {
      updatePayload.notify_new_products = patch.notify_new_products;
    }
    const { data, error } = await sb
      .from("customers")
      .update(updatePayload)
      .eq("id", id)
      .select("id,name,email,phone,notify_new_products,created_at,updated_at")
      .single();
    if (error) return null;
    return data as CustomerAccount;
  }

  const db = readLocalDb();
  const list = db.customers || [];
  const idx = list.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  list[idx] = {
    ...list[idx],
    ...(typeof patch.name === "string" ? { name: patch.name.trim() } : {}),
    ...(patch.phone !== undefined ? { phone: patch.phone?.trim() || null } : {}),
    ...(typeof patch.notify_new_products === "boolean"
      ? { notify_new_products: patch.notify_new_products }
      : {}),
    updated_at: now,
  };
  db.customers = list;
  writeLocalDb(db);
  return toPublicCustomer(list[idx]);
}

export async function getOrdersByCustomerEmail(email: string): Promise<Order[]> {
  const emailLower = email.trim().toLowerCase();
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("orders")
      .select("*, order_items(*)")
      .eq("customer_email", emailLower)
      .order("created_at", { ascending: false });
    if (error) return [];
    return (data || []).map((row) => ({
      ...(row as Order),
      items: (row as { order_items?: OrderItem[] }).order_items || [],
    }));
  }
  const db = readLocalDb();
  return db.orders
    .filter((o) => o.customer_email.toLowerCase() === emailLower)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getSubscribedCustomers(): Promise<CustomerAccount[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("customers")
      .select("id,name,email,phone,notify_new_products,created_at,updated_at")
      .eq("notify_new_products", true)
      .order("created_at", { ascending: false });
    return (data || []) as CustomerAccount[];
  }
  const db = readLocalDb();
  return (db.customers || [])
    .filter((c) => c.notify_new_products)
    .map(toPublicCustomer);
}

export async function getAllCustomers(): Promise<CustomerAccount[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("customers")
      .select("id,name,email,phone,notify_new_products,created_at,updated_at")
      .order("created_at", { ascending: false });
    return (data || []) as CustomerAccount[];
  }
  const db = readLocalDb();
  return (db.customers || []).map(toPublicCustomer);
}
