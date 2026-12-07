import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store';
import { fonts, RADIUS } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/* ---------- text ---------- */

export function H1({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const { colors } = useApp();
  return <Text style={[{ fontFamily: fonts.head, fontSize: 48, lineHeight: 50, color: colors.ink }, style]}>{children}</Text>;
}

export function H2({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const { colors } = useApp();
  return <Text style={[{ fontFamily: fonts.head, fontSize: 34, lineHeight: 36, color: colors.ink, marginBottom: 14 }, style]}>{children}</Text>;
}

export function H3({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const { colors } = useApp();
  return <Text style={[{ fontFamily: fonts.head, fontSize: 22, lineHeight: 24, color: colors.ink, marginBottom: 4 }, style]}>{children}</Text>;
}

export function P({ children, mute, style, numberOfLines }: { children: React.ReactNode; mute?: boolean; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const { colors } = useApp();
  return (
    <Text numberOfLines={numberOfLines} style={[{ fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: mute ? colors.mute : colors.ink }, style]}>
      {children}
    </Text>
  );
}

export function Small({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const { colors } = useApp();
  return <Text style={[{ fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.mute }, style]}>{children}</Text>;
}

export function Note({ text, err, ok }: { text: string; err?: boolean; ok?: boolean }) {
  const { colors } = useApp();
  if (!text) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, marginTop: 12, color: err ? colors.err : ok ? colors.ok : colors.ink }}>
      {text}
    </Text>
  );
}

/* ---------- buttons ---------- */

type BtnProps = {
  label: string;
  onPress?: () => void;
  kind?: 'primary' | 'alt' | 'onSteel' | 'danger';
  small?: boolean;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Btn({ label, onPress, kind = 'primary', small, icon, disabled, busy, style, accessibilityLabel }: BtnProps) {
  const { colors } = useApp();
  const bg = kind === 'primary' ? colors.acc : kind === 'danger' ? colors.err : 'transparent';
  const fg = kind === 'primary' ? colors.accInk : kind === 'danger' ? '#fff' : kind === 'onSteel' ? colors.steelInk : colors.ink;
  const border = kind === 'alt' ? colors.line : kind === 'onSteel' ? colors.steelInk : bg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: !!(disabled || busy) }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderColor: border,
          borderWidth: 1,
          borderRadius: RADIUS,
          paddingVertical: small ? 7 : 12,
          paddingHorizontal: small ? 11 : 18,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: disabled || busy ? 0.6 : pressed ? 0.8 : 1,
          alignSelf: 'flex-start',
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={{ color: fg, fontFamily: fonts.semi, fontSize: small ? 14 : 16 }}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }, style]}>{children}</View>;
}

/* ---------- form ---------- */

type FieldProps = TextInputProps & { label: string; error?: string; containerStyle?: StyleProp<ViewStyle> };

export function Field({ label, error, containerStyle, multiline, style, ...rest }: FieldProps) {
  const { colors, rtl } = useApp();
  return (
    <View style={[{ marginBottom: 12 }, containerStyle]}>
      {label ? <Text style={{ fontFamily: fonts.semi, fontSize: 14, color: colors.ink, marginBottom: 4 }}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.mute}
        multiline={multiline}
        style={[
          {
            borderWidth: 1,
            borderColor: error ? colors.err : colors.line,
            borderRadius: RADIUS,
            backgroundColor: colors.bg,
            color: colors.ink,
            paddingHorizontal: 12,
            paddingVertical: 10,
            fontFamily: fonts.body,
            fontSize: 16,
            minHeight: multiline ? 96 : undefined,
            textAlignVertical: multiline ? 'top' : 'center',
            textAlign: rtl ? 'right' : 'left',
          },
          style,
        ]}
        {...rest}
      />
      {error ? <Text style={{ color: colors.err, fontFamily: fonts.medium, fontSize: 13, marginTop: 4 }}>{error}</Text> : null}
    </View>
  );
}

