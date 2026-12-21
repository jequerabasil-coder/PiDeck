import { useState } from 'react';
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ROUTINE_TEMPLATES } from '../data/seed';
import type { Agent, RoutineCadence, RoutineItem } from '../types';
import { formatRelativeTime } from '../utils/format';
import { AgentAvatar } from './AgentAvatar';

interface RoutinesViewProps {
  agents: Agent[];
  routines: RoutineItem[];
  onAddRoutine: (input: Omit<RoutineItem, 'id' | 'nextRunAt' | 'runHistory'>) => void;
  onToggleRoutine: (routineId: string) => void;
  onDeleteRoutine: (routineId: string) => void;
  onRunRoutineNow: (routineId: string) => string | null;
  onOpenTask: (taskId: string) => void;
  onGoCreateAgent: () => void;
}

function formatNextEta(ts: number): string {
  const diffMin = Math.round((ts - Date.now()) / 60_000);
  if (diffMin <= 1) return 'sebentar lagi';
  if (diffMin < 60) return `dalam ${diffMin} mnt`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `dalam ${diffHr} jam`;
  const diffDay = Math.round(diffHr / 24);
  return `dalam ${diffDay} hr`;
}

export function RoutinesView({
  agents,
  routines,
  onAddRoutine,
  onToggleRoutine,
  onDeleteRoutine,
  onRunRoutineNow,
  onOpenTask,
  onGoCreateAgent,
}: RoutinesViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [agentId, setAgentId] = useState(agents[0]?.id ?? '');
  const [prompt, setPrompt] = useState('');
  const [cadenceType, setCadenceType] = useState<RoutineCadence>('daily');
  const [timeOfDay, setTimeOfDay] = useState('07:00');
  const [intervalHours, setIntervalHours] = useState(6);
  const [cronExpression, setCronExpression] = useState('0 7 * * *');
  const [requireApproval, setRequireApproval] = useState(true);
  const [notifyOnFinish, setNotifyOnFinish] = useState(true);

  const agentMap = new Map(agents.map((a) => [a.id, a]));
  const activeCount = routines.filter((r) => r.enabled).length;

  const openNewForm = (tpl?: (typeof ROUTINE_TEMPLATES)[number]) => {
    if (agents.length === 0) {
      onGoCreateAgent();
      return;
    }
    setAgentId(agents[0]?.id ?? '');
    if (tpl) {
      setTitle(tpl.title);
      setDescription(tpl.description);
      setPrompt(tpl.prompt);
      setCadenceType(tpl.cadenceType);
      setTimeOfDay(tpl.timeOfDay ?? '07:00');
      setIntervalHours(tpl.intervalHours ?? 6);
      setCronExpression(tpl.cronExpression);
      setRequireApproval(tpl.requireApproval);
      setNotifyOnFinish(true);
    } else {
      setTitle('');
      setDescription('');
      setPrompt('');
      setCadenceType('daily');
      setTimeOfDay('07:00');
      setIntervalHours(6);
      setCronExpression('0 7 * * *');
      setRequireApproval(true);
      setNotifyOnFinish(true);
    }
    setFormOpen(true);
  };

  const buildScheduleMeta = () => {
    const [hh = '07', mm = '00'] = timeOfDay.split(':');
    if (cadenceType === 'interval') {
      return {
        scheduleLabel: `Tiap ${intervalHours} jam`,
        cronExpression: `0 */${Math.max(1, intervalHours)} * * *`,
      };
    }
    if (cadenceType === 'weekly') {
      return {
        scheduleLabel: `Mingguan · Senin ${hh}.${mm}`,
        cronExpression: `${Number(mm)} ${Number(hh)} * * 1`,
      };
    }
    if (cadenceType === 'cron') {
      return {
        scheduleLabel: `Cron · ${cronExpression.trim() || '0 7 * * *'}`,
        cronExpression: cronExpression.trim() || '0 7 * * *',
      };
    }
    return {
      scheduleLabel: `Harian · ${hh}.${mm}`,
      cronExpression: `${Number(mm)} ${Number(hh)} * * *`,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !prompt.trim() || !agentId) return;
    const { scheduleLabel, cronExpression: expr } = buildScheduleMeta();
    onAddRoutine({
      title: title.trim(),
      description: description.trim() || 'Jadwal otomatis agent di VPS.',
      agentId,
      prompt: prompt.trim(),
      cadenceType,
      scheduleLabel,
      cronExpression: expr,
      timeOfDay: cadenceType === 'daily' || cadenceType === 'weekly' ? timeOfDay : undefined,
      intervalHours: cadenceType === 'interval' ? intervalHours : undefined,
      enabled: true,
      requireApproval,
      notifyOnFinish,
    });
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F7] text-balance">
            Rutinitas 24/7
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#9CA0AA]">
            Jadwal otomatis di VPS ala OpenBot — {activeCount} aktif dari {routines.length} rutinitas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openNewForm()}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-500 active:scale-[0.98] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Buat Rutinitas
        </button>
      </div>

      {/* Quick templates */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold text-slate-500 dark:text-[#8E929C]">
          Template Cepat
        </h2>
        <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {ROUTINE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => openNewForm(tpl)}
              className="flex min-h-[44px] shrink-0 flex-col items-start rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-blue-500/60 hover:bg-slate-50 dark:border-[#252830] dark:bg-[#181A1F] dark:hover:border-blue-500/60 dark:hover:bg-[#1F2229]"
            >
              <span className="text-xs font-semibold text-slate-900 dark:text-[#F5F5F7] whitespace-nowrap">
                {tpl.title}
              </span>
              <span className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E929C] whitespace-nowrap">
                {tpl.scheduleLabel}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Active routines list */}
      {routines.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-[#252830] dark:bg-[#181A1F]">
          <CalendarClock className="mx-auto h-9 w-9 text-slate-400 dark:text-[#6B707B]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
            Belum ada rutinitas terjadwal
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-[#9CA0AA]">
            Biarkan agent mengecek RAM VPS, log error, atau audit dependency secara otomatis tanpa harus diketik ulang.
          </p>
          <button
            type="button"
            onClick={() => openNewForm(ROUTINE_TEMPLATES[0])}
            className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-500"
          >
            Pakai Template Pagi
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {routines.map((rt) => {
            const ag = agentMap.get(rt.agentId);
            const expanded = expandedId === rt.id;

            return (
              <article
                key={rt.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-[#252830] dark:bg-[#181A1F]"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-start gap-3">
                      <AgentAvatar agent={ag} size="sm" />
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
                          {rt.title}
                        </h3>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-[#9CA0AA]">
                          <span className="font-mono tabular-nums">{rt.scheduleLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ag?.name ?? 'Agent tidak ditemukan'}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              rt.enabled
                                ? 'font-medium text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-500 dark:text-[#8E929C]'
                            }
                          >
                            {rt.enabled ? `Aktif (${formatNextEta(rt.nextRunAt)})` : 'Dijeda'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-600 dark:text-[#C7CBD4]">
                      {rt.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-[#8E929C]">
                      <span className="font-mono tabular-nums">{rt.cronExpression}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {rt.requireApproval ? 'Wajib cek rencana' : 'Jalan otomatis'}
                      </span>
                      {rt.lastRunAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Terakhir {formatRelativeTime(rt.lastRunAt)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleRoutine(rt.id)}
                        className={`min-h-[40px] rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                          rt.enabled
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#323640] dark:bg-[#22252D] dark:text-[#E5E7EB]'
                        }`}
                      >
                        {rt.enabled ? 'Aktif' : 'Aktifkan'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const taskId = onRunRoutineNow(rt.id);
                          if (taskId) onOpenTask(taskId);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-medium text-white hover:opacity-90 active:scale-[0.98] dark:bg-[#F5F5F7] dark:text-[#111214] whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Jalankan
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : rt.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-[#9CA0AA] dark:hover:bg-[#22252E] whitespace-nowrap"
                      >
                        Riwayat ({rt.runHistory.length})
                        {expanded ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus rutinitas ${rt.title}`}
                        onClick={() => onDeleteRoutine(rt.id)}
                        className="flex h-[38px] w-[38px] items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {expanded && (
                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 dark:border-[#24272F]">
                    <p className="text-xs font-medium text-slate-500 dark:text-[#8E929C]">
                      Instruksi: <span className="font-normal text-slate-700 dark:text-[#C7CBD4]">{rt.prompt}</span>
                    </p>
                    {rt.runHistory.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-[#8E929C]">
                        Belum pernah dijalankan. Ketuk tombol Jalankan untuk menguji sekarang.
                      </p>
                    ) : (
                      <ul className="divide-y divide-slate-100 dark:divide-[#24272F]">
                        {rt.runHistory.map((log) => (
                          <li key={log.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                            <div className="min-w-0">
                              <p className="text-slate-700 dark:text-[#D3D6DD]">{log.summary}</p>
                              <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-[#8E929C] tabular-nums">
                                {formatRelativeTime(log.ranAt)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenTask(log.taskId)}
                              className="shrink-0 font-medium text-blue-600 hover:underline dark:text-blue-400 whitespace-nowrap"
                            >
                              Lihat Task
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Add routine modal / mobile bottom sheet */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Buat rutinitas baru"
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
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
                Tambah Rutinitas Otomatis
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

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                  Nama rutinitas
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="mis. Cek kesehatan RAM pagi"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                    Agent pelaksana
                  </label>
                  <select
                    value={agentId}
                    onChange={(e) => setAgentId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                  >
                    {agents.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.name} ({ag.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                    Frekuensi
                  </label>
                  <select
                    value={cadenceType}
                    onChange={(e) => setCadenceType(e.target.value as RoutineCadence)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                  >
                    <option value="daily">Harian</option>
                    <option value="interval">Tiap beberapa jam</option>
                    <option value="weekly">Mingguan (Senin)</option>
                    <option value="cron">Ekspresi Cron</option>
                  </select>
                </div>
              </div>

              {cadenceType === 'interval' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                    Ulangi setiap (jam)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={intervalHours}
                    onChange={(e) => setIntervalHours(Number(e.target.value) || 1)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                  />
                </div>
              )}

              {(cadenceType === 'daily' || cadenceType === 'weekly') && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                    Jam jalan (WIB)
                  </label>
                  <input
                    type="time"
                    value={timeOfDay}
                    onChange={(e) => setTimeOfDay(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                  />
                </div>
              )}

              {cadenceType === 'cron' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                    Ekspresi cron (5 kolom)
                  </label>
                  <input
                    type="text"
                    value={cronExpression}
                    onChange={(e) => setCronExpression(e.target.value)}
                    placeholder="0 7 * * *"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                  Instruksi untuk agent
                </label>
                <textarea
                  required
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Tulis perintah yang dijalankan tiap jadwal..."
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                />
              </div>

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-[#262932]">
                <div>
                  <p className="text-xs font-medium text-slate-800 dark:text-[#E5E7EB]">
                    Wajib cek rencana dulu sebelum eksekusi
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E929C]">
                    Lebih aman untuk operasi yang menyentuh file produksi
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={requireApproval}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                  className="h-5 w-5 rounded accent-blue-600"
                />
              </label>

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
                  Simpan Rutinitas
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
