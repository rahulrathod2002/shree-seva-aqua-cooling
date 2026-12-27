import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, writeBatch } from 'firebase/firestore';

import { auth, db } from '@/services/firebase';
import type {
  CustomerRecord,
  DeliveryBoyRecord,
  UserProfile,
  UserRole,
} from '@/types/models';
import { normalizePhone, sanitizeText } from '@/utils/date';

export interface ResolvedSession {
  user: User;
  profile: UserProfile;
  role: UserRole;
  customer: CustomerRecord | null;
  deliveryBoy: DeliveryBoyRecord | null;
}

/**
 * Resolves the signed-in user's trusted role.
 * - Admin is verified ONLY against owner-provisioned /adminUsers/{uid} (never user-editable fields).
 * - Delivery Boy is verified ONLY against admin-created /deliveryBoys/{uid}.
 * - Customer is loaded from /customers/{uid}.
 */
export async function resolveUserSession(user: User): Promise<ResolvedSession> {
  // 1. Check trusted adminUsers registry first
  const adminSnap = await getDoc(doc(db, 'adminUsers', user.uid)).catch(() => null);
  if (adminSnap && adminSnap.exists()) {
    const adminData = adminSnap.data() as { email?: string; name?: string; createdAt?: number };
    const profile: UserProfile = {
      uid: user.uid,
      role: 'admin',
      name: adminData.name || user.displayName || 'Administrator',
      phone: '',
      email: adminData.email || user.email || '',
      active: true,
      createdAt: adminData.createdAt || Date.now(),
      updatedAt: Date.now(),
    };
    return { user, profile, role: 'admin', customer: null, deliveryBoy: null };
  }

  // 2. Check deliveryBoys registry
  const dbSnap = await getDoc(doc(db, 'deliveryBoys', user.uid)).catch(() => null);
  if (dbSnap && dbSnap.exists()) {
    const deliveryBoy = { uid: user.uid, ...dbSnap.data() } as DeliveryBoyRecord;
    if (!deliveryBoy.active) {
      await firebaseSignOut(auth);
      throw new Error('Your delivery partner account has been deactivated. Contact the admin.');
    }
    const profile: UserProfile = {
      uid: user.uid,
      role: 'deliveryBoy',
      name: deliveryBoy.name,
      phone: deliveryBoy.phone,
      email: deliveryBoy.email,
      deliveryBoyCode: deliveryBoy.code,
      active: deliveryBoy.active,
      createdAt: deliveryBoy.createdAt,
      updatedAt: deliveryBoy.updatedAt,
    };
    return { user, profile, role: 'deliveryBoy', customer: null, deliveryBoy };
  }

  // 3. Otherwise customer
  const [userSnap, custSnap] = await Promise.all([
    getDoc(doc(db, 'users', user.uid)),
    getDoc(doc(db, 'customers', user.uid)),
  ]);

  if (!custSnap.exists()) {
    await firebaseSignOut(auth);
    throw new Error('Account profile not found. Please contact Shree Seva Aqua Cooling.');
  }

  const customer = { uid: user.uid, ...custSnap.data() } as CustomerRecord;
  if (!customer.active) {
    await firebaseSignOut(auth);
    throw new Error('Your account has been disabled. Please contact Shree Seva Aqua Cooling.');
  }

  const userData = userSnap.exists() ? (userSnap.data() as Partial<UserProfile>) : {};
  const profile: UserProfile = {
    uid: user.uid,
    role: 'customer',
    name: userData.name || customer.name,
    phone: userData.phone || customer.phone,
    email: userData.email || customer.email || user.email || '',
    address: userData.address || customer.address,
    active: customer.active,
    createdAt: userData.createdAt || customer.createdAt,
    updatedAt: userData.updatedAt || customer.updatedAt,
  };

  return { user, profile, role: 'customer', customer, deliveryBoy: null };
}

export async function registerCustomer(input: {
  name: string;
  phone: string;
  email: string;
  address: string;
  password: string;
}): Promise<ResolvedSession> {
  const email = input.email.trim().toLowerCase();
  const name = sanitizeText(input.name, 80);
  const phone = normalizePhone(input.phone);
  const address = sanitizeText(input.address, 300);

  const cred = await createUserWithEmailAndPassword(auth, email, input.password);
  const now = Date.now();

  const userProfile: UserProfile = {
    uid: cred.user.uid,
    role: 'customer',
    name,
    phone,
    email,
    address,
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  const customerDoc: CustomerRecord = {
    uid: cred.user.uid,
    name,
    phone,
    email,
    address,
    active: true,
    totalJarsDelivered: 0,
    totalDeliveries: 0,
    totalBilledPaise: 0,
    totalPaidPaise: 0,
    totalRefundsAdjustmentsPaise: 0,
    balancePaise: 0,
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', cred.user.uid), userProfile);
  batch.set(doc(db, 'customers', cred.user.uid), customerDoc);
  await batch.commit();

  return {
    user: cred.user,
    profile: userProfile,
    role: 'customer',
    customer: customerDoc,
    deliveryBoy: null,
  };
}

export async function loginWithEmail(email: string, password: string): Promise<ResolvedSession> {
  const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  return resolveUserSession(cred.user);
}

export async function loginDeliveryBoyWithCode(
  code: string,
  password: string,
): Promise<ResolvedSession> {
  const cleanCode = code.trim().toUpperCase();
  const codeSnap = await getDoc(doc(db, 'deliveryBoyCodes', cleanCode));
  if (!codeSnap.exists()) {
    throw new Error('Invalid Delivery Boy ID. Please verify with the admin.');
  }
  const codeData = codeSnap.data() as { authEmail?: string; active?: boolean };
  if (!codeData.active) {
    throw new Error('This Delivery Boy ID is currently inactive. Contact the admin.');
  }
  if (!codeData.authEmail) {
    throw new Error('Delivery account is not properly configured.');
  }

  const cred = await signInWithEmailAndPassword(auth, codeData.authEmail, password);
  const session = await resolveUserSession(cred.user);
  if (session.role !== 'deliveryBoy') {
    await firebaseSignOut(auth);
    throw new Error('This account is not authorized as a delivery partner.');
  }
  return session;
}

export async function updateCustomerProfile(
  uid: string,
  input: { name: string; phone: string; address: string },
): Promise<{ name: string; phone: string; address: string; updatedAt: number }> {
  const name = sanitizeText(input.name, 80);
  const phone = normalizePhone(input.phone);
  const address = sanitizeText(input.address, 300);
  const updatedAt = Date.now();

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), { name, phone, address, updatedAt });
  batch.update(doc(db, 'customers', uid), { name, phone, address, updatedAt });
  await batch.commit();

  return { name, phone, address, updatedAt };
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function logoutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

export function getFriendlyAuthError(err: unknown): string {
  if (!err || typeof err !== 'object') return 'Something went wrong. Please try again.';
  const code = (err as { code?: string }).code || '';
  const msg = (err as { message?: string }).message || '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email/ID or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console. Ask the admin to enable it.';
    default:
      return msg || 'Authentication failed. Please try again.';
  }
}
