/**
 * deviceId.ts
 *
 * Returns a stable unique device identifier sent to the backend as `deviceId`
 * on every login request.
 *
 * Strategy (in order):
 *  1. Android  → Application.getAndroidId()
 *               (may be null in Expo Go → falls through to step 3)
 *  2. iOS      → Application.getIosIdForVendorAsync()
 *               (may be null if not yet registered → falls through to step 3)
 *  3. Fallback → A random UUID we generate once and persist in SecureStore
 *               so the same "device" is always identified consistently, even
 *               in Expo Go / simulators where hardware IDs are unavailable.
 *  4. Web      → '' (empty → backend skips device binding for web sessions)
 *
 * The backend receives this value as `deviceId` in POST /api/auth/login.
 */

import { Platform } from 'react-native';
import * as Application from 'expo-application';
import * as SecureStore from 'expo-secure-store';

const SECURE_STORE_KEY = 'footpro_device_id';

/** In-memory cache so we only hit SecureStore / native APIs once per session. */
let _cachedDeviceId: string | null = null;

/** Simple RFC-4122 v4 UUID generator (no external dependency needed). */
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Retrieve (or lazily create) a persistent UUID from SecureStore. */
async function getOrCreatePersistedId(): Promise<string> {
  try {
    const stored = await SecureStore.getItemAsync(SECURE_STORE_KEY);
    if (stored) return stored;

    const fresh = generateUUID();
    await SecureStore.setItemAsync(SECURE_STORE_KEY, fresh);
    return fresh;
  } catch {
    // SecureStore unavailable (e.g. simulator without keychain) — return a
    // session-only UUID. Device binding will still work for this session.
    return generateUUID();
  }
}

export async function getDeviceId(): Promise<string> {
  // Web: no device binding
  if (Platform.OS === 'web') {
    return '';
  }

  // Return in-memory cached value
  if (_cachedDeviceId !== null) {
    return _cachedDeviceId;
  }

  let hwId: string | null = null;

  try {
    if (Platform.OS === 'android') {
      // getAndroidId() is synchronous; returns null in Expo Go
      hwId = Application.getAndroidId();
    } else {
      // iOS: async, returns null on simulator / first launch
      hwId = await Application.getIosIdForVendorAsync();
    }
  } catch {
    hwId = null;
  }

  if (hwId && hwId.length > 0) {
    // Hardware ID available (real device or development build)
    _cachedDeviceId = hwId;
  } else {
    // Expo Go / simulator / hardware ID unavailable → use persisted UUID
    _cachedDeviceId = await getOrCreatePersistedId();
  }

  return _cachedDeviceId;
}
