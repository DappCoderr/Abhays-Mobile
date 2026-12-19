import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

function getAsyncStorage() {
  try {
    const mod = require('@react-native-async-storage/async-storage');
    return mod?.default || mod || null;
  } catch {
    return null;
  }
}

/**
 * Tokens go to the device keychain / keystore. SecureStore has no web build,
 * so Expo Web falls back to AsyncStorage (and safely to memory if native storage is unavailable).
 */
const useSecure = Platform.OS !== 'web';
const memoryFallback = new Map();

export async function safeGetItem(key) {
  try {
    const storage = getAsyncStorage();
    if (storage?.getItem) return await storage.getItem(key);
  } catch {}
  return memoryFallback.has(key) ? memoryFallback.get(key) : null;
}

export async function safeSetItem(key, value) {
  if (value === null || value === undefined) return safeRemoveItem(key);
  const serialized = String(value);
  memoryFallback.set(key, serialized);
  try {
    const storage = getAsyncStorage();
    if (storage?.setItem) await storage.setItem(key, serialized);
  } catch {}
}

export async function safeRemoveItem(key) {
  memoryFallback.delete(key);
  try {
    const storage = getAsyncStorage();
    if (storage?.removeItem) await storage.removeItem(key);
  } catch {}
}

export async function setItem(key, value) {
  if (value === null || value === undefined) return removeItem(key);
  const serialized = String(value);
  if (!useSecure) {
    await safeSetItem(key, serialized);
    return;
  }
  try {
    await SecureStore.setItemAsync(key, serialized);
    memoryFallback.delete(key);
  } catch {
    // Never silently downgrade native secrets/tokens to plaintext AsyncStorage.
    memoryFallback.set(key, serialized);
  }
}

export async function getItem(key) {
  if (!useSecure) return safeGetItem(key);
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return memoryFallback.has(key) ? memoryFallback.get(key) : null;
  }
}

export async function removeItem(key) {
  if (useSecure) {
    try { await SecureStore.deleteItemAsync(key); } catch {}
  }
  await safeRemoveItem(key);
}

export const KEYS = {
  token: 'abhyas.token',
  refreshToken: 'abhyas.refreshToken',
  student: 'abhyas.student',
};
