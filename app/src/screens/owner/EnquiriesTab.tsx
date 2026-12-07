import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api, ApiError } from '../../api';
import { Btn, Card, Check, Empty, ErrorBox, Field, H2, Note, P, Row, Small, Tag } from '../../components/ui';
import { setBadge } from '../../notifications';
import { useApp } from '../../store';
import { fonts } from '../../theme';
import type { Enquiry } from '../../types';
import { digits, fmtDateTime, isEmail, mailLink, parseEnquiryText, waLink } from '../../utils';

function PasteForm({ onSaved }: { onSaved: () => void }) {
  const { colors } = useApp();
  const [open, setOpen] = useState(false);
  const [paste, setPaste] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [optin, setOptin] = useState(true);
  const [note, setNote] = useState<{ text: string; err?: boolean }>({ text: '' });
  const [busy, setBusy] = useState(false);

  const onPaste = (v: string) => {
    setPaste(v);
    const r = parseEnquiryText(v);
    if (!r) return;
    if (r.name) setName(r.name);
    if (r.phone) setPhone(r.phone);
    setEmail(r.email);
    if (r.message) setMessage(r.message);
    if (r.optin !== undefined) setOptin(r.optin);
  };

  async function save() {
    const ph = digits(phone);
    if (!name.trim() || ph.length < 7) return setNote({ text: 'Enter the name and the number with the country code.', err: true });
    if (email.trim() && !isEmail(email)) return setNote({ text: 'The email address does not look right.', err: true });
    setBusy(true);
    try {
      await api.addEnquiry({ name: name.trim(), phone: ph, email: email.trim(), message: message.trim() || '(no message)', optin });
      setPaste('');
      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
      setOptin(true);
      setNote({ text: 'Saved. It now shows in your enquiries list' + (optin ? ' and your customer list.' : '.') });
      onSaved();
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : 'Could not save. Please try again.', err: true });
    }
    setBusy(false);
  }

  return (
    <View style={{ marginBottom: 16 }}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 4, padding: 10, alignSelf: 'flex-start' }}
      >
        <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={16} color={colors.ink} />
        <Text style={{ fontFamily: fonts.semi, color: colors.ink, fontSize: 14 }}>Add an enquiry received on WhatsApp or email</Text>
      </Pressable>
      {open ? (
        <Card style={{ marginTop: 10 }}>
          <Field label="Paste the message here (it fills the boxes below)" value={paste} onChangeText={onPaste} multiline maxLength={1500} />
          <Field label="Name" value={name} onChangeText={setName} maxLength={80} />
          <Field label="Number (with country code)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={20} placeholder="+91 94434 23792" />
          <Field label="Email (optional)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" maxLength={120} />
          <Field label="Message" value={message} onChangeText={setMessage} multiline maxLength={1000} />
          <Check checked={optin} onChange={setOptin} label="Save the number for monthly reminders" />
          <Btn label="Save to my lists" busy={busy} onPress={save} />
          <Note text={note.text} err={note.err} />
        </Card>
      ) : null}
    </View>
  );
}

export function EnquiriesTab() {
  const { colors, setUnread, notificationTick, pendingEnquiryId, setPendingEnquiryId, confirm, toast, openUrl } = useApp();
  const [list, setList] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [highlight, setHighlight] = useState<string | null>(null);
  const ref = useRef<FlatList<Enquiry>>(null);

  const apply = useCallback(
    (items: Enquiry[]) => {
      setList(items);
      const n = items.filter((e) => !e.read).length;
      setUnread(n);
      setBadge(n);
    },
    [setUnread],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.getEnquiries();
      apply(r.enquiries);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load enquiries.');
    }
    setLoading(false);
  }, [apply]);

  useEffect(() => {
    load();
  }, [load, notificationTick]);

  // Opened from a notification: jump to that enquiry.
  useEffect(() => {
    if (!pendingEnquiryId || !list.length) return;
    const idx = list.findIndex((e) => e.id === pendingEnquiryId);
    if (idx >= 0) {
      setHighlight(pendingEnquiryId);
      setTimeout(() => ref.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.1 }), 300);
      setTimeout(() => setHighlight(null), 4000);
    }
    setPendingEnquiryId(null);
  }, [pendingEnquiryId, list, setPendingEnquiryId]);

  async function markRead(e: Enquiry) {
    apply(list.map((x) => (x.id === e.id ? { ...x, read: true } : x)));
    try {
      await api.markRead(e.id);
    } catch (err) {
      apply(list);
      toast(err instanceof Error ? err.message : 'Could not update.', 'err');
    }
  }

  async function remove(e: Enquiry) {
    const ok = await confirm({ title: 'Delete enquiry', message: 'Delete the enquiry from ' + e.name + '? This cannot be undone.', okLabel: 'Delete', danger: true });
    if (!ok) return;
    const before = list;
    apply(list.filter((x) => x.id !== e.id));
    try {
      await api.deleteEnquiry(e.id);
      toast('Enquiry deleted.', 'ok');
    } catch (err) {
      apply(before);
      toast(err instanceof Error ? err.message : 'Could not delete.', 'err');
    }
  }

  return (
    <FlatList
      ref={ref}
      data={list}
      keyExtractor={(e) => e.id}
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.acc} colors={[colors.acc]} />}
      onScrollToIndexFailed={(info) => setTimeout(() => ref.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: true }), 200)}
      ListHeaderComponent={
        <View>
          <H2>Enquiries</H2>
          <PasteForm onSaved={load} />
          {error ? <ErrorBox message={error} onRetry={load} /> : null}
        </View>
      }
      ListEmptyComponent={!loading && !error ? <Empty text="No enquiries yet. New enquiries from the app and website will appear here." /> : undefined}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item: e }) => (
        <Card isNew={!e.read} style={highlight === e.id ? { borderColor: colors.acc, borderWidth: 2 } : undefined}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
            <Text style={{ fontFamily: fonts.semi, fontSize: 17, color: colors.ink }}>{e.name}</Text>
            {!e.read ? <Tag label="New" /> : null}
            {e.type === 'quote' ? <Tag label="Quote" /> : null}
          </View>
          <Small>
            +{e.phone}
            {e.email ? ' · ' + e.email : ''} · {fmtDateTime(e.createdAt)}
            {e.source === 'manual' ? ' · added by you' : ''}
          </Small>
          <P style={{ marginTop: 6 }}>{e.message}</P>
          <Row style={{ marginTop: 10 }}>
            <Btn small icon="logo-whatsapp" label="Reply on WhatsApp" onPress={() => openUrl(waLink(e.phone, 'Hello ' + e.name + ', thank you for your enquiry to TJ Industries. '))} />
            <Btn small kind="alt" icon="call-outline" label="Call" onPress={() => openUrl('tel:+' + e.phone)} />
            {e.email ? <Btn small kind="alt" icon="mail-outline" label="Email" onPress={() => openUrl(mailLink(e.email, 'Your enquiry to TJ Industries', 'Hello ' + e.name + ',\n\n'))} /> : null}
            {!e.read ? <Btn small kind="alt" icon="checkmark" label="Mark as read" onPress={() => markRead(e)} /> : null}
            <Btn small kind="alt" icon="trash-outline" label="Delete" onPress={() => remove(e)} />
          </Row>
        </Card>
      )}
    />
  );
}

export const isNetworkError = (e: unknown) => e instanceof ApiError && (e.code === 'network' || e.code === 'timeout');
