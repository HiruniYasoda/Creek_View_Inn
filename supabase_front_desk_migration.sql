-- ============================================================================
-- Creek View Inn — Phase 2 Front Desk Backend Migration (Additive & Safe)
-- Run this script in Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- Preserves all existing Customer & Admin tables (rooms, bookings, restaurant_menu,
-- vehicles, vehicle_bookings, site_content).
-- ============================================================================

-- ============================================================================
-- 1. EXTEND EXISTING BOOKINGS TABLE FOR MULTI-STATE FRONT DESK OPERATIONS
-- ============================================================================
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS booking_reference TEXT,
  ADD COLUMN IF NOT EXISTS guest_nic TEXT,
  ADD COLUMN IF NOT EXISTS guest_address TEXT,
  ADD COLUMN IF NOT EXISTS check_in_time TEXT DEFAULT '14:00',
  ADD COLUMN IF NOT EXISTS check_out_time TEXT DEFAULT '11:00',
  ADD COLUMN IF NOT EXISTS nights INT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS adults_count INT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS children_count INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS nic_verified BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS payment_settled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_expired BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS expired_reason TEXT,
  ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS total_price NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'front_desk';

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_booking_reference
  ON public.bookings (booking_reference)
  WHERE booking_reference IS NOT NULL;

-- Expand bookings.status check constraint safely if present
DO $$
DECLARE
  con_name TEXT;
BEGIN
  SELECT c.conname INTO con_name
  FROM pg_constraint c
  JOIN pg_class t ON c.conrelid = t.oid
  WHERE t.relname = 'bookings'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%status%';

  IF con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.bookings DROP CONSTRAINT %I', con_name);
  END IF;
END $$;

ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_status_check
  CHECK (LOWER(status) IN ('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled'));

