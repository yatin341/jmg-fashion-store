-- =============================================================================
-- JMG STORE — COMPLETE ONE-CLICK SUPABASE SETUP (TABLES + STORAGE + 20 PRODUCTS)
-- Paste this entire script into Supabase SQL Editor and click RUN.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PRODUCTS
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('tees', 'hoodies', 'bottoms', 'outerwear', 'footwear')),
  description TEXT NOT NULL,
  fabric_details TEXT NOT NULL DEFAULT '100% Combed Heavyweight Cotton • Pre-shrunk',
  price INTEGER NOT NULL CHECK (price >= 0),
  compare_at_price INTEGER NOT NULL CHECK (compare_at_price >= 0),
  in_stock BOOLEAN NOT NULL DEFAULT true,
  stock_quantity INTEGER NOT NULL DEFAULT 25 CHECK (stock_quantity >= 0),
  sizes TEXT[] NOT NULL DEFAULT ARRAY['S', 'M', 'L', 'XL'],
  colors TEXT[] NOT NULL DEFAULT ARRAY['Obsidian Black'],
  image_url TEXT NOT NULL,
  gallery_urls TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  badge TEXT,
  featured BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. REVIEWS
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_email TEXT,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL,
  comment TEXT NOT NULL,
  verified_purchase BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. WISHLISTS
CREATE TABLE IF NOT EXISTS public.wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_token TEXT NOT NULL,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_token, product_id)
);

-- 4. ORDERS
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'UPI',
  upi_utr TEXT,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT UNIQUE,
  payment_status TEXT NOT NULL DEFAULT 'pending',
  subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
  shipping_fee INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  total INTEGER NOT NULL CHECK (total >= 0),
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'packed', 'shipped', 'delivered', 'cancelled')),
  customer_email_sent BOOLEAN NOT NULL DEFAULT false,
  admin_email_sent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ORDER ITEMS
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  size TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0)
);

