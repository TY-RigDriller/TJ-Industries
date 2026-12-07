import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomTabs } from '../../components/Chrome';
import { Btn, Row } from '../../components/ui';
import { registerForPush } from '../../notifications';
import { KEYS, load, save } from '../../storage';
import { useApp } from '../../store';
import { fonts } from '../../theme';
import { AddProjectTab } from './AddProjectTab';
import { CustomersTab } from './CustomersTab';
import { EnquiriesTab } from './EnquiriesTab';
import { ManageTab } from './ManageTab';
import { SettingsTab } from './SettingsTab';

export type OwnerTab = 'enq' | 'con' | 'proj' | 'manage' | 'settings';

export function OwnerPanel({ tab, setTab }: { tab: OwnerTab; setTab: (t: OwnerTab) => void }) {
  const { colors, unread, setView, lockOwner, prefs, confirm, toast, info } = useApp();
  const insets = useSafeAreaInsets();
  const [, force] = useState(0);

  // First owner login on this phone: ask for notification permission and register the push token.
  useEffect(() => {
    (async () => {
      if (await load<boolean>(KEYS.askedPush, false)) return;
      await save(KEYS.askedPush, true);
      if (!prefs.notifications) return;
      const ok = await confirm({
        title: 'Get enquiry notifications?',
        message: 'Allow notifications so this phone tells you about every new enquiry, even when the app is closed.',
        okLabel: 'Allow',
        cancelLabel: 'Not now',
      });
      if (!ok) return;
      const r = await registerForPush(true);
      if (r.ok) toast('Notifications are on for this phone.', 'ok');
      else info('Notifications', r.message);
      force((n) => n + 1);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          paddingTop: insets.top + 8,
          paddingBottom: 10,
          paddingHorizontal: 16,
          backgroundColor: colors.card,
          borderBottomWidth: 4,
          borderBottomColor: colors.acc,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ backgroundColor: colors.acc, borderRadius: 3, paddingHorizontal: 6 }}>
            <Text style={{ fontFamily: fonts.head, fontSize: 22, color: colors.accInk }}>TJ</Text>
          </View>
          <Text style={{ fontFamily: fonts.head, fontSize: 22, color: colors.ink }}>Owner panel</Text>
        </View>
        <Row style={{ gap: 6 }}>
          <Btn small kind="alt" icon="eye-outline" label="Customer view" onPress={() => setView('customer')} />
          <Btn small kind="alt" icon="log-out-outline" label="Log out" onPress={lockOwner} />
        </Row>
      </View>
      <View style={{ flex: 1 }}>
        {tab === 'enq' ? <EnquiriesTab /> : null}
        {tab === 'con' ? <CustomersTab /> : null}
        {tab === 'proj' ? <AddProjectTab /> : null}
        {tab === 'manage' ? <ManageTab /> : null}
        {tab === 'settings' ? <SettingsTab /> : null}
      </View>
      <BottomTabs<OwnerTab>
        value={tab}
        onChange={setTab}
        items={[
          { key: 'enq', label: 'Enquiries', icon: 'mail-unread-outline', badge: unread },
          { key: 'con', label: 'Customers', icon: 'people-outline' },
          { key: 'proj', label: 'Add photos', icon: 'camera-outline' },
          { key: 'manage', label: 'Manage', icon: 'construct-outline' },
          { key: 'settings', label: 'Settings', icon: 'settings-outline' },
        ]}
      />
    </View>
  );
}
