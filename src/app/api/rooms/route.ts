import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import type { Room } from '@/types/database.types';

// Authentic hotel rooms from Creek View Inn Nuwara Eliya
const SAMPLE_ROOMS: Room[] = [
  {
    id: "2542f3f3-7113-45ad-b6e5-fe6aa5d23a3b",
    room_number: "03",
    name: "Room 03",
    floor: "Ground Floor",
    room_type: "Family Room",
    capacity: 4,
    price_per_night: 4000,
    amenities: "Ground Floor, Mountain View, Up to 4 Guests",
    image_drive_ids: ["https://res.cloudinary.com/dbomw9j7t/image/upload/v1773038622/creek-view-inn/c4i9w5q68h5q3x9y9m7y.jpg"]
  },
  {
    id: "44265ab5-257a-4c28-9fd0-cf2279ec3553",
    room_number: "04",
    name: "Room 04",
    floor: "First Floor",
    room_type: "Double Room",
    capacity: 2,
    price_per_night: 6000,
    amenities: "First Floor, Balcony, Up to 2 Guests",
    image_drive_ids: ["https://res.cloudinary.com/dbomw9j7t/image/upload/v1773038753/creek-view-inn/l6h7q8m5p3x9w2y4k1j8.jpg"]
  },
  {
    id: "54238e88-6625-4c0d-b8d9-22a862788e0b",
    room_number: "05",
    name: "Room 05",
    floor: "First Floor",
    room_type: "Family Room",
    capacity: 4,
    price_per_night: 10000,
    amenities: "First Floor, River View, Up to 4 Guests",
    image_drive_ids: ["https://res.cloudinary.com/dbomw9j7t/image/upload/v1773038851/creek-view-inn/k8j4m2p9w7y5q3x1l6h8.jpg"]
  },
  {
    id: "8c7d6e5f-4a3b-2c1d-0e9f-8a7b6c5d4e3f",
    room_number: "06",
    name: "Room 06",
    floor: "First Floor",
    room_type: "Double Room",
    capacity: 2,
    price_per_night: 6000,
    amenities: "First Floor, Creek View, Up to 2 Guests",
    image_drive_ids: ["https://res.cloudinary.com/dbomw9j7t/image/upload/v1773038965/creek-view-inn/m3p9w7y5q1l6h8j4k2x8.jpg"]
  }
];

export async function GET() {
  try {
    const { data: rooms, error } = await supabase
      .from('rooms')
      .select('*')
      .order('room_number', { ascending: true });

    if (!error && rooms && rooms.length > 0) {
      return NextResponse.json({
        source: 'supabase_database',
        count: rooms.length,
        rooms,
      });
    }

    return NextResponse.json({
      source: 'sample_data_fallback',
      count: SAMPLE_ROOMS.length,
      rooms: SAMPLE_ROOMS,
    });
  } catch (err: any) {
    return NextResponse.json({
      source: 'fallback',
      count: SAMPLE_ROOMS.length,
      rooms: SAMPLE_ROOMS,
      error: err.message,
    });
  }
}
