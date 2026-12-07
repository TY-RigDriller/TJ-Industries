import AsyncStorage from '@react-native-async-storage/async-storage';

export const KEYS = {
  site: 'tj.site',
  prefs: 'tj.prefs',
  queue: 'tj.queue',
  lockout: 'tj.lockout',
  pushToken: 'tj.pushToken',
  askedPush: 'tj.askedPush',
} as const;

export async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const v = await AsyncStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function save(key: string, value: unknown) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or unavailable: nothing useful to do
  }
}
