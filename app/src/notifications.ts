import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { api } from './api';
import { KEYS, save } from './storage';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  try {
    // No `sound` key: a HIGH-importance channel already uses the phone's default notification sound.
    await Notifications.setNotificationChannelAsync('enquiries', {
      name: 'New enquiries',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: '#d9480f',
    });
  } catch {
    // Some hosts (e.g. Expo Go) refuse channel setup; notifications then use the default channel.
  }
}

export type PushResult = { ok: true; token: string } | { ok: false; reason: 'emulator' | 'denied' | 'no_project' | 'error'; message: string };

/** Asks permission, gets this phone's Expo push token and saves it in the backend Devices sheet. */
export async function registerForPush(enabled = true): Promise<PushResult> {
  if (!Device.isDevice) {
    return { ok: false, reason: 'emulator', message: 'Notifications only work on a real phone, not an emulator.' };
  }
  await ensureChannel();
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && enabled) status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted' && enabled) {
    return { ok: false, reason: 'denied', message: 'Notifications are blocked. Allow them in the phone settings for TJ Industries.' };
  }
  const projectId: string | undefined =
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    return { ok: false, reason: 'no_project', message: 'Push is not set up in this build. Run "eas init" and build the app again (see the setup guide).' };
  }
  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await api.registerDevice({
      token,
      platform: Platform.OS,
      deviceName: Device.deviceName || Device.modelName || 'Owner phone',
      enabled,
    });
    await save(KEYS.pushToken, token);
    return { ok: true, token };
  } catch (e) {
    return { ok: false, reason: 'error', message: e instanceof Error ? e.message : 'Could not register for notifications.' };
  }
}

export async function setBadge(n: number) {
  try {
    await Notifications.setBadgeCountAsync(Math.max(0, n));
  } catch {
    // some Android launchers have no badges
  }
}
