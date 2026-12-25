-- ============================================================================
-- Creek View Inn — Unified Supabase Migration (Customer + Admin + Front Desk)
-- Safe & Idempotent: Works cleanly whether starting from:
--   (a) an empty Supabase database,
--   (b) a database initialized with the old supabase_schema.sql, or
--   (c) an existing Customer + /admin Supabase database.
-- Run in Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- ============================================================================

-- ============================================================================
-- 1. ENSURE CORE TABLES EXIST & NORMALIZE LEGACY supabase_schema.sql COLUMNS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Suite',
  room_code TEXT,
  room_number TEXT UNIQUE NOT NULL,
  floor TEXT NOT NULL DEFAULT 'Ground Floor',
  room_type TEXT NOT NULL DEFAULT 'Double Room',
  capacity INT NOT NULL DEFAULT 2,
  price_per_night NUMERIC(10, 2) NOT NULL DEFAULT 0,
  description TEXT,
  amenities TEXT[] DEFAULT '{}',
  thumbnail_image_id TEXT,
  image_drive_ids TEXT[] DEFAULT '{}',
  bathroom_image_ids TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS room_code TEXT,
  ADD COLUMN IF NOT EXISTS room_type TEXT DEFAULT 'Double Room',
  ADD COLUMN IF NOT EXISTS price_per_night NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS amenities TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS thumbnail_image_id TEXT,
  ADD COLUMN IF NOT EXISTS image_drive_ids TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS bathroom_image_ids TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- If rooms was created by old supabase_schema.sql (room_price / facilities), copy into price_per_night / amenities
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'rooms' AND column_name = 'room_price'
  ) THEN
    EXECUTE 'ALTER TABLE public.rooms ALTER COLUMN room_price DROP NOT NULL';
    EXECUTE 'UPDATE public.rooms SET price_per_night = COALESCE(NULLIF(price_per_night, 0), room_price, 0)';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'rooms' AND column_name = 'facilities'
  ) THEN
    EXECUTE 'UPDATE public.rooms SET amenities = COALESCE(NULLIF(amenities, ''{}''::text[]), facilities, ''{}''::text[])';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.restaurant_menu (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  price TEXT NOT NULL DEFAULT '0',
  category TEXT NOT NULL DEFAULT 'Dinner',
  sub_category TEXT,
  portion TEXT,
  included TEXT,
  image_drive_id TEXT,
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_content (
  id TEXT PRIMARY KEY,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 2. EXTEND / ENSURE BOOKINGS TABLE FOR MULTI-STATE FRONT DESK OPERATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id UUID NULL REFERENCES public.rooms(id) ON DELETE SET NULL,
  booking_reference TEXT,
  guest_name TEXT NOT NULL DEFAULT 'Guest',
  guest_email TEXT,
  guest_phone TEXT NOT NULL DEFAULT 'N/A',
  guest_nic TEXT,
  guest_address TEXT,
  check_in TEXT,
  check_out TEXT,
  check_in_time TEXT DEFAULT '14:00',
  check_out_time TEXT DEFAULT '11:00',
  nights INT DEFAULT 1,
  guests_count INT NOT NULL DEFAULT 1,
  adults_count INT DEFAULT 1,
  children_count INT DEFAULT 0,
  special_requests TEXT,
  total_price NUMERIC(10, 2) DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  nic_verified BOOLEAN DEFAULT false,
  payment_settled BOOLEAN DEFAULT false,
  auto_expired BOOLEAN DEFAULT false,
  expired_reason TEXT,
  hold_expires_at TIMESTAMPTZ,
  source TEXT DEFAULT 'front_desk',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS room_id UUID NULL REFERENCES public.rooms(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS booking_reference TEXT,
  ADD COLUMN IF NOT EXISTS guest_name TEXT DEFAULT 'Guest',
  ADD COLUMN IF NOT EXISTS guest_email TEXT,
  ADD COLUMN IF NOT EXISTS guest_phone TEXT DEFAULT 'N/A',
  ADD COLUMN IF NOT EXISTS guest_nic TEXT,
  ADD COLUMN IF NOT EXISTS guest_address TEXT,
  ADD COLUMN IF NOT EXISTS check_in TEXT,
  ADD COLUMN IF NOT EXISTS check_out TEXT,
  ADD COLUMN IF NOT EXISTS check_in_time TEXT DEFAULT '14:00',
  ADD COLUMN IF NOT EXISTS check_out_time TEXT DEFAULT '11:00',
  ADD COLUMN IF NOT EXISTS nights INT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS guests_count INT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS adults_count INT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS children_count INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS special_requests TEXT,
  ADD COLUMN IF NOT EXISTS total_price NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS nic_verified BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS payment_settled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_expired BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS expired_reason TEXT,
  ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'front_desk';

-- Relax legacy NOT NULL constraints if bookings came from old supabase_schema.sql
DO $$
DECLARE
  col TEXT;
BEGIN
  FOREACH col IN ARRAY ARRAY['booking_number', 'guest_id', 'check_in_date', 'check_out_date']
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'bookings' AND column_name = col
    ) THEN
      EXECUTE format('ALTER TABLE public.bookings ALTER COLUMN %I DROP NOT NULL', col);
    END IF;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_booking_reference
  ON public.bookings (booking_reference)
  WHERE booking_reference IS NOT NULL;

-- Expand bookings.status check constraint cleanly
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
-- 3. MULTI-ROOM JUNCTION TABLE (booking_rooms)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.booking_rooms (
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  room_label TEXT NOT NULL DEFAULT 'Suite',
  price_per_night NUMERIC(10, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (booking_id, room_id)
);

ALTER TABLE public.booking_rooms
  ADD COLUMN IF NOT EXISTS room_label TEXT NOT NULL DEFAULT 'Suite',
  ADD COLUMN IF NOT EXISTS price_per_night NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_booking_rooms_room_id
  ON public.booking_rooms (room_id);

-- ============================================================================
-- 4. BOOKING PAYMENTS LEDGER (booking_payments)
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
-- 5. STAY-IN FOOD ORDERS PER SUITE (booking_food_orders)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.booking_food_orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  room_id UUID NULL REFERENCES public.rooms(id) ON DELETE SET NULL,
  room_label TEXT NOT NULL DEFAULT 'Assigned Suite',
  menu_item_id UUID NULL REFERENCES public.restaurant_menu(id) ON DELETE SET NULL,
  food_code TEXT NOT NULL DEFAULT 'MENU',
  item_name TEXT NOT NULL DEFAULT 'Menu Item',
  meal_category TEXT NOT NULL DEFAULT 'Dinner' CHECK (meal_category IN ('Breakfast', 'Lunch', 'Dinner', 'Beverage', 'All Day')),
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  unit_price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  ordered_by TEXT NOT NULL DEFAULT 'Front Desk Officer',
  ordered_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.booking_food_orders
  ADD COLUMN IF NOT EXISTS room_id UUID NULL REFERENCES public.rooms(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS room_label TEXT NOT NULL DEFAULT 'Assigned Suite',
  ADD COLUMN IF NOT EXISTS menu_item_id UUID NULL REFERENCES public.restaurant_menu(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS food_code TEXT NOT NULL DEFAULT 'MENU',
  ADD COLUMN IF NOT EXISTS item_name TEXT NOT NULL DEFAULT 'Menu Item',
  ADD COLUMN IF NOT EXISTS meal_category TEXT NOT NULL DEFAULT 'Dinner',
  ADD COLUMN IF NOT EXISTS ordered_by TEXT NOT NULL DEFAULT 'Front Desk Officer',
  ADD COLUMN IF NOT EXISTS ordered_at TIMESTAMPTZ DEFAULT NOW();

-- Relax legacy NOT NULL constraints if booking_food_orders came from old supabase_schema.sql
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'booking_food_orders' AND column_name = 'food_id'
  ) THEN
    EXECUTE 'ALTER TABLE public.booking_food_orders ALTER COLUMN food_id DROP NOT NULL';
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'booking_food_orders' AND column_name = 'room_id'
  ) THEN
    EXECUTE 'ALTER TABLE public.booking_food_orders ALTER COLUMN room_id DROP NOT NULL';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_booking_food_orders_booking_id
  ON public.booking_food_orders (booking_id);

-- ============================================================================
-- 6. PER-ROOM ADDITIONAL CHARGES (booking_additional_charges)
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
-- 7. VEHICLES & VEHICLE_BOOKINGS (UNIFIED WITH IN-HOUSE FOLIO BILLING)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.vehicles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Hotel Vehicle',
  type TEXT NOT NULL DEFAULT 'Car',
  passengers INT NOT NULL DEFAULT 4,
  transmission TEXT DEFAULT 'Automatic',
  fuel TEXT DEFAULT 'Petrol',
  price_per_day NUMERIC(10, 2) NOT NULL DEFAULT 0,
  vehicle_number TEXT,
  cost_per_hour NUMERIC(10, 2) DEFAULT 0,
  driver_fee_per_day NUMERIC(10, 2) DEFAULT 2000,
  image_drive_id TEXT,
  count INT DEFAULT 1,
  with_driver BOOLEAN DEFAULT true,
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS name TEXT,
  ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'Car',
  ADD COLUMN IF NOT EXISTS passengers INT DEFAULT 4,
  ADD COLUMN IF NOT EXISTS transmission TEXT DEFAULT 'Automatic',
  ADD COLUMN IF NOT EXISTS fuel TEXT DEFAULT 'Petrol',
  ADD COLUMN IF NOT EXISTS price_per_day NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS vehicle_number TEXT,
  ADD COLUMN IF NOT EXISTS cost_per_hour NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS driver_fee_per_day NUMERIC(10, 2) DEFAULT 2000,
  ADD COLUMN IF NOT EXISTS with_driver BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS display_order INT DEFAULT 0;

-- Sync legacy supabase_schema.sql columns on vehicles (model_name / cost_per_day / number_of_passengers) if present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'vehicles' AND column_name = 'model_name'
  ) THEN
    EXECUTE 'ALTER TABLE public.vehicles ALTER COLUMN model_name DROP NOT NULL';
    EXECUTE 'UPDATE public.vehicles SET name = COALESCE(name, model_name)';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'vehicles' AND column_name = 'vehicle_number'
  ) THEN
    EXECUTE 'ALTER TABLE public.vehicles ALTER COLUMN vehicle_number DROP NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'vehicles' AND column_name = 'cost_per_hour'
  ) THEN
    EXECUTE 'ALTER TABLE public.vehicles ALTER COLUMN cost_per_hour DROP NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'vehicles' AND column_name = 'cost_per_day'
  ) THEN
    EXECUTE 'ALTER TABLE public.vehicles ALTER COLUMN cost_per_day DROP NOT NULL';
    EXECUTE 'UPDATE public.vehicles SET price_per_day = COALESCE(NULLIF(price_per_day, 0), cost_per_day, 0)';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'vehicles' AND column_name = 'number_of_passengers'
  ) THEN
    EXECUTE 'UPDATE public.vehicles SET passengers = COALESCE(NULLIF(passengers, 0), number_of_passengers, 4)';
  END IF;
