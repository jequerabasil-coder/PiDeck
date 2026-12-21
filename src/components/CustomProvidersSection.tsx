import { useState } from 'react';
import { Check, Copy, Pencil, Plus, ServerCog, Trash2, X } from 'lucide-react';
import { CUSTOM_PROVIDER_PRESETS } from '../data/seed';
import type { CustomProvider, CustomProviderProtocol } from '../types';

const PROTOCOL_OPTIONS: { value: CustomProviderProtocol; label: string }[] = [
  { value: 'openai-compatible', label: 'OpenAI-Compatible (/v1)' },
  { value: 'anthropic-compatible', label: 'Anthropic-Compatible' },
  { value: 'ollama-native', label: 'Ollama Lokal' },
  { value: 'gemini-compatible', label: 'Gemini-Compatible' },
];

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

interface CustomProvidersSectionProps {
  providers: CustomProvider[];
  activeApiProvider?: string;
  onAdd: (input: {
    name: string;
    protocol: CustomProviderProtocol;
    baseUrl: string;
    models: string[];
    authMode: 'none' | 'bearer';
    envKeyName?: string;
    rawKeyHint?: string;
    setAsDefault?: boolean;
  }) => string | null;
  onUpdate: (
    providerId: string,
    patch: Partial<{
      name: string;
      protocol: CustomProviderProtocol;
      baseUrl: string;
      models: string[];
      authMode: 'none' | 'bearer';
      envKeyName?: string;
      rawKeyHint?: string;
    }>
  ) => void;
  onSetDefault: (providerId: string) => void;
  onDelete: (providerId: string) => void;
  onNotify: (msg: string) => void;
}

