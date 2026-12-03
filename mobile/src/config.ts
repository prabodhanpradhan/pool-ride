import { Platform } from 'react-native';

/**
 * Where the PoolRide API lives.
 * - Set EXPO_PUBLIC_API_URL to override, for example http://192.168.1.20:4000/api/v1 when testing on a phone
 *   that is on the same Wi-Fi as your computer.
 * - Android emulators reach the computer's localhost through 10.0.2.2.
 */
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === 'android' ? 'http://10.0.2.2:4000/api/v1' : 'http://localhost:4000/api/v1');

/** Shown on the help screen and in the app footer. */
export const SUPPORT_EMAIL = 'support@poolride.in';
