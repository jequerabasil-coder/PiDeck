import { useEffect, useMemo, useState } from 'react';
import { Mic, MicOff, Send, Sparkles, X } from 'lucide-react';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { triggerHaptic } from '../lib/haptics';
import type { Agent } from '../types';
import { AgentAvatar } from './AgentAvatar';

const VOICE_EXAMPLES = [
  'Cek kenapa nginx error 502 dan rapikan log terbaru',
  'Perbaiki ukuran tombol mobile di halaman utama',
  'Backup database lalu cek query yang paling lambat',
] as const;

const DOMAIN_KEYWORDS: { terms: string[]; roleTerms: string[] }[] = [
  {
    terms: ['nginx', 'vps', 'server', 'docker', 'ram', 'cpu', 'log', 'deploy', 'ssl', 'systemd'],
    roleTerms: ['ops', 'infra', 'devops', 'server', 'vps', 'deploy', 'sys'],
  },
  {
    terms: ['ui', 'ux', 'tombol', 'mobile', 'hp', 'warna', 'layout', 'css', 'animasi', 'tampilan'],
    roleTerms: ['ui', 'ux', 'front', 'design', 'web', 'mobile'],
  },
  {
    terms: ['api', 'database', 'db', 'sql', 'query', 'backend', 'endpoint', 'auth', 'token'],
    roleTerms: ['back', 'api', 'db', 'data', 'server', 'coder', 'eng'],
  },
  {
    terms: ['test', 'review', 'audit', 'diff', 'bug', 'error', 'security', 'keamanan'],
    roleTerms: ['review', 'qa', 'test', 'audit', 'sec'],
  },
];

function detectBestAgent(text: string, agents: Agent[]): { agent: Agent; reason: string } | null {
  const clean = text.trim().toLowerCase();
  if (!clean || agents.length === 0) return null;

  const enabled = agents.filter((a) => a.enabled);
  const pool = enabled.length > 0 ? enabled : agents;

  // 1. Direct @mention or agent name match
  const byName = pool.find(
    (ag) => clean.includes(`@${ag.name.toLowerCase()}`) || clean.includes(ag.name.toLowerCase())
  );
  if (byName) {
    return { agent: byName, reason: `Menyebut "${byName.name}"` };
  }

  // 2. Domain keyword match against agent role / workspace
  for (const group of DOMAIN_KEYWORDS) {
    const matchedTerm = group.terms.find((term) => clean.includes(term));
    if (!matchedTerm) continue;
    const byRole = pool.find((ag) => {
      const hay = `${ag.role} ${ag.workspace} ${ag.name}`.toLowerCase();
      return group.roleTerms.some((rt) => hay.includes(rt));
    });
    if (byRole) {
      return { agent: byRole, reason: `Cocok kata "${matchedTerm}"` };
    }
  }

  return null;
}

interface VoiceTaskModalProps {
  open: boolean;
  agents: Agent[];
  defaultRequirePlan: boolean;
  hapticsEnabled?: boolean;
  emergencyFreeze?: boolean;
  onClose: () => void;
  onSubmit: (
    agentId: string,
    prompt: string,
    startImmediately: boolean,
    requirePlanFirst: boolean
  ) => void;
}

