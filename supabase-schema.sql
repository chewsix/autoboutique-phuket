-- ==============================================================================
-- Autoboutique Phuket — Supabase Schema v2 (Wash-focused)
-- ==============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Customers
CREATE TABLE IF NOT EXISTS public.customers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    car_model TEXT,
    car_color TEXT,
    license_plate TEXT NOT NULL,
    car_size TEXT NOT NULL CHECK (car_size IN ('S','M','L','XL','XXL','Special')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_plate ON public.customers(license_plate);

-- Service Bookings (Queue)
CREATE TABLE IF NOT EXISTS public.service_bookings (
    id TEXT PRIMARY KEY,
    customer_id TEXT REFERENCES public.customers(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    car_model TEXT,
    car_color TEXT,
    license_plate TEXT NOT NULL,
    car_size TEXT NOT NULL CHECK (car_size IN ('S','M','L','XL','XXL','Special')),
    booking_date TEXT NOT NULL,
    time_slot TEXT NOT NULL,
    price NUMERIC(10,2) NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'กำลังดำเนินการ' CHECK (status IN ('กำลังดำเนินการ','รถเสร็จแล้ว')),
    line_user_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bookings_date ON public.service_bookings(booking_date);
CREATE INDEX IF NOT EXISTS idx_bookings_size ON public.service_bookings(car_size);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.service_bookings(status);

-- Size pricing config
CREATE TABLE IF NOT EXISTS public.size_pricing (
    car_size TEXT PRIMARY KEY CHECK (car_size IN ('S','M','L','XL','XXL','Special')),
    price NUMERIC(10,2) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
INSERT INTO public.size_pricing (car_size, price) VALUES
  ('S',350),('M',500),('L',650),('XL',800),('XXL',1000),('Special',1500)
ON CONFLICT (car_size) DO NOTHING;

-- RLS
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.size_pricing ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public all customers" ON public.customers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public all bookings" ON public.service_bookings FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public read pricing" ON public.size_pricing FOR SELECT USING (true);
CREATE POLICY "public update pricing" ON public.size_pricing FOR UPDATE USING (true) WITH CHECK (true);
