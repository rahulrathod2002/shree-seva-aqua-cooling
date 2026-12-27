import {
  collection,
  deleteDoc,
  doc,
  type DocumentData,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  type QueryDocumentSnapshot,
  runTransaction,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { DEFAULT_SLOT_CAPACITY } from '@/constants/business';
import { createSecondaryAuthUser, db } from '@/services/firebase';
import type {
  AuditLogRecord,
  AvailabilityRecord,
  BannerRecord,
  BookingRecord,
  BookingStatus,
  BusinessSettings,
  CustomerRecord,
  DashboardStats,
  DeliveryBoyRecord,
  DeliveryRecord,
  DeliveryType,
  DirectSaleRecord,
  LedgerEntryRecord,
  ModificationRequestRecord,
  ModificationRequestStatus,
  ModificationRequestType,
  NotificationRecord,
  PaymentMethod,
  PaymentRecord,
  PaymentType,
  PricingSettings,
  TimeSlot,
  UserRole,
} from '@/types/models';
import {
  formatTimeAMPM,
  generateBookingNumber,
  generateDirectSaleNumber,
  generateIdempotencyKey,
  normalizePhone,
  sanitizeText,
  toDateKey,
} from '@/utils/date';
import { calculateBookingPrice } from '@/utils/money';

export interface PageResult<T> {
  items: T[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

const DEFAULT_PAGE_SIZE = 20;

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out = {} as T;
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      (out as Record<string, unknown>)[k] = v;
    }
  }
  return out;
}

async function safeWriteNotification(
  input: Omit<NotificationRecord, 'id' | 'read' | 'createdAt'>,
): Promise<void> {
  try {
    const ref = doc(collection(db, 'notifications'));
    await setDoc(
      ref,
      stripUndefined({
        id: ref.id,
        ...input,
        read: false,
        createdAt: Date.now(),
      }),
    );
  } catch {
    // Notifications must never break primary business transactions
  }
}

async function safeWriteAuditLog(input: {
  actorUid: string;
  actorRole: UserRole;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
}): Promise<void> {
  try {
    const ref = doc(collection(db, 'auditLogs'));
    await setDoc(ref, {
      id: ref.id,
      ...input,
      createdAt: Date.now(),
    } satisfies AuditLogRecord);
  } catch {
    // Non-fatal
  }
}

// ---------------------------------------------------------------------------
// AVAILABILITY
// ---------------------------------------------------------------------------

export async function getAvailability(dateKey: string): Promise<AvailabilityRecord> {
  const snap = await getDoc(doc(db, 'availability', dateKey));
  if (snap.exists()) {
    return { date: dateKey, ...snap.data() } as AvailabilityRecord;
  }
  return {
    date: dateKey,
    status: 'AVAILABLE',
    maxBookingsPerSlot: { ...DEFAULT_SLOT_CAPACITY },
    bookedPerSlot: { MORNING: 0, AFTERNOON: 0, EVENING: 0 },
    urgentAvailable: true,
    regularAvailable: true,
    updatedAt: Date.now(),
  };
}

export async function saveAvailability(
  record: AvailabilityRecord,
  actor: { uid: string; name: string },
): Promise<void> {
  const payload: AvailabilityRecord = { ...record, updatedAt: Date.now() };
  await setDoc(doc(db, 'availability', record.date), stripUndefined(payload as unknown as Record<string, unknown>));
  await safeWriteAuditLog({
    actorUid: actor.uid,
    actorRole: 'admin',
    actorName: actor.name,
    action: 'UPDATE_AVAILABILITY',
    targetType: 'availability',
    targetId: record.date,
    details: `Status: ${record.status}, Urgent: ${record.urgentAvailable}, Regular: ${record.regularAvailable}`,
  });
}

// ---------------------------------------------------------------------------
// BOOKINGS (CUSTOMER + ADMIN)
// ---------------------------------------------------------------------------

export interface CreateBookingInput {
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  jars: number;
  deliveryType: DeliveryType;
  requiredDate: string;
  preferredTimeSlot: TimeSlot;
  urgentWindow?: string;
  specialInstructions?: string;
  distanceOutsideUrgentRadius: boolean;
  isEventBooking: boolean;
  eventName?: string;
  eventDate?: string;
  eventDeliveriesCount?: number;
  isSpecialAdvanceRequest?: boolean;
  pricing: PricingSettings;
  idempotencyKey?: string;
}

