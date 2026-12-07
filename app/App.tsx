import React, { useEffect, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { useFonts, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { IBMPlexSans_400Regular, IBMPlexSans_500Medium, IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BottomTabs, FloatingWhatsApp, Header } from './src/components/Chrome';
import { DialogHost, Toasts } from './src/components/DialogHost';
import { ensureChannel } from './src/notifications';
import { EnquiryScreen } from './src/screens/EnquiryScreen';
import { HomeScreen, ProjectsScreen, ServicesScreen } from './src/screens/HomeScreen';
import { OwnerPanel, type OwnerTab } from './src/screens/owner/OwnerPanel';
import { AppProvider, useApp, type CustomerTab } from './src/store';
import { fonts } from './src/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const { colors, isDark, t, tab, setTab, view, setView, ownerUnlocked, siteState, online, requestOwnerLogin, setPendingEnquiryId, bumpNotificationTick } = useApp();
  const [ownerTab, setOwnerTab] = useState<OwnerTab>('enq');

  // Notifications: refresh when one arrives; open the enquiry when one is tapped.
  useEffect(() => {
    ensureChannel();
    const openFrom = (r: Notifications.NotificationResponse | null) => {
      const data = r?.notification.request.content.data as { type?: string; id?: string } | undefined;
      if (data?.type !== 'enquiry') return;
      setPendingEnquiryId(data.id || null);
      setOwnerTab('enq');
      requestOwnerLogin();
      Notifications.clearLastNotificationResponse();
    };
    openFrom(Notifications.getLastNotificationResponse());
    const a = Notifications.addNotificationReceivedListener(() => bumpNotificationTick());
    const b = Notifications.addNotificationResponseReceivedListener(openFrom);
    return () => {
      a.remove();
      b.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Android back button: owner panel → customer view; other tabs → Home.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (view === 'owner') {
        setView('customer');
        return true;
      }
      if (tab !== 'home') {
        setTab('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [view, tab, setTab, setView]);

  const showOwner = view === 'owner' && ownerUnlocked;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {showOwner ? (
        <OwnerPanel tab={ownerTab} setTab={setOwnerTab} />
      ) : (
        <>
          <Header />
          {ownerUnlocked ? (
            <Text
              onPress={() => setView('owner')}
              accessibilityRole="button"
              style={{ backgroundColor: colors.ink, color: colors.bg, fontFamily: fonts.semi, fontSize: 13, paddingHorizontal: 20, paddingVertical: 6 }}
            >
              Owner mode: you are previewing as a visitor. Tap here to return to the owner panel.
            </Text>
          ) : null}
          {!online || siteState === 'offline' ? (
            <View style={{ backgroundColor: colors.ink, paddingVertical: 6, paddingHorizontal: 20 }}>
              <Text style={{ color: colors.bg, fontFamily: fonts.medium, fontSize: 13 }}>{t('offlineBanner')}</Text>
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            {tab === 'home' ? <HomeScreen /> : null}
            {tab === 'services' ? <ServicesScreen /> : null}
            {tab === 'projects' ? <ProjectsScreen /> : null}
            {tab === 'enquiry' ? <EnquiryScreen /> : null}
            <FloatingWhatsApp />
          </View>
          <BottomTabs<CustomerTab>
            value={tab}
            onChange={setTab}
            items={[
              { key: 'home', label: t('home'), icon: 'home-outline' },
              { key: 'services', label: t('services'), icon: 'construct-outline' },
              { key: 'projects', label: t('projects'), icon: 'images-outline' },
              { key: 'enquiry', label: t('enquiry'), icon: 'create-outline' },
            ]}
          />
        </>
      )}
      <DialogHost />
      <Toasts />
    </View>
  );
}

export default function App() {
  const [loaded, error] = useFonts({ BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, IBMPlexSans_400Regular, IBMPlexSans_500Medium, IBMPlexSans_600SemiBold });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <AppProvider>
        <Shell />
      </AppProvider>
    </SafeAreaProvider>
  );
}
