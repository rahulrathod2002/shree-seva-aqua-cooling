import AsyncStorage from '@react-native-async-storage/async-storage';
import { type FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { Platform } from 'react-native';

export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
);

let appInstance: FirebaseApp | null = null;
let authInstance: FirebaseAuth.Auth | null = null;
let dbInstance: Firestore | null = null;

function createAuth(targetApp: FirebaseApp): FirebaseAuth.Auth {
  if (Platform.OS === 'web') {
    return FirebaseAuth.getAuth(targetApp);
  }
  // firebase/auth resolves RN persistence at runtime on Android/iOS via Metro exports.
  const rnAuth = FirebaseAuth as unknown as {
    initializeAuth: typeof FirebaseAuth.initializeAuth;
    getReactNativePersistence?: (storage: typeof AsyncStorage) => FirebaseAuth.Persistence;
    getAuth: typeof FirebaseAuth.getAuth;
  };

  if (typeof rnAuth.getReactNativePersistence === 'function') {
    try {
      return rnAuth.initializeAuth(targetApp, {
        persistence: rnAuth.getReactNativePersistence(AsyncStorage),
      });
    } catch {
      // Already initialized (Fast Refresh)
      return rnAuth.getAuth(targetApp);
    }
  }

  return rnAuth.getAuth(targetApp);
}

export function getFirebaseApp(): FirebaseApp {
  if (appInstance) return appInstance;
  appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return appInstance;
}

export function getFirebaseAuth(): FirebaseAuth.Auth {
  if (authInstance) return authInstance;
  authInstance = createAuth(getFirebaseApp());
  return authInstance;
}

export function getDb(): Firestore {
  if (dbInstance) return dbInstance;
  dbInstance = getFirestore(getFirebaseApp());
  return dbInstance;
}

/**
 * Creates a short-lived secondary Firebase App so Admin can provision a new
 * Delivery Boy auth account without signing out of the Admin session.
 */
export async function createSecondaryAuthUser(email: string, password: string): Promise<string> {
  const name = `secondary-provision-${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, name);
  const secondaryAuth = FirebaseAuth.getAuth(secondaryApp);
  try {
    const cred = await FirebaseAuth.createUserWithEmailAndPassword(secondaryAuth, email, password);
    const uid = cred.user.uid;
    await FirebaseAuth.signOut(secondaryAuth);
    return uid;
  } finally {
    const { deleteApp } = await import('firebase/app');
    await deleteApp(secondaryApp).catch(() => {});
  }
}

export const db = getDb();
export const auth = getFirebaseAuth();
