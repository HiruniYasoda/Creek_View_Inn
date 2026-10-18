import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { Room } from '@/types/database.types';

// Mock rooms data used as a fallback if the Supabase database is not yet populated
const SAMPLE_ROOMS: Room[] = [
  {
    id: 'room-1',
    room_number: '101',
    name: 'Serene Creek Deluxe Suite',
    type: 'Creek View Villa',
    price_per_night: 180,
    capacity: 2,
    amenities: ['Creek View Balcony', 'King Bed', 'Free Wi-Fi', 'Breakfast Included', 'Jacuzzi'],
    image_urls: ['/images/room1.jpg'],
    description: 'Wake up to the tranquil sounds of flowing water with private creek-side terrace views.',
    is_available: true,
  },
  {
    id: 'room-2',
    room_number: '102',
    name: 'Pine Canopy Family Lodge',
    type: 'Suite',
    price_per_night: 240,
    capacity: 4,
    amenities: ['Mountain & Creek View', '2 Queen Beds', 'Mini Bar', 'Fireplace', 'Free Wi-Fi'],
    image_urls: ['/images/room2.jpg'],
    description: 'Spacious lodge suited for families, featuring a rustic stone fireplace and lush forest views.',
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

    // Fallback: If table is not created yet or credentials are placeholders
    return NextResponse.json({
      source: 'sample_data_fallback',
      message: 'Supabase table "rooms" is empty or not yet created. Showing demo rooms.',
      count: SAMPLE_ROOMS.length,
      rooms: SAMPLE_ROOMS,
    });
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown server error';
    return NextResponse.json(
      { error: 'Failed to fetch rooms', details: errorMessage },
      { status: 500 }
    );
  }
}
