import { useMemo, useRef, useState } from 'react';
import {
  Download,
  Lock,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  type BackupPreview,
  buildSanitizedBackup,
  generateSalt,
  getTodayKey,
  hashPin,
  validateBackupPayload,
} from '../lib/security';
import type { AppState, AuditLogAction, AuditLogEntry, VpsSettings } from '../types';
import { formatClockTime, formatRelativeTime } from '../utils/format';

type AuditFilter = 'all' | 'approve' | 'reject' | 'plan_undo' | 'failover' | 'panic';

interface SecurityBackupSectionProps {
  state: AppState;
  vps: VpsSettings;
  auditLogs: AuditLogEntry[];
  onSetPinLock: (pinHash: string, pinSalt: string) => void;
  onDisablePinLock: () => void;
  onLockNow: () => void;
  onClearAuditLogs: () => void;
  onImportBackup: (parsed: Partial<AppState>) => void;
  onNotify: (msg: string) => void;
}

function actionLabel(action: AuditLogAction): string {
  switch (action) {
    case 'approve_cmd':
      return 'Disetujui';
    case 'reject_cmd':
      return 'Ditolak';
    case 'approve_plan':
      return 'Rencana';
    case 'restore_checkpoint':
      return 'Undo';
    case 'failover':
      return 'Failover';
    case 'panic_freeze':
      return 'Freeze';
    case 'panic_resume':
      return 'Pulih';
  }
}

function actionTextClass(action: AuditLogAction): string {
  switch (action) {
    case 'approve_cmd':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'reject_cmd':
      return 'text-rose-700 dark:text-rose-400';
    case 'approve_plan':
      return 'text-sky-700 dark:text-sky-400';
    case 'restore_checkpoint':
      return 'text-amber-700 dark:text-amber-400';
    case 'failover':
      return 'text-indigo-700 dark:text-indigo-400';
    case 'panic_freeze':
      return 'text-rose-700 dark:text-rose-400';
    case 'panic_resume':
      return 'text-emerald-700 dark:text-emerald-400';
  }
}

