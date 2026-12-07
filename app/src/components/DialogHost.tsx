import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store';
import { fonts, RADIUS } from '../theme';
import { Btn, Row } from './ui';

/** Styled in-app dialogs, password prompt, bottom sheet and toasts (no native alert pop-ups). */
export function DialogHost() {
  const { dialog, closeDialog, colors } = useApp();
  const insets = useSafeAreaInsets();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPw('');
    setErr('');
    setBusy(false);
  }, [dialog]);

  if (!dialog) return null;

  const dismiss = () => {
    if (busy) return;
    closeDialog();
    if (dialog.kind === 'confirm' || dialog.kind === 'password') dialog.resolve(false);
    else dialog.resolve();
  };

  const box = { backgroundColor: colors.card, borderRadius: RADIUS, padding: 20, width: '100%' as const, maxWidth: 420 };
  const title = (s?: string) => (s ? <Text style={{ fontFamily: fonts.head, fontSize: 26, color: colors.ink, marginBottom: 8 }}>{s}</Text> : null);
  const msg = (s: string) => <Text style={{ fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, color: colors.ink, marginBottom: 14 }}>{s}</Text>;

  if (dialog.kind === 'sheet') {
    const { opts } = dialog;
    return (
      <Modal transparent animationType="slide" visible onRequestClose={dismiss} statusBarTranslucent>
        <Pressable style={{ flex: 1, backgroundColor: colors.overlay }} onPress={dismiss} accessibilityLabel="Close" />
        <View style={{ backgroundColor: colors.card, padding: 20, paddingBottom: 20 + insets.bottom, borderTopWidth: 4, borderTopColor: colors.acc }}>
          {title(opts.title)}
          {opts.message ? <Text style={{ fontFamily: fonts.body, color: colors.mute, fontSize: 15, marginBottom: 12 }}>{opts.message}</Text> : null}
          {opts.options.map((o) => (
            <Pressable
              key={o.label}
              accessibilityRole="button"
              onPress={() => {
                closeDialog();
                dialog.resolve();
                o.onPress();
              }}
              style={({ pressed }) => ({
                flexDirection: 'row',
                gap: 14,
                alignItems: 'center',
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: colors.line,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              {o.icon ? <Ionicons name={o.icon as React.ComponentProps<typeof Ionicons>['name']} size={24} color={colors.acc} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.semi, fontSize: 16, color: colors.ink }}>{o.label}</Text>
                {o.description ? <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.mute, marginTop: 2 }}>{o.description}</Text> : null}
              </View>
            </Pressable>
          ))}
          <Btn kind="alt" label="Cancel" onPress={dismiss} style={{ marginTop: 14, alignSelf: 'stretch' }} />
        </View>
      </Modal>
    );
  }

  return (
    <Modal transparent animationType="fade" visible onRequestClose={dismiss} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <View style={box} accessibilityViewIsModal>
          {dialog.kind === 'info' ? (
            <>
              {title(dialog.opts.title)}
              <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.ink, marginBottom: 16 }}>{dialog.opts.message}</Text>
              <Btn label="Close" onPress={dismiss} />
            </>
          ) : dialog.kind === 'confirm' ? (
            <>
              {title(dialog.opts.title)}
              {msg(dialog.opts.message)}
              <Row>
                <Btn
                  label={dialog.opts.okLabel || 'OK'}
                  kind={dialog.opts.danger ? 'danger' : 'primary'}
                  onPress={() => {
                    closeDialog();
                    dialog.resolve(true);
                  }}
                />
                <Btn label={dialog.opts.cancelLabel || 'Cancel'} kind="alt" onPress={dismiss} />
              </Row>
            </>
          ) : (
            <>
              {title(dialog.opts.title)}
              {msg(dialog.opts.message)}
              <Text style={{ fontFamily: fonts.semi, fontSize: 14, color: colors.ink, marginBottom: 4 }}>{dialog.opts.fieldLabel || 'Password'}</Text>
              <TextInput
                autoFocus
                secureTextEntry={!dialog.opts.plain}
                keyboardType={dialog.opts.plain ? 'url' : 'default'}
                placeholder={dialog.opts.placeholder}
                placeholderTextColor={colors.mute}
                value={pw}
                onChangeText={(v) => {
                  setPw(v);
                  setErr('');
                }}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel={dialog.opts.fieldLabel || 'Password'}
                onSubmitEditing={() => submit()}
                style={{
                  borderWidth: 1,
                  borderColor: err ? colors.err : colors.line,
                  borderRadius: RADIUS,
                  backgroundColor: colors.bg,
                  color: colors.ink,
                  padding: 10,
                  fontFamily: fonts.body,
                  fontSize: 18,
                }}
              />
              {err ? <Text style={{ color: colors.err, fontFamily: fonts.medium, fontSize: 15, marginTop: 8 }}>{err}</Text> : null}
              <Row style={{ marginTop: 14 }}>
                <Btn label={dialog.opts.okLabel || 'OK'} busy={busy} onPress={() => submit()} />
                <Btn label="Cancel" kind="alt" onPress={dismiss} disabled={busy} />
              </Row>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  async function submit() {
    if (!dialog || dialog.kind !== 'password' || busy) return;
    setBusy(true);
    const problem = await dialog.opts.onSubmit(pw);
    setBusy(false);
    if (problem) {
      setErr(problem);
      if (!dialog.opts.plain) setPw('');
      return;
    }
    closeDialog();
    dialog.resolve(true);
  }
}

export function Toasts() {
  const { toasts, colors } = useApp();
  const insets = useSafeAreaInsets();
  if (!toasts.length) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 90, gap: 8 }}>
      {toasts.map((t) => (
        <View
          key={t.id}
          accessibilityLiveRegion="polite"
          style={{
            backgroundColor: colors.ink,
            borderLeftWidth: 5,
            borderLeftColor: t.kind === 'err' ? colors.err : t.kind === 'ok' ? colors.ok : colors.acc,
            borderRadius: RADIUS,
            paddingVertical: 12,
            paddingHorizontal: 14,
          }}
        >
          <Text style={{ color: colors.bg, fontFamily: fonts.medium, fontSize: 15 }}>{t.text}</Text>
        </View>
      ))}
    </View>
  );
}
