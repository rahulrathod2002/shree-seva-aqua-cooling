import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, View } from 'react-native';

import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import type { BookingStatus } from '@/types/models';

const STEPS = [
  { key: 'PENDING', label: 'Booked', icon: 'receipt-outline' as const },
  { key: 'CONFIRMED', label: 'Confirmed', icon: 'checkmark-circle-outline' as const },
  { key: 'OUT_FOR_DELIVERY', label: 'On Way', icon: 'bicycle-outline' as const },
  { key: 'DELIVERED', label: 'Delivered', icon: 'water-outline' as const },
] as const;

function getActiveStepIndex(status: BookingStatus): number {
  switch (status) {
    case 'PENDING':
      return 0;
    case 'CONFIRMED':
    case 'ASSIGNED':
      return 1;
    case 'OUT_FOR_DELIVERY':
      return 2;
    case 'DELIVERED':
      return 3;
    default:
      return -1;
  }
}

export function BookingTimeline({ status }: { status: BookingStatus }) {
  const { colors } = useAppTheme();

  if (status === 'CANCELLED' || status === 'REJECTED') {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: Spacing.sm,
          backgroundColor: colors.dangerBg,
          borderRadius: Radius.md,
          padding: Spacing.md,
          marginTop: Spacing.md,
        }}>
        <Ionicons name="close-circle" size={20} color={colors.danger} />
        <Text style={[Typography.bodyStrong, { color: colors.danger }]}>
          {status === 'REJECTED' ? 'This booking was rejected' : 'This booking was cancelled'}
        </Text>
      </View>
    );
  }

  const activeIdx = getActiveStepIndex(status);

  return (
    <View style={{ marginTop: Spacing.lg, paddingTop: Spacing.md, borderTopWidth: 1, borderTopColor: colors.divider }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {STEPS.map((step, idx) => {
          const completed = idx < activeIdx || status === 'DELIVERED';
          const current = idx === activeIdx && status !== 'DELIVERED';
          const dotBg = completed
            ? colors.success
            : current
              ? colors.primary
              : colors.surfaceMuted;
          const dotColor = completed || current ? '#FFFFFF' : colors.textMuted;
          const labelColor = completed
            ? colors.success
            : current
              ? colors.primary
              : colors.textMuted;

          return (
            <React.Fragment key={step.key}>
              <View style={{ alignItems: 'center', width: 62 }}>
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: dotBg,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: current ? 2 : 1,
                    borderColor: completed
                      ? colors.success
                      : current
                        ? colors.primaryLight
                        : colors.border,
                  }}>
                  <Ionicons
                    name={completed ? 'checkmark' : step.icon}
                    size={16}
                    color={dotColor}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    Typography.micro,
                    { color: labelColor, marginTop: 6, fontWeight: current || completed ? '700' : '500' },
                  ]}>
                  {step.label}
                </Text>
              </View>
              {idx < STEPS.length - 1 ? (
                <View
                  style={{
                    flex: 1,
                    height: 2,
                    marginBottom: 18,
                    backgroundColor: idx < activeIdx ? colors.success : colors.divider,
                  }}
                />
              ) : null}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}
