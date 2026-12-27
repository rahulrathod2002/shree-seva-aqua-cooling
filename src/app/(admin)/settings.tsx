import React, { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';

import { Card, FormInput, PrimaryButton, ScreenContainer } from '@/components/ui/primitives';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { saveBusinessSettings } from '@/services/firestoreRepo';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { useAuthStore } from '@/stores/authStore';

export default function AdminBusinessSettingsScreen() {
  const { colors } = useAppTheme();
  const settings = useAppConfigStore((s) => s.settings);
  const setLocalSettings = useAppConfigStore((s) => s.setLocalSettings);
  const profile = useAuthStore((s) => s.profile);

  const [businessName, setBusinessName] = useState(settings.businessName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [whatsappPhone, setWhatsappPhone] = useState(settings.whatsappPhone);
  const [email, setEmail] = useState(settings.email);
  const [openingHours, setOpeningHours] = useState(settings.openingHours);
  const [promo, setPromo] = useState(settings.promotionalMessage);
  const [holidayNotice, setHolidayNotice] = useState(settings.holidayNotice || '');
  const [githubRepo, setGithubRepo] = useState(settings.githubRepo);
  const [serviceAvailable, setServiceAvailable] = useState(settings.serviceAvailable);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await saveBusinessSettings(
        {
          ...settings,
          businessName: businessName.trim(),
          tagline: tagline.trim(),
          address: address.trim(),
          phone: phone.trim(),
          whatsappPhone: whatsappPhone.trim(),
          email: email.trim(),
          openingHours: openingHours.trim(),
          promotionalMessage: promo.trim(),
          holidayNotice: holidayNotice.trim(),
          githubRepo: githubRepo.trim(),
          serviceAvailable,
        },
        { uid: profile?.uid || 'admin', name: profile?.name || 'Admin' },
      );
      await setLocalSettings(updated);
      Alert.alert('Settings Updated', 'Business information saved successfully.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Card>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: Spacing.md,
          }}>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            Service Accepting Bookings
          </Text>
          <Switch value={serviceAvailable} onValueChange={setServiceAvailable} />
        </View>
        <FormInput label="Business Name" value={businessName} onChangeText={setBusinessName} />
        <FormInput label="Tagline" value={tagline} onChangeText={setTagline} />
        <FormInput label="Address" multiline value={address} onChangeText={setAddress} />
        <FormInput label="Phone Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <FormInput label="WhatsApp Number (with country code)" value={whatsappPhone} onChangeText={setWhatsappPhone} />
        <FormInput label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" />
        <FormInput label="Opening Hours" value={openingHours} onChangeText={setOpeningHours} />
        <FormInput label="Promotional Message" multiline value={promo} onChangeText={setPromo} />
        <FormInput label="Holiday / Closure Notice" multiline value={holidayNotice} onChangeText={setHolidayNotice} />
        <FormInput
          label="GitHub Repo (owner/repo for APK Updates)"
          value={githubRepo}
          onChangeText={setGithubRepo}
          autoCapitalize="none"
        />
        <PrimaryButton
          label="Save Business Settings"
          icon="save-outline"
          loading={saving}
          onPress={handleSave}
        />
      </Card>
    </ScreenContainer>
  );
}