export async function createBooking(input: CreateBookingInput): Promise<BookingRecord> {
  const bookingKey = input.idempotencyKey || generateIdempotencyKey(`bk_${input.customerId.slice(0, 6)}`);
  const bookingRef = doc(db, 'bookings', bookingKey);
  const availRef = doc(db, 'availability', input.requiredDate);

  const calc = calculateBookingPrice(input.jars, input.deliveryType, input.pricing, 0);
  const now = Date.now();
  const bookingNumber = generateBookingNumber();

  const needsRateConfirmation =
    input.deliveryType === 'URGENT' && input.distanceOutsideUrgentRadius;

  const booking = await runTransaction(db, async (tx) => {
    // 1. Idempotency guard against double-tap / retry
    const existing = await tx.get(bookingRef);
    if (existing.exists()) {
      return existing.data() as BookingRecord;
    }

    // 2. Capacity / availability check
    const availSnap = await tx.get(availRef);
    if (availSnap.exists()) {
      const avail = availSnap.data() as AvailabilityRecord;
      if (avail.status === 'CLOSED' || avail.status === 'FULL') {
        throw new Error(
          avail.note || 'Service is currently unavailable or fully booked for the selected date.',
        );
      }
      if (input.deliveryType === 'URGENT' && !avail.urgentAvailable) {
        throw new Error('Urgent delivery is unavailable for the selected date. Try Regular Route.');
      }
      if (input.deliveryType === 'REGULAR' && !avail.regularAvailable) {
        throw new Error('Regular route delivery is unavailable for the selected date.');
      }
      const max = avail.maxBookingsPerSlot?.[input.preferredTimeSlot] ?? DEFAULT_SLOT_CAPACITY[input.preferredTimeSlot];
      const current = avail.bookedPerSlot?.[input.preferredTimeSlot] ?? 0;
      if (current >= max) {
        throw new Error(
          `The ${input.preferredTimeSlot.toLowerCase()} slot is fully booked. Please choose another slot or date.`,
        );
      }
      const nextBooked = {
        MORNING: avail.bookedPerSlot?.MORNING ?? 0,
        AFTERNOON: avail.bookedPerSlot?.AFTERNOON ?? 0,
        EVENING: avail.bookedPerSlot?.EVENING ?? 0,
        [input.preferredTimeSlot]: current + 1,
      };
      tx.update(availRef, { bookedPerSlot: nextBooked, updatedAt: now });
    } else {
      const initialAvail: AvailabilityRecord = {
        date: input.requiredDate,
        status: 'AVAILABLE',
        maxBookingsPerSlot: { ...DEFAULT_SLOT_CAPACITY },
        bookedPerSlot: {
          MORNING: input.preferredTimeSlot === 'MORNING' ? 1 : 0,
          AFTERNOON: input.preferredTimeSlot === 'AFTERNOON' ? 1 : 0,
          EVENING: input.preferredTimeSlot === 'EVENING' ? 1 : 0,
        },
        urgentAvailable: true,
        regularAvailable: true,
        updatedAt: now,
      };
      tx.set(availRef, initialAvail);
    }

    const record: BookingRecord = stripUndefined({
      id: bookingRef.id,
      bookingNumber,
      customerId: input.customerId,
      customerName: sanitizeText(input.customerName, 80),
      customerPhone: normalizePhone(input.customerPhone),
      deliveryAddress: sanitizeText(input.deliveryAddress, 300),
      jars: calc.jars,
      deliveryType: input.deliveryType,
      isEventBooking: input.isEventBooking,
      eventName: input.eventName ? sanitizeText(input.eventName, 120) : undefined,
      eventDate: input.eventDate || undefined,
      eventDeliveriesCount: input.eventDeliveriesCount || undefined,
      isSpecialAdvanceRequest: input.isSpecialAdvanceRequest || false,
      requiredDate: input.requiredDate,
      preferredTimeSlot: input.preferredTimeSlot,
      urgentWindow:
        input.deliveryType === 'URGENT' && input.urgentWindow
          ? sanitizeText(input.urgentWindow, 40)
          : undefined,
      specialInstructions: input.specialInstructions
        ? sanitizeText(input.specialInstructions, 400)
        : undefined,
      distanceOutsideUrgentRadius: input.distanceOutsideUrgentRadius,
      needsRateConfirmation,
      // Use effectiveJarPricePaise so Firestore rules invariant water == jars * jarPrice holds even for bulk discounts
      jarPricePaise: calc.effectiveJarPricePaise,
      deliveryRatePaise: calc.deliveryRatePaise,
      additionalChargePaise: 0,
      waterAmountPaise: calc.waterAmountPaise,
      deliveryChargePaise: calc.deliveryChargePaise,
      orderTotalPaise: calc.orderTotalPaise,
      status: 'PENDING',
      ledgerSynced: false,
      bookedTimeAMPM: formatTimeAMPM(now),
      idempotencyKey: bookingKey,
      createdAt: now,
      updatedAt: now,
    } as Record<string, unknown>) as unknown as BookingRecord;

    tx.set(bookingRef, record);
    return record;
  });

  await safeWriteNotification({
    recipientUid: 'ADMIN',
    recipientRole: 'ADMIN',
    title: booking.isEventBooking ? 'New Event Water Booking' : booking.deliveryType === 'URGENT' ? 'New Urgent Water Booking' : 'New Water Jar Booking',
    body: `${booking.customerName} requested ${booking.jars} jar(s)${booking.urgentWindow ? ` (${booking.urgentWindow})` : ''} at ${booking.bookedTimeAMPM || formatTimeAMPM(now)} for ${booking.requiredDate} (${booking.bookingNumber}).`,
    type: 'BOOKING_CREATED',
    relatedBookingId: booking.id,
  });

  return booking;
}

export async function updatePendingBookingByCustomer(
  booking: BookingRecord,
  patch: {
    deliveryAddress: string;
    jars: number;
    deliveryType: DeliveryType;
    requiredDate: string;
    preferredTimeSlot: TimeSlot;
    specialInstructions?: string;
    distanceOutsideUrgentRadius: boolean;
    eventName?: string;
    eventDate?: string;
    eventDeliveriesCount?: number;
    isSpecialAdvanceRequest?: boolean;
  },
): Promise<BookingRecord> {
  if (booking.status !== 'PENDING') {
    throw new Error('Only pending bookings can be edited directly.');
  }

  const waterAmountPaise = patch.jars * booking.jarPricePaise;
  const deliveryChargePaise = patch.jars * booking.deliveryRatePaise;
  const orderTotalPaise = waterAmountPaise + deliveryChargePaise;
  const updatedAt = Date.now();

  const payload = stripUndefined({
    deliveryAddress: sanitizeText(patch.deliveryAddress, 300),
    jars: patch.jars,
    deliveryType: patch.deliveryType,
    requiredDate: patch.requiredDate,
    preferredTimeSlot: patch.preferredTimeSlot,
    specialInstructions: patch.specialInstructions
      ? sanitizeText(patch.specialInstructions, 400)
      : undefined,
    distanceOutsideUrgentRadius: patch.distanceOutsideUrgentRadius,
    needsRateConfirmation:
      patch.deliveryType === 'URGENT' && patch.distanceOutsideUrgentRadius,
    eventName: patch.eventName ? sanitizeText(patch.eventName, 120) : undefined,
    eventDate: patch.eventDate || undefined,
    eventDeliveriesCount: patch.eventDeliveriesCount || undefined,
    isSpecialAdvanceRequest: patch.isSpecialAdvanceRequest ?? booking.isSpecialAdvanceRequest,
    waterAmountPaise,
    deliveryChargePaise,
    orderTotalPaise,
    updatedAt,
  } as Record<string, unknown>);

  await updateDoc(doc(db, 'bookings', booking.id), payload);
  return { ...booking, ...payload } as BookingRecord;
}

export async function cancelPendingBookingByCustomer(
  booking: BookingRecord,
  reason: string,
): Promise<void> {
  if (booking.status !== 'PENDING') {
    throw new Error('Confirmed bookings cannot be cancelled directly. Please submit a request.');
  }
  await updateDoc(doc(db, 'bookings', booking.id), {
    status: 'CANCELLED',
    cancelledBy: 'CUSTOMER',
    cancellationReason: sanitizeText(reason || 'Cancelled by customer', 250),
    updatedAt: Date.now(),
  });
}

export async function deletePendingBookingByCustomer(booking: BookingRecord): Promise<void> {
  if (booking.status !== 'PENDING') {
    throw new Error('Only pending bookings can be deleted.');
  }
  await deleteDoc(doc(db, 'bookings', booking.id));
}

export async function getCustomerBookingsPage(
  customerId: string,
  pageSize = DEFAULT_PAGE_SIZE,
  lastDoc?: QueryDocumentSnapshot<DocumentData> | null,
  statusFilter?: BookingStatus | 'ALL',
): Promise<PageResult<BookingRecord>> {
  const constraints = [where('customerId', '==', customerId)];
  if (statusFilter && statusFilter !== 'ALL') {
    constraints.push(where('status', '==', statusFilter));
  }
  const q = lastDoc
    ? query(
        collection(db, 'bookings'),
        ...constraints,
        orderBy('createdAt', 'desc'),
        startAfter(lastDoc),
        limit(pageSize),
      )
    : query(
        collection(db, 'bookings'),
        ...constraints,
        orderBy('createdAt', 'desc'),
        limit(pageSize),
      );

  const snap = await getDocs(q);
  const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BookingRecord);
  return {
    items,
    lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    hasMore: snap.docs.length === pageSize,
  };
}

