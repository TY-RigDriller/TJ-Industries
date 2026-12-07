import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as SMS from 'expo-sms';
import * as MailComposer from 'expo-mail-composer';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { api } from '../../api';
import { Btn, Card, Empty, ErrorBox, Field, H2, H3, Note, Row, Segmented, Small, Tag } from '../../components/ui';
import { DEFAULT_TEMPLATE } from '../../config';
import { useApp } from '../../store';
import { fonts, RADIUS } from '../../theme';
import type { Customer } from '../../types';
import { digits, fillName, isDue, isEmail, remindedText, toCsv, waLink } from '../../utils';

export function CustomersTab() {
  const { colors, confirm, toast, sheet, allowExternal, openUrl } = useApp();
  const [list, setList] = useState<Customer[]>([]);
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);
  const [savedTemplate, setSavedTemplate] = useState(DEFAULT_TEMPLATE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'due'>('all');
  const [search, setSearch] = useState('');
  const [queue, setQueue] = useState<{ items: Customer[]; i: number } | null>(null);

  const [name, setName] = useState('');
  const [cc, setCc] = useState('+91');
  const [num, setNum] = useState('');
  const [email, setEmail] = useState('');
  const [addNote, setAddNote] = useState<{ text: string; err?: boolean }>({ text: '' });
  const [adding, setAdding] = useState(false);
  const [savingTpl, setSavingTpl] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.getCustomers();
      setList(r.customers);
      if (r.template) {
        setTemplate(r.template);
        setSavedTemplate(r.template);
      }
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load customers.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const due = list.filter(isDue);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter(
      (c) => (filter === 'all' || isDue(c)) && (!q || c.name.toLowerCase().includes(q) || c.phone.includes(digits(q) || '\u0000') || c.email.toLowerCase().includes(q)),
    );
  }, [list, filter, search]);

  async function markReminded(phones: string[]) {
    if (!phones.length) return;
    const now = Date.now();
    setList((l) => l.map((c) => (phones.includes(c.phone) ? { ...c, lastReminded: now } : c)));
    try {
      await api.markReminded(phones);
    } catch (e) {
      toast('Reminder sent, but the date could not be saved: ' + (e instanceof Error ? e.message : ''), 'err');
    }
  }

  async function add() {
    const phone = num.trim().startsWith('+') ? digits(num) : digits(cc) + digits(num).replace(/^0+/, '');
    if (digits(num).length < 5 || phone.length < 7) return setAddNote({ text: 'Enter the number with the country code.', err: true });
    if (email.trim() && !isEmail(email)) return setAddNote({ text: 'The email address does not look right.', err: true });
    setAdding(true);
    try {
      await api.addCustomer({ name: name.trim(), phone, email: email.trim() });
      setName('');
      setNum('');
      setEmail('');
      setAddNote({ text: 'Customer added.' });
      load();
    } catch (e) {
      setAddNote({ text: e instanceof Error ? e.message : 'Could not save the number.', err: true });
    }
    setAdding(false);
  }

  async function saveTemplate() {
    setSavingTpl(true);
    try {
      await api.saveTemplate(template);
      setSavedTemplate(template);
      toast('Reminder message saved.', 'ok');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save the message.', 'err');
    }
    setSavingTpl(false);
  }

  async function remindOne(c: Customer) {
    if (await openUrl(waLink(c.phone, fillName(template, c.name)))) markReminded([c.phone]);
  }

  async function remove(c: Customer) {
    const ok = await confirm({ title: 'Remove customer', message: 'Remove ' + (c.name || '+' + c.phone) + ' from your customer list?', okLabel: 'Remove', danger: true });
    if (!ok) return;
    try {
      await api.removeCustomer(c.phone);
      setList((l) => l.filter((x) => x.phone !== c.phone));
      toast('Customer removed.', 'ok');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not remove.', 'err');
    }
  }

  async function sendSms() {
    if (!due.length) return toast('Nobody is due for a reminder this month.', 'info');
    if (!(await SMS.isAvailableAsync())) return toast('This phone cannot send SMS.', 'err');
    allowExternal();
    const { result } = await SMS.sendSMSAsync(
      due.map((c) => '+' + c.phone),
      fillName(template, 'there'),
    );
    if (result !== 'cancelled') {
      markReminded(due.map((c) => c.phone));
      toast('Messaging app opened with ' + due.length + ' numbers. Marked as reminded today.', 'ok');
    }
  }

  async function sendEmail() {
    const withEmail = list.filter((c) => c.email);
    if (!withEmail.length) return toast('None of your customers has an email address yet.', 'info');
    const subject = 'Monthly update from TJ Industries';
    const body = fillName(template, 'there');
    allowExternal();
    if (await MailComposer.isAvailableAsync()) {
      const r = await MailComposer.composeAsync({ bccRecipients: withEmail.map((c) => c.email), subject, body });
      if (r.status === 'cancelled') return;
    } else {
      const ok = await openUrl('mailto:?bcc=' + withEmail.map((c) => c.email).join(',') + '&subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body));
      if (!ok) return;
    }
    markReminded(withEmail.map((c) => c.phone));
    toast('Email opened for ' + withEmail.length + ' customers. Marked as reminded today.', 'ok');
  }

  function startWhatsApp() {
    if (!due.length) return toast('Nobody is due for a reminder this month.', 'info');
    setQueue({ items: due, i: 0 });
    nextWhatsApp({ items: due, i: 0 });
  }

  async function nextWhatsApp(q: { items: Customer[]; i: number }) {
    const c = q.items[q.i];
    if (!c) return;
    setQueue({ items: q.items, i: q.i + 1 });
    if (await openUrl(waLink(c.phone, fillName(template, c.name)))) markReminded([c.phone]);
  }

  function sendAll() {
    sheet({
      title: 'Send Reminder to All',
      message: due.length + ' of ' + list.length + ' customers are due. Choose how to send:',
      options: [
        { icon: 'chatbox-ellipses-outline', label: 'SMS', description: 'Opens your messaging app with all due numbers and the message. Press Send once.', onPress: sendSms },
        { icon: 'mail-outline', label: 'Email', description: 'Opens your mail app with all customer emails in BCC.', onPress: sendEmail },
        { icon: 'logo-whatsapp', label: 'WhatsApp', description: 'Opens each chat in turn with the message filled in (WhatsApp does not allow one-tap bulk sending).', onPress: startWhatsApp },
      ],
    });
  }

  async function exportCsv() {
    try {
      const f = new File(Paths.cache, 'tj-industries-customers.csv');
      await f.write(toCsv(list));
      if (!(await Sharing.isAvailableAsync())) return toast('Sharing is not available on this phone.', 'err');
      allowExternal();
      await Sharing.shareAsync(f.uri, { mimeType: 'text/csv', dialogTitle: 'Customer numbers', UTI: 'public.comma-separated-values-text' });
    } catch (e) {
      toast('Could not create the file: ' + (e instanceof Error ? e.message : ''), 'err');
    }
  }

  const q = queue && queue.i <= queue.items.length ? queue : null;
  const qDone = q ? q.i >= q.items.length : false;
  const qNext = q && !qDone ? q.items[q.i] : null;

  return (
    <FlatList
      data={shown}
      keyExtractor={(c) => c.phone}
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.acc} colors={[colors.acc]} />}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      ListHeaderComponent={
        <View>
          <H2>Customers and monthly reminder</H2>
          {error ? <ErrorBox message={error} onRetry={load} /> : null}

          <Card style={{ marginBottom: 16 }}>
            <H3>Add a customer</H3>
            <Field label="Customer name" value={name} onChangeText={setName} maxLength={80} />
            <Text style={{ fontFamily: fonts.semi, fontSize: 14, color: colors.ink, marginBottom: 4 }}>Number (with country code)</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field label="" accessibilityLabel="Country code" value={cc} onChangeText={(v) => setCc('+' + digits(v).slice(0, 4))} keyboardType="phone-pad" containerStyle={{ width: 80 }} />
              <Field label="" accessibilityLabel="Number" value={num} onChangeText={setNum} keyboardType="phone-pad" maxLength={20} containerStyle={{ flex: 1 }} />
            </View>
            <Field label="Email (optional)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" maxLength={120} />
            <Btn label="Add number" icon="person-add-outline" busy={adding} onPress={add} />
            <Note text={addNote.text} err={addNote.err} />
          </Card>

          <Field label="Monthly reminder message (use {name} for the customer’s name)" value={template} onChangeText={setTemplate} multiline maxLength={1000} />
          {template !== savedTemplate ? <Btn small label="Save message" icon="save-outline" busy={savingTpl} onPress={saveTemplate} style={{ marginTop: -4, marginBottom: 12 }} /> : null}

          {list.length ? (
            <Text style={{ fontFamily: fonts.semi, fontSize: 16, color: colors.ink, marginBottom: 12 }}>
              {due.length} of {list.length} customers are due for this month’s reminder.
            </Text>
          ) : null}

          <Row style={{ marginBottom: 14 }}>
            <Btn label="Send Reminder to All" icon="paper-plane-outline" onPress={sendAll} disabled={!list.length} />
            <Btn small kind="alt" label="Download all numbers (CSV)" icon="download-outline" onPress={exportCsv} disabled={!list.length} />
          </Row>

          {q ? (
            <Card isNew style={{ marginBottom: 14 }}>
              <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.medium, color: colors.ink, fontSize: 15, lineHeight: 22 }}>
                {qDone
                  ? 'Done. WhatsApp was opened for all ' + q.items.length + ' customers. Press send in any chat you have not sent yet.'
                  : 'Opened ' + q.i + ' of ' + q.items.length + '. Press send in WhatsApp, then come back and tap Next for ' + (qNext?.name || '+' + qNext?.phone) + '.'}
              </Text>
              <Row style={{ marginTop: 10 }}>
                {!qDone ? <Btn small icon="logo-whatsapp" label={'Next: ' + (qNext?.name || '+' + qNext?.phone)} onPress={() => nextWhatsApp(q)} /> : null}
                <Btn small kind="alt" label={qDone ? 'Close' : 'Stop'} onPress={() => setQueue(null)} />
              </Row>
            </Card>
          ) : null}

          {list.length ? (
            <>
              <Segmented
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: 'All (' + list.length + ')' },
                  { value: 'due', label: 'Due only (' + due.length + ')' },
                ]}
              />
              <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: RADIUS, backgroundColor: colors.bg, paddingHorizontal: 10, marginBottom: 14 }}>
                <Ionicons name="search" size={18} color={colors.mute} />
                <Field label="" accessibilityLabel="Search customers" placeholder="Search name, number or email" value={search} onChangeText={setSearch} containerStyle={{ flex: 1, marginBottom: 0 }} style={{ borderWidth: 0 }} />
              </View>
            </>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        !loading ? <Empty text={list.length ? 'No customers match.' : 'No customer numbers yet. Numbers from the enquiry form are saved here automatically, or add one above.'} /> : undefined
      }
      renderItem={({ item: c }) => (
        <Card isNew={isDue(c)}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
            <Text style={{ fontFamily: fonts.semi, fontSize: 17, color: colors.ink }}>{c.name || 'No name'}</Text>
            {isDue(c) ? <Tag label="Due" /> : null}
          </View>
          <Small>
            +{c.phone}
            {c.email ? ' · ' + c.email : ''} · {c.source === 'enquiry' ? 'from enquiry form' : 'added by you'} · {remindedText(c)}
          </Small>
          <Row style={{ marginTop: 10 }}>
            <Btn small icon="logo-whatsapp" label="Send reminder" onPress={() => remindOne(c)} />
            <Btn small kind="alt" icon="call-outline" label="Call" onPress={() => openUrl('tel:+' + c.phone)} />
            <Btn small kind="alt" icon="trash-outline" label="Remove" onPress={() => remove(c)} />
          </Row>
        </Card>
      )}
    />
  );
}
