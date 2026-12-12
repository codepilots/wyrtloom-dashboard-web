import type { FieldSchema, SettingsSchema, Values } from '../api/types';

export interface SettingField {
  key: string;
  schema: FieldSchema;
}

// The settings in the order the plugin gave. Any it did not order come last.
export function fieldsOf(schema: SettingsSchema): SettingField[] {
  const all = schema.properties ?? {};
  const order = (schema['x-order'] ?? []).filter((key) => key in all);
  const rest = Object.keys(all).filter((key) => !order.includes(key));
  return [...order, ...rest].map((key) => ({ key, schema: all[key] }));
}

// How to show a setting. A kind that this page does not know is only shown.
export function controlOf(s: FieldSchema): 'switch' | 'number' | 'choice' | 'text' | 'lines' | 'shown' | 'secret' {
  if (s['x-secret']) return 'secret';
  if (s.readOnly) return 'shown';
  if (s.enum) return 'choice';
  if (s.type === 'boolean') return 'switch';
  if (s.type === 'integer') return 'number';
  if (s.type === 'string') return 'text';
  if (s.type === 'array' && s.items?.type === 'string') return 'lines';
  return 'shown';
}

export function shown(value: unknown): string {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'None';
  if (value === undefined || value === null || value === '') return 'Not set';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

// What the person changed. The server changes only what it is sent.
export function changesOf(before: Values, after: Values): Values {
  return Object.fromEntries(
    Object.entries(after).filter(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key]),
    ),
  );
}