export async function getBookingById(bookingId: string): Promise<BookingRecord | null> {
  const snap = await getDoc(doc(db, 'bookings', bookingId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as BookingRecord) : null;
}

export async function getAllBookingsPage(options: {
  pageSize?: number;
  lastDoc?: QueryDocumentSnapshot<DocumentData> | null;
  status?: BookingStatus | 'ALL';
  eventOnly?: boolean;
}): Promise<PageResult<BookingRecord>> {
  const size = options.pageSize ?? 25;
  const filters = [];
  if (options.eventOnly) {
    filters.push(where('isEventBooking', '==', true));
  } else if (options.status && options.status !== 'ALL') {
    filters.push(where('status', '==', options.status));
  }

  const q = options.lastDoc
    ? query(
        collection(db, 'bookings'),
        ...filters,
        orderBy('createdAt', 'desc'),
        startAfter(options.lastDoc),
        limit(size),
      )
    : query(collection(db, 'bookings'), ...filters, orderBy('createdAt', 'desc'), limit(size));

  const snap = await getDocs(q);
  return {
    items: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BookingRecord),
    lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    hasMore: snap.docs.length === size,
  };
}

export async function getDeliveryBoyBookings(
  deliveryBoyUid: string,
  pageSize = 30,
): Promise<BookingRecord[]> {
  const q = query(
    collection(db, 'bookings'),
    where('assignedDeliveryBoyUid', '==', deliveryBoyUid),
    orderBy('createdAt', 'desc'),
    limit(pageSize),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BookingRecord);
}

// ---------------------------------------------------------------------------
// ADMIN BOOKING ACTIONS
// ---------------------------------------------------------------------------

export async function adminUpdateBookingStatus(
  booking: BookingRecord,
  newStatus: BookingStatus,
  actor: { uid: string; name: string },
  extra?: {
    rejectionReason?: string;
    cancellationReason?: string;
    deliveryRatePaise?: number;
    additionalChargePaise?: number;
    jars?: number;
    requiredDate?: string;
  },
): Promise<void> {
  const now = Date.now();
  const jars = extra?.jars ?? booking.jars;
  const deliveryRatePaise = extra?.deliveryRatePaise ?? booking.deliveryRatePaise;
  const additionalChargePaise = extra?.additionalChargePaise ?? booking.additionalChargePaise;
  const waterAmountPaise = jars * booking.jarPricePaise;
  const deliveryChargePaise = jars * deliveryRatePaise;
  const orderTotalPaise = waterAmountPaise + deliveryChargePaise + additionalChargePaise;

  const updateData = stripUndefined({
    status: newStatus,
    jars,
    requiredDate: extra?.requiredDate ?? booking.requiredDate,
    deliveryRatePaise,
    additionalChargePaise,
    waterAmountPaise,
    deliveryChargePaise,
    orderTotalPaise,
    needsRateConfirmation: newStatus === 'CONFIRMED' ? false : booking.needsRateConfirmation,
    rejectionReason: extra?.rejectionReason ? sanitizeText(extra.rejectionReason, 300) : undefined,
    cancellationReason: extra?.cancellationReason
      ? sanitizeText(extra.cancellationReason, 300)
      : undefined,
    cancelledBy: newStatus === 'CANCELLED' ? 'ADMIN' : booking.cancelledBy,
    updatedAt: now,
  } as Record<string, unknown>);

  await updateDoc(doc(db, 'bookings', booking.id), updateData);

  await safeWriteAuditLog({
    actorUid: actor.uid,
    actorRole: 'admin',
    actorName: actor.name,
    action: `BOOKING_${newStatus}`,
    targetType: 'booking',
    targetId: booking.id,
    details: `${booking.bookingNumber} -> ${newStatus}, jars=${jars}, total=${orderTotalPaise}`,
  });

  if (newStatus === 'CONFIRMED' || newStatus === 'REJECTED') {
    await safeWriteNotification({
      recipientUid: booking.customerId,
      recipientRole: 'CUSTOMER',
      title: newStatus === 'CONFIRMED' ? 'Booking Confirmed' : 'Booking Rejected',
      body:
        newStatus === 'CONFIRMED'
          ? `Your booking ${booking.bookingNumber} for ${jars} jar(s) is confirmed.`
          : `Your booking ${booking.bookingNumber} was rejected.${extra?.rejectionReason ? ` Reason: ${extra.rejectionReason}` : ''}`,
      type: newStatus === 'CONFIRMED' ? 'BOOKING_CONFIRMED' : 'BOOKING_REJECTED',
      relatedBookingId: booking.id,
    });
  }
}

export async function adminAssignDeliveryBoy(
  booking: BookingRecord,
  deliveryBoy: DeliveryBoyRecord,
  actor: { uid: string; name: string },
): Promise<void> {
  const now = Date.now();
  await updateDoc(doc(db, 'bookings', booking.id), {
    status: 'ASSIGNED',
    assignedDeliveryBoyUid: deliveryBoy.uid,
    assignedDeliveryBoyCode: deliveryBoy.code,
    assignedDeliveryBoyName: deliveryBoy.name,
    assignedAt: now,
    updatedAt: now,
  });

  await safeWriteAuditLog({
    actorUid: actor.uid,
    actorRole: 'admin',
    actorName: actor.name,
    action: 'ASSIGN_DELIVERY_BOY',
    targetType: 'booking',
    targetId: booking.id,
    details: `${booking.bookingNumber} assigned to ${deliveryBoy.code} (${deliveryBoy.name})`,
  });

  await Promise.all([
    safeWriteNotification({
      recipientUid: deliveryBoy.uid,
      recipientRole: 'DELIVERY_BOY',
      title: 'New Delivery Assigned',
      body: `${booking.customerName} — ${booking.jars} jar(s) at ${booking.deliveryAddress}.`,
      type: 'DELIVERY_ASSIGNED',
      relatedBookingId: booking.id,
    }),
    safeWriteNotification({
      recipientUid: booking.customerId,
      recipientRole: 'CUSTOMER',
      title: 'Delivery Partner Assigned',
      body: `${deliveryBoy.name} (${deliveryBoy.code}) has been assigned to booking ${booking.bookingNumber}.`,
      type: 'DELIVERY_ASSIGNED',
      relatedBookingId: booking.id,
    }),
  ]);
}

// ---------------------------------------------------------------------------
// DELIVERY BOY WORKFLOWS
// ---------------------------------------------------------------------------

export async function deliveryBoyMarkOutForDelivery(
  booking: BookingRecord,
  deliveryBoy: DeliveryBoyRecord,
): Promise<void> {
  const now = Date.now();
  await updateDoc(doc(db, 'bookings', booking.id), {
    status: 'OUT_FOR_DELIVERY',
    updatedAt: now,
  });

  await safeWriteNotification({
    recipientUid: booking.customerId,
    recipientRole: 'CUSTOMER',
    title: 'Out for Delivery',
    body: `Your water jars (${booking.bookingNumber}) are on the way with ${deliveryBoy.name}.`,
    type: 'OUT_FOR_DELIVERY',
    relatedBookingId: booking.id,
  });
}