-- 6. RUNWAY LOOKS
CREATE TABLE IF NOT EXISTS public.runway_looks (
  num TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  model640 TEXT NOT NULL,
  model1080 TEXT NOT NULL,
  pieces JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. STORE SETTINGS
CREATE TABLE IF NOT EXISTS public.store_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  upi_id TEXT NOT NULL DEFAULT 'anavkhera77@oksbi',
  upi_payee_name TEXT NOT NULL DEFAULT 'JMG Store',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. CUSTOMERS (Storefront Accounts & Drop Alerts)
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  notify_new_products BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INDEXES & TRIGGERS
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products(slug);
CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON public.reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_wishlists_session ON public.wishlists(session_token);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customers_email ON public.customers(email);
CREATE INDEX IF NOT EXISTS idx_customers_notify ON public.customers(notify_new_products) WHERE notify_new_products = true;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ROW LEVEL SECURITY (RLS)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.runway_looks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read products" ON public.products;
CREATE POLICY "Public read products" ON public.products FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read reviews" ON public.reviews;
CREATE POLICY "Public read reviews" ON public.reviews FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read store_settings" ON public.store_settings;
CREATE POLICY "Public read store_settings" ON public.store_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read runway_looks" ON public.runway_looks;
CREATE POLICY "Public read runway_looks" ON public.runway_looks FOR SELECT USING (true);

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT ON public.products, public.reviews, public.runway_looks, public.store_settings TO anon, authenticated;

-- STORAGE BUCKET FOR PHONE / ADMIN PRODUCT UPLOADS
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

-- 20 EDITABLE PRODUCTS
INSERT INTO public.products (
  id, slug, name, category, description, fabric_details,
  price, compare_at_price, in_stock, stock_quantity,
  sizes, colors, image_url, gallery_urls, badge, featured
)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'heavyweight-washed-black-boxy-tee', 'Heavyweight Washed Black Boxy Tee', 'tees', 'Drop-shoulder boxy tee crafted from 280 GSM enzyme-washed combed cotton with a thick ribbed collar.', '280 GSM 100% Combed French Terry • Pre-shrunk', 1199, 1599, true, 42, ARRAY['S','M','L','XL','XXL'], ARRAY['Washed Black'], '/images/prod-tee-black.jpg', ARRAY['/images/prod-tee-black.jpg'], 'BESTSELLER', true),
  ('11111111-1111-4111-8111-111111111102', 'raw-seam-bone-oversized-tee', 'Raw-Seam Bone Oversized Tee', 'tees', 'Drop-shoulder bone cotton tee featuring reverse shoulder seams and clean structured drape.', '260 GSM 100% Ring-Spun Cotton • Relaxed Fit', 1099, 1499, true, 35, ARRAY['S','M','L','XL'], ARRAY['Bone White'], '/images/prod-tee-bone.jpg', ARRAY['/images/prod-tee-bone.jpg'], 'NEW', true),
  ('11111111-1111-4111-8111-111111111103', 'oxblood-480gsm-boxy-hoodie', 'Oxblood 480 GSM Boxy Hoodie', 'hoodies', 'Dense 480 GSM brushed fleece hoodie with double-layered hood and cropped boxy waist.', '480 GSM Brushed Fleece • Ribbed Cuffs', 2499, 3299, true, 18, ARRAY['S','M','L','XL'], ARRAY['Oxblood Burgundy'], '/images/prod-hoodie-burgundy.jpg', ARRAY['/images/prod-hoodie-burgundy.jpg'], 'WINTER DROP', true),
  ('11111111-1111-4111-8111-111111111104', 'tactical-charcoal-utility-cargos', 'Tactical Charcoal Utility Cargos', 'bottoms', 'Wide-leg cargo pants with articulated knee pleats, concealed-snap bellows pockets, and ankle drawcords.', '310 GSM Cotton Ripstop Twill • Reinforced Seams', 2199, 2899, true, 27, ARRAY['28','30','32','34','36'], ARRAY['Slate Charcoal'], '/images/prod-cargo-charcoal.jpg', ARRAY['/images/prod-cargo-charcoal.jpg'], 'TRENDING', true),
  ('11111111-1111-4111-8111-111111111105', 'olive-cropped-technical-overshirt', 'Olive Cropped Technical Overshirt', 'outerwear', 'Structured utility overshirt jacket cut in water-repellent cotton-nylon blend with twin chest pockets.', 'Water-Repellent Cotton-Nylon • Two-Way Zip', 2999, 3999, true, 14, ARRAY['M','L','XL'], ARRAY['Field Olive'], '/images/prod-jacket-olive.jpg', ARRAY['/images/prod-jacket-olive.jpg'], 'LIMITED', true),
  ('11111111-1111-4111-8111-111111111106', 'vintage-indigo-wide-selvedge-denim', 'Vintage Indigo Wide-Leg Denim', 'bottoms', '13.5 oz indigo denim in a clean wide-straight silhouette with subtle enzyme fade.', '13.5 oz 100% Cotton Rigid Denim', 2599, 3499, true, 22, ARRAY['28','30','32','34','36'], ARRAY['Vintage Indigo'], '/images/prod-denim-indigo.jpg', ARRAY['/images/prod-denim-indigo.jpg'], 'NEW', true),
  ('11111111-1111-4111-8111-111111111107', 'heather-ash-420gsm-crewneck', 'Heather Ash 420 GSM Crewneck', 'hoodies', 'Boxy crewneck sweatshirt in 420 GSM loop-back French terry with V-stitch collar insert.', '420 GSM Loop-Back French Terry • Zero-Shrink', 1899, 2499, true, 31, ARRAY['S','M','L','XL'], ARRAY['Heather Ash'], '/images/prod-crew-grey.jpg', ARRAY['/images/prod-crew-grey.jpg'], NULL, true),
  ('11111111-1111-4111-8111-111111111108', 'sand-pleated-tailored-chinos', 'Sand Pleated Relaxed Chinos', 'bottoms', 'Elevated menswear trousers with deep single front pleats and breathable brushed cotton twill.', '290 GSM Brushed Stretch Twill • Relaxed Taper', 1999, 2599, true, 19, ARRAY['28','30','32','34','36'], ARRAY['Warm Sand'], '/images/prod-chino-sand.jpg', ARRAY['/images/prod-chino-sand.jpg'], NULL, false),
  ('11111111-1111-4111-8111-111111111109', 'jmg-relaxed-ripstop-pant', 'JMG Relaxed Ripstop Pant', 'bottoms', 'Everyday straight-wide ripstop trousers with reinforced stitching and clean waist fit.', '300 GSM Cotton Ripstop • Relaxed Straight', 2299, 2899, true, 29, ARRAY['28','30','32','34','36'], ARRAY['Slate Black'], '/images/banner-cargos.jpg', ARRAY['/images/banner-cargos.jpg'], 'POPULAR', true),
  ('11111111-1111-4111-8111-111111111110', 'obsidian-mockneck-heavy-tee', 'Obsidian Mock-Neck Heavy Tee', 'tees', 'Clean heavyweight mock-neck t-shirt tailored for solo wear or crisp jacket layering.', '280 GSM Combed Jersey • High Rib Collar', 1249, 1699, true, 38, ARRAY['S','M','L','XL'], ARRAY['Obsidian Black'], '/images/banner-tees.jpg', ARRAY['/images/banner-tees.jpg'], NULL, false),
  ('11111111-1111-4111-8111-111111111111', 'stone-garment-dyed-boxy-tee', 'Stone Garment-Dyed Boxy Tee', 'tees', 'Soft garment-dyed stone tee with slightly elongated sleeves and matte pigment finish.', '265 GSM Heavy Jersey • Pigment Wash', 1149, 1599, true, 33, ARRAY['S','M','L','XL','XXL'], ARRAY['Warm Stone'], '/images/prod-tee-bone.jpg', ARRAY['/images/prod-tee-bone.jpg'], NULL, false),
  ('11111111-1111-4111-8111-111111111112', 'charcoal-washed-baggy-denim', 'Charcoal Washed Baggy Denim', 'bottoms', 'Relaxed baggy denim finished in a slate charcoal wash with deep utility pockets.', '13 oz 100% Cotton Denim • Wide Leg', 2699, 3599, true, 24, ARRAY['28','30','32','34','36'], ARRAY['Washed Charcoal'], '/images/prod-denim-indigo.jpg', ARRAY['/images/prod-denim-indigo.jpg'], 'NEW', true),
  ('11111111-1111-4111-8111-111111111113', 'olive-6-pocket-combat-cargo', 'Olive 6-Pocket Combat Cargo', 'bottoms', 'Heavy-duty olive utility cargos featuring gusseted side pockets and adjustable hem tabs.', '320 GSM Cotton Canvas • Articulated Knees', 2399, 3199, true, 21, ARRAY['28','30','32','34','36'], ARRAY['Olive Drab'], '/images/prod-cargo-charcoal.jpg', ARRAY['/images/prod-cargo-charcoal.jpg'], NULL, false),
  ('11111111-1111-4111-8111-111111111114', 'mocha-cropped-fleece-hoodie', 'Mocha Cropped Fleece Hoodie', 'hoodies', 'Boxy cropped winter hoodie in dense loopback fleece with concealed side-seam pockets.', '460 GSM Brushed Cotton Fleece', 2599, 3399, true, 16, ARRAY['S','M','L','XL'], ARRAY['Dark Espresso'], '/images/prod-hoodie-burgundy.jpg', ARRAY['/images/prod-hoodie-burgundy.jpg'], 'NEW', false),
  ('11111111-1111-4111-8111-111111111115', 'slate-oversized-drop-crewneck', 'Slate Oversized Drop Crewneck', 'hoodies', 'Minimalist drop-shoulder pullover sweatshirt with reinforced double-ribbed hem.', '420 GSM French Terry • Pre-shrunk', 1949, 2599, true, 26, ARRAY['S','M','L','XL'], ARRAY['Slate Grey'], '/images/prod-crew-grey.jpg', ARRAY['/images/prod-crew-grey.jpg'], NULL, false),
  ('11111111-1111-4111-8111-111111111116', 'beige-wide-pleated-work-pant', 'Beige Wide Pleated Work Pant', 'bottoms', 'Tailored wide-leg workwear trousers in crisp cotton twill that drape cleanly over sneakers.', '300 GSM Cotton Twill • Double Pleat', 2099, 2799, true, 20, ARRAY['28','30','32','34','36'], ARRAY['Sand Beige'], '/images/prod-chino-sand.jpg', ARRAY['/images/prod-chino-sand.jpg'], NULL, false),
  ('11111111-1111-4111-8111-111111111117', 'matte-black-field-jacket', 'Matte Black Field Jacket', 'outerwear', 'Clean zip-front field jacket with stand collar, storm placket, and boxy modern cut.', 'Matte Nylon-Cotton Shell • Lined Body', 3299, 4299, true, 12, ARRAY['M','L','XL'], ARRAY['Matte Black'], '/images/prod-jacket-olive.jpg', ARRAY['/images/prod-jacket-olive.jpg'], 'LIMITED', true),
  ('11111111-1111-4111-8111-111111111118', 'washed-ash-relaxed-pocket-tee', 'Washed Ash Relaxed Pocket Tee', 'tees', 'Heavyweight everyday chest-pocket t-shirt with enzyme wash for broken-in softness.', '270 GSM Ring-Spun Jersey', 1099, 1499, true, 40, ARRAY['S','M','L','XL'], ARRAY['Washed Ash'], '/images/prod-tee-black.jpg', ARRAY['/images/prod-tee-black.jpg'], NULL, false),
  ('11111111-1111-4111-8111-111111111119', 'studio-straight-fit-chino-pant', 'Studio Straight-Fit Chino Pant', 'bottoms', 'Clean straight-leg men''s chinos tailored for daily smart-casual outfits.', '285 GSM Stretch Cotton Twill', 1899, 2499, true, 25, ARRAY['28','30','32','34','36'], ARRAY['Khaki Sand'], '/images/prod-chino-sand.jpg', ARRAY['/images/prod-chino-sand.jpg'], NULL, false),
  ('11111111-1111-4111-8111-111111111120', 'midnight-heavy-zip-overshirt', 'Midnight Heavy Zip Overshirt', 'outerwear', 'Boxy zip-up heavyweight overshirt crafted for transitional layering over tees and hoodies.', '340 GSM Heavy Twill Canvas', 2899, 3799, true, 15, ARRAY['S','M','L','XL'], ARRAY['Midnight Black'], '/images/hero-1.jpg', ARRAY['/images/hero-1.jpg'], 'NEW', false)