export function Check({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 14 }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          marginTop: 1,
          borderRadius: 3,
          borderWidth: 2,
          borderColor: checked ? colors.acc : colors.line,
          backgroundColor: checked ? colors.acc : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? <Ionicons name="checkmark" size={16} color={colors.accInk} /> : null}
      </View>
      <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.mute }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const { colors } = useApp();
  return (
    <Row style={{ marginBottom: 14 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{ paddingVertical: 7, paddingHorizontal: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: on ? colors.ink : colors.line, backgroundColor: on ? colors.ink : 'transparent' }}
          >
            <Text style={{ fontFamily: fonts.semi, fontSize: 14, color: on ? colors.bg : colors.ink }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </Row>
  );
}

/* ---------- blocks ---------- */

export function Tag({ label }: { label: string }) {
  const { colors } = useApp();
  return (
    <View style={{ backgroundColor: colors.acc, borderRadius: 3, paddingHorizontal: 8, paddingVertical: 1, marginStart: 6, alignSelf: 'center' }}>
      <Text style={{ color: colors.accInk, fontFamily: fonts.semi, fontSize: 13 }}>{label}</Text>
    </View>
  );
}

export function Card({ children, style, accent, isNew }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; accent?: 'ticket' | 'top'; isNew?: boolean }) {
  const { colors } = useApp();
  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderRadius: RADIUS,
          borderWidth: 1,
          borderColor: colors.line,
          padding: 16,
        },
        accent === 'ticket' && { borderTopWidth: 4, borderTopColor: colors.acc, borderStyle: 'dashed' },
        accent === 'top' && { borderTopWidth: 4, borderTopColor: colors.acc },
        isNew && { borderLeftWidth: 5, borderLeftColor: colors.acc },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** The HTML's dashed orange top border. React Native can't dash a single side, so it is drawn as a strip of dashes. */
export function TicketCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useApp();
  return (
    <View style={[{ backgroundColor: colors.card, borderRadius: RADIUS, overflow: 'hidden' }, style]}>
      <View style={{ flexDirection: 'row', height: 4, overflow: 'hidden' }}>
        {Array.from({ length: 60 }).map((_, i) => (
          <View key={i} style={{ width: 12, height: 4, marginRight: 6, backgroundColor: colors.acc }} />
        ))}
      </View>
      <View style={{ padding: 20 }}>{children}</View>
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  const { colors } = useApp();
  return (
    <View style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: colors.line, borderRadius: RADIUS, padding: 24 }}>
      <Text style={{ color: colors.mute, fontFamily: fonts.body, fontSize: 16 }}>{text}</Text>
    </View>
  );
}

export function ServiceItem({ title, text }: { title: string; text: string }) {
  const { colors } = useApp();
  return (
    <View style={{ borderStartWidth: 4, borderStartColor: colors.acc, paddingStart: 16, marginBottom: 22 }}>
      <H3>{title}</H3>
      {text ? <P mute>{text}</P> : null}
    </View>
  );
}

export function Section({ children, style, card }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; card?: boolean }) {
  const { colors } = useApp();
  return <View style={[{ paddingHorizontal: 20, paddingVertical: 32 }, card && { backgroundColor: colors.card }, style]}>{children}</View>;
}

export function ErrorBox({ message, onRetry, extra }: { message: string; onRetry?: () => void; extra?: React.ReactNode }) {
  const { colors } = useApp();
  return (
    <View style={{ borderWidth: 1, borderColor: colors.err, borderLeftWidth: 5, borderRadius: RADIUS, padding: 12, marginTop: 12, backgroundColor: colors.card }}>
      <Text style={{ color: colors.err, fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 }}>{message}</Text>
      <Row style={{ marginTop: 10 }}>
        {onRetry ? <Btn small label="Retry" icon="refresh" onPress={onRetry} /> : null}
        {extra}
      </Row>
    </View>
  );
}
