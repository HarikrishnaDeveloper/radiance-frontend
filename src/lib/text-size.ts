import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

// The reader's chosen body text size. The app is designed at 14, so every
// piece of text is scaled by size / 14 (see components/ui/text.tsx).
export const TEXT_SIZES = [12, 14, 16, 18] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

const BASE: TextSize = 14;
const PREF_KEY = 'text_size';

let size: TextSize = BASE;
const listeners = new Set<() => void>();

const store = {
  get: (): Promise<string | null> =>
    Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.getItem(PREF_KEY) ?? null) : SecureStore.getItemAsync(PREF_KEY),
  set: (value: string): Promise<void> =>
    Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.setItem(PREF_KEY, value)) : SecureStore.setItemAsync(PREF_KEY, value),
};

function apply(next: TextSize) {
  if (next === size) return;
  size = next;
  listeners.forEach((l) => l());
}

export function setTextSize(next: TextSize) {
  apply(next);
  store.set(String(next)).catch(() => {});
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The chosen text size (12–18). */
export function useTextSize() {
  return useSyncExternalStore(subscribe, () => size);
}

/** Multiplier for every font size and line height: 1 at the default size. */
export function useTextScale() {
  return useTextSize() / BASE;
}

store
  .get()
  .then((saved) => {
    const n = Number(saved);
    if ((TEXT_SIZES as readonly number[]).includes(n)) apply(n as TextSize);
  })
  .catch(() => {});
