export type UserRole = 'customer' | 'admin' | 'deliveryBoy';

export type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'ASSIGNED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type DeliveryType = 'REGULAR' | 'URGENT';

export type TimeSlot = 'MORNING' | 'AFTERNOON' | 'EVENING';

export type PaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'OTHER';

export type PaymentType = 'PAYMENT' | 'ADVANCE' | 'REFUND' | 'ADJUSTMENT';

export type DeliveryOutcome = 'FULL' | 'PARTIAL' | 'FAILED' | 'CUSTOMER_UNAVAILABLE';

export type AvailabilityStatus = 'AVAILABLE' | 'LIMITED' | 'FULL' | 'CLOSED';

export type ModificationRequestType = 'MODIFY' | 'CANCEL' | 'COMPLAINT';

export type ModificationRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface UserProfile {
  uid: string;
  role: UserRole;
  name: string;
  phone: string;
  email: string;
  address?: string;
  active: boolean;
  deliveryBoyCode?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CustomerRecord {
  uid: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  active: boolean;
  totalJarsDelivered: number;
  totalDeliveries: number;
  totalBilledPaise: number;
  totalPaidPaise: number;
  totalRefundsAdjustmentsPaise: number;
  balancePaise: number;
  lastBookingAt?: number;
  lastPaymentAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface DeliveryBoyRecord {
  uid: string;
  code: string;
  name: string;
  phone: string;
  email: string;
  active: boolean;
  totalDeliveries: number;
  totalJarsDelivered: number;
  createdAt: number;
  updatedAt: number;
}

export interface BookingRecord {
  id: string;
  bookingNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  jars: number;
  actualJarsDelivered?: number;
  deliveryType: DeliveryType;
  isEventBooking: boolean;
  eventName?: string;
  eventDate?: string;
  eventDeliveriesCount?: number;
  isSpecialAdvanceRequest?: boolean;
  requiredDate: string; // YYYY-MM-DD
  preferredTimeSlot: TimeSlot;
  urgentWindow?: string; // e.g. "15–30 min" when deliveryType === 'URGENT'
  specialInstructions?: string;
  distanceOutsideUrgentRadius: boolean;
  needsRateConfirmation: boolean;

  // Pricing snapshot in integer paise
  jarPricePaise: number;
  deliveryRatePaise: number;
  additionalChargePaise: number;
  waterAmountPaise: number;
  deliveryChargePaise: number;
  orderTotalPaise: number;

  status: BookingStatus;

  // Assignment
  assignedDeliveryBoyUid?: string;
  assignedDeliveryBoyCode?: string;
  assignedDeliveryBoyName?: string;
  assignedAt?: number;

  // Delivery outcome reported by delivery boy / admin
  deliveryOutcome?: DeliveryOutcome;
  deliveryNotes?: string;
  deliveredAt?: number;
  deliveredTimeAMPM?: string;
  collectionReportedPaise?: number;
  collectionMethod?: PaymentMethod;
  finalWaterAmountPaise?: number;
  finalDeliveryChargePaise?: number;
  finalTotalPaise?: number;

  // Ledger finalization
  ledgerSynced: boolean;
  ledgerSyncedAt?: number;

  // Reject / Cancel
  rejectionReason?: string;
  cancellationReason?: string;
  cancelledBy?: 'CUSTOMER' | 'ADMIN';

  bookedTimeAMPM?: string;
  idempotencyKey: string;
  createdAt: number;
  updatedAt: number;
}

export interface DeliveryRecord {
  bookingId: string;
  bookingNumber: string;
  customerId: string;
  deliveryBoyUid: string;
  deliveryBoyCode: string;
  deliveryBoyName: string;
  orderedJars: number;
  actualJarsDelivered: number;
  outcome: DeliveryOutcome;
  notes?: string;
  collectionReportedPaise: number;
  collectionMethod?: PaymentMethod;
  deliveredAt: number;
  deliveredTimeAMPM?: string;
  verifiedByAdmin: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DirectSaleRecord {
  id: string;
  saleNumber: string;
  customerName: string;
  customerPhone?: string;
  jars: number;
  unitPricePaise: number;
  deliveryChargePaise: number;
  totalAmountPaise: number;
  amountPaidPaise: number;
  pendingAmountPaise: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  soldByUid: string;
  soldByRole: UserRole;
  soldByCode?: string;
  soldByName: string;
  soldAt: number;
  soldDateKey: string;
  soldTimeAMPM: string;
  idempotencyKey: string;
  createdAt: number;
}

export interface PaymentRecord {
  id: string;
  customerId: string;
  customerName?: string;
  bookingId?: string;
  bookingNumber?: string;
  amountPaise: number;
  method: PaymentMethod;
  type: PaymentType;
  notes?: string;
  recordedByUid: string;
  recordedByRole: UserRole;
  recordedByName: string;
  idempotencyKey: string;
  paidAt: number;
  paidTimeAMPM?: string;
  createdAt: number;
}

export interface LedgerEntryRecord {
  id: string;
  customerId: string;
  bookingId?: string;
  bookingNumber?: string;
  paymentId?: string;
  entryType: 'CHARGE' | 'PAYMENT' | 'REFUND' | 'ADJUSTMENT';
  direction: 'DEBIT' | 'CREDIT';
  amountPaise: number;
  jars?: number;
  waterAmountPaise?: number;
  deliveryChargePaise?: number;
  additionalChargePaise?: number;
  method?: PaymentMethod;
  description: string;
  occurredAt: number;
  occurredTimeAMPM?: string;
  createdByUid: string;
  createdAt: number;
}

export interface PricingSettings {
  jarPricePaise: number; // Admin-configured water jar price (in paise). Default 2000 (₹20 per jar)
  regularDeliveryChargePaise: number; // Default 2000 (₹20 per jar)
  urgentDeliveryChargePaise: number; // Default 1000 (₹10 per jar inside 1.5 km)
  urgentRadiusKm: number; // Default 1.5
  bulkMinJars: number;
  bulkDiscountPerJarPaise: number;
  extraChargeNote?: string;
}

export interface PurifierFeature {
  id: string;
  title: string;
  description: string;
  status: 'ACTIVE' | 'UPCOMING';
}

export interface BusinessSettings {
  businessName: string;
  tagline: string;
  address: string;
  phone: string;
  whatsappPhone: string;
  email: string;
  openingHours: string;
  serviceAvailable: boolean;
  holidayNotice?: string;
  promotionalMessage: string;
  pricing: PricingSettings;
  purifierFeatures: PurifierFeature[];
  githubRepo: string;
  updatedAt: number;
}

export interface AvailabilityRecord {
  date: string; // YYYY-MM-DD
  status: AvailabilityStatus;
  maxBookingsPerSlot: Record<TimeSlot, number>;
  bookedPerSlot: Record<TimeSlot, number>;
  urgentAvailable: boolean;
  regularAvailable: boolean;
  note?: string;
  updatedAt: number;
}

export interface BannerRecord {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  imageUrl?: string;
  localAssetKey?: 'shree' | 'drought' | 'pure' | 'urgent' | 'events' | 'festival' | 'advance';
  sortOrder: number;
  active: boolean;
  updatedAt: number;
}

export interface NotificationRecord {
  id: string;
  recipientUid: string;
  recipientRole: 'CUSTOMER' | 'ADMIN' | 'DELIVERY_BOY';
  title: string;
  body: string;
  type:
  | 'BOOKING_CREATED'
  | 'BOOKING_CONFIRMED'
  | 'BOOKING_REJECTED'
  | 'DELIVERY_ASSIGNED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'PAYMENT_RECORDED'
  | 'MOD_REQUEST'
  | 'DELIVERY_ISSUE'
  | 'ANNOUNCEMENT';
  relatedBookingId?: string;
  read: boolean;
  createdAt: number;
}

export interface ModificationRequestRecord {
  id: string;
  bookingId: string;
  bookingNumber: string;
  customerId: string;
  customerName: string;
  type: ModificationRequestType;
  reason: string;
  requestedChanges?: string;
  status: ModificationRequestStatus;
  adminNote?: string;
  resolvedByUid?: string;
  resolvedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorRole: UserRole;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: number;
}

export interface DashboardStats {
  pendingBookings: number;
  confirmedBookings: number;
  todayBookingsKey: string;
  todayBookingsCount: number;
  todayDeliveriesCount: number;
  completedDeliveriesTotal: number;
  cancelledBookingsTotal: number;
  totalJarsDelivered: number;
  todayRevenuePaise: number;
  totalBilledPaise: number;
  totalPaidPaise: number;
  totalPendingBalancePaise: number;
  totalCustomers: number;
  activeDeliveryBoys: number;
  todayDirectSalesCount: number;
  todayDirectSalesPaise: number;
  todayDirectJarsSold: number;
  updatedAt: number;
}