export function CustomProvidersSection({
  providers,
  activeApiProvider,
  onAdd,
  onUpdate,
  onSetDefault,
  onDelete,
  onNotify,
}: CustomProvidersSectionProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [protocol, setProtocol] = useState<CustomProviderProtocol>('openai-compatible');
  const [baseUrl, setBaseUrl] = useState('');
  const [modelsText, setModelsText] = useState('');
  const [authMode, setAuthMode] = useState<'none' | 'bearer'>('none');
  const [envKeyName, setEnvKeyName] = useState('CUSTOM_API_KEY');
  const [rawKeyHint, setRawKeyHint] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const openAdd = (preset?: (typeof CUSTOM_PROVIDER_PRESETS)[number]) => {
    setEditingId(null);
    setError(null);
    setRawKeyHint('');
    if (preset) {
      setName(preset.name);
      setProtocol(preset.protocol);
      setBaseUrl(preset.baseUrl);
      setModelsText(preset.models);
      setAuthMode(preset.authMode);
      setEnvKeyName(preset.envKeyName || 'CUSTOM_API_KEY');
    } else {
      setName('');
      setProtocol('openai-compatible');
      setBaseUrl('');
      setModelsText('');
      setAuthMode('none');
      setEnvKeyName('CUSTOM_API_KEY');
    }
    setFormOpen(true);
  };

  const openEdit = (p: CustomProvider) => {
    setEditingId(p.id);
    setError(null);
    setName(p.name);
    setProtocol(p.protocol);
    setBaseUrl(p.baseUrl);
    setModelsText(p.models.join(', '));
    setAuthMode(p.authMode);
    setEnvKeyName(p.envKeyName || 'CUSTOM_API_KEY');
    setRawKeyHint('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanUrl = baseUrl.trim();
    const parsedModels = modelsText
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);

    if (!cleanName) {
      setError('Isi nama custom provider terlebih dahulu.');
      return;
    }
    if (!isValidHttpUrl(cleanUrl)) {
      setError('Base URL harus diawali http:// atau https:// (mis. http://localhost:11434/v1).');
      return;
    }
    if (parsedModels.length === 0) {
      setError('Masukkan minimal 1 nama model (pisahkan dengan koma bila lebih dari satu).');
      return;
    }

    if (editingId) {
      onUpdate(editingId, {
        name: cleanName,
        protocol,
        baseUrl: cleanUrl,
        models: parsedModels,
        authMode,
        envKeyName: authMode === 'bearer' ? envKeyName : undefined,
        rawKeyHint: authMode === 'bearer' ? rawKeyHint : undefined,
      });
    } else {
      onAdd({
        name: cleanName,
        protocol,
        baseUrl: cleanUrl,
        models: parsedModels,
        authMode,
        envKeyName: authMode === 'bearer' ? envKeyName : undefined,
        rawKeyHint: authMode === 'bearer' ? rawKeyHint : undefined,
      });
    }

    setFormOpen(false);
    setError(null);
  };

  const handleCopyConfig = async (p: CustomProvider) => {
    const snippet = JSON.stringify(
      {
        providers: {
          [p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')]: {
            baseUrl: p.baseUrl,
            api: p.protocol,
            ...(p.authMode === 'bearer'
              ? { apiKey: `\${${p.envKeyName || 'CUSTOM_API_KEY'}}` }
              : { auth: 'none' }),
            models: p.models.map((id) => ({ id, name: id })),
          },
        },
      },
      null,
      2
    );
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedId(p.id);
      onNotify(`Config JSON ${p.name} disalin`);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('Gagal menyalin otomatis.');
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#252830] dark:bg-[#181A1F]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
            <ServerCog className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            Custom Provider & Model Lokal
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929C]">
            Tidak punya API provider berbayar? Tambahkan Ollama lokal, LM Studio, vLLM, atau endpoint OpenAI-compatible sendiri. Model otomatis muncul di pemilih model tiap agent.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openAdd()}
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-500 active:scale-[0.98] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah Custom
        </button>
      </div>

      {/* 1-tap presets */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {CUSTOM_PROVIDER_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => openAdd(preset)}
            className="min-h-[38px] shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:border-blue-500/50 hover:text-slate-900 dark:border-[#2D313B] dark:bg-[#111214] dark:text-[#C7CBD4] dark:hover:text-[#F5F5F7] whitespace-nowrap"
          >
            + {preset.label}
          </button>
        ))}
      </div>

      {/* Saved custom providers */}
      {providers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 px-4 py-5 text-center text-xs text-slate-500 dark:border-[#2F333E] dark:text-[#8E929C]">
          Belum ada custom provider. Saat ini provider utama memakai{' '}
          <span className="font-medium text-slate-700 dark:text-[#E5E7EB]">
            {activeApiProvider ?? 'Gemini API'}
          </span>
          . Ketuk salah satu preset di atas untuk mulai tanpa API key berbayar.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-[#24272F] dark:border-[#252830]">
          {providers.map((p) => {
            const protoLabel =
              PROTOCOL_OPTIONS.find((o) => o.value === p.protocol)?.label ?? p.protocol;

            return (
              <div
                key={p.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F7]">
                      {p.name}
                    </h3>
                    {p.isDefault && (
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        · Utama
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500 dark:text-[#8E929C]">
                      · {protoLabel}
                    </span>
                  </div>

                  <p className="truncate font-mono text-xs text-slate-600 dark:text-[#C7CBD4]">
                    {p.baseUrl}
                  </p>

                  <p className="text-xs text-slate-500 dark:text-[#8E929C]">
                    Model: <span className="font-mono text-slate-700 dark:text-[#D3D6DD]">{p.models.join(', ')}</span>
                  </p>

                  <p className="text-[11px] text-slate-500 dark:text-[#8E929C]">
                    {p.authMode === 'none'
                      ? 'Auth: Tanpa API key (lokal / jaringan privat)'
                      : `Auth: Bearer env ${p.envKeyName ?? 'CUSTOM_API_KEY'}${
                          p.maskedHint ? ` · ${p.maskedHint}` : ''
                        }`}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {!p.isDefault && (
                    <button
                      type="button"
                      onClick={() => onSetDefault(p.id)}
                      className="min-h-[38px] rounded-lg border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#323640] dark:text-[#E5E7EB] dark:hover:bg-[#23262F] whitespace-nowrap"
                    >
                      Jadikan Utama
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopyConfig(p)}
                    aria-label={`Salin JSON config ${p.name}`}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#323640] dark:text-[#E5E7EB] dark:hover:bg-[#23262F] whitespace-nowrap"
                  >
                    {copiedId === p.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        JSON
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label={`Edit ${p.name}`}
                    onClick={() => openEdit(p)}
                    className="flex h-[38px] w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-[#9CA0AA] dark:hover:bg-[#23262F] dark:hover:text-[#F5F5F7]"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    aria-label={`Hapus ${p.name}`}
                    onClick={() => onDelete(p.id)}
                    className="flex h-[38px] w-[38px] items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit modal / mobile bottom sheet */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit custom provider' : 'Tambah custom provider'}
        >
          <button
            type="button"
            aria-label="Tutup form"
            onClick={() => setFormOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleSubmit}
            className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 pb-8 shadow-2xl sm:rounded-2xl sm:p-6 dark:border-[#2A2E37] dark:bg-[#181A1F]"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden dark:bg-slate-700" />
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
                {editingId ? 'Edit Custom Provider' : 'Tambah Custom Provider'}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setFormOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-[#23262F]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                    Nama provider
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="mis. Ollama Rumah"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                    Format API
                  </label>
                  <select
                    value={protocol}
                    onChange={(e) => setProtocol(e.target.value as CustomProviderProtocol)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                  >
                    {PROTOCOL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                  Base URL endpoint
                </label>
                <input
                  type="url"
                  required
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="http://localhost:11434/v1"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                  Daftar nama model (pisahkan koma)
                </label>
                <input
                  type="text"
                  required
                  value={modelsText}
                  onChange={(e) => setModelsText(e.target.value)}
                  placeholder="qwen3:8b, llama3.2:latest"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                />
              </div>

              <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-[#24272F]">
                <p className="text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                  Autentikasi
                </p>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#111214]">
                  <button
                    type="button"
                    onClick={() => setAuthMode('none')}
                    className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                      authMode === 'none'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-[#22252E] dark:text-[#F5F5F7]'
                        : 'text-slate-600 dark:text-[#8E929C]'
                    }`}
                  >
                    Tanpa API Key
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('bearer')}
                    className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                      authMode === 'bearer'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-[#22252E] dark:text-[#F5F5F7]'
                        : 'text-slate-600 dark:text-[#8E929C]'
                    }`}
                  >
                    Pakai Token Env
                  </button>
                </div>

                {authMode === 'bearer' && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#9CA0AA]">
                        Nama env var di VPS
                      </label>
                      <input
                        type="text"
                        value={envKeyName}
                        onChange={(e) => setEnvKeyName(e.target.value)}
                        placeholder="CUSTOM_API_KEY"
                        className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs uppercase text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#9CA0AA]">
                        Hint contoh (opsional, disamarkan)
                      </label>
                      <input
                        type="text"
                        value={rawKeyHint}
                        onChange={(e) => setRawKeyHint(e.target.value)}
                        placeholder="sk-xxx••••••"
                        className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                      />
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-500 dark:text-[#8E929C]">
                  Nilai asli token tidak disimpan di browser; saat disambungkan ke VPS, simpan key di file <span className="font-mono">.env</span> server.
                </p>
              </div>

              {error && (
                <p className="text-xs text-rose-700 dark:text-rose-400">{error}</p>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[44px] flex-1 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#323640] dark:text-[#E5E7EB] dark:hover:bg-[#22252D]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 rounded-xl bg-blue-600 text-sm font-medium text-white hover:bg-blue-500"
                >
                  {editingId ? 'Simpan Perubahan' : 'Tambahkan Provider'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
