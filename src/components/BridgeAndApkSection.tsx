import { useState } from 'react';
import { Check, Copy, Link2, Smartphone } from 'lucide-react';
import {
  BRIDGE_CONTRACT_SNIPPET,
  BRIDGE_ENDPOINTS,
  testLocalDemoBridge,
  type BridgeHealthResponse,
} from '../lib/bridgeApi';
import type { VpsSettings } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface BridgeAndApkSectionProps {
  vps: VpsSettings;
  onUpdateVps: (patch: Partial<VpsSettings>) => void;
  onNotify: (msg: string) => void;
}

const APK_BUILD_CMD = `npm install && npm run build
npm install @capacitor/core
npm install -D @capacitor/cli @capacitor/android
npx cap add android && npx cap sync android
cd android && ./gradlew assembleDebug`;

export function BridgeAndApkSection({
  vps,
  onUpdateVps,
  onNotify,
}: BridgeAndApkSectionProps) {
  const [urlDraft, setUrlDraft] = useState(vps.bridgeUrl ?? '');
  const [checkResult, setCheckResult] = useState<BridgeHealthResponse | null>(null);
  const [copiedContract, setCopiedContract] = useState(false);
  const [copiedApk, setCopiedApk] = useState(false);

  const handleTest = () => {
    const mode = vps.bridgeMode;
    const res = testLocalDemoBridge(urlDraft, mode);
    setCheckResult(res);
    if (res.ok && mode === 'remote') {
      onUpdateVps({
        bridgeUrl: urlDraft.trim().replace(/\/+$/, ''),
        lastSyncedAt: Date.now(),
      });
    }
    onNotify(res.ok ? 'Validasi bridge berhasil' : res.message);
  };

  const copyText = async (text: string, type: 'contract' | 'apk') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'contract') {
        setCopiedContract(true);
        window.setTimeout(() => setCopiedContract(false), 1800);
      } else {
        setCopiedApk(true);
        window.setTimeout(() => setCopiedApk(false), 1800);
      }
      onNotify(type === 'contract' ? 'Kontrak API disalin' : 'Perintah build APK disalin');
    } catch {
      onNotify('Gagal menyalin otomatis. Pilih teks secara manual.');
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Bridge API & Local Adapter */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#252830] dark:bg-[#181A1F]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
              <Link2 className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              Adapter & Kontrak API VPS
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929C]">
              Mode demo lokal aktif. Hubungkan URL daemon Pi CLI kapan pun siap.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#111214]">
          <button
            type="button"
            onClick={() => {
              onUpdateVps({ bridgeMode: 'demo' });
              setCheckResult(null);
            }}
            className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
              vps.bridgeMode === 'demo'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#22252E] dark:text-[#F5F5F7]'
                : 'text-slate-600 hover:text-slate-900 dark:text-[#8E929C]'
            }`}
          >
            Demo Lokal
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdateVps({ bridgeMode: 'remote' });
              setCheckResult(null);
            }}
            className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
              vps.bridgeMode === 'remote'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#22252E] dark:text-[#F5F5F7]'
                : 'text-slate-600 hover:text-slate-900 dark:text-[#8E929C]'
            }`}
          >
            Endpoint VPS
          </button>
        </div>

        {vps.bridgeMode === 'remote' && (
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
              URL Daemon (Tailscale / Cloudflare Tunnel)
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="https://pideck.tailnet.ts.net"
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
              />
              <button
                type="button"
                onClick={handleTest}
                className="min-h-[44px] shrink-0 rounded-xl bg-slate-900 px-4 text-xs font-medium text-white hover:opacity-90 dark:bg-[#F5F5F7] dark:text-[#111214] whitespace-nowrap"
              >
                Validasi URL
              </button>
            </div>
          </div>
        )}

        {vps.bridgeMode === 'demo' && (
          <button
            type="button"
            onClick={handleTest}
            className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#323640] dark:bg-[#22252D] dark:text-[#E5E7EB]"
          >
            Cek Status Adapter Lokal
          </button>
        )}

        {checkResult && (
          <p
            className={`text-xs ${
              checkResult.ok
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {checkResult.message}
          </p>
        )}

        <div className="border-t border-slate-100 pt-3 dark:border-[#24272F]">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-[#C7CBD4]">
              Spesifikasi Endpoint v1
            </h3>
            <button
              type="button"
              onClick={() => copyText(BRIDGE_CONTRACT_SNIPPET, 'contract')}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-blue-600 hover:bg-blue-500/10 dark:text-blue-400"
            >
              {copiedContract ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Disalin
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Salin Contoh
                </>
              )}
            </button>
          </div>
          <ul className="divide-y divide-slate-100 text-xs dark:divide-[#24272F]">
            {BRIDGE_ENDPOINTS.map((ep) => (
              <li key={`${ep.method}-${ep.path}`} className="py-2">
                <div className="flex flex-wrap items-center gap-x-2">
                  <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                    {ep.method}
                  </span>
                  <span className="font-mono text-slate-800 dark:text-[#E5E7EB]">{ep.path}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929C]">{ep.purpose}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* PWA Install & Native APK Capacitor Config */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#252830] dark:bg-[#181A1F]">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
            <Smartphone className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            Pasang Android (PWA & Build APK)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929C]">
            Manifest standalone, ikon maskable 512px, cache offline, dan konfigurasi Capacitor sudah terpasang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PWAInstallButton />
          <span className="text-xs text-slate-500 dark:text-[#8E929C]">
            App ID: <span className="font-mono text-slate-800 dark:text-[#E5E7EB]">id.pideck.app</span>
          </span>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-[#24272F]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-[#C7CBD4]">
              Perintah Bungkus ke .APK (Capacitor)
            </p>
            <button
              type="button"
              onClick={() => copyText(APK_BUILD_CMD, 'apk')}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-blue-600 hover:bg-blue-500/10 dark:text-blue-400 whitespace-nowrap"
            >
              {copiedApk ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Disalin
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Salin Perintah
                </>
              )}
            </button>
          </div>

          <pre className="overflow-x-auto rounded-xl bg-[#0F1013] p-3.5 font-mono text-[11px] leading-relaxed text-slate-100">
            {APK_BUILD_CMD}
          </pre>

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-[#8E929C]">
            Jalankan perintah di atas pada komputer lokal dengan Android SDK / Android Studio menggunakan file{' '}
            <span className="font-mono text-slate-700 dark:text-[#D3D6DD]">capacitor.config.ts</span> yang sudah tersedia. Panduan lengkap (termasuk opsi Bubblewrap TWA) ada di{' '}
            <span className="font-mono text-slate-700 dark:text-[#D3D6DD]">ANDROID_APK_GUIDE.md</span>.
          </p>
        </div>
      </section>
    </div>
  );
}
