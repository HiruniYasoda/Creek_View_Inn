-- Creek View Inn Database Schema (Hospitality & Vehicle Rental Management System)
-- Copy and paste this script into your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query -> Run)

-- ========================================================
-- 1. GUESTS TABLE (Master Profile of Hotel Guests)
-- ========================================================
CREATE TABLE IF NOT EXISTS public.guests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nic VARCHAR(30) UNIQUE NOT NULL,               -- National Identity Card or Passport Number
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(150),
  address TEXT,
  vehicle_numbers TEXT[] DEFAULT '{}',           -- License plate numbers registered to the guest
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ========================================================
-- 2. ROOMS TABLE (Room Inventory Master)
-- ========================================================
CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  room_number VARCHAR(20) UNIQUE NOT NULL,       -- e.g. '101', '202'
  name VARCHAR(100) NOT NULL,                    -- e.g. 'Creek View Executive Suite'
  floor VARCHAR(30) NOT NULL DEFAULT 'Ground Floor', -- e.g. 'Ground Floor', '1st Floor'
  room_price NUMERIC(10, 2) NOT NULL,            -- Price per night
  capacity INT NOT NULL DEFAULT 2,               -- Number of guests allowed
  facilities TEXT[] DEFAULT '{}',                -- e.g. ['Creek Balcony', 'King Bed', 'AC', 'Jacuzzi']
  image_urls TEXT[] DEFAULT '{}',
  description TEXT,
  is_available BOOLEAN DEFAULT true,             -- General maintenance / operational availability
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ========================================================
-- 3. FOODS TABLE (Dining & Menu Master)
-- ========================================================
CREATE TABLE IF NOT EXISTS public.foods (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  food_code VARCHAR(20) UNIQUE NOT NULL,         -- e.g. 'BF-01', 'LN-03', 'DN-02'
  food_name VARCHAR(100) NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  available_for VARCHAR(50) NOT NULL,            -- 'Breakfast', 'Lunch', 'Dinner', 'All Day', 'Beverage'
  is_available BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ========================================================
-- 4. BOOKINGS TABLE (Dynamic Hotel Stay Master)
-- ========================================================
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_number VARCHAR(30) UNIQUE NOT NULL,    -- Human-friendly code (e.g. 'BK-2026-001')
  guest_id UUID REFERENCES public.guests(id) ON DELETE RESTRICT NOT NULL,
  check_in_date DATE NOT NULL,
  check_in_time TIME NOT NULL DEFAULT '14:00:00',
  check_out_date DATE NOT NULL,
  check_out_time TIME NOT NULL DEFAULT '11:00:00',
  number_of_adults INT NOT NULL DEFAULT 1,
  number_of_children INT NOT NULL DEFAULT 0,
  province VARCHAR(60),                          -- Travel origin province for this booking
  district VARCHAR(60),                          -- Travel origin district for this booking
  advance_payment NUMERIC(10, 2) DEFAULT 0.00,
  total_room_cost NUMERIC(10, 2) DEFAULT 0.00,
  total_food_cost NUMERIC(10, 2) DEFAULT 0.00,
  final_amount NUMERIC(10, 2) DEFAULT 0.00,       -- (room_cost + food_cost) - advance_payment
  status VARCHAR(30) DEFAULT 'CONFIRMED' CHECK (status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED')),
  notes TEXT,                                    -- Special stay notes / dietary requirements
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_dates CHECK (check_out_date >= check_in_date)
);

-- ========================================================
-- 5. BOOKING_ROOMS (Junction Table for Reserved Rooms)
-- Composite Primary Key (booking_id, room_id) - No extra ID needed!
-- ========================================================
CREATE TABLE IF NOT EXISTS public.booking_rooms (
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE NOT NULL,
  room_id UUID REFERENCES public.rooms(id) ON DELETE RESTRICT NOT NULL,
  price_per_night NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (booking_id, room_id)              -- Composite Primary Key ensures a room is attached only once per booking
);

-- ========================================================
-- 6. BOOKING_FOOD_ORDERS (Junction Table for Food Orders)
-- Requires an 'id' because a guest can order the SAME food item
-- multiple times on different days/meals throughout their stay.
-- Maps to BOTH booking_id (for billing) AND room_id (for room delivery).
-- ========================================================
CREATE TABLE IF NOT EXISTS public.booking_food_orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE NOT NULL,
  room_id UUID REFERENCES public.rooms(id) ON DELETE RESTRICT NOT NULL,
  food_id UUID REFERENCES public.foods(id) ON DELETE RESTRICT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  unit_price NUMERIC(10, 2) NOT NULL,
  order_time TIMESTAMPTZ DEFAULT NOW()
);

