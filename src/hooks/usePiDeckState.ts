import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_AGENTS_TEMPLATE,
  DEFAULT_MEMORY_TEMPLATE,
  DEFAULT_SOUL_TEMPLATE,
  createDemoState,
  createInitialState,
} from '../data/seed';
import type {
  Agent,
  AgentTask,
  AppState,
  AuditLogEntry,
  ChatMessage,
  ChatThread,
  Checkpoint,
  CustomProvider,
  DailyTokenPoint,
  RoutineItem,
  SecretItem,
  SessionNode,
  VpsSettings,
} from '../types';
import { estimateTokenCostUsd, getDayLabel, getTodayKey } from '../lib/security';

const STORAGE_KEY = 'pideck_prototype_state_v6';

const FALLBACK_STYLES = ['berry', 'cobalt', 'sage', 'plum', 'amber', 'slate'] as const;
const FALLBACK_SHAPES = ['circle', 'diamond', 'rounded'] as const;

const SCRIPTED_PROGRESS = [
  {
    progress: 62,
    kind: 'edit' as const,
    title: 'Terapkan perubahan file utama',
    detail: 'Menulis patch ringkas dan menjaga kompatibilitas dengan modul lama.',
    diffStat: '+11 / -3',
    stepLabel: 'Menjalankan verifikasi lokal',
  },
  {
    progress: 84,
    kind: 'approval' as const,
    title: 'Butuh izin: jalankan test & build',
    detail: 'Meminta izin menjalankan pengujian unit dan pemeriksaan tipe TypeScript.',
    command: 'npm test -- --runInBand && npm run build',
    riskLevel: 'sedang' as const,
    stepLabel: 'Menunggu izin: npm test & build',
  },
  {
    progress: 100,
    kind: 'done' as const,
    title: 'Task selesai tanpa error',
    detail: 'Semua langkah verifikasi berhasil. Perubahan siap dicek atau dikembalikan.',
    stepLabel: 'Selesai · titik aman tersimpan',
  },
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildMaskedHint(raw: string): string {
  const clean = raw.trim();
  if (clean.length <= 6) return '••••••';
  return `${clean.slice(0, 4)}••••••${clean.slice(-3)}`;
}

function generatePlanPoints(promptText: string, workspace: string): string[] {
  const cleanPrompt =
    promptText.length > 68 ? `${promptText.slice(0, 68).trim()}…` : promptText;
  return [
    `Baca file terkait di ${workspace} untuk mengerjakan: "${cleanPrompt}".`,
    'Perkirakan dampak & buat titik aman (checkpoint) otomatis sebelum menyentuh file.',
    'Kirim ringkasan perubahan untuk dicek di HP sebelum perintah berisiko dijalankan.',
  ];
}

function computeNextRunAt(
  cadenceType: RoutineItem['cadenceType'],
  intervalHours?: number
): number {
  const now = Date.now();
  if (cadenceType === 'interval') return now + Math.max(1, intervalHours ?? 6) * 3_600_000;
  if (cadenceType === 'weekly') return now + 7 * 86_400_000;
  return now + 24 * 3_600_000;
}

function buildSimulatedAgentReply(agent: Agent, userText: string): string {
  const lower = userText.toLowerCase();
  const roleHint = agent.role || 'Assistant';
  if (lower.includes('ram') || lower.includes('disk') || lower.includes('vps') || lower.includes('cpu')) {
    return `Siap, aku cek singkat ${agent.workspace} (${roleHint}): pemakaian RAM masih aman di bawah batas paralel, dan tidak ada lonjakan swap. Ketuk "Jadikan Task" kalau mau audit penuh.`;
  }
  if (lower.includes('error') || lower.includes('log') || lower.includes('bug') || lower.includes('timeout')) {
    return `Aku tangkap masalahnya. Untuk konteks ${agent.workspace}, langkah paling aman adalah cek log read-only dulu lalu pisahkan penyebab utama sebelum ubah file. Mau langsung aku oper ke agent lain atau jadikan task?`;
  }
  if (lower.includes('ui') || lower.includes('mobile') || lower.includes('hp') || lower.includes('tombol')) {
    return `Oke, aku pastikan ukuran sentuh minimal 44px dan aman dengan safe-area HP tanpa overflow samping. Bisa langsung diubah jadi task di Board supaya diff-nya tercatat rapi.`;
  }
  return `Diterima (${agent.name} · ${agent.model}). Aku siap tindak lanjuti di ${agent.workspace} dengan menjaga batas izin ${roleHint}. Ketuk "Jadikan Task" untuk mulai eksekusi atau "Oper" ke rekan agent lain.`;
}

function appendAudit(
  logs: AuditLogEntry[],
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): AuditLogEntry[] {
  const newEntry: AuditLogEntry = {
    ...entry,
    id: makeId('aud'),
    timestamp: Date.now(),
  };
  return [newEntry, ...logs].slice(0, 120);
}

function syncTodayTokenHistory(
  history: DailyTokenPoint[],
  agents: Agent[]
): DailyTokenPoint[] {
  const todayKey = getTodayKey();
  const totalTokens = agents.reduce((sum, a) => sum + a.tokensUsedToday, 0);
  const totalUsd = agents.reduce(
    (sum, a) => sum + estimateTokenCostUsd(a.model, a.tokensUsedToday),
    0
  );
  const nextPoint: DailyTokenPoint = {
    date: todayKey,
    label: 'Hari ini',
    tokens: totalTokens,
    estimatedUsd: Number(totalUsd.toFixed(4)),
  };

  if (history.length === 0) {
    const base: DailyTokenPoint[] = [];
    for (let i = 6; i >= 1; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      base.push({
        date: getTodayKey(d),
        label: getDayLabel(d),
        tokens: 0,
        estimatedUsd: 0,
      });
    }
    return [...base, nextPoint];
  }

  const idx = history.findIndex((item) => item.date === todayKey);
  if (idx >= 0) {
    return history.map((item, i) => (i === idx ? nextPoint : item));
  }
  return [...history.slice(-6), nextPoint];
}

function normalizeState(parsed: Partial<AppState>): AppState {
  const agents = (Array.isArray(parsed.agents) ? parsed.agents : []).map((ag, idx) => ({
    ...ag,
    avatarStyle: ag.avatarStyle ?? FALLBACK_STYLES[idx % FALLBACK_STYLES.length],
    avatarShape: ag.avatarShape ?? FALLBACK_SHAPES[idx % FALLBACK_SHAPES.length],
    soulMd: ag.soulMd ?? DEFAULT_SOUL_TEMPLATE,
    agentsMd: ag.agentsMd ?? DEFAULT_AGENTS_TEMPLATE,
    memoryMd: ag.memoryMd ?? DEFAULT_MEMORY_TEMPLATE,
    isSleeping: typeof ag.isSleeping === 'boolean' ? ag.isSleeping : false,
    dailyTokenLimit: ag.dailyTokenLimit ?? 150_000,
    tokensUsedToday: ag.tokensUsedToday ?? 0,
  }));

  const tasks = (Array.isArray(parsed.tasks) ? parsed.tasks : []).map((t) => ({
    ...t,
    checkpoints: Array.isArray(t.checkpoints) ? t.checkpoints : [],
    requirePlanFirst: typeof t.requirePlanFirst === 'boolean' ? t.requirePlanFirst : true,
    tokensUsed: typeof t.tokensUsed === 'number' ? t.tokensUsed : 0,
  }));

  const baseVps = createInitialState().vps;
  const rawVps = (parsed.vps ?? {}) as Partial<VpsSettings>;

  return {
    agents,
    tasks,
    routines: Array.isArray(parsed.routines) ? parsed.routines : [],
    chatThreads: Array.isArray(parsed.chatThreads) ? parsed.chatThreads : [],
    chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
    customProviders: Array.isArray(parsed.customProviders) ? parsed.customProviders : [],
    secrets: Array.isArray(parsed.secrets) ? parsed.secrets : [],
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    tokenHistory: Array.isArray(parsed.tokenHistory) ? parsed.tokenHistory : [],
    vps: {
      ...baseVps,
      ...rawVps,
      bridgeMode: rawVps.bridgeMode === 'remote' ? 'remote' : 'demo',
      bridgeUrl: typeof rawVps.bridgeUrl === 'string' ? rawVps.bridgeUrl : '',
      pinEnabled: Boolean(rawVps.pinEnabled && rawVps.pinHash && rawVps.pinSalt),
      failoverEnabled: typeof rawVps.failoverEnabled === 'boolean' ? rawVps.failoverEnabled : true,
      hapticsEnabled: typeof rawVps.hapticsEnabled === 'boolean' ? rawVps.hapticsEnabled : true,
      emergencyFreeze: Boolean(rawVps.emergencyFreeze),
      emergencyFreezeAt:
        typeof rawVps.emergencyFreezeAt === 'number' ? rawVps.emergencyFreezeAt : undefined,
      emergencyFreezeReason:
        typeof rawVps.emergencyFreezeReason === 'string' ? rawVps.emergencyFreezeReason : undefined,
      antiLoopEnabled: typeof rawVps.antiLoopEnabled === 'boolean' ? rawVps.antiLoopEnabled : true,
    },
  };
}

function loadState(): AppState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem('pideck_prototype_state_v5') ||
      window.localStorage.getItem('pideck_prototype_state_v4');
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!Array.isArray(parsed.agents) || !Array.isArray(parsed.tasks) || !parsed.vps) {
      return createInitialState();
    }
    return normalizeState(parsed);
  } catch {
    return createInitialState();
  }
}