export function VoiceTaskModal({
  open,
  agents,
  defaultRequirePlan,
  hapticsEnabled = true,
  emergencyFreeze = false,
  onClose,
  onSubmit,
}: VoiceTaskModalProps) {
  const enabledAgents = useMemo(() => agents.filter((a) => a.enabled), [agents]);
  const [transcript, setTranscript] = useState('');
  const [manualAgentId, setManualAgentId] = useState<string | null>(null);
  const [planFirst, setPlanFirst] = useState(defaultRequirePlan);
  const [startNow, setStartNow] = useState(true);

  const voice = useVoiceInput(
    (chunk) => {
      setTranscript((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
      triggerHaptic('tick', hapticsEnabled);
    },
    { continuous: true, interimResults: true, lang: 'id-ID' }
  );

  useEffect(() => {
    if (open) {
      setTranscript('');
      setManualAgentId(null);
      setPlanFirst(defaultRequirePlan);
      setStartNow(!emergencyFreeze);
      voice.clearNotice();
    } else {
      voice.stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultRequirePlan, emergencyFreeze]);

  const detected = useMemo(() => detectBestAgent(transcript, agents), [transcript, agents]);
  const selectedAgentId =
    manualAgentId || detected?.agent.id || enabledAgents[0]?.id || agents[0]?.id || '';

  if (!open) return null;

  const displayPreview = voice.interimTranscript
    ? `${transcript}${transcript.trim() ? ' ' : ''}${voice.interimTranscript}`
    : transcript;

  const handleToggleMic = () => {
    triggerHaptic(voice.listening ? 'tap' : 'tick', hapticsEnabled);
    voice.toggle();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalPrompt = displayPreview.trim();
    if (!finalPrompt || !selectedAgentId) return;
    voice.stop();
    triggerHaptic('success', hapticsEnabled);
    onSubmit(selectedAgentId, finalPrompt, emergencyFreeze ? false : startNow, planFirst);
    setTranscript('');
    onClose();
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-task-title"
    >
      <button
        type="button"
        aria-label="Tutup Voice Note"
        onClick={() => {
          voice.stop();
          onClose();
        }}
        className="absolute inset-0 cursor-default"
      />

      <form
        onSubmit={handleSubmit}
        className="animate-sheet-up relative z-10 w-full max-w-lg rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-[#2A2D36] dark:bg-[#181A1F] pb-safe"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-[#3A3E4A]" />

        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-[#24272F]">
          <div>
            <h2
              id="voice-task-title"
              className="text-base font-semibold text-slate-900 dark:text-[#F5F5F7]"
            >
              Voice Note → Task
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8E929C]">
              Ngomong santai dalam bahasa Indonesia, agent dipilih otomatis.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              voice.stop();
              onClose();
            }}
            aria-label="Tutup"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-[#9CA0AA] dark:hover:bg-[#242730]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Big one-hand mic control + animated waveform */}
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 py-5 px-4 dark:border-[#262932] dark:bg-[#131418]">
            <div className="relative flex items-center justify-center">
              {voice.listening && (
                <span
                  className="animate-panic-ring pointer-events-none absolute h-20 w-20 rounded-full bg-rose-500/35"
                  aria-hidden="true"
                />
              )}
              <button
                type="button"
                onClick={handleToggleMic}
                aria-label={voice.listening ? 'Hentikan rekaman' : 'Mulai bicara'}
                className={`btn-press relative z-10 flex h-[72px] w-[72px] items-center justify-center rounded-full text-white shadow-lg transition-colors ${
                  voice.listening
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-blue-600 hover:bg-blue-500'
                }`}
              >
                {voice.listening ? (
                  <MicOff className="h-7 w-7" aria-hidden="true" />
                ) : (
                  <Mic className="h-7 w-7" aria-hidden="true" />
                )}
              </button>
            </div>

            {voice.listening ? (
              <div className="flex items-center gap-2">
                <div className="flex h-5 items-center gap-1" aria-hidden="true">
                  {[0, 120, 240, 80, 200].map((delay, idx) => (
                    <span
                      key={idx}
                      className="animate-voice-bar h-4 w-1 rounded-full bg-rose-500"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </div>
                <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  Mendengarkan… ketuk untuk selesai
                </span>
              </div>
            ) : (
              <span className="text-xs font-medium text-slate-600 dark:text-[#9CA0AA]">
                {voice.isSupported
                  ? 'Ketuk tombol mic untuk mulai dikte suara'
                  : 'Mic browser tidak tersedia — pakai contoh atau ketik'}
              </span>
            )}

            {voice.voiceNotice && (
              <p className="text-center text-xs text-amber-700 dark:text-amber-400">
                {voice.voiceNotice}
              </p>
            )}
          </div>

          {/* Live editable transcript */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="voice-transcript"
                className="text-xs font-medium text-slate-600 dark:text-[#9CA0AA]"
              >
                Hasil transkrip (bisa diedit)
              </label>
              {transcript && (
                <button
                  type="button"
                  onClick={() => {
                    setTranscript('');
                    setManualAgentId(null);
                  }}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-[#8E929C] dark:hover:text-[#F5F5F7]"
                >
                  Hapus
                </button>
              )}
            </div>
            <textarea
              id="voice-transcript"
              rows={3}
              value={displayPreview}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder='Contoh: "Cek error 502 di nginx lalu beri saran perbaikan"'
              className="mt-1.5 w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
            />
          </div>

          {/* Example voice chips for quick try / fallback */}
          {!displayPreview.trim() && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#8E929C]">
                Contoh cepat sekali ketuk:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {VOICE_EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      setTranscript(example);
                      triggerHaptic('tap', hapticsEnabled);
                    }}
                    className="btn-press rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:border-[#2C303A] dark:bg-[#1E2026] dark:text-[#D3D6DD]"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Auto-detected agent selector */}
          {agents.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-600 dark:text-[#9CA0AA]">
                  Kirim ke Agent
                </p>
                {detected && !manualAgentId && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Otomatis · {detected.reason}
                  </span>
                )}
              </div>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {agents.map((ag) => {
                  const active = ag.id === selectedAgentId;
                  return (
                    <button
                      key={ag.id}
                      type="button"
                      disabled={!ag.enabled}
                      onClick={() => setManualAgentId(ag.id)}
                      className={`btn-press flex min-w-[74px] shrink-0 flex-col items-center gap-1 rounded-2xl border px-2 py-2 text-center transition-colors disabled:opacity-40 ${
                        active
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/30'
                          : 'border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-[#2A2D36] dark:bg-[#1E2026]'
                      }`}
                    >
                      <AgentAvatar agent={ag} size="sm" />
                      <span className="max-w-[66px] truncate text-[11px] font-medium text-slate-800 dark:text-[#E5E7EB]">
                        {ag.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-700 dark:text-[#D3D6DD]">
            <label className="flex min-h-[34px] cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={planFirst}
                onChange={(e) => setPlanFirst(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-blue-600"
              />
              Rencana 3 poin dulu
            </label>
            <label className="flex min-h-[34px] cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={emergencyFreeze ? false : startNow}
                disabled={emergencyFreeze}
                onChange={(e) => setStartNow(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-blue-600 disabled:opacity-40"
              />
              {emergencyFreeze ? 'Antre (Freeze aktif)' : 'Langsung jalankan'}
            </label>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                voice.stop();
                onClose();
              }}
              className="btn-press min-h-[46px] flex-1 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#323640] dark:bg-[#22252D] dark:text-[#E5E7EB]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!displayPreview.trim() || !selectedAgentId}
              className="btn-press inline-flex min-h-[46px] flex-[1.4] items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-45"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Kirim Jadi Task
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
