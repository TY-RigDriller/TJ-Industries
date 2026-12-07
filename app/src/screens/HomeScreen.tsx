import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { BeforeAfter } from '../components/BeforeAfter';
import { Footer } from '../components/Chrome';
import { PhotoViewer } from '../components/PhotoViewer';
import { Btn, Empty, H1, H2, H3, P, Row, Section, ServiceItem } from '../components/ui';
import { useApp } from '../store';
import { fonts, RADIUS } from '../theme';
import type { Project } from '../types';

export function HomeScreen() {
  const { colors, site, t, setTab, refreshSite, openUrl } = useApp();
  const { width } = useWindowDimensions();
  const [viewer, setViewer] = useState<{ p: Project; i: number } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const s = site.settings;
  const f = s.features;

  // Up to 6 photos: the first photo of every project, then the second of every project, and so on.
  const recent: { p: Project; i: number }[] = [];
  for (let r = 0; recent.length < 6; r++) {
    let any = false;
    for (const p of site.projects) {
      if (recent.length < 6 && p.photos[r]) {
        recent.push({ p, i: r });
        any = true;
      }
    }
    if (!any) break;
  }
  const cell = Math.floor((width - 40 - 20) / 3);
  const ba = f.beforeAfter ? site.projects.find((p) => p.beforeAfter && p.photos.length >= 2) : undefined;

  return (
    <>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await refreshSite();
              setRefreshing(false);
            }}
            tintColor={colors.acc}
            colors={[colors.acc]}
          />
        }
      >
        <View style={{ backgroundColor: colors.steel, paddingHorizontal: 20, paddingTop: 40, paddingBottom: 48 }}>
          <H1 style={{ color: colors.steelInk }}>{s.tagline}</H1>
          <P style={{ color: colors.steelInk, opacity: 0.9, fontSize: 18, lineHeight: 27, marginTop: 16 }}>{s.sub}</P>
          <Row style={{ marginTop: 26 }}>
            <Btn label={t('sendEnquiry')} onPress={() => setTab('enquiry')} />
            <Btn label={t('seeProjects')} kind="onSteel" onPress={() => setTab('projects')} />
          </Row>
        </View>

        {recent.length ? (
          <Section>
            <H2 style={{ marginBottom: 4 }}>{t('recentWork')}</H2>
            <P mute style={{ marginBottom: 16 }}>
              {t('recentWorkSub')}
            </P>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {recent.map((x) => (
                <Pressable
                  key={x.p.id + x.i}
                  onPress={() => setViewer(x)}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={'View photo from ' + x.p.title}
                  style={{ width: cell, height: cell, backgroundColor: colors.line, borderRadius: 3, overflow: 'hidden' }}
                >
                  <Image source={{ uri: x.p.photos[x.i].thumb }} style={{ width: cell, height: cell }} contentFit="cover" transition={150} />
                </Pressable>
              ))}
            </View>
            <Btn kind="alt" label={t('viewGallery')} onPress={() => setTab('projects')} style={{ marginTop: 16 }} />
          </Section>
        ) : null}

        {ba ? (
          <Section card>
            <H2>{t('beforeAfter')}</H2>
            <BeforeAfter project={ba} />
          </Section>
        ) : null}

        {f.about && s.about ? (
          <Section>
            <H2>{t('aboutUs')}</H2>
            <View style={{ borderStartWidth: 4, borderStartColor: colors.acc, paddingStart: 16 }}>
              <P>{s.about}</P>
            </View>
          </Section>
        ) : null}

        {f.reviews && s.reviews.length ? (
          <Section card>
            <H2>{t('reviews')}</H2>
            {s.reviews.map((r, k) => (
              <View key={k} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: RADIUS, padding: 14, marginBottom: 12 }}>
                <Row style={{ gap: 2, marginBottom: 6 }}>
                  {Array.from({ length: 5 }).map((_, j) => (
                    <Ionicons key={j} name={j < r.rating ? 'star' : 'star-outline'} size={16} color={colors.acc} />
                  ))}
                </Row>
                <P>“{r.text}”</P>
                {r.name ? <Text style={{ fontFamily: fonts.semi, color: colors.mute, marginTop: 6 }}>— {r.name}</Text> : null}
              </View>
            ))}
          </Section>
        ) : null}

        {f.faq && s.faq.length ? (
          <Section>
            <H2>{t('faq')}</H2>
            {s.faq.map((q, k) => (
              <View key={k} style={{ borderBottomWidth: 1, borderBottomColor: colors.line }}>
                <Pressable
                  onPress={() => setOpenFaq(openFaq === k ? null : k)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: openFaq === k }}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 10 }}
                >
                  <Text style={{ flex: 1, fontFamily: fonts.semi, fontSize: 16, color: colors.ink }}>{q.q}</Text>
                  <Ionicons name={openFaq === k ? 'remove' : 'add'} size={22} color={colors.acc} />
                </Pressable>
                {openFaq === k ? <P mute style={{ paddingBottom: 14 }}>{q.a}</P> : null}
              </View>
            ))}
          </Section>
        ) : null}

        {f.map || (f.profilePdf && s.profilePdfUrl) ? (
          <Section card>
            {f.map ? (
              <>
                <H2>{t('findUs')}</H2>
                {s.address ? <P style={{ marginBottom: 12 }}>{s.address}</P> : null}
                <Btn
                  icon="navigate"
                  label={t('directions')}
                  onPress={() => openUrl('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(s.mapsQuery || s.address))}
                />
              </>
            ) : null}
            {f.profilePdf && s.profilePdfUrl ? (
              <Btn kind="alt" icon="document-text-outline" label={t('profilePdf')} onPress={() => openUrl(s.profilePdfUrl)} style={{ marginTop: 16 }} />
            ) : null}
          </Section>
        ) : null}

        <Footer />
        <View style={{ height: 70 }} />
      </ScrollView>
      <PhotoViewer project={viewer?.p ?? null} index={viewer?.i ?? 0} onClose={() => setViewer(null)} />
    </>
  );
}