export function usePiDeckState() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.vps.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.vps.theme]);

  // Progressive simulation ticker for running tasks + daily token cap brake
  useEffect(() => {
    const interval = window.setInterval(() => {
      setState((prev) => {
        if (prev.vps.emergencyFreeze) return prev;
        const hasRunning = prev.tasks.some((t) => t.status === 'running');
        if (!hasRunning) return prev;

        const tokenDeltaByAgent = new Map<string, number>();
        const agentMap = new Map(prev.agents.map((a) => [a.id, a]));
        let changed = false;
        let nextAuditLogs = prev.auditLogs;

        const nextTasks = prev.tasks.map((task): AgentTask => {
          if (task.status !== 'running') return task;
          changed = true;

          const ag = agentMap.get(task.agentId);
          const tokenStep = 1400;
          const prevAdded = tokenDeltaByAgent.get(task.agentId) ?? 0;
          const projectedToday = (ag?.tokensUsedToday ?? 0) + prevAdded + tokenStep;

          // Anti-Loop guard: auto-pause runaway task if token burn spikes too high
          if (prev.vps.antiLoopEnabled && task.tokensUsed + tokenStep >= 60_000) {
            const branchNodes = task.nodes.filter((n) => n.branchId === task.activeBranchId);
            const parentId = branchNodes[branchNodes.length - 1]?.id ?? null;
            const now = Date.now();
            nextAuditLogs = appendAudit(nextAuditLogs, {
              action: 'panic_freeze',
              agentName: ag?.name ?? 'agent',
              taskId: task.id,
              taskTitle: task.title,
              summary: 'Anti-Loop otomatis menjeda task karena lonjakan token',
              note: `Pemakaian mencapai ${(task.tokensUsed + tokenStep).toLocaleString('id-ID')} token dalam satu sesi.`,
            });
            return {
              ...task,
              status: 'paused',
              currentStepLabel: 'Anti-Loop aktif · dijeda otomatis',
              updatedAt: now,
              nodes: [
                ...task.nodes,
                {
                  id: makeId('nd'),
                  branchId: task.activeBranchId,
                  parentId,
                  kind: 'note',
                  title: 'Dijeda otomatis oleh Proteksi Anti-Loop',
                  detail:
                    'Pemakaian token satu task melampaui batas aman (60.000 token). Periksa instruksi sebelum melanjutkan.',
                  timestamp: now,
                },
              ],
            };
          }

          // Daily budget brake (Rem Biaya Token)
          if (prev.vps.budgetStopEnabled && ag && projectedToday >= ag.dailyTokenLimit) {
            const branchNodes = task.nodes.filter((n) => n.branchId === task.activeBranchId);
            const parentId = branchNodes[branchNodes.length - 1]?.id ?? null;
            const now = Date.now();
            return {
              ...task,
              status: 'paused',
              currentStepLabel: 'Rem biaya aktif · batas harian token tercapai',
              updatedAt: now,
              nodes: [
                ...task.nodes,
                {
                  id: makeId('nd'),
                  branchId: task.activeBranchId,
                  parentId,
                  kind: 'note',
                  title: 'Dijeda oleh Rem Biaya Token',
                  detail: `Agent ${ag.name} mencapai batas harian. Naikkan batas atau reset di tab VPS untuk lanjut.`,
                  timestamp: now,
                },
              ],
            };
          }

          tokenDeltaByAgent.set(task.agentId, prevAdded + tokenStep);

          const nextDuration = task.durationSec + 6;
          const nextTokens = task.tokensUsed + tokenStep;
          const shouldAdvance = nextDuration % 18 === 0;
          if (!shouldAdvance) {
            return {
              ...task,
              durationSec: nextDuration,
              tokensUsed: nextTokens,
              progress: Math.min(95, task.progress + 3),
            };
          }

          const stepDef = SCRIPTED_PROGRESS[Math.min(task.scriptCursor, SCRIPTED_PROGRESS.length - 1)];
          const branchNodes = task.nodes.filter((n) => n.branchId === task.activeBranchId);
          const parentId = branchNodes[branchNodes.length - 1]?.id ?? null;
          const nodeId = makeId('nd');
          const now = Date.now();

          if (stepDef.kind === 'approval') {
            const newNode: SessionNode = {
              id: nodeId,
              branchId: task.activeBranchId,
              parentId,
              kind: 'approval',
              title: stepDef.title,
              detail: stepDef.detail,
              command: stepDef.command,
              riskLevel: stepDef.riskLevel,
              approvedState: 'pending',
              timestamp: now,
            };
            return {
              ...task,
              status: 'needs_approval',
              progress: stepDef.progress,
              currentStepLabel: stepDef.stepLabel,
              updatedAt: now,
              durationSec: nextDuration,
              tokensUsed: nextTokens,
              scriptCursor: task.scriptCursor + 1,
              nodes: [...task.nodes, newNode],
              pendingApproval: {
                nodeId,
                actionType: 'bash',
                summary: stepDef.title.replace('Butuh izin: ', ''),
                command: stepDef.command ?? 'npm test',
                reason: 'Perintah shell dijalankan langsung di workspace VPS. Setujui jika sudah sesuai.',
                riskLevel: stepDef.riskLevel ?? 'sedang',
              },
            };
          }

          if (stepDef.kind === 'done') {
            const newNode: SessionNode = {
              id: nodeId,
              branchId: task.activeBranchId,
              parentId,
              kind: 'done',
              title: stepDef.title,
              detail: stepDef.detail,
              timestamp: now,
            };
            return {
              ...task,
              status: 'done',
              progress: 100,
              currentStepLabel: stepDef.stepLabel,
              updatedAt: now,
              durationSec: nextDuration,
              tokensUsed: nextTokens,
              scriptCursor: task.scriptCursor + 1,
              nodes: [...task.nodes, newNode],
              pendingApproval: undefined,
            };
          }

          // Save lightweight undo checkpoint before modifying diffs
          const newCheckpoint: Checkpoint = {
            id: makeId('cp'),
            label: `Sebelum ${stepDef.title.toLowerCase()}`,
            createdAt: now,
            diffs: task.diffs,
            summary: 'Titik aman otomatis sebelum perubahan baru diterapkan.',
          };

          const newNode: SessionNode = {
            id: nodeId,
            branchId: task.activeBranchId,
            parentId,
            kind: stepDef.kind,
            title: stepDef.title,
            detail: stepDef.detail,
            diffStat: stepDef.diffStat,
            timestamp: now,
          };

          const updatedDiffs =
            task.diffs.length > 0
              ? task.diffs
              : [
                  {
                    path: 'src/index.ts',
                    added: 11,
                    removed: 3,
                    lines: [
                      { type: 'ctx' as const, lineNo: '12', content: 'export function runHandler(ctx) {' },
                      { type: 'del' as const, lineNo: '13', content: '  return processLegacy(ctx);' },
                      { type: 'add' as const, lineNo: '13', content: '  if (!ctx?.valid) return { ok: false };' },
                      { type: 'add' as const, lineNo: '14', content: '  return processSafely(ctx);' },
                    ],
                  },
                ];

          return {
            ...task,
            progress: Math.max(task.progress, stepDef.progress),
            currentStepLabel: stepDef.stepLabel,
            updatedAt: now,
            durationSec: nextDuration,
            tokensUsed: nextTokens,
            scriptCursor: task.scriptCursor + 1,
            nodes: [...task.nodes, newNode],
            diffs: updatedDiffs,
            checkpoints: [...task.checkpoints, newCheckpoint].slice(-5),
          };
        });

        if (!changed) return prev;

        const nextAgents = prev.agents.map((ag) => {
          const added = tokenDeltaByAgent.get(ag.id) ?? 0;
          if (added === 0) return ag;
          return {
            ...ag,
            isSleeping: false,
            tokensUsedToday: ag.tokensUsedToday + added,
          };
        });

        return {
          ...prev,
          agents: nextAgents,
          tasks: nextTasks,
          auditLogs: nextAuditLogs,
          tokenHistory: syncTodayTokenHistory(prev.tokenHistory, nextAgents),
        };
      });
    }, 6000);

    return () => window.clearInterval(interval);
  }, []);

  const createTask = useCallback(
    (
      agentId: string,
      promptText: string,
      startImmediately = true,
      requirePlanFirst?: boolean
    ) => {
      const trimmed = promptText.trim();
      if (!trimmed) return null;

      const ag = state.agents.find((a) => a.id === agentId);
      const usePlan = requirePlanFirst ?? state.vps.defaultRequirePlan;
      const title =
        trimmed.length > 56 ? `${trimmed.slice(0, 56).trim()}…` : trimmed;
      const now = Date.now();
      const taskId = makeId('task');
      const branchId = makeId('br');
      const firstNodeId = makeId('nd');

      const isFrozen = state.vps.emergencyFreeze;
      const runningCount = state.tasks.filter((t) => t.status === 'running').length;
      const canRun = !isFrozen && startImmediately && runningCount < state.vps.maxConcurrent;

      let status: AgentTask['status'] = 'queued';
      let label = isFrozen
        ? 'Antre aman · sistem sedang Freeze Darurat'
        : 'Antre · menunggu slot atau klik Jalankan';
      let noticeText = isFrozen
        ? 'Freeze Darurat aktif · task disimpan ke antrean aman'
        : `Masuk antrean (batas paralel ${state.vps.maxConcurrent} agent)`;

      if (usePlan) {
        status = 'needs_plan';
        label = 'Menunggu persetujuan rencana 3 poin';
        noticeText = 'Agent menyiapkan rencana 3 poin dulu';
      } else if (canRun) {
        status = 'running';
        label = 'Membaca konteks workspace…';
        noticeText = ag?.isSleeping
          ? `${ag.name} dibangunkan & mulai kerja`
          : 'Agent mulai bekerja paralel';
      }

      const newTask: AgentTask = {
        id: taskId,
        agentId,
        title,
        prompt: trimmed,
        status,
        progress: status === 'running' ? 12 : 0,
        currentStepLabel: label,
        createdAt: now,
        updatedAt: now,
        activeBranchId: branchId,
        branches: [{ id: branchId, label: 'Utama', createdAt: now }],
        nodes: [
          {
            id: firstNodeId,
            branchId,
            parentId: null,
            kind: 'prompt',
            title: 'Instruksi awal',
            detail: trimmed,
            timestamp: now,
          },
        ],
        pendingPlan: usePlan
          ? generatePlanPoints(trimmed, ag?.workspace ?? '~/projects/app')
          : undefined,
        diffs: [],
        checkpoints: [],
        requirePlanFirst: usePlan,
        tokensUsed: usePlan ? 800 : 0,
        durationSec: 0,
        scriptCursor: 0,
      };

      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((item) =>
          item.id === agentId
            ? {
                ...item,
                isSleeping: false,
                tokensUsedToday: item.tokensUsedToday + (usePlan ? 800 : 0),
              }
            : item
        ),
        tasks: [newTask, ...prev.tasks],
      }));

      notify(noticeText);
      return taskId;
    },
    [
      notify,
      state.agents,
      state.tasks,
      state.vps.defaultRequirePlan,
      state.vps.emergencyFreeze,
      state.vps.maxConcurrent,
    ]
  );

  const approvePlan = useCallback(
    (taskId: string, editedNote?: string) => {
      const target = state.tasks.find((t) => t.id === taskId);
      if (!target || target.status !== 'needs_plan') return;
      const now = Date.now();
      const runningCount = state.tasks.filter((t) => t.status === 'running').length;
      const canRun = runningCount < state.vps.maxConcurrent;

      const agentName = state.agents.find((a) => a.id === target.agentId)?.name ?? 'agent';
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((ag) =>
          ag.id === target.agentId ? { ...ag, isSleeping: false } : ag
        ),
        auditLogs: appendAudit(prev.auditLogs, {
          action: 'approve_plan',
          agentName,
          taskId: target.id,
          taskTitle: target.title,
          summary: editedNote?.trim()
            ? 'Rencana diubah & disetujui'
            : 'Rencana 3 poin disetujui',
          note: editedNote?.trim() || undefined,
        }),
        tasks: prev.tasks.map((task) => {
          if (task.id !== taskId) return task;
          const branchNodes = task.nodes.filter((n) => n.branchId === task.activeBranchId);
          const parentId = branchNodes[branchNodes.length - 1]?.id ?? null;
          return {
            ...task,
            status: canRun ? 'running' : 'queued',
            progress: canRun ? 14 : 0,
            currentStepLabel: canRun
              ? 'Rencana disetujui · mulai mengerjakan…'
              : 'Rencana disetujui · masuk antrean VPS',
            updatedAt: now,
            pendingPlan: undefined,
            nodes: [
              ...task.nodes,
              {
                id: makeId('nd'),
                branchId: task.activeBranchId,
                parentId,
                kind: 'note',
                title: editedNote?.trim()
                  ? 'Rencana diubah & disetujui'
                  : 'Rencana 3 poin disetujui',
                detail:
                  editedNote?.trim() ||
                  'User menyetujui rencana kerja. Agent membuat titik aman lalu mulai.',
                timestamp: now,
              },
            ],
          };
        }),
      }));
      notify(canRun ? 'Rencana disetujui · agent mulai kerja' : 'Rencana disetujui · masuk antrean');
    },
    [notify, state.agents, state.tasks, state.vps.maxConcurrent]
  );

  const restoreCheckpoint = useCallback(
    (taskId: string, checkpointId: string) => {
      const target = state.tasks.find((t) => t.id === taskId);
      const cp = target?.checkpoints.find((c) => c.id === checkpointId);
      if (!target || !cp) return;
      const now = Date.now();

      const agentName = state.agents.find((a) => a.id === target.agentId)?.name ?? 'agent';
      setState((prev) => ({
        ...prev,
        auditLogs: appendAudit(prev.auditLogs, {
          action: 'restore_checkpoint',
          agentName,
          taskId: target.id,
          taskTitle: target.title,
          summary: `File dikembalikan ke checkpoint "${cp.label}"`,
        }),
        tasks: prev.tasks.map((task) => {
          if (task.id !== taskId) return task;
          const branchNodes = task.nodes.filter((n) => n.branchId === task.activeBranchId);
          const parentId = branchNodes[branchNodes.length - 1]?.id ?? null;
          return {
            ...task,
            status: 'paused',
            currentStepLabel: `Dikembalikan ke: ${cp.label}`,
            updatedAt: now,
            pendingApproval: undefined,
            diffs: cp.diffs,
            nodes: [
              ...task.nodes,
              {
                id: makeId('nd'),
                branchId: task.activeBranchId,
                parentId,
                kind: 'note',
                title: 'Perubahan dikembalikan (Undo 1-Tap)',
                detail: `File dikembalikan ke titik aman "${cp.label}". Tidak perlu buka SSH.`,
                timestamp: now,
              },
            ],
          };
        }),
      }));
      notify('File dikembalikan ke titik aman');
    },
    [notify, state.agents, state.tasks]
  );

  const approveTask = useCallback(
    (taskId: string, editedCommand?: string) => {
      const now = Date.now();
      setState((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target || !target.pendingApproval) return prev;
        const agentName = prev.agents.find((a) => a.id === target.agentId)?.name ?? 'agent';
        const cmd = editedCommand?.trim() || target.pendingApproval.command;
        const wasEdited = Boolean(
          editedCommand?.trim() && editedCommand.trim() !== target.pendingApproval.command
        );

        return {
          ...prev,
          auditLogs: appendAudit(prev.auditLogs, {
            action: 'approve_cmd',
            agentName,
            taskId: target.id,
            taskTitle: target.title,
            summary: wasEdited
              ? `Perintah diedit & disetujui: ${target.pendingApproval.summary}`
              : `Perintah disetujui: ${target.pendingApproval.summary}`,
            command: cmd,
            riskLevel: target.pendingApproval.riskLevel,
            note: wasEdited ? 'Perintah diubah oleh user sebelum dijalankan.' : undefined,
          }),
          tasks: prev.tasks.map((task) => {
            if (task.id !== taskId || !task.pendingApproval) return task;
            const approvalNodeId = task.pendingApproval.nodeId;
            const updatedNodes = task.nodes.map((n) =>
              n.id === approvalNodeId
                ? { ...n, approvedState: 'approved' as const, command: cmd }
                : n
            );
            const resumeNode: SessionNode = {
              id: makeId('nd'),
              branchId: task.activeBranchId,
              parentId: approvalNodeId,
              kind: 'bash',
              title: wasEdited ? 'Perintah diedit & disetujui' : 'Izin diberikan dari HP',
              detail: 'Agent melanjutkan eksekusi perintah yang disetujui.',
              command: cmd,
              timestamp: now,
            };
            return {
              ...task,
              status: 'running',
              progress: Math.min(92, task.progress + 10),
              currentStepLabel: 'Menjalankan perintah yang disetujui…',
              updatedAt: now,
              pendingApproval: undefined,
              nodes: [...updatedNodes, resumeNode],
              scriptCursor: Math.max(task.scriptCursor, 2),
            };
          }),
        };
      });
      notify(editedCommand ? 'Perintah diperbarui & disetujui' : 'Disetujui · agent melanjutkan');
    },
    [notify]
  );

  const rejectTask = useCallback(
    (taskId: string, reason?: string) => {
      const now = Date.now();
      setState((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target || !target.pendingApproval) return prev;
        const agentName = prev.agents.find((a) => a.id === target.agentId)?.name ?? 'agent';

        return {
          ...prev,
          auditLogs: appendAudit(prev.auditLogs, {
            action: 'reject_cmd',
            agentName,
            taskId: target.id,
            taskTitle: target.title,
            summary: `Perintah ditolak: ${target.pendingApproval.summary}`,
            command: target.pendingApproval.command,
            riskLevel: target.pendingApproval.riskLevel,
            note: reason?.trim() || undefined,
          }),
          tasks: prev.tasks.map((task) => {
            if (task.id !== taskId || !task.pendingApproval) return task;
            const approvalNodeId = task.pendingApproval.nodeId;
            const updatedNodes = task.nodes.map((n) =>
              n.id === approvalNodeId
                ? { ...n, approvedState: 'rejected' as const }
                : n
            );
            const noteNode: SessionNode = {
              id: makeId('nd'),
              branchId: task.activeBranchId,
              parentId: approvalNodeId,
              kind: 'note',
              title: 'Perintah ditolak user',
              detail:
                reason?.trim() ||
                'Dijeda sementara. Kirim pesan baru atau coba cara lain dari langkah sebelumnya.',
              timestamp: now,
            };
            return {
              ...task,
              status: 'paused',
              currentStepLabel: 'Dijeda · perintah ditolak',
              updatedAt: now,
              pendingApproval: undefined,
              nodes: [...updatedNodes, noteNode],
            };
          }),
        };
      });
      notify('Perintah ditolak · task dijeda');
    },
    [notify]
  );

  const toggleTaskRun = useCallback(
    (taskId: string) => {
      const now = Date.now();
      const target = state.tasks.find((t) => t.id === taskId);
      if (!target) return;

      if (target.status === 'running') {
        setState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  status: 'paused',
                  currentStepLabel: 'Dijeda manual oleh user',
                  updatedAt: now,
                }
              : task
          ),
        }));
        notify('Task dijeda');
        return;
      }

      if (target.status === 'queued' || target.status === 'paused') {
        if (state.vps.emergencyFreeze) {
          notify('Freeze Darurat masih aktif. Buka kunci di banner atas dulu.');
          return;
        }
        const runningCount = state.tasks.filter((t) => t.status === 'running').length;
        if (runningCount >= state.vps.maxConcurrent) {
          notify(`Batas paralel VPS (${state.vps.maxConcurrent} agent) sudah penuh`);
          return;
        }
        setState((prev) => ({
          ...prev,
          agents: prev.agents.map((ag) =>
            ag.id === target.agentId ? { ...ag, isSleeping: false } : ag
          ),
          tasks: prev.tasks.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  status: 'running',
                  progress: Math.max(task.progress, 12),
                  currentStepLabel: 'Melanjutkan eksekusi…',
                  updatedAt: now,
                }
              : task
          ),
        }));
        notify('Task dijalankan');
      }
    },
    [notify, state.tasks, state.vps.emergencyFreeze, state.vps.maxConcurrent]
  );

  const sendFollowUp = useCallback(
    (taskId: string, instruction: string) => {
      const trimmed = instruction.trim();
      if (!trimmed) return;
      const now = Date.now();
      const target = state.tasks.find((t) => t.id === taskId);
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((ag) =>
          target && ag.id === target.agentId ? { ...ag, isSleeping: false } : ag
        ),
        tasks: prev.tasks.map((task) => {
          if (task.id !== taskId) return task;
          const branchNodes = task.nodes.filter((n) => n.branchId === task.activeBranchId);
          const parentId = branchNodes[branchNodes.length - 1]?.id ?? null;
          const followNode: SessionNode = {
            id: makeId('nd'),
            branchId: task.activeBranchId,
            parentId,
            kind: 'prompt',
            title: 'Pesan lanjutan',
            detail: trimmed,
            timestamp: now,
          };
          return {
            ...task,
            status: 'running',
            progress: task.status === 'done' ? 35 : task.progress,
            currentStepLabel: 'Memproses pesan lanjutan…',
            updatedAt: now,
            pendingApproval: undefined,
            pendingPlan: undefined,
            scriptCursor: task.status === 'done' ? 1 : task.scriptCursor,
            nodes: [...task.nodes, followNode],
          };
        }),
      }));
      notify('Pesan dikirim ke agent');
    },
    [notify, state.tasks]
  );

  const forkFromNode = useCallback(
    (taskId: string, nodeId: string, newInstruction: string) => {
      const trimmed = newInstruction.trim();
      if (!trimmed) return;
      const target = state.tasks.find((t) => t.id === taskId);
      if (!target) return;

      const now = Date.now();
      const newBranchId = makeId('br');
      const letter = String.fromCharCode(65 + target.branches.length);
      const branchLabel = `Opsi ${letter}`;

      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((ag) =>
          ag.id === target.agentId ? { ...ag, isSleeping: false } : ag
        ),
        tasks: prev.tasks.map((task) => {
          if (task.id !== taskId) return task;
          const promptNode: SessionNode = {
            id: makeId('nd'),
            branchId: newBranchId,
            parentId: nodeId,
            kind: 'prompt',
            title: `Cara lain (${branchLabel})`,
            detail: trimmed,
            timestamp: now,
          };
          return {
            ...task,
            activeBranchId: newBranchId,
            branches: [
              ...task.branches,
              {
                id: newBranchId,
                label: branchLabel,
                createdFromNodeId: nodeId,
                createdAt: now,
              },
            ],
            nodes: [...task.nodes, promptNode],
            status: 'running',
            progress: 40,
            currentStepLabel: `Mencoba ${branchLabel}…`,
            pendingApproval: undefined,
            pendingPlan: undefined,
            updatedAt: now,
            scriptCursor: 0,
          };
        }),
      }));

      notify(`Membuat versi ${branchLabel} dari langkah itu`);
    },
    [notify, state.tasks]
  );

  const switchBranch = useCallback((taskId: string, branchId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((task) =>
        task.id === taskId ? { ...task, activeBranchId: branchId } : task
      ),
    }));
  }, []);

  const deleteTask = useCallback(
    (taskId: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));
      notify('Task dihapus dari papan');
    },
    [notify]
  );

  const addAgent = useCallback(
    (
      agent: Omit<Agent, 'id' | 'isSleeping' | 'dailyTokenLimit' | 'tokensUsedToday'> &
        Partial<Pick<Agent, 'isSleeping' | 'dailyTokenLimit' | 'tokensUsedToday'>>
    ) => {
      const newAgent: Agent = {
        ...agent,
        id: makeId('ag'),
        isSleeping: agent.isSleeping ?? false,
        dailyTokenLimit: agent.dailyTokenLimit ?? 150_000,
        tokensUsedToday: agent.tokensUsedToday ?? 0,
      };
      setState((prev) => ({
        ...prev,
        agents: [...prev.agents, newAgent],
        vps: { ...prev.vps, setupComplete: true },
      }));
      notify(`Agent ${agent.name} dibuat`);
    },
    [notify]
  );

  const updateAgent = useCallback(
    (agentId: string, patch: Partial<Omit<Agent, 'id'>>, message?: string) => {
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((a) => (a.id === agentId ? { ...a, ...patch } : a)),
      }));
      if (message) notify(message);
    },
    [notify]
  );

  const toggleAgentSleep = useCallback(
    (agentId: string) => {
      const target = state.agents.find((a) => a.id === agentId);
      if (!target) return;
      const nextSleep = !target.isSleeping;
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((a) =>
          a.id === agentId ? { ...a, isSleeping: nextSleep } : a
        ),
        tasks: nextSleep
          ? prev.tasks.map((t) =>
              t.agentId === agentId && t.status === 'running'
                ? {
                    ...t,
                    status: 'paused',
                    currentStepLabel: 'Agent ditidurkan untuk menghemat RAM',
                  }
                : t
            )
          : prev.tasks,
      }));
      notify(
        nextSleep
          ? `${target.name} ditidurkan (hemat ~${target.ramMb} MB RAM)`
          : `${target.name} bangun & siap kerja`
      );
    },
    [notify, state.agents]
  );

  const toggleAgentEnabled = useCallback((agentId: string) => {
    setState((prev) => ({
      ...prev,
      agents: prev.agents.map((a) =>
        a.id === agentId ? { ...a, enabled: !a.enabled } : a
      ),
    }));
  }, []);

  const updateAgentModel = useCallback(
    (agentId: string, model: string) => {
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((a) => (a.id === agentId ? { ...a, model } : a)),
      }));
      notify(`Model diubah ke ${model}`);
    },
    [notify]
  );

  const addSecret = useCallback(
    (keyName: string, rawValue: string, allowedAgentIds: string[]) => {
      const normalized = keyName.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
      if (!normalized || !rawValue.trim()) return;
      const item: SecretItem = {
        id: makeId('sec'),
        keyName: normalized,
        maskedHint: buildMaskedHint(rawValue),
        allowedAgentIds,
        updatedAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        secrets: [item, ...prev.secrets],
      }));
      notify(`${normalized} disimpan di Brankas (tersembunyi)`);
    },
    [notify]
  );

  const toggleSecretAgent = useCallback((secretId: string, agentId: string) => {
    setState((prev) => ({
      ...prev,
      secrets: prev.secrets.map((s) => {
        if (s.id !== secretId) return s;
        const exists = s.allowedAgentIds.includes(agentId);
        return {
          ...s,
          allowedAgentIds: exists
            ? s.allowedAgentIds.filter((id) => id !== agentId)
            : [...s.allowedAgentIds, agentId],
        };
      }),
    }));
  }, []);

  const deleteSecret = useCallback(
    (secretId: string) => {
      setState((prev) => ({
        ...prev,
        secrets: prev.secrets.filter((s) => s.id !== secretId),
      }));
      notify('Kunci dihapus dari Brankas');
    },
    [notify]
  );

  const updateAgentFallbackModel = useCallback(
    (agentId: string, fallbackModel: string) => {
      const cleaned = fallbackModel.trim() || undefined;
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((a) =>
          a.id === agentId ? { ...a, fallbackModel: cleaned } : a
        ),
      }));
      notify(cleaned ? `Model cadangan disetel: ${cleaned}` : 'Model cadangan dinonaktifkan');
    },
    [notify]
  );

  const triggerFailoverSimulation = useCallback(
    (agentId: string) => {
      let notice = '';
      setState((prev) => {
        if (!prev.vps.failoverEnabled) {
          notice = 'Aktifkan Failover Otomatis dulu untuk menjalankan simulasi.';
          return prev;
        }
        const agent = prev.agents.find((a) => a.id === agentId);
        if (!agent) return prev;
        if (!agent.fallbackModel || agent.fallbackModel === agent.model) {
          notice = `Pilih model cadangan berbeda untuk ${agent.name} dulu.`;
          return prev;
        }
        const fromModel = agent.model;
        const toModel = agent.fallbackModel;
        notice = `${agent.name} failover: ${fromModel} → ${toModel}`;
        return {
          ...prev,
          agents: prev.agents.map((a) =>
            a.id === agentId
              ? { ...a, model: toModel, fallbackModel: fromModel }
              : a
          ),
          auditLogs: appendAudit(prev.auditLogs, {
            action: 'failover',
            agentName: agent.name,
            summary: `Simulasi failover: ${fromModel} → ${toModel}`,
            note: 'Model utama disimulasikan gagal (rate limit 429 / timeout), beralih ke cadangan.',
          }),
        };
      });
      if (notice) notify(notice);
    },
    [notify]
  );

  const setPinLock = useCallback(
    (pinHash: string, pinSalt: string) => {
      setState((prev) => ({
        ...prev,
        vps: {
          ...prev.vps,
          pinEnabled: true,
          pinHash,
          pinSalt,
        },
      }));
      notify('Kunci PIN aplikasi diaktifkan');
    },
    [notify]
  );

  const disablePinLock = useCallback(() => {
    setState((prev) => ({
      ...prev,
      vps: {
        ...prev.vps,
        pinEnabled: false,
        pinHash: undefined,
        pinSalt: undefined,
      },
    }));
    notify('Kunci PIN aplikasi dimatikan');
  }, [notify]);

  const clearAuditLogs = useCallback(() => {
    setState((prev) => ({
      ...prev,
      auditLogs: [],
    }));
    notify('Riwayat audit dibersihkan');
  }, [notify]);

  const triggerPanicFreeze = useCallback(
    (options?: { reason?: string; pauseRoutines?: boolean }) => {
      const now = Date.now();
      const cleanReason = options?.reason?.trim() || 'Diaktifkan manual lewat Panic Kill Switch';
      const pauseRoutines = Boolean(options?.pauseRoutines);
      let frozenTaskCount = 0;
      let sleptAgentCount = 0;
      let pausedRoutineCount = 0;

      setState((prev) => {
        const nextTasks = prev.tasks.map((task): AgentTask => {
          if (task.status !== 'running') return task;
          frozenTaskCount += 1;
          const branchNodes = task.nodes.filter((n) => n.branchId === task.activeBranchId);
          const parentId = branchNodes[branchNodes.length - 1]?.id ?? null;
          return {
            ...task,
            status: 'paused',
            currentStepLabel: 'Dibekukan oleh Panic Kill Switch',
            updatedAt: now,
            nodes: [
              ...task.nodes,
              {
                id: makeId('nd'),
                branchId: task.activeBranchId,
                parentId,
                kind: 'note',
                title: 'Freeze Darurat diaktifkan',
                detail: cleanReason,
                timestamp: now,
              },
            ],
          };
        });

        const nextAgents = prev.agents.map((ag) => {
          if (!ag.isSleeping) sleptAgentCount += 1;
          return { ...ag, isSleeping: true };
        });

        const nextRoutines = pauseRoutines
          ? prev.routines.map((rt) => {
              if (!rt.enabled) return rt;
              pausedRoutineCount += 1;
              return { ...rt, enabled: false };
            })
          : prev.routines;

        return {
          ...prev,
          agents: nextAgents,
          tasks: nextTasks,
          routines: nextRoutines,
          vps: {
            ...prev.vps,
            emergencyFreeze: true,
            emergencyFreezeAt: now,
            emergencyFreezeReason: cleanReason,
          },
          auditLogs: appendAudit(prev.auditLogs, {
            action: 'panic_freeze',
            agentName: 'Semua Agent',
            summary: `Panic Kill Switch aktif (${frozenTaskCount} task dijeda, ${sleptAgentCount} agent ditidurkan)`,
            note:
              pausedRoutineCount > 0
                ? `${cleanReason} · ${pausedRoutineCount} rutinitas ikut dinonaktifkan.`
                : cleanReason,
          }),
        };
      });

      notify(
        `FREEZE AKTIF: ${frozenTaskCount} task dijeda · ${sleptAgentCount} agent ditidurkan`
      );
    },
    [notify]
  );

  const resumeFromPanicFreeze = useCallback(() => {
    setState((prev) => ({
      ...prev,
      vps: {
        ...prev.vps,
        emergencyFreeze: false,
        emergencyFreezeAt: undefined,
        emergencyFreezeReason: undefined,
      },
      auditLogs: appendAudit(prev.auditLogs, {
        action: 'panic_resume',
        agentName: 'Semua Agent',
        summary: 'Freeze Darurat dibuka — workspace siap dijalankan kembali',
        note: 'Task tetap dijeda agar bisa dilanjutkan satu per satu dengan aman.',
      }),
    }));
    notify('Freeze dibuka · jalankan ulang task saat siap');
  }, [notify]);

  const importBackupState = useCallback(
    (parsed: Partial<AppState>) => {
      setState((prev) => {
        const next = normalizeState(parsed);
        return {
          ...next,
          vps: {
            ...next.vps,
            // Preserve current theme & PIN lock so user isn't unexpectedly locked out/in
            theme: prev.vps.theme,
            pinEnabled: prev.vps.pinEnabled,
            pinHash: prev.vps.pinHash,
            pinSalt: prev.vps.pinSalt,
          },
        };
      });
      notify('Backup JSON berhasil dipulihkan');
    },
    [notify]
  );

  const resetDailyTokens = useCallback(() => {
    setState((prev) => {
      const nextAgents = prev.agents.map((ag) => ({ ...ag, tokensUsedToday: 0 }));
      return {
        ...prev,
        agents: nextAgents,
        tokenHistory: syncTodayTokenHistory(prev.tokenHistory, nextAgents),
      };
    });
    notify('Hitungan token hari ini direset');
  }, [notify]);

  const addCustomProvider = useCallback(
    (input: {
      name: string;
      protocol: CustomProvider['protocol'];
      baseUrl: string;
      models: string[];
      authMode: 'none' | 'bearer';
      envKeyName?: string;
      rawKeyHint?: string;
      setAsDefault?: boolean;
    }) => {
      const cleanName = input.name.trim();
      const cleanUrl = input.baseUrl.trim().replace(/\/+$/, '');
      const cleanModels = Array.from(new Set(input.models.map((m) => m.trim()).filter(Boolean)));
      if (!cleanName || !cleanUrl || cleanModels.length === 0) return null;

      const id = makeId('cpv');
      const maskedHint =
        input.authMode === 'bearer' && input.rawKeyHint?.trim()
          ? buildMaskedHint(input.rawKeyHint)
          : undefined;

      setState((prev) => {
        const makeDefault = input.setAsDefault ?? prev.customProviders.length === 0;
        const item: CustomProvider = {
          id,
          name: cleanName,
          protocol: input.protocol,
          baseUrl: cleanUrl,
          models: cleanModels,
          authMode: input.authMode,
          envKeyName: input.authMode === 'bearer' ? input.envKeyName?.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_') || 'CUSTOM_API_KEY' : undefined,
          maskedHint,
          isDefault: makeDefault,
          updatedAt: Date.now(),
        };
        const existing = makeDefault
          ? prev.customProviders.map((p) => ({ ...p, isDefault: false }))
          : prev.customProviders;
        return {
          ...prev,
          customProviders: [item, ...existing],
          vps: makeDefault ? { ...prev.vps, apiProvider: cleanName } : prev.vps,
        };
      });

      notify(`Custom provider "${cleanName}" ditambahkan`);
      return id;
    },
    [notify]
  );

  const updateCustomProvider = useCallback(
    (
      providerId: string,
      patch: Partial<{
        name: string;
        protocol: CustomProvider['protocol'];
        baseUrl: string;
        models: string[];
        authMode: 'none' | 'bearer';
        envKeyName?: string;
        rawKeyHint?: string;
      }>
    ) => {
      setState((prev) => {
        const nextList = prev.customProviders.map((p) => {
          if (p.id !== providerId) return p;
          const nextAuth = patch.authMode ?? p.authMode;
          const nextModels = patch.models
            ? Array.from(new Set(patch.models.map((m) => m.trim()).filter(Boolean)))
            : p.models;
          return {
            ...p,
            name: patch.name !== undefined ? patch.name.trim() || p.name : p.name,
            protocol: patch.protocol ?? p.protocol,
            baseUrl: patch.baseUrl !== undefined ? patch.baseUrl.trim().replace(/\/+$/, '') || p.baseUrl : p.baseUrl,
            models: nextModels.length > 0 ? nextModels : p.models,
            authMode: nextAuth,
            envKeyName:
              nextAuth === 'bearer'
                ? (patch.envKeyName ?? p.envKeyName ?? 'CUSTOM_API_KEY')
                    .trim()
                    .toUpperCase()
                    .replace(/[^A-Z0-9_]/g, '_') || 'CUSTOM_API_KEY'
                : undefined,
            maskedHint:
              nextAuth === 'bearer'
                ? patch.rawKeyHint?.trim()
                  ? buildMaskedHint(patch.rawKeyHint)
                  : p.maskedHint
                : undefined,
            updatedAt: Date.now(),
          };
        });
        const updated = nextList.find((p) => p.id === providerId);
        return {
          ...prev,
          customProviders: nextList,
          vps: updated?.isDefault ? { ...prev.vps, apiProvider: updated.name } : prev.vps,
        };
      });
      notify('Custom provider diperbarui');
    },
    [notify]
  );

  const setDefaultCustomProvider = useCallback(
    (providerId: string) => {
      let chosenName = '';
      setState((prev) => {
        const nextList = prev.customProviders.map((p) => {
          const isTarget = p.id === providerId;
          if (isTarget) chosenName = p.name;
          return { ...p, isDefault: isTarget };
        });
        return {
          ...prev,
          customProviders: nextList,
          vps: chosenName ? { ...prev.vps, apiProvider: chosenName } : prev.vps,
        };
      });
      if (chosenName) notify(`Provider utama diubah ke ${chosenName}`);
    },
    [notify]
  );

  const deleteCustomProvider = useCallback(
    (providerId: string) => {
      setState((prev) => {
        const removed = prev.customProviders.find((p) => p.id === providerId);
        const remaining = prev.customProviders.filter((p) => p.id !== providerId);
        if (removed?.isDefault && remaining.length > 0) {
          remaining[0] = { ...remaining[0], isDefault: true };
        }
        return {
          ...prev,
          customProviders: remaining,
          vps: removed?.isDefault
            ? { ...prev.vps, apiProvider: remaining[0]?.name ?? 'Gemini API' }
            : prev.vps,
        };
      });
      notify('Custom provider dihapus');
    },
    [notify]
  );

  const connectVps = useCallback(
    (
      pairingCode: string,
      apiProvider: string,
      customProviderInput?: {
        name: string;
        protocol: CustomProvider['protocol'];
        baseUrl: string;
        models: string[];
        authMode: 'none' | 'bearer';
        envKeyName?: string;
        rawKeyHint?: string;
      }
    ) => {
      setState((prev) => {
        let nextProviders = prev.customProviders;
        let effectiveProviderName = apiProvider;
        if (customProviderInput && customProviderInput.name.trim() && customProviderInput.baseUrl.trim()) {
          effectiveProviderName = customProviderInput.name.trim();
          const newItem: CustomProvider = {
            id: makeId('cpv'),
            name: effectiveProviderName,
            protocol: customProviderInput.protocol,
            baseUrl: customProviderInput.baseUrl.trim().replace(/\/+$/, ''),
            models: Array.from(new Set(customProviderInput.models.map((m) => m.trim()).filter(Boolean))),
            authMode: customProviderInput.authMode,
            envKeyName:
              customProviderInput.authMode === 'bearer'
                ? customProviderInput.envKeyName?.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_') || 'CUSTOM_API_KEY'
                : undefined,
            maskedHint:
              customProviderInput.authMode === 'bearer' && customProviderInput.rawKeyHint?.trim()
                ? buildMaskedHint(customProviderInput.rawKeyHint)
                : undefined,
            isDefault: true,
            updatedAt: Date.now(),
          };
          nextProviders = [
            newItem,
            ...prev.customProviders.map((p) => ({ ...p, isDefault: false })),
          ];
        }
        return {
          ...prev,
          customProviders: nextProviders,
          vps: {
            ...prev.vps,
            setupComplete: true,
            vpsConnected: true,
            pairingCode,
            apiProvider: effectiveProviderName,
          },
        };
      });
      notify(`Terhubung (simulasi) · ${customProviderInput?.name.trim() || apiProvider}`);
    },
    [notify]
  );

  const startWithoutVps = useCallback(() => {
    setState((prev) => ({
      ...prev,
      vps: { ...prev.vps, setupComplete: true },
    }));
  }, []);

  const loadDemoData = useCallback(() => {
    const demo = createDemoState();
    setState((prev) => ({
      ...demo,
      vps: { ...demo.vps, theme: prev.vps.theme },
    }));
    notify('4 contoh agent demo dimuat');
  }, [notify]);

  const updateVps = useCallback((patch: Partial<VpsSettings>) => {
    setState((prev) => ({
      ...prev,
      vps: { ...prev.vps, ...patch },
    }));
  }, []);

  const resetPrototype = useCallback(() => {
    const fresh = createInitialState();
    setState((prev) => ({
      ...fresh,
      vps: { ...fresh.vps, theme: prev.vps.theme },
    }));
    notify('Kembali ke ruang kosong awal');
  }, [notify]);

  // ---- Routines (24/7 Automation) ----
  const addRoutine = useCallback(
    (input: Omit<RoutineItem, 'id' | 'nextRunAt' | 'runHistory'>) => {
      const item: RoutineItem = {
        ...input,
        id: makeId('rt'),
        nextRunAt: computeNextRunAt(input.cadenceType, input.intervalHours),
        runHistory: [],
      };
      setState((prev) => ({
        ...prev,
        routines: [item, ...prev.routines],
      }));
      notify(`Rutinitas "${item.title}" ditambahkan`);
      return item.id;
    },
    [notify]
  );

  const toggleRoutine = useCallback(
    (routineId: string) => {
      let label = '';
      setState((prev) => ({
        ...prev,
        routines: prev.routines.map((rt) => {
          if (rt.id !== routineId) return rt;
          const nextEnabled = !rt.enabled;
          label = nextEnabled ? `Rutinitas "${rt.title}" aktif` : `Rutinitas "${rt.title}" dijeda`;
          return {
            ...rt,
            enabled: nextEnabled,
            nextRunAt: nextEnabled
              ? computeNextRunAt(rt.cadenceType, rt.intervalHours)
              : rt.nextRunAt,
          };
        }),
      }));
      if (label) notify(label);
    },
    [notify]
  );

  const deleteRoutine = useCallback(
    (routineId: string) => {
      setState((prev) => ({
        ...prev,
        routines: prev.routines.filter((rt) => rt.id !== routineId),
      }));
      notify('Rutinitas dihapus');
    },
    [notify]
  );

  const runRoutineNow = useCallback(
    (routineId: string) => {
      const routine = state.routines.find((r) => r.id === routineId);
      if (!routine) return null;
      const taskId = createTask(routine.agentId, routine.prompt, true, routine.requireApproval);
      if (!taskId) return null;
      const now = Date.now();
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, sourceRoutineId: routine.id } : t
        ),
        routines: prev.routines.map((rt) => {
          if (rt.id !== routineId) return rt;
          return {
            ...rt,
            lastRunAt: now,
            lastTaskId: taskId,
            nextRunAt: computeNextRunAt(rt.cadenceType, rt.intervalHours),
            runHistory: [
              {
                id: makeId('rh'),
                ranAt: now,
                taskId,
                status: (routine.requireApproval ? 'needs_plan' : 'running') as 'needs_plan' | 'running',
                summary: routine.requireApproval
                  ? 'Dijalankan manual · menunggu persetujuan rencana.'
                  : 'Dijalankan manual · tugas aktif di Board.',
              },
              ...rt.runHistory,
            ].slice(0, 8),
          };
        }),
      }));
      notify(`Rutinitas "${routine.title}" dijalankan`);
      return taskId;
    },
    [createTask, notify, state.routines]
  );

  // ---- Direct Chat & Multi-Agent Handoff ----
  const ensureDirectThread = useCallback(
    (agentId: string): string => {
      const existing = state.chatThreads.find(
        (th) => th.mode === 'direct' && th.agentIds[0] === agentId
      );
      if (existing) return existing.id;
      const agent = state.agents.find((a) => a.id === agentId);
      const threadId = `th-${agentId}`;
      const now = Date.now();
      const newThread: ChatThread = {
        id: threadId,
        mode: 'direct',
        title: agent?.name ?? 'Agent',
        agentIds: [agentId],
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        chatThreads: [newThread, ...prev.chatThreads.filter((t) => t.id !== threadId)],
        chatMessages: agent
          ? [
              ...prev.chatMessages,
              {
                id: makeId('msg'),
                threadId,
                senderRole: 'agent',
                senderAgentId: agent.id,
                text: `Halo! Aku ${agent.name} (${agent.role}). Siap bantu di ${agent.workspace}.`,
                timestamp: now,
              },
            ]
          : prev.chatMessages,
      }));
      return threadId;
    },
    [state.agents, state.chatThreads]
  );

  const ensureTeamRoom = useCallback((): string => {
    const existing = state.chatThreads.find((th) => th.mode === 'room');
    if (existing) return existing.id;
    const threadId = 'th-room-team';
    const now = Date.now();
    const newThread: ChatThread = {
      id: threadId,
      mode: 'room',
      title: 'Ruang Tim VPS',
      agentIds: state.agents.map((a) => a.id),
      updatedAt: now,
    };
    setState((prev) => ({
      ...prev,
      chatThreads: [newThread, ...prev.chatThreads],
      chatMessages: [
        ...prev.chatMessages,
        {
          id: makeId('msg'),
          threadId,
          senderRole: 'system',
          text: 'Ruang kolaborasi tim siap. Ketik @nama-agent untuk memanggil atau mengoper konteks.',
          timestamp: now,
        },
      ],
    }));
    return threadId;
  }, [state.agents, state.chatThreads]);

  const sendChatMessage = useCallback(
    (threadId: string, rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      const now = Date.now();
      const thread = state.chatThreads.find((t) => t.id === threadId);
      const userMsg: ChatMessage = {
        id: makeId('msg'),
        threadId,
        senderRole: 'user',
        text,
        timestamp: now,
      };

      // Detect @mention handoff target among available agents
      const lower = text.toLowerCase();
      const mentioned = state.agents.find((a) =>
        lower.includes(`@${a.name.toLowerCase()}`)
      );
      const primaryAgent =
        mentioned ||
        (thread?.mode === 'direct'
          ? state.agents.find((a) => a.id === thread.agentIds[0])
          : state.agents[0]);

      const addedMessages: ChatMessage[] = [userMsg];
      if (primaryAgent) {
        addedMessages.push({
          id: makeId('msg'),
          threadId,
          senderRole: 'agent',
          senderAgentId: primaryAgent.id,
          text: buildSimulatedAgentReply(primaryAgent, text),
          timestamp: now + 600,
          handoffToAgentId: mentioned ? mentioned.id : undefined,
        });
      }

      setState((prev) => ({
        ...prev,
        chatThreads: prev.chatThreads.map((th) =>
          th.id === threadId ? { ...th, updatedAt: now + 600 } : th
        ),
        chatMessages: [...prev.chatMessages, ...addedMessages],
        agents: primaryAgent
          ? prev.agents.map((ag) =>
              ag.id === primaryAgent.id
                ? { ...ag, isSleeping: false, tokensUsedToday: ag.tokensUsedToday + 320 }
                : ag
            )
          : prev.agents,
      }));
    },
    [state.agents, state.chatThreads]
  );

  const handoffMessageToAgent = useCallback(
    (messageId: string, targetAgentId: string, note?: string) => {
      const srcMsg = state.chatMessages.find((m) => m.id === messageId);
      const targetAgent = state.agents.find((a) => a.id === targetAgentId);
      if (!srcMsg || !targetAgent) return;

      const sourceAgent = srcMsg.senderAgentId
        ? state.agents.find((a) => a.id === srcMsg.senderAgentId)
        : undefined;
      const now = Date.now();
      const trimmedNote = note?.trim();
      const snippet =
        srcMsg.text.length > 140 ? `${srcMsg.text.slice(0, 140).trim()}…` : srcMsg.text;

      const handoffMsg: ChatMessage = {
        id: makeId('msg'),
        threadId: srcMsg.threadId,
        senderRole: 'agent',
        senderAgentId: targetAgent.id,
        handoffFromAgentId: sourceAgent?.id,
        handoffToAgentId: targetAgent.id,
        linkedTaskId: srcMsg.linkedTaskId,
        timestamp: now,
        text: trimmedNote
          ? `Konteks diterima${sourceAgent ? ` dari ${sourceAgent.name}` : ''}: "${snippet}". Catatan kamu: "${trimmedNote}". Siap lanjut di ${targetAgent.workspace}.`
          : `Konteks diterima${sourceAgent ? ` dari ${sourceAgent.name}` : ''}: "${snippet}". Aku siap lanjutkan dari sisi ${targetAgent.role} di ${targetAgent.workspace}.`,
      };

      setState((prev) => ({
        ...prev,
        chatThreads: prev.chatThreads.map((th) =>
          th.id === srcMsg.threadId ? { ...th, updatedAt: now } : th
        ),
        chatMessages: [...prev.chatMessages, handoffMsg],
        agents: prev.agents.map((ag) =>
          ag.id === targetAgent.id
            ? { ...ag, isSleeping: false, tokensUsedToday: ag.tokensUsedToday + 450 }
            : ag
        ),
      }));

      notify(`Konteks dioper ke ${targetAgent.name}`);
    },
    [notify, state.agents, state.chatMessages]
  );

  const convertChatToTask = useCallback(
    (messageId: string, fallbackAgentId?: string): string | null => {
      const msg = state.chatMessages.find((m) => m.id === messageId);
      if (!msg) return null;
      const agentId = msg.senderAgentId || fallbackAgentId || state.agents[0]?.id;
      if (!agentId) return null;
      const taskId = createTask(agentId, msg.text, true, state.vps.defaultRequirePlan);
      if (!taskId) return null;
      setState((prev) => ({
        ...prev,
        chatMessages: prev.chatMessages.map((m) =>
          m.id === messageId ? { ...m, linkedTaskId: taskId } : m
        ),
      }));
      return taskId;
    },
    [createTask, state.agents, state.chatMessages, state.vps.defaultRequirePlan]
  );

  const metrics = useMemo(() => {
    const running = state.tasks.filter((t) => t.status === 'running');
    const approvals = state.tasks.filter((t) => t.status === 'needs_approval');
    const plans = state.tasks.filter((t) => t.status === 'needs_plan');
    const queued = state.tasks.filter((t) => t.status === 'queued');
    const paused = state.tasks.filter((t) => t.status === 'paused');
    const done = state.tasks.filter((t) => t.status === 'done');

    const agentMap = new Map(state.agents.map((a) => [a.id, a]));
    const activeRamMb = running.reduce((sum, t) => {
      const ag = agentMap.get(t.agentId);
      return sum + (ag?.isSleeping ? 0 : ag?.ramMb ?? 380);
    }, 0);
    const waitingRamMb = approvals.reduce((sum, t) => {
      const ag = agentMap.get(t.agentId);
      return sum + (ag?.isSleeping ? 0 : Math.round((ag?.ramMb ?? 380) * 0.45));
    }, 0);
    const sleepingAgents = state.agents.filter((a) => a.isSleeping);
    const awakeAgents = state.agents.filter((a) => !a.isSleeping);
    const savedRamMb = sleepingAgents.reduce((sum, a) => sum + a.ramMb, 0);
    const awakeRamMb = awakeAgents.reduce((sum, a) => sum + a.ramMb, 0);
    const usedRamMb = state.vps.osOverheadMb + activeRamMb + waitingRamMb;
    const avgPerAgentMb =
      state.agents.length > 0
        ? Math.round(state.agents.reduce((s, a) => s + a.ramMb, 0) / state.agents.length)
        : 400;
    const totalTokensToday = state.agents.reduce((s, a) => s + a.tokensUsedToday, 0);
    const totalTokenLimit = state.agents.reduce((s, a) => s + a.dailyTokenLimit, 0);
    const activeRoutinesCount = state.routines.filter((r) => r.enabled).length;

    return {
      runningCount: running.length,
      approvalsCount: approvals.length,
      plansCount: plans.length,
      inboxCount: approvals.length + plans.length,
      queuedCount: queued.length,
      pausedCount: paused.length,
      doneCount: done.length,
      usedRamMb,
      savedRamMb,
      awakeRamMb,
      awakeAgentsCount: awakeAgents.length,
      sleepingCount: sleepingAgents.length,
      avgPerAgentMb,
      totalTokensToday,
      totalTokenLimit,
      activeRoutinesCount,
    };
  }, [state]);

  return {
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
  };
}
