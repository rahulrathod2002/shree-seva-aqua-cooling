import { Redirect } from 'expo-router';
import React from 'react';

import { useAuthStore } from '@/stores/authStore';

export default function IndexRedirect() {
  const role = useAuthStore((s) => s.role);

  if (role === 'admin') {
    return <Redirect href="/(admin)" />;
  }
  if (role === 'deliveryBoy') {
    return <Redirect href="/(delivery)" />;
  }
  if (role === 'customer') {
    return <Redirect href="/(customer)" />;
  }
  return <Redirect href="/(auth)/login" />;
}
