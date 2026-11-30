/**
 * biometricService.ts
 *
 * Thin wrapper around expo-local-authentication.
 *
 * WHY LAZY IMPORT:
 *   expo-local-authentication reads `Platform.OS` at module evaluation time
 *   to initialise its SecurityLevel enum. On web, React Native's Platform
 *   module is not yet available when the bundler first evaluates the file,
 *   causing:
 *     TypeError: Cannot read properties of undefined (reading 'OS')
 *
 *   Solution: never statically import the package. Instead, use a dynamic
 *   `import()` inside each function so it only runs on native (Android/iOS)
 *   where Platform is fully initialised.
 *
 * PRIVACY NOTE:
 *   This service NEVER touches raw fingerprint/face data — the OS (Android
 *   BiometricPrompt / iOS LocalAuthentication framework) performs the actual
 *   biometric match in a secure enclave and only tells our app "yes/no".
 *   FootPro never receives, transmits, or stores biometric templates.
 */

import { Platform } from 'react-native';
import { AppError, AppErrorCode } from '../constants/errors';

// Lazily-resolved module so web never evaluates it at import time.
type LocalAuthModule = typeof import('expo-local-authentication');

async function getLocalAuth(): Promise<LocalAuthModule | null> {
  if (Platform.OS === 'web') {
    return null; // Biometrics are not supported on web
  }
  // Dynamic import — only runs on Android / iOS
  return import('expo-local-authentication');
}

// ---------------------------------------------------------------------------

export async function isBiometricAvailable(): Promise<boolean> {
  const LA = await getLocalAuth();
  if (!LA) return false;

  const level = await LA.getEnrolledLevelAsync();
  return level !== LA.SecurityLevel.NONE;
}

export async function hasBiometricsEnrolled(): Promise<boolean> {
  const LA = await getLocalAuth();
  if (!LA) return false;

  const hasHardware = await LA.hasHardwareAsync();
  const isEnrolled = await LA.isEnrolledAsync();
  return hasHardware && isEnrolled;
}

export async function authenticateWithBiometrics(promptMessage: string): Promise<boolean> {
  const LA = await getLocalAuth();

  // On web, biometrics are unavailable — surface a friendly error.
  if (!LA) {
    throw new AppError(AppErrorCode.BIOMETRIC_NOT_AVAILABLE);
  }

  const available = await isBiometricAvailable();
  if (!available) {
    throw new AppError(AppErrorCode.BIOMETRIC_NOT_AVAILABLE);
  }

  const result = await LA.authenticateAsync({
    promptMessage,
    // Allows the OS fallback (device PIN/passcode) when biometrics fail
    // or are temporarily unavailable.
    disableDeviceFallback: false,
    cancelLabel: 'Cancel',
  });

  if (!result.success) {
    throw new AppError(AppErrorCode.BIOMETRIC_FAILED);
  }
  return true;
}
