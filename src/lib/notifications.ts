import { isRunningInExpoGo } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';

// Asks the OS for permission to show notifications. Resolves true when allowed.
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    // Expo Go on Android doesn't ship all of expo-notifications' native code,
    // so even loading the package throws there. Ask through React Native instead
    // (Android 13+ needs the runtime permission; older versions allow by default).
    if (Platform.OS === 'android' && isRunningInExpoGo()) {
      if (Platform.Version < 33) return true;
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      return result === PermissionsAndroid.RESULTS.GRANTED;
    }

    // Loaded on demand so screens using this file never crash on import.
    const Notifications = await import('expo-notifications');
    if (Platform.OS === 'android') {
      // Android 13+ only shows the prompt once a notification channel exists.
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Study reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    // Not available here (e.g. web) — carry on without notifications.
    return false;
  }
}
