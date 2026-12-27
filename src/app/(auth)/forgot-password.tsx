import { zodResolver } from '@hookform/resolvers/zod';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Text } from 'react-native';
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
import { getFriendlyAuthError, requestPasswordReset } from '@/services/authService';
import { forgotPasswordSchema } from '@/utils/validation';

type ForgotForm = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordScreen() {
  const { colors } = useAppTheme();
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setErrorMsg(null);
    setSent(false);
    setSubmitting(true);
    try {
      await requestPasswordReset(values.email);
      setSent(true);
    } catch (err) {
      setErrorMsg(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <ScreenContainer edges={['bottom']} contentStyle={{ paddingTop: Spacing.lg }}>
      <Card>
        <Text style={[Typography.heading, { color: colors.text, marginBottom: 4 }]}>
          Reset Your Password
        </Text>
        <Text
          style={[Typography.body, { color: colors.textSecondary, marginBottom: Spacing.lg }]}>
          Enter your registered email address and Firebase will send a secure password reset link.
        </Text>

        {sent ? (
          <BannerNotice
            tone="success"
            title="Reset Link Sent"
            message="Please check your email inbox (and spam folder) to choose a new password."
          />
        ) : null}
        {errorMsg ? <BannerNotice tone="danger" message={errorMsg} /> : null}

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Registered Email Address"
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

        <PrimaryButton
          label="Send Reset Email"
          icon="send-outline"
          onPress={onSubmit}
          loading={submitting}
        />
      </Card>
    </ScreenContainer>
  );
}
