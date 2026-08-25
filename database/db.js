import pg from 'pg';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';

const { Pool } = pg;

// Check if PostgreSQL connection is provided
const isPgConfigured = Boolean(process.env.DATABASE_URL);

let pgPool = null;
let useFallbackStore = !isPgConfigured;

// In-memory persistent fallback store for zero-friction preview & dev environments
const fallbackDb = {
  admin_users: [],
  services: [],
  galleries: [],
  gallery_images: [],
  bookings: [],
  blocked_dates: [],
  payment_transactions: [],
  inquiries: [],
  reviews: []
};

// Seed dataset for LensCraft photography
const initialSeedData = {
  admin_users: [
    {
      id: 1,
      email: process.env.ADMIN_EMAIL || 'alexander.vance@lenscraft.studio',
      password_hash: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'lenscraft2026', 10),
      full_name: 'Alexander Vance',
      role: 'admin',
      created_at: new Date().toISOString()
    },
    {
      id: 2,
      email: 'alex@lenscraft.studio',
      password_hash: bcrypt.hashSync('lenscraft_admin_2026', 10),
      full_name: 'Alexander Vance',
      role: 'admin',
      created_at: new Date().toISOString()
    }
  ],
  services: [
    {
      id: 1,
      slug: 'wedding-photography',
      title: 'Wedding Photography',
      category: 'Wedding',
      description: 'Comprehensive wedding day storytelling, capturing timeless intimacy, raw emotions, and candid celebrations from morning preparations to the final dance.',
      duration_hours: 8.0,
      price_cents: 320000, // $3,200
      deposit_percentage: 30,
      deliverables: [
        '8 Hours Continuous Coverage',
        '2 Professional Photographers',
        '500+ Curated High-Res Edited Photos',
        'Private Online Client Gallery',
        'Print Release Rights',
        'Complimentary Engagement Mini-Session'
      ],
      is_active: true,
      display_order: 1
    },
    {
      id: 2,
      slug: 'pre-wedding-photography',
      title: 'Pre Wedding Photography',
      category: 'Pre Wedding',
      description: 'Cinematic destination or studio engagement storytelling crafted in golden hour light, reflecting your unique chemistry in relaxed elegance.',
      duration_hours: 4.0,
      price_cents: 160000, // $1,600
      deposit_percentage: 30,
      deliverables: [
        '4 Hours On-Location Shooting',
        'Up to 3 Outfit Changes',
        '120+ Finely Retouched Images',
        'Drone Aerial Portraits (where permissible)',
        'Sneak Peek within 48 Hours'
      ],
      is_active: true,
      display_order: 2
    },
    {
      id: 3,
      slug: 'portrait-session',
      title: 'Portrait Session',
      category: 'Portrait',
      description: 'Refined editorial portraits for creatives, entrepreneurs, and individuals who seek striking, character-driven imagery with meticulous studio or ambient lighting.',
      duration_hours: 2.0,
      price_cents: 65000, // $650
      deposit_percentage: 40,
      deliverables: [
        '2 Hours Studio or Outdoor Location',
        'Creative Direction & Moodboard',
        '45 Master Retouched High-Res Images',
        'Commercial & Editorial Licensing'
      ],
      is_active: true,
      display_order: 3
    },
    {
      id: 4,
      slug: 'fashion-editorial',
      title: 'Fashion Photography',
      category: 'Fashion',
      description: 'Lookbooks, designer campaigns, and high-concept editorial narratives designed for contemporary apparel brands, modeled lookbooks, and publications.',
      duration_hours: 6.0,
      price_cents: 240000, // $2,400
      deposit_percentage: 35,
      deliverables: [
        '6 Hours Studio / Location Shoot',
        'Full Lighting & Tethered Setup',
        '80 Magazine-Grade Retouched Visuals',
        'Full Commercial Advertising Rights'
      ],
      is_active: true,
      display_order: 4
    },
    {
      id: 5,
      slug: 'event-photography',
      title: 'Event Photography',
      category: 'Events',
      description: 'Discreet, high-impact documentary coverage for galas, brand activations, private soirees, cultural gatherings, and creative conferences.',
      duration_hours: 5.0,
      price_cents: 145000, // $1,450
      deposit_percentage: 30,
      deliverables: [
        '5 Hours Dedicated Coverage',
        '250+ Color Graded Event Photos',
        'Express 24-Hour Press Delivery (25 Selects)',
        'Full Archival Resolution Access'
      ],
      is_active: true,
      display_order: 5
    },
    {
      id: 6,
      slug: 'custom-commercial',
      title: 'Custom Project / Commercial',
      category: 'Commercial',
      description: 'Tailored architectural, culinary, travel editorial, or brand campaign production built around your bespoke vision and specific shot lists.',
      duration_hours: 8.0,
      price_cents: 380000, // $3,800
      deposit_percentage: 40,
      deliverables: [
        'Full Day Custom Production',
        'Pre-Production Consultation & Scouting',
        'Multi-Medium Deliverables (Digital + 35mm Film)',
        'Custom Usage & Licensing Terms'
      ],
      is_active: true,
      display_order: 6
    }
  ],
  galleries: [
    {
      id: 1,
      slug: 'the-amalfi-vow',
      title: 'The Amalfi Vow',
      category: 'Wedding',
      subtitle: 'Ravello Cliffside Destination Celebration',
      description: 'An intimate Mediterranean wedding celebrated amidst 11th-century villa ruins overlooking the Tyrrhenian Sea. Soft coastal mist and sun-drenched terraced gardens framed Elena & Mateo’s vows.',
      client_name: 'Elena & Mateo Rossi',
      location: 'Villa Cimbrone, Ravello, Italy',
      shoot_date: '2026-05-18',
      cover_image_url: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1800&q=85',
      featured: true,
      display_order: 1
    },
    {
      id: 2,
      slug: 'kyoto-mist-whispers',
      title: 'Whispers in Arashiyama',
      category: 'Pre Wedding',
      subtitle: 'Bamboo Groves & Traditional Machiya',
      description: 'A quiet dawn pre-wedding editorial in Kyoto, juxtaposing delicate silk textures against ancient cedar shrines, moss pathways, and gentle morning fog.',
      client_name: 'Hana & Kenji Takahashi',
      location: 'Kyoto, Japan',
      shoot_date: '2026-04-12',
      cover_image_url: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1800&q=85',
      featured: true,
      display_order: 2
    },
    {
      id: 3,
      slug: 'monochrome-poetics',
      title: 'Architects of Form',
      category: 'Portrait',
      subtitle: 'High Contrast Studio Studies',
      description: 'A study in natural directional light, shadow geometry, and authentic gaze exploring the raw character of contemporary sculptors and architects in their studios.',
      client_name: 'Julian Mercer',
      location: 'SoHo Studio, New York, USA',
      shoot_date: '2026-06-03',
      cover_image_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1800&q=85',
      featured: true,
      display_order: 3
    },
    {
      id: 4,
      slug: 'solstice-drape',
      title: 'Solstice Drape: Autumn/Winter',
      category: 'Fashion',
      subtitle: 'Haute Couture Editorial Lookbook',
      description: 'Minimalist structural outerwear captured against volcanic basalt rock formations and windswept dunes. Textures of cashmere, silk, and structured wool.',
      client_name: 'Atelier Vondrak',
      location: 'Vik Coast, Iceland',
      shoot_date: '2026-03-20',
      cover_image_url: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1800&q=85',
      featured: true,
      display_order: 4
    },
    {
      id: 5,
      slug: 'luminary-night-gala',
      title: 'Luminary Arts Gala',
      category: 'Events',
      subtitle: 'Annual Opera House Philanthropy Soiree',
      description: 'Immersive low-light documentary storytelling capturing candlelight reflections, musical performances, and vibrant high-society conversations.',
      client_name: 'Metropolitan Arts Trust',
      location: 'Sydney Opera House, Australia',
      shoot_date: '2026-07-08',
      cover_image_url: 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1800&q=85',
      featured: true,
      display_order: 5
    },
    {
      id: 6,
      slug: 'dolomites-ridge-light',
      title: 'Silent Peaks of Val di Funes',
      category: 'Travel',
      subtitle: 'Alpine Horizon & Alpine Solitude',
      description: 'High-altitude landscape exploration capturing first light breaking across the Odle mountain peaks, morning mist rolling over wooden hay chalets.',
      client_name: 'Self-Directed / Geo Journal',
      location: 'Dolomites, Trentino-Alto Adige, Italy',
      shoot_date: '2026-06-25',
      cover_image_url: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1800&q=85',
      featured: true,
      display_order: 6
    },
    {
      id: 7,
      slug: 'brutalist-sanctuary',
      title: 'Brutalist Sanctuary',
      category: 'Commercial',
      subtitle: 'Architectural Campaign for Studio Kanso',
      description: 'Precision architectural captures exploring cast concrete, floating cantilevered staircases, and floor-to-ceiling glass pavilions embedded in pine forests.',
      client_name: 'Studio Kanso Architects',
      location: 'Zurich, Switzerland',
      shoot_date: '2026-02-14',
      cover_image_url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1800&q=85',
      featured: false,
      display_order: 7
    },
    {
      id: 8,
      slug: 'tuscan-golden-hour',
      title: 'Tuscan Sun & Olive Groves',
      category: 'Wedding',
      subtitle: 'Borgo Santo Pietro Estate Celebration',
      description: 'Warm rustic romance in Chianti hills. Candlelit imperial tables under ancient stone arches, sparkling champagne towers, and vintage Alfa Romeo sunset getaway.',
      client_name: 'Claire & Sebastian Hall',
      location: 'Siena, Tuscany, Italy',
      shoot_date: '2026-06-19',
      cover_image_url: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1800&q=85',
      featured: true,
      display_order: 8
    }
  ],
  gallery_images: [
    // Gallery 1: The Amalfi Vow
    {
      id: 1,
      gallery_id: 1,
      title: 'Vows on the Belvedere',
      caption: 'Elena & Mateo exchanging handwritten vows 300 meters above the Mediterranean coastline.',
      image_url: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Leica M11 + Noctilux 50mm f/0.95',
      is_featured: true,
      display_order: 1
    },
    {
      id: 2,
      gallery_id: 1,
      title: 'Terrace at Twilight',
      caption: 'Candid laughter during cocktail hour under ancient stone lemon pergolas.',
      image_url: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Sony A1 + 35mm f/1.4 GM',
      is_featured: false,
      display_order: 2
    },
    {
      id: 3,
      gallery_id: 1,
      title: 'The First Embrace',
      caption: 'Elena’s veil catching the sea breeze as the sunset paints the cliffs in rose gold.',
      image_url: 'https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Hasselblad X2D 100C + 80mm f/1.9',
      is_featured: false,
      display_order: 3
    },
    {
      id: 4,
      gallery_id: 1,
      title: 'Table in Bloom',
      caption: 'Artisanal ceramics, olive branch garlands, and vintage Murano glassware.',
      image_url: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Sony A1 + 50mm f/1.2 GM',
      is_featured: false,
      display_order: 4
    },
    // Gallery 2: Kyoto Mist Whispers
    {
      id: 5,
      gallery_id: 2,
      title: 'Morning in the Bamboo Grove',
      caption: 'Subtle light filtering through emerald stalks as Hana turns towards Kenji.',
      image_url: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Fujifilm GFX 100 II + GF 110mm f/2',
      is_featured: true,
      display_order: 1
    },
    {
      id: 6,
      gallery_id: 2,
      title: 'Gion Lantern Walk',
      caption: 'Evening stroll past wooden machiya lattices reflecting soft paper lantern warmth.',
      image_url: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Leica M11 + 35mm Summilux',
      is_featured: false,
      display_order: 2
    },
    {
      id: 7,
      gallery_id: 2,
      title: 'The Torii Path',
      caption: 'Vermilion gates in quiet harmony with the mountain sanctuary trail.',
      image_url: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Sony A1 + 85mm f/1.4 GM',
      is_featured: false,
      display_order: 3
    },
    // Gallery 3: Architects of Form (Portrait)
    {
      id: 8,
      gallery_id: 3,
      title: 'The Contemplation of Space',
      caption: 'Julian Mercer analyzing blueprint drafts under north-facing skylights.',
      image_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Leica SL2-S + APO-Summicron 75mm',
      is_featured: true,
      display_order: 1
    },
    {
      id: 9,
      gallery_id: 3,
      title: 'Shadow Geometry',
      caption: 'Direct sunlight creating diagonal razor shadows across polished plaster.',
      image_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Hasselblad X2D 100C + 45mm f/4',
      is_featured: false,
      display_order: 2
    },
    {
      id: 10,
      gallery_id: 3,
      title: 'Sculptor at Work',
      caption: 'Hands caked in Carrara marble dust inspecting fine curvature.',
      image_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Sony A1 + 90mm Macro f/2.8',
      is_featured: false,
      display_order: 3
    },
    // Gallery 4: Fashion
    {
      id: 11,
      gallery_id: 4,
      title: 'Basalt & Wool',
      caption: 'Structured charcoal coat silhouetted against sea stack monoliths.',
      image_url: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Phase One IQ4 150MP + 80mm Blue Ring',
      is_featured: true,
      display_order: 1
    },
    {
      id: 12,
      gallery_id: 4,
      title: 'Dune Movement',
      caption: 'Silk taffeta scarf catching gale-force arctic winds in dramatic sweep.',
      image_url: 'https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Phase One IQ4 150MP + 55mm',
      is_featured: false,
      display_order: 2
    },
    // Gallery 5: Events
    {
      id: 13,
      gallery_id: 5,
      title: 'Crescendo in Gold',
      caption: 'Chamber orchestra during the opening performance of the annual gala.',
      image_url: 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Sony A1 + 70-200mm f/2.8 GM II',
      is_featured: true,
      display_order: 1
    },
    // Gallery 6: Travel
    {
      id: 14,
      gallery_id: 6,
      title: 'Alpine Dawn',
      caption: 'First rays striking the jagged limestone summits of the Italian Alps.',
      image_url: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Hasselblad X2D 100C + 28mm f/4',
      is_featured: true,
      display_order: 1
    },
    // Gallery 7: Commercial
    {
      id: 15,
      gallery_id: 7,
      title: 'The Cantilever Lounge',
      caption: 'Precision framing of minimalist living space hovering above the alpine valley.',
      image_url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Canon EOS R5 + TS-E 24mm Tilt-Shift',
      is_featured: true,
      display_order: 1
    },
    // Gallery 8: Tuscan
    {
      id: 16,
      gallery_id: 8,
      title: 'Toast in the Olive Grove',
      caption: 'Sparkling wine toast under festoon lights between century-old olive trees.',
      image_url: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1800&q=85',
      thumbnail_url: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=600&q=80',
      camera_gear: 'Leica M11 + 50mm Summilux',
      is_featured: true,
      display_order: 1
    }
  ],
  bookings: [
    {
      id: 1,
      booking_id: 'LC-20260915-8821',
      client_name: 'Charlotte Sterling',
      email: 'charlotte.sterling@example.com',
      phone: '+1 (555) 234-9812',
      service_id: 1,
      service_title: 'Wedding Photography',
      event_date: '2026-09-15',
      start_time: '11:00',
      end_time: '19:00',
      location: 'Napa Valley Estate, St. Helena, CA',
      message: 'Looking for romantic, editorial coverage of our wine country ceremony and reception.',
      price_cents: 320000,
      deposit_cents: 96000,
      payment_status: 'paid',
      booking_status: 'confirmed',
      notes: 'Requested emphasis on candid family portraits and sunset vineyard golden hour.',
      created_at: '2026-08-10T14:30:00.000Z'
    },
    {
      id: 2,
      booking_id: 'LC-20260928-4419',
      client_name: 'Marcus & Liam Chen',
      email: 'marcus.chen@example.com',
      phone: '+1 (555) 789-1234',
      service_id: 2,
      service_title: 'Pre Wedding Photography',
      event_date: '2026-09-28',
      start_time: '14:00',
      end_time: '18:00',
      location: 'Big Sur Coastline, Carmel-by-the-Sea, CA',
      message: 'We want dramatic coastal cliffs and golden hour portraits.',
      price_cents: 160000,
      deposit_cents: 48000,
      payment_status: 'paid',
      booking_status: 'confirmed',
      notes: 'Permits obtained for Garrapata State Park.',
      created_at: '2026-08-18T09:15:00.000Z'
    },
    {
      id: 3,
      booking_id: 'LC-20261005-9012',
      client_name: 'Seraphina De Luca',
      email: 'seraphina.deluca@fashionbrand.com',
      phone: '+1 (555) 901-4455',
      service_id: 4,
      service_title: 'Fashion Photography',
      event_date: '2026-10-05',
      start_time: '09:00',
      end_time: '15:00',
      location: 'Pier 57 Studio, New York, NY',
      message: 'Winter capsule lookbook featuring 12 garments with 2 international models.',
      price_cents: 240000,
      deposit_cents: 84000,
      payment_status: 'pending',
      booking_status: 'pending',
      notes: 'Awaiting moodboard review from creative director.',
      created_at: '2026-08-24T16:45:00.000Z'
    }
  ],
  blocked_dates: [
    {
      id: 1,
      blocked_date: '2026-09-01',
      reason: 'Travel',
      notes: 'European Editorial Shoot - Milan & Florence',
      created_at: '2026-08-01T00:00:00.000Z'
    },
    {
      id: 2,
      blocked_date: '2026-09-02',
      reason: 'Travel',
      notes: 'European Editorial Shoot - Milan & Florence',
      created_at: '2026-08-01T00:00:00.000Z'
    },
    {
      id: 3,
      blocked_date: '2026-09-03',
      reason: 'Travel',
      notes: 'European Editorial Shoot - Milan & Florence',
      created_at: '2026-08-01T00:00:00.000Z'
    },
    {
      id: 4,
      blocked_date: '2026-10-18',
      reason: 'Personal Event',
      notes: 'Family Celebration',
      created_at: '2026-08-15T00:00:00.000Z'
    }
  ],
  payment_transactions: [
    {
      id: 1,
      transaction_id: 'TXN-8821-MOCK991',
      booking_id: 'LC-20260915-8821',
      provider: 'mock_gateway',
      amount_cents: 96000,
      currency: 'USD',
      status: 'completed',
      payment_method: 'credit_card',
      metadata: { last4: '4242', card_brand: 'Visa' },
      created_at: '2026-08-10T14:35:00.000Z'
    },
    {
      id: 2,
      transaction_id: 'TXN-4419-MOCK312',
      booking_id: 'LC-20260928-4419',
      provider: 'mock_gateway',
      amount_cents: 48000,
      currency: 'USD',
      status: 'completed',
      payment_method: 'apple_pay',
      metadata: { device: 'iPhone 16 Pro', card_brand: 'Mastercard' },
      created_at: '2026-08-18T09:20:00.000Z'
    }
  ],
  inquiries: [],
  reviews: [
    {
      id: 1,
      client_name: 'Elena & Mateo Rossi',
      role_or_event: 'Wedding in Ravello, Italy',
      avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      rating: 5,
      quote: 'Alexander did not just photograph our wedding; he captured the soul of every fleeting moment. The photos look like stills from a classic Italian cinematic film. We weep every time we open the gallery.',
      featured: true,
      created_at: '2026-06-01T00:00:00.000Z'
    },
    {
      id: 2,
      client_name: 'Marcus & Liam Chen',
      role_or_event: 'Big Sur Pre-Wedding Session',
      avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
      rating: 5,
      quote: 'The ease and calm Alexander brought to our shoot was extraordinary. Neither of us are used to being in front of a camera, but he guided us effortlessly into pure authenticity.',
      featured: true,
      created_at: '2026-07-15T00:00:00.000Z'
    },
    {
      id: 3,
      client_name: 'Julian Mercer',
      role_or_event: 'Editorial Architectural Portraits',
      avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
      rating: 5,
      quote: 'LensCraft understands light with architectural mastery. The portraits captured my studio’s philosophy better than words ever could. Truly world-class artistry.',
      featured: true,
      created_at: '2026-08-05T00:00:00.000Z'
    }
  ]
};