export async function deliveryBoyReportIssue(
  booking: BookingRecord,
  deliveryBoy: DeliveryBoyRecord,
  outcome: 'FAILED' | 'CUSTOMER_UNAVAILABLE',
  notes: string,
): Promise<void> {
  const now = Date.now();
  const cleanNotes = sanitizeText(notes, 300);

  await updateDoc(doc(db, 'bookings', booking.id), {
    deliveryOutcome: outcome,
    deliveryNotes: cleanNotes,
    updatedAt: now,
  });

  await safeWriteAuditLog({
    actorUid: deliveryBoy.uid,
    actorRole: 'deliveryBoy',
    actorName: deliveryBoy.name,
    action: `DELIVERY_${outcome}`,
    targetType: 'booking',
    targetId: booking.id,
    details: `${booking.bookingNumber}: ${cleanNotes}`,
  });

  await safeWriteNotification({
    recipientUid: 'ADMIN',
    recipientRole: 'ADMIN',
    title: outcome === 'CUSTOMER_UNAVAILABLE' ? 'Customer Unavailable' : 'Delivery Issue Reported',
    body: `${deliveryBoy.code} on ${booking.bookingNumber}: ${cleanNotes}`,
    type: 'DELIVERY_ISSUE',
    relatedBookingId: booking.id,
  });
}

export async function deliveryBoyCompleteDelivery(
  booking: BookingRecord,
  deliveryBoy: DeliveryBoyRecord,
  input: {
    actualJarsDelivered: number;
    outcome: 'FULL' | 'PARTIAL';
    collectionReportedPaise: number;
    collectionMethod?: PaymentMethod;
    notes?: string;
  },
): Promise<void> {
  const now = Date.now();
  const jarsDelivered = Math.max(0, Math.min(booking.jars, Math.trunc(input.actualJarsDelivered)));
  if (jarsDelivered <= 0) {
    throw new Error('Delivered jars must be at least 1. Use Report Issue for failed deliveries.');
  }

  const finalWaterAmountPaise = jarsDelivered * booking.jarPricePaise;
  const finalDeliveryChargePaise = jarsDelivered * booking.deliveryRatePaise;
  const finalTotalPaise =
    finalWaterAmountPaise + finalDeliveryChargePaise + (booking.additionalChargePaise || 0);

  const deliveryRef = doc(db, 'deliveries', booking.id);
  const bookingRef = doc(db, 'bookings', booking.id);

  await runTransaction(db, async (tx) => {
    const dSnap = await tx.get(deliveryRef);
    const deliveryDoc: DeliveryRecord = stripUndefined({
      bookingId: booking.id,
      bookingNumber: booking.bookingNumber,
      customerId: booking.customerId,
      deliveryBoyUid: deliveryBoy.uid,
      deliveryBoyCode: deliveryBoy.code,
      deliveryBoyName: deliveryBoy.name,
      orderedJars: booking.jars,
      actualJarsDelivered: jarsDelivered,
      outcome: input.outcome,
      notes: input.notes ? sanitizeText(input.notes, 300) : undefined,
      collectionReportedPaise: Math.max(0, Math.trunc(input.collectionReportedPaise)),
      collectionMethod: input.collectionMethod || undefined,
      deliveredAt: now,
      deliveredTimeAMPM: formatTimeAMPM(now),
      verifiedByAdmin: false,
      createdAt: dSnap.exists() ? (dSnap.data().createdAt as number) : now,
      updatedAt: now,
    } as Record<string, unknown>) as unknown as DeliveryRecord;

    tx.set(deliveryRef, deliveryDoc);
    tx.update(
      bookingRef,
      stripUndefined({
        status: 'DELIVERED',
        deliveryOutcome: input.outcome,
        actualJarsDelivered: jarsDelivered,
        deliveryNotes: input.notes ? sanitizeText(input.notes, 300) : undefined,
        deliveredAt: now,
        deliveredTimeAMPM: formatTimeAMPM(now),
        collectionReportedPaise: Math.max(0, Math.trunc(input.collectionReportedPaise)),
        collectionMethod: input.collectionMethod || undefined,
        finalWaterAmountPaise,
        finalDeliveryChargePaise,
        finalTotalPaise,
        updatedAt: now,
      } as Record<string, unknown>),
    );
  });

  const timeLabel = formatTimeAMPM(now);
  await Promise.all([
    safeWriteNotification({
      recipientUid: 'ADMIN',
      recipientRole: 'ADMIN',
      title: 'Delivery Completed — Verify Ledger',
      body: `${deliveryBoy.code} delivered ${jarsDelivered}/${booking.jars} jar(s) at ${timeLabel} for ${booking.bookingNumber}.`,
      type: 'DELIVERED',
      relatedBookingId: booking.id,
    }),
    safeWriteNotification({
      recipientUid: booking.customerId,
      recipientRole: 'CUSTOMER',
      title: 'Water Delivered',
      body: `${jarsDelivered} jar(s) delivered at ${timeLabel} for booking ${booking.bookingNumber}. Ledger finalization pending admin check.`,
      type: 'DELIVERED',
      relatedBookingId: booking.id,
    }),
  ]);
}

// ---------------------------------------------------------------------------
// ATOMIC LEDGER FINALIZATION & PAYMENTS (ADMIN ONLY — IDEMPOTENT!)
// ---------------------------------------------------------------------------

/**
 * Atomically generates the immutable CHARGE ledger entry for a delivered booking
 * (deterministic ID `charge_{bookingId}` prevents duplicates), optionally records
 * the reported collection payment (`pay_col_{bookingId}`), updates the customer's
 * balance summary, and updates delivery boy stats.
 */