END $$;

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
  status TEXT NOT NULL DEFAULT 'awaiting',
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
-- 8. FRONT DESK REALTIME NOTIFICATIONS & WEB PUSH SUBSCRIPTIONS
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

-- ============================================================================
-- 9. ROW LEVEL SECURITY (RLS) POLICIES FOR FRONT DESK TABLES
-- ============================================================================

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_menu ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_food_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_additional_charges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.front_desk_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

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

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rooms') THEN
    CREATE POLICY "Allow rooms operations" ON public.rooms FOR ALL USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'bookings') THEN
    CREATE POLICY "Allow bookings operations" ON public.bookings FOR ALL USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'restaurant_menu') THEN
    CREATE POLICY "Allow restaurant_menu operations" ON public.restaurant_menu FOR ALL USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'vehicles') THEN
    CREATE POLICY "Allow vehicles operations" ON public.vehicles FOR ALL USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'site_content') THEN
    CREATE POLICY "Allow site_content operations" ON public.site_content FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

-- ============================================================================
-- 10. ENABLE SUPABASE REALTIME FOR LIVE FRONT DESK SYNC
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
-- 11. SAFE OPTIONAL ROOM RATE BACKFILL (ONLY WHERE price_per_night = 0)
-- ============================================================================
UPDATE public.rooms SET price_per_night = 4000 WHERE room_number = '03' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 6000 WHERE room_number = '04' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 10000 WHERE room_number = '05' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 6500 WHERE room_number = '06' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 7000 WHERE room_number = '07' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 8000 WHERE room_number = '08' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 9000 WHERE room_number = '09' AND COALESCE(price_per_night, 0) = 0;
UPDATE public.rooms SET price_per_night = 7000 WHERE room_number = '10' AND COALESCE(price_per_night, 0) = 0;
