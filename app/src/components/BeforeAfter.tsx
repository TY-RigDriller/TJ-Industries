import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store';
import { fonts } from '../theme';
import type { Project } from '../types';

/** Drag the handle left/right to compare the "before" (photo 1) and "after" (photo 2) of a project. */
export function BeforeAfter({ project }: { project: Project }) {
  const { colors, t } = useApp();
  const [w, setW] = useState(0);
  const [pos, setPos] = useState(0.5);
  const start = useRef(0.5);
  const posRef = useRef(0.5);
  posRef.current = pos;
  const h = Math.round(w * 0.75);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const p = Math.max(0, Math.min(1, e.nativeEvent.locationX / (w || 1)));
          start.current = p;
          setPos(p);
        },
        onPanResponderMove: (_, g) => setPos(Math.max(0, Math.min(1, start.current + g.dx / (w || 1)))),
      }),
    [w],
  );

  const [before, after] = project.photos;
  return (
    <View>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={{ width: '100%', height: h || 240, backgroundColor: colors.line, overflow: 'hidden', borderRadius: 4 }}
        {...responder.panHandlers}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t('beforeAfter') + ': ' + project.title}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(pos * 100) }}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment') setPos((p) => Math.min(1, p + 0.1));
          if (e.nativeEvent.actionName === 'decrement') setPos((p) => Math.max(0, p - 0.1));
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      >
        <Image source={{ uri: after.url }} style={{ position: 'absolute', width: w, height: h }} contentFit="cover" />
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w * pos, overflow: 'hidden' }}>
          <Image source={{ uri: before.url }} style={{ width: w, height: h }} contentFit="cover" />
        </View>
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: w * pos - 2, width: 4, backgroundColor: colors.acc }} />
        <View
          style={{
            position: 'absolute',
            top: h / 2 - 20,
            left: w * pos - 20,
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: colors.acc,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="code-outline" size={22} color={colors.accInk} />
        </View>
        <Text style={[label, { left: 8, backgroundColor: colors.ink, color: colors.bg }]}>{t('before')}</Text>
        <Text style={[label, { right: 8, backgroundColor: colors.ink, color: colors.bg }]}>{t('after')}</Text>
      </View>
      <Text style={{ color: colors.mute, fontFamily: fonts.body, fontSize: 14, marginTop: 6 }}>
        {project.title} — {t('dragToCompare')}
      </Text>
    </View>
  );
}

const label = { position: 'absolute' as const, top: 8, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 3, fontFamily: fonts.semi, fontSize: 13, overflow: 'hidden' as const };
