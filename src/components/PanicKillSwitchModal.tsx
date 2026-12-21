import { useEffect, useState } from 'react';
import { OctagonAlert, ShieldOff, X } from 'lucide-react';
import { formatRamGb } from '../utils/format';

interface PanicKillSwitchModalProps {
  open: boolean;
  runningCount: number;
  awakeAgentsCount: number;
  estimatedFreeRamMb: number;
  activeRoutinesCount: number;
  onCancel: () => void;
  onConfirm: (options: { reason?: string; pauseRoutines: boolean }) => void;
}

export function PanicKillSwitchModal({
  open,
  runningCount,
  awakeAgentsCount,
  estimatedFreeRamMb,
  activeRoutinesCount,
  onCancel,
  onConfirm,
}: PanicKillSwitchModalProps) {
  const [reason, setReason] = useState('');
  const [pauseRoutines, setPauseRoutines] = useState(true);

  useEffect(() => {
    if (open) {
      setReason('');
      setPauseRoutines(activeRoutinesCount > 0);
    }
  }, [open, activeRoutinesCount]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      reason: reason.trim() || undefined,
      pauseRoutines,
    });
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="panic-modal-title"
    >
      <button
        type="button"
        aria-label="Tutup dialog Freeze Darurat"
        onClick={onCancel}
        className="absolute inset-0 cursor-default"
      />
      <form
        onSubmit={handleSubmit}
        className="animate-sheet-up relative z-10 w-full max-w-md rounded-t-3xl border border-rose-500/40 bg-white shadow-2xl sm:rounded-2xl dark:border-rose-900/70 dark:bg-[#181A1F] pb-safe"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-[#3A3E4A]" />

        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-[#24272F]">
          <div className="flex items-start gap-3">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600/15 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
              <OctagonAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="panic-modal-title"
                className="text-base font-bold text-slate-900 dark:text-[#F5F5F7]"
              >
                Panic Kill Switch
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929C]">
                Bekukan semua agent sekaligus untuk menghentikan loop atau lonjakan token.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-[#9CA0AA] dark:hover:bg-[#242730]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 dark:border-[#262932] dark:bg-[#131418]">
              <p className="font-mono text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {runningCount}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#8E929C]">Task dijeda</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 dark:border-[#262932] dark:bg-[#131418]">
              <p className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-[#F5F5F7]">
                {awakeAgentsCount}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#8E929C]">Agent tidur</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 dark:border-[#262932] dark:bg-[#131418]">
              <p className="font-mono text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {estimatedFreeRamMb > 0 ? formatRamGb(estimatedFreeRamMb) : '0 MB'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#8E929C]">RAM lega</p>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-[#C7CBD4]">
            File dan riwayat percakapan tidak dihapus. Semua task yang sedang berjalan akan dijeda dengan aman dan tercatat di Riwayat Audit.
          </p>

          {activeRoutinesCount > 0 && (
            <label className="flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#2A2D36] dark:bg-[#131418] dark:text-[#E5E7EB]">
              <input
                type="checkbox"
                checked={pauseRoutines}
                onChange={(e) => setPauseRoutines(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-rose-600"
              />
              Sekalian nonaktifkan {activeRoutinesCount} rutinitas terjadwal aktif
            </label>
          )}

          <div>
            <label
              htmlFor="panic-reason"
              className="block text-xs font-medium text-slate-600 dark:text-[#9CA0AA]"
            >
              Catatan / alasan (opsional)
            </label>
            <input
              id="panic-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="mis. Agent looping retry atau token melonjak"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
            />
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="btn-press min-h-[46px] flex-1 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#323640] dark:bg-[#22252D] dark:text-[#E5E7EB]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn-press inline-flex min-h-[46px] flex-[1.3] items-center justify-center gap-2 rounded-xl bg-rose-600 px-3 text-sm font-semibold text-white hover:bg-rose-500"
            >
              <ShieldOff className="h-4 w-4" aria-hidden="true" />
              Bekukan Semua
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
