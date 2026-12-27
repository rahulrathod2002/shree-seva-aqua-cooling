import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, Switch, Text, View } from 'react-native';

import {
  BannerNotice,
  Card,
  Chip,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui/primitives';
import { AvailabilityBadge } from '@/components/ui/StatusBadge';
import { TIME_SLOTS, URGENT_TIME_WINDOWS } from '@/constants/business';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { createBooking, getAvailability } from '@/services/firestoreRepo';
import { showLocalNotification } from '@/services/notifications';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { useAuthStore } from '@/stores/authStore';
import type { AvailabilityRecord, DeliveryType, TimeSlot } from '@/types/models';
import {
  addDays,
  formatDateDisplay,
  generateIdempotencyKey,
  isWithin24Hours,
  toDateKey,
} from '@/utils/date';
import { calculateBookingPrice, formatINR } from '@/utils/money';

export default function BookWaterScreen() {
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ event?: string }>();
  const profile = useAuthStore((s) => s.profile);
  const customer = useAuthStore((s) => s.customer);
  const settings = useAppConfigStore((s) => s.settings);
  const loadConfig = useAppConfigStore((s) => s.loadConfig);
  const [refreshing, setRefreshing] = useState(false);

  const [jarsText, setJarsText] = useState('2');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('REGULAR');
  const [outsideRadius, setOutsideRadius] = useState(false);
  const [requiredDate, setRequiredDate] = useState(toDateKey(addDays(new Date(), 1)));
  const [timeSlot, setTimeSlot] = useState<TimeSlot>('MORNING');
  const [urgentWindow, setUrgentWindow] = useState<string>(URGENT_TIME_WINDOWS[0]);
  const [address, setAddress] = useState(customer?.address || profile?.address || '');
  const [specialInstructions, setSpecialInstructions] = useState('');

  // Event booking fields
  const [isEventBooking, setIsEventBooking] = useState(params.event === '1');
  const [eventName, setEventName] = useState('');
  const [eventDeliveriesCount, setEventDeliveriesCount] = useState('1');

  const [availability, setAvailability] = useState<AvailabilityRecord | null>(null);
  const [availLoading, setAvailLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Stable idempotency key per booking attempt prevents double-tap duplicates
  const idempotencyRef = useRef<string>(generateIdempotencyKey('bk'));

  useEffect(() => {
    const timer = setTimeout(() => {
      if (params.event === '1') setIsEventBooking(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [params.event]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!address && (customer?.address || profile?.address)) {
        setAddress(customer?.address || profile?.address || '');
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [customer?.address, profile?.address, address]);

  const loadAvail = useCallback(async (dateKey: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
    setAvailLoading(true);
    try {
      const a = await getAvailability(dateKey);
      setAvailability(a);
    } catch {
      setAvailability(null);
    } finally {
      setAvailLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadConfig(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadConfig]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAvail(requiredDate);
    }, 0);
    return () => clearTimeout(timer);
  }, [requiredDate, loadAvail]);

  const parsedJars = Math.max(0, Math.trunc(Number.parseInt(jarsText, 10) || 0));
  const price = useMemo(
    () => calculateBookingPrice(parsedJars, deliveryType, settings.pricing),
    [parsedJars, deliveryType, settings.pricing],
  );

  const eventWithin24h = isEventBooking && isWithin24Hours(requiredDate);

  const quickDates = useMemo(
    () => [
      { label: 'Today', key: toDateKey(new Date()) },
      { label: 'Tomorrow', key: toDateKey(addDays(new Date(), 1)) },
      { label: '+2 Days', key: toDateKey(addDays(new Date(), 2)) },
      { label: '+3 Days', key: toDateKey(addDays(new Date(), 3)) },
    ],
    [],
  );

  const slotBooked = availability?.bookedPerSlot?.[timeSlot] ?? 0;
  const slotMax = availability?.maxBookingsPerSlot?.[timeSlot] ?? 25;
  const slotFull = slotBooked >= slotMax;
  const serviceClosed =
    !settings.serviceAvailable ||
    availability?.status === 'CLOSED' ||
    availability?.status === 'FULL';

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (!profile) {
      setErrorMsg('Please sign in to place a booking.');
      return;
    }
    if (serviceClosed) {
      setErrorMsg(
        availability?.note || settings.holidayNotice || 'Service is unavailable for this date.',
      );
      return;
    }
    if (parsedJars < 1 || parsedJars > 500) {
      setErrorMsg('Enter between 1 and 500 water jars.');
      return;
    }
    if (address.trim().length < 8) {
      setErrorMsg('Please enter your complete delivery address.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(requiredDate)) {
      setErrorMsg('Date must be in YYYY-MM-DD format.');
      return;
    }
    if (isEventBooking && eventName.trim().length < 2) {
      setErrorMsg('Please enter the event or function name/type.');
      return;
    }
    if (slotFull) {
      setErrorMsg('Selected time slot is full. Choose another slot or date.');
      return;
    }

    setSubmitting(true);
    try {
      const booking = await createBooking({
        customerId: profile.uid,
        customerName: profile.name,
        customerPhone: profile.phone,
        deliveryAddress: address.trim(),
        jars: parsedJars,
        deliveryType,
        requiredDate,
        preferredTimeSlot: timeSlot,
        urgentWindow: deliveryType === 'URGENT' ? urgentWindow.trim() || URGENT_TIME_WINDOWS[0] : undefined,
        specialInstructions: specialInstructions.trim() || undefined,
        distanceOutsideUrgentRadius: deliveryType === 'URGENT' ? outsideRadius : false,
        isEventBooking,
        eventName: isEventBooking ? eventName.trim() : undefined,
        eventDate: isEventBooking ? requiredDate : undefined,
        eventDeliveriesCount: isEventBooking
          ? Math.max(1, Number.parseInt(eventDeliveriesCount, 10) || 1)
          : undefined,
        isSpecialAdvanceRequest: eventWithin24h,
        pricing: settings.pricing,
        idempotencyKey: idempotencyRef.current,
      });

      // Reset key for next distinct booking
      idempotencyRef.current = generateIdempotencyKey('bk');
      await showLocalNotification(
        'Booking Submitted',
        `${booking.bookingNumber} for ${booking.jars} jar(s) is pending admin confirmation.`,
      );

      Alert.alert(
        'Booking Submitted!',
        `Booking ID: ${booking.bookingNumber}\nStatus: Pending Confirmation\nEstimated Total: ${formatINR(booking.orderTotalPaise)}${booking.needsRateConfirmation ? '\n\nNote: Since your address is outside the urgent radius, admin will confirm the final delivery rate.' : ''}`,
        [
          {
            text: 'View Booking',
            onPress: () =>
              router.replace({
                pathname: '/(customer)/booking/[id]',
                params: { id: booking.id },
              }),
          },
        ],
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer
      contentStyle={{ paddingTop: Spacing.md }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await Promise.all([loadConfig(true), loadAvail(requiredDate)]);
            setRefreshing(false);
          }}
          tintColor={colors.primary}
        />
      }>
      <Text style={[Typography.title, { color: colors.text }]}>
        {isEventBooking ? 'Event / Function Booking' : 'Book Water Jars'}
      </Text>
      <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: Spacing.md }]}>
        Orders are reviewed and confirmed by Shree Seva Aqua Cooling.
      </Text>

      {/* Availability Status Card */}
      <Card style={{ marginBottom: Spacing.md, padding: Spacing.md }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={[Typography.micro, { color: colors.textMuted }]}>
              AVAILABILITY FOR {formatDateDisplay(requiredDate).toUpperCase()}
            </Text>
            <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
              {availLoading
                ? 'Checking slots…'
                : deliveryType === 'URGENT'
                  ? `Urgent delivery window: ${urgentWindow}`
                  : `${slotBooked}/${slotMax} booked in ${timeSlot.toLowerCase()} slot`}
            </Text>
          </View>
          <AvailabilityBadge
            status={
              !settings.serviceAvailable
                ? 'CLOSED'
                : availability?.status || 'AVAILABLE'
            }
          />
        </View>
        {availability?.note ? (
          <Text style={[Typography.micro, { color: colors.warning, marginTop: 6 }]}>
            {availability.note}
          </Text>
        ) : null}
      </Card>

      {errorMsg ? <BannerNotice tone="danger" message={errorMsg} /> : null}

      {/* Event Booking Toggle */}
      <Card style={{ marginBottom: Spacing.md, padding: Spacing.md }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1, paddingRight: Spacing.md }}>
            <Text style={[Typography.bodyStrong, { color: colors.text }]}>
              Event / Function / Festival Order
            </Text>
            <Text style={[Typography.micro, { color: colors.textSecondary, marginTop: 2 }]}>
              Weddings, birthdays, religious & bulk orders
            </Text>
          </View>
          <Switch
            value={isEventBooking}
            onValueChange={setIsEventBooking}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor="#FFFFFF"
          />
        </View>
      </Card>

      {isEventBooking ? (
        <BannerNotice
          tone={eventWithin24h ? 'warning' : 'info'}
          title={eventWithin24h ? 'Special Request (< 24 Hours Notice)' : '24-Hour Advance Notice'}
          message={
            eventWithin24h
              ? 'This event is less than 24 hours away. You may submit it as a special request requiring urgent admin approval.'
              : 'Please inform us at least 24 hours before your event or function to ensure timely water supply.'
          }
        />
      ) : null}

      <Card style={{ marginBottom: Spacing.md }}>
        <Text style={[Typography.micro, { color: colors.textMuted, marginBottom: Spacing.sm }]}>
          PREFILLED CUSTOMER DETAILS
        </Text>
        <Text style={[Typography.bodyStrong, { color: colors.text }]}>{profile?.name}</Text>
        <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: Spacing.md }]}>
          {profile?.phone}
        </Text>

        <FormInput
          label="Delivery Address *"
          placeholder="Complete address with landmark"
          leftIcon="location-outline"
          multiline
          value={address}
          onChangeText={setAddress}
        />

        {/* Jar Quantity Stepper */}
        <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: 6 }]}>
          Number of 20L Water Jars *
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.md }}>
          <Pressable
            onPress={() => setJarsText(String(Math.max(1, parsedJars - 1)))}
            style={{
              width: 48,
              height: 48,
              borderRadius: Radius.md,
              backgroundColor: colors.surfaceMuted,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: colors.border,
            }}>
            <Ionicons name="remove" size={22} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <FormInput
              label=""
              containerStyle={{ marginBottom: 0 }}
              keyboardType="number-pad"
              value={jarsText}
              onChangeText={(t) => setJarsText(t.replace(/[^\d]/g, ''))}
              style={{ textAlign: 'center', fontWeight: '700', fontSize: 18 }}
            />
          </View>
          <Pressable
            onPress={() => setJarsText(String(Math.min(500, parsedJars + 1)))}
            style={{
              width: 48,
              height: 48,
              borderRadius: Radius.md,
              backgroundColor: colors.primaryContainer,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Ionicons name="add" size={22} color={colors.primary} />
          </Pressable>
        </View>

        {isEventBooking ? (
          <>
            <FormInput
              label="Event / Function Name *"
              placeholder="e.g. Wedding Reception, Ganpati Festival"
              leftIcon="sparkles-outline"
              value={eventName}
              onChangeText={setEventName}
            />
            <FormInput
              label="Number of Deliveries Required"
              placeholder="1"
              keyboardType="number-pad"
              leftIcon="repeat-outline"
              value={eventDeliveriesCount}
              onChangeText={(t) => setEventDeliveriesCount(t.replace(/[^\d]/g, ''))}
            />
          </>
        ) : null}

        {/* Delivery Type */}
        <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: 6 }]}>
          Delivery Type *
        </Text>
        <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md }}>
          {(
            [
              {
                key: 'REGULAR' as const,
                title: 'Regular Route',
                sub: `${formatINR(settings.pricing.regularDeliveryChargePaise)}/jar delivery`,
              },
              {
                key: 'URGENT' as const,
                title: 'Urgent Delivery',
                sub: `${formatINR(settings.pricing.urgentDeliveryChargePaise)}/jar delivery (≤ ${settings.pricing.urgentRadiusKm} km)`,
              },
            ] as const
          ).map((opt) => {
            const active = deliveryType === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => {
                  setDeliveryType(opt.key);
                  if (opt.key === 'URGENT') {
                    setRequiredDate(toDateKey(new Date()));
                    const hour = new Date().getHours();
                    setTimeSlot(hour < 12 ? 'MORNING' : hour < 17 ? 'AFTERNOON' : 'EVENING');
                  }
                }}
                style={{
                  flex: 1,
                  padding: Spacing.md,
                  borderRadius: Radius.md,
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primaryContainer : colors.inputBg,
                }}>
                <Text
                  style={[
                    Typography.bodyStrong,
                    { color: active ? colors.primaryDark : colors.text },
                  ]}>
                  {opt.title}
                </Text>
                <Text style={[Typography.micro, { color: colors.textSecondary, marginTop: 2 }]}>
                  {opt.sub}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {deliveryType === 'URGENT' ? (
          <View style={{ marginBottom: Spacing.md }}>
            <Pressable
              onPress={() => setOutsideRadius((v) => !v)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: Spacing.sm,
                paddingVertical: 6,
              }}>
              <Ionicons
                name={outsideRadius ? 'checkbox' : 'square-outline'}
                size={22}
                color={outsideRadius ? colors.warning : colors.textMuted}
              />
              <Text style={[Typography.caption, { color: colors.text, flex: 1 }]}>
                My address is outside {settings.pricing.urgentRadiusKm} km from Panchal Nagar, Diggi
                Road
              </Text>
            </Pressable>
            {outsideRadius ? (
              <BannerNotice
                tone="warning"
                message="Urgent rate outside the 1.5 km radius is NOT auto-accepted. Admin will review and confirm or revise the delivery charge."
              />
            ) : null}
          </View>
        ) : null}

        {/* Required Date */}
        <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: 6 }]}>
          Required Delivery Date *
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.sm }}>
          {quickDates.map((qd) => (
            <Chip
              key={qd.key}
              label={qd.label}
              selected={requiredDate === qd.key}
              onPress={() => setRequiredDate(qd.key)}
            />
          ))}
        </View>
        <FormInput
          label="Or Enter Date (YYYY-MM-DD)"
          placeholder="2026-12-28"
          leftIcon="calendar-outline"
          value={requiredDate}
          onChangeText={setRequiredDate}
        />

        {/* Delivery Time Selector — Urgent shows minutes window; Regular shows Morning/Afternoon/Evening */}
        {deliveryType === 'URGENT' ? (
          <View style={{ marginBottom: Spacing.md }}>
            <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: 6 }]}>
              Urgent Delivery Time (in minutes) *
            </Text>
            <View
              style={{
                padding: Spacing.md,
                borderRadius: Radius.md,
                borderWidth: 1.5,
                borderColor: colors.primary,
                backgroundColor: colors.primaryContainer,
                gap: Spacing.sm,
              }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="flash" size={16} color={colors.primaryDark} />
                <Text style={[Typography.bodyStrong, { color: colors.primaryDark }]}>
                  Fast Delivery in {urgentWindow}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs }}>
                {URGENT_TIME_WINDOWS.map((win) => (
                  <Chip
                    key={win}
                    label={win}
                    selected={urgentWindow === win}
                    onPress={() => setUrgentWindow(win)}
                  />
                ))}
              </View>
            </View>
          </View>
        ) : (
          <>
            <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: 6 }]}>
              Preferred Delivery Time *
            </Text>
            <View style={{ gap: Spacing.xs, marginBottom: Spacing.md }}>
              {TIME_SLOTS.map((slot) => {
                const active = timeSlot === slot.key;
                const booked = availability?.bookedPerSlot?.[slot.key] ?? 0;
                const max = availability?.maxBookingsPerSlot?.[slot.key] ?? 25;
                return (
                  <Pressable
                    key={slot.key}
                    onPress={() => setTimeSlot(slot.key)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: Spacing.md,
                      borderRadius: Radius.md,
                      borderWidth: active ? 2 : 1,
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active ? colors.primaryContainer : colors.inputBg,
                    }}>
                    <View>
                      <Text style={[Typography.bodyStrong, { color: colors.text }]}>
                        {slot.label}
                      </Text>
                      <Text style={[Typography.micro, { color: colors.textSecondary }]}>
                        {slot.window}
                      </Text>
                    </View>
                    <Text
                      style={[
                        Typography.micro,
                        { color: booked >= max ? colors.danger : colors.textMuted },
                      ]}>
                      {booked >= max ? 'Full' : `${max - booked} left`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        <FormInput
          label="Special Instructions (Optional)"
          placeholder="Floor number, gate code, call before arrival, etc."
          leftIcon="chatbubble-ellipses-outline"
          multiline
          value={specialInstructions}
          onChangeText={setSpecialInstructions}
        />
      </Card>

      {/* Price Breakdown */}
      <SectionHeader title="Order Price Estimate" />
      <Card style={{ gap: Spacing.sm, marginBottom: Spacing.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>
            Water Amount ({price.jars} × {formatINR(price.effectiveJarPricePaise)})
          </Text>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            {formatINR(price.waterAmountPaise)}
          </Text>
        </View>
        {price.bulkDiscountTotalPaise > 0 ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={[Typography.caption, { color: colors.success }]}>Bulk Discount Applied</Text>
            <Text style={[Typography.caption, { color: colors.success }]}>
              -{formatINR(price.bulkDiscountTotalPaise)}
            </Text>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>
            Delivery Charge ({price.jars} × {formatINR(price.deliveryRatePaise)})
          </Text>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            {formatINR(price.deliveryChargePaise)}
          </Text>
        </View>
        <View
          style={{
            height: 1,
            backgroundColor: colors.divider,
            marginVertical: 4,
          }}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={[Typography.heading, { color: colors.text }]}>Estimated Total</Text>
          <Text style={[Typography.title, { color: colors.primary }]}>
            {formatINR(price.orderTotalPaise)}
          </Text>
        </View>
        <Text style={[Typography.micro, { color: colors.textMuted }]}>
          Final charge is calculated after delivery and admin confirmation. Additional charges, if
          any, require admin approval.
        </Text>
      </Card>

      <PrimaryButton
        label={
          eventWithin24h
            ? 'Submit Special Event Request'
            : `Submit Booking (${formatINR(price.orderTotalPaise)})`
        }
        icon="checkmark-circle-outline"
        size="lg"
        loading={submitting}
        disabled={serviceClosed || slotFull}
        onPress={handleSubmit}
      />
    </ScreenContainer>
  );
}
