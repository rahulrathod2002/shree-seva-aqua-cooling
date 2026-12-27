import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';

import { useAppTheme } from '@/hooks/use-theme';

export default function AdminLayout() {
  const { colors } = useAppTheme();

  const hiddenOpts = {
    href: null,
    headerShown: true,
    headerStyle: { backgroundColor: colors.surface },
    headerTintColor: colors.text,
  } as const;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.tabBarBorder,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Overview',
          tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: 'Bookings',
          tabBarIcon: ({ color, size }) => <Ionicons name="receipt-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="customers"
        options={{
          title: 'Customers',
          tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="delivery-boys"
        options={{
          title: 'Delivery',
          tabBarIcon: ({ color, size }) => <Ionicons name="bicycle-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'Manage',
          tabBarIcon: ({ color, size }) => <Ionicons name="options-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen name="booking/[id]" options={{ ...hiddenOpts, title: 'Manage Booking' }} />
      <Tabs.Screen name="customer/[id]" options={{ ...hiddenOpts, title: 'Customer Ledger' }} />
      <Tabs.Screen name="pricing" options={{ ...hiddenOpts, title: 'Pricing Settings' }} />
      <Tabs.Screen name="availability" options={{ ...hiddenOpts, title: 'Availability & Capacity' }} />
      <Tabs.Screen name="settings" options={{ ...hiddenOpts, title: 'Business Settings' }} />
      <Tabs.Screen name="banners" options={{ ...hiddenOpts, title: 'Promotional Banners' }} />
      <Tabs.Screen name="requests" options={{ ...hiddenOpts, title: 'Requests & Complaints' }} />
      <Tabs.Screen name="extra-sales" options={{ ...hiddenOpts, title: 'Extra / Walk-in Sales' }} />
      <Tabs.Screen name="audit-logs" options={{ ...hiddenOpts, title: 'Audit Logs' }} />
    </Tabs>
  );
}