export async function adminFinalizeDeliveryLedger(
  booking: BookingRecord,
  actor: { uid: string; name: string },
  options?: {
    actualJars?: number;
    additionalChargePaise?: number;
    confirmCollectionPaise?: number;
    collectionMethod?: PaymentMethod;
  },
): Promise<{ alreadySynced: boolean; chargePaise: number }> {
  const chargeEntryId = `charge_${booking.id}`;
  const colPaymentId = `pay_col_${booking.id}`;
  const colLedgerId = `ledger_col_${booking.id}`;

  const bookingRef = doc(db, 'bookings', booking.id);
  const chargeRef = doc(db, 'ledgerEntries', chargeEntryId);
  const customerRef = doc(db, 'customers', booking.customerId);
  const deliveryRef = doc(db, 'deliveries', booking.id);

  const now = Date.now();

  const result = await runTransaction(db, async (tx) => {
    const [bkSnap, chSnap, custSnap, delSnap] = await Promise.all([
      tx.get(bookingRef),
      tx.get(chargeRef),
      tx.get(customerRef),
      tx.get(deliveryRef),
    ]);

    if (!bkSnap.exists()) throw new Error('Booking not found.');
    if (!custSnap.exists()) throw new Error('Customer record not found.');

    const bk = bkSnap.data() as BookingRecord;
    if (bk.ledgerSynced || chSnap.exists()) {
      return { alreadySynced: true, chargePaise: bk.finalTotalPaise || bk.orderTotalPaise };
    }

    const cust = custSnap.data() as CustomerRecord;
    const actualJars = Math.max(
      1,
      Math.trunc(options?.actualJars ?? bk.actualJarsDelivered ?? bk.jars),
    );
    const additionalPaise = Math.max(
      0,
      Math.trunc(options?.additionalChargePaise ?? bk.additionalChargePaise ?? 0),
    );
    const waterPaise = actualJars * bk.jarPricePaise;
    const deliveryPaise = actualJars * bk.deliveryRatePaise;
    const totalChargePaise = waterPaise + deliveryPaise + additionalPaise;

    const collectedPaise = Math.max(
      0,
      Math.trunc(options?.confirmCollectionPaise ?? bk.collectionReportedPaise ?? 0),
    );
    const method: PaymentMethod = options?.collectionMethod ?? bk.collectionMethod ?? 'CASH';

    const chargeEntry: LedgerEntryRecord = {
      id: chargeEntryId,
      customerId: bk.customerId,
      bookingId: bk.id,
      bookingNumber: bk.bookingNumber,
      entryType: 'CHARGE',
      direction: 'DEBIT',
      amountPaise: totalChargePaise,
      jars: actualJars,
      waterAmountPaise: waterPaise,
      deliveryChargePaise: deliveryPaise,
      additionalChargePaise: additionalPaise,
      description: `Delivery ${bk.bookingNumber} (${actualJars} jar${actualJars > 1 ? 's' : ''})`,
      occurredAt: bk.deliveredAt || now,
      occurredTimeAMPM: bk.deliveredTimeAMPM || formatTimeAMPM(bk.deliveredAt || now),
      createdByUid: actor.uid,
      createdAt: now,
    };

    tx.set(chargeRef, chargeEntry);

    let nextTotalPaid = cust.totalPaidPaise || 0;
    if (collectedPaise > 0) {
      const paymentDoc: PaymentRecord = {
        id: colPaymentId,
        customerId: bk.customerId,
        customerName: bk.customerName,
        bookingId: bk.id,
        bookingNumber: bk.bookingNumber,
        amountPaise: collectedPaise,
        method,
        type: 'PAYMENT',
        notes: `Collection verified for delivery ${bk.bookingNumber}`,
        recordedByUid: actor.uid,
        recordedByRole: 'admin',
        recordedByName: actor.name,
        idempotencyKey: colPaymentId,
        paidAt: bk.deliveredAt || now,
        paidTimeAMPM: bk.deliveredTimeAMPM || formatTimeAMPM(bk.deliveredAt || now),
        createdAt: now,
      };
      const payLedger: LedgerEntryRecord = {
        id: colLedgerId,
        customerId: bk.customerId,
        bookingId: bk.id,
        bookingNumber: bk.bookingNumber,
        paymentId: colPaymentId,
        entryType: 'PAYMENT',
        direction: 'CREDIT',
        amountPaise: collectedPaise,
        method,
        description: `Payment received (${method}) for ${bk.bookingNumber}`,
        occurredAt: bk.deliveredAt || now,
        occurredTimeAMPM: bk.deliveredTimeAMPM || formatTimeAMPM(bk.deliveredAt || now),
        createdByUid: actor.uid,
        createdAt: now,
      };
      tx.set(doc(db, 'payments', colPaymentId), paymentDoc);
      tx.set(doc(db, 'ledgerEntries', colLedgerId), payLedger);
      nextTotalPaid += collectedPaise;
    }

    const nextTotalBilled = (cust.totalBilledPaise || 0) + totalChargePaise;
    const nextBalance =
      nextTotalBilled - nextTotalPaid + (cust.totalRefundsAdjustmentsPaise || 0);

    tx.update(customerRef, {
      totalJarsDelivered: (cust.totalJarsDelivered || 0) + actualJars,
      totalDeliveries: (cust.totalDeliveries || 0) + 1,
      totalBilledPaise: nextTotalBilled,
      totalPaidPaise: nextTotalPaid,
      balancePaise: nextBalance,
      lastPaymentAt: collectedPaise > 0 ? now : cust.lastPaymentAt || null,
      updatedAt: now,
    });

    tx.update(bookingRef, {
      status: 'DELIVERED',
      actualJarsDelivered: actualJars,
      additionalChargePaise: additionalPaise,
      finalWaterAmountPaise: waterPaise,
      finalDeliveryChargePaise: deliveryPaise,
      finalTotalPaise: totalChargePaise,
      deliveredAt: bk.deliveredAt || now,
      ledgerSynced: true,
      ledgerSyncedAt: now,
      updatedAt: now,
    });

    if (delSnap.exists()) {
      tx.update(deliveryRef, { verifiedByAdmin: true, updatedAt: now });
    }

    if (bk.assignedDeliveryBoyUid) {
      const dbRef = doc(db, 'deliveryBoys', bk.assignedDeliveryBoyUid);
      const dbSnap = await tx.get(dbRef);
      if (dbSnap.exists()) {
        const dbData = dbSnap.data() as DeliveryBoyRecord;
        tx.update(dbRef, {
          totalDeliveries: (dbData.totalDeliveries || 0) + 1,
          totalJarsDelivered: (dbData.totalJarsDelivered || 0) + actualJars,
          updatedAt: now,
        });
      }
    }

    return { alreadySynced: false, chargePaise: totalChargePaise };
  });

  if (!result.alreadySynced) {
    await safeWriteAuditLog({
      actorUid: actor.uid,
      actorRole: 'admin',
      actorName: actor.name,
      action: 'FINALIZE_DELIVERY_LEDGER',
      targetType: 'booking',
      targetId: booking.id,
      details: `${booking.bookingNumber}: charge=${result.chargePaise}`,
    });
  }

  return result;
}

