import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, Text } from 'react-native';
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
import { getFriendlyAuthError, registerCustomer } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { customerRegisterSchema } from '@/utils/validation';

type RegisterForm = z.infer<typeof customerRegisterSchema>;

export default function RegisterScreen() {
  const { colors } = useAppTheme();
  const applySession = useAuthStore((s) => s.applySession);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPwd, setShowPwd] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(customerRegisterSchema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      address: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const session = await registerCustomer({
        name: values.name,
        phone: values.phone,
        email: values.email,
        address: values.address,
        password: values.password,
      });
      applySession(session);
      router.replace('/(customer)');
    } catch (err) {
      setErrorMsg(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <BannerNotice
        tone="info"
        title="Secure Customer Registration"
        message="Use your email for login and password recovery (free-tier Firebase Auth). Your phone number is saved for delivery coordination."
      />

      <Card>
        {errorMsg ? <BannerNotice tone="danger" message={errorMsg} /> : null}

        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Full Name *"
              placeholder="e.g. Rajesh Patil"
              leftIcon="person-outline"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.name?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="phone"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Mobile Number *"
              placeholder="10-digit mobile number"
              leftIcon="call-outline"
              keyboardType="phone-pad"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.phone?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Email Address *"
              placeholder="you@example.com"
              leftIcon="mail-outline"
              autoCapitalize="none"
              keyboardType="email-address"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.email?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="address"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Delivery Address *"
              placeholder="House/Shop No., Street, Landmark, Omerga"
              leftIcon="home-outline"
              multiline
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.address?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Password *"
              placeholder="Minimum 8 characters"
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

        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Confirm Password *"
              placeholder="Re-enter password"
              leftIcon="shield-checkmark-outline"
              secureTextEntry={!showPwd}
              autoCapitalize="none"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.confirmPassword?.message}
            />
          )}
        />

        <PrimaryButton
          label="Create Customer Account"
          icon="person-add-outline"
          onPress={onSubmit}
          loading={submitting}
          style={{ marginTop: Spacing.sm }}
        />

        <Text
          style={[
            Typography.micro,
            { color: colors.textMuted, textAlign: 'center', marginTop: Spacing.md },
          ]}>
          Admin and delivery accounts are provisioned securely by the business owner.
        </Text>
      </Card>
    </ScreenContainer>
  );
}
