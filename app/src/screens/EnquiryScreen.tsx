import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { api, ApiError } from '../api';
import { Footer } from '../components/Chrome';
import { Btn, Check, Field, H2, Note, Row, Segmented, TicketCard } from '../components/ui';
import { enqueue } from '../offlineQueue';
import { useApp } from '../store';
import { fonts, RADIUS } from '../theme';
import { digits, enquiryText, isEmail, mailLink, newClientId, waLink } from '../utils';

type Result = { kind: 'sent' | 'offline' | 'failed'; name: string; text: string } | null;

export function EnquiryScreen() {
  const { colors, site, t, online, openUrl, info } = useApp();
  const quoteOn = site.settings.features.quote;
  const [mode, setMode] = useState<'enquiry' | 'quote'>('enquiry');
  const [name, setName] = useState('');
  const [cc, setCc] = useState('+91');
  const [num, setNum] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [service, setService] = useState('');
  const [location, setLocation] = useState('');
  const [when, setWhen] = useState('');
  const [budget, setBudget] = useState('');
  const [optin, setOptin] = useState(true);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const s = site.settings;
  const isQuote = quoteOn && mode === 'quote';

  const fullPhone = () => (num.trim().startsWith('+') ? digits(num) : digits(cc) + digits(num).replace(/^0+/, ''));

  async function submit() {
    const phone = fullPhone();
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = t('errName');
    if (digits(num).length < 5 || phone.length < 7 || phone.length > 15) e.phone = t('errPhone');
    if (email.trim() && !isEmail(email)) e.email = t('errEmail');
    if (!message.trim() && !(isQuote && service)) e.message = t('errMessage');
    setErrs(e);
    if (Object.keys(e).length) return;

    const body = isQuote
      ? [
          'Quote request',
          service && 'Service: ' + service,
          location.trim() && 'Site location: ' + location.trim(),
          when.trim() && 'Preferred start: ' + when.trim(),
          budget.trim() && 'Budget: ' + budget.trim(),
          message.trim() && '\nDetails: ' + message.trim(),
        ]
          .filter(Boolean)
          .join('\n')
      : message.trim();

    const payload = { name: name.trim(), phone, email: email.trim(), message: body, optin, type: isQuote ? ('quote' as const) : ('enquiry' as const), clientId: newClientId() };
    const text = enquiryText(payload);
    setBusy(true);
    setResult(null);
    try {
      await api.submitEnquiry(payload);
      setResult({ kind: 'sent', name: payload.name, text });
      setName('');
      setNum('');
      setEmail('');
      setMessage('');
      setService('');
      setLocation('');
      setWhen('');
      setBudget('');
      setOptin(true);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'invalid') {
        setErrs({ form: err.message });
      } else {
        await enqueue(payload);
        const offline = !online || (err instanceof ApiError && (err.code === 'network' || err.code === 'timeout'));
        setResult({ kind: offline ? 'offline' : 'failed', name: payload.name, text });
      }
    }
    setBusy(false);
  }

  const subject = (isQuote ? 'Quote request from ' : 'Enquiry from ') + (result?.name || name);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <View style={{ padding: 20, paddingTop: 28 }}>
          <TicketCard>
            {quoteOn ? (
              <Segmented
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'enquiry', label: t('enquiryTab') },
                  { value: 'quote', label: t('quoteTab') },
                ]}
              />
            ) : null}
            <H2 style={{ fontSize: 30, marginBottom: 12 }}>{isQuote ? t('quoteTitle') : t('sendEnquiry')}</H2>
            <Field label={t('yourName')} value={name} onChangeText={setName} maxLength={80} autoComplete="name" textContentType="name" error={errs.name} />

            <Text style={{ fontFamily: fonts.semi, fontSize: 14, color: colors.ink, marginBottom: 4 }}>{t('phoneLabel')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field
                label=""
                accessibilityLabel="Country code"
                value={cc}
                onChangeText={(v) => setCc('+' + digits(v).slice(0, 4))}
                keyboardType="phone-pad"
                containerStyle={{ width: 80, marginBottom: 0 }}
              />
              <Field
                label=""
                accessibilityLabel={t('phoneLabel')}
                value={num}
                onChangeText={setNum}
                keyboardType="phone-pad"
                maxLength={20}
                placeholder="94434 23792"
                autoComplete="tel"
                textContentType="telephoneNumber"
                containerStyle={{ flex: 1, marginBottom: 0 }}
              />
            </View>
            {errs.phone ? <Text style={{ color: colors.err, fontFamily: fonts.medium, fontSize: 13, marginTop: 4 }}>{errs.phone}</Text> : null}
            <View style={{ height: 12 }} />

            <Field label={t('emailOptional')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" maxLength={120} autoComplete="email" error={errs.email} />

            {isQuote ? (
              <>
                <Text style={{ fontFamily: fonts.semi, fontSize: 14, color: colors.ink, marginBottom: 6 }}>{t('serviceNeeded')}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  {[...site.services.map((x) => x.title), 'Other'].map((title) => {
                    const on = service === title;
                    return (
                      <Pressable
                        key={title}
                        onPress={() => setService(on ? '' : title)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        style={{ borderWidth: 1, borderColor: on ? colors.acc : colors.line, backgroundColor: on ? colors.acc : 'transparent', borderRadius: RADIUS, paddingVertical: 6, paddingHorizontal: 10 }}
                      >
                        <Text style={{ fontFamily: fonts.medium, color: on ? colors.accInk : colors.ink, fontSize: 14 }}>{title}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Field label={t('siteLocation')} value={location} onChangeText={setLocation} maxLength={150} />
                <Field label={t('preferredDate')} value={when} onChangeText={setWhen} maxLength={60} placeholder="e.g. 15 January" />
                <Field label={t('budget')} value={budget} onChangeText={setBudget} maxLength={60} />
              </>
            ) : null}

            <Field label={isQuote ? t('details') : t('whatDoYouNeed')} value={message} onChangeText={setMessage} multiline maxLength={1000} error={errs.message} />
            <Check checked={optin} onChange={setOptin} label={t('optin')} />
            <Btn label={busy ? t('sending') : isQuote ? t('sendQuote') : t('sendEnquiryBtn')} busy={busy} onPress={submit} />
            {errs.form ? <Note text={errs.form} err /> : null}

            {result ? (
              <View>
                <Note
                  ok={result.kind === 'sent'}
                  text={result.kind === 'sent' ? t('thanks', { name: result.name }) : result.kind === 'offline' ? t('offlineSaved') : t('failedSaved')}
                />
                <Row style={{ marginTop: 10 }}>
                  <Btn
                    small
                    kind={result.kind === 'sent' ? 'alt' : 'primary'}
                    icon="logo-whatsapp"
                    label={result.kind === 'sent' ? t('alsoWhatsApp') : t('sendWhatsApp')}
                    onPress={() => openUrl(waLink(s.whatsapp, result.text))}
                  />
                  <Btn
                    small
                    kind="alt"
                    icon="mail-outline"
                    label={result.kind === 'sent' ? t('alsoEmail') : t('sendEmail')}
                    onPress={() => openUrl(mailLink(s.email, subject, result.text))}
                  />
                </Row>
              </View>
            ) : null}

            {s.features.privacy ? (
              <Pressable onPress={() => info(t('privacyTitle'), t('privacyBody'))} accessibilityRole="link" style={{ marginTop: 16 }}>
                <Text style={{ color: colors.mute, fontFamily: fonts.medium, fontSize: 14, textDecorationLine: 'underline' }}>{t('privacy')}</Text>
              </Pressable>
            ) : null}
          </TicketCard>
        </View>
        <Footer />
        <View style={{ height: 70 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
