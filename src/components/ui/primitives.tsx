import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { cardShadow, Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';

export function ScreenContainer({
  children,
  scroll = true,
  edges = ['top'],
  contentStyle,
  refreshControl,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  contentStyle?: ViewStyle;
  refreshControl?: React.ReactElement;
}) {
  const { colors } = useAppTheme();
  return (
    <SafeAreaView
      edges={edges}
      style={[styles.safe, { backgroundColor: colors.background }]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl as never}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Card({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
}) {
  const { colors } = useAppTheme();
  const baseStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...cardShadow(colors.shadow),
  };

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          if (Platform.OS !== 'web') {
            Haptics.selectionAsync().catch(() => {});
          }
          onPress();
        }}
        style={({ pressed }) => [baseStyle, style, pressed && { opacity: 0.88 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[baseStyle, style]}>{children}</View>;
}

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  icon,
  style,
  size = 'md',
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'success';
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
  size?: 'sm' | 'md' | 'lg';
}) {
  const { colors } = useAppTheme();
  const isDisabled = disabled || loading;

  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'secondary'
        ? colors.primaryContainer
        : variant === 'danger'
          ? colors.danger
          : variant === 'success'
            ? colors.success
            : 'transparent';

  const fg =
    variant === 'primary' || variant === 'danger' || variant === 'success'
      ? '#FFFFFF'
      : colors.primary;

  const borderColor = variant === 'outline' ? colors.primary : 'transparent';
  const height = size === 'sm' ? 40 : size === 'lg' ? 54 : 48;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      onPress={() => {
        if (Platform.OS !== 'web') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        onPress();
      }}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          borderRadius: Radius.md,
          minHeight: height,
          paddingHorizontal: Spacing.lg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: Spacing.sm,
          opacity: isDisabled ? 0.55 : pressed ? 0.86 : 1,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 16 : 19} color={fg} /> : null}
          <Text
            style={{
              color: fg,
              fontSize: size === 'sm' ? 13 : 15,
              fontWeight: '700',
            }}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function FormInput({
  label,
  error,
  leftIcon,
  rightSlot,
  containerStyle,
  ...props
}: TextInputProps & {
  label: string;
  error?: string;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  rightSlot?: React.ReactNode;
  containerStyle?: ViewStyle;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[{ marginBottom: Spacing.md }, containerStyle]}>
      <Text style={[Typography.caption, { color: colors.textSecondary, marginBottom: 6 }]}>
        {label}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: props.multiline ? 'flex-start' : 'center',
          backgroundColor: colors.inputBg,
          borderWidth: 1,
          borderColor: error ? colors.danger : colors.border,
          borderRadius: Radius.md,
          paddingHorizontal: Spacing.md,
          minHeight: props.multiline ? 88 : 48,
          paddingVertical: props.multiline ? Spacing.sm : 0,
          gap: Spacing.sm,
        }}>
        {leftIcon ? (
          <Ionicons
            name={leftIcon}
            size={18}
            color={error ? colors.danger : colors.textMuted}
            style={props.multiline ? { marginTop: 4 } : undefined}
          />
        ) : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[
            {
              flex: 1,
              color: colors.text,
              fontSize: 15,
              paddingVertical: Platform.OS === 'ios' ? 12 : 8,
              textAlignVertical: props.multiline ? 'top' : 'center',
            },
            props.style,
          ]}
          {...props}
        />
        {rightSlot}
      </View>
      {error ? (
        <Text style={[Typography.micro, { color: colors.danger, marginTop: 4 }]}>{error}</Text>
      ) : null}
    </View>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: Spacing.sm,
        marginTop: Spacing.md,
      }}>
      <Text style={[Typography.heading, { color: colors.text }]}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
          <Text style={[Typography.bodyStrong, { color: colors.primary }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon = 'water-outline',
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: Spacing.xxxl,
        paddingHorizontal: Spacing.xl,
      }}>
      <View
        style={{
          width: 68,
          height: 68,
          borderRadius: 34,
          backgroundColor: colors.primaryContainer,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: Spacing.md,
        }}>
        <Ionicons name={icon} size={32} color={colors.primary} />
      </View>
      <Text style={[Typography.heading, { color: colors.text, textAlign: 'center' }]}>{title}</Text>
      <Text
        style={[
          Typography.body,
          { color: colors.textSecondary, textAlign: 'center', marginTop: 6 },
        ]}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <PrimaryButton
          label={actionLabel}
          onPress={onAction}
          style={{ marginTop: Spacing.lg, minWidth: 160 }}
          size="sm"
        />
      ) : null}
    </View>
  );
}

