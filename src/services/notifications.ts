import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Configures foreground notification presentation safely on Android/iOS.
 * Remote FCM push requires a dedicated server/Cloud Functions (Blaze plan);
 * on the free Spark plan we pair Firestore in-app notifications with local Android notifications.
 */
export function configureNotificationsHandler(): void {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Web / unsupported runtime
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Shree Seva Updates',
        importance: 3, // AndroidImportance.DEFAULT
        vibrationPattern: [0, 200, 100, 200],
        lightColor: '#0284C7',
      });
    }
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.status === 'granted';
  } catch {
    return false;
  }
}

export async function showLocalNotification(title: string, body: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const granted = await ensureNotificationPermission();
    if (!granted) return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null,
    });
  } catch {
    // Never crash core workflows over notification permissions
  }
}
