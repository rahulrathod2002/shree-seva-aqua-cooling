import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';

import {
  Card,
  Chip,
  FormInput,
  PrimaryButton,
  ScreenContainer,
} from '@/components/ui/primitives';
import { DEFAULT_SLOT_CAPACITY } from '@/constants/business';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getAvailability, saveAvailability } from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type { AvailabilityStatus } from '@/types/models';
import { toDateKey } from '@/utils/date';

const STATUSES: AvailabilityStatus[] = ['AVAILABLE', 'LIMITED', 'FULL', 'CLOSED'];

export default function AdminAvailabilityScreen() {
  const { colors } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);

  const [dateKey, setDateKey] = useState(toDateKey());
  const [status, setStatus] = useState<AvailabilityStatus>('AVAILABLE');
  const [morningCap, setMorningCap] = useState(String(DEFAULT_SLOT_CAPACITY.MORNING));
  const [afternoonCap, setAfternoonCap] = useState(String(DEFAULT_SLOT_CAPACITY.AFTERNOON));
  const [eveningCap, setEveningCap] = useState(String(DEFAULT_SLOT_CAPACITY.EVENING));
  const [booked, setBooked] = useState({ MORNING: 0, AFTERNOON: 0, EVENING: 0 });
  const [urgentAvail, setUrgentAvail] = useState(true);
  const [regularAvail, setRegularAvail] = useState(true);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (dk: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dk)) return;
    const a = await getAvailability(dk);
    setStatus(a.status);
    setMorningCap(String(a.maxBookingsPerSlot.MORNING));
    setAfternoonCap(String(a.maxBookingsPerSlot.AFTERNOON));
    setEveningCap(String(a.maxBookingsPerSlot.EVENING));
    setBooked(a.bookedPerSlot);
    setUrgentAvail(a.urgentAvailable);
    setRegularAvail(a.regularAvailable);
    setNote(a.note || '');
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load(dateKey);
    }, 0);
    return () => clearTimeout(timer);
  }, [dateKey, load]);

  const handleSave = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      Alert.alert('Invalid Date', 'Use YYYY-MM-DD format.');
      return;
    }
    setSaving(true);
    try {
      await saveAvailability(
        {
          date: dateKey,
          status,
          maxBookingsPerSlot: {
            MORNING: Math.max(0, Number.parseInt(morningCap, 10) || 0),
            AFTERNOON: Math.max(0, Number.parseInt(afternoonCap, 10) || 0),
            EVENING: Math.max(0, Number.parseInt(eveningCap, 10) || 0),
          },
          bookedPerSlot: booked,
          urgentAvailable: urgentAvail,
          regularAvailable: regularAvail,
          note: note.trim() || undefined,
          updatedAt: Date.now(),
        },
        { uid: profile?.uid || 'admin', name: profile?.name || 'Admin' },
      );
      Alert.alert('Saved', `Availability updated for ${dateKey}.`);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to save.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Card>
        <FormInput
          label="Date (YYYY-MM-DD)"
          value={dateKey}
          onChangeText={setDateKey}
          leftIcon="calendar-outline"
        />

        <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: 6 }]}>
          Daily Status
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md }}>
          {STATUSES.map((s) => (
            <Chip key={s} label={s} selected={status === s} onPress={() => setStatus(s)} />
          ))}
        </View>

        <FormInput
          label={`Morning Slot Max Capacity (Booked: ${booked.MORNING})`}
          keyboardType="number-pad"
          value={morningCap}
          onChangeText={setMorningCap}
        />
        <FormInput
          label={`Afternoon Slot Max Capacity (Booked: ${booked.AFTERNOON})`}
          keyboardType="number-pad"
          value={afternoonCap}
          onChangeText={setAfternoonCap}
        />
        <FormInput
          label={`Evening Slot Max Capacity (Booked: ${booked.EVENING})`}
          keyboardType="number-pad"
          value={eveningCap}
          onChangeText={setEveningCap}
        />

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginVertical: Spacing.sm,
          }}>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>Regular Route Available</Text>
          <Switch value={regularAvail} onValueChange={setRegularAvail} />
        </View>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: Spacing.md,
          }}>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>Urgent Delivery Available</Text>
          <Switch value={urgentAvail} onValueChange={setUrgentAvail} />
        </View>

        <FormInput
          label="Public Note / Holiday Reason (Optional)"
          multiline
          value={note}
          onChangeText={setNote}
        />

        <PrimaryButton
          label="Save Daily Availability"
          icon="save-outline"
          loading={saving}
          onPress={handleSave}
        />
      </Card>
    </ScreenContainer>
  );
}
