import { useMemo, useState } from 'react';
import {
  Bot,
  CalendarClock,
  LayoutGrid,
  MessageSquare,
  Mic,
  Moon,
  OctagonAlert,
  Plus,
  Server,
  ShieldAlert,
  Sun,
  Unlock,
} from 'lucide-react';
import { AgentFilesModal } from './components/AgentFilesModal';
import { AgentsView } from './components/AgentsView';
import { ApprovalsView } from './components/ApprovalsView';
import { BoardView } from './components/BoardView';
import { ChatView } from './components/ChatView';
import { NewTaskModal } from './components/NewTaskModal';
import { OfflineBanner } from './components/OfflineBanner';
import { OnboardingView } from './components/OnboardingView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PanicKillSwitchModal } from './components/PanicKillSwitchModal';
import { PinLockOverlay } from './components/PinLockOverlay';
import { RoutinesView } from './components/RoutinesView';
import { TaskInspector } from './components/TaskInspector';
import { VoiceTaskModal } from './components/VoiceTaskModal';
import { VpsView } from './components/VpsView';
import { usePiDeckState } from './hooks/usePiDeckState';
import { triggerHaptic } from './lib/haptics';
import type { TabKey } from './types';
import { formatClockTime, formatRamGb } from './utils/format';

export default function App() {
  const {
    state,
    metrics,
    toast,
    createTask,
    approvePlan,
    restoreCheckpoint,
    approveTask,
    rejectTask,
    toggleTaskRun,
    sendFollowUp,
    forkFromNode,
    switchBranch,
    deleteTask,
    addAgent,
    updateAgent,
    toggleAgentSleep,
    toggleAgentEnabled,
    updateAgentModel,
    updateAgentFallbackModel,
    triggerFailoverSimulation,
    setPinLock,
    disablePinLock,
    clearAuditLogs,
    triggerPanicFreeze,
    resumeFromPanicFreeze,
    importBackupState,
    addRoutine,
    toggleRoutine,
    deleteRoutine,
    runRoutineNow,
    ensureDirectThread,
    ensureTeamRoom,
    sendChatMessage,
    handoffMessageToAgent,
    convertChatToTask,
    addCustomProvider,
    updateCustomProvider,
    setDefaultCustomProvider,
    deleteCustomProvider,
    addSecret,
    toggleSecretAgent,
    deleteSecret,
    resetDailyTokens,
    updateVps,
    connectVps,
    startWithoutVps,
    loadDemoData,
    resetPrototype,
    notify,
  } = usePiDeckState();

  const [activeTab, setActiveTab] = useState<TabKey>('board');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [filesAgentId, setFilesAgentId] = useState<string | null>(null);
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [voiceTaskOpen, setVoiceTaskOpen] = useState(false);
  const [panicModalOpen, setPanicModalOpen] = useState(false);
  const [launchAgentId, setLaunchAgentId] = useState<string | undefined>(undefined);
  const [openCreateAgentForm, setOpenCreateAgentForm] = useState(false);
  const [isLocked, setIsLocked] = useState<boolean>(() =>
    Boolean(state.vps.pinEnabled && state.vps.pinHash && state.vps.pinSalt)
  );

  const selectedTask = useMemo(
    () => state.tasks.find((t) => t.id === selectedTaskId) ?? null,
    [state.tasks, selectedTaskId]
  );

  const selectedAgent = useMemo(
    () =>
      selectedTask
        ? state.agents.find((a) => a.id === selectedTask.agentId)
        : undefined,
    [state.agents, selectedTask]
  );

  const filesAgent = useMemo(
    () => state.agents.find((a) => a.id === filesAgentId) ?? null,
    [state.agents, filesAgentId]
  );

  const showOnboarding = !state.vps.setupComplete && state.agents.length === 0;

  const sidebarItems: {
    key: TabKey;
    label: string;
    icon: typeof LayoutGrid;
    count?: number;
  }[] = [
    { key: 'board', label: 'Board', icon: LayoutGrid },
    { key: 'chat', label: 'Chat', icon: MessageSquare },
    {
      key: 'approvals',
      label: 'Izin',
      icon: ShieldAlert,
      count: metrics.inboxCount > 0 ? metrics.inboxCount : undefined,
    },
    {
      key: 'routines',
      label: 'Rutinitas',
      icon: CalendarClock,
      count: metrics.activeRoutinesCount > 0 ? metrics.activeRoutinesCount : undefined,
    },
    { key: 'agents', label: 'Agents', icon: Bot },
    { key: 'vps', label: 'VPS', icon: Server },
  ];

  // Compact 5-slot thumb-zone nav on mobile (VPS sits cleanly in mobile top bar)
  const mobileNavItems: {
    key: TabKey;
    label: string;
    icon: typeof LayoutGrid;
    count?: number;
  }[] = [
    { key: 'board', label: 'Board', icon: LayoutGrid },
    { key: 'chat', label: 'Chat', icon: MessageSquare },
    {
      key: 'approvals',
      label: 'Izin',
      icon: ShieldAlert,
      count: metrics.inboxCount > 0 ? metrics.inboxCount : undefined,
    },
    { key: 'routines', label: 'Rutin', icon: CalendarClock },
    { key: 'agents', label: 'Agent', icon: Bot },
  ];

  const openNewTask = (agentId?: string) => {
    if (state.agents.length === 0) {
      startWithoutVps();
      setOpenCreateAgentForm(true);
      setActiveTab('agents');
      notify('Buat agent pertamamu dulu');
      return;
    }
    setLaunchAgentId(agentId);
    setNewTaskOpen(true);
  };

  const openVoiceTask = () => {
    if (state.agents.length === 0) {
      startWithoutVps();
      setOpenCreateAgentForm(true);
      setActiveTab('agents');
      notify('Buat agent pertamamu dulu sebelum dikte suara');
      return;
    }
    triggerHaptic('tap', state.vps.hapticsEnabled);
    setVoiceTaskOpen(true);
  };

  const handlePanicButton = () => {
    triggerHaptic('warning', state.vps.hapticsEnabled);
    if (state.vps.emergencyFreeze) {
      resumeFromPanicFreeze();
      return;
    }
    setPanicModalOpen(true);
  };

  const goCreateAgent = () => {
    startWithoutVps();
    setOpenCreateAgentForm(true);
    setActiveTab('agents');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#111214] dark:text-[#F3F4F6]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-60 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white dark:lg:border-[#22252C] dark:lg:bg-[#141519]">
        <div className="flex h-16 items-center px-6 border-b border-slate-100 dark:border-[#22252C]">
          <button
            type="button"
            onClick={() => setActiveTab('board')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-[#F5F5F7] whitespace-nowrap"
          >
            PiDeck
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Navigasi utama">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 text-slate-900 dark:bg-[#22252E] dark:text-[#F5F5F7]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-[#9CA0AA] dark:hover:bg-[#1C1E24] dark:hover:text-[#F5F5F7]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  {item.label}
                </span>
                {item.count !== undefined && (
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums ${
                      item.key === 'approvals'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-500 dark:text-[#8E929C]'
                    }`}
                  >
                    {item.key === 'approvals' && (
                      <span className="h-2 w-2 rounded-full bg-amber-500 animate-status-pulse" aria-hidden="true" />
                    )}
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-slate-200 p-4 dark:border-[#22252C]">
          <button
            type="button"
            onClick={() => openNewTask()}
            className="btn-press flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-medium text-white hover:bg-blue-500 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {state.agents.length === 0 ? 'Buat Agent' : 'Task Baru'}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={openVoiceTask}
              className="btn-press flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#2C303A] dark:bg-[#1B1D23] dark:text-[#D3D6DD] dark:hover:bg-[#23262E] whitespace-nowrap"
            >
              <Mic className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              Voice
            </button>
            <button
              type="button"
              onClick={handlePanicButton}
              className={`btn-press flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                state.vps.emergencyFreeze
                  ? 'border-rose-500 bg-rose-600 text-white hover:bg-rose-500'
                  : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-400 dark:hover:bg-rose-950/50'
              }`}
            >
              <OctagonAlert className="h-3.5 w-3.5" aria-hidden="true" />
              {state.vps.emergencyFreeze ? 'Buka' : 'Freeze'}
            </button>
          </div>

          <PWAInstallButton fullWidth compact />

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E929C]">
            <span className="font-mono tabular-nums">
              {formatRamGb(metrics.usedRamMb)} / {formatRamGb(state.vps.ramTotalMb)}
            </span>
            <button
              type="button"
              onClick={() =>
                updateVps({ theme: state.vps.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label={state.vps.theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
              className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-[#22252E]"
            >
              {state.vps.theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile compact top bar (52px) */}
      <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md lg:hidden dark:border-[#20232A] dark:bg-[#111214]/92">
        <button
          type="button"
          onClick={() => setActiveTab('board')}
          className="text-base font-bold tracking-tight text-slate-900 dark:text-[#F5F5F7] whitespace-nowrap shrink-0"
        >
          PiDeck
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handlePanicButton}
            aria-label={
              state.vps.emergencyFreeze
                ? 'Buka Freeze Darurat'
                : 'Panic Kill Switch — Bekukan semua agent'
            }
            className={`btn-press relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
              state.vps.emergencyFreeze
                ? 'bg-rose-600 text-white'
                : metrics.runningCount > 0
                ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400'
                : 'text-slate-500 hover:bg-slate-100 dark:text-[#9CA0AA] dark:hover:bg-[#1E2027]'
            }`}
          >
            <OctagonAlert className="h-[18px] w-[18px]" aria-hidden="true" />
            {state.vps.emergencyFreeze && (
              <span
                className="animate-status-pulse absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-white"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('vps')}
            aria-label="Pengaturan VPS, Bridge API, dan Install APK"
            className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
              activeTab === 'vps'
                ? 'bg-slate-200 text-slate-900 dark:bg-[#22252E] dark:text-[#F5F5F7]'
                : 'text-slate-600 hover:bg-slate-100 dark:text-[#9CA0AA] dark:hover:bg-[#1E2027]'
            }`}
          >
            <Server className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => openNewTask()}
            aria-label={state.agents.length === 0 ? 'Buat agent pertama' : 'Buat task baru'}
            className="btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Baru
          </button>
        </div>
      </header>

      {/* Main canvas */}
      <main className="lg:pl-60">
        {state.vps.emergencyFreeze && (
          <div
            role="alert"
            className="border-b border-rose-500/40 bg-rose-600 text-white dark:border-rose-900 dark:bg-rose-950/90"
          >
            <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
              <div className="flex items-start gap-2.5 min-w-0">
                <OctagonAlert className="mt-0.5 h-4 w-4 shrink-0 animate-status-pulse" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide">
                    Freeze Darurat Aktif
                    {state.vps.emergencyFreezeAt
                      ? ` · ${formatClockTime(state.vps.emergencyFreezeAt)}`
                      : ''}
                  </p>
                  <p className="truncate text-xs text-rose-100">
                    {state.vps.emergencyFreezeReason || 'Semua agent ditidurkan dan eksekusi dijeda.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('success', state.vps.hapticsEnabled);
                  resumeFromPanicFreeze();
                }}
                className="btn-press inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:bg-rose-600 dark:text-white dark:hover:bg-rose-500 whitespace-nowrap"
              >
                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                Buka Kunci
              </button>
            </div>
          </div>
        )}
        <div key={activeTab} className="animate-tab-enter mx-auto max-w-7xl px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
          {activeTab === 'board' &&
            (showOnboarding ? (
              <OnboardingView
                onConnectVps={(code, provider, customProvider) => {
                  connectVps(code, provider, customProvider);
                  setOpenCreateAgentForm(true);
                  setActiveTab('agents');
                }}
                onStartEmpty={() => {
                  startWithoutVps();
                  setOpenCreateAgentForm(true);
                  setActiveTab('agents');
                }}
                onLoadDemo={() => {
                  loadDemoData();
                  setActiveTab('board');
                }}
                onNotify={notify}
              />
            ) : (
              <BoardView
                agents={state.agents}
                tasks={state.tasks}
                vps={state.vps}
                metrics={metrics}
                selectedTaskId={selectedTaskId}
                onSelectTask={(id) => setSelectedTaskId(id)}
                onApprove={(id) => {
                  triggerHaptic('success', state.vps.hapticsEnabled);
                  approveTask(id);
                }}
                onApprovePlan={(id) => {
                  triggerHaptic('success', state.vps.hapticsEnabled);
                  approvePlan(id);
                }}
                onReject={(id) => {
                  triggerHaptic('reject', state.vps.hapticsEnabled);
                  rejectTask(id);
                }}
                onToggleRun={toggleTaskRun}
                onOpenNewTask={(agentId) => openNewTask(agentId)}
                onOpenVoiceTask={openVoiceTask}
                onOpenApprovalsTab={() => setActiveTab('approvals')}
              />
            ))}

          {activeTab === 'chat' && (
            <ChatView
              agents={state.agents}
              threads={state.chatThreads}
              messages={state.chatMessages}
              onEnsureDirectThread={ensureDirectThread}
              onEnsureTeamRoom={ensureTeamRoom}
              onSendMessage={sendChatMessage}
              onHandoffMessage={handoffMessageToAgent}
              onConvertToTask={convertChatToTask}
              onOpenTask={(id) => setSelectedTaskId(id)}
              onGoCreateAgent={goCreateAgent}
            />
          )}

          {activeTab === 'approvals' && (
            <ApprovalsView
              agents={state.agents}
              tasks={state.tasks}
              hapticsEnabled={state.vps.hapticsEnabled}
              onApprove={approveTask}
              onApprovePlan={approvePlan}
              onReject={rejectTask}
              onSelectTask={(id) => setSelectedTaskId(id)}
              onGoBoard={() => setActiveTab('board')}
            />
          )}

          {activeTab === 'routines' && (
            <RoutinesView
              agents={state.agents}
              routines={state.routines}
              onAddRoutine={addRoutine}
              onToggleRoutine={toggleRoutine}
              onDeleteRoutine={deleteRoutine}
              onRunRoutineNow={runRoutineNow}
              onOpenTask={(id) => setSelectedTaskId(id)}
              onGoCreateAgent={goCreateAgent}
            />
          )}

          {activeTab === 'agents' && (
            <AgentsView
              agents={state.agents}
              tasks={state.tasks}
              customProviders={state.customProviders}
              defaultOpenForm={openCreateAgentForm}
              onClearDefaultOpenForm={() => setOpenCreateAgentForm(false)}
              onAddAgent={addAgent}
              onUpdateAgent={updateAgent}
              onToggleEnabled={toggleAgentEnabled}
              onToggleSleep={toggleAgentSleep}
              onUpdateModel={updateAgentModel}
              onUpdateFallbackModel={updateAgentFallbackModel}
              onLaunchForAgent={(agentId) => openNewTask(agentId)}
              onOpenFiles={(agentId) => setFilesAgentId(agentId)}
              onNotify={notify}
            />
          )}

          {activeTab === 'vps' && (
            <VpsView
              state={state}
              vps={state.vps}
              agents={state.agents}
              customProviders={state.customProviders}
              secrets={state.secrets}
              auditLogs={state.auditLogs}
              tokenHistory={state.tokenHistory}
              avgPerAgentMb={metrics.avgPerAgentMb}
              runningCount={metrics.runningCount}
              savedRamMb={metrics.savedRamMb}
              sleepingCount={metrics.sleepingCount}
              totalTokensToday={metrics.totalTokensToday}
              totalTokenLimit={metrics.totalTokenLimit}
              onUpdateVps={updateVps}
              onUpdateAgentLimit={(agentId, limit) =>
                updateAgent(agentId, { dailyTokenLimit: limit }, 'Batas token harian disimpan')
              }
              onResetDailyTokens={resetDailyTokens}
              onSimulateFailover={triggerFailoverSimulation}
              onSetPinLock={(hash, salt) => {
                setPinLock(hash, salt);
              }}
              onDisablePinLock={() => {
                disablePinLock();
                setIsLocked(false);
              }}
              onLockNow={() => setIsLocked(true)}
              onClearAuditLogs={clearAuditLogs}
              onImportBackup={(parsed) => {
                importBackupState(parsed);
                setActiveTab('board');
              }}
              onAddCustomProvider={addCustomProvider}
              onUpdateCustomProvider={updateCustomProvider}
              onSetDefaultCustomProvider={setDefaultCustomProvider}
              onDeleteCustomProvider={deleteCustomProvider}
              onAddSecret={addSecret}
              onToggleSecretAgent={toggleSecretAgent}
              onDeleteSecret={deleteSecret}
              onLoadDemo={() => {
                loadDemoData();
                setActiveTab('board');
              }}
              onResetPrototype={() => {
                resetPrototype();
                setActiveTab('board');
              }}
              onNotify={notify}
            />
          )}
        </div>
      </main>

      {/* Mobile bottom thumb-zone tab bar (56px, 5 slots) */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 backdrop-blur-md lg:hidden dark:border-[#20232A] dark:bg-[#111214]/95 pb-safe"
      >
        <div className="grid h-14 grid-cols-5 items-center">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-blue-600 dark:text-[#F5F5F7]'
                    : 'text-slate-500 hover:text-slate-900 dark:text-[#7F838D] dark:hover:text-[#D3D6DD]'
                }`}
              >
                <span className="flex items-center gap-0.5">
                  <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
                  {item.count !== undefined && (
                    <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                      {item.key === 'approvals' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-status-pulse" aria-hidden="true" />
                      )}
                      {item.count}
                    </span>
                  )}
                </span>
                <span className="text-[11px] font-medium leading-none">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Detail slide-over */}
      <TaskInspector
        task={selectedTask}
        agent={selectedAgent}
        onClose={() => setSelectedTaskId(null)}
        onApprove={(id) => {
          triggerHaptic('success', state.vps.hapticsEnabled);
          approveTask(id);
        }}
        onApprovePlan={(id) => {
          triggerHaptic('success', state.vps.hapticsEnabled);
          approvePlan(id);
        }}
        onRestoreCheckpoint={restoreCheckpoint}
        onReject={(id) => {
          triggerHaptic('reject', state.vps.hapticsEnabled);
          rejectTask(id);
        }}
        onToggleRun={toggleTaskRun}
        onSendFollowUp={sendFollowUp}
        onForkFromNode={forkFromNode}
        onSwitchBranch={switchBranch}
        onDeleteTask={deleteTask}
      />

      {/* SOUL.md / AGENTS.md / MEMORY.md editor */}
      <AgentFilesModal
        agent={filesAgent}
        onClose={() => setFilesAgentId(null)}
        onSave={(agentId, patch) =>
          updateAgent(agentId, patch, 'SOUL.md, AGENTS.md & MEMORY.md disimpan')
        }
        onNotify={notify}
      />

      {/* New task sheet / modal */}
      <NewTaskModal
        open={newTaskOpen}
        agents={state.agents}
        defaultAgentId={launchAgentId}
        defaultRequirePlan={state.vps.defaultRequirePlan}
        onClose={() => setNewTaskOpen(false)}
        onSubmit={(agentId, prompt, startNow, planFirst) => {
          const createdId = createTask(agentId, prompt, startNow, planFirst);
          setActiveTab('board');
          if (createdId) {
            setSelectedTaskId(createdId);
          }
        }}
      />

      {/* Voice Note -> Task sheet */}
      <VoiceTaskModal
        open={voiceTaskOpen}
        agents={state.agents}
        defaultRequirePlan={state.vps.defaultRequirePlan}
        hapticsEnabled={state.vps.hapticsEnabled}
        emergencyFreeze={state.vps.emergencyFreeze}
        onClose={() => setVoiceTaskOpen(false)}
        onSubmit={(agentId, prompt, startNow, planFirst) => {
          const createdId = createTask(agentId, prompt, startNow, planFirst);
          setActiveTab('board');
          if (createdId) {
            setSelectedTaskId(createdId);
          }
        }}
      />

      {/* Panic Kill Switch modal */}
      <PanicKillSwitchModal
        open={panicModalOpen}
        runningCount={metrics.runningCount}
        awakeAgentsCount={metrics.awakeAgentsCount}
        estimatedFreeRamMb={metrics.awakeRamMb}
        activeRoutinesCount={metrics.activeRoutinesCount}
        onCancel={() => setPanicModalOpen(false)}
        onConfirm={(options) => {
          triggerHaptic('warning', state.vps.hapticsEnabled);
          triggerPanicFreeze(options);
          setPanicModalOpen(false);
        }}
      />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-20 left-1/2 z-50 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg lg:bottom-6 dark:bg-[#F5F5F7] dark:text-[#111214] whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      <OfflineBanner />

      {state.vps.pinEnabled && state.vps.pinHash && state.vps.pinSalt && isLocked && (
        <PinLockOverlay
          pinHash={state.vps.pinHash}
          pinSalt={state.vps.pinSalt}
          onUnlock={() => setIsLocked(false)}
        />
      )}
    </div>
  );
}