export function ServicesScreen() {
  const { site, t, refreshSite, colors } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  return (
    <ScrollView
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await refreshSite();
            setRefreshing(false);
          }}
          tintColor={colors.acc}
          colors={[colors.acc]}
        />
      }
    >
      <Section>
        <H2>{t('whatWeDo')}</H2>
        {site.services.length ? site.services.map((s, k) => <ServiceItem key={k} title={s.title} text={s.description} />) : <Empty text={t('noServices')} />}
      </Section>
      <Footer />
      <View style={{ height: 70 }} />
    </ScrollView>
  );
}

export function ProjectsScreen() {
  const { site, t, refreshSite, colors } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const [viewer, setViewer] = useState<{ p: Project; i: number } | null>(null);
  const { width } = useWindowDimensions();
  const coverW = width - 40;

  return (
    <>
      <ScrollView
        style={{ backgroundColor: colors.card }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await refreshSite();
              setRefreshing(false);
            }}
            tintColor={colors.acc}
            colors={[colors.acc]}
          />
        }
      >
        <Section card>
          <H2 style={{ marginBottom: 4 }}>{t('projectGallery')}</H2>
          <P mute style={{ marginBottom: 18 }}>
            {t('projectGallerySub')}
          </P>
          {!site.projects.length ? <Empty text={t('noProjects')} /> : null}
          {site.projects.map((p) => (
            <View key={p.id} style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: RADIUS, overflow: 'hidden', marginBottom: 20 }}>
              <Pressable onPress={() => setViewer({ p, i: 0 })} accessibilityRole="imagebutton" accessibilityLabel={'View photos of ' + p.title}>
                <Image source={{ uri: p.photos[0].url }} style={{ width: coverW, height: coverW * 0.75, backgroundColor: colors.line }} contentFit="cover" transition={150} />
                {p.photos.length > 1 ? (
                  <View style={{ position: 'absolute', right: 8, bottom: 8, backgroundColor: colors.ink, borderRadius: 3, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ color: colors.bg, fontFamily: fonts.semi, fontSize: 13 }}>{t('photos', { n: p.photos.length })}</Text>
                  </View>
                ) : null}
              </Pressable>
              <View style={{ padding: 14, paddingTop: 12 }}>
                <H3>{p.title}</H3>
                {p.description ? <P mute>{p.description}</P> : null}
              </View>
            </View>
          ))}
        </Section>
        <Footer />
        <View style={{ height: 70 }} />
      </ScrollView>
      <PhotoViewer project={viewer?.p ?? null} index={viewer?.i ?? 0} onClose={() => setViewer(null)} />
    </>
  );
}
