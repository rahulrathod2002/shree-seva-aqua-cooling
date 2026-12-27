import React from 'react';
import { Text, View } from 'react-native';

import type { AppColors } from '@/constants/theme';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import type { AvailabilityStatus, BookingStatus } from '@/types/models';

export function getBookingAccentColor(status: BookingStatus, colors: AppColors): string {
  switch (status) {
    case 'DELIVERED':
      return colors.success;
    case 'CONFIRMED':
    case 'ASSIGNED':
      return colors.info;
    case 'OUT_FOR_DELIVERY':
      return colors.purple;
    case 'PENDING':
      return colors.warning;
    default:
      return colors.danger;
  }
}

const BOOKING_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  REJECTED: 'Rejected',
  ASSIGNED: 'Assigned',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const { colors } = useAppTheme();
  const tone =
    status === 'DELIVERED'
      ? { bg: colors.successBg, fg: colors.success }
      : status === 'CONFIRMED' || status === 'ASSIGNED'
        ? { bg: colors.infoBg, fg: colors.info }
        : status === 'OUT_FOR_DELIVERY'
          ? { bg: colors.purpleBg, fg: colors.purple }
          : status === 'PENDING'
            ? { bg: colors.warningBg, fg: colors.warning }
            : { bg: colors.dangerBg, fg: colors.danger };

  return (
    <View
      style={{
        backgroundColor: tone.bg,
        paddingHorizontal: Spacing.sm + 2,
        paddingVertical: 4,
        borderRadius: Radius.pill,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
      }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tone.fg }} />
      <Text style={[Typography.micro, { color: tone.fg }]}>{BOOKING_LABELS[status]}</Text>
    </View>
  );
}

const AVAIL_LABELS: Record<AvailabilityStatus, string> = {
  AVAILABLE: 'Available',
  LIMITED: 'Limited Availability',
  FULL: 'Fully Booked',
  CLOSED: 'Temporarily Closed',
};

export function AvailabilityBadge({ status }: { status: AvailabilityStatus }) {
  const { colors } = useAppTheme();
  const tone =
    status === 'AVAILABLE'
      ? { bg: colors.successBg, fg: colors.success }
      : status === 'LIMITED'
        ? { bg: colors.warningBg, fg: colors.warning }
        : { bg: colors.dangerBg, fg: colors.danger };

  return (
    <View
      style={{
        backgroundColor: tone.bg,
        paddingHorizontal: Spacing.sm + 2,
        paddingVertical: 4,
        borderRadius: Radius.pill,
        alignSelf: 'flex-start',
      }}>
      <Text style={[Typography.micro, { color: tone.fg }]}>{AVAIL_LABELS[status]}</Text>
    </View>
  );
}
