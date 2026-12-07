import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { api, ApiError } from '../../api';
import { ListEditor } from '../../components/ListEditor';
import { Btn, Card, Check, Empty, ErrorBox, Field, H2, H3, P, Row, Segmented, Small } from '../../components/ui';
import { DEFAULT_FEATURES } from '../../config';
import { useApp } from '../../store';
import { fonts } from '../../theme';
import type { Faq, Features, OwnerSettings, Project, Review, Service } from '../../types';

const FEATURE_LABELS: Record<keyof Features, string> = {
  about: 'About us',
  reviews: 'Customer reviews',
  beforeAfter: 'Before / after photo slider',
  quote: 'Request a quote form',
  map: 'Google Maps directions',
  arabic: 'English / Arabic switch',
  profilePdf: 'Company profile PDF download',
  faq: 'FAQ',
  privacy: 'Privacy note',
};

function ProjectEditor({ p, onDone }: { p: Project; onDone: () => void }) {
  const { colors, askPassword, toast, refreshSite } = useApp();
  const { width } = useWindowDimensions();
  const [title, setTitle] = useState(p.title);
  const [desc, setDesc] = useState(p.description);
  const [ba, setBa] = useState(p.beforeAfter);
  const [photos, setPhotos] = useState(p.photos);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const cell = Math.floor((width - 40 - 34 - 16) / 3);

  async function save() {
    if (!title.trim()) return setErr('Enter the project name.');
    if (!photos.length) return setErr('A project needs at least one photo.');
    setBusy(true);
    try {
      await api.updateProject({ id: p.id, title: title.trim(), description: desc.trim(), photoIds: photos.map((x) => x.id), beforeAfter: ba });
      toast('Project saved.', 'ok');
      await refreshSite();
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save.');
    }
    setBusy(false);
  }

  async function del() {
    const ok = await askPassword({
      title: 'Delete project',
      message: 'Delete “' + p.title + '” and all its photos? Enter the password to confirm.',
      okLabel: 'Delete',
      onSubmit: async (pw) => {
        if (!pw) return 'Enter the password.';
        try {
          await api.deleteProject(p.id, pw);
          return null;
        } catch (e) {
          if (e instanceof ApiError && e.code === 'wrong_pin') return 'Wrong password. Try again.';
          return e instanceof Error ? e.message : 'Could not delete the project.';
        }
      },
    });
    if (ok) {
      toast('Project deleted.', 'ok');
      await refreshSite();
      onDone();
    }
  }

  return (
    <View style={{ marginTop: 12 }}>
      <Field label="Project name" value={title} onChangeText={setTitle} maxLength={100} />
      <Field label="Short description (optional)" value={desc} onChangeText={setDesc} multiline maxLength={500} />
      <Small style={{ marginBottom: 6 }}>Photos (tap × to remove a photo)</Small>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {photos.map((ph) => (
          <View key={ph.id}>
            <Image source={{ uri: ph.thumb }} style={{ width: cell, height: cell, borderRadius: 3, backgroundColor: colors.line }} contentFit="cover" />
            <Pressable
              onPress={() => setPhotos((l) => l.filter((x) => x.id !== ph.id))}
              accessibilityLabel="Remove photo"
              hitSlop={8}
              style={{ position: 'absolute', top: 4, right: 4, backgroundColor: colors.ink, borderRadius: 3, paddingHorizontal: 8 }}
            >
              <Text style={{ color: colors.bg, fontSize: 16, fontFamily: fonts.semi }}>×</Text>
            </Pressable>
          </View>
        ))}
      </View>
      {photos.length >= 2 ? <Check checked={ba} onChange={setBa} label="The first two photos are a before / after pair" /> : null}
      {err ? <Text style={{ color: colors.err, fontFamily: fonts.medium, marginBottom: 8 }}>{err}</Text> : null}
      <Row>
        <Btn small icon="save-outline" label="Save changes" busy={busy} onPress={save} />
        <Btn small kind="alt" label="Cancel" onPress={onDone} />
        <Btn small kind="danger" icon="trash-outline" label="Delete project" onPress={del} />
      </Row>
    </View>
  );
}

