import React, { useEffect, useState } from 'react';
import { Keyboard, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OWNER_LONG_PRESS_MS, COMPANY } from '../config';
import { useApp } from '../store';
import { fonts, RADIUS } from '../theme';
import { mailLink, waLink } from '../utils';
import { Btn, H3, Row } from './ui';

/** Orange "TJ" badge + "Industries". Holding it for 3 seconds opens the hidden owner login. */
export function Logo({ onSteel }: { onSteel?: boolean }) {
  const { colors, requestOwnerLogin } = useApp();
  return (
    <Pressable
      onLongPress={requestOwnerLogin}
      delayLongPress={OWNER_LONG_PRESS_MS}
      accessibilityRole="header"
      accessibilityLabel={COMPANY.name}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
    >
      <View style={{ backgroundColor: colors.acc, borderRadius: 3, paddingHorizontal: 8, paddingVertical: 1 }}>
        <Text style={{ fontFamily: fonts.head, fontSize: 26, color: colors.accInk }}>TJ</Text>
      </View>
      <Text style={{ fontFamily: fonts.head, fontSize: 26, color: onSteel ? colors.steelInk : colors.ink }}>Industries</Text>
    </Pressable>
  );
}

export function Header() {
  const { colors, prefs, setPrefs, setLang, site, t } = useApp();
  const insets = useSafeAreaInsets();
  const nextTheme = prefs.theme === 'system' ? 'dark' : prefs.theme === 'dark' ? 'light' : 'system';
  const themeIcon = prefs.theme === 'system' ? 'contrast-outline' : prefs.theme === 'dark' ? 'moon' : 'sunny';
  return (
    <View
      style={{
        paddingTop: insets.top + 10,
        paddingBottom: 10,
        paddingHorizontal: 20,
        backgroundColor: colors.bg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
      }}
    >
      <Logo />
      <Row style={{ gap: 4 }}>
        {site.settings.features.arabic ? (
          <Pressable
            onPress={() => setLang(prefs.lang === 'ar' ? 'en' : 'ar')}
            accessibilityRole="button"
            accessibilityLabel="Change language"
            style={{ paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: colors.line, borderRadius: RADIUS }}
          >
            <Text style={{ fontFamily: fonts.semi, color: colors.ink, fontSize: 14 }}>{t('language')}</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => setPrefs({ theme: nextTheme })}
          accessibilityRole="button"
          accessibilityLabel={'Theme: ' + prefs.theme + '. Tap to change.'}
          style={{ padding: 8 }}
        >
          <Ionicons name={themeIcon} size={22} color={colors.ink} />
        </Pressable>
      </Row>
    </View>
  );
}

/** Dark steel contact footer shown at the end of every customer page. */
export function Footer() {
  const { colors, site, t, openUrl, info } = useApp();
  const s = site.settings;
  return (
    <View style={{ backgroundColor: colors.steel, paddingHorizontal: 20, paddingVertical: 32, gap: 24 }}>
      <View>
        <H3 style={{ color: colors.steelInk }}>{COMPANY.name}</H3>
        {s.address ? <Text style={{ color: colors.steelInk, fontFamily: fonts.body, fontSize: 15, opacity: 0.9 }}>{s.address}</Text> : null}
      </View>
      <View>
        <H3 style={{ color: colors.steelInk }}>{t('contact')}</H3>
        <Text style={{ color: colors.steelInk, fontFamily: fonts.body, fontSize: 15 }}>Phone: {s.phone}</Text>
        <Text style={{ color: colors.steelInk, fontFamily: fonts.body, fontSize: 15 }}>Email: {s.email}</Text>
        <Row style={{ marginTop: 12 }}>
          <Btn small icon="call" label={t('callUs')} onPress={() => openUrl('tel:+' + s.whatsapp)} />
          <Btn small kind="onSteel" icon="logo-whatsapp" label={t('whatsappUs')} onPress={() => openUrl(waLink(s.whatsapp))} />
          <Btn small kind="onSteel" icon="mail" label={t('emailUs')} onPress={() => openUrl(mailLink(s.email, 'Enquiry for TJ Industries', ''))} />
        </Row>
      </View>
      {s.features.privacy ? (
        <Pressable onPress={() => info(t('privacyTitle'), t('privacyBody'))} accessibilityRole="link">
          <Text style={{ color: colors.steelInk, fontFamily: fonts.medium, textDecorationLine: 'underline', fontSize: 14 }}>{t('privacy')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function FloatingWhatsApp() {
  const { site, openUrl } = useApp();
  const insets = useSafeAreaInsets();
  // Hide while typing: otherwise the button rides up with the keyboard and covers the form.
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  if (keyboard) return null;
  return (
    <Pressable
      onPress={() => openUrl(waLink(site.settings.whatsapp))}
      accessibilityRole="button"
      accessibilityLabel="WhatsApp us"
      style={({ pressed }) => ({
        position: 'absolute',
        end: 18,
        bottom: insets.bottom + 78,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#25D366',
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 6,
        shadowColor: '#000',
        shadowOpacity: 0.25,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name="logo-whatsapp" size={30} color="#fff" />
    </Pressable>
  );
}

export type TabItem<T extends string> = { key: T; label: string; icon: React.ComponentProps<typeof Ionicons>['name']; badge?: number };

export function BottomTabs<T extends string>({ items, value, onChange }: { items: TabItem<T>[]; value: T; onChange: (k: T) => void }) {
  const { colors } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line, paddingBottom: insets.bottom }}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Pressable
            key={it.key}
            onPress={() => onChange(it.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={it.label + (it.badge ? ', ' + it.badge + ' new' : '')}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}
          >
            <View>
              <Ionicons name={it.icon} size={24} color={on ? colors.acc : colors.mute} />
              {it.badge ? (
                <View style={{ position: 'absolute', top: -4, right: -12, backgroundColor: colors.acc, borderRadius: 9, minWidth: 18, paddingHorizontal: 4, alignItems: 'center' }}>
                  <Text style={{ color: colors.accInk, fontFamily: fonts.semi, fontSize: 11 }}>{it.badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={{ fontFamily: on ? fonts.semi : fonts.medium, fontSize: 12, color: on ? colors.ink : colors.mute, marginTop: 2 }}>{it.label}</Text>
            <View style={{ height: 3, width: 28, marginTop: 4, backgroundColor: on ? colors.acc : 'transparent' }} />
          </Pressable>
        );
      })}
    </View>
  );
}