-- ============================================================================
-- 2. MULTI-ROOM JUNCTION TABLE (booking_rooms)
-- Allows multi-room orders while keeping bookings.room_id populated for compatibility
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.booking_rooms (
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  room_label TEXT NOT NULL,
  price_per_night NUMERIC(10, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (booking_id, room_id)
);

CREATE INDEX IF NOT EXISTS idx_booking_rooms_room_id
  ON public.booking_rooms (room_id);

-- ============================================================================
-- 3. BOOKING PAYMENTS LEDGER (Completed / Pending / Voided)
-- Tracks deposit vs confirmation vs checkout settlements accurately
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.booking_payments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  paid_at TIMESTAMPTZ DEFAULT NOW(),
  method TEXT NOT NULL,
  reference_no TEXT,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
  verified_by TEXT NOT NULL DEFAULT 'Front Desk Officer',
  status TEXT NOT NULL DEFAULT 'Completed' CHECK (status IN ('Completed', 'Pending', 'Voided')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_booking_payments_booking_id
  ON public.booking_payments (booking_id);

-- ============================================================================
-- 4. STAY-IN FOOD ORDERS PER SUITE (booking_food_orders)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.booking_food_orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  room_id UUID NULL REFERENCES public.rooms(id) ON DELETE SET NULL,
  room_label TEXT NOT NULL,
  menu_item_id UUID NULL REFERENCES public.restaurant_menu(id) ON DELETE SET NULL,
  food_code TEXT NOT NULL,
  item_name TEXT NOT NULL,
  meal_category TEXT NOT NULL CHECK (meal_category IN ('Breakfast', 'Lunch', 'Dinner', 'Beverage', 'All Day')),
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
  ordered_by TEXT NOT NULL DEFAULT 'Front Desk Officer',
  ordered_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.booking_food_orders
  ADD COLUMN IF NOT EXISTS ordered_by TEXT NOT NULL DEFAULT 'Front Desk Officer';

CREATE INDEX IF NOT EXISTS idx_booking_food_orders_booking_id
  ON public.booking_food_orders (booking_id);

-- ============================================================================
-- 5. PER-ROOM ADDITIONAL CHARGES (booking_additional_charges)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.booking_additional_charges (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  room_id UUID NULL REFERENCES public.rooms(id) ON DELETE SET NULL,
  room_label TEXT NOT NULL,
  reference TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  added_by TEXT NOT NULL DEFAULT 'Front Desk Officer',
  added_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.booking_additional_charges
  ADD COLUMN IF NOT EXISTS added_by TEXT NOT NULL DEFAULT 'Front Desk Officer';

CREATE INDEX IF NOT EXISTS idx_booking_additional_charges_booking_id
  ON public.booking_additional_charges (booking_id);

-- ============================================================================
-- 6. EXTEND VEHICLES & VEHICLE_BOOKINGS FOR IN-HOUSE BILLING SYNC
-- ============================================================================
ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS vehicle_number TEXT,
  ADD COLUMN IF NOT EXISTS cost_per_hour NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS driver_fee_per_day NUMERIC(10, 2) DEFAULT 2000;

-- Ensure vehicle_bookings exists before extending it (safe if created by Admin/earlier schema or not yet)
CREATE TABLE IF NOT EXISTS public.vehicle_bookings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  customer_name TEXT NOT NULL DEFAULT 'Guest',
  customer_email TEXT,
  customer_phone TEXT NOT NULL DEFAULT 'N/A',
  vehicle_id UUID NULL REFERENCES public.vehicles(id) ON DELETE SET NULL,
  start_date TEXT,
  end_date TEXT,
  driver_option TEXT DEFAULT 'with-driver',
  notes TEXT,
  total_price NUMERIC(10, 2) DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.vehicle_bookings
  ADD COLUMN IF NOT EXISTS rental_number TEXT,
  ADD COLUMN IF NOT EXISTS booking_id UUID NULL REFERENCES public.bookings(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS booking_reference TEXT,
  ADD COLUMN IF NOT EXISTS room_label TEXT,
  ADD COLUMN IF NOT EXISTS customer_type TEXT DEFAULT 'external_walk_in',
  ADD COLUMN IF NOT EXISTS customer_nic TEXT,
  ADD COLUMN IF NOT EXISTS rental_type TEXT DEFAULT 'DAILY',
  ADD COLUMN IF NOT EXISTS duration_label TEXT,
  ADD COLUMN IF NOT EXISTS with_driver BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS pickup_at TEXT,
  ADD COLUMN IF NOT EXISTS return_at TEXT,
  ADD COLUMN IF NOT EXISTS total_cost NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS nic_verified BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS payment_settled BOOLEAN DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS idx_vehicle_bookings_rental_number
  ON public.vehicle_bookings (rental_number)
  WHERE rental_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_vehicle_bookings_booking_id
  ON public.vehicle_bookings (booking_id)
  WHERE booking_id IS NOT NULL;

-- Expand vehicle_bookings.status check constraint safely if present
DO $$
DECLARE
  con_name TEXT;
BEGIN
  SELECT c.conname INTO con_name
  FROM pg_constraint c
  JOIN pg_class t ON c.conrelid = t.oid
  WHERE t.relname = 'vehicle_bookings'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%status%';

  IF con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.vehicle_bookings DROP CONSTRAINT %I', con_name);
  END IF;
END $$;

ALTER TABLE public.vehicle_bookings
  ADD CONSTRAINT vehicle_bookings_status_check
  CHECK (LOWER(status) IN ('awaiting', 'pending', 'confirmed', 'active', 'completed', 'cancelled'));

-- ============================================================================
-- 7. FRONT DESK REALTIME NOTIFICATIONS & WEB PUSH SUBSCRIPTIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.front_desk_notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'success' CHECK (severity IN ('success', 'warning', 'error', 'whatsapp')),
  source TEXT NOT NULL DEFAULT 'front_desk' CHECK (source IN ('whatsapp_bot', 'front_desk', 'system')),
  booking_reference TEXT,
  href TEXT,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_email TEXT,
  user_role TEXT NOT NULL DEFAULT 'front_desk',
  endpoint TEXT UNIQUE NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_content (
  id TEXT PRIMARY KEY,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) FOR NEW TABLES
-- ============================================================================
ALTER TABLE public.booking_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_food_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_additional_charges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.front_desk_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'site_content'
  ) THEN
    CREATE POLICY "Allow site_content operations" ON public.site_content FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Allow front desk operations on booking_rooms" ON public.booking_rooms;
  CREATE POLICY "Allow front desk operations on booking_rooms" ON public.booking_rooms FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Allow front desk operations on booking_payments" ON public.booking_payments;
  CREATE POLICY "Allow front desk operations on booking_payments" ON public.booking_payments FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Allow front desk operations on booking_food_orders" ON public.booking_food_orders;
  CREATE POLICY "Allow front desk operations on booking_food_orders" ON public.booking_food_orders FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Allow front desk operations on booking_additional_charges" ON public.booking_additional_charges;
  CREATE POLICY "Allow front desk operations on booking_additional_charges" ON public.booking_additional_charges FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Allow front desk operations on front_desk_notifications" ON public.front_desk_notifications;
  CREATE POLICY "Allow front desk operations on front_desk_notifications" ON public.front_desk_notifications FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Allow front desk operations on push_subscriptions" ON public.push_subscriptions;
  CREATE POLICY "Allow front desk operations on push_subscriptions" ON public.push_subscriptions FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Allow front desk operations on vehicle_bookings" ON public.vehicle_bookings;
  CREATE POLICY "Allow front desk operations on vehicle_bookings" ON public.vehicle_bookings FOR ALL USING (true) WITH CHECK (true);
END $$;

-- ============================================================================
-- 9. ENABLE SUPABASE REALTIME FOR LIVE FRONT DESK SYNC
-- ============================================================================
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.vehicle_bookings;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.front_desk_notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.booking_rooms;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.booking_payments;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.booking_food_orders;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.booking_additional_charges;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- 10. SAFE OPTIONAL ROOM RATE BACKFILL (ONLY WHERE price_per_night = 0)
-- Ensures LKR room rates match Creek View Inn tariff if currently 0 in DB
-- ============================================================================
UPDATE public.rooms SET price_per_night = 4000 WHERE room_number = '03' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 6000 WHERE room_number = '04' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 10000 WHERE room_number = '05' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 6500 WHERE room_number = '06' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 7000 WHERE room_number = '07' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 8000 WHERE room_number = '08' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 9000 WHERE room_number = '09' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 7000 WHERE room_number = '10' AND COALESCE(price_per_night, 0) = 0;
