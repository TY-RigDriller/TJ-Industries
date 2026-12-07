import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, DevSettings, I18nManager, Linking, useColorScheme } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import * as Updates from 'expo-updates';
import { api, ApiError, getBackendUrl, setBackendUrl, setOwnerPin } from './api';
import { COMPANY, DEFAULT_BACKEND_URL, DEFAULT_FEATURES, FALLBACK_SETTINGS, LOCKOUT_SECONDS, MAX_WRONG_TRIES } from './config';
import { translate, type Lang, type StringKey } from './i18n';
import { flushQueue } from './offlineQueue';
import { KEYS, load, save } from './storage';
import { dark, light, type Palette } from './theme';
import type { Site } from './types';

/* ============================== types ============================== */

export type ThemePref = 'system' | 'light' | 'dark';
export type Prefs = { theme: ThemePref; lang: Lang; backendUrl: string; notifications: boolean };
export type CustomerTab = 'home' | 'services' | 'projects' | 'enquiry';

export type ConfirmOpts = { title?: string; message: string; okLabel?: string; cancelLabel?: string; danger?: boolean };
export type PasswordOpts = {
  title?: string;
  message: string;
  okLabel?: string;
  /** Defaults to a hidden "Password" field; set fieldLabel/plain for another one-line answer (e.g. a URL). */
  fieldLabel?: string;
  plain?: boolean;
  placeholder?: string;
  onSubmit: (pw: string) => Promise<string | null>;
};
export type SheetOption = { label: string; description?: string; icon?: string; onPress: () => void };
export type SheetOpts = { title: string; message?: string; options: SheetOption[] };

export type DialogState =
  | { kind: 'confirm'; opts: ConfirmOpts; resolve: (ok: boolean) => void }
  | { kind: 'password'; opts: PasswordOpts; resolve: (ok: boolean) => void }
  | { kind: 'sheet'; opts: SheetOpts; resolve: () => void }
  | { kind: 'info'; opts: { title: string; message: string }; resolve: () => void };

export type Toast = { id: number; text: string; kind: 'ok' | 'err' | 'info' };

type Ctx = {
  colors: Palette;
  isDark: boolean;
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  t: (k: StringKey, vars?: Record<string, string | number>) => string;
  rtl: boolean;
  setLang: (l: Lang) => Promise<void>;

  site: Site;
  siteState: 'loading' | 'ready' | 'offline' | 'error';
  siteError: string;
  refreshSite: () => Promise<void>;
  online: boolean;

  tab: CustomerTab;
  setTab: (t: CustomerTab) => void;
  view: 'customer' | 'owner';
  setView: (v: 'customer' | 'owner') => void;

  ownerUnlocked: boolean;
  ownerPin: string;
  setSessionPin: (pin: string) => void;
  requestOwnerLogin: () => Promise<void>;
  lockOwner: () => void;
  unread: number;
  setUnread: (n: number) => void;
  pendingEnquiryId: string | null;
  setPendingEnquiryId: (id: string | null) => void;
  notificationTick: number;
  bumpNotificationTick: () => void;

  /** Call before leaving the app on purpose (WhatsApp, camera, share) so the owner panel stays open when you come back. */
  allowExternal: () => void;
  openUrl: (url: string) => Promise<boolean>;

  dialog: DialogState | null;
  closeDialog: () => void;
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  askPassword: (o: PasswordOpts) => Promise<boolean>;
  sheet: (o: SheetOpts) => Promise<void>;
  info: (title: string, message: string) => Promise<void>;
  toasts: Toast[];
  toast: (text: string, kind?: Toast['kind']) => void;
};

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp must be used inside AppProvider');
  return c;
}

const EMPTY_SITE: Site = { settings: FALLBACK_SETTINGS, services: [], projects: [] };
const GRACE_MS = 10 * 60 * 1000;

function normaliseSite(s: Site): Site {
  const st = { ...FALLBACK_SETTINGS, ...(s.settings || {}) };
  st.features = { ...DEFAULT_FEATURES, ...((s.settings && s.settings.features) || {}) };
  st.faq = Array.isArray(st.faq) ? st.faq : [];
  st.reviews = Array.isArray(st.reviews) ? st.reviews : [];
  if (!st.whatsapp) st.whatsapp = COMPANY.whatsapp;
  return { settings: st, services: s.services || [], projects: s.projects || [] };
}

/* ============================== provider ============================== */

