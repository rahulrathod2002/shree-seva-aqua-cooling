import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { create } from 'zustand';

import {
  logoutUser,
  resolveUserSession,
  type ResolvedSession,
} from '@/services/authService';
import { auth, db } from '@/services/firebase';
import type {
  CustomerRecord,
  DeliveryBoyRecord,
  UserProfile,
  UserRole,
} from '@/types/models';

interface AuthState {
  initialized: boolean;
  loading: boolean;
  user: User | null;
  profile: UserProfile | null;
  role: UserRole | null;
  customer: CustomerRecord | null;
  deliveryBoy: DeliveryBoyRecord | null;
  authError: string | null;

  startListener: () => () => void;
  applySession: (session: ResolvedSession) => void;
  refreshCustomer: () => Promise<void>;
  refreshProfileLocally: (patch: { name: string; phone: string; address: string; updatedAt: number }) => void;
  clearError: () => void;
  signOut: () => Promise<void>;
}

let skipNextListenerResolve = false;

export const useAuthStore = create<AuthState>((set, get) => ({
  initialized: false,
  loading: false,
  user: null,
  profile: null,
  role: null,
  customer: null,
  deliveryBoy: null,
  authError: null,

  startListener: () => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        set({
          initialized: true,
          loading: false,
          user: null,
          profile: null,
          role: null,
          customer: null,
          deliveryBoy: null,
        });
        return;
      }

      if (skipNextListenerResolve) {
        skipNextListenerResolve = false;
        return;
      }

      set({ loading: true, authError: null });
      try {
        const session = await resolveUserSession(firebaseUser);
        set({
          initialized: true,
          loading: false,
          user: session.user,
          profile: session.profile,
          role: session.role,
          customer: session.customer,
          deliveryBoy: session.deliveryBoy,
          authError: null,
        });
      } catch (err) {
        set({
          initialized: true,
          loading: false,
          user: null,
          profile: null,
          role: null,
          customer: null,
          deliveryBoy: null,
          authError: err instanceof Error ? err.message : 'Unable to load account.',
        });
      }
    });

    return unsub;
  },

  applySession: (session) => {
    skipNextListenerResolve = false;
    set({
      initialized: true,
      loading: false,
      user: session.user,
      profile: session.profile,
      role: session.role,
      customer: session.customer,
      deliveryBoy: session.deliveryBoy,
      authError: null,
    });
  },

  refreshCustomer: async () => {
    const { user, role } = get();
    if (!user || role !== 'customer') return;
    try {
      const snap = await getDoc(doc(db, 'customers', user.uid));
      if (snap.exists()) {
        set({ customer: { uid: user.uid, ...snap.data() } as CustomerRecord });
      }
    } catch {
      // Keep existing snapshot on transient offline error
    }
  },

  refreshProfileLocally: (patch) => {
    const { profile, customer } = get();
    if (profile) {
      set({ profile: { ...profile, ...patch } });
    }
    if (customer) {
      set({ customer: { ...customer, ...patch } });
    }
  },

  clearError: () => set({ authError: null }),

  signOut: async () => {
    await logoutUser();
    set({
      user: null,
      profile: null,
      role: null,
      customer: null,
      deliveryBoy: null,
      authError: null,
    });
  },
}));
