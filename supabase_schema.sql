-- Creek View Inn Database Schema
-- Copy and paste this into the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query -> Run)

-- 1. Create Rooms Table
CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  room_number VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  type VARCHAR(50) NOT NULL,
  price_per_night NUMERIC(10, 2) NOT NULL,
  capacity INT NOT NULL DEFAULT 2,
  amenities TEXT[] DEFAULT '{}',
  image_urls TEXT[] DEFAULT '{}',
  description TEXT,
  is_available BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create Guests Table
CREATE TABLE IF NOT EXISTS public.guests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  phone VARCHAR(30) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create Bookings Table (Relational with Foreign Keys)
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE NOT NULL,
  guest_id UUID REFERENCES public.guests(id) ON DELETE CASCADE NOT NULL,
  check_in_date DATE NOT NULL,
  check_out_date DATE NOT NULL,
  total_nights INT NOT NULL,
  total_price NUMERIC(10, 2) NOT NULL,
  status VARCHAR(30) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED')),
  special_requests TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_date_range CHECK (check_out_date > check_in_date)
);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- 5. Create Public Read Policies for Rooms (Anyone can view rooms)
CREATE POLICY "Public rooms are viewable by everyone" 
ON public.rooms FOR SELECT 
USING (true);

-- 6. Insert Starter Rooms for Creek View Inn
INSERT INTO public.rooms (room_number, name, type, price_per_night, capacity, amenities, description, is_available)
VALUES
('101', 'Creek-Side Deluxe King', 'Creek View Villa', 180.00, 2, ARRAY['Creek Balcony', 'King Bed', 'Free Wi-Fi', 'Breakfast Included', 'Jacuzzi'], 'Experience serene water views and morning mist right from your private terrace.', true),
('102', 'Forest Pine Family Suite', 'Suite', 240.00, 4, ARRAY['Mountain & Forest View', '2 Queen Beds', 'Mini Bar', 'Fireplace', 'Free Wi-Fi'], 'Spacious multi-bed suite with handcrafted cedar furniture and stone fireplace.', true),
('201', 'Highland Stream Haven', 'Deluxe', 145.00, 2, ARRAY['Stream View', 'Queen Bed', 'Espresso Machine', 'Fast Wi-Fi'], 'Cozy romantic room perched directly over the whispering creek stream.', true)
ON CONFLICT (room_number) DO NOTHING;
