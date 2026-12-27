import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, Text, View } from 'react-native';

import {
  BannerNotice,
  Card,
  EmptyState,
  FormInput,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SkeletonCard,
} from '@/components/ui/primitives';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import {
  getFriendlyAuthError,
  requestPasswordReset,
} from '@/services/authService';
import {
  adminCreateDeliveryBoy,
  adminToggleDeliveryBoyActive,
  getDeliveryBoysList,
} from '@/services/firestoreRepo';
import { useAuthStore } from '@/stores/authStore';
import type { DeliveryBoyRecord } from '@/types/models';

export default function AdminDeliveryBoysScreen() {
  const { colors } = useAppTheme();
  const profile = useAuthStore((s) => s.profile);
  const actor = { uid: profile?.uid || 'admin', name: profile?.name || 'Admin' };

  const [partners, setPartners] = useState<DeliveryBoyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await getDeliveryBoysList();
      setPartners(list);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    setErrorMsg(null);
    if (code.trim().length < 3 || name.trim().length < 2 || phone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Enter valid ID (e.g. DB001), name, and 10-digit phone number.');
      return;
    }
    if (!email.includes('@') || password.length < 8) {
      setErrorMsg('Enter a valid login email and initial password (min 8 chars).');
      return;
    }
    setBusy(true);
    try {
      await adminCreateDeliveryBoy({ code, name, phone, email, password }, actor);
      Alert.alert(
        'Delivery Partner Created!',
        `ID: ${code.trim().toUpperCase()}\nShare this ID and the initial password securely with ${name.trim()}.`,
      );
      setCode('');
      setName('');
      setPhone('');
      setEmail('');
      setPassword('');
      setShowForm(false);
      await load();
    } catch (err) {
      setErrorMsg(getFriendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer
      contentStyle={{ paddingTop: Spacing.md }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          tintColor={colors.primary}
        />
      }>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: Spacing.md,
        }}>
        <Text style={[Typography.title, { color: colors.text }]}>Delivery Partners</Text>
        <PrimaryButton
          label={showForm ? 'Close' : '+ Add Partner'}
          size="sm"
          variant={showForm ? 'secondary' : 'primary'}
          onPress={() => setShowForm((v) => !v)}
        />
      </View>

      {showForm ? (
        <Card style={{ marginBottom: Spacing.md }}>
          <Text style={[Typography.heading, { color: colors.text, marginBottom: 4 }]}>
            Create Delivery Boy Account
          </Text>
          <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: Spacing.md }]}>
            Creates a real Firebase Auth account using a secondary session so you stay logged in.
            No plaintext passwords are ever stored in Firestore.
          </Text>
          {errorMsg ? <BannerNotice tone="danger" message={errorMsg} /> : null}
          <FormInput
            label="Unique Delivery Boy ID *"
            placeholder="e.g. DB001"
            autoCapitalize="characters"
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
          />
          <FormInput label="Full Name *" placeholder="e.g. Mahesh Pawar" value={name} onChangeText={setName} />
          <FormInput
            label="Phone Number *"
            placeholder="10-digit mobile"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
          <FormInput
            label="Login Email (for Firebase Auth & password reset) *"
            placeholder="mahesh@shreesevaaqua.in"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <FormInput
            label="Initial Password (min 8 chars) *"
            placeholder="Temporary password"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <PrimaryButton
            label="Create Account"
            icon="person-add-outline"
            loading={busy}
            onPress={handleCreate}
          />
        </Card>
      ) : null}

      <SectionHeader title={`Team (${partners.length})`} />
      {loading ? (
        <>
          <SkeletonCard height={100} />
          <SkeletonCard height={100} />
        </>
      ) : partners.length === 0 ? (
        <EmptyState
          icon="bicycle-outline"
          title="No Delivery Partners Yet"
          message="Tap '+ Add Partner' to create a Delivery Boy ID and credentials."
        />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {partners.map((p) => (
            <Card key={p.uid} style={{ padding: Spacing.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View>
                  <Text style={[Typography.micro, { color: colors.primary, fontWeight: '800' }]}>
                    {p.code}
                  </Text>
                  <Text style={[Typography.bodyStrong, { color: colors.text }]}>{p.name}</Text>
                  <Text style={[Typography.caption, { color: colors.textSecondary }]}>
                    {p.phone} · {p.email}
                  </Text>
                </View>
                <View
                  style={{
                    backgroundColor: p.active ? colors.successBg : colors.dangerBg,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: Radius.pill,
                  }}>
                  <Text
                    style={[
                      Typography.micro,
                      { color: p.active ? colors.success : colors.danger },
                    ]}>
                    {p.active ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>

              <Text style={[Typography.micro, { color: colors.textMuted, marginTop: Spacing.sm }]}>
                {p.totalDeliveries} completed deliveries · {p.totalJarsDelivered} jars delivered
              </Text>

              <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm }}>
                <PrimaryButton
                  label="Reset Password"
                  variant="secondary"
                  size="sm"
                  style={{ flex: 1 }}
                  onPress={async () => {
                    await requestPasswordReset(p.email);
                    Alert.alert('Email Sent', `Reset link sent to ${p.email}.`);
                  }}
                />
                <PrimaryButton
                  label={p.active ? 'Deactivate' : 'Activate'}
                  variant={p.active ? 'outline' : 'success'}
                  size="sm"
                  style={{ flex: 1 }}
                  onPress={async () => {
                    await adminToggleDeliveryBoyActive(p, !p.active, actor);
                    await load();
                  }}
                />
              </View>
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}
