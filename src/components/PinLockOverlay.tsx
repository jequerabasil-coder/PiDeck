import { useCallback, useEffect, useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { hashPin } from '../lib/security';

interface PinLockOverlayProps {
  pinHash: string;
  pinSalt: string;
  onUnlock: () => void;
}

const MAX_LEN = 6;
const MIN_LEN = 4;

export function PinLockOverlay({ pinHash, pinSalt, onUnlock }: PinLockOverlayProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const verify = useCallback(
    async (value: string) => {
      if (value.length < MIN_LEN || checking) return;
      setChecking(true);
      setError(null);
      try {
        const computed = await hashPin(value, pinSalt);
        if (computed === pinHash) {
          setDigits('');
          onUnlock();
        } else {
          setError('PIN salah. Coba lagi.');
          setDigits('');
        }
      } catch {
        setError('Gagal memeriksa PIN di browser ini.');
      } finally {
        setChecking(false);
      }
    },
    [checking, onUnlock, pinHash, pinSalt]
  );

  const appendDigit = useCallback(
    (d: string) => {
      if (checking) return;
      setError(null);
      setDigits((prev) => (prev.length >= MAX_LEN ? prev : `${prev}${d}`));
    },
    [checking]
  );

  const backspace = useCallback(() => {
    if (checking) return;
    setError(null);
    setDigits((prev) => prev.slice(0, -1));
  }, [checking]);

  // Support hardware keyboard input on desktop/laptop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        backspace();
      } else if (e.key === 'Enter' && digits.length >= MIN_LEN) {
        void verify(digits);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendDigit, backspace, digits, verify]);

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-50 px-6 py-8 dark:bg-[#111214]"
      role="dialog"
      aria-modal="true"
      aria-label="Kunci PIN PiDeck"
    >
      <div className="flex w-full max-w-xs flex-col items-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-[#1E2026] dark:text-[#F5F5F7]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>

        <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F7]">
          PiDeck Terkunci
        </h1>
        <p className="mt-1 text-center text-xs text-slate-500 dark:text-[#8E929C]">
          Masukkan PIN 4–6 digit untuk membuka kontrol agent.
        </p>

        {/* Masked dot indicator */}
        <div className="mt-6 flex h-8 items-center justify-center gap-3" aria-live="polite">
          {Array.from({ length: MAX_LEN }).map((_, idx) => {
            const filled = idx < digits.length;
            return (
              <span
                key={idx}
                className={`h-3 w-3 rounded-full transition-all ${
                  filled
                    ? 'scale-110 bg-blue-600 dark:bg-[#F5F5F7]'
                    : 'bg-slate-300 dark:bg-[#2C303A]'
                }`}
              />
            );
          })}
        </div>

        <div className="mt-2 h-5 text-center">
          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
          )}
        </div>

        {/* Numeric keypad */}
        <div className="mt-4 grid w-full grid-cols-3 gap-3">
          {keys.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendDigit(d)}
              className="flex h-14 min-h-[56px] items-center justify-center rounded-2xl border border-slate-200 bg-white font-mono text-xl font-semibold text-slate-900 transition-colors active:scale-95 hover:bg-slate-100 dark:border-[#262932] dark:bg-[#181A1F] dark:text-[#F5F5F7] dark:hover:bg-[#22252D]"
            >
              {d}
            </button>
          ))}

          <button
            type="button"
            onClick={backspace}
            aria-label="Hapus satu angka"
            className="flex h-14 min-h-[56px] items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 transition-colors active:scale-95 hover:bg-slate-100 dark:border-[#262932] dark:bg-[#181A1F] dark:text-[#9CA0AA] dark:hover:bg-[#22252D]"
          >
            <Delete className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => appendDigit('0')}
            className="flex h-14 min-h-[56px] items-center justify-center rounded-2xl border border-slate-200 bg-white font-mono text-xl font-semibold text-slate-900 transition-colors active:scale-95 hover:bg-slate-100 dark:border-[#262932] dark:bg-[#181A1F] dark:text-[#F5F5F7] dark:hover:bg-[#22252D]"
          >
            0
          </button>

          <button
            type="button"
            disabled={digits.length < MIN_LEN || checking}
            onClick={() => void verify(digits)}
            className="flex h-14 min-h-[56px] items-center justify-center rounded-2xl bg-blue-600 text-xs font-semibold text-white transition-colors active:scale-95 hover:bg-blue-500 disabled:opacity-40"
          >
            {checking ? '...' : 'Buka'}
          </button>
        </div>
      </div>
    </div>
  );
}