export function AppProvider({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const [prefs, setPrefsState] = useState<Prefs>({ theme: 'system', lang: 'en', backendUrl: DEFAULT_BACKEND_URL, notifications: true });
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [site, setSite] = useState<Site>(EMPTY_SITE);
  const [siteState, setSiteState] = useState<Ctx['siteState']>('loading');
  const [siteError, setSiteError] = useState('');
  const [online, setOnline] = useState(true);
  const [tab, setTab] = useState<CustomerTab>('home');
  const [view, setView] = useState<'customer' | 'owner'>('customer');
  const [ownerUnlocked, setOwnerUnlocked] = useState(false);
  const [ownerPin, setPin] = useState('');
  const [unread, setUnread] = useState(0);
  const [pendingEnquiryId, setPendingEnquiryId] = useState<string | null>(null);
  const [notificationTick, setNotificationTick] = useState(0);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const graceUntil = useRef(0);
  const awayGraceAt = useRef(0);
  const unlockedRef = useRef(false);
  unlockedRef.current = ownerUnlocked;

  const isDark = prefs.theme === 'dark' || (prefs.theme === 'system' && scheme === 'dark');
  const colors = isDark ? dark : light;
  const rtl = I18nManager.isRTL;

  /* ---------- toasts & dialogs ---------- */

  const toast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((l) => [...l.slice(-2), { id, text, kind }]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), kind === 'err' ? 5000 : 3200);
  }, []);

  const closeDialog = useCallback(() => setDialog(null), []);
  const confirm = useCallback((opts: ConfirmOpts) => new Promise<boolean>((resolve) => setDialog({ kind: 'confirm', opts, resolve })), []);
  const askPassword = useCallback((opts: PasswordOpts) => new Promise<boolean>((resolve) => setDialog({ kind: 'password', opts, resolve })), []);
  const sheet = useCallback((opts: SheetOpts) => new Promise<void>((resolve) => setDialog({ kind: 'sheet', opts, resolve })), []);
  const info = useCallback((title: string, message: string) => new Promise<void>((resolve) => setDialog({ kind: 'info', opts: { title, message }, resolve })), []);

  /* ---------- prefs ---------- */

  useEffect(() => {
    (async () => {
      const p = await load<Partial<Prefs>>(KEYS.prefs, {});
      const merged: Prefs = { theme: 'system', lang: 'en', backendUrl: DEFAULT_BACKEND_URL, notifications: true, ...p };
      if (!merged.backendUrl) merged.backendUrl = DEFAULT_BACKEND_URL;
      setBackendUrl(merged.backendUrl);
      setPrefsState(merged);
      setPrefsLoaded(true);
    })();
  }, []);

  const setPrefs = useCallback((p: Partial<Prefs>) => {
    setPrefsState((old) => {
      const next = { ...old, ...p };
      if (p.backendUrl !== undefined) setBackendUrl(next.backendUrl);
      save(KEYS.prefs, next);
      return next;
    });
  }, []);

  const setLang = useCallback(
    async (lang: Lang) => {
      const wantRtl = lang === 'ar';
      const next = { ...prefs, lang };
      await save(KEYS.prefs, next);
      setPrefsState(next);
      if (I18nManager.isRTL !== wantRtl) {
        // Right-to-left layout needs a restart of the JavaScript app.
        I18nManager.allowRTL(wantRtl);
        I18nManager.forceRTL(wantRtl);
        try {
          await Updates.reloadAsync();
        } catch {
          if (__DEV__) DevSettings.reload();
          else
            setDialog({
              kind: 'info',
              opts: {
                title: lang === 'ar' ? 'العربية' : 'English',
                message: lang === 'ar' ? 'أغلق التطبيق وافتحه مرة أخرى لإكمال التبديل إلى العربية.' : 'Close and reopen the app to finish switching to English.',
              },
              resolve: () => {},
            });
        }
      }
    },
    [prefs],
  );

  const t = useCallback((k: StringKey, vars?: Record<string, string | number>) => translate(prefs.lang, k, vars), [prefs.lang]);

  /* ---------- site content ---------- */

  const refreshSite = useCallback(async () => {
    try {
      const s = normaliseSite(await api.getSite());
      setSite(s);
      setSiteState('ready');
      setSiteError('');
      save(KEYS.site, s);
    } catch (e) {
      const cached = await load<Site | null>(KEYS.site, null);
      if (cached) setSite(normaliseSite(cached));
      setSiteState(e instanceof ApiError && (e.code === 'network' || e.code === 'timeout') ? 'offline' : 'error');
      setSiteError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    if (!prefsLoaded) return;
    (async () => {
      const cached = await load<Site | null>(KEYS.site, null);
      if (cached) setSite(normaliseSite(cached));
      await refreshSite();
    })();
  }, [prefsLoaded, prefs.backendUrl, refreshSite]);

  /* ---------- connectivity & offline queue ---------- */

  const tryFlush = useCallback(async () => {
    const n = await flushQueue();
    if (n) toast(translate(prefs.lang, 'queuedSent'), 'ok');
  }, [prefs.lang, toast]);

  useEffect(() => {
    if (!prefsLoaded) return;
    const unsub = NetInfo.addEventListener((s) => {
      const on = !!s.isConnected && s.isInternetReachable !== false;
      setOnline(on);
      if (on) tryFlush();
    });
    const timer = setInterval(tryFlush, 60000);
    return () => {
      unsub();
      clearInterval(timer);
    };
  }, [prefsLoaded, tryFlush]);

  /* ---------- owner session ---------- */

  const lockOwner = useCallback(() => {
    setOwnerUnlocked(false);
    setPin('');
    setOwnerPin('');
    setView('customer');
  }, []);

  const setSessionPin = useCallback((pin: string) => {
    setPin(pin);
    setOwnerPin(pin);
  }, []);

  const allowExternal = useCallback(() => {
    graceUntil.current = Date.now() + 15000;
  }, []);

  const openUrl = useCallback(
    async (url: string) => {
      allowExternal();
      try {
        await Linking.openURL(url);
        return true;
      } catch {
        toast('Could not open this on your phone. Is the app installed?', 'err');
        return false;
      }
    },
    [allowExternal, toast],
  );

  // Lock the owner panel when the app goes to the background,
  // unless the owner just opened WhatsApp, the camera, a share sheet etc. from the panel.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') {
        if (!unlockedRef.current) return;
        if (Date.now() < graceUntil.current) awayGraceAt.current = Date.now();
        else lockOwner();
      } else if (st === 'active') {
        if (awayGraceAt.current && Date.now() - awayGraceAt.current > GRACE_MS) lockOwner();
        awayGraceAt.current = 0;
        graceUntil.current = 0;
        tryFlush();
      }
    });
    return () => sub.remove();
  }, [lockOwner, tryFlush]);

  const requestOwnerLogin = useCallback(async () => {
    if (unlockedRef.current) {
      setView('owner');
      return;
    }
    if (!getBackendUrl()) {
      // The password is checked by the backend, so connect it first (the Settings tab is behind the password).
      const connected = await askPassword({
        title: 'Connect the backend',
        message: 'The app is not connected to your Google Sheet yet. Paste the Apps Script web app URL (see the setup guide, step B).',
        fieldLabel: 'Backend URL',
        plain: true,
        placeholder: 'https://script.google.com/macros/s/…/exec',
        okLabel: 'Connect',
        onSubmit: async (raw) => {
          const url = raw.trim();
          if (!/^https:\/\/script\.google(usercontent)?\.com\/.+/.test(url)) {
            return 'This does not look like an Apps Script web app URL. It should start with https://script.google.com/';
          }
          try {
            await api.testUrl(url);
          } catch (e) {
            return e instanceof Error ? e.message : 'Could not connect. Check the URL and try again.';
          }
          setPrefs({ backendUrl: url });
          setBackendUrl(url);
          setTimeout(refreshSite, 100);
          return null;
        },
      });
      if (!connected) return;
    }
    await askPassword({
      title: 'Owner panel',
      message: 'Enter the owner password.',
      okLabel: 'Open',
      onSubmit: async (pw) => {
        const lk = await load<{ fails: number; until: number }>(KEYS.lockout, { fails: 0, until: 0 });
        if (Date.now() < lk.until) {
          return 'Too many wrong tries. Try again in ' + Math.ceil((lk.until - Date.now()) / 1000) + ' seconds.';
        }
        if (!pw) return 'Enter the password.';
        try {
          const r = await api.login(pw);
          await save(KEYS.lockout, { fails: 0, until: 0 });
          setSessionPin(pw);
          setOwnerUnlocked(true);
          setUnread(r.unread);
          setView('owner');
          return null;
        } catch (e) {
          if (e instanceof ApiError && e.code === 'wrong_pin') {
            const fails = lk.fails + 1;
            if (fails >= MAX_WRONG_TRIES) {
              await save(KEYS.lockout, { fails: 0, until: Date.now() + LOCKOUT_SECONDS * 1000 });
              return 'Too many wrong tries. Try again in ' + LOCKOUT_SECONDS + ' seconds.';
            }
            await save(KEYS.lockout, { fails, until: 0 });
            return 'Wrong password. Try again.';
          }
          if (e instanceof ApiError && e.code === 'locked') {
            await save(KEYS.lockout, { fails: 0, until: Date.now() + (e.retryAfter || LOCKOUT_SECONDS) * 1000 });
            return e.message;
          }
          return e instanceof Error ? e.message : 'Could not check the password. Try again.';
        }
      },
    });
  }, [askPassword, setSessionPin, setPrefs, refreshSite]);

  const value = useMemo<Ctx>(
    () => ({
      colors, isDark, prefs, setPrefs, t, rtl, setLang,
      site, siteState, siteError, refreshSite, online,
      tab, setTab, view, setView,
      ownerUnlocked, ownerPin, setSessionPin, requestOwnerLogin, lockOwner,
      unread, setUnread, pendingEnquiryId, setPendingEnquiryId,
      notificationTick, bumpNotificationTick: () => setNotificationTick((n) => n + 1),
      allowExternal, openUrl,
      dialog, closeDialog, confirm, askPassword, sheet, info, toasts, toast,
    }),
    [colors, isDark, prefs, setPrefs, t, rtl, setLang, site, siteState, siteError, refreshSite, online, tab, view, ownerUnlocked, ownerPin, setSessionPin,
      requestOwnerLogin, lockOwner, unread, pendingEnquiryId, notificationTick, allowExternal, openUrl, dialog, closeDialog, confirm, askPassword, sheet, info, toasts, toast],
  );

  if (!prefsLoaded) return null;
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
