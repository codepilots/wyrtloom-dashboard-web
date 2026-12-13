import type { ProviderInfo } from '../api/types';

// Choose what runs a card. Only worth showing if there is a choice.
export function ProviderSelect({
  providers,
  value,
  disabled,
  onChange,
}: {
  providers: ProviderInfo[];
  value: string | null;
  disabled?: boolean;
  onChange: (id: string | null) => void;
}) {
  const gone = value !== null && !providers.some((p) => p.id === value);
  if (providers.length < 2 && !gone) return null;
  const chosen = providers.find((p) => p.id === value);
  return (
    <>
      <select
        aria-label="Provider"
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value || null)}
      >
        {providers.map((p) => (
          <option key={p.id ?? ''} value={p.id ?? ''}>
            {p.id ?? 'usual'}: {p.model}
          </option>
        ))}
        {gone && <option value={value}>{value} (no longer set up)</option>}
      </select>
      {chosen?.runs_commands && (
        <span className="muted">
          This is an agent that can run commands on the server.
        </span>
      )}
    </>
  );
}
