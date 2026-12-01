import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const ADMIN_USERNAME = process.env.NEXT_PUBLIC_ADMIN_USERNAME || process.env.ADMIN_USERNAME || 'admin_CVI';
const ADMIN_PASSWORD = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || 'Admin.cvi@998877';

// Front Desk Officer portal credentials
const FD_USERNAME = process.env.NEXT_PUBLIC_FD_USERNAME || process.env.FD_USERNAME || 'frontdesk';
const FD_PASSWORD = process.env.NEXT_PUBLIC_FD_PASSWORD || process.env.FD_PASSWORD || 'FD@123';

export const getValidAdminPassword = () => {
  if (typeof window !== "undefined") {
    const custom = localStorage.getItem("admin_custom_password");
    if (custom) return custom;
  }
  return ADMIN_PASSWORD;
};

const generateId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
};

// Local storage simulator for database mock
const getLocalData = (table: string): any[] => {
  if (typeof window === "undefined") {
    return getSeedData(table);
  }
  const stored = localStorage.getItem(`mock_db_${table}`);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return getSeedData(table);
    }
  }
  const seed = getSeedData(table);
  localStorage.setItem(`mock_db_${table}`, JSON.stringify(seed));
  return seed;
};

const setLocalData = (table: string, data: any[]) => {
  if (typeof window !== "undefined") {
    localStorage.setItem(`mock_db_${table}`, JSON.stringify(data));
  }
};

