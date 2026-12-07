import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { api } from '../../api';
import { Btn, Card, Field, H2, H3, Note, Row, Segmented, Small } from '../../components/ui';
import { registerForPush } from '../../notifications';
import { useApp, type ThemePref } from '../../store';
import { fonts } from '../../theme';

export function SettingsTab() {
  const { colors, prefs, setPrefs, setSessionPin, toast, lockOwner, refreshSite } = useApp();
  const [pw1, setPw1] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwNote, setPwNote] = useState<{ text: string; err?: boolean }>({ text: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [url, setUrl] = useState(prefs.backendUrl);
  const [urlNote, setUrlNote] = useState<{ text: string; err?: boolean; ok?: boolean }>({ text: '' });
  const [urlBusy, setUrlBusy] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushNote, setPushNote] = useState<{ text: string; err?: boolean }>({ text: '' });

  async function changePw() {
    if (pw1.length < 4) return setPwNote({ text: 'The new password must be at least 4 characters.', err: true });
    if (pw1 !== pw2) return setPwNote({ text: 'The two passwords are not the same.', err: true });
    setPwBusy(true);
    try {
      await api.changePin(pw1);
      setSessionPin(pw1);
      setPw1('');
      setPw2('');
      setPwNote({ text: 'Password changed. Use the new password next time, in the app and on the website.' });
    } catch (e) {
      setPwNote({ text: e instanceof Error ? e.message : 'Could not change the password.', err: true });
    }
    setPwBusy(false);
  }

  async function togglePush(on: boolean) {
    setPushBusy(true);
    const r = await registerForPush(on);
    if (r.ok) {
      setPrefs({ notifications: on });
      setPushNote({ text: on ? 'This phone will get a notification for every new enquiry.' : 'Notifications for new enquiries are off on this phone.' });
    } else {
      setPushNote({ text: r.message, err: true });
    }
    setPushBusy(false);
  }

  async function testUrl() {
    setUrlBusy(true);
    try {
      await api.testUrl(url);
      setUrlNote({ text: 'Connected. The backend is working.', ok: true });
    } catch (e) {
      setUrlNote({ text: e instanceof Error ? e.message : 'Could not connect.', err: true });
    }
    setUrlBusy(false);
  }

  function saveUrl() {
    const v = url.trim();
    if (v && !/^https:\/\/script\.google(usercontent)?\.com\/.+/.test(v)) {
      setUrlNote({ text: 'This does not look like an Apps Script web app URL. It should start with https://script.google.com/', err: true });
      return;
    }
    setPrefs({ backendUrl: v });
    setUrlNote({ text: 'Saved.', ok: true });
    toast('Backend URL saved.', 'ok');
    setTimeout(refreshSite, 100);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }} keyboardShouldPersistTaps="handled">
        <H2 style={{ marginBottom: 0 }}>Settings</H2>

        <Card>
          <H3>Change the owner password</H3>
          <Small style={{ marginBottom: 10 }}>Used for the app and the website. Stored hashed in your Google Sheet. The default is 1066.</Small>
          <Field label="New password" value={pw1} onChangeText={setPw1} secureTextEntry autoCapitalize="none" maxLength={64} />
          <Field label="Type it again" value={pw2} onChangeText={setPw2} secureTextEntry autoCapitalize="none" maxLength={64} />
          <Btn label="Change password" icon="key-outline" busy={pwBusy} onPress={changePw} />
          <Note text={pwNote.text} err={pwNote.err} />
        </Card>

        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <H3>New enquiry notifications</H3>
              <Small>Get a notification on this phone for every enquiry, even when the app is closed.</Small>
            </View>
            <Switch
              value={prefs.notifications}
              disabled={pushBusy}
              onValueChange={togglePush}
              trackColor={{ true: colors.acc, false: colors.line }}
              thumbColor="#fff"
              accessibilityLabel="New enquiry notifications"
            />
          </View>
          <Note text={pushNote.text} err={pushNote.err} />
        </Card>

        <Card>
          <H3>Backend URL</H3>
          <Small style={{ marginBottom: 10 }}>The Apps Script web app address (ends with /exec). The website uses the same one.</Small>
          <Field label="" accessibilityLabel="Backend URL" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://script.google.com/macros/s/…/exec" />
          <Row>
            <Btn small kind="alt" icon="pulse-outline" label="Test" busy={urlBusy} onPress={testUrl} />
            <Btn small icon="save-outline" label="Save" onPress={saveUrl} />
          </Row>
          <Note text={urlNote.text} err={urlNote.err} ok={urlNote.ok} />
        </Card>

        <Card>
          <H3>Appearance</H3>
          <Segmented<ThemePref>
            value={prefs.theme}
            onChange={(v) => setPrefs({ theme: v })}
            options={[
              { value: 'system', label: 'Follow phone' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </Card>

        <Btn kind="alt" icon="log-out-outline" label="Log out" onPress={lockOwner} />
        <Text style={{ color: colors.mute, fontFamily: fonts.body, fontSize: 13 }}>Version {Constants.expoConfig?.version ?? '1.0.0'}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