export async function adminRecordPayment(input: {
  customerId: string;
  customerName?: string;
  bookingId?: string;
  bookingNumber?: string;
  amountPaise: number;
  method: PaymentMethod;
  type: PaymentType;
  notes?: string;
  actor: { uid: string; name: string };
  idempotencyKey?: string;
}): Promise<PaymentRecord> {
  const safeAmount = Math.trunc(input.amountPaise);
  if (safeAmount <= 0) {
    throw new Error('Payment amount must be greater than ₹0.');
  }

  const paymentId = input.idempotencyKey || generateIdempotencyKey('pay');
  const payRef = doc(db, 'payments', paymentId);
  const ledgerRef = doc(db, 'ledgerEntries', `ledger_${paymentId}`);
  const custRef = doc(db, 'customers', input.customerId);
  const now = Date.now();

  const payment = await runTransaction(db, async (tx) => {
    const [existingPay, custSnap] = await Promise.all([tx.get(payRef), tx.get(custRef)]);
    if (existingPay.exists()) {
      return existingPay.data() as PaymentRecord;
    }
    if (!custSnap.exists()) {
      throw new Error('Customer not found.');
    }
    const cust = custSnap.data() as CustomerRecord;

    const paymentDoc: PaymentRecord = stripUndefined({
      id: paymentId,
      customerId: input.customerId,
      customerName: input.customerName || cust.name,
      bookingId: input.bookingId || undefined,
      bookingNumber: input.bookingNumber || undefined,
      amountPaise: safeAmount,
      method: input.method,
      type: input.type,
      notes: input.notes ? sanitizeText(input.notes, 300) : undefined,
      recordedByUid: input.actor.uid,
      recordedByRole: 'admin',
      recordedByName: input.actor.name,
      idempotencyKey: paymentId,
      paidAt: now,
      paidTimeAMPM: formatTimeAMPM(now),
      createdAt: now,
    } as Record<string, unknown>) as unknown as PaymentRecord;

    const isDebitAdjustment = input.type === 'REFUND' || input.type === 'ADJUSTMENT';
    const ledgerEntry: LedgerEntryRecord = stripUndefined({
      id: `ledger_${paymentId}`,
      customerId: input.customerId,
      bookingId: input.bookingId || undefined,
      bookingNumber: input.bookingNumber || undefined,
      paymentId,
      entryType: input.type === 'ADVANCE' ? 'PAYMENT' : input.type,
      direction: isDebitAdjustment ? 'DEBIT' : 'CREDIT',
      amountPaise: safeAmount,
      method: input.method,
      description:
        input.notes ||
        `${input.type === 'ADVANCE' ? 'Advance payment' : input.type} (${input.method})`,
      occurredAt: now,
      occurredTimeAMPM: formatTimeAMPM(now),
      createdByUid: input.actor.uid,
      createdAt: now,
    } as Record<string, unknown>) as unknown as LedgerEntryRecord;

    const nextPaid = (cust.totalPaidPaise || 0) + (isDebitAdjustment ? 0 : safeAmount);
    const nextAdj =
      (cust.totalRefundsAdjustmentsPaise || 0) + (isDebitAdjustment ? safeAmount : 0);
    const nextBalance = (cust.totalBilledPaise || 0) - nextPaid + nextAdj;

    tx.set(payRef, paymentDoc);
    tx.set(ledgerRef, ledgerEntry);
    tx.update(custRef, {
      totalPaidPaise: nextPaid,
      totalRefundsAdjustmentsPaise: nextAdj,
      balancePaise: nextBalance,
      lastPaymentAt: now,
      updatedAt: now,
    });

    return paymentDoc;
  });

  await Promise.all([
    safeWriteAuditLog({
      actorUid: input.actor.uid,
      actorRole: 'admin',
      actorName: input.actor.name,
      action: 'RECORD_PAYMENT',
      targetType: 'payment',
      targetId: payment.id,
      details: `${input.type} ${payment.amountPaise} paise via ${payment.method} for customer ${input.customerId}`,
    }),
    safeWriteNotification({
      recipientUid: input.customerId,
      recipientRole: 'CUSTOMER',
      title: 'Payment Recorded',
      body: `₹${(payment.amountPaise / 100).toFixed(0)} ${input.type.toLowerCase()} recorded via ${payment.method}.`,
      type: 'PAYMENT_RECORDED',
      relatedBookingId: input.bookingId,
    }),
  ]);

  return payment;
}

// ---------------------------------------------------------------------------
// LEDGER & PAYMENT HISTORY QUERIES (PAGINATED)
// ---------------------------------------------------------------------------

export async function getCustomerLedgerPage(
  customerId: string,
  pageSize = 25,
  lastDoc?: QueryDocumentSnapshot<DocumentData> | null,
): Promise<PageResult<LedgerEntryRecord>> {
  const q = lastDoc
    ? query(
        collection(db, 'ledgerEntries'),
        where('customerId', '==', customerId),
        orderBy('occurredAt', 'desc'),
        startAfter(lastDoc),
        limit(pageSize),
      )
    : query(
        collection(db, 'ledgerEntries'),
        where('customerId', '==', customerId),
        orderBy('occurredAt', 'desc'),
        limit(pageSize),
      );
  const snap = await getDocs(q);
  return {
    items: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as LedgerEntryRecord),
    lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    hasMore: snap.docs.length === pageSize,
  };
}

export async function getCustomerPaymentsPage(
  customerId: string,
  pageSize = 25,
  lastDoc?: QueryDocumentSnapshot<DocumentData> | null,
): Promise<PageResult<PaymentRecord>> {
  const q = lastDoc
    ? query(
        collection(db, 'payments'),
        where('customerId', '==', customerId),
        orderBy('paidAt', 'desc'),
        startAfter(lastDoc),
        limit(pageSize),
      )
    : query(
        collection(db, 'payments'),
        where('customerId', '==', customerId),
        orderBy('paidAt', 'desc'),
        limit(pageSize),
      );
  const snap = await getDocs(q);
  return {
    items: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PaymentRecord),
    lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    hasMore: snap.docs.length === pageSize,
  };
}

export async function getCustomerDeliveries(
  customerId: string,
  pageSize = 25,
): Promise<DeliveryRecord[]> {
  const q = query(
    collection(db, 'deliveries'),
    where('customerId', '==', customerId),
    orderBy('deliveredAt', 'desc'),
    limit(pageSize),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...d.data() }) as DeliveryRecord);
}

// ---------------------------------------------------------------------------
// CUSTOMERS & DELIVERY BOYS (ADMIN)
// ---------------------------------------------------------------------------

export async function getCustomersList(pageSize = 50): Promise<CustomerRecord[]> {
  const q = query(collection(db, 'customers'), orderBy('createdAt', 'desc'), limit(pageSize));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as CustomerRecord);
}

export async function getCustomerById(uid: string): Promise<CustomerRecord | null> {
  const snap = await getDoc(doc(db, 'customers', uid));
  return snap.exists() ? ({ uid: snap.id, ...snap.data() } as CustomerRecord) : null;
}

export async function adminToggleCustomerActive(
  customer: CustomerRecord,
  active: boolean,
  actor: { uid: string; name: string },
): Promise<void> {
  const now = Date.now();
  const batch = writeBatch(db);
  batch.update(doc(db, 'customers', customer.uid), { active, updatedAt: now });
  batch.update(doc(db, 'users', customer.uid), { active, updatedAt: now });
  await batch.commit();

  await safeWriteAuditLog({
    actorUid: actor.uid,
    actorRole: 'admin',
    actorName: actor.name,
    action: active ? 'REACTIVATE_CUSTOMER' : 'DISABLE_CUSTOMER',
    targetType: 'customer',
    targetId: customer.uid,
    details: `${customer.name} (${customer.phone}) set active=${active}`,
  });
}

export async function getDeliveryBoysList(): Promise<DeliveryBoyRecord[]> {
  const snap = await getDocs(collection(db, 'deliveryBoys'));
  return snap.docs
    .map((d) => ({ uid: d.id, ...d.data() }) as DeliveryBoyRecord)
    .sort((a, b) => a.code.localeCompare(b.code));
}

export async function adminCreateDeliveryBoy(
  input: {
    code: string;
    name: string;
    phone: string;
    email: string;
    password: string;
  },
  actor: { uid: string; name: string },
): Promise<DeliveryBoyRecord> {
  const cleanCode = input.code.trim().toUpperCase();
  const cleanEmail = input.email.trim().toLowerCase();

  // Check duplicate code first
  const codeRef = doc(db, 'deliveryBoyCodes', cleanCode);
  const existingCode = await getDoc(codeRef);
  if (existingCode.exists()) {
    throw new Error(`Delivery Boy ID "${cleanCode}" is already assigned.`);
  }

  // Provision real Firebase Auth account using secondary app (keeps admin logged in!)
  const newUid = await createSecondaryAuthUser(cleanEmail, input.password);
  const now = Date.now();

  const record: DeliveryBoyRecord = {
    uid: newUid,
    code: cleanCode,
    name: sanitizeText(input.name, 80),
    phone: normalizePhone(input.phone),
    email: cleanEmail,
    active: true,
    totalDeliveries: 0,
    totalJarsDelivered: 0,
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'deliveryBoys', newUid), record);
  batch.set(doc(db, 'users', newUid), {
    uid: newUid,
    role: 'deliveryBoy',
    name: record.name,
    phone: record.phone,
    email: record.email,
    deliveryBoyCode: record.code,
    active: true,
    createdAt: now,
    updatedAt: now,
  });
  batch.set(codeRef, {
    authEmail: cleanEmail,
    active: true,
  });
  await batch.commit();

  await safeWriteAuditLog({
    actorUid: actor.uid,
    actorRole: 'admin',
    actorName: actor.name,
    action: 'CREATE_DELIVERY_BOY',
    targetType: 'deliveryBoy',
    targetId: newUid,
    details: `Created ${cleanCode} (${record.name})`,
  });

  return record;
}

