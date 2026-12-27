import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Linking, Text, View } from 'react-native';

import {
  BannerNotice,
  Card,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui/primitives';
import { APP_VERSION } from '@/constants/business';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { formatINR } from '@/utils/money';

export default function ContactScreen() {
  const { colors } = useAppTheme();
  const settings = useAppConfigStore((s) => s.settings);

  const callBusiness = () => Linking.openURL(`tel:${settings.phone.replace(/\s+/g, '')}`);
  const openWhatsApp = () =>
    Linking.openURL(`https://wa.me/${settings.whatsappPhone.replace(/[^\d]/g, '')}`);

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Card style={{ marginBottom: Spacing.md }}>
        <Text style={[Typography.title, { color: colors.primary }]}>{settings.businessName}</Text>
        <Text style={[Typography.body, { color: colors.textSecondary, marginTop: 4 }]}>
          {settings.tagline}
        </Text>

        <View style={{ gap: Spacing.md, marginTop: Spacing.lg }}>
          <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' }}>
            <Ionicons name="location-outline" size={20} color={colors.primary} />
            <Text style={[Typography.body, { color: colors.text, flex: 1 }]}>
              {settings.address}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' }}>
            <Ionicons name="time-outline" size={20} color={colors.primary} />
            <Text style={[Typography.body, { color: colors.text }]}>{settings.openingHours}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' }}>
            <Ionicons name="call-outline" size={20} color={colors.primary} />
            <Text style={[Typography.body, { color: colors.text }]}>{settings.phone}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' }}>
            <Ionicons name="mail-outline" size={20} color={colors.primary} />
            <Text style={[Typography.body, { color: colors.text }]}>{settings.email}</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.lg }}>
          <PrimaryButton
            label="Call Now"
            icon="call"
            onPress={callBusiness}
            style={{ flex: 1 }}
            size="sm"
          />
          <PrimaryButton
            label="WhatsApp"
            variant="success"
            icon="logo-whatsapp"
            onPress={openWhatsApp}
            style={{ flex: 1 }}
            size="sm"
          />
        </View>
      </Card>

      <SectionHeader title="Current Delivery Charges" />
      <Card style={{ gap: Spacing.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>Water Jar Price</Text>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            {formatINR(settings.pricing.jarPricePaise)} / jar
          </Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>
            Regular Route Delivery
          </Text>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            {formatINR(settings.pricing.regularDeliveryChargePaise)} / jar
          </Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>
            Urgent Delivery (within {settings.pricing.urgentRadiusKm} km)
          </Text>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>
            {formatINR(settings.pricing.urgentDeliveryChargePaise)} / jar
          </Text>
        </View>
        {settings.pricing.extraChargeNote ? (
          <Text style={[Typography.micro, { color: colors.textMuted, marginTop: 4 }]}>
            {settings.pricing.extraChargeNote}
          </Text>
        ) : null}
      </Card>

      <SectionHeader title="Our Water Treatment Process" />
      <BannerNotice
        tone="info"
        message="TDS control is active (separate from ozonation; ozonation does not reduce TDS). Both Ozone Treatment and UV Purification are upcoming features."
      />
      <View style={{ gap: Spacing.sm }}>
        {settings.purifierFeatures.map((feat) => {
          const isUpcoming = feat.status === 'UPCOMING';
          return (
            <Card key={feat.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={[Typography.bodyStrong, { color: colors.text }]}>{feat.title}</Text>
                <View
                  style={{
                    backgroundColor: isUpcoming ? colors.warningBg : colors.successBg,
                    paddingHorizontal: 10,
                    paddingVertical: 3,
                    borderRadius: Radius.pill,
                  }}>
                  <Text
                    style={[
                      Typography.micro,
                      { color: isUpcoming ? colors.warning : colors.success },
                    ]}>
                    {isUpcoming ? 'Upcoming Feature' : 'Active'}
                  </Text>
                </View>
              </View>
              <Text style={[Typography.caption, { color: colors.textSecondary, lineHeight: 18 }]}>
                {feat.description}
              </Text>
            </Card>
          );
        })}
      </View>

      <SectionHeader title="Services Offered" />
      <Card>
        {[
          'Regular Drinking Water Jar Bookings',
          'Urgent Water Delivery',
          'Weddings, Birthdays & Function Water Supply',
          'Festival & Religious Gathering Supply',
          'Bulk & Scheduled Deliveries',
        ].map((svc) => (
          <View
            key={svc}
            style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 5 }}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <Text style={[Typography.body, { color: colors.text }]}>{svc}</Text>
          </View>
        ))}
      </Card>

      <Text
        style={[
          Typography.micro,
          { color: colors.textMuted, textAlign: 'center', marginTop: Spacing.xl },
        ]}>
        Shree Seva Aqua Cooling · App v{APP_VERSION}
      </Text>
    </ScreenContainer>
  );
}
