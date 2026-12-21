export type TabKey = 'board' | 'chat' | 'approvals' | 'routines' | 'agents' | 'vps';

export type TaskStatus =
  | 'queued'
  | 'needs_plan'
  | 'running'
  | 'needs_approval'
  | 'done'
  | 'paused';

export type RiskLevel = 'rendah' | 'sedang' | 'tinggi';

export type AvatarStyle = 'berry' | 'cobalt' | 'sage' | 'amber' | 'plum' | 'slate';

export type AvatarShape = 'circle' | 'diamond' | 'rounded';

export type SessionNodeKind =
  | 'prompt'
  | 'read'
  | 'edit'
  | 'bash'
  | 'approval'
  | 'note'
  | 'done';

export interface SessionBranch {
  id: string;
  label: string;
  createdFromNodeId?: string;
  createdAt: number;
}

export interface SessionNode {
  id: string;
  branchId: string;
  parentId: string | null;
  kind: SessionNodeKind;
  title: string;
  detail: string;
  command?: string;
  riskLevel?: RiskLevel;
  timestamp: number;
  approvedState?: 'pending' | 'approved' | 'rejected';
  diffStat?: string;
}

export interface DiffLine {
  type: 'ctx' | 'add' | 'del';
  lineNo: string;
  content: string;
}

export interface FileDiff {
  path: string;
  added: number;
  removed: number;
  lines: DiffLine[];
}

export interface PendingApproval {
  nodeId: string;
  actionType: 'bash' | 'edit' | 'deploy';
  summary: string;
  command: string;
  reason: string;
  riskLevel: RiskLevel;
}

export interface Checkpoint {
  id: string;
  label: string;
  createdAt: number;
  diffs: FileDiff[];
  summary: string;
}

export interface SecretItem {
  id: string;
  keyName: string;
  maskedHint: string;
  allowedAgentIds: string[];
  updatedAt: number;
}

export interface Agent {
  id: string;
  name: string;
  role: string;
  model: string;
  fallbackModel?: string;
  workspace: string;
  ramMb: number;
  enabled: boolean;
  systemHint: string;
  soulMd: string;
  agentsMd: string;
  memoryMd: string;
  avatarUrl?: string;
  avatarStyle?: AvatarStyle;
  avatarShape?: AvatarShape;
  isSleeping: boolean;
  dailyTokenLimit: number;
  tokensUsedToday: number;
}

export interface AgentRecipe {
  id: string;
  title: string;
  summary: string;
  role: string;
  workspace: string;
  avatarStyle: AvatarStyle;
  avatarShape: AvatarShape;
  ramMb: number;
  soulMd: string;
  agentsMd: string;
  memoryMd: string;
}

export interface AgentTask {
  id: string;
  agentId: string;
  title: string;
  prompt: string;
  status: TaskStatus;
  progress: number;
  currentStepLabel: string;
  createdAt: number;
  updatedAt: number;
  activeBranchId: string;
  branches: SessionBranch[];
  nodes: SessionNode[];
  diffs: FileDiff[];
  pendingApproval?: PendingApproval;
  pendingPlan?: string[];
  checkpoints: Checkpoint[];
  requirePlanFirst: boolean;
  tokensUsed: number;
  durationSec: number;
  scriptCursor: number;
  sourceRoutineId?: string;
}

export type RoutineCadence = 'interval' | 'daily' | 'weekly' | 'cron';

export interface RoutineRunLog {
  id: string;
  ranAt: number;
  taskId: string;
  status: 'queued' | 'needs_plan' | 'running' | 'done';
  summary: string;
}

export interface RoutineItem {
  id: string;
  title: string;
  description: string;
  agentId: string;
  prompt: string;
  cadenceType: RoutineCadence;
  scheduleLabel: string;
  cronExpression: string;
  timeOfDay?: string;
  intervalHours?: number;
  enabled: boolean;
  requireApproval: boolean;
  notifyOnFinish: boolean;
  lastRunAt?: number;
  lastTaskId?: string;
  nextRunAt: number;
  runHistory: RoutineRunLog[];
}

export interface ChatThread {
  id: string;
  mode: 'direct' | 'room';
  title: string;
  agentIds: string[];
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  senderRole: 'user' | 'agent' | 'system';
  senderAgentId?: string;
  text: string;
  timestamp: number;
  linkedTaskId?: string;
  handoffFromAgentId?: string;
  handoffToAgentId?: string;
}

export type CustomProviderProtocol =
  | 'openai-compatible'
  | 'anthropic-compatible'
  | 'ollama-native'
  | 'gemini-compatible';

export interface CustomProvider {
  id: string;
  name: string;
  protocol: CustomProviderProtocol;
  baseUrl: string;
  models: string[];
  authMode: 'none' | 'bearer';
  envKeyName?: string;
  maskedHint?: string;
  isDefault: boolean;
  updatedAt: number;
}

export type AuditLogAction =
  | 'approve_cmd'
  | 'reject_cmd'
  | 'approve_plan'
  | 'restore_checkpoint'
  | 'failover'
  | 'panic_freeze'
  | 'panic_resume';

export interface AuditLogEntry {
  id: string;
  timestamp: number;
  action: AuditLogAction;
  agentName: string;
  taskId?: string;
  taskTitle?: string;
  summary: string;
  command?: string;
  riskLevel?: RiskLevel;
  note?: string;
}

export interface DailyTokenPoint {
  date: string;
  label: string;
  tokens: number;
  estimatedUsd: number;
}

export interface VpsSettings {
  providerLabel: string;
  region: string;
  vcpu: number;
  ramTotalMb: number;
  osOverheadMb: number;
  maxConcurrent: number;
  autoNotifyTelegram: boolean;
  theme: 'light' | 'dark';
  setupComplete: boolean;
  vpsConnected: boolean;
  pairingCode?: string;
  apiProvider?: string;
  autoSleepMinutes: number;
  budgetStopEnabled: boolean;
  defaultRequirePlan: boolean;
  bridgeMode: 'demo' | 'remote';
  bridgeUrl: string;
  bridgeTokenHint?: string;
  lastSyncedAt?: number;
  pinEnabled: boolean;
  pinHash?: string;
  pinSalt?: string;
  failoverEnabled: boolean;
  hapticsEnabled: boolean;
  emergencyFreeze: boolean;
  emergencyFreezeAt?: number;
  emergencyFreezeReason?: string;
  antiLoopEnabled: boolean;
}

export interface AppState {
  agents: Agent[];
  tasks: AgentTask[];
  routines: RoutineItem[];
  chatThreads: ChatThread[];
  chatMessages: ChatMessage[];
  customProviders: CustomProvider[];
  secrets: SecretItem[];
  auditLogs: AuditLogEntry[];
  tokenHistory: DailyTokenPoint[];
  vps: VpsSettings;
}