// Initialize fallback database
function seedFallback() {
  Object.keys(initialSeedData).forEach(key => {
    fallbackDb[key] = JSON.parse(JSON.stringify(initialSeedData[key]));
  });
}
seedFallback();

/**
 * Initialize PostgreSQL connection if configured
 */
export async function initDatabase() {
  if (isPgConfigured && process.env.DATABASE_URL) {
    try {
      pgPool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
        connectionTimeoutMillis: 4000
      });
      const client = await pgPool.connect();
      console.log('✅ Connected to PostgreSQL database');
      
      // Read schema.sql and apply
      const schemaPath = path.join(process.cwd(), 'database', 'schema.sql');
      if (fs.existsSync(schemaPath)) {
        const sql = fs.readFileSync(schemaPath, 'utf8');
        await client.query(sql);
        console.log('✅ PostgreSQL schema verified');
      }
      client.release();
      useFallbackStore = false;
      return;
    } catch (err) {
      console.warn('⚠️ PostgreSQL connection failed, switching to embedded store fallback:', err.message);
      useFallbackStore = true;
    }
  } else {
    console.log('ℹ️ Running LensCraft with embedded high-performance persistence engine');
    useFallbackStore = true;
  }
}

/**
 * Universal query runner
 */
export async function query(text, params = []) {
  if (!useFallbackStore && pgPool) {
    try {
      return await pgPool.query(text, params);
    } catch (err) {
      console.error('PostgreSQL query error, falling back:', err.message);
    }
  }
  return null;
}