-- ========================================================
-- 7. VEHICLES TABLE (Vehicle Fleet for Renting)
-- ========================================================
CREATE TABLE IF NOT EXISTS public.vehicles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  vehicle_number VARCHAR(30) UNIQUE NOT NULL,    -- Plate number (e.g. 'WP-CAB-1234')
  model_name VARCHAR(100) NOT NULL,              -- e.g. 'Toyota Prius', 'KDH Luxury Van', 'Tuk Tuk'
  cost_per_hour NUMERIC(10, 2) NOT NULL,
  cost_per_day NUMERIC(10, 2) NOT NULL,
  number_of_passengers INT NOT NULL DEFAULT 4,
  provide_driver BOOLEAN DEFAULT false,          -- Driver service available for this vehicle
  is_available BOOLEAN DEFAULT true,             -- Availability status
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ========================================================
-- 8. RENTAL_CUSTOMERS TABLE (Strangers / Walk-In Renters)
-- Stores personal details of non-hotel external renters
-- ========================================================
CREATE TABLE IF NOT EXISTS public.rental_customers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nic_or_passport VARCHAR(30) UNIQUE NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(150),
  address TEXT,
  driving_license_number VARCHAR(50),
  emergency_contact_phone VARCHAR(30),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ========================================================
-- 9. VEHICLE_RENTALS TABLE (Dynamic Vehicle Rent Transactions)
-- Links vehicle to EITHER an in-house hotel booking OR an external stranger
-- ========================================================
CREATE TABLE IF NOT EXISTS public.vehicle_rentals (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  rental_number VARCHAR(30) UNIQUE NOT NULL,     -- e.g. 'VR-2026-001'
  vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE RESTRICT NOT NULL,
  
  -- Either booked by an in-house hotel guest (charged to room) OR an external stranger
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  rental_customer_id UUID REFERENCES public.rental_customers(id) ON DELETE SET NULL,
  
  rental_type VARCHAR(20) NOT NULL CHECK (rental_type IN ('HOURLY', 'DAILY')),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  duration INT NOT NULL,                         -- Number of hours or days
  rate_applied NUMERIC(10, 2) NOT NULL,          -- Rate at time of booking
  with_driver BOOLEAN DEFAULT false,
  driver_fee NUMERIC(10, 2) DEFAULT 0.00,
  advance_payment NUMERIC(10, 2) DEFAULT 0.00,
  total_cost NUMERIC(10, 2) NOT NULL,
  status VARCHAR(30) DEFAULT 'ACTIVE' CHECK (status IN ('BOOKED', 'ACTIVE', 'COMPLETED', 'CANCELLED')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),

  -- Constraint: Exactly ONE customer type must be linked (either hotel booking OR stranger)
  CONSTRAINT valid_customer_link CHECK (
    (booking_id IS NOT NULL AND rental_customer_id IS NULL) OR
    (booking_id IS NULL AND rental_customer_id IS NOT NULL)
  )
);

-- ========================================================
-- 10. ROW LEVEL SECURITY (RLS) POLICIES
-- ========================================================
ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.foods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_food_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_rentals ENABLE ROW LEVEL SECURITY;

-- Allow public read access to rooms, foods, vehicles
CREATE POLICY "Public rooms viewable" ON public.rooms FOR SELECT USING (true);
CREATE POLICY "Public foods viewable" ON public.foods FOR SELECT USING (true);
CREATE POLICY "Public vehicles viewable" ON public.vehicles FOR SELECT USING (true);