export async function adminToggleDeliveryBoyActive(
  dbRecord: DeliveryBoyRecord,
  active: boolean,
  actor: { uid: string; name: string },
): Promise<void> {
  const now = Date.now();
  const batch = writeBatch(db);
  batch.update(doc(db, 'deliveryBoys', dbRecord.uid), { active, updatedAt: now });
  batch.update(doc(db, 'users', dbRecord.uid), { active, updatedAt: now });
  batch.update(doc(db, 'deliveryBoyCodes', dbRecord.code), { active });
  await batch.commit();

  await safeWriteAuditLog({
    actorUid: actor.uid,
    actorRole: 'admin',
    actorName: actor.name,
    action: active ? 'ACTIVATE_DELIVERY_BOY' : 'DEACTIVATE_DELIVERY_BOY',
    targetType: 'deliveryBoy',
    targetId: dbRecord.uid,
    details: `${dbRecord.code} set active=${active}`,
  });
}

// ---------------------------------------------------------------------------
// MODIFICATION / CANCELLATION / COMPLAINT REQUESTS
// ---------------------------------------------------------------------------

export async function createModificationRequest(input: {
  booking: BookingRecord;
  type: ModificationRequestType;
  reason: string;
  requestedChanges?: string;
}): Promise<ModificationRequestRecord> {
  const ref = doc(collection(db, 'modificationRequests'));
  const now = Date.now();
  const record: ModificationRequestRecord = stripUndefined({
    id: ref.id,
    bookingId: input.booking.id,
    bookingNumber: input.booking.bookingNumber,
    customerId: input.booking.customerId,
    customerName: input.booking.customerName,
    type: input.type,
    reason: sanitizeText(input.reason, 400),
    requestedChanges: input.requestedChanges
      ? sanitizeText(input.requestedChanges, 300)
      : undefined,
    status: 'PENDING',
    createdAt: now,
    updatedAt: now,
  } as Record<string, unknown>) as unknown as ModificationRequestRecord;

  await setDoc(ref, record);

  await safeWriteNotification({
    recipientUid: 'ADMIN',
    recipientRole: 'ADMIN',
    title: `${input.type === 'CANCEL' ? 'Cancellation' : input.type === 'MODIFY' ? 'Modification' : 'Complaint'} Request`,
    body: `${input.booking.customerName} on ${input.booking.bookingNumber}: ${record.reason}`,
    type: 'MOD_REQUEST',
    relatedBookingId: input.booking.id,
  });

  return record;
}

export async function getModificationRequests(
  status?: ModificationRequestStatus | 'ALL',
): Promise<ModificationRequestRecord[]> {
  const q =
    status && status !== 'ALL'
      ? query(
          collection(db, 'modificationRequests'),
          where('status', '==', status),
          orderBy('createdAt', 'desc'),
          limit(40),
        )
      : query(collection(db, 'modificationRequests'), orderBy('createdAt', 'desc'), limit(40));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ModificationRequestRecord);
}

export async function resolveModificationRequest(
  req: ModificationRequestRecord,
  status: 'APPROVED' | 'REJECTED',
  adminNote: string,
  actor: { uid: string; name: string },
): Promise<void> {
  const now = Date.now();
  await updateDoc(doc(db, 'modificationRequests', req.id), {
    status,
    adminNote: sanitizeText(adminNote, 300),
    resolvedByUid: actor.uid,
    resolvedAt: now,
    updatedAt: now,
  });

  await safeWriteAuditLog({
    actorUid: actor.uid,
    actorRole: 'admin',
    actorName: actor.name,
    action: `MOD_REQUEST_${status}`,
    targetType: 'modificationRequest',
    targetId: req.id,
    details: `${req.bookingNumber}: ${adminNote}`,
  });

  await safeWriteNotification({
    recipientUid: req.customerId,
    recipientRole: 'CUSTOMER',
    title: `Request ${status === 'APPROVED' ? 'Approved' : 'Rejected'}`,
    body: `Your ${req.type.toLowerCase()} request for ${req.bookingNumber} was ${status.toLowerCase()}. ${adminNote}`,
    type: 'ANNOUNCEMENT',
    relatedBookingId: req.bookingId,
  });
}

// ---------------------------------------------------------------------------
// SETTINGS, BANNERS, NOTIFICATIONS, AUDIT LOGS, STATS
// ---------------------------------------------------------------------------

export async function saveBusinessSettings(
  settings: BusinessSettings,
  actor: { uid: string; name: string },
): Promise<BusinessSettings> {
  const payload: BusinessSettings = { ...settings, updatedAt: Date.now() };
  await setDoc(doc(db, 'businessSettings', 'public'), payload);
  await safeWriteAuditLog({
    actorUid: actor.uid,
    actorRole: 'admin',
    actorName: actor.name,
    action: 'UPDATE_SETTINGS',
    targetType: 'businessSettings',
    targetId: 'public',
    details: `JarPrice=${payload.pricing.jarPricePaise}, Reg=${payload.pricing.regularDeliveryChargePaise}, Urg=${payload.pricing.urgentDeliveryChargePaise}`,
  });
  return payload;
}

export async function getAllBannersAdmin(): Promise<BannerRecord[]> {
  const snap = await getDocs(collection(db, 'banners'));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as BannerRecord)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function saveBannerAdmin(banner: BannerRecord): Promise<void> {
  await setDoc(
    doc(db, 'banners', banner.id),
    stripUndefined({ ...banner, updatedAt: Date.now() } as Record<string, unknown>),
  );
}

export async function deleteBannerAdmin(bannerId: string): Promise<void> {
  await deleteDoc(doc(db, 'banners', bannerId));
}

export async function getNotificationsForUser(
  uid: string,
  role: UserRole,
  maxItems = 30,
): Promise<NotificationRecord[]> {
  const targetUid = role === 'admin' ? 'ADMIN' : uid;
  const q = query(
    collection(db, 'notifications'),
    where('recipientUid', '==', targetUid),
    orderBy('createdAt', 'desc'),
    limit(maxItems),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as NotificationRecord);
}

export async function markNotificationRead(id: string): Promise<void> {
  await updateDoc(doc(db, 'notifications', id), { read: true });
}

export async function getAuditLogs(maxItems = 50): Promise<AuditLogRecord[]> {
  const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(maxItems));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AuditLogRecord);
}

/**
 * Records a direct / walk-in extra bottle sale by a Delivery Boy or Admin
 * with explicit 12-hour AM/PM timestamp capture.
 */