const getSeedData = (table: string): any[] => {
  if (table === "rooms") {
    return [
      {
        id: "27b548a2-e1ca-4654-a23a-fed2e22590f6",
        name: "Room 03",
        room_code: "room-03",
        room_number: "03",
        floor: "Ground Floor",
        room_type: "Family Room",
        capacity: 4,
        price_per_night: 4000,
        amenities: ["Hot Water", "LED TV"],
        image_drive_ids: [
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1785676615/creek_view_inn/iddlqkpepvfpao8qwwzx.webp",
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1785676619/creek_view_inn/gt5fkk33hbg1vqxz4dvp.webp",
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1785676623/creek_view_inn/omfxhapn23cpfphqqgvj.webp",
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1785676627/creek_view_inn/pahzbjahob3qtj1dk2lt.webp"
        ],
        bathroom_image_ids: [
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1785676637/creek_view_inn/jagu0qp9fpym4mnja8a8.webp"
        ],
        thumbnail_image_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1785675979/creek_view_inn/zugky2pubednp9afg3fu.jpg"
      },
      {
        id: "14017acd-f634-4d0e-b219-0db082e4db2c",
        name: "Room 04",
        room_code: "room-04",
        room_number: "04",
        floor: "First Floor",
        room_type: "Double Room",
        capacity: 2,
        price_per_night: 6000,
        amenities: ["Hot Water", "LED TV", "Kettle", "Private Balcony"],
        image_drive_ids: [
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1791938612/creek_view_inn/jvcglj050ta6w28y3enh.jpg",
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1791938619/creek_view_inn/wt0hxke5cn8wozmadgmz.jpg"
        ],
        bathroom_image_ids: [
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1791938639/creek_view_inn/pfnios73osusk29k90he.jpg"
        ],
        thumbnail_image_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1786105898/creek_view_inn/nih4zn6q6atkloymmdut.webp"
      },
      {
        id: "2542f3f3-7113-45ad-b6e6-febaa5d23a3b",
        name: "Room 05",
        room_code: "room-05",
        room_number: "05",
        floor: "First Floor",
        room_type: "Family Room",
        capacity: 4,
        price_per_night: 10000,
        amenities: ["Hot Water", "LED TV", "Kettle", "Private Balcony"],
        image_drive_ids: [
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1791938785/creek_view_inn/plpj8gzbgsyuwijhgwis.jpg"
        ],
        bathroom_image_ids: [
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1791938902/creek_view_inn/hhn3kivv63m7w5s0w6gq.jpg"
        ],
        thumbnail_image_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1786105953/creek_view_inn/bvygquhyxfuhh8w1d5k4.webp"
      },
      {
        id: "6a89bb6b-a2c3-4d4e-b5f6-0db082e4db2d",
        name: "Room 06",
        room_code: "room-06",
        room_number: "06",
        floor: "First Floor",
        room_type: "Double Room",
        capacity: 2,
        price_per_night: 6500,
        amenities: ["Hot Water", "LED TV", "Kettle", "Private Balcony"],
        image_drive_ids: [
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1786106029/creek_view_inn/x093gu0l9tcrsap64qjz.webp"
        ],
        bathroom_image_ids: [],
        thumbnail_image_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1786106029/creek_view_inn/x093gu0l9tcrsap64qjz.webp"
      },
      {
        id: "47b548a2-e1ca-4654-a23a-fed2e22590f7",
        name: "Room 07",
        room_code: "room-07",
        room_number: "07",
        floor: "First Floor",
        room_type: "Double Room",
        capacity: 2,
        price_per_night: 7000,
        amenities: ["Hot Water", "LED TV", "Kettle", "Private Balcony"],
        image_drive_ids: [
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1786106201/creek_view_inn/jghq2mrlxik4zms6yqwt.webp"
        ],
        bathroom_image_ids: [],
        thumbnail_image_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1786106201/creek_view_inn/jghq2mrlxik4zms6yqwt.webp"
      },
      {
        id: "542f3f3-7113-45ad-b6e6-febaa5d23a3c",
        name: "Room 08",
        room_code: "room-08",
        room_number: "08",
        floor: "First Floor",
        room_type: "Family Room",
        capacity: 4,
        price_per_night: 8000,
        amenities: ["Hot Water", "LED TV", "Kettle", "Private Balcony"],
        image_drive_ids: [
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1786106289/creek_view_inn/asmzcu6rqee00cwjlpzn.webp"
        ],
        bathroom_image_ids: [],
        thumbnail_image_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1786106289/creek_view_inn/asmzcu6rqee00cwjlpzn.webp"
      },
      {
        id: "21d2a929-a180-413e-88ce-578425a6c706",
        name: "Room 09",
        room_code: "room-09",
        room_number: "09",
        floor: "Second Floor",
        room_type: "Family Room",
        capacity: 4,
        price_per_night: 9000,
        amenities: ["Hot Water", "LED TV", "Kettle", "No Balcony"],
        image_drive_ids: [
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1786106361/creek_view_inn/urlhr1gf2dsbakr8ssms.webp"
        ],
        bathroom_image_ids: [],
        thumbnail_image_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1786106361/creek_view_inn/urlhr1gf2dsbakr8ssms.webp"
      },
      {
        id: "71f16221-e378-4a71-80b5-c1112473c883",
        name: "Room 10",
        room_code: "room-10",
        room_number: "10",
        floor: "Second Floor",
        room_type: "Double Room",
        capacity: 2,
        price_per_night: 7000,
        amenities: ["Hot Water", "LED TV", "Kettle", "No Balcony"],
        image_drive_ids: [
          "https://res.cloudinary.com/syaqbrzy/image/upload/v1786106405/creek_view_inn/sfql0qklilwgnfoyi12y.webp"
        ],
        bathroom_image_ids: [],
        thumbnail_image_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1786106405/creek_view_inn/sfql0qklilwgnfoyi12y.webp"
      }
    ];
  }

  if (table === "site_content") {
    return [
      {
        id: "home_hero",
        content: {
          title: "A Sanctuary of Natural Serenity & Luxury",
          subtitle: "Welcome to Creek View Inn, where elegant luxury meets the comforting sounds of the flowing creek and nature's quiet embrace."
        }
      },
      {
        id: "about_us",
        content: {
          title: "Our Heritage",
          description: "Nestled in the luxury hills, Creek View Inn has been providing travelers with exceptional comfort, peace, and natural beauty for over a decade. We are committed to making your stay an unforgettable escape."
        }
      },
      {
        id: "contact_info",
        content: {
          phone: "+94 77 123 4567",
          email: "info@creekviewinn.com",
          address: "123 River View Road, Ella, Sri Lanka"
        }
      },
      {
        id: "restaurant_categories",
        content: [
          {
            id: "beverages",
            name: "Beverages",
            description: "Warm Ceylon tea, refreshing juices, and signature mocktails.",
            image_drive_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1785786066/creek_view_inn/cwv8eowcnfcsgkifl4bo.jpg"
          },
          {
            id: "breakfast",
            name: "Breakfast",
            description: "Classic Sri Lankan and traditional English morning meals.",
            image_drive_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1785786067/creek_view_inn/fv7or0ireky5u6ztjxki.jpg"
          },
          {
            id: "lunch-dinner",
            name: "Lunch & Dinner",
            description: "Hearty rice and curry, grilled meats, and local delicacies.",
            image_drive_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1785786068/creek_view_inn/bwuygqkvzd4vrgxf3p4u.jpg"
          },
          {
            id: "bite-corner",
            name: "Bite Corner",
            description: "Crispy snacks, devilled items, and quick finger food.",
            image_drive_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1785786070/creek_view_inn/jcugj21kmiolothvqkkj.jpg"
          },
          {
            id: "bbq",
            name: "BBQ",
            description: "Sizzling hot grilled chicken, pork, and seafood platters.",
            image_drive_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1785786072/creek_view_inn/lm77w8mimyeclhrcyugo.jpg"
          },
          {
            id: "sandwich",
            name: "Sandwich",
            description: "Freshly toasted paninis, club sandwiches, and wraps.",
            image_drive_id: "https://res.cloudinary.com/syaqbrzy/image/upload/v1785786075/creek_view_inn/tei8te9azolomafzdtsq.jpg"
          }
        ]
      }
    ];
  }

  if (table === "bookings") {
    return [
      {
        id: "b-1",
        name: "Hiru Perera",
        email: "hiru@example.com",
        phone: "+94 77 999 8888",
        room_id: "room-03",
        check_in: "2026-08-10",
        check_out: "2026-08-15",
        guests_count: 3,
        special_requests: "Requires late evening check-in, around 9:00 PM.",
        status: "Pending",
        created_at: new Date().toISOString()
      },
      {
        id: "b-2",
        name: "Sarah Jenkins",
        email: "sarah@gmail.com",
        phone: "+1 415 555 2671",
        room_id: "suite-deluxe",
        check_in: "2026-08-12",
        check_out: "2026-08-14",
        guests_count: 2,
        special_requests: "Anniversary setup with flowers if possible.",
        status: "Confirmed",
        created_at: new Date(Date.now() - 86400000).toISOString()
      }
    ];
  }

  if (table === "restaurant_menu") {
    return [
      {
        id: "m-1",
        name: "Traditional Sri Lankan Rice & Curry",
        price: "2800.00",
        category: "Lunch & Dinner",
        display_order: 1,
        sub_category: "Local Specials"
      },
      {
        id: "m-2",
        name: "Creek View Signature Breakfast",
        price: "1800.00",
        category: "Breakfast",
        display_order: 1,
        sub_category: "Sri Lankan Breakfast"
      },
      {
        id: "m-3",
        name: "Spiced Ceylon Tea",
        price: "650.00",
        category: "Beverages",
        display_order: 1,
        sub_category: "Ceylon Tea"
      },
      {
        id: "m-3-b",
        name: "Premium Green Tea",
        price: "700.00",
        category: "Beverages",
        display_order: 2,
        sub_category: "Ceylon Tea"
      },
      {
        id: "m-3-c",
        name: "Fresh Lime & Mint Juice",
        price: "850.00",
        category: "Beverages",
        display_order: 3,
        sub_category: "Fresh Juices"
      },
      {
        id: "m-4",
        name: "Devilled Chicken Bites",
        price: "1850.00",
        category: "Bite Corner",
        display_order: 1,
        sub_category: "Hot Bites"
      },
      {
        id: "m-5",
        name: "Creek Grill BBQ Chicken",
        price: "3200.00",
        category: "BBQ",
        display_order: 1,
        sub_category: "Grills"
      },
      {
        id: "m-6",
        name: "Club Sandwich Deluxe",
        price: "2100.00",
        category: "Sandwich",
        display_order: 1,
        sub_category: "Toasted Sandwiches"
      }
    ];
  }

  if (table === "travel_guide") {
    return [
      {
        id: "tg-1",
        name: "Gregory Lake",
        description: "Located in the heart of Nuwara Eliya, Gregory Lake is a scenic reservoir surrounded by parks and pathways. Perfect for water sports, swan boat rides, horse riding, or a quiet sunset stroll.",
        distance: "1.5 km from hotel",
        image_drive_id: "https://images.unsplash.com/photo-1546708973-b339540b5162?q=80&w=600&auto=format&fit=crop",
        route_image_drive_id: "https://images.unsplash.com/photo-1524661135-423995f22d0b?q=80&w=600&auto=format&fit=crop",
        map_link: "https://maps.google.com/?q=Gregory+Lake+Nuwara+Eliya",
        opening_hours: "6:00 AM - 6:00 PM",
        entrance_fee: "200 LKR (Local), 1500 LKR (Foreign)",
        estimated_travel_time: "5 mins drive"
      },
      {
        id: "tg-2",
        name: "Horton Plains National Park",
        description: "A UNESCO World Heritage site known for its dramatic landscapes, grasslands, cloud forests, and rich biodiversity. Features the famous World's End sheer cliff drop and the gorgeous Baker's Falls.",
        distance: "28 km from hotel",
        image_drive_id: "https://images.unsplash.com/photo-1589302168068-9a4960d57d99?q=80&w=600&auto=format&fit=crop",
        route_image_drive_id: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=600&auto=format&fit=crop",
        map_link: "https://maps.google.com/?q=Horton+Plains+National+Park",
        opening_hours: "6:00 AM - 4:00 PM",
        entrance_fee: "500 LKR (Local), 8000 LKR (Foreign)",
        estimated_travel_time: "50 mins drive"
      },
      {
        id: "tg-3",
        name: "Hakgala Botanical Garden",
        description: "The second largest botanical garden in Sri Lanka, nestled under the Hakgala Rock. Famous for its exquisite rose gardens, orchids, ferns, and towering eucalyptus trees.",
        distance: "8 km from hotel",
        image_drive_id: "https://images.unsplash.com/photo-1598902108854-10e335adac99?q=80&w=600&auto=format&fit=crop",
        route_image_drive_id: "https://images.unsplash.com/photo-1448375240586-882707db888b?q=80&w=600&auto=format&fit=crop",
        map_link: "https://maps.google.com/?q=Hakgala+Botanical+Garden",
        opening_hours: "7:30 AM - 5:30 PM",
        entrance_fee: "150 LKR (Local), 3000 LKR (Foreign)",
        estimated_travel_time: "15 mins drive"
      },
      {
        id: "tg-4",
        name: "Pedro Tea Estate",
        description: "Walk through green tea bushes where Sri Lanka's famous Ceylon Tea is grown. Take a factory tour to see the traditional process of tea manufacturing and taste fresh tea at the café.",
        distance: "4.5 km from hotel",
        image_drive_id: "https://images.unsplash.com/photo-1563889362-5839fd6e1e43?q=80&w=600&auto=format&fit=crop",
        route_image_drive_id: "https://images.unsplash.com/photo-1502082553048-f009c37129b9?q=80&w=600&auto=format&fit=crop",
        map_link: "https://maps.google.com/?q=Pedro+Tea+Estate+Nuwara+Eliya",
        opening_hours: "8:00 AM - 5:00 PM",
        entrance_fee: "500 LKR",
        estimated_travel_time: "10 mins drive"
      }
    ];
  }

  if (table === "travel_packages") {
    return [
      {
        id: "pkg-1",
        name: "Tour Package 01",
        description: "Full day excursion around beautiful local sightseeing spots in Nuwara Eliya.",
        price: "13,000 LKR",
        duration: "10 Hours",
        inclusions: "Private Transport, Entry Permits",
        image_drive_id: "https://images.unsplash.com/photo-1546708973-b339540b5162?q=80&w=600&auto=format&fit=crop",
        destinations: "Single Tree Temple\nKande-Ela Reservoir\nStrawberry Farm\nNew-Zealand Farm Ambewela\nHakgala Botanical Garden\nSeetha Amman Kovil\nGregory Park\nVictoriya Park\nMahamevnawa Asapuwa\nGalway's land National Park\nMoon Plains",
        time_range: "8.00 AM to 6.00 PM",
        prices: "Up to 5 People: 13,000 LKR\nUp to 10 People: 15,500 LKR",
        display_order: 1
      },
      {
        id: "pkg-2",
        name: "Tour Package 02",
        description: "Wildlife trekking and farm visits including Horton Plains National Park.",
        price: "15,500 LKR",
        duration: "10 Hours",
        inclusions: "Jeep Transport, Hiking Guide",
        image_drive_id: "https://images.unsplash.com/photo-1589302168068-9a4960d57d99?q=80&w=600&auto=format&fit=crop",
        destinations: "Single Tree Temple\nStrawberry Farm\nNew-Zealand Farm Ambewela\nHorton Plains",
        time_range: "8.00 AM to 6.00 PM",
        prices: "Up to 5 People: 15,500 LKR\nUp to 10 People: 17,500 LKR",
        display_order: 2
      },
      {
        id: "pkg-3",
        name: "Tour Package 03",
        description: "Station pickup and drop transitions for train transfers.",
        price: "3,000 LKR",
        duration: "Transfer",
        inclusions: "Luggage assistance, Station Transfer",
        image_drive_id: "https://images.unsplash.com/photo-1546708973-b339540b5162?q=80&w=600&auto=format&fit=crop",
        destinations: "",
        time_range: "",
        prices: "Nanu-Oya Pickup: 3,000 LKR\nNanu-Oya Drop: 3,000 LKR",
        display_order: 3
      }
    ];
  }

  if (table === "vehicles") {
    return [
      {
        id: "v-wagonr",
        name: "Suzuki Wagon R (Hybrid)",
        type: "Standard Hatchback",
        passengers: 4,
        transmission: "Automatic",
        fuel: "Petrol/Hybrid",
        price_per_day: 10500,
        count: 3,
        with_driver: false,
        description: "Compact and extremely fuel-efficient, the Wagon R is the perfect choice for city driving and quick navigations in Nuwara Eliya.",
        image_drive_id: "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?q=80&w=800&auto=format&fit=crop",
        display_order: 1
      },
      {
        id: "v-premio",
        name: "Toyota Premio",
        type: "Premium Sedan",
        passengers: 5,
        transmission: "Automatic",
        fuel: "Petrol",
        price_per_day: 15000,
        count: 2,
        with_driver: true,
        description: "Experience Nuwara Eliya in comfort. The Toyota Premio offers elegant styles, smooth suspension, and plenty of luggage space.",
        image_drive_id: "https://images.unsplash.com/photo-1617531653332-bd46c24f2068?q=80&w=800&auto=format&fit=crop",
        display_order: 2
      },
      {
        id: "v-montero",
        name: "Mitsubishi Montero SUV",
        type: "Luxury SUV (4x4)",
        passengers: 7,
        transmission: "Automatic / Tiptronic",
        fuel: "Diesel",
        price_per_day: 24000,
        count: 1,
        with_driver: true,
        description: "Command the mountainous terrain. Ideal for family road trips to Hortons Plains or Ella, offering maximum safety, space, and power.",
        image_drive_id: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?q=80&w=800&auto=format&fit=crop",
        display_order: 3
      },
      {
        id: "v-vespa",
        name: "Vespa Scooter",
        type: "Scooter / Two Wheeler",
        passengers: 2,
        transmission: "Automatic",
        fuel: "Petrol",
        price_per_day: 4500,
        count: 4,
        with_driver: false,
        description: "Feel the cold mountain breeze. Rent a premium Vespa scooter to explore Nuwara Eliya town, Lake Gregory, and nearby waterfalls at your own pace.",
        image_drive_id: "https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=800&auto=format&fit=crop",
        display_order: 4
      }
    ];
  }

  if (table === "vehicle_bookings") {
    return [
      {
        id: "vb-1",
        customer_name: "Amal Silva",
        customer_email: "amal@example.com",
        customer_phone: "+94 77 123 4567",
        vehicle_id: "v-montero",
        start_date: "2026-08-11",
        end_date: "2026-08-14",
        driver_option: "with-driver",
        notes: "Airport pickup needed.",
        status: "confirmed",
        total_price: 85500,
        created_at: new Date().toISOString()
      },
      {
        id: "vb-2",
        customer_name: "John Doe",
        customer_email: "john@example.com",
        customer_phone: "+1 555 0199",
        vehicle_id: "v-vespa",
        start_date: "2026-08-15",
        end_date: "2026-08-17",
        driver_option: "self-drive",
        notes: "Will need two helmets.",
        status: "pending",
        total_price: 9000,
        created_at: new Date(Date.now() - 3600000).toISOString()
      }
    ];
  }

  return [];
};

