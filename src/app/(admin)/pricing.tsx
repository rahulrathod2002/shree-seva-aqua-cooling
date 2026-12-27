import React, { useState } from 'react';
import { Alert } from 'react-native';

import {
  BannerNotice,
  Card,
  FormInput,
  PrimaryButton,
  ScreenContainer,
} from '@/components/ui/primitives';
import { Spacing } from '@/constants/theme';
import { saveBusinessSettings } from '@/services/firestoreRepo';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { useAuthStore } from '@/stores/authStore';
import { paiseToRupees, rupeesToPaise } from '@/utils/money';

export default function AdminPricingScreen() {
  const settings = useAppConfigStore((s) => s.settings);
  const setLocalSettings = useAppConfigStore((s) => s.setLocalSettings);
  const profile = useAuthStore((s) => s.profile);

  const [jarPrice, setJarPrice] = useState(String(paiseToRupees(settings.pricing.jarPricePaise)));
  const [regularCharge, setRegularCharge] = useState(
    String(paiseToRupees(settings.pricing.regularDeliveryChargePaise)),
  );
  const [urgentCharge, setUrgentCharge] = useState(
    String(paiseToRupees(settings.pricing.urgentDeliveryChargePaise)),
  );
  const [urgentRadius, setUrgentRadius] = useState(String(settings.pricing.urgentRadiusKm));
  const [bulkMinJars, setBulkMinJars] = useState(String(settings.pricing.bulkMinJars));
  const [bulkDiscount, setBulkDiscount] = useState(
    String(paiseToRupees(settings.pricing.bulkDiscountPerJarPaise)),
  );
  const [extraNote, setExtraNote] = useState(settings.pricing.extraChargeNote || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const jp = rupeesToPaise(Number.parseFloat(jarPrice) || 0);
    if (jp < 100) {
      Alert.alert('Invalid Jar Price', 'Jar selling price must be at least ₹1.');
      return;
    }
    setSaving(true);
    try {
      const updated = await saveBusinessSettings(
        {
          ...settings,
          pricing: {
            jarPricePaise: jp,
            regularDeliveryChargePaise: rupeesToPaise(Number.parseFloat(regularCharge) || 0),
            urgentDeliveryChargePaise: rupeesToPaise(Number.parseFloat(urgentCharge) || 0),
            urgentRadiusKm: Math.max(0.5, Number.parseFloat(urgentRadius) || 1.5),
            bulkMinJars: Math.max(1, Number.parseInt(bulkMinJars, 10) || 20),
            bulkDiscountPerJarPaise: rupeesToPaise(Number.parseFloat(bulkDiscount) || 0),
            extraChargeNote: extraNote.trim(),
          },
        },
        { uid: profile?.uid || 'admin', name: profile?.name || 'Admin' },
      );
      await setLocalSettings(updated);
      Alert.alert('Pricing Saved', 'All customer bookings now use the updated rates.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to save pricing.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <BannerNotice
        tone="info"
        message="Water jar selling price and delivery charges are stored centrally in Firestore. Existing bookings retain their price snapshot."
      />
      <Card>
        <FormInput
          label="Water Jar Selling Price (₹ per jar) *"
          keyboardType="decimal-pad"
          value={jarPrice}
          onChangeText={setJarPrice}
        />
        <FormInput
          label="Regular Route Delivery Charge (₹ per jar)"
          keyboardType="decimal-pad"
          value={regularCharge}
          onChangeText={setRegularCharge}
        />
        <FormInput
          label="Urgent Delivery Charge (₹ per jar)"
          keyboardType="decimal-pad"
          value={urgentCharge}
          onChangeText={setUrgentCharge}
        />
        <FormInput
          label="Urgent Delivery Radius (km)"
          keyboardType="decimal-pad"
          value={urgentRadius}
          onChangeText={setUrgentRadius}
        />
        <FormInput
          label="Bulk Order Minimum Jars"
          keyboardType="number-pad"
          value={bulkMinJars}
          onChangeText={(t) => setBulkMinJars(t.replace(/[^\d]/g, ''))}
        />
        <FormInput
          label="Bulk Discount (₹ off per jar)"
          keyboardType="decimal-pad"
          value={bulkDiscount}
          onChangeText={setBulkDiscount}
        />
        <FormInput
          label="Extra Charges / Radius Policy Note"
          multiline
          value={extraNote}
          onChangeText={setExtraNote}
        />
        <PrimaryButton
          label="Save Pricing Configuration"
          icon="save-outline"
          loading={saving}
          onPress={handleSave}
        />
      </Card>
    </ScreenContainer>
  );
}
