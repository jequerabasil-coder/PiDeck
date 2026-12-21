import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  ListTodo,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Users,
  X,
} from 'lucide-react';
import { useVoiceInput } from '../hooks/useVoiceInput';
import type { Agent, ChatMessage, ChatThread } from '../types';
import { formatClockTime } from '../utils/format';
import { AgentAvatar } from './AgentAvatar';

interface ChatViewProps {
  agents: Agent[];
  threads: ChatThread[];
  messages: ChatMessage[];
  onEnsureDirectThread: (agentId: string) => string;
  onEnsureTeamRoom: () => string;
  onSendMessage: (threadId: string, text: string) => void;
  onHandoffMessage: (messageId: string, targetAgentId: string, note?: string) => void;
  onConvertToTask: (messageId: string, fallbackAgentId?: string) => string | null;
  onOpenTask: (taskId: string) => void;
  onGoCreateAgent: () => void;
}

export function ChatView({
  agents,
  threads,
  messages,
  onEnsureDirectThread,
  onEnsureTeamRoom,
  onSendMessage,
  onHandoffMessage,
  onConvertToTask,
  onOpenTask,
  onGoCreateAgent,
}: ChatViewProps) {
  const [activeThreadId, setActiveThreadId] = useState<string | null>(
    threads[0]?.id ?? null
  );
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [draft, setDraft] = useState('');
  const [handoffMsg, setHandoffMsg] = useState<ChatMessage | null>(null);
  const [handoffTargetId, setHandoffTargetId] = useState<string>('');
  const [handoffNote, setHandoffNote] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  const voice = useVoiceInput((text) => {
    setDraft((prev) => (prev ? `${prev} ${text}` : text));
  });

  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);

  const sortedThreads = useMemo(
    () => [...threads].sort((a, b) => b.updatedAt - a.updatedAt),
    [threads]
  );

  const activeThread = useMemo(
    () => sortedThreads.find((t) => t.id === activeThreadId) ?? sortedThreads[0] ?? null,
    [activeThreadId, sortedThreads]
  );

  const threadMessages = useMemo(() => {
    if (!activeThread) return [];
    return messages
      .filter((m) => m.threadId === activeThread.id)
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [activeThread, messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length, activeThread?.id, isTyping]);

  if (agents.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-[#252830] dark:bg-[#181A1F]">
        <MessageSquare className="mx-auto h-9 w-9 text-slate-400 dark:text-[#6B707B]" aria-hidden="true" />
        <h1 className="mt-3 text-lg font-semibold text-slate-900 dark:text-[#F5F5F7]">
          Belum ada agent untuk diajak ngobrol
        </h1>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-[#9CA0AA]">
          Buat agent pertamamu dulu agar bisa mengobrol langsung, mention @agent, dan mengoper tugas antar-agent.
        </p>
        <button
          type="button"
          onClick={onGoCreateAgent}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-500"
        >
          Buat Agent Pertama
        </button>
      </div>
    );
  }

  const handleOpenThread = (threadId: string) => {
    setActiveThreadId(threadId);
    setMobileShowChat(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const tid = activeThread?.id ?? onEnsureTeamRoom();
    if (!activeThread) setActiveThreadId(tid);
    onSendMessage(tid, draft);
    setDraft('');
    setIsTyping(true);
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = window.setTimeout(() => {
      setIsTyping(false);
      typingTimerRef.current = null;
    }, 650);
  };

  const openHandoffSheet = (msg: ChatMessage) => {
    const firstOther = agents.find((a) => a.id !== msg.senderAgentId) ?? agents[0];
    setHandoffMsg(msg);
    setHandoffTargetId(firstOther?.id ?? '');
    setHandoffNote('');
  };

  const confirmHandoff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoffMsg || !handoffTargetId) return;
    onHandoffMessage(handoffMsg.id, handoffTargetId, handoffNote);
    setHandoffMsg(null);
    setHandoffNote('');
  };

  return (
    <div className="space-y-4">
      <div className="hidden lg:block">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F7]">
          Chat & Handoff Agent
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-[#9CA0AA]">
          Obrolan langsung per agent, mention <span className="font-mono">@nama-agent</span> di ruang tim, atau oper hasil analisa ke agent lain.
        </p>
      </div>

      <div className="grid gap-4 lg:h-[calc(100vh-195px)] lg:min-h-[520px] lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Thread list */}
        <aside
          className={`flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-[#252830] dark:bg-[#181A1F] ${
            mobileShowChat ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-[#24272F]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F7]">
              Percakapan
            </h2>
            <button
              type="button"
              onClick={() => handleOpenThread(onEnsureTeamRoom())}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 text-xs font-medium text-slate-800 hover:bg-slate-200 dark:bg-[#23262F] dark:text-[#E5E7EB] dark:hover:bg-[#2D313D] whitespace-nowrap"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Tim
            </button>
          </div>

          <div className="flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-[#24272F]">
            {sortedThreads.map((th) => {
              const lastMsg = messages
                .filter((m) => m.threadId === th.id)
                .sort((a, b) => b.timestamp - a.timestamp)[0];
              const directAgent = th.mode === 'direct' ? agentMap.get(th.agentIds[0]) : undefined;
              const active = activeThread?.id === th.id;

              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => handleOpenThread(th.id)}
                  className={`flex min-h-[68px] w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                    active
                      ? 'bg-slate-100 dark:bg-[#22252E]'
                      : 'hover:bg-slate-50 dark:hover:bg-[#1E2027]'
                  }`}
                >
                  {th.mode === 'room' ? (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400">
                      <Users className="h-5 w-5" aria-hidden="true" />
                    </span>
                  ) : (
                    <AgentAvatar agent={directAgent} size="sm" />
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900 dark:text-[#F5F5F7]">
                        {th.title}
                      </span>
                      {lastMsg && (
                        <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                          {formatClockTime(lastMsg.timestamp)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-[#8E929C]">
                      {lastMsg?.text ?? 'Mulai percakapan baru…'}
                    </p>
                  </div>
                </button>
              );
            })}

            {/* Shortcut rows to start direct chat with any agent lacking a thread */}
            {agents
              .filter((ag) => !sortedThreads.some((t) => t.mode === 'direct' && t.agentIds[0] === ag.id))
              .map((ag) => (
                <button
                  key={`start-${ag.id}`}
                  type="button"
                  onClick={() => handleOpenThread(onEnsureDirectThread(ag.id))}
                  className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left opacity-80 hover:bg-slate-50 hover:opacity-100 dark:hover:bg-[#1E2027]"
                >
                  <AgentAvatar agent={ag} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800 dark:text-[#D3D6DD]">
                      Chat {ag.name}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-[#8E929C]">{ag.role}</p>
                  </div>
                </button>
              ))}
          </div>
        </aside>

        {/* Active chat pane */}
        <section
          className={`flex min-h-[65vh] flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden lg:min-h-0 dark:border-[#252830] dark:bg-[#181A1F] ${
            mobileShowChat ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Chat header */}
          <div className="flex h-[60px] shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-3 sm:px-4 dark:border-[#24272F]">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                aria-label="Kembali ke daftar chat"
                onClick={() => setMobileShowChat(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden dark:text-[#C7CBD4] dark:hover:bg-[#23262F]"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>

              {activeThread?.mode === 'room' ? (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400">
                  <Users className="h-4 w-4" aria-hidden="true" />
                </span>
              ) : (
                <AgentAvatar
                  agent={activeThread ? agentMap.get(activeThread.agentIds[0]) : agents[0]}
                  size="sm"
                />
              )}

              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-[#F5F5F7]">
                  {activeThread?.title ?? 'Ruang Tim VPS'}
                </h2>
                <p className="truncate text-xs text-slate-500 dark:text-[#8E929C]">
                  {activeThread?.mode === 'room'
                    ? `${agents.length} agent terhubung · ketik @nama untuk oper`
                    : activeThread
                    ? agentMap.get(activeThread.agentIds[0])?.workspace ?? 'Workspace agent'
                    : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {threadMessages.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-[#8E929C]">
                Kirim pesan pertama atau pakai tombol mikrofon di bawah.
              </div>
            ) : (
              threadMessages.map((msg) => {
                const isUser = msg.senderRole === 'user';
                const isSystem = msg.senderRole === 'system';
                const sender = msg.senderAgentId ? agentMap.get(msg.senderAgentId) : undefined;
                const fromAgent = msg.handoffFromAgentId
                  ? agentMap.get(msg.handoffFromAgentId)
                  : undefined;

                if (isSystem) {
                  return (
                    <p
                      key={msg.id}
                      className="text-center text-xs text-slate-500 dark:text-[#8E929C]"
                    >
                      {msg.text}
                    </p>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`animate-msg-in flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && <AgentAvatar agent={sender} size="xs" className="mt-1" />}

                    <div className={`max-w-[85%] space-y-1.5 sm:max-w-[75%] ${isUser ? 'items-end' : 'items-start'}`}>
                      {!isUser && (
                        <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500 dark:text-[#8E929C]">
                          <span className="font-semibold text-slate-700 dark:text-[#D3D6DD]">
                            {sender?.name ?? 'agent'}
                          </span>
                          {fromAgent && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>operan dari {fromAgent.name}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatClockTime(msg.timestamp)}</span>
                        </div>
                      )}

                      <div
                        className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          isUser
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-[#262932] dark:bg-[#1E2027] dark:text-[#E5E7EB]'
                        }`}
                      >
                        {msg.text}
                      </div>

                      <div
                        className={`flex flex-wrap items-center gap-2 text-[11px] ${
                          isUser ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {isUser && (
                          <span className="font-mono text-slate-400 tabular-nums">
                            {formatClockTime(msg.timestamp)}
                          </span>
                        )}

                        {msg.linkedTaskId ? (
                          <button
                            type="button"
                            onClick={() => onOpenTask(msg.linkedTaskId!)}
                            className="inline-flex min-h-[30px] items-center gap-1 font-medium text-blue-600 hover:underline dark:text-blue-400"
                          >
                            <ListTodo className="h-3.5 w-3.5" aria-hidden="true" />
                            Buka Task
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const id = onConvertToTask(
                                msg.id,
                                activeThread?.mode === 'direct' ? activeThread.agentIds[0] : agents[0]?.id
                              );
                              if (id) onOpenTask(id);
                            }}
                            className="inline-flex min-h-[30px] items-center gap-1 text-slate-500 hover:text-slate-900 dark:text-[#8E929C] dark:hover:text-[#F5F5F7]"
                          >
                            <ListTodo className="h-3.5 w-3.5" aria-hidden="true" />
                            Jadikan Task
                          </button>
                        )}

                        {!isUser && agents.length > 1 && (
                          <button
                            type="button"
                            onClick={() => openHandoffSheet(msg)}
                            className="inline-flex min-h-[30px] items-center gap-1 text-slate-500 hover:text-blue-600 dark:text-[#8E929C] dark:hover:text-blue-400"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            Oper
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {isTyping && (
              <div className="animate-msg-in flex items-center gap-2.5" aria-live="polite">
                <AgentAvatar
                  agent={activeThread?.mode === 'direct' ? agentMap.get(activeThread.agentIds[0]) : agents[0]}
                  size="xs"
                />
                <div className="inline-flex items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#262932] dark:bg-[#1E2027]">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-typing-dot dark:bg-[#9CA0AA]" />
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-typing-dot dark:bg-[#9CA0AA]"
                    style={{ animationDelay: '160ms' }}
                  />
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-typing-dot dark:bg-[#9CA0AA]"
                    style={{ animationDelay: '320ms' }}
                  />
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* @mention quick row */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 px-3 py-2 no-scrollbar dark:border-[#24272F]">
            {agents.map((ag) => (
              <button
                key={ag.id}
                type="button"
                onClick={() =>
                  setDraft((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@${ag.name} `)
                }
                className="min-h-[32px] shrink-0 rounded-lg bg-slate-100 px-2.5 font-mono text-[11px] font-medium text-slate-700 hover:bg-slate-200 dark:bg-[#23262F] dark:text-[#C7CBD4] dark:hover:bg-[#2D313D] whitespace-nowrap"
              >
                @{ag.name}
              </button>
            ))}
          </div>

          {/* Voice live transcript / notice feedback */}
          {voice.listening && (
            <div className="flex items-center gap-2 border-t border-slate-100 bg-rose-50/70 px-3.5 py-2 text-xs text-rose-700 dark:border-[#24272F] dark:bg-rose-950/25 dark:text-rose-300">
              <span className="flex h-3.5 items-center gap-0.5 shrink-0" aria-hidden="true">
                {[0, 120, 240].map((delay, i) => (
                  <span
                    key={i}
                    className="animate-voice-bar h-3 w-0.5 rounded-full bg-rose-500"
                    style={{ animationDelay: `${delay}ms` }}
                  />
                ))}
              </span>
              <span className="truncate">
                {voice.interimTranscript || 'Mendengarkan… silakan bicara'}
              </span>
            </div>
          )}

          {voice.voiceNotice && (
            <p className="border-t border-slate-100 px-3.5 py-2 text-xs text-amber-700 dark:border-[#24272F] dark:text-amber-400">
              {voice.voiceNotice}
            </p>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex shrink-0 items-center gap-2 border-t border-slate-100 p-3 dark:border-[#24272F]"
          >
            <button
              type="button"
              aria-label={voice.listening ? 'Hentikan rekaman suara' : 'Dikte pesan dengan suara'}
              onClick={voice.toggle}
              className={`btn-press flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                voice.listening
                  ? 'border-rose-500 bg-rose-600 text-white'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-[#323640] dark:text-[#9CA0AA] dark:hover:bg-[#23262F]'
              }`}
            >
              {voice.listening ? (
                <MicOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Mic className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                activeThread?.mode === 'room'
                  ? 'Tulis pesan atau @agent untuk oper…'
                  : 'Tulis instruksi atau pertanyaan…'
              }
              className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7] dark:focus:bg-[#111214]"
            />

            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Kirim pesan"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-40"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      </div>

      {/* Handoff bottom sheet */}
      {handoffMsg && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Oper konteks ke agent lain"
        >
          <button
            type="button"
            aria-label="Tutup dialog handoff"
            onClick={() => setHandoffMsg(null)}
            className="animate-fade-in fixed inset-0 bg-black/60 backdrop-blur-[2px]"
          />
          <form
            onSubmit={confirmHandoff}
            className="animate-sheet-up relative z-10 w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 pb-8 shadow-2xl sm:rounded-2xl sm:p-6 dark:border-[#2A2E37] dark:bg-[#181A1F]"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden dark:bg-slate-700" />
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F7]">
                Oper Konteks ke Agent Lain
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setHandoffMsg(null)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-[#23262F]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 line-clamp-3 rounded-xl bg-slate-100 p-3 text-xs leading-relaxed text-slate-700 dark:bg-[#111214] dark:text-[#C7CBD4]">
              {handoffMsg.text}
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                  Pilih agent tujuan
                </label>
                <select
                  value={handoffTargetId}
                  onChange={(e) => setHandoffTargetId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                >
                  {agents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name} — {ag.role}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-[#C7CBD4]">
                  Catatan tambahan (opsional)
                </label>
                <input
                  type="text"
                  value={handoffNote}
                  onChange={(e) => setHandoffNote(e.target.value)}
                  placeholder="mis. Tolong siapkan patch dan test ringan"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-[#323640] dark:bg-[#111214] dark:text-[#F5F5F7]"
                />
              </div>

              <button
                type="submit"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-medium text-white hover:bg-blue-500"
              >
                <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
                Oper Sekarang
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
