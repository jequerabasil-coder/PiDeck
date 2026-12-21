import { useEffect, useState } from 'react';
import { Check, List, PenLine } from 'lucide-react';
import { MODEL_OPTIONS } from '../data/seed';
import type { CustomProvider } from '../types';

const CUSTOM_SENTINEL = '__custom__';

interface ModelPickerProps {
  id: string;
  label: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  customProviders: CustomProvider[];
  allowEmpty?: boolean;
  emptyLabel?: string;
  placeholder?: string;
  /** If true, typing updates parent immediately (ideal for draft forms). If false, commits on Save/Enter (ideal for saved cards). */
  liveUpdate?: boolean;
  compact?: boolean;
}

export function ModelPicker({
  id,
  label,
  value,
  onChange,
  customProviders,
  allowEmpty = false,
  emptyLabel = 'Tanpa cadangan',
  placeholder = 'mis. ollama/qwen3:14b atau gpt-4.1',
  liveUpdate = false,
  compact = false,
}: ModelPickerProps) {
  const [customMode, setCustomMode] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const inBuiltIn = MODEL_OPTIONS.includes(value as (typeof MODEL_OPTIONS)[number]);
  const inProviders = customProviders.some((cp) =>
    cp.models.some((m) => `${cp.name}/${m}` === value)
  );
  const isCustomValue = Boolean(value) && !inBuiltIn && !inProviders;

  const commitDraft = () => {
    const cleaned = draft.trim();
    if (!cleaned && !allowEmpty) return;
    onChange(cleaned);
    setCustomMode(false);
  };

  const heightClass = compact ? 'min-h-[42px]' : 'min-h-[44px]';
  const selectToneClass = compact
    ? 'border-slate-200 bg-slate-50 px-2.5 font-mono text-xs text-slate-800 dark:border-[#2E323C] dark:bg-[#111214] dark:text-[#E5E7EB]'
    : 'border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]';

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className={`truncate font-medium ${
            compact
              ? 'text-[11px] text-slate-500 dark:text-[#8E929C]'
              : 'text-xs text-slate-600 dark:text-[#9CA0AA]'
          }`}
        >
          {label}
        </label>
        <button
          type="button"
          onClick={() => {
            if (customMode) {
              setCustomMode(false);
              setDraft(value);
            } else {
              setDraft(value);
              setCustomMode(true);
            }
          }}
          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          {customMode ? (
            <>
              <List className="h-3 w-3" aria-hidden="true" />
              Daftar
            </>
          ) : (
            <>
              <PenLine className="h-3 w-3" aria-hidden="true" />
              Tulis manual
            </>
          )}
        </button>
      </div>

      {customMode ? (
        <div className="mt-1 flex items-center gap-1.5">
          <input
            id={id}
            type="text"
            value={liveUpdate ? value : draft}
            onChange={(e) => {
              const next = e.target.value;
              setDraft(next);
              if (liveUpdate) onChange(next);
            }}
            onKeyDown={(e) => {
              if (!liveUpdate && e.key === 'Enter') {
                e.preventDefault();
                commitDraft();
              } else if (e.key === 'Escape') {
                setCustomMode(false);
                setDraft(value);
              }
            }}
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
            autoFocus
            className={`${heightClass} min-w-0 flex-1 rounded-xl border border-blue-500 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:bg-[#111214] dark:text-[#F5F5F7] dark:placeholder:text-[#6D717B]`}
          />
          {!liveUpdate && (
            <button
              type="button"
              disabled={!allowEmpty && !draft.trim()}
              onClick={commitDraft}
              aria-label="Simpan model custom"
              className={`inline-flex ${heightClass} shrink-0 items-center justify-center gap-1 rounded-xl bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40`}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Simpan
            </button>
          )}
        </div>
      ) : (
        <select
          id={id}
          value={value}
          onChange={(e) => {
            if (e.target.value === CUSTOM_SENTINEL) {
              setDraft(value);
              setCustomMode(true);
              return;
            }
            onChange(e.target.value);
          }}
          className={`mt-1 ${heightClass} w-full rounded-xl border focus:border-blue-500 focus:outline-none ${selectToneClass}`}
        >
          {allowEmpty && <option value="">{emptyLabel}</option>}
          {isCustomValue && <option value={value}>{value} (custom)</option>}
          <optgroup label="Model Bawaan">
            {MODEL_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </optgroup>
          {customProviders.map((cp) => (
            <optgroup key={cp.id} label={`Custom: ${cp.name}`}>
              {cp.models.map((m) => {
                const val = `${cp.name}/${m}`;
                return (
                  <option key={`${cp.id}-${m}`} value={val}>
                    {m} ({cp.name})
                  </option>
                );
              })}
            </optgroup>
          ))}
          <option value={CUSTOM_SENTINEL}>+ Tulis custom model…</option>
        </select>
      )}
    </div>
  );
}
