-- Migration: wash-focused schema v2
-- Run after supabase-schema.sql
ALTER TABLE IF EXISTS public.bookings RENAME TO legacy_bookings;
-- (customers/service_bookings/size_pricing created by schema file)