-- Allow operations for bookings and guests
CREATE POLICY "Public bookings access" ON public.bookings FOR ALL USING (true);
CREATE POLICY "Public guests access" ON public.guests FOR ALL USING (true);
CREATE POLICY "Public booking_rooms access" ON public.booking_rooms FOR ALL USING (true);
CREATE POLICY "Public booking_food_orders access" ON public.booking_food_orders FOR ALL USING (true);
CREATE POLICY "Public rental_customers access" ON public.rental_customers FOR ALL USING (true);
CREATE POLICY "Public vehicle_rentals access" ON public.vehicle_rentals FOR ALL USING (true);

-- ========================================================
-- 11. SEED DATA (Starter data for Creek View Inn)
-- ========================================================

-- Insert Sample Rooms
INSERT INTO public.rooms (room_number, name, floor, room_price, capacity, facilities, description, is_available)
VALUES
('101', 'Creek-Side Deluxe King', 'Ground Floor', 180.00, 2, ARRAY['Creek Balcony', 'King Bed', 'Free Wi-Fi', 'AC', 'Jacuzzi'], 'Experience serene water views and morning mist right from your private terrace.', true),
('102', 'Pine Canopy Family Lodge', 'Ground Floor', 240.00, 4, ARRAY['Mountain & Forest View', '2 Queen Beds', 'Mini Bar', 'Fireplace', 'Free Wi-Fi'], 'Spacious multi-bed suite with handcrafted cedar furniture and stone fireplace.', true),
('201', 'Highland Stream Haven', '1st Floor', 145.00, 2, ARRAY['Stream View', 'Queen Bed', 'Espresso Machine', 'Fast Wi-Fi', 'Private Balcony'], 'Cozy romantic room perched directly over the whispering creek stream.', true),
('202', 'Panoramic Creek Penthouse', '2nd Floor', 320.00, 4, ARRAY['360 Creek Panorama', 'Master King & Twin', 'Private Lounge', 'Butler Service'], 'Luxury top-floor suite overlooking the entire riverbend and pine forest valley.', true)
ON CONFLICT (room_number) DO NOTHING;

-- Insert Sample Foods
INSERT INTO public.foods (food_code, food_name, price, available_for)
VALUES
('BF-01', 'Sri Lankan Traditional Breakfast (Hoppers & Curry)', 12.00, 'Breakfast'),
('BF-02', 'Continental Sunrise Breakfast (Eggs, Toast, Jam, Coffee)', 15.00, 'Breakfast'),
('LN-01', 'Clay-Pot Village Rice & Curry Feast', 20.00, 'Lunch'),
('LN-02', 'Creek Special Grilled Fish with Herb Butter', 26.00, 'Lunch'),
('DN-01', 'Wood-Fired Creek BBQ Platter', 35.00, 'Dinner'),
('DN-02', 'Creamy Wild Mushroom Risotto', 22.00, 'Dinner'),
('BV-01', 'Fresh Ceylon Tea & Natural Spices', 4.50, 'All Day'),
('BV-02', 'King Coconut Natural Water', 3.50, 'All Day')
ON CONFLICT (food_code) DO NOTHING;

-- Insert Sample Rental Vehicles
INSERT INTO public.vehicles (vehicle_number, model_name, cost_per_hour, cost_per_day, number_of_passengers, provide_driver, is_available)
VALUES
('WP-CAB-1234', 'Toyota Prius Hybrid (Sedan)', 12.00, 65.00, 4, true, true),
('CP-CAD-5678', 'Toyota KDH High-Roof Luxury Van', 20.00, 110.00, 10, true, true),
('WP-BIK-9901', 'Bajaj 4-Stroke Tourist Tuk Tuk', 6.00, 30.00, 3, false, true),
('SP-SUV-4422', 'Mitsubishi Montero 4x4 Off-Road', 25.00, 140.00, 7, true, true)
ON CONFLICT (vehicle_number) DO NOTHING;
