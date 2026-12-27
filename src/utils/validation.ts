import { z } from 'zod';

const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[^\d+]/g, ''))
  .refine((v) => v.replace(/\D/g, '').length >= 10 && v.replace(/\D/g, '').length <= 13, {
    message: 'Enter a valid 10-digit phone number',
  });

export const emailLoginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const deliveryBoyLoginSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'Enter your Delivery Boy ID (e.g. DB001)')
    .max(20, 'Invalid Delivery Boy ID')
    .transform((v) => v.toUpperCase()),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const customerRegisterSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name').max(80),
    phone: phoneSchema,
    email: z.email('Enter a valid email address'),
    address: z.string().trim().min(8, 'Enter your complete delivery address').max(300),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(80),
  phone: phoneSchema,
  address: z.string().trim().min(8, 'Enter your complete delivery address').max(300),
});

export const forgotPasswordSchema = z.object({
  email: z.email('Enter a valid email address'),
});

export const bookingSchema = z.object({
  deliveryAddress: z.string().trim().min(8, 'Enter delivery address').max(300),
  jars: z.coerce
    .number()
    .int('Enter a whole number of jars')
    .min(1, 'Minimum 1 jar required')
    .max(500, 'Maximum 500 jars per booking'),
  deliveryType: z.enum(['REGULAR', 'URGENT']),
  requiredDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  preferredTimeSlot: z.enum(['MORNING', 'AFTERNOON', 'EVENING']),
  specialInstructions: z.string().trim().max(400).optional(),
  distanceOutsideUrgentRadius: z.boolean().default(false),
  isEventBooking: z.boolean().default(false),
  eventName: z.string().trim().max(120).optional(),
  eventDate: z.string().trim().optional(),
  eventDeliveriesCount: z.coerce.number().int().min(1).max(20).optional(),
});

export const createDeliveryBoySchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'ID must be at least 3 chars (e.g. DB001)')
    .max(16)
    .regex(/^[A-Za-z0-9_-]+$/, 'Only letters, numbers, - and _ allowed')
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2, 'Enter full name').max(80),
  phone: phoneSchema,
  email: z.email('Enter a valid login email'),
  password: z.string().min(8, 'Initial password must be at least 8 characters'),
});

export const pricingSchema = z.object({
  jarPriceRupees: z.coerce.number().min(1, 'Must be at least ₹1').max(500),
  regularDeliveryRupees: z.coerce.number().min(0, 'Cannot be negative').max(500),
  urgentDeliveryRupees: z.coerce.number().min(0, 'Cannot be negative').max(500),
  urgentRadiusKm: z.coerce.number().min(0.5, 'Minimum 0.5 km').max(50),
  bulkMinJars: z.coerce.number().int().min(1).max(500),
  bulkDiscountRupees: z.coerce.number().min(0).max(200),
  extraChargeNote: z.string().trim().max(250).optional(),
});

export const paymentSchema = z.object({
  amountRupees: z.coerce.number().positive('Amount must be greater than ₹0').max(1000000),
  method: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER']),
  type: z.enum(['PAYMENT', 'ADVANCE', 'REFUND', 'ADJUSTMENT']),
  notes: z.string().trim().max(300).optional(),
});

export const modificationRequestSchema = z.object({
  type: z.enum(['MODIFY', 'CANCEL', 'COMPLAINT']),
  reason: z.string().trim().min(5, 'Please describe your request').max(400),
  requestedChanges: z.string().trim().max(300).optional(),
});

export const bannerSchema = z.object({
  title: z.string().trim().min(3, 'Enter banner title').max(80),
  subtitle: z.string().trim().min(3, 'Enter subtitle').max(140),
  ctaLabel: z.string().trim().max(24).optional(),
  imageUrl: z
    .string()
    .trim()
    .refine((v) => !v || /^https:\/\//i.test(v), {
      message: 'Image URL must start with https://',
    })
    .optional(),
  sortOrder: z.coerce.number().int().min(1).max(99),
  active: z.boolean(),
});

export const businessSettingsSchema = z.object({
  businessName: z.string().trim().min(2).max(100),
  tagline: z.string().trim().min(2).max(140),
  address: z.string().trim().min(8).max(240),
  phone: phoneSchema,
  whatsappPhone: z.string().trim().min(10).max(16),
  email: z.email('Enter a valid business email'),
  openingHours: z.string().trim().min(3).max(100),
  promotionalMessage: z.string().trim().max(250),
  holidayNotice: z.string().trim().max(250).optional(),
  serviceAvailable: z.boolean(),
});
