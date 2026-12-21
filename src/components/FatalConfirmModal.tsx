import { AlertTriangle, X } from 'lucide-react';

interface FatalConfirmModalProps {
  open: boolean;
  agentName?: string;
  taskTitle: string;
  command: string;
  reasons: string[];
  onCancel: () => void;
  onConfirm: () => void;
}

export function FatalConfirmModal({
  open,
  agentName,
  taskTitle,
  command,
  reasons,
  onCancel,
  onConfirm,
}: FatalConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[70] flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi perintah berisiko tinggi"
    >
      <button
        type="button"
        aria-label="Tutup konfirmasi"
        onClick={onCancel}
        className="absolute inset-0 cursor-default"
      />

      <div className="animate-sheet-up relative w-full max-w-md rounded-t-3xl border border-rose-200 bg-white p-5 pb-safe shadow-2xl sm:rounded-2xl dark:border-rose-900/60 dark:bg-[#181A1F]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-[#F5F5F7]">
                Konfirmasi Perintah Fatal
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929C]">
                {agentName ? `${agentName} · ` : ''}
                {taskTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Batal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-[#9CA0AA] dark:hover:bg-[#23262E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-[#9CA0AA]">
          Perintah ini berpotensi mengubah data penting atau menghentikan layanan VPS. Periksa sekali lagi sebelum melanjutkan:
        </p>

        <pre className="mt-3 overflow-x-auto rounded-xl bg-[#0F1013] px-3.5 py-3 font-mono text-xs leading-relaxed text-rose-100">
          {command}
        </pre>

        <ul className="mt-3 space-y-1 text-xs text-rose-700 dark:text-rose-300">
          {reasons.map((r, i) => (
            <li key={i} className="flex items-start gap-2">
              <span aria-hidden="true" className="mt-0.5">•</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#323640] dark:bg-[#22252D] dark:text-[#E5E7EB]"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[46px] rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-500 active:scale-[0.98]"
          >
            Ya, Jalankan Perintah
          </button>
        </div>
      </div>
    </div>
  );
}
