import { useState } from 'react';
import { changesOf, controlOf, fieldsOf, shown, type SettingField } from '../lib/settings';
import type { SettingsSchema, Values } from '../api/types';

// A form made from what a plugin says about its settings. It knows no plugin.
export function SettingsForm({
  id,
  schema,
  values,
  editable,
  busy,
  onSave,
}: {
  id: string;
  schema: SettingsSchema;
  values: Values;
  editable: boolean;
  busy: boolean;
  onSave: (changes: Values) => void;
}) {
  // Only what was touched, so that a reload shows the rest as it is now.
  const [edits, setEdits] = useState<Values>({});
  const fields = fieldsOf(schema);
  const changes = changesOf(values, edits);
  const canSave = editable && fields.some((f) => !['shown', 'secret'].includes(controlOf(f.schema)));

  return (
    <form
      className="settings-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(changes);
      }}
    >
      <SettingFields
        id={id}
        schema={schema}
        values={{ ...values, ...edits }}
        editable={editable}
        onChange={(key, value) => setEdits({ ...edits, [key]: value })}
      />
      {canSave && (
        <div className="row">
          <button type="submit" disabled={busy || Object.keys(changes).length === 0}>
            Save
          </button>
          {Object.keys(changes).length > 0 && (
            <button type="button" className="ghost" onClick={() => setEdits({})}>
              Undo changes
            </button>
          )}
        </div>
      )}
    </form>
  );
}

// The fields alone, for use in another form.
export function SettingFields({
  id,
  schema,
  values,
  editable,
  onChange,
}: {
  id: string;
  schema: SettingsSchema;
  values: Values;
  editable: boolean;
  onChange: (key: string, value: unknown) => void;
}) {
  return fieldsOf(schema).map((field) => (
    <Setting
      key={field.key}
      id={`${id}-${field.key}`}
      field={field}
      value={values[field.key]}
      editable={editable}
      onChange={(value) => onChange(field.key, value)}
    />
  ));
}

function Setting({
  id,
  field: { key, schema },
  value,
  editable,
  onChange,
}: {
  id: string;
  field: SettingField;
  value: unknown;
  editable: boolean;
  onChange: (value: unknown) => void;
}) {
  const control = controlOf(schema);
  const about = schema.description && (
    <div className="muted" id={`${id}-about`}>
      {schema.description}
    </div>
  );
  const title = schema.title || key;
  const common = { id, 'aria-describedby': about ? `${id}-about` : undefined };

  if (!editable || control === 'shown' || control === 'secret') {
    return (
      <div className="setting">
        <div>{title}</div>
        <div className="mono wrap">
          {control === 'secret' ? (value ? 'Set' : 'Not set') : shown(value)}
        </div>
        {about}
      </div>
    );
  }
  if (control === 'switch') {
    return (
      <div className="setting">
        <label className="check-line">
          <input
            {...common}
            type="checkbox"
            checked={value === true}
            onChange={(e) => onChange(e.target.checked)}
          />
          {title}
        </label>
        {about}
      </div>
    );
  }
  return (
    <div className="setting">
      <label htmlFor={id}>{title}</label>
      {control === 'choice' && (
        <select {...common} value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {schema.enum?.map((word) => <option key={word}>{word}</option>)}
        </select>
      )}
      {control === 'number' && (
        <input
          {...common}
          type="number"
          required
          step={1}
          min={schema.minimum}
          max={schema.maximum}
          value={typeof value === 'number' ? value : ''}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        />
      )}
      {control === 'text' && (
        <input
          {...common}
          maxLength={schema.maxLength}
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {control === 'lines' && (
        <textarea
          {...common}
          rows={3}
          value={Array.isArray(value) ? value.join('\n') : ''}
          onChange={(e) => onChange(e.target.value === '' ? [] : e.target.value.split('\n'))}
        />
      )}
      {about}
    </div>
  );
}
