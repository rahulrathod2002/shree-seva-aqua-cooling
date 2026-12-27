import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, router } from 'expo-router';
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
  ThemeToggleButton,
} from '@/components/ui/primitives';
import { APP_VERSION } from '@/constants/business';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import { getFriendlyAuthError, loginWithEmail } from '@/services/authService';
import { useAppConfigStore } from '@/stores/appConfigStore';
import { useAuthStore } from '@/stores/authStore';
import { emailLoginSchema } from '@/utils/validation';

type LoginForm = z.infer<typeof emailLoginSchema>;

export default function LoginScreen() {
  const { colors, isDark } = useAppTheme();
  const applySession = useAuthStore((s) => s.applySession);
  const authError = useAuthStore((s) => s.authError);
  const clearError = useAuthStore((s) => s.clearError);
  const business = useAppConfigStore((s) => s.settings);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPwd, setShowPwd] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(emailLoginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setErrorMsg(null);
    clearError();
    setSubmitting(true);
    try {
      const session = await loginWithEmail(values.email, values.password);
      applySession(session);
      if (session.role === 'admin') router.replace('/(admin)');
      else if (session.role === 'deliveryBoy') router.replace('/(delivery)');
      else router.replace('/(customer)');
    } catch (err) {
      setErrorMsg(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <ScreenContainer contentStyle={{ paddingTop: Spacing.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: Spacing.sm }}>
        <ThemeToggleButton />
      </View>

      <LinearGradient
        colors={isDark ? ['#0C3550', '#071E31'] : ['#0369A1', '#0EA5E9']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: Radius.xl,
          padding: Spacing.xl,
          alignItems: 'center',
          marginBottom: Spacing.lg,
        }}>
        <Image
          source={require('@/assets/images/brand/shree-emblem.png')}
          style={{
            width: 88,
            height: 88,
            borderRadius: 44,
            marginBottom: Spacing.md,
            backgroundColor: '#FFFFFF',
            borderWidth: 2,
            borderColor: 'rgba(255,255,255,0.7)',
          }}
          contentFit="contain"
        />
        <Text style={[Typography.title, { color: '#FFFFFF', textAlign: 'center' }]}>
          {business.businessName}
        </Text>
        <Text
          style={[
            Typography.caption,
            { color: 'rgba(255,255,255,0.88)', textAlign: 'center', marginTop: 4 },
          ]}>
          {business.tagline}
        </Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            marginTop: Spacing.sm,
            backgroundColor: 'rgba(255,255,255,0.16)',
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: Radius.pill,
          }}>
          <Ionicons name="location-outline" size={13} color="#FFFFFF" />
          <Text style={[Typography.micro, { color: '#FFFFFF' }]}>Omerga, Maharashtra</Text>
        </View>
      </LinearGradient>

      <Card>
        <Text style={[Typography.heading, { color: colors.text, marginBottom: 4 }]}>
          Sign In
        </Text>
        <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: Spacing.lg }]}>
          Customers & Administrators sign in with email and password.
        </Text>

        {errorMsg || authError ? (
          <BannerNotice tone="danger" message={errorMsg || authError || ''} />
        ) : null}

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormInput
              label="Email Address"
              placeholder="you@example.com"
              leftIcon="mail-outline"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.email?.message}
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

        <Link href="/(auth)/forgot-password" asChild>
          <Pressable style={{ alignSelf: 'flex-end', marginBottom: Spacing.lg }}>
            <Text style={[Typography.caption, { color: colors.primary, fontWeight: '700' }]}>
              Forgot Password?
            </Text>
          </Pressable>
        </Link>

        <PrimaryButton
          label="Sign In"
          icon="log-in-outline"
          onPress={onSubmit}
          loading={submitting}
        />

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            marginTop: Spacing.lg,
            gap: 6,
          }}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>New customer?</Text>
          <Link href="/(auth)/register" asChild>
            <Pressable>
              <Text style={[Typography.bodyStrong, { color: colors.primary }]}>Create Account</Text>
            </Pressable>
          </Link>
        </View>
      </Card>

      <View style={{ marginTop: Spacing.lg, gap: Spacing.sm }}>
        <PrimaryButton
          label="Delivery Partner Login (ID + Password)"
          variant="secondary"
          icon="bicycle-outline"
          onPress={() => router.push('/(auth)/delivery-login')}
        />
        <PrimaryButton
          label="About Our Water & Contact"
          variant="outline"
          icon="water-outline"
          onPress={() => router.push('/shared/contact')}
        />
      </View>

      <Text
        style={[
          Typography.micro,
          { color: colors.textMuted, textAlign: 'center', marginTop: Spacing.xl },
        ]}>
        v{APP_VERSION} · {business.address}
      </Text>
    </ScreenContainer>
  );
}
