import React from 'react';
import { View } from 'react-native';
import { useApp } from '../store';
import { RADIUS } from '../theme';
import { Btn, Field, Row, Small } from './ui';

export type ListField<T> = { key: keyof T & string; label: string; multiline?: boolean; numeric?: boolean; max?: number };

/** Edits a list of small records (services, FAQ, reviews): add, edit, move up/down, remove. */
export function ListEditor<T extends Record<string, string | number>>({
  items,
  fields,
  onChange,
  blank,
  addLabel,
}: {
  items: T[];
  fields: ListField<T>[];
  onChange: (items: T[]) => void;
  blank: T;
  addLabel: string;
}) {
  const { colors } = useApp();
  const set = (i: number, key: keyof T, v: string) => onChange(items.map((it, k) => (k === i ? { ...it, [key]: v } : it)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <View>
      {!items.length ? <Small style={{ marginBottom: 10 }}>Nothing here yet.</Small> : null}
      {items.map((it, i) => (
        <View key={i} style={{ borderStartWidth: 4, borderStartColor: colors.acc, borderWidth: 1, borderColor: colors.line, borderRadius: RADIUS, padding: 12, marginBottom: 12 }}>
          {fields.map((f) => (
            <Field
              key={f.key}
              label={f.label}
              value={String(it[f.key] ?? '')}
              onChangeText={(v) => set(i, f.key, f.numeric ? v.replace(/[^0-9]/g, '') : v)}
              multiline={f.multiline}
              keyboardType={f.numeric ? 'number-pad' : 'default'}
              maxLength={f.max}
            />
          ))}
          <Row>
            <Btn small kind="alt" icon="arrow-up" label="Up" onPress={() => move(i, -1)} disabled={i === 0} />
            <Btn small kind="alt" icon="arrow-down" label="Down" onPress={() => move(i, 1)} disabled={i === items.length - 1} />
            <Btn small kind="alt" icon="trash-outline" label="Remove" onPress={() => onChange(items.filter((_, k) => k !== i))} />
          </Row>
        </View>
      ))}
      <Btn small kind="alt" icon="add" label={addLabel} onPress={() => onChange([...items, { ...blank }])} />
    </View>
  );
}
