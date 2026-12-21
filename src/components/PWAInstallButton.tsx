import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
}

export function PWAInstallButton({ compact = false, fullWidth = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.98] dark:border-[#323640] dark:bg-[#22252D] dark:text-[#E5E7EB] dark:hover:bg-[#2B2F39] whitespace-nowrap shrink-0 ${
          fullWidth ? 'w-full' : ''
        } ${compact ? 'min-h-[38px] px-3' : ''}`}
      >
        {isInstallable ? (
          <Download className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
        ) : (
          <Smartphone className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
        )}
        <span>{compact ? 'Install' : 'Pasang di HP'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cara pasang PiDeck di HP"
        >
          <button
            type="button"
            aria-label="Tutup panduan"
            onClick={() => setShowGuide(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-6 pb-8 shadow-2xl sm:rounded-2xl sm:pb-6 dark:border-[#2A2E37] dark:bg-[#181A1F]">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden dark:bg-slate-700" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
                  {isIOS ? 'Pasang PiDeck di iPhone / iPad' : 'Pasang PiDeck di Android'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-[#9CA0AA]">
                  Buka layar penuh seperti aplikasi native tanpa repot instalasi awal.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-[#9CA0AA] dark:hover:bg-[#23262F]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 list-inside list-decimal space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-[#D3D6DD]">
                <li>Buka URL aplikasi ini di browser <strong>Safari</strong>.</li>
                <li>Ketuk ikon <strong>Bagikan (Share)</strong> di bilah bawah.</li>
                <li>Pilih <strong>Tambahkan ke Layar Utama</strong>, lalu ketuk <strong>Tambah</strong>.</li>
              </ol>
            ) : (
              <ol className="mt-4 list-inside list-decimal space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-[#D3D6DD]">
                <li>Buka URL PiDeck yang sudah aktif di <strong>Chrome Android</strong>.</li>
                <li>Ketuk menu <strong>titik tiga (⋮)</strong> di pojok kanan atas.</li>
                <li>Pilih <strong>Pasang aplikasi (Install app)</strong> atau <strong>Tambahkan ke layar utama</strong>.</li>
                <li>Untuk file <strong>.apk native</strong>, gunakan konfigurasi <code>capacitor.config.ts</code> di repo sesuai panduan tab VPS.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-blue-600 text-sm font-medium text-white hover:bg-blue-500"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
