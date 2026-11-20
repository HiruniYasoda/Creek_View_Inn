import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { Room } from '@/types/database.types';

// Mock rooms data matching the 4 real suites in supabase_schema.sql
// Used as fallback whenever Supabase project is waking up or database is connecting
const SAMPLE_ROOMS: Room[] = [
  {
    id: 'room-101',
    room_number: '101',
    name: 'Creek-Side Deluxe King',
    floor: 'Ground Floor',
    room_price: 180,
    capacity: 2,
    facilities: ['Creek Balcony', 'King Bed', 'Free Wi-Fi', 'AC', 'Jacuzzi'],
    image_urls: [
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80',
    ],
    description: 'Experience serene water views and morning mist right from your private terrace.',
    is_available: true,
  },
  {
    id: 'room-102',
    room_number: '102',
    name: 'Pine Canopy Family Lodge',
    floor: 'Ground Floor',
    room_price: 240,
    capacity: 4,
    facilities: ['Mountain & Forest View', '2 Queen Beds', 'Mini Bar', 'Fireplace', 'Free Wi-Fi'],
    image_urls: [
      'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80',
    ],
    description: 'Spacious multi-bed suite with handcrafted cedar furniture and stone fireplace.',
    is_available: true,
  },
  {
    id: 'room-201',
    room_number: '201',
    name: 'Highland Stream Haven',
    floor: '1st Floor',
    room_price: 145,
    capacity: 2,
    facilities: ['Stream View', 'Queen Bed', 'Espresso Machine', 'Fast Wi-Fi', 'Private Balcony'],
    image_urls: [
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80',
    ],
    description: 'Cozy romantic room perched directly over the whispering creek stream.',
    is_available: true,
  },
  {
    id: 'room-202',
    room_number: '202',
    name: 'Panoramic Creek Penthouse',
    floor: '2nd Floor',
    room_price: 320,
    capacity: 4,
    facilities: ['360 Creek Panorama', 'Master King & Twin', 'Private Lounge', 'Butler Service'],
    image_urls: [
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
    ],
    description: 'Luxury top-floor suite overlooking the entire riverbend and pine forest valley.',
    is_available: true,
  },
];

/**
 * GET /api/rooms
 * Pure backend handler in Next.js App Router.
 * Fetches all available rooms from Supabase PostgreSQL database.
 */
export async function GET() {
  try {
    const supabase = await createClient();

    // Query the 'rooms' table in Supabase PostgreSQL
    const { data: rooms, error } = await supabase
      .from('rooms')
      .select('*')
      .order('room_number', { ascending: true });

    // If Supabase table exists and returned data, send it back
    if (!error && rooms && rooms.length > 0) {
      return NextResponse.json({
        source: 'supabase_database',
        count: rooms.length,
        rooms,
      });
    }

    // Fallback: If table is not created yet or credentials are temporarily waking up
    return NextResponse.json({
      source: 'sample_data_fallback',
      message: 'Serving fallback suite catalog.',
      count: SAMPLE_ROOMS.length,
      rooms: SAMPLE_ROOMS,
    });
  } catch (err: unknown) {
    // Graceful fallback on network/connection timeout
    return NextResponse.json({
      source: 'sample_data_fallback',
      message: 'Serving fallback suite catalog due to connection state.',
      count: SAMPLE_ROOMS.length,
      rooms: SAMPLE_ROOMS,
    });
  }
}