class MockQueryBuilder {
  private table: string;
  private filters: Array<(item: any) => boolean> = [];
  private orderField: string = "";
  private orderAscending: boolean = true;
  private singleResult: boolean = false;
  private payload: any = null;
  private limitCount: number | null = null;
  private action: "select" | "insert" | "update" | "delete" | "upsert" = "select";

  constructor(table: string) {
    this.table = table;
  }

  select(columns?: string) {
    this.action = "select";
    return this;
  }

  order(field: string, options?: { ascending?: boolean }) {
    this.orderField = field;
    this.orderAscending = options?.ascending !== false;
    return this;
  }

  eq(field: string, value: any) {
    this.filters.push(item => item[field] === value);
    return this;
  }

  neq(field: string, value: any) {
    this.filters.push(item => item[field] !== value);
    return this;
  }

  in(field: string, values: any[]) {
    this.filters.push(item => Array.isArray(values) && values.includes(item[field]));
    return this;
  }

  lt(field: string, value: any) {
    this.filters.push(item => item[field] < value);
    return this;
  }

  gt(field: string, value: any) {
    this.filters.push(item => item[field] > value);
    return this;
  }

  lte(field: string, value: any) {
    this.filters.push(item => item[field] <= value);
    return this;
  }

  gte(field: string, value: any) {
    this.filters.push(item => item[field] >= value);
    return this;
  }

