import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import {
  BannerNotice,
  Card,
  Chip,
  ConfirmDialog,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SkeletonCard,
} from '@/components/ui/primitives';
import { BookingStatusBadge } from '@/components/ui/StatusBadge';
import { DELIVERY_TYPE_LABELS } from '@/constants/business';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  cancelPendingBookingByCustomer,
  createModificationRequest,
  deletePendingBookingByCustomer,
  getBookingById,
  updatePendingBookingByCustomer,
} from '@/services/firestoreRepo';
import type { BookingRecord, ModificationRequestType } from '@/types/models';
import { formatDateDisplay, formatDateTimeDisplay } from '@/utils/date';
import { formatINR } from '@/utils/money';

export default function CustomerBookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Edit pending state
  const [editing, setEditing] = useState(false);
  const [editJars, setEditJars] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Cancel / delete dialogs
  const [cancelVisible, setCancelVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);

  // Post-confirmation modification/cancellation/complaint request
  const [reqType, setReqType] = useState<ModificationRequestType>('MODIFY');
  const [reqReason, setReqReason] = useState('');
  const [reqChanges, setReqChanges] = useState('');
  const [reqSent, setReqSent] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getBookingById(id);
      setBooking(data);
      if (data) {
        setEditJars(String(data.jars));
        setEditAddress(data.deliveryAddress);
        setEditNotes(data.specialInstructions || '');
        setReqType(data.status === 'DELIVERED' ? 'COMPLAINT' : 'MODIFY');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleSaveEdit = async () => {
    if (!booking) return;
    const jars = Math.trunc(Number.parseInt(editJars, 10) || 0);
    if (jars < 1 || jars > 500) {
      Alert.alert('Invalid Quantity', 'Enter between 1 and 500 jars.');
      return;
    }
    if (editAddress.trim().length < 8) {
      Alert.alert('Invalid Address', 'Enter your complete delivery address.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updatePendingBookingByCustomer(booking, {
        deliveryAddress: editAddress,
        jars,
        deliveryType: booking.deliveryType,
        requiredDate: booking.requiredDate,
        preferredTimeSlot: booking.preferredTimeSlot,
        specialInstructions: editNotes,
        distanceOutsideUrgentRadius: booking.distanceOutsideUrgentRadius,
      });
      setBooking(updated);
      setEditing(false);
      Alert.alert('Updated', 'Your pending booking has been updated.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update booking.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelPending = async () => {
    if (!booking) return;
    setSaving(true);
    try {
      await cancelPendingBookingByCustomer(booking, 'Cancelled by customer before confirmation');
      setCancelVisible(false);
      await load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePending = async () => {
    if (!booking) return;
    setSaving(true);
    try {
      await deletePendingBookingByCustomer(booking);
      setDeleteVisible(false);
      router.replace('/(customer)/bookings');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to delete booking.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitRequest = async () => {
    if (!booking) return;
    if (reqReason.trim().length < 5) {
      Alert.alert('Add Details', 'Please explain your request or issue.');
      return;
    }
    setSaving(true);
    try {
      await createModificationRequest({
        booking,
        type: reqType,
        reason: reqReason,
        requestedChanges: reqChanges,
      });
      setReqSent(true);
      setReqReason('');
      setReqChanges('');
      Alert.alert('Request Sent', 'Admin has been notified and will review your request.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not send request.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
        <SkeletonCard height={140} />
        <SkeletonCard height={140} />
      </ScreenContainer>
    );
  }

  if (!booking) {
    return (
      <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
        <BannerNotice tone="danger" message="Booking not found or you do not have access." />
      </ScreenContainer>
    );
  }

  const isPending = booking.status === 'PENDING';
  const isConfirmedOrActive =
    booking.status === 'CONFIRMED' ||
    booking.status === 'ASSIGNED' ||
    booking.status === 'OUT_FOR_DELIVERY';
  const isDelivered = booking.status === 'DELIVERED';

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Card style={{ marginBottom: Spacing.md }}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: Spacing.sm,
          }}>
          <Text style={[Typography.micro, { color: colors.textMuted }]}>
            {booking.bookingNumber}
          </Text>
          <BookingStatusBadge status={booking.status} />
        </View>
        <Text style={[Typography.title, { color: colors.text }]}>
          {booking.actualJarsDelivered ?? booking.jars} Water Jar(s)
        </Text>
        <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
          {DELIVERY_TYPE_LABELS[booking.deliveryType]} · {formatDateDisplay(booking.requiredDate)} (
          {booking.preferredTimeSlot})
        </Text>
        <Text style={[Typography.body, { color: colors.text, marginTop: Spacing.sm }]}>
          {booking.deliveryAddress}
        </Text>
        {booking.isEventBooking ? (
          <Text style={[Typography.caption, { color: colors.purple, marginTop: 6 }]}>
            Event: {booking.eventName}
            {booking.isSpecialAdvanceRequest ? ' (Special <24h request)' : ''}
          </Text>
        ) : null}
        {booking.specialInstructions ? (
          <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 6 }]}>
            Notes: {booking.specialInstructions}
          </Text>
        ) : null}
        {booking.assignedDeliveryBoyName ? (
          <Text style={[Typography.caption, { color: colors.info, marginTop: 6 }]}>
            Delivery Partner: {booking.assignedDeliveryBoyName} ({booking.assignedDeliveryBoyCode})
          </Text>
        ) : null}
        {booking.rejectionReason ? (
          <BannerNotice tone="danger" title="Rejection Reason" message={booking.rejectionReason} />
        ) : null}
        <Text style={[Typography.micro, { color: colors.textMuted, marginTop: Spacing.sm }]}>
          Booked on {formatDateTimeDisplay(booking.createdAt)}
          {booking.deliveredAt
            ? `\nDelivered on ${formatDateTimeDisplay(booking.deliveredAt)}`
            : ''}
        </Text>
      </Card>

      {booking.needsRateConfirmation ? (
        <BannerNotice
          tone="warning"
          title="Delivery Rate Confirmation Pending"
          message="Your address is outside the urgent 1.5 km radius. Admin will confirm or revise the delivery charge."
        />
      ) : null}

      <SectionHeader title="Pricing Breakdown" />
      <Card style={{ gap: Spacing.sm, marginBottom: Spacing.md }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>Water Amount</Text>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            {formatINR(booking.finalWaterAmountPaise ?? booking.waterAmountPaise)}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>Delivery Charge</Text>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            {formatINR(booking.finalDeliveryChargePaise ?? booking.deliveryChargePaise)}
          </Text>
        </View>
        {booking.additionalChargePaise > 0 ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={[Typography.body, { color: colors.textSecondary }]}>Additional Charges</Text>
            <Text style={[Typography.bodyStrong, { color: colors.text }]}>
              {formatINR(booking.additionalChargePaise)}
            </Text>
          </View>
        ) : null}
        <View style={{ height: 1, backgroundColor: colors.divider }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            {isDelivered ? 'Final Total' : 'Estimated Total'}
          </Text>
          <Text style={[Typography.heading, { color: colors.primary }]}>
            {formatINR(booking.finalTotalPaise ?? booking.orderTotalPaise)}
          </Text>
        </View>
        {isDelivered ? (
          <Text style={[Typography.micro, { color: booking.ledgerSynced ? colors.success : colors.warning }]}>
            {booking.ledgerSynced
              ? 'Finalized in your account ledger.'
              : 'Delivery completed — awaiting admin ledger verification.'}
          </Text>
        ) : null}
      </Card>

      {/* Pending: Customer can directly edit/cancel/delete */}
      {isPending ? (
        <Card style={{ gap: Spacing.sm }}>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            Manage Pending Booking
          </Text>
          {editing ? (
            <>
              <FormInput
                label="Number of Jars"
                keyboardType="number-pad"
                value={editJars}
                onChangeText={(t) => setEditJars(t.replace(/[^\d]/g, ''))}
              />
              <FormInput
                label="Delivery Address"
                multiline
                value={editAddress}
                onChangeText={setEditAddress}
              />
              <FormInput
                label="Special Instructions"
                multiline
                value={editNotes}
                onChangeText={setEditNotes}
              />
              <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                <PrimaryButton
                  label="Cancel Edit"
                  variant="secondary"
                  onPress={() => setEditing(false)}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  label="Save Changes"
                  loading={saving}
                  onPress={handleSaveEdit}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          ) : (
            <View style={{ gap: Spacing.sm }}>
              <PrimaryButton
                label="Edit Booking"
                icon="create-outline"
                onPress={() => setEditing(true)}
              />
              <PrimaryButton
                label="Cancel Booking"
                variant="outline"
                icon="close-circle-outline"
                onPress={() => setCancelVisible(true)}
              />
              <PrimaryButton
                label="Delete Pending Booking"
                variant="danger"
                icon="trash-outline"
                onPress={() => setDeleteVisible(true)}
              />
            </View>
          )}
        </Card>
      ) : null}

      {/* Confirmed / Delivered: Direct edit locked — submit request to Admin */}
      {isConfirmedOrActive || isDelivered ? (
        <Card style={{ gap: Spacing.sm }}>
          <BannerNotice
            tone="info"
            message={
              isDelivered
                ? 'Delivered orders cannot be edited or deleted. You can raise a complaint or message the admin below.'
                : 'Confirmed bookings cannot be edited or cancelled directly. Submit a request below for admin approval.'
            }
          />
          {reqSent ? (
            <BannerNotice
              tone="success"
              message="Your request has been sent to the admin team."
            />
          ) : null}
          {!isDelivered ? (
            <View style={{ flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.xs }}>
              <Chip
                label="Request Change"
                selected={reqType === 'MODIFY'}
                onPress={() => setReqType('MODIFY')}
              />
              <Chip
                label="Request Cancel"
                selected={reqType === 'CANCEL'}
                onPress={() => setReqType('CANCEL')}
              />
            </View>
          ) : null}
          <FormInput
            label={isDelivered ? 'Describe Complaint / Issue' : 'Reason for Request'}
            placeholder="Share details so the admin can assist quickly"
            multiline
            value={reqReason}
            onChangeText={setReqReason}
          />
          {reqType === 'MODIFY' ? (
            <FormInput
              label="Requested Changes (Optional)"
              placeholder="e.g. Change quantity to 4 jars or move to evening slot"
              value={reqChanges}
              onChangeText={setReqChanges}
            />
          ) : null}
          <PrimaryButton
            label={isDelivered ? 'Raise Complaint' : 'Submit Request to Admin'}
            icon="send-outline"
            loading={saving}
            onPress={handleSubmitRequest}
          />
        </Card>
      ) : null}

      <ConfirmDialog
        visible={cancelVisible}
        title="Cancel Booking?"
        message="This will cancel your pending booking request."
        confirmLabel="Yes, Cancel"
        danger
        loading={saving}
        onConfirm={handleCancelPending}
        onCancel={() => setCancelVisible(false)}
      />

      <ConfirmDialog
        visible={deleteVisible}
        title="Delete Pending Booking?"
        message="This permanently removes your pending booking."
        confirmLabel="Delete"
        danger
        loading={saving}
        onConfirm={handleDeletePending}
        onCancel={() => setDeleteVisible(false)}
      />
    </ScreenContainer>
  );
}