ON CONFLICT (id) DO NOTHING;

-- INITIAL REVIEWS, RUNWAY LOOKS & STORE SETTINGS
INSERT INTO public.reviews (id, product_id, author_name, rating, title, comment, verified_purchase)
VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Arjun Mehta', 5, 'Unreal 280 GSM thickness and collar hold', 'Ordered M and the boxy drop-shoulder drape hits right at the belt line. Washed it twice already and the neck rib has not stretched at all.', true),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Rohan Kapoor', 5, 'Best black tee in my wardrobe', 'The enzyme wash gives it a deep matte charcoal-black tone instead of a flat shiny finish. Definitely picking up the bone colourway next.', true),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111103', 'Kabir Verma', 5, 'Heavyweight hood stands up on its own', 'Proper 480 GSM winter weight. Oxblood shade looks rich in daylight and the cropped boxy hem layers cleanly over longer tees.', true),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111104', 'Siddharth Rao', 4, 'Clean ripstop fabric & great pocket layout', 'Very comfortable wide leg without looking sloppy. Drawcords at the ankle let you style it stacked over sneakers or straight.', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.runway_looks (num, name, description, model640, model1080, pieces)
VALUES
  ('01', 'The City Edit', 'Charcoal heavyweight knitwear layered with wide-leg vintage denim.', 'https://reel-ref-try-the-look.vercel.app/assets/model-1-640.webp', 'https://reel-ref-try-the-look.vercel.app/assets/original-look-1.webp', '[{"productId":"11111111-1111-4111-8111-111111111107","left":48,"top":32,"tag":"New"},{"productId":"11111111-1111-4111-8111-111111111106","left":47,"top":62},{"productId":"11111111-1111-4111-8111-111111111102","left":49,"top":44}]'::jsonb),
  ('02', 'Gallery Opening', 'Boxy stone-bone tee paired with washed wide-leg denim.', 'https://reel-ref-try-the-look.vercel.app/assets/model-5-640.webp', 'https://reel-ref-try-the-look.vercel.app/assets/original-look-5.webp', '[{"productId":"11111111-1111-4111-8111-111111111102","left":50,"top":30,"tag":"New"},{"productId":"11111111-1111-4111-8111-111111111106","left":48,"top":60},{"productId":"11111111-1111-4111-8111-111111111101","left":45,"top":43}]'::jsonb),
  ('03', 'Olive Atelier', 'Field olive utility layer and relaxed pleated sand trousers.', 'https://reel-ref-try-the-look.vercel.app/assets/model-4-640.webp', 'https://reel-ref-try-the-look.vercel.app/assets/original-look-4.webp', '[{"productId":"11111111-1111-4111-8111-111111111105","left":50,"top":32,"tag":"Limited"},{"productId":"11111111-1111-4111-8111-111111111108","left":48,"top":64},{"productId":"11111111-1111-4111-8111-111111111101","left":46,"top":46}]'::jsonb),
  ('04', 'Studio Day', 'Washed black boxy tee with relaxed indigo denim.', 'https://reel-ref-try-the-look.vercel.app/assets/model-6-640.webp', 'https://reel-ref-try-the-look.vercel.app/assets/original-look-6.webp', '[{"productId":"11111111-1111-4111-8111-111111111101","left":50,"top":31},{"productId":"11111111-1111-4111-8111-111111111106","left":48,"top":61},{"productId":"11111111-1111-4111-8111-111111111104","left":45,"top":76}]'::jsonb),
  ('05', 'Oxblood Layer', 'Rich oxblood 480 GSM fleece layered with charcoal cargos.', 'https://reel-ref-try-the-look.vercel.app/assets/model-3-640.webp', 'https://reel-ref-try-the-look.vercel.app/assets/original-look-3.webp', '[{"productId":"11111111-1111-4111-8111-111111111103","left":50,"top":30,"tag":"Winter"},{"productId":"11111111-1111-4111-8111-111111111104","left":48,"top":62},{"productId":"11111111-1111-4111-8111-111111111102","left":46,"top":44}]'::jsonb),
  ('06', 'Ash Minimal', 'Heather ash 420 GSM crewneck with tailored wide bottoms.', 'https://reel-ref-try-the-look.vercel.app/assets/model-2-640.webp', 'https://reel-ref-try-the-look.vercel.app/assets/original-look-2.webp', '[{"productId":"11111111-1111-4111-8111-111111111107","left":50,"top":30},{"productId":"11111111-1111-4111-8111-111111111106","left":48,"top":62},{"productId":"11111111-1111-4111-8111-111111111108","left":45,"top":78}]'::jsonb)
ON CONFLICT (num) DO NOTHING;

INSERT INTO public.store_settings (id, upi_id, upi_payee_name)
VALUES ('default', 'anavkhera77@oksbi', 'JMG Store')
ON CONFLICT (id) DO NOTHING;