export function BannerNotice({
  tone = 'info',
  icon,
  title,
  message,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success';
  icon?: keyof typeof Ionicons.glyphMap;
  title?: string;
  message: string;
}) {
  const { colors } = useAppTheme();
  const palette =
    tone === 'warning'
      ? { bg: colors.warningBg, fg: colors.warning, ic: 'warning-outline' as const }
      : tone === 'danger'
        ? { bg: colors.dangerBg, fg: colors.danger, ic: 'alert-circle-outline' as const }
        : tone === 'success'
          ? { bg: colors.successBg, fg: colors.success, ic: 'checkmark-circle-outline' as const }
          : { bg: colors.infoBg, fg: colors.info, ic: 'information-circle-outline' as const };

  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: palette.bg,
        borderRadius: Radius.md,
        padding: Spacing.md,
        gap: Spacing.sm,
        borderLeftWidth: 3,
        borderLeftColor: palette.fg,
        marginBottom: Spacing.md,
      }}>
      <Ionicons name={icon || palette.ic} size={20} color={palette.fg} />
      <View style={{ flex: 1 }}>
        {title ? (
          <Text style={[Typography.bodyStrong, { color: palette.fg, marginBottom: 2 }]}>
            {title}
          </Text>
        ) : null}
        <Text style={[Typography.caption, { color: colors.text, lineHeight: 18 }]}>{message}</Text>
      </View>
    </View>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        paddingHorizontal: Spacing.md,
        paddingVertical: 8,
        borderRadius: Radius.pill,
        backgroundColor: selected ? colors.primary : colors.surfaceMuted,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
      }}>
      <Text
        style={[
          Typography.caption,
          { color: selected ? '#FFFFFF' : colors.textSecondary, fontWeight: '700' },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SkeletonCard({ height = 88 }: { height?: number }) {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        height,
        borderRadius: Radius.lg,
        backgroundColor: colors.skeleton,
        marginBottom: Spacing.md,
      }}
    />
  );
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          alignItems: 'center',
          justifyContent: 'center',
          padding: Spacing.xl,
        }}>
        <View
          style={{
            width: '100%',
            maxWidth: 400,
            backgroundColor: colors.surface,
            borderRadius: Radius.xl,
            padding: Spacing.xl,
            borderWidth: 1,
            borderColor: colors.border,
          }}>
          <Text style={[Typography.heading, { color: colors.text }]}>{title}</Text>
          <Text
            style={[
              Typography.body,
              { color: colors.textSecondary, marginTop: Spacing.sm, marginBottom: Spacing.xl },
            ]}>
            {message}
          </Text>
          <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
            <PrimaryButton
              label={cancelLabel}
              variant="secondary"
              onPress={onCancel}
              style={{ flex: 1 }}
              disabled={loading}
            />
            <PrimaryButton
              label={confirmLabel}
              variant={danger ? 'danger' : 'primary'}
              onPress={onConfirm}
              loading={loading}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  rightSlot,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: Spacing.md,
        gap: Spacing.sm,
      }}>
      <View style={{ flex: 1 }}>
        {eyebrow ? (
          <Text
            style={[
              Typography.micro,
              { color: colors.primary, fontWeight: '800', letterSpacing: 0.6, marginBottom: 2 },
            ]}>
            {eyebrow.toUpperCase()}
          </Text>
        ) : null}
        <Text style={[Typography.title, { color: colors.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[Typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightSlot}
    </View>
  );
}

export function MetaRow({
  icon,
  text,
  tone = 'muted',
  numberOfLines = 1,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  tone?: 'muted' | 'default' | 'primary' | 'warning' | 'success';
  numberOfLines?: number;
}) {
  const { colors } = useAppTheme();
  const color =
    tone === 'primary'
      ? colors.primary
      : tone === 'warning'
        ? colors.warning
        : tone === 'success'
          ? colors.success
          : tone === 'default'
            ? colors.text
            : colors.textSecondary;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Ionicons name={icon} size={14} color={tone === 'muted' ? colors.textMuted : color} />
      <Text numberOfLines={numberOfLines} style={[Typography.caption, { color, flex: 1 }]}>
        {text}
      </Text>
    </View>
  );
}

export function TagPill({
  label,
  tone = 'info',
}: {
  label: string;
  tone?: 'info' | 'warning' | 'success' | 'danger' | 'purple' | 'neutral';
}) {
  const { colors } = useAppTheme();
  const palette =
    tone === 'warning'
      ? { bg: colors.warningBg, fg: colors.warning }
      : tone === 'success'
        ? { bg: colors.successBg, fg: colors.success }
        : tone === 'danger'
          ? { bg: colors.dangerBg, fg: colors.danger }
          : tone === 'purple'
            ? { bg: colors.purpleBg, fg: colors.purple }
            : tone === 'neutral'
              ? { bg: colors.surfaceMuted, fg: colors.textSecondary }
              : { bg: colors.infoBg, fg: colors.info };

  return (
    <View
      style={{
        backgroundColor: palette.bg,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: Radius.pill,
      }}>
      <Text style={[Typography.micro, { color: palette.fg, fontWeight: '700' }]}>{label}</Text>
    </View>
  );
}

export function ThemeToggleButton() {
  const { colors, isDark, preference, cycleTheme } = useAppTheme();
  const iconName =
    preference === 'system' ? 'contrast-outline' : isDark ? 'moon' : 'sunny';
  return (
    <Pressable
      accessibilityLabel={`Switch theme (currently ${preference})`}
      accessibilityRole="button"
      onPress={cycleTheme}
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.border,
      }}>
      <Ionicons name={iconName} size={20} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
});
