-- ==============================================================================
-- Autoboutique Phuket — Supabase Production Schema v3 (UTF-8)
-- รองรับ: Customers, Service Bookings, Size Pricing, Packages, LINE Bindings
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------------------------
-- Helper Function: อัปเดตคอลัมน์ updated_at อัตโนมัติเมื่อมีการแก้ไขข้อมูล
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ==============================================================================
-- 1. ตารางข้อมูลลูกค้า (Customers)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.customers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    car_model TEXT,
    car_color TEXT,
    license_plate TEXT NOT NULL,
    car_size TEXT NOT NULL CHECK (car_size IN ('S', 'M', 'L', 'XL', 'XXL', 'Special')),
    line_user_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_plate ON public.customers(license_plate);
CREATE INDEX IF NOT EXISTS idx_customers_line_user ON public.customers(line_user_id);

DROP TRIGGER IF EXISTS trg_customers_updated_at ON public.customers;
CREATE TRIGGER trg_customers_updated_at
    BEFORE UPDATE ON public.customers
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 2. ตารางแพ็คเกจลูกค้า (Customer Packages)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.customer_packages (
    id TEXT PRIMARY KEY,
    package_id TEXT NOT NULL,
    package_name TEXT NOT NULL,
    customer_id TEXT REFERENCES public.customers(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    car_info TEXT,
    total_quota INTEGER NOT NULL CHECK (total_quota > 0),
    remaining_quota INTEGER NOT NULL CHECK (remaining_quota >= 0 AND remaining_quota <= total_quota),
    price_paid NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price_paid >= 0),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'exhausted', 'expired', 'cancelled')),
    purchased_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expiry_date DATE NOT NULL,
    line_user_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_packages_phone ON public.customer_packages(customer_phone);
CREATE INDEX IF NOT EXISTS idx_packages_status ON public.customer_packages(status);

DROP TRIGGER IF EXISTS trg_customer_packages_updated_at ON public.customer_packages;
CREATE TRIGGER trg_customer_packages_updated_at
    BEFORE UPDATE ON public.customer_packages
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 3. ตารางคิวงานบริการ (Service Bookings)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.service_bookings (
    id TEXT PRIMARY KEY,
    customer_id TEXT REFERENCES public.customers(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    car_model TEXT,
    car_color TEXT,
    license_plate TEXT NOT NULL,
    car_size TEXT NOT NULL CHECK (car_size IN ('S', 'M', 'L', 'XL', 'XXL', 'Special')),
    service_name TEXT NOT NULL DEFAULT 'ล้างรถพรีเมียม & ดูดฝุ่นภายใน',
    sub_option TEXT,
    booking_date DATE NOT NULL,
    time_slot TEXT NOT NULL,
    price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    payment_method TEXT NOT NULL DEFAULT 'promptpay' CHECK (payment_method IN ('promptpay', 'package', 'cash')),
    payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('pending', 'paid', 'package_redeemed', 'refunded')),
    used_package_id TEXT REFERENCES public.customer_packages(id) ON DELETE SET NULL,
    slip_url TEXT,
    status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'in_progress', 'completed', 'cancelled')),
    line_user_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_date ON public.service_bookings(booking_date);
CREATE INDEX IF NOT EXISTS idx_bookings_date_slot ON public.service_bookings(booking_date, time_slot);
CREATE INDEX IF NOT EXISTS idx_bookings_size ON public.service_bookings(car_size);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.service_bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_phone ON public.service_bookings(customer_phone);

DROP TRIGGER IF EXISTS trg_service_bookings_updated_at ON public.service_bookings;
CREATE TRIGGER trg_service_bookings_updated_at
    BEFORE UPDATE ON public.service_bookings
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 4. ตารางผูกบัญชี LINE OA กับคิวงาน/เบอร์โทร (LINE Bindings)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.line_bindings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    line_user_id TEXT NOT NULL,
    booking_id TEXT REFERENCES public.service_bookings(id) ON DELETE CASCADE,
    phone TEXT,
    source TEXT NOT NULL DEFAULT 'webhook' CHECK (source IN ('webhook', 'admin', 'liff', 'booking_form')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_line_bindings_target CHECK (booking_id IS NOT NULL OR phone IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_line_bindings_booking
    ON public.line_bindings(booking_id) WHERE booking_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_line_bindings_phone ON public.line_bindings(phone);
CREATE INDEX IF NOT EXISTS idx_line_bindings_user ON public.line_bindings(line_user_id);

DROP TRIGGER IF EXISTS trg_line_bindings_updated_at ON public.line_bindings;
CREATE TRIGGER trg_line_bindings_updated_at
    BEFORE UPDATE ON public.line_bindings
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 5. ตารางตั้งค่าราคาตามขนาดรถ (Size Pricing Config)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.size_pricing (
    car_size TEXT PRIMARY KEY CHECK (car_size IN ('S', 'M', 'L', 'XL', 'XXL', 'Special')),
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_size_pricing_updated_at ON public.size_pricing;
CREATE TRIGGER trg_size_pricing_updated_at
    BEFORE UPDATE ON public.size_pricing
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.size_pricing (car_size, price) VALUES
    ('S', 350),
    ('M', 500),
    ('L', 650),
    ('XL', 800),
    ('XXL', 1000),
    ('Special', 1500)
ON CONFLICT (car_size) DO NOTHING;

-- ==============================================================================
-- 6. Row Level Security (RLS) — ปิด Public Write/Read ข้อมูลลูกค้าทั้งหมด
-- หมายเหตุ: Next.js API Routes ที่ใช้ SUPABASE_SERVICE_ROLE_KEY จะ bypass RLS ได้โดยตรง
-- ==============================================================================
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.line_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.size_pricing ENABLE ROW LEVEL SECURITY;

-- ลบ Policy เก่าที่ไม่ปลอดภัยออกก่อน (กรณีเคยรันสคริปต์เวอร์ชันก่อนหน้า)
DROP POLICY IF EXISTS "public all customers" ON public.customers;
DROP POLICY IF EXISTS "public all bookings" ON public.service_bookings;
DROP POLICY IF EXISTS "public read pricing" ON public.size_pricing;
DROP POLICY IF EXISTS "public update pricing" ON public.size_pricing;

-- อนุญาตให้หน้าเว็บ (anon / authenticated) อ่านเฉพาะตารางราคาได้เท่านั้น
CREATE POLICY "anon_read_size_pricing"
    ON public.size_pricing
    FOR SELECT
    TO anon, authenticated
    USING (true);

-- ตาราง customers, customer_packages, service_bookings และ line_bindings
-- จะไม่มี Policy เปิดให้ anon/authenticated เข้าถึงตรง ๆ (Deny All by default)
-- การอ่าน/เขียนทั้งหมดต้องทำผ่าน Next.js Server API Routes ที่ตรวจสิทธิ์แล้วเท่านั้น
