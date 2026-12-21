import { useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  estimateTokenCostUsd,
  formatIdr,
  formatUsd,
  isLocalModel,
} from '../lib/security';
import type { Agent, DailyTokenPoint, VpsSettings } from '../types';
import { formatTokens } from '../utils/format';

interface CostFailoverSectionProps {
  agents: Agent[];
  tokenHistory: DailyTokenPoint[];
  vps: VpsSettings;
  onUpdateVps: (patch: Partial<VpsSettings>) => void;
  onSimulateFailover: (agentId: string) => void;
}

export function CostFailoverSection({
  agents,
  tokenHistory,
  vps,
  onUpdateVps,
  onSimulateFailover,
}: CostFailoverSectionProps) {
  const agentCosts = useMemo(() => {
    return agents.map((ag) => {
      const usd = estimateTokenCostUsd(ag.model, ag.tokensUsedToday);
      const pct = Math.min(
        100,
        ag.dailyTokenLimit > 0 ? Math.round((ag.tokensUsedToday / ag.dailyTokenLimit) * 100) : 0
      );
      return {
        agent: ag,
        usd,
        pct,
        local: isLocalModel(ag.model),
      };
    });
  }, [agents]);

  const totalEstimatedUsdToday = useMemo(
    () => agentCosts.reduce((sum, item) => sum + item.usd, 0),
    [agentCosts]
  );

  const totalTokensToday = useMemo(
    () => agents.reduce((sum, ag) => sum + ag.tokensUsedToday, 0),
    [agents]
  );

  const chartPoints = useMemo(() => {
    if (tokenHistory.length > 0) return tokenHistory.slice(-7);
    return [
      {
        date: 'today',
        label: 'Hari ini',
        tokens: totalTokensToday,
        estimatedUsd: totalEstimatedUsdToday,
      },
    ];
  }, [tokenHistory, totalEstimatedUsdToday, totalTokensToday]);

  const maxHistoryTokens = Math.max(
    1,
    ...chartPoints.map((p) => p.tokens)
  );

  const weekTotalUsd = chartPoints.reduce((sum, p) => sum + p.estimatedUsd, 0);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Model Failover Otomatis */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#252830] dark:bg-[#181A1F]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
              Model Failover Otomatis
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929C]">
              Jika model utama error 429 atau timeout, agent otomatis berpindah ke model cadangan dan mencatatnya di riwayat audit.
            </p>
          </div>
          <label className="flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-[#D3D6DD]">
            <input
              type="checkbox"
              checked={vps.failoverEnabled}
              onChange={(e) => onUpdateVps({ failoverEnabled: e.target.checked })}
              className="h-5 w-5 rounded border-slate-300 accent-blue-700"
            />
            <span>{vps.failoverEnabled ? 'Aktif' : 'Off'}</span>
          </label>
        </div>

        {agents.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-[#2C303A] dark:text-[#8E929C]">
            Belum ada agent. Tambahkan agent di tab Agents untuk mengatur model cadangan.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-[#24272F] dark:border-[#24272F]">
            {agents.map((ag) => {
              const hasFallback = Boolean(ag.fallbackModel && ag.fallbackModel !== ag.model);
              return (
                <div
                  key={ag.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-[#F5F5F7]">
                      {ag.name}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-[#8E929C]">
                      {ag.model}
                      {hasFallback ? ` → ${ag.fallbackModel}` : ' · tanpa cadangan'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!vps.failoverEnabled || !hasFallback}
                    onClick={() => onSimulateFailover(ag.id)}
                    className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-[#323640] dark:bg-[#22252D] dark:text-[#E5E7EB] whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Simulasi Failover
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Statistik Pemakaian Token & Estimasi Biaya */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5 dark:border-[#252830] dark:bg-[#181A1F]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
              Token & Estimasi Biaya Harian
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8E929C]">
              Perkiraan biaya berdasarkan tarif umum per 1M token. Model lokal (Ollama/LM Studio) dihitung $0.00.
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-[#F5F5F7]">
              {formatUsd(totalEstimatedUsdToday)}
            </p>
            <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#8E929C]">
              ~{formatIdr(totalEstimatedUsdToday)} · estimasi
            </p>
          </div>
        </div>

        {/* 7-day trend mini bar chart */}
        <div className="space-y-2 border-y border-slate-100 py-4 dark:border-[#24272F]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-[#D3D6DD]">
              Tren 7 Hari Terakhir
            </span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-[#8E929C]">
              Total ~{formatUsd(weekTotalUsd)} ({formatIdr(weekTotalUsd)})
            </span>
          </div>

          <div className="grid grid-cols-7 items-end gap-2 pt-3" role="img" aria-label="Grafik tren pemakaian token 7 hari terakhir">
            {chartPoints.map((pt, idx) => {
              const heightPct = Math.max(8, Math.round((pt.tokens / maxHistoryTokens) * 100));
              const isToday = idx === chartPoints.length - 1;
              return (
                <div key={pt.date} className="flex flex-col items-center gap-1.5">
                  <span className="font-mono text-[10px] tabular-nums text-slate-400 dark:text-[#7F838D]">
                    {pt.tokens >= 1000 ? `${Math.round(pt.tokens / 1000)}k` : pt.tokens}
                  </span>
                  <div className="flex h-20 w-full items-end justify-center rounded-lg bg-slate-100/80 p-1 dark:bg-[#141519]">
                    <div
                      className={`w-full rounded-md transition-all duration-300 ${
                        isToday ? 'bg-blue-600' : 'bg-slate-400 dark:bg-[#4B5160]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className={`text-[10px] font-medium whitespace-nowrap ${isToday ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-[#8E929C]'}`}>
                    {pt.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Per-agent bar chart vs daily limit */}
        <div className="space-y-3">
          <p className="text-xs font-medium text-slate-700 dark:text-[#D3D6DD]">
            Pemakaian per Agent Hari Ini
          </p>
          {agentCosts.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#8E929C]">Belum ada data agent.</p>
          ) : (
            agentCosts.map(({ agent, usd, pct, local }) => (
              <div key={agent.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-slate-800 dark:text-[#E5E7EB]">
                    {agent.name}{' '}
                    <span className="font-mono text-[11px] font-normal text-slate-400">
                      ({agent.model})
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-600 dark:text-[#9CA0AA]">
                    {formatTokens(agent.tokensUsedToday)} · {local ? '$0.00 (lokal)' : `${formatUsd(usd)}`}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#141519]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      pct >= 90
                        ? 'bg-rose-600'
                        : pct >= 70
                        ? 'bg-amber-500'
                        : local
                        ? 'bg-emerald-600'
                        : 'bg-blue-600'
                    }`}
                    style={{ width: `${Math.max(pct, agent.tokensUsedToday > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
