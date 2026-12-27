import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, Text, View } from 'react-native';
import type { z } from 'zod';

import {
  BannerNotice,
  Card,
  FormInput,
  PrimaryButton,
  ScreenContainer,
} from '@/components/ui/primitives';
import { Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getFriendlyAuthError, loginDeliveryBoyWithCode } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { deliveryBoyLoginSchema } from '@/utils/validation';

type DeliveryLoginForm = z.infer<typeof deliveryBoyLoginSchema>;

export default function DeliveryLoginScreen() {
  const { colors } = useAppTheme();
  const applySession = useAuthStore((s) => s.applySession);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPwd, setShowPwd] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<DeliveryLoginForm>({
    resolver: zodResolver(deliveryBoyLoginSchema),
    defaultValues: { code: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const session = await loginDeliveryBoyWithCode(values.code, values.password);
      applySession(session);
      router.replace('/(delivery)');
    } catch (err) {
      setErrorMsg(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Card>
        <View style={{ alignItems: 'center', marginBottom: Spacing.lg }}>
          <View
            style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              backgroundColor: colors.primaryContainer,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: Spacing.sm,
            }}>
            <Ionicons name="bicycle-outline" size={30} color={colors.primary} />
          </View>
          <Text style={[Typography.heading, { color: colors.text }]}>Delivery Partner Access</Text>
          <Text
            style={[Typography.caption, { color: colors.textSecondary, textAlign: 'center', marginTop: 4 }]}>
            Sign in with the Delivery Boy ID and password provided by the admin.
          </Text>
        </View>

        {errorMsg ? <BannerNotice tone="danger" message={errorMsg} /> : null}

        <Controller
          control={control}
          name="code"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Delivery Boy ID"
              placeholder="e.g. DB001"
              leftIcon="id-card-outline"
              autoCapitalize="characters"
              value={value}
              onBlur={onBlur}
              onChangeText={(t) => onChange(t.toUpperCase())}
              error={errors.code?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Password"
              placeholder="Enter your password"
              leftIcon="lock-closed-outline"
              secureTextEntry={!showPwd}
              autoCapitalize="none"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.password?.message}
              rightSlot={
                <Pressable onPress={() => setShowPwd((p) => !p)} hitSlop={8}>
                  <Ionicons
                    name={showPwd ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textMuted}
                  />
                </Pressable>
              }
            />
          )}
        />

        <PrimaryButton
          label="Sign In as Delivery Partner"
          icon="log-in-outline"
          onPress={onSubmit}
          loading={submitting}
        />
      </Card>
    </ScreenContainer>
  );
}