export function ManageTab() {
  const { colors, site, toast, refreshSite } = useApp();
  const [section, setSection] = useState<'projects' | 'services' | 'content' | 'extras'>('projects');
  const [editing, setEditing] = useState<string | null>(null);
  const [services, setServices] = useState<Service[]>(site.services);
  const [cfg, setCfg] = useState<OwnerSettings | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const [busy, setBusy] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const r = await api.getOwnerSettings();
      setCfg({ ...r.settings, features: { ...DEFAULT_FEATURES, ...(r.settings.features || {}) }, faq: r.settings.faq || [], reviews: r.settings.reviews || [] });
      setLoadErr('');
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : 'Could not load settings.');
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    setServices(site.services);
  }, [site.services]);

  const set = <K extends keyof OwnerSettings>(k: K, v: OwnerSettings[K]) => setCfg((c) => (c ? { ...c, [k]: v } : c));

  async function saveServices() {
    setBusy(true);
    try {
      await api.saveServices(services.filter((s) => s.title.trim()));
      toast('Services saved.', 'ok');
      refreshSite();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save.', 'err');
    }
    setBusy(false);
  }

  async function saveContent(part: 'content' | 'extras') {
    if (!cfg) return;
    setBusy(true);
    try {
      const body =
        part === 'content'
          ? { tagline: cfg.tagline, sub: cfg.sub, about: cfg.about, address: cfg.address, mapsQuery: cfg.mapsQuery, phone: cfg.phone, whatsapp: cfg.whatsapp, email: cfg.email, ownerEmail: cfg.ownerEmail }
          : {
              features: cfg.features,
              faq: cfg.faq,
              reviews: cfg.reviews.map((r) => ({ ...r, rating: Number(r.rating) || 5 })),
              playUrl: cfg.playUrl,
              appStoreUrl: cfg.appStoreUrl,
              apkUrl: cfg.apkUrl,
              profilePdfUrl: cfg.profilePdfUrl,
            };
      const r = await api.saveContent(body);
      setCfg({ ...r.settings, features: { ...DEFAULT_FEATURES, ...(r.settings.features || {}) }, faq: r.settings.faq || [], reviews: r.settings.reviews || [] });
      toast('Saved. The app and website now show the changes.', 'ok');
      refreshSite();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save.', 'err');
    }
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <H2>Manage</H2>
        <Segmented
          value={section}
          onChange={setSection}
          options={[
            { value: 'projects', label: 'Projects' },
            { value: 'services', label: 'Services' },
            { value: 'content', label: 'Tagline & contact' },
            { value: 'extras', label: 'Extra features' },
          ]}
        />

        {section === 'projects' ? (
          site.projects.length ? (
            site.projects.map((p) => (
              <Card key={p.id} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <Image source={{ uri: p.photos[0].thumb }} style={{ width: 64, height: 48, borderRadius: 3, backgroundColor: colors.line }} contentFit="cover" />
                  <View style={{ flex: 1 }}>
                    <H3 style={{ marginBottom: 0 }}>{p.title}</H3>
                    <Small>
                      {p.photos.length} photo{p.photos.length > 1 ? 's' : ''}
                      {p.beforeAfter ? ' · before/after' : ''}
                    </Small>
                  </View>
                  {editing !== p.id ? <Btn small kind="alt" icon="create-outline" label="Edit" onPress={() => setEditing(p.id)} /> : null}
                </View>
                {editing === p.id ? <ProjectEditor p={p} onDone={() => setEditing(null)} /> : null}
              </Card>
            ))
          ) : (
            <Empty text="No projects yet. Add one in the “Add photos” tab." />
          )
        ) : null}

        {section === 'services' ? (
          <>
            <P mute style={{ marginBottom: 12 }}>
              These show on the Services page of the app and website.
            </P>
            <ListEditor<Service>
              items={services}
              onChange={setServices}
              blank={{ title: '', description: '' }}
              addLabel="Add a service"
              fields={[
                { key: 'title', label: 'Service name', max: 80 },
                { key: 'description', label: 'Description', multiline: true, max: 400 },
              ]}
            />
            <Btn label="Save services" icon="save-outline" busy={busy} onPress={saveServices} style={{ marginTop: 16 }} />
          </>
        ) : null}

        {(section === 'content' || section === 'extras') && !cfg ? (
          loadErr ? <ErrorBox message={loadErr} onRetry={loadSettings} /> : <Small>Loading…</Small>
        ) : null}

        {section === 'content' && cfg ? (
          <>
            <Field label="Tagline (home page headline)" value={cfg.tagline} onChangeText={(v) => set('tagline', v)} maxLength={120} />
            <Field label="Sub-line" value={cfg.sub} onChangeText={(v) => set('sub', v)} maxLength={200} multiline />
            <Field label="About us" value={cfg.about} onChangeText={(v) => set('about', v)} maxLength={2000} multiline />
            <Field label="Address (shown in the footer)" value={cfg.address} onChangeText={(v) => set('address', v)} maxLength={300} />
            <Field label="Google Maps search for directions" value={cfg.mapsQuery} onChangeText={(v) => set('mapsQuery', v)} maxLength={200} placeholder="TJ Industries, City" />
            <Field label="Phone shown to customers" value={cfg.phone} onChangeText={(v) => set('phone', v)} keyboardType="phone-pad" maxLength={30} />
            <Field label="WhatsApp number (digits with country code)" value={cfg.whatsapp} onChangeText={(v) => set('whatsapp', v)} keyboardType="phone-pad" maxLength={20} />
            <Field label="Email shown to customers" value={cfg.email} onChangeText={(v) => set('email', v)} keyboardType="email-address" autoCapitalize="none" maxLength={120} />
            <Field label="Send new-enquiry emails to" value={cfg.ownerEmail} onChangeText={(v) => set('ownerEmail', v)} keyboardType="email-address" autoCapitalize="none" maxLength={120} />
            <Btn label="Save" icon="save-outline" busy={busy} onPress={() => saveContent('content')} />
          </>
        ) : null}

        {section === 'extras' && cfg ? (
          <>
            <H3>Switch features on or off</H3>
            <Small style={{ marginBottom: 8 }}>Applies to both the app and the website.</Small>
            {(Object.keys(FEATURE_LABELS) as (keyof Features)[]).map((k) => (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line }}>
                <Text style={{ fontFamily: fonts.medium, fontSize: 15, color: colors.ink, flex: 1 }}>{FEATURE_LABELS[k]}</Text>
                <Switch
                  value={!!cfg.features[k]}
                  onValueChange={(v) => set('features', { ...cfg.features, [k]: v })}
                  trackColor={{ true: colors.acc, false: colors.line }}
                  thumbColor="#fff"
                  accessibilityLabel={FEATURE_LABELS[k]}
                />
              </View>
            ))}

            <H3 style={{ marginTop: 24 }}>FAQ</H3>
            <ListEditor<Faq>
              items={cfg.faq}
              onChange={(v) => set('faq', v)}
              blank={{ q: '', a: '' }}
              addLabel="Add a question"
              fields={[
                { key: 'q', label: 'Question', max: 200 },
                { key: 'a', label: 'Answer', multiline: true, max: 1000 },
              ]}
            />

            <H3 style={{ marginTop: 24 }}>Customer reviews</H3>
            <ListEditor<Review>
              items={cfg.reviews}
              onChange={(v) => set('reviews', v)}
              blank={{ name: '', text: '', rating: 5 }}
              addLabel="Add a review"
              fields={[
                { key: 'name', label: 'Customer name', max: 80 },
                { key: 'text', label: 'Review', multiline: true, max: 600 },
                { key: 'rating', label: 'Stars (1–5)', numeric: true, max: 1 },
              ]}
            />

            <H3 style={{ marginTop: 24 }}>Links</H3>
            <Field label="Company profile PDF link" value={cfg.profilePdfUrl} onChangeText={(v) => set('profilePdfUrl', v)} autoCapitalize="none" placeholder="https://drive.google.com/…" />
            <Field label="Google Play link" value={cfg.playUrl} onChangeText={(v) => set('playUrl', v)} autoCapitalize="none" placeholder="https://play.google.com/store/apps/details?id=…" />
            <Field label="App Store link" value={cfg.appStoreUrl} onChangeText={(v) => set('appStoreUrl', v)} autoCapitalize="none" placeholder="https://apps.apple.com/…" />
            <Field label="Direct APK download link" value={cfg.apkUrl} onChangeText={(v) => set('apkUrl', v)} autoCapitalize="none" placeholder="https://…/tj-industries.apk" />
            <Btn label="Save" icon="save-outline" busy={busy} onPress={() => saveContent('extras')} />
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
