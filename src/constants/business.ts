import type {
  BannerRecord,
  BusinessSettings,
  DeliveryType,
  TimeSlot,
} from '@/types/models';

export const BUSINESS_DEFAULTS: BusinessSettings = {
  businessName: 'Shree Seva Aqua Cooling',
  tagline: 'Pure Water... Healthier Life...',
  address: 'Panchal Nagar, Diggi Road, Omerga, Maharashtra, India',
  phone: '+91 90000 00000',
  whatsappPhone: '+919000000000',
  email: 'shreeseva.aqua@gmail.com',
  openingHours: '6:00 AM – 9:00 PM (All Days)',
  serviceAvailable: true,
  holidayNotice: '',
  promotionalMessage:
    'Book your water jars one day in advance for guaranteed timely delivery across Omerga.',
  pricing: {
    jarPricePaise: 2500, // Admin-configurable; initial default ₹25 (editable in Admin Pricing)
    regularDeliveryChargePaise: 2000, // ₹20 per jar
    urgentDeliveryChargePaise: 3000, // ₹30 per jar
    urgentRadiusKm: 1.5,
    bulkMinJars: 20,
    bulkDiscountPerJarPaise: 0,
    extraChargeNote: 'Orders beyond 1.5 km require admin confirmation for urgent delivery rate.',
  },
  purifierFeatures: [
    {
      id: 'tds-control',
      title: 'TDS Control',
      description:
        'Precision mineral balancing using dedicated TDS control to maintain pleasant taste and safe drinking water quality.',
      status: 'ACTIVE',
    },
    {
      id: 'ozonation',
      title: 'Ozone Treatment (Ozonation)',
      description:
        'Separate disinfection step using ozonation to help keep water hygienic and fresh in sealed jars. (Note: Ozonation does not reduce TDS; TDS is managed separately.)',
      status: 'ACTIVE',
    },
    {
      id: 'uv-purification',
      title: 'UV Purification',
      description:
        'Additional ultraviolet purification stage is planned as an upcoming enhancement to our facility.',
      status: 'UPCOMING',
    },
  ],
  githubRepo: process.env.EXPO_PUBLIC_GITHUB_REPO || 'rahulrathod2002/shree-seva-aqua-cooling',
  updatedAt: Date.now(),
};

export const DEFAULT_BANNERS: BannerRecord[] = [
  {
    id: 'default-shree-hero',
    title: 'Shree Seva Aqua Cooling',
    subtitle: 'Pure Water... Healthier Life... — TDS Control, Ozone Treatment & Doorstep Delivery.',
    localAssetKey: 'shree',
    sortOrder: 0,
    active: true,
    updatedAt: 0,
  },
  {
    id: 'default-1',
    title: 'Pure Drinking Water at Your Doorstep',
    subtitle: 'TDS-controlled & ozonated chilled 20L water jars in Omerga.',
    ctaLabel: 'Book Now',
    localAssetKey: 'pure',
    sortOrder: 1,
    active: true,
    updatedAt: 0,
  },
  {
    id: 'default-2',
    title: 'Urgent Water Delivery Available',
    subtitle: 'Fast doorstep delivery within 1.5 km. Outside radius confirmed by admin.',
    ctaLabel: 'Order Urgent',
    localAssetKey: 'urgent',
    sortOrder: 2,
    active: true,
    updatedAt: 0,
  },
  {
    id: 'default-3',
    title: 'Bulk Water Supply for Functions & Events',
    subtitle: 'Weddings, birthdays, religious gatherings & corporate events.',
    ctaLabel: 'Event Booking',
    localAssetKey: 'events',
    sortOrder: 3,
    active: true,
    updatedAt: 0,
  },
  {
    id: 'default-4',
    title: 'Festival & Special Occasion Bookings',
    subtitle: 'Reliable chilled water jar supply for community celebrations.',
    ctaLabel: 'Plan Ahead',
    localAssetKey: 'festival',
    sortOrder: 4,
    active: true,
    updatedAt: 0,
  },
  {
    id: 'default-5',
    title: 'Book Your Water Jars One Day in Advance',
    subtitle: 'Please inform us at least 24 hours before your event or function.',
    ctaLabel: 'Schedule Now',
    localAssetKey: 'advance',
    sortOrder: 5,
    active: true,
    updatedAt: 0,
  },
];

export const DEFAULT_SLOT_CAPACITY: Record<TimeSlot, number> = {
  MORNING: 25,
  AFTERNOON: 20,
  EVENING: 25,
};

export const TIME_SLOTS: { key: TimeSlot; label: string; window: string }[] = [
  { key: 'MORNING', label: 'Morning', window: '7:00 AM – 11:00 AM' },
  { key: 'AFTERNOON', label: 'Afternoon', window: '12:00 PM – 4:00 PM' },
  { key: 'EVENING', label: 'Evening', window: '5:00 PM – 8:30 PM' },
];

export const DELIVERY_TYPE_LABELS: Record<DeliveryType, string> = {
  REGULAR: 'Regular Route',
  URGENT: 'Urgent Delivery',
};

export const CACHE_KEYS = {
  THEME: '@ssac_theme_pref',
  SETTINGS: '@ssac_business_settings',
  SETTINGS_TS: '@ssac_business_settings_ts',
  BANNERS: '@ssac_banners',
  BANNERS_TS: '@ssac_banners_ts',
} as const;

export const CACHE_TTL_MS = {
  SETTINGS: 6 * 60 * 60 * 1000, // 6 hours — big Spark read savings!
  BANNERS: 6 * 60 * 60 * 1000,
} as const;

export const APP_VERSION = '1.0.0';
