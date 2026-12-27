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
  phone: '+91 9767216506',
  whatsappPhone: '+91 9767216506',
  email: 'shreeseva.aqua@gmail.com',
  openingHours: '7:00 AM – 8:00 PM (All Days)',
  serviceAvailable: true,
  holidayNotice: '',
  promotionalMessage:
    'Book your water jars one day in advance for guaranteed timely delivery across Omerga.',
  pricing: {
    jarPricePaise: 2000, // Admin-configurable; default ₹20 per jar (editable in Admin Pricing)
    regularDeliveryChargePaise: 2000, // ₹20 per jar
    urgentDeliveryChargePaise: 1000, // ₹10 per jar inside 1.5 km (₹20 water + ₹10 delivery = ₹30/jar)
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
        'Planned upcoming disinfection stage using ozonation to help keep water hygienic and fresh in sealed jars. (Note: Ozonation does not reduce TDS; TDS is managed separately.)',
      status: 'UPCOMING',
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
    title: 'श्री सेवा अ‍ॅक्वा कूलिंग',
    subtitle: 'शुद्ध पाणी... निरोगी आयुष्य... — टीडीएस नियंत्रण व घरपोच सेवा. (ओझोन व यूव्ही शुद्धीकरण लवकरच येत आहे)',
    localAssetKey: 'shree',
    sortOrder: 0,
    active: true,
    updatedAt: 0,
  },
  {
    id: 'default-drought-awareness',
    title: 'पाण्याचा प्रत्येक थेंब अमूल्य आहे',
    subtitle: 'दुष्काळ आणि पाणीटंचाईच्या या काळात पाण्याचा काटकसरीने वापर करा. पाणी वाचवा, जीवन वाचवा!',
    ctaLabel: 'पाणी वाचवा',
    localAssetKey: 'drought',
    sortOrder: 1,
    active: true,
    updatedAt: 0,
  },
  {
    id: 'default-1',
    title: 'शुद्ध पिण्याचे पाणी थेट तुमच्या दारी',
    subtitle: 'उमरग्यात टीडीएस-नियंत्रित थंड २० लि. पाण्याचे जार. (ओझोन व यूव्ही प्रक्रिया लवकरच उपलब्ध)',
    ctaLabel: 'आता बुक करा',
    localAssetKey: 'pure',
    sortOrder: 2,
    active: true,
    updatedAt: 0,
  },
  {
    id: 'default-2',
    title: 'तातडीची पाणी घरपोच सेवा उपलब्ध',
    subtitle: '१.५ किमीच्या आत तातडीच्या बुकिंगसाठी ₹१० डिलिव्हरी शुल्क (एकूण ₹३०/जार). बाहेरील अंतरासाठी अ‍ॅडमिनची मंजुरी आवश्यक.',
    ctaLabel: 'तातडीची ऑर्डर',
    localAssetKey: 'urgent',
    sortOrder: 3,
    active: true,
    updatedAt: 0,
  },
  {
    id: 'default-3',
    title: 'कार्यक्रम व समारंभासाठी मोठ्या प्रमाणात पाणीपुरवठा',
    subtitle: 'लग्नसमारंभ, वाढदिवस, धार्मिक कार्यक्रम व कॉर्पोरेट इव्हेंट्ससाठी विश्वासार्ह सेवा.',
    ctaLabel: 'कार्यक्रम बुकिंग',
    localAssetKey: 'events',
    sortOrder: 4,
    active: true,
    updatedAt: 0,
  },
  {
    id: 'default-4',
    title: 'सण आणि विशेष प्रसंगांसाठी बुकिंग',
    subtitle: 'सार्वजनिक व घरगुती उत्सवांसाठी वेळेवर थंड पाण्याच्या जारचा पुरवठा.',
    ctaLabel: 'आगाऊ नियोजन',
    localAssetKey: 'festival',
    sortOrder: 5,
    active: true,
    updatedAt: 0,
  },
  {
    id: 'default-5',
    title: 'तुमचे पाण्याचे जार एक दिवस आधी बुक करा',
    subtitle: 'वेळेवर पाणीपुरवठ्यासाठी कृपया कार्यक्रमाच्या किमान २४ तास आधी कळवा.',
    ctaLabel: 'वेळ ठरवा',
    localAssetKey: 'advance',
    sortOrder: 6,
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

export const URGENT_TIME_WINDOWS = [
  '15–30 min',
  '30–45 min',
  '45–60 min',
  '60–90 min',
] as const;

export const DELIVERY_TYPE_LABELS: Record<DeliveryType, string> = {
  REGULAR: 'Regular Route',
  URGENT: 'Urgent Delivery',
};

export const CACHE_KEYS = {
  THEME: '@ssac_theme_pref',
  SETTINGS: '@ssac_business_settings_v5',
  SETTINGS_TS: '@ssac_business_settings_ts_v5',
  BANNERS: '@ssac_banners_v6',
  BANNERS_TS: '@ssac_banners_ts_v6',
} as const;

export const CACHE_TTL_MS = {
  SETTINGS: 6 * 60 * 60 * 1000, // 6 hours — big Spark read savings!
  BANNERS: 6 * 60 * 60 * 1000,
} as const;

export const APP_VERSION = '1.0.1';