export async function createDirectSale(input: {
  customerName: string;
  customerPhone?: string;
  jars: number;
  unitPricePaise: number;
  deliveryChargePaise?: number;
  amountPaidPaise: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  seller: { uid: string; role: UserRole; code?: string; name: string };
  idempotencyKey?: string;
}): Promise<DirectSaleRecord> {
  const safeJars = Math.max(1, Math.trunc(input.jars));
  const unitPricePaise = Math.max(0, Math.trunc(input.unitPricePaise));
  const deliveryChargePaise = Math.max(0, Math.trunc(input.deliveryChargePaise || 0));
  const totalAmountPaise = safeJars * unitPricePaise + deliveryChargePaise;
  const amountPaidPaise = Math.max(0, Math.min(totalAmountPaise, Math.trunc(input.amountPaidPaise)));
  const pendingAmountPaise = totalAmountPaise - amountPaidPaise;

  const saleKey = input.idempotencyKey || generateIdempotencyKey('ex');
  const saleRef = doc(db, 'directSales', saleKey);
  const now = Date.now();
  const soldTimeAMPM = formatTimeAMPM(now);
  const soldDateKey = toDateKey(new Date(now));

  const record: DirectSaleRecord = stripUndefined({
    id: saleKey,
    saleNumber: generateDirectSaleNumber(),
    customerName: sanitizeText(input.customerName || 'Walk-in Customer', 80),
    customerPhone: input.customerPhone ? normalizePhone(input.customerPhone) : undefined,
    jars: safeJars,
    unitPricePaise,
    deliveryChargePaise,
    totalAmountPaise,
    amountPaidPaise,
    pendingAmountPaise,
    paymentMethod: input.paymentMethod,
    notes: input.notes ? sanitizeText(input.notes, 300) : undefined,
    soldByUid: input.seller.uid,
    soldByRole: input.seller.role,
    soldByCode: input.seller.code,
    soldByName: input.seller.name,
    soldAt: now,
    soldDateKey,
    soldTimeAMPM,
    idempotencyKey: saleKey,
    createdAt: now,
  } as Record<string, unknown>) as unknown as DirectSaleRecord;

  await setDoc(saleRef, record);

  await safeWriteAuditLog({
    actorUid: input.seller.uid,
    actorRole: input.seller.role,
    actorName: input.seller.name,
    action: 'DIRECT_SALE',
    targetType: 'directSale',
    targetId: record.id,
    details: `${record.saleNumber}: ${record.jars} jar(s) to ${record.customerName} at ${soldTimeAMPM}, total=${totalAmountPaise}, paid=${amountPaidPaise}`,
  });

  if (input.seller.role === 'deliveryBoy') {
    await safeWriteNotification({
      recipientUid: 'ADMIN',
      recipientRole: 'ADMIN',
      title: 'Extra Bottle Sale Recorded',
      body: `${input.seller.code || input.seller.name} sold ${record.jars} jar(s) to ${record.customerName} at ${soldTimeAMPM} (${record.paymentMethod}).`,
      type: 'PAYMENT_RECORDED',
    });
  }

  return record;
}

export async function getDirectSalesBySeller(
  sellerUid: string,
  maxItems = 30,
): Promise<DirectSaleRecord[]> {
  const q = query(
    collection(db, 'directSales'),
    where('soldByUid', '==', sellerUid),
    orderBy('soldAt', 'desc'),
    limit(maxItems),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DirectSaleRecord);
}

export async function getAllDirectSales(maxItems = 50): Promise<DirectSaleRecord[]> {
  const q = query(collection(db, 'directSales'), orderBy('soldAt', 'desc'), limit(maxItems));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DirectSaleRecord);
}

/**
 * Computes live summary metrics with bounded reads (Spark-safe: caps queries)
 * and persists the snapshot into appMeta/dashboardStats.
 */
export async function computeAdminDashboardStats(): Promise<DashboardStats> {
  const todayKey = toDateKey();
  const [bookingsSnap, customersSnap, dbSnap, directSalesSnap] = await Promise.all([
    getDocs(query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(200))),
    getDocs(query(collection(db, 'customers'), limit(200))),
    getDocs(collection(db, 'deliveryBoys')),
    getDocs(query(collection(db, 'directSales'), where('soldDateKey', '==', todayKey), limit(100))),
  ]);

  let pendingBookings = 0;
  let confirmedBookings = 0;
  let todayBookingsCount = 0;
  let todayDeliveriesCount = 0;
  let completedDeliveriesTotal = 0;
  let cancelledBookingsTotal = 0;
  let totalJarsDelivered = 0;
  let todayRevenuePaise = 0;

  for (const d of bookingsSnap.docs) {
    const b = d.data() as BookingRecord;
    if (b.status === 'PENDING') pendingBookings += 1;
    if (b.status === 'CONFIRMED' || b.status === 'ASSIGNED' || b.status === 'OUT_FOR_DELIVERY') {
      confirmedBookings += 1;
    }
    if (b.status === 'CANCELLED') cancelledBookingsTotal += 1;
    if (b.requiredDate === todayKey) {
      todayBookingsCount += 1;
      if (b.status === 'DELIVERED') {
        todayDeliveriesCount += 1;
        todayRevenuePaise += b.finalTotalPaise ?? b.orderTotalPaise ?? 0;
      }
    }
    if (b.status === 'DELIVERED') {
      completedDeliveriesTotal += 1;
      totalJarsDelivered += b.actualJarsDelivered ?? b.jars ?? 0;
    }
  }

  let todayDirectSalesCount = 0;
  let todayDirectSalesPaise = 0;
  let todayDirectJarsSold = 0;
  for (const d of directSalesSnap.docs) {
    const s = d.data() as DirectSaleRecord;
    todayDirectSalesCount += 1;
    todayDirectSalesPaise += s.totalAmountPaise || 0;
    todayDirectJarsSold += s.jars || 0;
  }
  todayRevenuePaise += todayDirectSalesPaise;
  totalJarsDelivered += todayDirectJarsSold;

  let totalBilledPaise = 0;
  let totalPaidPaise = 0;
  let totalPendingBalancePaise = 0;
  for (const d of customersSnap.docs) {
    const c = d.data() as CustomerRecord;
    totalBilledPaise += c.totalBilledPaise || 0;
    totalPaidPaise += c.totalPaidPaise || 0;
    if ((c.balancePaise || 0) > 0) {
      totalPendingBalancePaise += c.balancePaise || 0;
    }
  }

  const activeDeliveryBoys = dbSnap.docs.filter((d) => d.data().active === true).length;

  const stats: DashboardStats = {
    pendingBookings,
    confirmedBookings,
    todayBookingsKey: todayKey,
    todayBookingsCount,
    todayDeliveriesCount,
    completedDeliveriesTotal,
    cancelledBookingsTotal,
    totalJarsDelivered,
    todayRevenuePaise,
    totalBilledPaise,
    totalPaidPaise,
    totalPendingBalancePaise,
    totalCustomers: customersSnap.size,
    activeDeliveryBoys,
    todayDirectSalesCount,
    todayDirectSalesPaise,
    todayDirectJarsSold,
    updatedAt: Date.now(),
  };

  await setDoc(doc(db, 'appMeta', 'dashboardStats'), stats).catch(() => {});
  return stats;
}
