import React, { useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Modal, PanResponder, StatusBar, Text, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store';
import { fonts } from '../theme';
import type { Project } from '../types';
import { Btn, Row } from './ui';

const MAX_SCALE = 4;

const dist = (e: GestureResponderEvent) => {
  const [a, b] = e.nativeEvent.touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
};

/** One photo that can be pinch-zoomed, dragged when zoomed, and double-tapped to zoom in/out. */
function ZoomableImage({ uri, width, height, onZoomChange }: { uri: string; width: number; height: number; onZoomChange: (zoomed: boolean) => void }) {
  const scale = useRef(new Animated.Value(1)).current;
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const s = useRef({ scale: 1, x: 0, y: 0, startScale: 1, startDist: 0, startX: 0, startY: 0, lastTap: 0, pinching: false });

  const clamp = (v: number, sc: number, size: number) => {
    const max = ((sc - 1) * size) / 2;
    return Math.max(-max, Math.min(max, v));
  };

  const apply = (sc: number, x: number, y: number, animate = false) => {
    s.current.scale = sc;
    s.current.x = clamp(x, sc, width);
    s.current.y = clamp(y, sc, height);
    if (animate) {
      Animated.parallel([
        Animated.timing(scale, { toValue: sc, duration: 180, useNativeDriver: true }),
        Animated.timing(tx, { toValue: s.current.x, duration: 180, useNativeDriver: true }),
        Animated.timing(ty, { toValue: s.current.y, duration: 180, useNativeDriver: true }),
      ]).start();
    } else {
      scale.setValue(sc);
      tx.setValue(s.current.x);
      ty.setValue(s.current.y);
    }
    onZoomChange(sc > 1.01);
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: (e) => {
          const now = Date.now();
          if (e.nativeEvent.touches.length === 1) {
            if (now - s.current.lastTap < 280) {
              s.current.lastTap = 0;
              apply(s.current.scale > 1.01 ? 1 : 2.5, 0, 0, true);
              return false;
            }
            s.current.lastTap = now;
          }
          return e.nativeEvent.touches.length === 2 || s.current.scale > 1.01;
        },
        onMoveShouldSetPanResponderCapture: (e) => e.nativeEvent.touches.length === 2 || s.current.scale > 1.01,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          s.current.startScale = s.current.scale;
          s.current.startX = s.current.x;
          s.current.startY = s.current.y;
          s.current.pinching = e.nativeEvent.touches.length === 2;
          if (s.current.pinching) s.current.startDist = dist(e);
        },
        onPanResponderMove: (e, g) => {
          if (e.nativeEvent.touches.length === 2) {
            if (!s.current.pinching) {
              s.current.pinching = true;
              s.current.startDist = dist(e);
              s.current.startScale = s.current.scale;
            }
            const sc = Math.max(1, Math.min(MAX_SCALE, (s.current.startScale * dist(e)) / (s.current.startDist || 1)));
            apply(sc, s.current.x, s.current.y);
          } else if (s.current.scale > 1.01) {
            apply(s.current.scale, s.current.startX + g.dx, s.current.startY + g.dy);
          }
        },
        onPanResponderRelease: () => {
          s.current.pinching = false;
          if (s.current.scale < 1.05) apply(1, 0, 0, true);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, height],
  );

  return (
    <View style={{ width, height, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }} {...responder.panHandlers}>
      <Animated.View style={{ width, height, transform: [{ translateX: tx }, { translateY: ty }, { scale }] }}>
        <Image source={{ uri }} style={{ width, height }} contentFit="contain" transition={150} accessibilityIgnoresInvertColors />
      </Animated.View>
    </View>
  );
}

export function PhotoViewer({ project, index, onClose }: { project: Project | null; index: number; onClose: () => void }) {
  const { t } = useApp();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(index);
  const [zoomed, setZoomed] = useState(false);
  const list = useRef<FlatList>(null);

  React.useEffect(() => {
    setI(index);
  }, [index, project]);

  if (!project) return null;
  const n = project.photos.length;
  const bottomH = 150 + insets.bottom;
  const imgH = height - bottomH - insets.top - 48;

  const go = (d: number) => {
    const next = (i + d + n) % n;
    setI(next);
    setZoomed(false);
    list.current?.scrollToIndex({ index: next, animated: true });
  };

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar barStyle="light-content" />
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <View style={{ height: insets.top + 48, paddingTop: insets.top, alignItems: 'center', justifyContent: 'center' }}>
          {n > 1 ? (
            <Text accessibilityLiveRegion="polite" style={{ color: '#fff', fontFamily: fonts.semi, fontSize: 16 }}>
              {t('photoOf', { i: i + 1, n })}
            </Text>
          ) : null}
        </View>
        <FlatList
          ref={list}
          data={project.photos}
          keyExtractor={(p) => p.id}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed && n > 1}
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={Math.min(index, n - 1)}
          getItemLayout={(_, k) => ({ length: width, offset: width * k, index: k })}
          onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => <ZoomableImage uri={item.url} width={width} height={imgH} onZoomChange={setZoomed} />}
        />
        <View style={{ backgroundColor: '#111', padding: 16, paddingBottom: 16 + insets.bottom, height: bottomH }}>
          <Text style={{ color: '#fff', fontFamily: fonts.head, fontSize: 22 }} numberOfLines={1}>
            {project.title}
          </Text>
          {project.description ? (
            <Text style={{ color: '#c9d3d6', fontFamily: fonts.body, fontSize: 14 }} numberOfLines={2}>
              {project.description}
            </Text>
          ) : null}
          <Row style={{ marginTop: 10 }}>
            {n > 1 ? <Btn small kind="onSteel" icon="chevron-back" label={t('previous')} onPress={() => go(-1)} /> : null}
            {n > 1 ? <Btn small kind="onSteel" icon="chevron-forward" label={t('next')} onPress={() => go(1)} /> : null}
            <Btn small icon="close" label={t('close')} onPress={onClose} />
          </Row>
        </View>
      </View>
    </Modal>
  );
}