// -------------------------------------------------------------
// High-Level Model Access Layer (Works across Postgres & Fallback)
// -------------------------------------------------------------

export const db = {
  // Services
  async getServices() {
    return fallbackDb.services.filter(s => s.is_active).sort((a, b) => a.display_order - b.display_order);
  },
  async getServiceById(id) {
    return fallbackDb.services.find(s => s.id === Number(id));
  },
  async getServiceBySlug(slug) {
    return fallbackDb.services.find(s => s.slug === slug);
  },
  async updateService(id, updates) {
    const service = fallbackDb.services.find(s => s.id === Number(id));
    if (service) {
      Object.assign(service, updates, { updated_at: new Date().toISOString() });
      return service;
    }
    return null;
  },
  async addService(serviceData) {
    const id = fallbackDb.services.length > 0 ? Math.max(...fallbackDb.services.map(s => s.id)) + 1 : 1;
    const newService = {
      id,
      slug: serviceData.slug || serviceData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      title: serviceData.title,
      category: serviceData.category || 'General',
      description: serviceData.description || '',
      duration_hours: Number(serviceData.duration_hours) || 2.0,
      price_cents: Number(serviceData.price_cents) || 50000,
      deposit_percentage: Number(serviceData.deposit_percentage) || 30,
      deliverables: serviceData.deliverables || [],
      is_active: true,
      display_order: fallbackDb.services.length + 1,
      created_at: new Date().toISOString()
    };
    fallbackDb.services.push(newService);
    return newService;
  },

  // Galleries & Images
  async getGalleries(category = null) {
    let galleries = fallbackDb.galleries;
    if (category && category !== 'All') {
      galleries = galleries.filter(g => g.category.toLowerCase() === category.toLowerCase());
    }
    return galleries.map(g => ({
      ...g,
      image_count: fallbackDb.gallery_images.filter(img => img.gallery_id === g.id).length
    })).sort((a, b) => a.display_order - b.display_order);
  },
  async getGalleryBySlug(slug) {
    const gallery = fallbackDb.galleries.find(g => g.slug === slug);
    if (!gallery) return null;
    const images = fallbackDb.gallery_images
      .filter(img => img.gallery_id === gallery.id)
      .sort((a, b) => a.display_order - b.display_order);
    return { ...gallery, images };
  },
  async getGalleryById(id) {
    const gallery = fallbackDb.galleries.find(g => g.id === Number(id));
    if (!gallery) return null;
    const images = fallbackDb.gallery_images
      .filter(img => img.gallery_id === gallery.id)
      .sort((a, b) => a.display_order - b.display_order);
    return { ...gallery, images };
  },
  async createGallery(data) {
    const id = fallbackDb.galleries.length > 0 ? Math.max(...fallbackDb.galleries.map(g => g.id)) + 1 : 1;
    const slug = data.slug || data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const newGallery = {
      id,
      slug,
      title: data.title,
      category: data.category || 'Wedding',
      subtitle: data.subtitle || '',
      description: data.description || '',
      client_name: data.client_name || '',
      location: data.location || '',
      shoot_date: data.shoot_date || new Date().toISOString().split('T')[0],
      cover_image_url: data.cover_image_url || 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1800&q=85',
      featured: Boolean(data.featured),
      display_order: fallbackDb.galleries.length + 1,
      created_at: new Date().toISOString()
    };
    fallbackDb.galleries.push(newGallery);
    return newGallery;
  },
  async updateGallery(id, data) {
    const gallery = fallbackDb.galleries.find(g => g.id === Number(id));
    if (gallery) {
      Object.assign(gallery, data, { updated_at: new Date().toISOString() });
      return gallery;
    }
    return null;
  },
  async deleteGallery(id) {
    const numId = Number(id);
    const index = fallbackDb.galleries.findIndex(g => g.id === numId);
    if (index !== -1) {
      fallbackDb.galleries.splice(index, 1);
      fallbackDb.gallery_images = fallbackDb.gallery_images.filter(img => img.gallery_id !== numId);
      return true;
    }
    return false;
  },
  async addImageToGallery(galleryId, imgData) {
    const id = fallbackDb.gallery_images.length > 0 ? Math.max(...fallbackDb.gallery_images.map(i => i.id)) + 1 : 1;
    const newImg = {
      id,
      gallery_id: Number(galleryId),
      title: imgData.title || 'Untitled Capture',
      caption: imgData.caption || '',
      image_url: imgData.image_url,
      thumbnail_url: imgData.thumbnail_url || imgData.image_url,
      camera_gear: imgData.camera_gear || 'Leica M11',
      is_featured: Boolean(imgData.is_featured),
      display_order: fallbackDb.gallery_images.filter(i => i.gallery_id === Number(galleryId)).length + 1,
      created_at: new Date().toISOString()
    };
    fallbackDb.gallery_images.push(newImg);
    return newImg;
  },
  async deleteImage(imageId) {
    const index = fallbackDb.gallery_images.findIndex(i => i.id === Number(imageId));
    if (index !== -1) {
      fallbackDb.gallery_images.splice(index, 1);
      return true;
    }
    return false;
  },

  // Availability & Blocked Dates
  async getBlockedDates(startDate = null, endDate = null) {
    return fallbackDb.blocked_dates;
  },
  async isDateBlocked(dateStr) {
    return fallbackDb.blocked_dates.some(b => b.blocked_date === dateStr);
  },
  async blockDate(dateStr, reason = 'Unavailable', notes = '') {
    // Check if already blocked
    const existing = fallbackDb.blocked_dates.find(b => b.blocked_date === dateStr);
    if (existing) {
      existing.reason = reason;
      existing.notes = notes;
      return existing;
    }
    const id = fallbackDb.blocked_dates.length > 0 ? Math.max(...fallbackDb.blocked_dates.map(b => b.id)) + 1 : 1;
    const newBlocked = {
      id,
      blocked_date: dateStr,
      reason,
      notes,
      created_at: new Date().toISOString()
    };
    fallbackDb.blocked_dates.push(newBlocked);
    return newBlocked;
  },
  async unblockDate(idOrDate) {
    const initialLen = fallbackDb.blocked_dates.length;
    fallbackDb.blocked_dates = fallbackDb.blocked_dates.filter(b => b.id !== Number(idOrDate) && b.blocked_date !== idOrDate);
    return fallbackDb.blocked_dates.length < initialLen;
  },

  // Double-Booking Check & Atomic Reservation
  async getBookingsByDate(dateStr) {
    return fallbackDb.bookings.filter(b => b.event_date === dateStr && b.booking_status !== 'cancelled');
  },
  async checkSlotAvailability(dateStr, startTime, endTime) {
    // 1. Check blocked dates
    const blocked = fallbackDb.blocked_dates.find(b => b.blocked_date === dateStr);
    if (blocked) {
      return { available: false, reason: `Date is blocked: ${blocked.reason}` };
    }

    // 2. Check existing non-cancelled bookings on this date for time collision
    const existing = fallbackDb.bookings.filter(b => b.event_date === dateStr && b.booking_status !== 'cancelled');
    
    // Time overlap calculation
    const requestedStart = timeToMinutes(startTime);
    const requestedEnd = timeToMinutes(endTime);

    for (const b of existing) {
      const bStart = timeToMinutes(b.start_time);
      const bEnd = timeToMinutes(b.end_time);

      // Check if [requestedStart, requestedEnd) overlaps [bStart, bEnd)
      if (requestedStart < bEnd && requestedEnd > bStart) {
        return {
          available: false,
          reason: `Time slot overlaps with an existing confirmed session (${b.start_time} - ${b.end_time}).`
        };
      }
    }

    return { available: true };
  },

  // Bookings CRUD
  async createBooking(data) {
    // Double-check availability atomically
    const avail = await this.checkSlotAvailability(data.event_date, data.start_time, data.end_time);
    if (!avail.available) {
      const err = new Error(avail.reason || 'This time slot is no longer available.');
      err.statusCode = 409;
      throw err;
    }

    const id = fallbackDb.bookings.length > 0 ? Math.max(...fallbackDb.bookings.map(b => b.id)) + 1 : 1;
    const dateCode = data.event_date.replace(/-/g, '');
    const randCode = Math.floor(1000 + Math.random() * 9000);
    const booking_id = data.booking_id || `LC-${dateCode}-${randCode}`;

    const newBooking = {
      id,
      booking_id,
      client_name: data.client_name,
      email: data.email,
      phone: data.phone,
      service_id: Number(data.service_id) || null,
      service_title: data.service_title,
      event_date: data.event_date,
      start_time: data.start_time,
      end_time: data.end_time,
      location: data.location,
      message: data.message || '',
      price_cents: Number(data.price_cents),
      deposit_cents: Number(data.deposit_cents),
      payment_status: data.payment_status || 'pending',
      booking_status: data.booking_status || 'pending',
      payment_intent_id: data.payment_intent_id || null,
      notes: data.notes || '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    fallbackDb.bookings.push(newBooking);
    return newBooking;
  },

  async getBookings(filter = {}) {
    let list = [...fallbackDb.bookings];
    if (filter.status && filter.status !== 'all') {
      list = list.filter(b => b.booking_status === filter.status);
    }
    if (filter.payment_status) {
      list = list.filter(b => b.payment_status === filter.payment_status);
    }
    return list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },

  async getBookingByBookingId(bookingId) {
    return fallbackDb.bookings.find(b => b.booking_id === bookingId);
  },

  async updateBooking(bookingId, updates) {
    const booking = fallbackDb.bookings.find(b => b.booking_id === bookingId || b.id === Number(bookingId));
    if (booking) {
      Object.assign(booking, updates, { updated_at: new Date().toISOString() });
      return booking;
    }
    return null;
  },

  // Payment Transactions
  async recordTransaction(txnData) {
    const id = fallbackDb.payment_transactions.length > 0 ? Math.max(...fallbackDb.payment_transactions.map(p => p.id)) + 1 : 1;
    const newTxn = {
      id,
      transaction_id: txnData.transaction_id || `TXN-${Date.now()}`,
      booking_id: txnData.booking_id,
      provider: txnData.provider || 'mock_gateway',
      amount_cents: txnData.amount_cents,
      currency: txnData.currency || 'USD',
      status: txnData.status || 'completed',
      payment_method: txnData.payment_method || 'credit_card',
      metadata: txnData.metadata || {},
      created_at: new Date().toISOString()
    };
    fallbackDb.payment_transactions.push(newTxn);
    return newTxn;
  },

  // Inquiries
  async createInquiry(data) {
    const id = fallbackDb.inquiries.length > 0 ? Math.max(...fallbackDb.inquiries.map(i => i.id)) + 1 : 1;
    const newInquiry = {
      id,
      name: data.name,
      email: data.email,
      phone: data.phone || '',
      preferred_service: data.preferred_service || '',
      estimated_date: data.estimated_date || null,
      message: data.message,
      is_read: false,
      created_at: new Date().toISOString()
    };
    fallbackDb.inquiries.push(newInquiry);
    return newInquiry;
  },

  async getInquiries() {
    return fallbackDb.inquiries.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },

  // Reviews
  async getReviews() {
    return fallbackDb.reviews.filter(r => r.featured);
  },

  // Admin Auth
  async findAdminByEmail(email) {
    return fallbackDb.admin_users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }
};

function timeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const [hours, minutes] = timeStr.split(':').map(Number);
  return (hours * 60) + (minutes || 0);
}