export function SecurityBackupSection({
  state,
  vps,
  auditLogs,
  onSetPinLock,
  onDisablePinLock,
  onLockNow,
  onClearAuditLogs,
  onImportBackup,
  onNotify,
}: SecurityBackupSectionProps) {
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [savingPin, setSavingPin] = useState(false);

  const [auditFilter, setAuditFilter] = useState<AuditFilter>('all');
  const [confirmClearAudit, setConfirmClearAudit] = useState(false);

  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((entry) => {
      if (auditFilter === 'all') return true;
      if (auditFilter === 'approve') return entry.action === 'approve_cmd';
      if (auditFilter === 'reject') return entry.action === 'reject_cmd';
      if (auditFilter === 'plan_undo') {
        return entry.action === 'approve_plan' || entry.action === 'restore_checkpoint';
      }
      if (auditFilter === 'panic') {
        return entry.action === 'panic_freeze' || entry.action === 'panic_resume';
      }
      return entry.action === 'failover';
    });
  }, [auditLogs, auditFilter]);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.replace(/\D/g, '');
    const cleanedConfirm = pinConfirm.replace(/\D/g, '');
    if (cleaned.length < 4 || cleaned.length > 6) {
      setPinError('PIN harus 4 sampai 6 angka.');
      return;
    }
    if (cleaned !== cleanedConfirm) {
      setPinError('Konfirmasi PIN tidak sama.');
      return;
    }
    setSavingPin(true);
    setPinError(null);
    try {
      const salt = generateSalt();
      const hashed = await hashPin(cleaned, salt);
      onSetPinLock(hashed, salt);
      setPinInput('');
      setPinConfirm('');
      setPinFormOpen(false);
    } catch {
      setPinError('Gagal mengamankan PIN di browser.');
    } finally {
      setSavingPin(false);
    }
  };

  const handleExportBackup = () => {
    try {
      const payload = buildSanitizedBackup(state);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pideck-backup-${getTodayKey()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify('File backup JSON berhasil diunduh');
    } catch {
      onNotify('Gagal membuat file backup JSON.');
    }
  };

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = validateBackupPayload(parsed);
      setPreview(result);
    } catch {
      setPreview({
        valid: false,
        error: 'File tidak bisa dibaca sebagai JSON yang valid.',
      });
    }
  };

  const filterOptions: { key: AuditFilter; label: string }[] = [
    { key: 'all', label: 'Semua' },
    { key: 'approve', label: 'Disetujui' },
    { key: 'reject', label: 'Ditolak' },
    { key: 'plan_undo', label: 'Rencana/Undo' },
    { key: 'failover', label: 'Failover' },
    { key: 'panic', label: 'Freeze' },
  ];

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => void handlePickFile(e)}
      />

      {/* PIN Lock & Backup Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Kunci PIN Aplikasi */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#252830] dark:bg-[#181A1F]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
                Kunci PIN Aplikasi
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929C]">
                Lindungi kontrol agent di HP dengan PIN 4–6 digit. Disimpan sebagai hash SHA-256 ter-salt (bukan teks asli).
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-[#23262E] dark:text-[#D3D6DD]">
              {vps.pinEnabled ? (
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
          </div>

          <p className="text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
            Status:{' '}
            <span
              className={
                vps.pinEnabled
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-[#8E929C]'
              }
            >
              {vps.pinEnabled ? 'Aktif (terkunci otomatis saat aplikasi dibuka ulang)' : 'Belum aktif'}
            </span>
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPinError(null);
                setPinFormOpen((v) => !v);
              }}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-500 whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              {vps.pinEnabled ? 'Ubah PIN' : 'Aktifkan PIN'}
            </button>

            {vps.pinEnabled && (
              <>
                <button
                  type="button"
                  onClick={onLockNow}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#323640] dark:bg-[#22252D] dark:text-[#E5E7EB] whitespace-nowrap"
                >
                  Kunci Sekarang
                </button>
                <button
                  type="button"
                  onClick={onDisablePinLock}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-[#323640] dark:bg-[#22252D] dark:text-rose-400 whitespace-nowrap"
                >
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  Matikan
                </button>
              </>
            )}
          </div>

          {pinFormOpen && (
            <form
              onSubmit={(e) => void handleSavePin(e)}
              className="space-y-3 border-t border-slate-100 pt-4 dark:border-[#24272F]"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pin-new"
                    className="block text-xs font-medium text-slate-600 dark:text-[#9CA0AA]"
                  >
                    PIN baru (4–6 angka)
                  </label>
                  <input
                    id="pin-new"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="pin-confirm"
                    className="block text-xs font-medium text-slate-600 dark:text-[#9CA0AA]"
                  >
                    Ulangi PIN
                  </label>
                  <input
                    id="pin-confirm"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinConfirm}
                    onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                    required
                  />
                </div>
              </div>
              {pinError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{pinError}</p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPinFormOpen(false);
                    setPinInput('');
                    setPinConfirm('');
                    setPinError(null);
                  }}
                  className="min-h-[40px] rounded-xl border border-slate-300 px-3.5 text-xs font-medium text-slate-700 dark:border-[#323640] dark:text-[#D3D6DD]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingPin}
                  className="min-h-[40px] rounded-xl bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-[#F5F5F7] dark:text-[#111214]"
                >
                  {savingPin ? 'Menyimpan…' : 'Simpan PIN'}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Export / Import Backup JSON */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#252830] dark:bg-[#181A1F]">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
              Backup & Pulihkan Data (JSON)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929C]">
              Simpan profil agent, rutinitas, custom provider, tugas, dan riwayat audit ke file JSON tanpa menyertakan API key mentah maupun hash PIN.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-[#9CA0AA] tabular-nums">
            <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-[#141519]">
              <span className="text-slate-400">Agent:</span>{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-[#E5E7EB]">
                {state.agents.length}
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-[#141519]">
              <span className="text-slate-400">Task:</span>{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-[#E5E7EB]">
                {state.tasks.length}
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-[#141519]">
              <span className="text-slate-400">Rutinitas:</span>{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-[#E5E7EB]">
                {state.routines.length}
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-[#141519]">
              <span className="text-slate-400">Log audit:</span>{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-[#E5E7EB]">
                {auditLogs.length}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-[#F5F5F7] dark:text-[#111214] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#323640] dark:bg-[#22252D] dark:text-[#E5E7EB] whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import JSON
            </button>
          </div>

          {preview && (
            <div
              className={`rounded-xl border p-3.5 text-xs ${
                preview.valid
                  ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                  : 'border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/20'
              }`}
            >
              {preview.valid && preview.counts ? (
                <div className="space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-[#F5F5F7]">
                    File valid — siap dipulihkan
                  </p>
                  <p className="text-slate-600 dark:text-[#C7CBD4] tabular-nums">
                    {preview.counts.agents} agent · {preview.counts.tasks} task ·{' '}
                    {preview.counts.routines} rutinitas · {preview.counts.customProviders} provider ·{' '}
                    {preview.counts.auditLogs} log audit
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (preview.payload) {
                          onImportBackup(preview.payload);
                        }
                        setPreview(null);
                      }}
                      className="min-h-[38px] rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      Pulihkan Sekarang
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreview(null)}
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 dark:border-[#323640] dark:bg-[#22252D] dark:text-[#D3D6DD]"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <p className="text-rose-700 dark:text-rose-300">{preview.error}</p>
                  <button
                    type="button"
                    onClick={() => setPreview(null)}
                    className="shrink-0 text-xs font-medium text-slate-600 underline dark:text-slate-300"
                  >
                    Tutup
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Riwayat Audit Permanen */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-[#252830] dark:bg-[#181A1F]">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#24272F]">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
              Riwayat Audit ({auditLogs.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8E929C]">
              Catatan permanen semua persetujuan perintah, penolakan, rencana, undo checkpoint, dan failover model.
            </p>
          </div>
          {auditLogs.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              {confirmClearAudit ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAuditLogs();
                      setConfirmClearAudit(false);
                    }}
                    className="min-h-[38px] rounded-xl bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-500"
                  >
                    Ya, Hapus
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAudit(false)}
                    className="min-h-[38px] rounded-xl border border-slate-300 px-3 text-xs font-medium text-slate-700 dark:border-[#323640] dark:text-[#D3D6DD]"
                  >
                    Batal
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAudit(true)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-[#323640] dark:text-[#9CA0AA] dark:hover:bg-[#22252D]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Bersihkan
                </button>
              )}
            </div>
          )}
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50 px-4 py-2 no-scrollbar dark:border-[#24272F] dark:bg-[#141519]">
          {filterOptions.map((opt) => {
            const active = auditFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setAuditFilter(opt.key)}
                className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2B2E36] dark:text-[#F5F5F7]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#8E929C]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-[#24272F]">
          {filteredLogs.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-slate-500 dark:text-[#8E929C]">
              Belum ada catatan audit pada filter ini.
            </p>
          ) : (
            filteredLogs.map((entry) => (
              <div key={entry.id} className="px-5 py-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#8E929C]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`font-semibold ${actionTextClass(entry.action)}`}>
                      {actionLabel(entry.action)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-800 dark:text-[#E5E7EB]">
                      {entry.agentName}
                    </span>
                    {entry.riskLevel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Risiko {entry.riskLevel}</span>
                      </>
                    )}
                  </div>
                  <span className="font-mono text-[11px] tabular-nums">
                    {formatClockTime(entry.timestamp)} · {formatRelativeTime(entry.timestamp)}
                  </span>
                </div>

                <p className="text-sm font-medium text-slate-900 dark:text-[#F5F5F7]">
                  {entry.summary}
                </p>

                {entry.command && (
                  <pre className="overflow-x-auto rounded-lg bg-[#0F1013] px-3 py-2 font-mono text-[11px] text-slate-200">
                    {entry.command}
                  </pre>
                )}

                {entry.note && (
                  <p className="text-xs text-slate-500 dark:text-[#8E929C]">{entry.note}</p>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