  is(field: string, value: any) {
    this.filters.push(item => item[field] === value);
    return this;
  }

  ilike(field: string, pattern: string) {
    const clean = pattern.replace(/%/g, "").toLowerCase();
    this.filters.push(item => String(item[field] || "").toLowerCase().includes(clean));
    return this;
  }

  like(field: string, pattern: string) {
    const clean = pattern.replace(/%/g, "");
    this.filters.push(item => String(item[field] || "").includes(clean));
    return this;
  }

  contains(field: string, values: any[]) {
    this.filters.push(item => {
      const arr = item[field];
      if (Array.isArray(arr)) {
        return values.every(v => arr.includes(v));
      }
      return false;
    });
    return this;
  }

  or(filterString: string) {
    this.filters.push(item => {
      const parts = filterString.split(",");
      return parts.some(part => {
        const eqMatch = part.match(/([^.]+)\.eq\."([^"]+)"/);
        if (eqMatch) {
          const [, field, val] = eqMatch;
          return item[field] === val;
        }
        return false;
      });
    });
    return this;
  }

  maybeSingle() {
    this.singleResult = true;
    return this;
  }

  single() {
    this.singleResult = true;
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  insert(payload: any) {
    this.action = "insert";
    this.payload = payload;
    return this;
  }

  update(payload: any) {
    this.action = "update";
    this.payload = payload;
    return this;
  }

  upsert(payload: any) {
    this.action = "upsert";
    this.payload = payload;
    return this;
  }

  delete() {
    this.action = "delete";
    return this;
  }

  async execute() {
    let data = getLocalData(this.table);

    if (this.action === "select") {
      for (const filter of this.filters) {
        data = data.filter(filter);
      }
      
      // Perform join mock for bookings
      if (this.table === "bookings") {
        const roomsData = getLocalData("rooms");
        data = data.map(booking => {
          const matchedRoom = roomsData.find(r => r.id === booking.room_id);
          return {
            ...booking,
            rooms: matchedRoom ? { name: matchedRoom.name } : { name: "Unknown Room" }
          };
        });
      }

      // Perform join mock for vehicle bookings
      if (this.table === "vehicle_bookings") {
        const vehiclesData = getLocalData("vehicles");
        data = data.map(booking => {
          const matchedVehicle = vehiclesData.find(v => v.id === booking.vehicle_id);
          return {
            ...booking,
            vehicles: matchedVehicle ? { name: matchedVehicle.name, type: matchedVehicle.type } : { name: "Unknown Vehicle", type: "" }
          };
        });
      }

      if (this.orderField) {
        data.sort((a, b) => {
          const valA = a[this.orderField];
          const valB = b[this.orderField];
          if (typeof valA === "number" && typeof valB === "number") {
            return this.orderAscending ? valA - valB : valB - valA;
          }
          const strA = String(valA).toLowerCase();
          const strB = String(valB).toLowerCase();
          if (strA < strB) return this.orderAscending ? -1 : 1;
          if (strA > strB) return this.orderAscending ? 1 : -1;
          return 0;
        });
      }

      if (this.limitCount !== null) {
        data = data.slice(0, this.limitCount);
      }

      return {
        data: this.singleResult ? (data[0] || null) : data,
        error: null
      };
    }

    if (this.action === "insert") {
      const itemsToInsert = Array.isArray(this.payload) ? this.payload : [this.payload];
      const insertedItems = itemsToInsert.map(item => ({
        id: item.id || generateId(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...item
      }));
      data.push(...insertedItems);
      setLocalData(this.table, data);
      return {
        data: Array.isArray(this.payload) ? insertedItems : insertedItems[0],
        error: null
      };
    }

    if (this.action === "update") {
      const itemsToUpdate = data.filter(item => {
        return this.filters.every(filter => filter(item));
      });
      itemsToUpdate.forEach(item => {
        Object.assign(item, this.payload, { updated_at: new Date().toISOString() });
      });
      setLocalData(this.table, data);
      return {
        data: itemsToUpdate,
        error: null
      };
    }

    if (this.action === "upsert") {
      const itemsToUpsert = Array.isArray(this.payload) ? this.payload : [this.payload];
      for (const item of itemsToUpsert) {
        const existingIdx = data.findIndex(x => x.id === item.id);
        if (existingIdx >= 0) {
          Object.assign(data[existingIdx], item, { updated_at: new Date().toISOString() });
        } else {
          data.push({
            id: item.id || generateId(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...item
          });
        }
      }
      setLocalData(this.table, data);
      return {
        data: this.payload,
        error: null
      };
    }

    if (this.action === "delete") {
      const remaining = data.filter(item => {
        return !this.filters.every(filter => filter(item));
      });
      setLocalData(this.table, remaining);
      return {
        data: null,
        error: null
      };
    }

    return { data: null, error: null };
  }

  then(resolve: any) {
    this.execute().then(resolve);
  }
}

// A robust mock proxy for build-time safety when environment variables are empty.
// This allows the build to compile pages statically by returning mock empty datasets.
const createMockSupabase = () => {
  const mockAuth = {
    async getSession() {
      if (typeof window !== "undefined") {
        const mockLoggedIn = localStorage.getItem("mock_admin_logged_in") === "true";
        if (mockLoggedIn) {
          const role = localStorage.getItem("mock_staff_role") || "admin";
          const email = role === "front_desk" ? FD_USERNAME : ADMIN_USERNAME;
          return {
            data: {
              session: {
                access_token: role === "front_desk" ? "mock-token-fd" : "mock-token-xyz",
                user: { email, user_metadata: { role } }
              }
            },
            error: null
          };
        }
      }
      return { data: { session: null }, error: null };
    },
    async getUser(token?: string) {
      return { data: { user: { email: ADMIN_USERNAME } }, error: null };
    },
    async signOut() {
      if (typeof window !== "undefined") {
        localStorage.removeItem("mock_admin_logged_in");
        localStorage.removeItem("mock_staff_role");
      }
      return { error: null };
    },
    async signInWithPassword({ email, password }: any) {
      if ((email === FD_USERNAME || email === "frontdesk_CVI") && password === FD_PASSWORD) {
        if (typeof window !== "undefined") {
          localStorage.setItem("mock_admin_logged_in", "true");
          localStorage.setItem("mock_staff_role", "front_desk");
        }
        const fdSession = {
          access_token: "mock-token-fd",
          user: { email: FD_USERNAME, user_metadata: { role: "front_desk" } }
        };
        return { data: { session: fdSession }, error: null };
      }
      if ((email === ADMIN_USERNAME || email === "admin_CVI") && (password === ADMIN_PASSWORD || password === "Admin.cvi@998877")) {
        if (typeof window !== "undefined") {
          localStorage.setItem("mock_admin_logged_in", "true");
          localStorage.setItem("mock_staff_role", "admin");
        }
        const mockSession = {
          access_token: "mock-token-xyz",
          user: { email: ADMIN_USERNAME, user_metadata: { role: "admin" } }
        };
        return { data: { session: mockSession }, error: null };
      }
      return { data: { session: null }, error: new Error("Invalid username or password.") };
    }
  };

  const builder: any = {
    auth: mockAuth,
    from(tableName: string) {
      return new MockQueryBuilder(tableName);
    },
    then(resolve: any) {
      resolve({ data: [], error: null });
    }
  };

  const handler: ProxyHandler<any> = {
    get(target, prop): any {
      if (prop === 'auth') {
        return mockAuth;
      }
      if (prop === 'from') {
        return (tableName: string) => new MockQueryBuilder(tableName);
      }
      if (prop === 'then') {
        return (resolve: any) => resolve({ data: [], error: null });
      }
      if (prop in target) {
        return target[prop];
      }
      return () => new Proxy(builder, handler);
    }
  };
  return new Proxy(builder, handler);
};

const getSupabaseClient = () => {
  if (!supabaseUrl || !supabaseAnonKey) {
    return createMockSupabase() as any;
  }
  
  const realSupabase = createClient(supabaseUrl, supabaseAnonKey);
  
  return new Proxy(realSupabase, {
    get(target, prop) {
      if (prop === 'auth') {
        const realAuth = target.auth;
        
        return new Proxy(realAuth, {
          get(authTarget, authProp) {
            if (authProp === 'getSession') {
              return async () => {
                if (typeof window !== "undefined" && localStorage.getItem("mock_admin_logged_in") === "true") {
                  const role = localStorage.getItem("mock_staff_role") || "admin";
                  const email = role === "front_desk" ? FD_USERNAME : ADMIN_USERNAME;
                  return {
                    data: {
                      session: {
                        access_token: role === "front_desk" ? "mock-token-fd" : "mock-token-xyz",
                        user: { email, user_metadata: { role } }
                      }
                    },
                    error: null
                  };
                }
                return authTarget.getSession();
              };
            }
            if (authProp === 'getUser') {
              return async (token?: string) => {
                const checkToken = token || (typeof window !== "undefined" ? localStorage.getItem("sb-access-token") : null);
                if (checkToken === "mock-token-fd" || token === "mock-token-fd") {
                  return { data: { user: { email: FD_USERNAME, user_metadata: { role: "front_desk" } } }, error: null };
                }
                if (checkToken === "mock-token-xyz" || token === "mock-token-xyz") {
                  return { data: { user: { email: ADMIN_USERNAME, user_metadata: { role: "admin" } } }, error: null };
                }
                return authTarget.getUser(token);
              };
            }
            if (authProp === 'signInWithPassword') {
              return async ({ email, password }: any) => {
                const validPass = getValidAdminPassword();
                try {
                  // Front Desk Officer credential check
                  if ((email === FD_USERNAME || email === "frontdesk_CVI") && password === FD_PASSWORD) {
                    if (typeof window !== "undefined") {
                      localStorage.setItem("mock_admin_logged_in", "true");
                      localStorage.setItem("mock_staff_role", "front_desk");
                    }
                    const fdSession = {
                      access_token: "mock-token-fd",
                      user: { email: FD_USERNAME, user_metadata: { role: "front_desk" } }
                    };
                    return { data: { session: fdSession }, error: null };
                  }

                  // Direct check against configured or updated admin credentials
                  if ((email === ADMIN_USERNAME || email === "admin_CVI") && (password === validPass || password === ADMIN_PASSWORD || password === "Admin.cvi@998877")) {
                    if (typeof window !== "undefined") {
                      localStorage.setItem("mock_admin_logged_in", "true");
                      localStorage.setItem("mock_staff_role", "admin");
                    }
                    const mockSession = {
                      access_token: "mock-token-xyz",
                      user: { email: ADMIN_USERNAME, user_metadata: { role: "admin" } }
                    };
                    return { data: { session: mockSession }, error: null };
                  }

                  const res = await authTarget.signInWithPassword({ email, password });
                  if (!res.error) {
                    if (typeof window !== "undefined") {
                      localStorage.removeItem("mock_admin_logged_in");
                      localStorage.removeItem("mock_staff_role");
                    }
                    return res;
                  }
                  
                  return res;
                } catch (err) {
                  if ((email === FD_USERNAME || email === "frontdesk_CVI") && password === FD_PASSWORD) {
                    if (typeof window !== "undefined") {
                      localStorage.setItem("mock_admin_logged_in", "true");
                      localStorage.setItem("mock_staff_role", "front_desk");
                    }
                    const fdSession = {
                      access_token: "mock-token-fd",
                      user: { email: FD_USERNAME, user_metadata: { role: "front_desk" } }
                    };
                    return { data: { session: fdSession }, error: null };
                  }
                  if ((email === ADMIN_USERNAME || email === "admin_CVI") && (password === validPass || password === ADMIN_PASSWORD || password === "Admin.cvi@998877")) {
                    if (typeof window !== "undefined") {
                      localStorage.setItem("mock_admin_logged_in", "true");
                      localStorage.setItem("mock_staff_role", "admin");
                    }
                    const mockSession = {
                      access_token: "mock-token-xyz",
                      user: { email: ADMIN_USERNAME, user_metadata: { role: "admin" } }
                    };
                    return { data: { session: mockSession }, error: null };
                  }
                  throw err;
                }
              };
            }
            if (authProp === 'signOut') {
              return async () => {
                if (typeof window !== "undefined") {
                  localStorage.removeItem("mock_admin_logged_in");
                  localStorage.removeItem("mock_staff_role");
                }
                return authTarget.signOut();
              };
            }
            
            const val = authTarget[authProp as keyof typeof authTarget];
            return typeof val === 'function' ? val.bind(authTarget) : val;
          }
        });
      }
      
      const val = target[prop as keyof typeof target];
      return typeof val === 'function' ? val.bind(target) : val;
    }
  });
};

// Client for general public access (respects Row Level Security policies)
export const supabase = getSupabaseClient();

// Admin client for backend API routes (bypasses RLS)
export const supabaseAdmin = supabaseUrl && supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : supabase;
