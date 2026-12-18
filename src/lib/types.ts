export type ProductCategory =
  | "tees"
  | "hoodies"
  | "bottoms"
  | "outerwear"
  | "footwear";

export interface Product {
  id: string;
  slug: string;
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
  gallery_urls: string[];
  badge?: string | null;
  featured: boolean;
  rating_avg?: number;
  review_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: string;
  product_id: string;
  author_name: string;
  rating: number;
  title: string;
  comment: string;
  verified_purchase: boolean;
  created_at: string;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  price: number;
  compareAtPrice: number;
  imageUrl: string;
  size: string;
  quantity: number;
}

export type OrderStatus =
  | "confirmed"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  size: string;
  quantity: number;
  unit_price: number;
}

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: string;
  city: string;
  state: string;
  pincode: string;
  payment_method: string;
  upi_utr?: string | null;
  razorpay_order_id?: string | null;
  razorpay_payment_id?: string | null;
  payment_status?: string;
  subtotal: number;
  shipping_fee: number;
  total: number;
  status: OrderStatus;
  customer_email_sent: boolean;
  admin_email_sent: boolean;
  created_at: string;
  items?: OrderItem[];
}

export interface RunwayPinConfig {
  productId: string;
  left: number;
  top: number;
  tag?: string;
}

export interface RunwayLookConfig {
  num: string;
  name: string;
  description: string;
  model640: string;
  model1080: string;
  pieces: RunwayPinConfig[];
}

export interface StoreSettings {
  upi_id: string;
  upi_payee_name: string;
}

export interface CustomerAccount {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  notify_new_products: boolean;
  created_at: string;
  updated_at?: string;
}
